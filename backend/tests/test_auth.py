"""Two independent sessions, with shared read access and isolated writes."""

import unittest

import mongomock

from backend.app import create_app

class AccessTests(unittest.TestCase):
    """Use the real Flask routes, cookies, CSRF checks and mock database."""

    def setUp(self):
        self.db = mongomock.MongoClient().archives
        app = create_app(self.db)
        app.testing = True
        self.a, self.b = app.test_client(), app.test_client()
        self.signup(self.a, "PlayerA")
        self.signup(self.b, "PlayerB")

    @staticmethod
    def token(client):
        with client.session_transaction() as state:
            return state["csrf"]

    def signup(self, client, name):
        self.assertEqual(client.get("/auth/signup").status_code, 200)
        response = client.post("/auth/signup", data=dict(
            username=name, password="test-only", confirm="test-only", csrf=self.token(client)))
        self.assertEqual(response.status_code, 302)
        self.assertEqual(client.get("/api/archive").status_code, 200)

    def write(self, client, data, key="", revision=1):
        return client.open("/api/creatures" + ("/" + key if key else ""),
                           method="PUT" if key else "POST", json=data,
                           headers={"X-CSRF-Token": self.token(client),
                                    "X-Revision": str(revision)})

    def create(self, client, name):
        payload = {
            "name": name,
            "habits": "Studies",
            "description": "Notes",
            "habitat": "River",
            "tags": "",
            "portrait": "unknown_portrait_v001.png",
            "links": [],
        }
        result = self.write(client, payload)
        self.assertEqual(result.status_code, 201)
        return result.json["key"], payload

    def test_list_creatures(self):
        """An omitted or blank query returns the full archive in order."""
        items = self.a.get("/api/archive").json["items"]
        self.assertTrue(items)
        for path in ("/api/creatures", "/api/creatures?q=", "/api/creatures?q=+"):
            with self.subTest(path=path):
                response = self.a.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json, items)

    def test_search_creatures(self):
        """Match literal substrings of names and habitats across authors."""
        amber, _ = self.create(self.a, "Amber")
        birch, _ = self.create(self.b, "Birch")
        for query, expected in (
            ("mBe", [amber]),
            (" iVeR ", [amber, birch]),
            ("Studies", []),
            (".*", []),
        ):
            with self.subTest(query=query):
                response = self.b.get("/api/creatures", query_string={"q": query})
                self.assertEqual(response.status_code, 200)
                self.assertIsInstance(response.json, list)
                self.assertEqual([row["id"] for row in response.json], expected)

    def test_creature_search_requires_login(self):
        """Anonymous searches receive the usual API authentication error."""
        visitor = self.a.application.test_client()
        response = visitor.get("/api/creatures?q=fox")
        self.assertEqual(response.status_code, 401)
        self.assertTrue(response.is_json)

    def test_two_directions_are_independent(self):
        a, first = self.create(self.a, "Amber")
        c, second = self.create(self.b, "Copper")
        self.assertEqual(self.write(self.b, first, a).status_code, 403)
        self.assertEqual(self.write(self.a, first, "lantern_fox").status_code, 403)
        first["links"] = [dict(target=c, description="")]
        self.assertEqual(self.write(self.a, first, a).status_code, 200)
        second["links"] = [dict(target=a, description="Returns in winter")]
        self.assertEqual(self.write(self.b, second, c).status_code, 200)
        first["links"][0]["description"] = "Travels south"
        self.assertEqual(self.write(self.a, first, a, 2).status_code, 200)
        self.assertEqual(self.write(self.a, first, a, 2).status_code, 409)
        reader = self.a.application.test_client()
        self.signup(reader, "PlayerC")
        rows = {row["id"]: row for row in reader.get("/api/archive").json["items"]}
        self.assertEqual(rows[a]["outgoing"][0]["description"], "Travels south")
        self.assertEqual(rows[a]["outgoing"][0]["creator_id"], rows[a]["creator_id"])
        self.assertNotEqual(rows[c]["creator_id"], rows[a]["creator_id"])
        first["links"][0]["description"] = ""
        self.assertEqual(self.write(self.a, first, a, 3).status_code, 200)
        self.assertEqual(self.db.creatures.find_one({"_id": a})["outgoing"][0]["description"], "")
        first["links"] = []
        self.assertEqual(self.write(self.a, first, a, 4).status_code, 200)
        self.assertFalse(self.db.creatures.find_one({"_id": a})["outgoing"])
        reverse = self.db.creatures.find_one({"_id": c})["outgoing"][0]
        self.assertEqual(reverse["description"], "Returns in winter")

    def assert_invalid_creature(self, key, body):
        """Reject both writes without changing any creature or the archive counter."""
        creatures = list(self.db.creatures.find().sort("_id"))
        counter = self.db.counters.find_one({"_id": "slot"})
        for target in ("", key):
            with self.subTest(method="PUT" if target else "POST"):
                response = self.write(self.a, body, target)
                self.assertEqual(response.status_code, 422)
                self.assertEqual(list(self.db.creatures.find().sort("_id")), creatures)
                self.assertEqual(self.db.counters.find_one({"_id": "slot"}), counter)

    def test_duplicate_creature_names(self):
        """Reject another creature's name regardless of case."""
        key, body = self.create(self.a, "Ash")
        self.create(self.b, "Birch")
        for name in ("Birch", "bIrCh"):
            with self.subTest(name=name):
                self.assert_invalid_creature(key, dict(body, name=name))

    def test_blank_creature_fields(self):
        """Reject empty and whitespace-only required fields."""
        key, body = self.create(self.a, "Ash")
        body["name"] = "Birch"
        for field in ("name", "habitat", "habits", "description"):
            for value in ("", " \t "):
                with self.subTest(field=field, value=value):
                    self.assert_invalid_creature(key, {**body, field: value})

    def test_creature_field_lengths(self):
        """Reject each field one character over its limit."""
        key, body = self.create(self.a, "Ash")
        body["name"] = "Birch"
        for field, limit in (
            ("name", 60),
            ("habitat", 60),
            ("habits", 500),
            ("description", 4000),
            ("tags", 300),
        ):
            with self.subTest(field=field):
                self.assert_invalid_creature(key, {**body, field: "x" * (limit + 1)})

    def test_invalid_creature_portraits(self):
        """Reject unknown, empty and non-string portrait selections."""
        key, body = self.create(self.a, "Ash")
        body["name"] = "Birch"
        for portrait in ("missing.png", "", None):
            with self.subTest(portrait=portrait):
                self.assert_invalid_creature(key, dict(body, portrait=portrait))

    def test_same_author_and_invalid_changes(self):
        a, body = self.create(self.a, "Ash")
        b, _ = self.create(self.a, "Birch")
        pair = dict(target=b, description="")
        for links in [[pair, pair], [dict(pair, target=a)], [dict(pair, target="invalid")],
                      [dict(pair, creator_id="other")], [dict(pair, type="migration")]]:
            self.assertEqual(self.write(self.a, dict(body, links=links), a).status_code, 422)
        self.assertEqual(self.write(self.a, dict(body, creator_id="other"), a).status_code, 422)
        self.assertEqual(self.write(self.a, dict(body, links=[pair]), a).status_code, 200)
        self.assertEqual(self.write(self.a, body, "missing").status_code, 404)

    def test_health_without_login(self):
        """Verify that visitors can check backend health without signing in."""
        visitor = self.a.application.test_client()
        response = visitor.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, {"status": "ok"})

    def test_session_and_csrf(self):
        self.assertEqual(self.a.get("/api/session").status_code, 204)
        self.assertEqual(self.a.get("/").location, "/game/")
        self.assertEqual(self.a.post("/auth/logout").status_code, 403)
        self.assertEqual(self.a.post("/auth/logout", headers={
            "X-CSRF-Token": self.token(self.a)}).status_code, 200)
        self.assertEqual(self.a.get("/api/archive").status_code, 401)
        self.assertEqual(self.a.get("/").location, "/auth/login")
        self.a.get("/auth/login")
        data = dict(username="PlayerA", password="test-only", csrf=self.token(self.a))
        for patch in [dict(username="!"), dict(password="123"), dict(password="bad-password")]:
            self.assertEqual(self.a.post("/auth/login", data={**data, **patch}).status_code, 400)
        for confirm in ["bad", "test-only"]:
            self.assertEqual(self.a.post("/auth/signup", data=dict(data, confirm=confirm)).status_code, 400)
        self.assertEqual(self.a.post("/auth/login", data=data).status_code, 302)
        self.assertNotIn("password_hash", self.a.get("/api/archive").text)

    def test_root_renders_sign_in_and_flows_to_game(self):
        """Show the rendered form at the public entry until sign-in succeeds."""
        visitor = self.a.application.test_client()
        page = visitor.get("/", follow_redirects=True)
        self.assertEqual(page.request.path, "/auth/login")
        self.assertEqual(page.status_code, 200)
        self.assertIn("Enter the study", page.text)
        self.assertIn('href="/auth/signup"', page.text)
        self.assertNotIn('name="confirm"', page.text)
        self.assertNotIn("{{", page.text)
        self.assertNotIn("{%", page.text)
        signup = visitor.get("/auth/signup")
        self.assertIn('name="confirm"', signup.text)
        self.assertIn("Register</button>", signup.text)
        login = visitor.post("/auth/login", data={
            "username": "PlayerA",
            "password": "test-only",
            "csrf": self.token(visitor),
        })
        self.assertEqual(login.location, "/game/")
        self.assertEqual(visitor.get("/").location, "/game/")

    def test_creature_detail(self):
        """Readers see the same fields for seeded and player-created creatures."""
        created, _ = self.create(self.a, "Amber")
        items = self.b.get("/api/archive").json["items"]
        expected = {item["id"]: item for item in items}
        for key in ("lantern_fox", created):
            with self.subTest(key=key):
                response = self.b.get(f"/api/creatures/{key}")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json, expected[key])

    def test_creature_detail_missing(self):
        """A signed-in reader gets the usual error for an unknown ID."""
        response = self.a.get("/api/creatures/missing")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json, {"error": "Unknown specimen."})

    def test_creature_detail_requires_login(self):
        """An anonymous request cannot reveal whether a creature exists."""
        visitor = self.a.application.test_client()
        for key in ("lantern_fox", "missing"):
            with self.subTest(key=key):
                response = visitor.get(f"/api/creatures/{key}")
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.json, {"error": "Sign in again."})
