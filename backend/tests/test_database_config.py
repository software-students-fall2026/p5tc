"""Exercise storage selection without creating database clients."""

import unittest
from unittest.mock import patch

from backend.app import database


class DatabaseConfigTests(unittest.TestCase):
    """Check ARCHIVE_STORE without running the Flask app factory."""

    def setUp(self):
        self.mock_client = self.enterContext(patch("mongomock.MongoClient"))
        self.mongo_client = self.enterContext(patch("backend.app.MongoClient"))
        self.environment = self.enterContext(patch("os.environ", {}))

    def assert_mock_storage(self):
        """Only Mongomock should supply the archives database."""
        self.assertIs(database(), self.mock_client.return_value.archives)
        self.mock_client.assert_called_once_with()
        self.mongo_client.assert_not_called()

    def test_unset_store_defaults_to_mock(self):
        """An absent setting selects the local default."""
        self.assert_mock_storage()

    def test_mock_store(self):
        """The explicit mock setting selects Mongomock."""
        self.environment["ARCHIVE_STORE"] = "mock"
        self.assert_mock_storage()

    def test_mongo_store(self):
        """The mongo setting selects the PyMongo archives database."""
        self.environment["ARCHIVE_STORE"] = "mongo"
        self.assertIs(database(), self.mongo_client.return_value.archives)
        self.mongo_client.assert_called_once_with(
            "mongodb://mongodb:27017", serverSelectionTimeoutMS=5000
        )
        self.mock_client.assert_not_called()

    def test_unsupported_store_fails_before_client_creation(self):
        """Reject typos, empty values and incorrect capitalization."""
        for value in ("mngo", "", "MONGO"):
            with self.subTest(value=value):
                self.environment["ARCHIVE_STORE"] = value
                with self.assertRaises(ValueError) as error:
                    database()
                message = str(error.exception)
                self.assertIn("ARCHIVE_STORE", message)
                self.assertIn("mock", message)
                self.assertIn("mongo", message)
                self.mock_client.assert_not_called()
                self.mongo_client.assert_not_called()
