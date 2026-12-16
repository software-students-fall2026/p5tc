"""Check the archive's unique indexes directly on MongoDB."""

from uuid import uuid4

from pymongo.errors import DuplicateKeyError

from backend.integration_tests.support import MongoTestCase


class MongoIndexTests(MongoTestCase):
    """Check both the index definitions and the server's write enforcement."""

    def test_unique_indexes(self):
        """Each application key needs an unconditional single-field index."""
        for collection, field in (
            (self.db.users, "handle"),
            (self.db.creatures, "canonical"),
            (self.db.creatures, "archive_number"),
        ):
            with self.subTest(collection=collection.name, field=field):
                indexes = list(collection.list_indexes())
                self.assertTrue(
                    any(
                        index["key"] == {field: 1}
                        and index.get("unique")
                        and not index.get("sparse")
                        and "partialFilterExpression" not in index
                        for index in indexes
                    ),
                    indexes,
                )

    def assert_duplicate_keys(self, collection, existing, fresh):
        """Copy one existing key at a time, keeping every other key distinct."""
        for field in fresh:
            with self.subTest(collection=collection.name, field=field):
                candidate = {**fresh, field: existing[field]}
                with self.assertRaises(DuplicateKeyError) as caught:
                    result = collection.insert_one(candidate)
                    # Only an unexpectedly accepted probe needs removal.
                    collection.delete_one({"_id": result.inserted_id})
                error = caught.exception
                self.assertEqual(error.code, 11000)
                self.assertEqual(error.details["keyPattern"], {field: 1})
                self.assertEqual(error.details["keyValue"], {field: existing[field]})

    def test_duplicate_user_keys(self):
        """Reject duplicate user IDs and handles independently."""
        user = {"_id": uuid4().hex, "handle": uuid4().hex}
        self.db.users.insert_one(user)
        self.addCleanup(self.db.users.delete_one, {"_id": user["_id"]})
        self.assert_duplicate_keys(
            self.db.users, user, {"_id": uuid4().hex, "handle": uuid4().hex}
        )

    def test_duplicate_creature_keys(self):
        """Reject duplicate creature IDs, canonical names and archive numbers."""
        seed = self.db.creatures.find_one({"creator_id": "system"})
        self.assertIsNotNone(seed)
        counter = self.db.counters.find_one({"_id": "slot"})
        fresh = {
            "_id": uuid4().hex,
            "canonical": uuid4().hex,
            "archive_number": counter["value"] + 1,
        }
        self.assert_duplicate_keys(self.db.creatures, seed, fresh)
