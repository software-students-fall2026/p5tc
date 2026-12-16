"""Shared checks for the disposable MongoDB server and its stored data."""

import hashlib
import json
import os
import unittest
from contextlib import contextmanager

from pymongo import MongoClient

from backend.app import database


@contextmanager
def verified_database():
    """Accept only the MongoDB 8 container identified by the test runner."""
    expected_host = os.getenv("P5TC_TEST_MONGO_HOST")
    if not expected_host or os.getenv("ARCHIVE_STORE") != "mongo":
        raise RuntimeError("Run these tests through scripts/test_mongodb.sh")

    db = database()
    with db.client:
        if not isinstance(db.client, MongoClient) or db.name != "archives":
            raise RuntimeError("Expected the PyMongo archives database")
        status = db.client.admin.command("serverStatus")
        if status["host"].split(":")[0] != expected_host:
            raise RuntimeError("Refusing to use a different MongoDB host")
        if not status["version"].startswith("8."):
            raise RuntimeError("Expected MongoDB 8")
        yield db


class MongoTestCase(unittest.TestCase):
    """Give each test class its own verified PyMongo connection."""

    @classmethod
    def setUpClass(cls):
        cls.db = cls.enterClassContext(verified_database())


def archive_digest(db):
    """Compare stable records across containers, excluding password hashes."""
    snapshot = {
        "creatures": list(db.creatures.find().sort("_id", 1)),
        "counters": list(db.counters.find().sort("_id", 1)),
        "users": list(db.users.find({}, {"username": 1, "handle": 1}).sort("_id", 1)),
    }
    return hashlib.sha256(json.dumps(snapshot, sort_keys=True).encode()).hexdigest()


if __name__ == "__main__":
    with verified_database() as archive:
        print(archive_digest(archive))
