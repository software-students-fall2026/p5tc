"""A public snapshot and a writer that only accepts the author's outgoing links."""

import json
from pathlib import Path
from uuid import uuid4

FIELDS = {"name": 60, "habitat": 60, "habits": 500, "description": 4000, "tags": 300}
SEEDS = Path(__file__).resolve().parent / "data"
SYSTEM = "system"


def seed_rows(folder=SEEDS):
    """Fold historical records in the same direction without losing their notes."""
    items = json.loads((folder / "creatures.json").read_text(encoding="utf8"))
    edges = json.loads((folder / "connections.json").read_text(encoding="utf8"))
    for number, item in enumerate(items, 1):
        outgoing = {}
        for edge in edges:
            if edge["source"] != item["id"]:
                continue
            target = edge["target"]
            link = outgoing.setdefault(target, dict(
                id=edge["id"], creator_id=SYSTEM, source=item["id"],
                target=target, description=""))
            link["description"] = (link["description"] + "\n" + edge["description"]).strip()
        yield dict(item, archive_number=number, creator_id=SYSTEM,
                   author="Field Archives", outgoing=list(outgoing.values()), revision=1)


def validate(payload, items, key, actor, username, number):
    """Build the entire replacement before storing anything. Never trust client IDs."""
    previous = items.get(key)
    if key and not previous:
        raise KeyError(key)
    if previous and previous["creator_id"] != actor:
        raise PermissionError("Only the author can change this entry.")
    if not isinstance(payload, dict) or set(payload) != set(FIELDS) | {"portrait", "links"}:
        raise ValueError("Unexpected entry fields.")
    row = {}
    for field, limit in FIELDS.items():
        value = payload[field]
        if not isinstance(value, str) or len(value) > limit or "\x00" in value:
            raise ValueError(f"Invalid {field}.")
        row[field] = value.strip()
        if not row[field] and field != "tags":
            raise ValueError(f"Please enter {field}.")
    if any(item["name"].casefold() == row["name"].casefold() and other != key
           for other, item in items.items()):
        raise ValueError("That name is already in the archive.")
    if not isinstance(payload["portrait"], str) or payload["portrait"] not in {
        item["portrait"] for item in items.values()
    }:
        raise ValueError("Please select a portrait.")
    row["tags"] = [tag.strip() for tag in row["tags"].split(",") if tag.strip()]
    key = key or uuid4().hex
    old = {edge["target"]: edge for edge in previous["outgoing"]} if previous else {}
    if not isinstance(payload["links"], list):
        raise ValueError("Invalid connections.")
    outgoing = {}
    for link in payload["links"]:
        if not isinstance(link, dict) or set(link) != {"target", "description"}:
            raise ValueError("A connection accepts only a target and a description.")
        target, note = link["target"], link["description"]
        if not isinstance(target, str) or target not in items or target == key:
            raise ValueError("Choose another existing animal.")
        if target in outgoing:
            raise ValueError("This connection already exists.")
        if not isinstance(note, str) or len(note) > 500 or "\x00" in note:
            raise ValueError("Invalid description.")
        outgoing[target] = dict(id=old[target]["id"] if target in old else uuid4().hex,
                                source=key, target=target, creator_id=actor,
                                description=note.strip())
    return dict(row, id=key, creator_id=actor, author=username,
                archive_number=previous["archive_number"] if previous else number,
                portrait=payload["portrait"], outgoing=list(outgoing.values()),
                revision=previous["revision"] + 1 if previous else 1)

