"""Verify persisted data with a new client before Flask can reseed it."""

import os

from backend.app import create_app
from backend.integration_tests.support import archive_digest
from backend.integration_tests.test_storage import ArchiveClientTests


class MongoPersistenceTests(ArchiveClientTests):
    """Run only after the script replaces the MongoDB container."""

    def test_user_data_survives_recreation(self):
        """Recover the original accounts, records, links and sequence."""
        expected = os.environ["P5TC_EXPECTED_DIGEST"]
        self.assertEqual(archive_digest(self.db), expected)
        self.assertEqual(self.db.creatures.count_documents({}), 22)
        self.assertEqual(self.db.users.count_documents({}), 2)
        self.assertEqual(self.db.counters.find_one({"_id": "slot"})["value"], 22)

        fox = self.db.creatures.find_one({"archive_number": 21})
        owl = self.db.creatures.find_one({"archive_number": 22})
        self.assertEqual((fox["name"], fox["revision"]), ("Silver Fox", 6))
        self.assertEqual((owl["name"], owl["revision"]), ("River Owl", 2))
        self.assertEqual(fox["outgoing"][0]["target"], owl["id"])
        self.assertEqual(owl["outgoing"][0]["target"], fox["id"])

        app = create_app(db=self.db)
        self.assertEqual(archive_digest(self.db), expected)
        alice = self.player(app, "Alice")
        bob = self.player(app, "Bob")
        for client, row in ((alice, fox), (bob, owl)):
            self.assertEqual(
                client.get("/api/archive").json["actor"], row["creator_id"]
            )
            detail = client.get(f"/api/creatures/{row['id']}")
            self.assertEqual(detail.status_code, 200)
            self.assertEqual(detail.json["outgoing"], row["outgoing"])
        self.create(alice, "River Tern", 23)
