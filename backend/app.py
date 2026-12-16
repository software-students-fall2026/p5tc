"""Same-origin session authentication and creator-scoped archive writes."""

import os
import re
import secrets
from contextlib import contextmanager
from uuid import uuid4

from flask import Flask, abort, jsonify, redirect, render_template, request, session
from flask_login import (
    LoginManager,
    UserMixin,
    current_user,
    login_required,
    login_user,
    logout_user,
)
from pymongo import MongoClient, ReturnDocument, timeout
from pymongo.errors import DuplicateKeyError
from werkzeug.security import check_password_hash, generate_password_hash

from .archive import seed_rows, validate

ATLAS_SETTINGS = ("MONGO_HOST", "MONGO_APP_USERNAME", "MONGO_APP_PASSWORD")
EXAMPLE_SIGNING_KEY = "replace-with-an-independent-random-signing-key"


class DatabaseUnavailable(RuntimeError):
    """A safe error for failed database operations, including worker startup."""


@contextmanager
def _database_operation():
    """Keep raw driver messages, details and chained exceptions out of logs."""
    try:
        yield
    except Exception:
        raise DatabaseUnavailable("The archive database is unavailable.") from None


class User(UserMixin):
    """The session contains a user ID, never a password."""

    def __init__(self, row):
        self.id = row["_id"]
        self.username = row["username"]


def _is_production():
    """Allow implicit development only when no Atlas settings are present."""
    mode = os.getenv("APP_ENV")
    if mode is None:
        if any(name in os.environ for name in ATLAS_SETTINGS):
            raise ValueError("APP_ENV is required when Atlas settings are present.")
        return False
    if mode not in ("development", "production"):
        raise ValueError("APP_ENV must be 'development' or 'production'.")
    return mode == "production"


def _required(name):
    """Reject blank settings without logging values or trimming passwords."""
    value = os.getenv(name)
    if not value or not value.strip():
        raise ValueError(f"{name} is required in production.")
    return value


def _atlas_database(injected):
    """Accept only an Atlas hostname, with credentials separate from the URI."""
    if os.getenv("ARCHIVE_STORE") != "mongo":
        raise ValueError("ARCHIVE_STORE must be 'mongo' in production.")
    host = _required("MONGO_HOST")
    if not re.fullmatch(r"(?:[A-Za-z0-9-]+\.)+mongodb\.net", host):
        raise ValueError("MONGO_HOST must be a bare Atlas hostname.")
    username = _required("MONGO_APP_USERNAME")
    password = _required("MONGO_APP_PASSWORD")
    if injected is not None:
        return injected
    with _database_operation():
        return MongoClient(
            f"mongodb+srv://{host}",
            username=username,
            password=password,
            authSource="admin",
            tls=True,
            serverSelectionTimeoutMS=5000,
            maxPoolSize=5,
        ).archives


def database(injected=None):
    """Validate production settings even when tests supply their own database."""
    if _is_production():
        return _atlas_database(injected)
    if injected is not None:
        return injected

    store = os.getenv("ARCHIVE_STORE", "mock")

    if store == "mock":
        # Keep this development dependency out of the production worker.
        import mongomock  # pylint: disable=import-outside-toplevel

        with _database_operation():
            return mongomock.MongoClient().archives

    if store == "mongo":
        with _database_operation():
            return MongoClient(
                "mongodb://mongodb:27017", serverSelectionTimeoutMS=5000
            ).archives

    raise ValueError("ARCHIVE_STORE must be 'mock' or 'mongo'.")


def _production_key():
    """Reject obvious mistakes. The operator must generate the key randomly."""
    key = _required("FLASK_SECRET_KEY")
    value = key.strip()
    if (
        len(value) < 32
        or len(set(value)) < 8
        or value.casefold() == EXAMPLE_SIGNING_KEY
        or re.fullmatch(r"(.+)\1+", value)
    ):
        raise ValueError(
            "FLASK_SECRET_KEY requires a fresh random key of at least 32 characters "
            "with at least 8 distinct characters."
        )
    return key


def _configure_session(app):
    """Share a signing key across production workers and restarts."""
    production = _is_production()
    key = _production_key() if production else secrets.token_hex(32)
    app.config.update(
        SECRET_KEY=key,
        SESSION_COOKIE_SECURE=production,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        MAX_CONTENT_LENGTH=1024 * 1024,
    )


def _initialize_archive(db):
    """Create indexes and insert missing seeds before accepting requests."""
    seeds = list(seed_rows())
    with _database_operation():
        db.users.create_index("handle", unique=True)
        db.creatures.create_index("canonical", unique=True)
        db.creatures.create_index("archive_number", unique=True)
        for row in seeds:
            db.creatures.update_one(
                {"_id": row["id"]},
                {"$setOnInsert": dict(row, canonical=row["name"].casefold())},
                upsert=True,
            )
        db.counters.update_one(
            {"_id": "slot"}, {"$max": {"value": len(seeds)}}, upsert=True
        )


def create_app(db=None):
    """Create the Flask service and initialize the archive before serving."""
    app = Flask(__name__)
    _configure_session(app)
    db = database(db)
    _initialize_archive(db)
    _register_auth(app, db.users)
    _register_archive(app, db)

    @app.errorhandler(DatabaseUnavailable)
    def database_unavailable(_error):
        app.logger.error("Archive database operation failed.")
        message = "The archive is temporarily unavailable. Please try again later."
        if request.path.startswith("/api/"):
            return jsonify(error=message), 503
        return message, 503

    return app


def _csrf():
    return session.setdefault("csrf", secrets.token_hex(32))


def _register_auth(app, users):
    """Manage login, session loading and CSRF protection for all writes."""
    login = LoginManager(app)

    @login.user_loader
    def load_user(uid):
        with _database_operation():
            row = users.find_one({"_id": uid}, {"username": 1})
        return User(row) if row else None

    @login.unauthorized_handler
    def unauthorized():
        if request.path.startswith("/api/"):
            return jsonify(error="Sign in again."), 401
        return redirect("/auth/login")

    @app.before_request
    def protect_writes():
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            supplied = request.headers.get("X-CSRF-Token") or request.form.get(
                "csrf", ""
            )
            if not supplied or not secrets.compare_digest(
                supplied.encode(), session.get("csrf", "").encode()
            ):
                abort(403)

    @app.get("/")
    @login_required
    def home():
        return redirect("/game/")

    @app.route("/auth/login", methods=["GET", "POST"])
    @app.route("/auth/signup", methods=["GET", "POST"])
    def auth():
        if current_user.is_authenticated:
            return redirect("/game/")
        signup = request.path.endswith("signup")
        error = ""
        if request.method == "POST":
            name = request.form.get("username", "").strip()
            password = request.form.get("password", "")
            handle = name.casefold()
            if not re.fullmatch(r"[\w.-]{2,32}", name) or handle == "system":
                error = "Use 2–32 letters, numbers or . _ - for your name."
            elif not 8 <= len(password) <= 128:
                error = "Use a password of 8–128 characters."
            elif signup:
                if password != request.form.get("confirm"):
                    error = "Passwords do not match."
                else:
                    row = {
                        "_id": uuid4().hex,
                        "username": name,
                        "handle": handle,
                        "password_hash": generate_password_hash(password),
                    }
                    with _database_operation():
                        try:
                            users.insert_one(row)
                        except DuplicateKeyError:
                            error = "This name is already taken."
            else:
                with _database_operation():
                    row = users.find_one({"handle": handle})
                if not row or not check_password_hash(row["password_hash"], password):
                    error = "Incorrect username or password."
            if not error:
                session.clear()
                login_user(User(row))
                return redirect("/game/")
        page = render_template("auth.jinja", signup=signup, error=error, csrf=_csrf())
        return page, 400 if error else 200

    @app.post("/auth/logout")
    @login_required
    def logout():
        logout_user()
        session.clear()
        return jsonify(ok=True)


def _register_archive(app, db):
    """Keep input validation separate from archive storage errors."""
    creatures = db.creatures

    def records():
        with _database_operation():
            return list(
                creatures.find({}, {"_id": 0, "canonical": 0}).sort("archive_number", 1)
            )

    def snapshot(key=""):
        response = jsonify(
            items=records(),
            actor=current_user.id,
            username=current_user.username,
            csrf=_csrf(),
            key=key,
        )
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/api/health")
    def health():
        return jsonify(status="ok")

    @app.get("/api/ready")
    def ready():
        """Check read access with the existing client and a short deadline."""
        try:
            with _database_operation(), timeout(2):
                available = (
                    db.counters.find_one({"_id": "slot"}, {"_id": 1}) is not None
                )
        except DatabaseUnavailable:
            available = False
        response = jsonify(status="ready" if available else "unavailable")
        response.cache_control.no_store = True
        return response, 200 if available else 503

    @app.get("/api/session")
    @login_required
    def check_session():
        return "", 204

    @app.get("/api/archive")
    @login_required
    def archive():
        return snapshot()

    @app.get("/api/creatures")
    @login_required
    def list_creatures():
        query = request.args.get("q", "").strip().casefold()
        items = records()
        if query:
            items = [
                row
                for row in items
                if query in row["name"].casefold() or query in row["habitat"].casefold()
            ]
        return jsonify(items)

    @app.post("/api/creatures")
    @app.put("/api/creatures/<key>")
    @login_required
    def write(key=""):
        items = {row["id"]: row for row in records()}
        payload = request.get_json()
        try:
            row = validate(
                payload, items, key, current_user.id, current_user.username, 0
            )
        except PermissionError as exc:
            return jsonify(error=str(exc)), 403
        except KeyError:
            return jsonify(error="Unknown specimen."), 404
        except ValueError as exc:
            return jsonify(error=str(exc)), 422
        return save(row, key)

    def save(row, key):
        if key:
            try:
                revision = int(request.headers.get("X-Revision", "0"))
            except ValueError:
                return jsonify(error="X-Revision must be an integer."), 422

        row["canonical"] = row["name"].casefold()
        with _database_operation():
            try:
                if key:
                    result = creatures.replace_one(
                        {
                            "_id": key,
                            "creator_id": current_user.id,
                            "revision": revision,
                        },
                        row,
                    )
                    if not result.matched_count:
                        message = "Entry changed. Reopen the archive before editing."
                        return jsonify(error=message), 409
                else:
                    counter = db.counters.find_one_and_update(
                        {"_id": "slot"},
                        {"$inc": {"value": 1}},
                        return_document=ReturnDocument.AFTER,
                    )
                    row["archive_number"] = counter["value"]
                    creatures.insert_one(dict(row, _id=row["id"]))
            except DuplicateKeyError:
                return jsonify(error="Name already taken."), 409
        return snapshot(row["id"]), 200 if key else 201

    @app.get("/api/creatures/<key>")
    @login_required
    def creature_detail(key):
        with _database_operation():
            row = creatures.find_one({"_id": key}, {"_id": 0, "canonical": 0})
        if row is None:
            return jsonify(error="Unknown specimen."), 404
        response = jsonify(row)
        response.headers["Cache-Control"] = "no-store"
        return response
