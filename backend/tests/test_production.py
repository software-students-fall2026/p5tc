"""Exercise Atlas configuration and signed session cookies without network access."""

import traceback
import unittest
from functools import partial
from unittest.mock import MagicMock, patch

import mongomock
from pymongo.errors import (
    ConfigurationError,
    DuplicateKeyError,
    OperationFailure,
    PyMongoError,
)

from backend.app import create_app, database

HTTPS = "https://localhost"
MARKER = "dummy-private-driver-detail"


class ProductionCase(unittest.TestCase):
    """Use one disposable archive across independent Flask applications."""

    def setUp(self):
        self.settings = {
            "APP_ENV": "production",
            "ARCHIVE_STORE": "mongo",
            "MONGO_HOST": "cluster0.example.mongodb.net",
            "MONGO_APP_USERNAME": "dummy-archive-writer",
            "MONGO_APP_PASSWORD": "dummy-only:@/?#%+",
            "FLASK_SECRET_KEY": "dummy-session-signing-key-for-tests-only",
        }
        self.enterContext(patch("os.environ", self.settings))
        self.client = mongomock.MongoClient()
        self.addCleanup(self.client.close)
        self.mongo = self.enterContext(
            patch("backend.app.MongoClient", return_value=self.client)
        )
        self.local = self.enterContext(
            patch("mongomock.MongoClient", return_value=self.client)
        )


class ProductionTests(ProductionCase):
    """Check configuration and fail-closed startup before serving any traffic."""

    def assert_startup_rejected(self, setting, values):
        """Report the invalid setting by name before any client is created."""
        for value in values:
            with self.subTest(setting=setting, value=value):
                self.mongo.reset_mock()
                self.local.reset_mock()
                if value is None:
                    self.settings.pop(setting)
                else:
                    self.settings[setting] = value
                with self.assertRaisesRegex(ValueError, setting) as error:
                    create_app()
                for key in ("MONGO_APP_PASSWORD", "FLASK_SECRET_KEY"):
                    secret = self.settings.get(key)
                    if secret and secret.strip():
                        self.assertNotIn(secret, str(error.exception))
                self.mongo.assert_not_called()
                self.local.assert_not_called()

    def test_production_requires_explicit_mongo(self):
        """Never inherit the local mock default in production."""
        self.assert_startup_rejected("ARCHIVE_STORE", (None, "mock", "", "mngo"))

    def test_injected_database_still_requires_production_config(self):
        """A supplied test database may skip connecting but not validation."""
        create_app(db=self.client.archives)
        self.assertEqual(self.client.archives.creatures.count_documents({}), 20)
        self.settings.pop("MONGO_APP_PASSWORD")
        with self.assertRaisesRegex(ValueError, "MONGO_APP_PASSWORD"):
            create_app(db=self.client.archives)
        self.mongo.assert_not_called()
        self.local.assert_not_called()

    def test_unknown_environment_cannot_select_development(self):
        """A misspelled mode must not bypass production checks."""
        self.assert_startup_rejected("APP_ENV", ("prodution", ""))

    def test_atlas_settings_require_explicit_environment(self):
        """Even partial Atlas configuration must not silently use a local store."""
        for name in ("MONGO_HOST", "MONGO_APP_USERNAME", "MONGO_APP_PASSWORD"):
            for settings in ({name: "dummy"}, {name: "", "ARCHIVE_STORE": "mongo"}):
                with self.subTest(settings=settings), patch("os.environ", settings):
                    with self.assertRaisesRegex(ValueError, "APP_ENV"):
                        create_app()
                    with self.assertRaisesRegex(ValueError, "APP_ENV"):
                        database()
                    self.local.assert_not_called()
                    self.mongo.assert_not_called()

    def test_missing_username(self):
        """Reject absent or blank database usernames."""
        self.assert_startup_rejected("MONGO_APP_USERNAME", (None, "", "   "))

    def test_missing_password(self):
        """Reject absent or blank database passwords."""
        self.assert_startup_rejected("MONGO_APP_PASSWORD", (None, "", "   "))

    def test_missing_session_key(self):
        """Production cannot silently generate an ephemeral signing key."""
        self.assert_startup_rejected("FLASK_SECRET_KEY", (None, "", "   "))

    def test_unsafe_production_keys(self):
        """Reject the published placeholder, short, padded and repetitive keys."""
        self.assert_startup_rejected(
            "FLASK_SECRET_KEY",
            (
                "replace-with-an-independent-random-signing-key",
                "short".ljust(40),
                "0123456789abcdefghijklmnopqrstu",
                "x" * 64,
                "password" * 8,
                "abcdefgh" * 8,
                "a" * 63 + "b",
            ),
        )

    def test_atlas_requires_a_bare_hostname(self):
        """Reject local endpoints, user information and URI options."""
        self.assert_startup_rejected(
            "MONGO_HOST",
            (
                None,
                "",
                "   ",
                "mongodb://mongodb:27017",
                "dummy@cluster.example.mongodb.net",
                "cluster.example.mongodb.net/?tls=false",
                "cluster.example.mongodb.net.invalid",
            ),
        )

    def test_atlas_srv_uses_tls_and_separate_credentials(self):
        """Pass reserved characters to PyMongo without URI interpolation."""
        self.assertIs(database(), self.client.archives)
        self.local.assert_not_called()
        self.mongo.assert_called_once_with(
            "mongodb+srv://cluster0.example.mongodb.net",
            username=self.settings["MONGO_APP_USERNAME"],
            password=self.settings["MONGO_APP_PASSWORD"],
            authSource="admin",
            tls=True,
            serverSelectionTimeoutMS=5000,
            maxPoolSize=5,
        )

    def assert_safe_startup_failure(self):
        """Inspect the formatted exception chain before unittest discards it."""
        with self.assertNoLogs("backend.app", level="DEBUG"):
            try:
                create_app()
            except (RuntimeError, PyMongoError, ValueError) as error:
                self.assertNotIn(MARKER, traceback.format_exc())
                self.assertIsInstance(error, RuntimeError)
                self.assertIn("database", str(error).lower())
            else:
                self.fail("A database failure must stop startup")
        self.local.assert_not_called()

    def test_client_creation_error_is_private(self):
        """DNS and client construction errors must not reach Gunicorn verbatim."""
        self.mongo.side_effect = ConfigurationError(MARKER)
        self.assert_safe_startup_failure()

    def test_rejected_access_at_startup_never_falls_back_to_mock(self):
        """Hide nested server details from index, seed and counter failures."""
        db = self.client.archives
        for collection, method in (
            (db.users, "create_index"),
            (db.creatures, "update_one"),
            (db.counters, "update_one"),
        ):
            failure = OperationFailure("Access denied", 13, {"detail": MARKER})
            with self.subTest(collection=collection.name):
                with patch.object(collection, method, side_effect=failure):
                    self.assert_safe_startup_failure()


class ReadinessTests(ProductionCase):
    """Check database readiness independently of HTTP liveness."""

    def setUp(self):
        super().setUp()
        self.http = create_app().test_client()
        self.counters = self.client.archives.counters

    def assert_readiness(self, code, status):
        """Return only a fresh, public status without starting a session."""
        response = self.http.get("/api/ready", base_url=HTTPS)
        self.assertEqual(response.status_code, code)
        self.assertEqual(response.get_json(), {"status": status})
        self.assertTrue(response.cache_control.no_store)
        self.assertNotIn("Set-Cookie", response.headers)

    def test_ready_reads_existing_counter(self):
        """Use the initialized database and project only the counter ID."""
        with patch.object(
            self.counters, "find_one", wraps=self.counters.find_one
        ) as read:
            self.assert_readiness(200, "ready")
            read.assert_called_once_with({"_id": "slot"}, {"_id": 1})
        self.mongo.assert_called_once()

    def test_missing_counter_is_not_reseeded(self):
        """A probe must not repair or initialize the database."""
        self.counters.delete_one({"_id": "slot"})
        self.assert_readiness(503, "unavailable")
        self.assertIsNone(self.counters.find_one({"_id": "slot"}))

    def test_container_head_probe_checks_the_database(self):
        """The lightweight Compose probe must execute the read on every check."""
        with patch.object(self.counters, "find_one") as read:
            read.side_effect = [{"_id": "slot"}, OperationFailure(MARKER)]
            for expected in (200, 503):
                response = self.http.head("/api/ready")
                self.assertEqual(response.status_code, expected)
                self.assertEqual(response.data, b"")
                self.assertTrue(response.cache_control.no_store)
            self.assertEqual(read.call_count, 2)

    def test_failure_is_private_and_recovery_is_detected(self):
        """A query error must not affect liveness or expose driver details."""
        failure = OperationFailure(MARKER, 13, {"detail": self.settings})
        with patch.object(self.counters, "find_one", side_effect=failure) as read:
            health = self.http.get("/api/health", base_url=HTTPS)
            self.assertEqual(health.status_code, 200)
            self.assertEqual(health.get_json(), {"status": "ok"})
            read.assert_not_called()
            with self.assertNoLogs("backend.app"):
                self.assert_readiness(503, "unavailable")
            read.assert_called_once()
        self.assert_readiness(200, "ready")


class SessionTests(ProductionCase):
    """Exercise real session cookies and error handling through Flask."""

    def test_production_cookie_flags(self):
        """Inspect the cookie issued by the actual login page."""
        client = create_app().test_client()
        client.get("/auth/login", base_url=HTTPS)
        cookie = client.get_cookie("session")
        self.assertTrue(cookie.secure)
        self.assertTrue(cookie.http_only)
        self.assertEqual(cookie.same_site, "Lax")

    def test_local_cookie_still_works_over_http(self):
        """Preserve the credential-free localhost defaults."""
        self.settings.clear()
        client = create_app().test_client()
        client.get("/auth/login")
        self.assertFalse(client.get_cookie("session").secure)
        self.local.assert_called_once_with()
        self.mongo.assert_not_called()

    def signed_in_client(self):
        """Return a signed-in HTTPS client with a fresh CSRF token."""
        first = create_app().test_client()
        first.get("/auth/signup", base_url=HTTPS)
        with first.session_transaction(base_url=HTTPS) as session:
            token = session["csrf"]
        response = first.post(
            "/auth/signup",
            base_url=HTTPS,
            data={
                "username": "TestPlayer",
                "password": "test-only",
                "confirm": "test-only",
                "csrf": token,
            },
        )
        self.assertEqual(response.status_code, 302)
        return first, first.get("/api/archive", base_url=HTTPS).get_json()

    def test_session_survives_restart_but_not_key_change(self):
        """Transfer only the signed cookie to each new application."""
        first, archive = self.signed_in_client()
        cookie = first.get_cookie("session").value

        restarted = create_app().test_client()
        restarted.set_cookie("session", cookie)
        self.assertEqual(restarted.get("/api/session", base_url=HTTPS).status_code, 204)
        snapshot = restarted.get("/api/archive", base_url=HTTPS).get_json()
        self.assertEqual(snapshot["actor"], archive["actor"])
        self.assertEqual(snapshot["csrf"], archive["csrf"])

        self.settings["FLASK_SECRET_KEY"] = "different-dummy-key-for-testing-only"
        rotated = create_app().test_client()
        rotated.set_cookie("session", cookie)
        self.assertEqual(rotated.get("/api/session", base_url=HTTPS).status_code, 401)

        logout = restarted.post(
            "/auth/logout", base_url=HTTPS, headers={"X-CSRF-Token": archive["csrf"]}
        )
        self.assertEqual(logout.status_code, 200)
        self.assertEqual(restarted.get("/api/session", base_url=HTTPS).status_code, 401)

    def assert_private_failure(self, request):
        """A failed operation emits a safe log entry and a generic HTTP error."""
        with self.assertLogs("backend.app", level="DEBUG") as logs:
            response = request()
            self.assertNotIn(MARKER, response.get_data(as_text=True))
        self.assertNotIn(MARKER, "".join(logs.output))
        self.assertTrue(all(record.exc_info is None for record in logs.records))
        self.assertEqual(response.status_code, 503)
        self.assertIn("temporarily unavailable", response.get_data(as_text=True))

    def test_read_failures_are_private(self):
        """Protect user loading, list queries and detail lookups."""
        client, _ = self.signed_in_client()
        db = self.client.archives
        for collection, method, path in (
            (db.users, "find_one", "/api/session"),
            (db.creatures, "find", "/api/archive"),
            (db.creatures, "find_one", "/api/creatures/lantern_fox"),
        ):
            with self.subTest(path=path):
                with patch.object(
                    collection, method, side_effect=OperationFailure(MARKER)
                ):
                    self.assert_private_failure(
                        partial(client.get, path, base_url=HTTPS)
                    )

    def test_lazy_cursor_failure_is_private(self):
        """PyMongo can defer a network error until the cursor is consumed."""
        client, _ = self.signed_in_client()
        cursor = MagicMock()
        cursor.sort.return_value.__iter__.side_effect = OperationFailure(MARKER)
        with patch.object(self.client.archives.creatures, "find", return_value=cursor):
            self.assert_private_failure(
                partial(client.get, "/api/archive", base_url=HTTPS)
            )

    def test_auth_failures_are_private(self):
        """Unexpected sign-in and registration errors must not leak details."""
        client = create_app().test_client()
        for path, method in (
            ("/auth/login", "find_one"),
            ("/auth/signup", "insert_one"),
        ):
            client.get(path, base_url=HTTPS)
            with client.session_transaction(base_url=HTTPS) as session:
                data = {
                    "username": "TestPlayer",
                    "password": "test-only",
                    "confirm": "test-only",
                    "csrf": session["csrf"],
                }
            with self.subTest(path=path):
                with patch.object(
                    self.client.archives.users, method, side_effect=RuntimeError(MARKER)
                ):
                    self.assert_private_failure(
                        partial(client.post, path, base_url=HTTPS, data=data)
                    )

    def test_write_errors_and_user_validation_are_distinct(self):
        """Only expected input errors and conflicts should be exposed to players."""
        client, archive = self.signed_in_client()
        entry = dict.fromkeys(("name", "habitat", "habits", "description"), "Example")
        entry.update(tags="", links=[], portrait=archive["items"][0]["portrait"])

        def write():
            return client.post(
                "/api/creatures",
                base_url=HTTPS,
                json=entry,
                headers={"X-CSRF-Token": archive["csrf"]},
            )

        db = self.client.archives
        with self.subTest(operation="counter"):
            with patch.object(
                db.counters, "find_one_and_update", side_effect=ValueError(MARKER)
            ):
                self.assert_private_failure(write)
        with self.subTest(operation="insert"):
            with patch.object(
                db.creatures, "insert_one", side_effect=OperationFailure(MARKER)
            ):
                self.assert_private_failure(write)
        with patch.object(
            db.creatures, "insert_one", side_effect=DuplicateKeyError(MARKER)
        ):
            conflict = write()
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict.json, {"error": "Name already taken."})
        created = write()
        self.assertEqual(created.status_code, 201)
        update = partial(
            client.put,
            "/api/creatures/" + created.json["key"],
            base_url=HTTPS,
            json=entry,
        )
        headers = {"X-CSRF-Token": archive["csrf"], "X-Revision": "1"}
        with self.subTest(operation="replace"):
            with patch.object(
                db.creatures, "replace_one", side_effect=PermissionError(MARKER)
            ):
                self.assert_private_failure(partial(update, headers=headers))
        with self.subTest(operation="revision"):
            malformed = update(headers={**headers, "X-Revision": MARKER})
            self.assertEqual(malformed.status_code, 422)
            self.assertIn("X-Revision", malformed.json["error"])
            self.assertNotIn(MARKER, malformed.get_data(as_text=True))
        entry["name"] = ""
        invalid = write()
        self.assertEqual(invalid.status_code, 422)
        self.assertEqual(invalid.json, {"error": "Please enter name."})
