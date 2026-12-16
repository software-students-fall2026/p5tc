# The Fern Postern — Backend API Contract

## 1. Overview

Signed-in players can browse all creatures, search the archive and create
entries. Only the author can edit an entry and its outgoing connections.
The backend uses temporary Mongomock storage by default. The
[MongoDB profile](../README.md#play-on-localhost) keeps records across restarts.

## 2. API conventions

Use the same site as the game. The session cookie identifies the signed-in
player, so keep it between requests. Send creature data as JSON with
`Content-Type: application/json`.

Use the returned `id` string in place of `{id}`. Built-in creatures have IDs
such as `lantern_fox`. New creatures get a 32-character hexadecimal UUID.

## 3. Sign-in and CSRF protection

`GET /` redirects visitors to `/auth/login` (`302`). For signed-in players,
`/`, `/auth/login` and `/auth/signup` redirect to `/game/`.

1. Get the HTML form (`200`) with `GET /auth/login` or `GET /auth/signup`.
   POST the form to the same path with `username`, `password` and the hidden
   `csrf` value. For sign-up, repeat the password in `confirm`.
2. Success redirects to `/game/` (`302`). Invalid values return the form
   with an error (`400`).
3. Call `GET /api/archive` for the new session's `csrf` token. Along with the
   cookie, send this token in the `X-CSRF-Token` header on creature writes
   and `POST /auth/logout`. Logout clears the session and returns `200` with
   `{"ok": true}`.

The token protects against cross-site request forgery (CSRF). On POST and
PUT, the server checks the token before login status. A missing or invalid
token can produce `403` even when the session has expired.

## 4. Endpoint summary

The two probes below are public. Liveness checks the HTTP process only.
Readiness reads the archive counter ID using the existing database client
with a two-second driver timeout. An absent counter or failed read returns
`503` with `{"status": "unavailable"}`. The container uses `HEAD /api/ready`
for the same database check and status without a response body. The probe
never writes and responses are not cached. Production Nginx rate-limits repeated readiness requests
from one IP (`429`). Successful API responses contain JSON except for the
empty session check.

| Method | Path | Success | Response |
| --- | --- | --- | --- |
| GET | `/api/health` | 200 | `{"status": "ok"}` |
| GET | `/api/ready` | 200 | `{"status": "ready"}` |
| GET | `/api/session` | 204 | Empty body |
| GET | `/api/archive` | 200 | Archive snapshot |
| GET | `/api/creatures` | 200 | Array of creatures, optionally filtered by `q` |
| GET | `/api/creatures/{id}` | 200 | One creature |
| POST | `/api/creatures` | 201 | Updated snapshot with the new creature's ID in `key` |
| PUT | `/api/creatures/{id}` | 200 | Updated snapshot with the edited creature's ID in `key` |

## 5. Creature data model

### Request fields for POST and PUT

Send **all seven fields** on both requests. Missing keys, extra keys and
`null` values fail validation. For text fields and connection notes, the
server checks length before trimming surrounding whitespace and rejects
NUL characters (`\u0000`).

| Field | JSON type | Rules |
| --- | --- | --- |
| `name` | String | Nonblank, up to 60 characters. Unique across the archive, ignoring case. |
| `habitat` | String | Nonblank, up to 60 characters. |
| `habits` | String | Nonblank, up to 500 characters. |
| `description` | String | Nonblank, up to 4,000 characters. |
| `tags` | String | Comma-separated, up to 300 characters. Use `""` for no tags. |
| `portrait` | String | Exact filename from an existing creature's `portrait`. |
| `links` | Array | Outgoing connections. Use `[]` for none. |

Each link takes exactly two strings. `target` must identify another existing
creature and can appear only once per request. `description` is a note of up
to 500 characters. An empty note keeps the connection.

Example request body for `POST /api/creatures`

```json
{
  "name": "Moonlit Fox",
  "habitat": "Mistwood Hollow",
  "habits": "Hunts at dusk.",
  "description": "A silver fox with glowing blue eyes.",
  "tags": "Forest, Nocturnal",
  "portrait": "unknown_portrait_v001.png",
  "links": [
    {"target": "lantern_fox", "description": "Follows its light."}
  ]
}
```

### Response fields for one creature

The server splits `tags` into an array, trims each tag and drops empty
entries. It returns `links` as `outgoing`, adding a connection ID, the source
creature's ID and the creator's ID. It also supplies the creature's `id`,
`archive_number`, `creator_id`, `author` and `revision`.

Use the `key` from the `201` response as `{id}` in `GET /api/creatures/{id}`.
The example below shows the detail response for Moonlit Fox. The same object
appears in the snapshot's `items` array. Generated IDs and archive numbers vary.

```json
{
  "id": "3946e3f311254684a737f1c797ab6ac8",
  "archive_number": 21,
  "creator_id": "f194fede4b974e7299561049d9ee350e",
  "author": "PlayerA",
  "revision": 1,
  "name": "Moonlit Fox",
  "habitat": "Mistwood Hollow",
  "habits": "Hunts at dusk.",
  "description": "A silver fox with glowing blue eyes.",
  "tags": ["Forest", "Nocturnal"],
  "portrait": "unknown_portrait_v001.png",
  "outgoing": [
    {
      "id": "0be9bfcaf4fa446685846621851cb85d",
      "source": "3946e3f311254684a737f1c797ab6ac8",
      "target": "lantern_fox",
      "creator_id": "f194fede4b974e7299561049d9ee350e",
      "description": "Follows its light."
    }
  ]
}
```

## 6. Reading and writing the archive

### Archive snapshots

`GET /api/archive` and successful creature writes return an object with five fields.

| Field | Meaning |
| --- | --- |
| `items` | All creatures in ascending `archive_number` order. |
| `actor` | The signed-in player's ID. |
| `username` | The player's display name. |
| `csrf` | The CSRF token for the `X-CSRF-Token` header. |
| `key` | `""` on archive reads, or the saved creature's ID after POST or PUT. |

### Search

`GET /api/creatures?q=moonlit` finds Moonlit Fox. The server trims the optional
`q` parameter and looks for that exact text anywhere in the name or habitat,
ignoring case. Results come back as an array in archive order. Omit `q` or
leave it blank for all creatures. If nothing matches, the response is `200` with `[]`.

### Author-only edits

The server allows PUT only when the creature's `creator_id` matches your
`actor`. Built-in entries belong to `system` and players cannot edit them.
Send the current `revision` in the `X-Revision` header. New entries start
at `1`, so the first edit uses `X-Revision: 1`. Each successful edit increases
`revision` by one and keeps the archive number.

PUT replaces the entire entry. Send the seven request fields again,
including every outgoing link you want to keep. Set `links` to `[]` to remove
all outgoing connections. Links from other creatures stay unchanged.

## 7. Errors

Check the response content type before reading JSON. JSON errors have an
`error` field. For example, a signed-in request for `GET /api/creatures/missing`
returns `404` with this body.

```json
{"error": "Unknown specimen."}
```

| Status | Cause |
| --- | --- |
| 400 | Malformed JSON or invalid form values (HTML). |
| 401 | A protected API request needs a valid session. Sign in again. |
| 403 | Missing or invalid CSRF token (HTML), or an attempt to edit someone else's entry (JSON). |
| 404 | Unknown creature ID on GET or PUT. |
| 409 | Missing or stale `X-Revision` on PUT. Reload the entry before editing. A database uniqueness conflict also returns 409. |
| 413 | Request body exceeds 1 MiB (HTML). |
| 415 | Creature write uses an unsupported content type (HTML). |
| 422 | Invalid fields, duplicate name detected during validation, invalid connection or non-integer `X-Revision`. |
| 503 | A database operation failed. Reload the archive before retrying a write, since the change may already have been saved. |

## 8. Current limitations

The API does not support deleting creatures, uploading images or paginating results.
