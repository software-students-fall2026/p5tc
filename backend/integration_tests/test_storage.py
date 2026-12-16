"""Exercise Flask writes and inspect the resulting MongoDB documents."""

from backend.app import create_app
from backend.integration_tests.support import MongoTestCase


class ArchiveClientTests(MongoTestCase):
    """Use the normal sign-in and CSRF flow for disposable test accounts."""

    def player(self, app, username, *, signup=False):
        """Return an authenticated Flask client with an independent session."""
        client = app.test_client()
        path = "/auth/signup" if signup else "/auth/login"
        self.assertEqual(client.get(path).status_code, 200)
        with client.session_transaction() as session:
            form = {
                "username": username,
                "password": "test-only",
                "csrf": session["csrf"],
            }
        if signup:
            form["confirm"] = form["password"]
        self.assertEqual(client.post(path, data=form).status_code, 302)
        self.assertEqual(client.get("/api/archive").status_code, 200)
        return client

    def write(self, client, body, key="", revision=1):
        """Submit a full creature, including the revision on edits."""
        with client.session_transaction() as session:
            headers = {"X-CSRF-Token": session["csrf"]}
        if key:
            headers["X-Revision"] = str(revision)
            return client.put(f"/api/creatures/{key}", json=body, headers=headers)
        return client.post("/api/creatures", json=body, headers=headers)

    def create(self, client, name, number):
        """Check generated IDs, normalized fields and archive numbering."""
        body = {
            "name": name,
            "habitat": "River",
            "habits": "Swims",
            "description": "Seen at dusk",
            "tags": "water, dusk",
            "portrait": "unknown_portrait_v001.png",
            "links": [],
        }
        result = self.write(client, body)
        self.assertEqual(result.status_code, 201)
        key = result.json["key"]
        self.assertIsInstance(key, str)
        row = self.db.creatures.find_one({"_id": key})
        self.assertIsNotNone(row)
        self.assertEqual(row["id"], key)
        self.assertEqual(row["creator_id"], result.json["actor"])
        self.assertEqual(row["canonical"], name.casefold())
        self.assertEqual(row["tags"], ["water", "dusk"])
        self.assertEqual(row["archive_number"], number)
        self.assertEqual(row["revision"], 1)
        self.assertEqual(row["outgoing"], [])
        return key, body


class CreatureStorageTests(ArchiveClientTests):
    """Leave two linked specimens for the container recreation check."""

    def update_links(self, client, key, body, revision, links):
        """Read back the complete saved document after a successful edit."""
        result = self.write(client, {**body, "links": links}, key, revision)
        self.assertEqual(result.status_code, 200)
        row = self.db.creatures.find_one({"_id": key})
        self.assertEqual(row["id"], key)
        self.assertEqual(row["revision"], revision + 1)
        self.assertEqual(len(row["outgoing"]), len(links))
        for saved, submitted in zip(row["outgoing"], links, strict=True):
            self.assertEqual(saved["creator_id"], row["creator_id"])
            self.assertEqual(saved["source"], key)
            self.assertEqual(saved["target"], submitted["target"])
            self.assertEqual(saved["description"], submitted["description"])
        return row

    def test_creature_edits_and_independent_links(self):
        """Edit both directions, then clear and remove only the first."""
        app = create_app(db=self.db)
        alice = self.player(app, "Alice", signup=True)
        bob = self.player(app, "Bob", signup=True)
        fox, first = self.create(alice, "River Fox", 21)
        owl, second = self.create(bob, "River Owl", 22)
        self.assertEqual(self.db.counters.find_one({"_id": "slot"})["value"], 22)

        forward = [{"target": owl, "description": "Follows"}]
        reverse = [{"target": fox, "description": "Guides"}]
        initial = self.update_links(alice, fox, first, 1, forward)
        other = self.update_links(bob, owl, second, 1, reverse)
        self.assertNotEqual(initial["creator_id"], other["creator_id"])
        link_id = initial["outgoing"][0]["id"]
        self.assertNotEqual(link_id, other["outgoing"][0]["id"])

        first["name"] = "Silver Fox"
        forward[0]["description"] = "Follows at dawn"
        edited = self.update_links(alice, fox, first, 2, forward)
        self.assertEqual(edited["canonical"], "silver fox")
        self.assertEqual(edited["name"], first["name"])
        self.assertEqual(edited["archive_number"], 21)
        self.assertEqual(edited["outgoing"][0]["id"], link_id)
        self.assertEqual(self.write(alice, first, fox, 2).status_code, 409)
        self.assertEqual(self.write(bob, first, fox, 3).status_code, 403)
        self.assertEqual(self.db.creatures.find_one({"_id": fox}), edited)

        cleared = self.update_links(
            alice, fox, first, 3, [{"target": owl, "description": ""}]
        )
        self.assertEqual(cleared["outgoing"][0]["id"], link_id)
        self.update_links(alice, fox, first, 4, [])
        self.assertEqual(self.db.creatures.find_one({"_id": owl}), other)
        self.update_links(alice, fox, first, 5, forward)
