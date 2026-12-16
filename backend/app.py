"""Same-origin session authentication and creator-scoped archive writes."""

import os
import re
import secrets
from uuid import uuid4

from flask import Flask, abort, jsonify, redirect, render_template, request, session
from flask_login import LoginManager, UserMixin, current_user, login_required, login_user, logout_user
from pymongo import MongoClient, ReturnDocument
from pymongo.errors import DuplicateKeyError
from werkzeug.security import check_password_hash, generate_password_hash

from .archive import seed_rows, validate


class User(UserMixin):
    """The session contains a user ID, never a password."""

    def __init__(self, row):
        self.id = row["_id"]
        self.username = row["username"]


def database():
    """Select the configured archive storage backend."""
    store = os.getenv("ARCHIVE_STORE", "mock")

    if store == "mock":
        import mongomock

        return mongomock.MongoClient().archives

    if store == "mongo":
        return MongoClient(
            "mongodb://mongodb:27017", serverSelectionTimeoutMS=5000
        ).archives

    raise ValueError("ARCHIVE_STORE must be 'mock' or 'mongo'.")


def create_app(db=None):
    """Create a single local service. Restarting it invalidates login cookies."""
    app = Flask(__name__)
    app.config.update(SECRET_KEY=secrets.token_hex(32), SESSION_COOKIE_HTTPONLY=True,
                      SESSION_COOKIE_SAMESITE="Lax", MAX_CONTENT_LENGTH=1024 * 1024)
    if db is None:
        db = database()
    users, creatures = db.users, db.creatures
    users.create_index("handle", unique=True)
    creatures.create_index("canonical", unique=True)
    creatures.create_index("archive_number", unique=True)
    seeds = list(seed_rows())
    for row in seeds:
        creatures.update_one({"_id": row["id"]}, {"$setOnInsert": dict(
            row, canonical=row["name"].casefold())}, upsert=True)
    db.counters.update_one({"_id": "slot"}, {"$max": {"value": len(seeds)}}, upsert=True)
    login = LoginManager(app)

    @login.user_loader
    def load_user(uid):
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
            supplied = request.headers.get("X-CSRF-Token") or request.form.get("csrf", "")
            if not supplied or not secrets.compare_digest(
                supplied.encode(), session.get("csrf", "").encode()
            ):
                abort(403)

    def csrf():
        return session.setdefault("csrf", secrets.token_hex(32))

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
                    row = dict(_id=uuid4().hex, username=name, handle=handle,
                               password_hash=generate_password_hash(password))
                    try:
                        users.insert_one(row)
                    except DuplicateKeyError:
                        error = "This name is already taken."
            else:
                row = users.find_one({"handle": handle})
                if not row or not check_password_hash(row["password_hash"], password):
                    error = "Incorrect username or password."
            if not error:
                session.clear()
                login_user(User(row))
                return redirect("/game/")
        return render_template(
            "auth.jinja", signup=signup, error=error, csrf=csrf()
        ), 400 if error else 200

    @app.post("/auth/logout")
    @login_required
    def logout():
        logout_user()
        session.clear()
        return jsonify(ok=True)

    def records():
        return list(creatures.find({}, {"_id": 0, "canonical": 0}).sort("archive_number", 1))

    def snapshot(key=""):
        response = jsonify(items=records(), actor=current_user.id,
                           username=current_user.username, csrf=csrf(), key=key)
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/api/health")
    def health():
        return jsonify(status="ok")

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
        try:
            row = validate(request.get_json(), items, key, current_user.id, current_user.username, 0)
            row["canonical"] = row["name"].casefold()
            if key:
                result = creatures.replace_one(
                    {"_id": key, "creator_id": current_user.id,
                     "revision": int(request.headers.get("X-Revision", "0"))}, row)
                if not result.matched_count:
                    return jsonify(error="Entry changed. Reopen the archive before editing."), 409
            else:
                row["archive_number"] = db.counters.find_one_and_update(
                    {"_id": "slot"}, {"$inc": {"value": 1}},
                    return_document=ReturnDocument.AFTER)["value"]
                creatures.insert_one(dict(row, _id=row["id"]))
            return snapshot(row["id"]), 200 if key else 201
        except PermissionError as exc:
            return jsonify(error=str(exc)), 403
        except KeyError:
            return jsonify(error="Unknown specimen."), 404
        except DuplicateKeyError:
            return jsonify(error="Name already taken."), 409
        except ValueError as exc:
            return jsonify(error=str(exc)), 422

    @app.get("/api/creatures/<key>")
    @login_required
    def creature_detail(key):
        row = creatures.find_one({"_id": key}, {"_id": 0, "canonical": 0})
        if row is None:
            return jsonify(error="Unknown specimen."), 404
        response = jsonify(row)
        response.headers["Cache-Control"] = "no-store"
        return response

    return app
