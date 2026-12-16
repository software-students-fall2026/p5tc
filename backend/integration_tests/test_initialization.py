"""Check MongoDB initialization in the project created by test_mongodb.sh."""

import json
from collections import defaultdict

from backend.app import create_app
from backend.archive import SEEDS
from backend.integration_tests.support import MongoTestCase


class MongoInitializationTests(MongoTestCase):
    """Compare the first and second startup against the same real database."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        db = cls.db
        if db.list_collection_names():
            raise RuntimeError("Refusing to initialize a nonempty database")

        cls.app = create_app(db=db)
        cls.creatures = list(db.creatures.find().sort("archive_number", 1))
        cls.counters = list(db.counters.find())
        create_app(db=db)

    def test_ready_on_initialized_database(self):
        """Exercise the readiness read with the isolated PyMongo client."""
        response = self.app.test_client().get("/api/ready")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"status": "ready"})
        self.assertEqual(list(self.db.counters.find()), self.counters)

    def test_seed_creatures(self):
        """Compare stored fields and numbering with the original fixture."""
        seeds = json.loads((SEEDS / "creatures.json").read_text(encoding="utf8"))
        self.assertEqual(len(seeds), 20)
        self.assertEqual(len(self.creatures), len(seeds))
        self.assertEqual(self.counters, [{"_id": "slot", "value": 20}])
        for number, row in enumerate(self.creatures, 1):
            seed = seeds[number - 1]
            with self.subTest(creature=seed["id"]):
                self.assertEqual({key: row[key] for key in seed}, seed)
                self.assertEqual(row["_id"], seed["id"])
                self.assertEqual(row["canonical"], seed["name"].casefold())
                self.assertEqual(row["archive_number"], number)
                self.assertEqual(row["creator_id"], "system")
                self.assertEqual(row["revision"], 1)

    def test_seed_relationships(self):
        """Each directed pair keeps the first ID and all notes in file order."""
        edges = json.loads((SEEDS / "connections.json").read_text(encoding="utf8"))
        pairs = defaultdict(list)
        for edge in edges:
            pairs[edge["source"], edge["target"]].append(edge)
        self.assertEqual(len(edges), 35)
        self.assertEqual(len(pairs), 34)

        ids = {row["id"] for row in self.creatures}
        seen = []
        for row in self.creatures:
            for link in row["outgoing"]:
                pair = (row["id"], link["target"])
                seen.append(pair)
                self.assertIn(pair, pairs)
                self.assertEqual(link["source"], row["id"])
                self.assertIn(link["target"], ids)
                self.assertNotEqual(link["source"], link["target"])
                self.assertEqual(link["creator_id"], "system")
                self.assertEqual(link["id"], pairs[pair][0]["id"])
                notes = "\n".join(edge["description"] for edge in pairs[pair])
                self.assertEqual(link["description"], notes)
        self.assertCountEqual(seen, pairs.keys())

    def test_second_initialization_preserves_all_documents(self):
        """Catch duplicate creatures, appended links and counter changes."""
        rows = list(self.db.creatures.find().sort("archive_number", 1))
        self.assertEqual(rows, self.creatures)
        self.assertEqual(list(self.db.counters.find()), self.counters)
