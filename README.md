# Magical Creature Field Archives

[![Frontend CI/CD](https://github.com/software-students-fall2026/p5tc/actions/workflows/frontend.yml/badge.svg?branch=main)](https://github.com/software-students-fall2026/p5tc/actions/workflows/frontend.yml)
[![Backend CI](https://github.com/software-students-fall2026/p5tc/actions/workflows/backend.yml/badge.svg?branch=main)](https://github.com/software-students-fall2026/p5tc/actions/workflows/backend.yml)
[![Deploy to DigitalOcean](https://github.com/software-students-fall2026/p5tc/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/software-students-fall2026/p5tc/actions/workflows/deploy.yml)

Explore a watercolor study, browse numbered creature specimens and record
how animals interact. The game uses HTML, CSS and browser JavaScript.
Flask handles accounts, permissions and archive data.

The team includes [Abyssjac](https://github.com/Abyssjac),
[jessiezhang218](https://github.com/jessiezhang218),
[ShiqiWang1115](https://github.com/ShiqiWang1115) and
[TonyyZhou](https://github.com/TonyyZhou). See the
[decision log](ai/decisions.md) and [team report](ai/report.md) (pending).

## Play on localhost

Start Docker Desktop in Linux container mode. On Windows, double-click
**Play.cmd**. On other platforms, run the following from the repository root.

```sh
COMPOSE_DISABLE_ENV_FILE=1 docker compose up --build --wait
```

Open [Field Archives](http://localhost:8000/) and sign in or create a local
account. The game client is served through Nginx and depends on browser
features only. The initial Docker build downloads the base images and Python
dependencies. Docker publishes only the loopback port.

If you are replacing an older version while the backend is running, update
the client alone to keep the live mock data and session.

```sh
COMPOSE_DISABLE_ENV_FILE=1 docker compose up --build --wait --no-deps game-client
```

The default uses shared, temporary Mongomock storage. A backend restart
invalidates sessions and discards mock accounts and edits.

### Run the app with MongoDB 8

For the isolated [integration tests](#isolated-mongodb-integration-tests),
skip this section. The test script starts its own MongoDB instance.

For persistent local data, start the stack from the repository root.
`--profile mongo` starts the database and `ARCHIVE_STORE=mongo` selects it
in Flask. Both settings are needed. Switching a running mock backend to
MongoDB discards its temporary data.

```sh
COMPOSE_DISABLE_ENV_FILE=1 ARCHIVE_STORE=mongo docker compose --profile mongo up --build --wait
```

On PowerShell, set `$env:COMPOSE_DISABLE_ENV_FILE="1"` and
`$env:ARCHIVE_STORE="mongo"` before running the `docker compose` part.
Flask creates the indexes and inserts missing seed creatures on startup.
The project's `archives` volume stores MongoDB data at `/data/db`.
To stop the app and keep that volume, run
`COMPOSE_DISABLE_ENV_FILE=1 docker compose --profile mongo down` in a POSIX
shell or `docker compose --profile mongo down` in the same PowerShell session.
Sign in again after restarting the backend.

## Production on DigitalOcean

Follow the [production runbook](docs/production.md) to install the first
release, verify IP HTTPS and schedule renewal on the 512 MB Droplet.
Then [prepare automatic updates](docs/production.md#8-enable-automatic-updates).
The [deployment workflow](.github/workflows/deploy.yml) checks that both
publishers succeeded on the current full `main` SHA. It compares their
push digests with [backend](https://hub.docker.com/r/tonyyzzz/p5tc-backend)
and [web](https://hub.docker.com/r/tonyyzzz/p5tc-web) on Docker Hub. The
[production stack](compose.production.yaml) pulls by digest and uses Atlas
Free. No builds or local database run on the Droplet. Failed activation
triggers recovery. [Manual rollback](docs/production.md#recovery-and-later-manual-releases)
remains available.

Keep the existing repository secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`
for publishing. Add `DEPLOY_SSH_KEY` only to the `production` environment
restricted to the `main` branch. Set repository variables `DROPLET_IP`
and `DEPLOY_HOST_KEY`, then set `DEPLOY_ENABLED=true` last. PRs never run
this workflow. Keep Atlas credentials and the Flask signing key on the server.

`GET /api/health` checks HTTP liveness. [`GET /api/ready`](docs/api-contract.md#4-endpoint-summary)
also checks read access to the initialized archive. Check both before
opening the game. With the Compose plugin installed, run
`python3 -m unittest discover -s deploy/tests -v` and
`bash scripts/test_production.sh`. With Docker running, use
`bash scripts/smoke_production.sh` to exercise the temporary HTTP listener
and the production HTTPS configuration separately.

### Production backend with MongoDB Atlas Free

The local Compose commands above keep using Mongomock or local MongoDB 8.
For production, supply all six settings in [env.example](env.example) to
the backend process at runtime. The example contains dummy values. The
application does not load a file automatically. Keep real values out of
source control, Docker images, prompts and logs.

- Set `APP_ENV=production` and `ARCHIVE_STORE=mongo` explicitly. If any of
  `MONGO_HOST`, `MONGO_APP_USERNAME` or `MONGO_APP_PASSWORD` is present,
  even if blank, omitting `APP_ENV` stops startup. With none of these
  settings, omitting `APP_ENV` still selects development. Production
  rejects mock storage and missing or blank settings.
- Use the Atlas cluster hostname alone for `MONGO_HOST`, such as
  `cluster0.example.mongodb.net`. Omit the URI scheme, credentials, port
  and query string. PyMongo uses SRV discovery and TLS certificate and
  hostname verification.
- In Atlas, restrict network access to the Droplet's outbound IP. Give
  the application database user only `readWrite` on `archives` and restrict
  it to the intended cluster. Supply its username and unencoded password
  as `MONGO_APP_USERNAME` and `MONGO_APP_PASSWORD`. Atlas authenticates the
  user against `admin`. The backend creates indexes and seeds `archives`
  at startup using the same account.
- Serve the site over HTTPS. Use a separate, randomly generated
  `FLASK_SECRET_KEY` with at least 32 bytes of randomness and keep it
  stable across workers and deployments. Startup rejects the example
  key, repeated patterns and keys with fewer than 32 characters or
  8 distinct characters after trimming outer whitespace. These checks
  cannot verify randomness. Replacing the key invalidates existing login
  cookies. Production cookies use `Secure`, `HttpOnly` and `SameSite=Lax`.

The backend unit tests use dummy settings and simulate the Atlas client.
The isolated MongoDB integration tests below still use a local container.

## Explore

- Walk with WASD or the arrow keys, or drag the joystick with a mouse or
  finger. Drag farther to speed up. The joystick fades as you approach it.
- Walk up to the Archive cabinet on the left or the Compose desk on the
  right. Press E, click the prompt or tap it. If you're on the front edge
  of the floor, walk toward the furniture until the prompt appears.
- Scroll the Archive and click a numbered specimen. The left panel opens its
  relationships and the right panel opens the full entry. Click a creature
  card in the relationship graph to explore its profile.
- Read outgoing connection descriptions below each creature's profile.
  Open the other creature's profile to read its description of the reverse
  connection, if one exists.
- Press Esc to return one screen. Archive brings you back to the cabinet.
- Compose creates a specimen. Edit entry appears for its author. Add a
  connection from your own specimen and give it an optional description.
  Clearing the text preserves the connection. Removing one direction leaves
  the opposite direction intact. Changes apply when you save the entry.

## Backend CI and Docker Hub publishing

On pull requests targeting `main` and pushes to `main`,
[Backend CI](https://github.com/software-students-fall2026/p5tc/actions/workflows/backend.yml) runs the
Python 3.12 unit tests, requires at least 80% backend coverage and builds
`backend:ci`. Only successful pushes to `main` publish that same image to
[tonyyzzz/p5tc-backend on Docker Hub](https://hub.docker.com/r/tonyyzzz/p5tc-backend).
The workflow pushes the full commit SHA tag first, then `latest`. Use the
full SHA to select the backend and frontend images for the same commit.

## Frontend CI/CD

Pull requests targeting `main` and pushes to `main` must reach 80% line
coverage in each Node.js 24 suite and pass the frontend Docker build
and audio check. Only pushes to `main` that pass all checks publish to
[tonyyzzz/p5tc-web on Docker Hub](https://hub.docker.com/r/tonyyzzz/p5tc-web)
with the commit SHA and `latest` tags.

## Docker Hub credentials for both workflows

A maintainer sets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` as repository
secrets in GitHub Actions. The token needs write access to both image
repositories. Publishing fails before login if either secret is missing.
Pull request checks and local development require neither secret.

## Development checks

```sh
node --test --experimental-test-coverage --test-coverage-include='web/game/*.js' --test-coverage-include='Assets/character/*.js' --test-coverage-lines=80 web/game/tests/*.test.js Assets/character/tests/*.test.mjs
python -m pip install -r backend/requirements.txt
python -m unittest discover -s backend/tests -v
```

The [walk study](Assets/character/walk_preview.html) and the game share
`Assets/character/walking.js` and `walking.css`. Docker serves both under
`/game/`. The frame inspector is only part of the walk study.

The browser smoke test uses Playwright as a development tool and mocks HTTP.
With Playwright installed, run `node web/game/tests/browser.cjs`. Set
`ARCHIVE_BROWSER_CHANNEL=msedge` to use an installed Microsoft Edge. To check
the real stack, open the localhost URL, sign in, move left and press E to
open Archive. Create an entry, add a connection, edit its note and sign out.

The [client](web/game/) consumes the [Flask service](backend/). The
[fixtures](backend/data/) start the archive with 20 system-owned specimens
and 34 directed connections. Browse the
[asset preview](Assets/asset_preview.html) and [manifest](Assets/AssetManifest.md).
The [course instructions](instructions-agentic.md) describe the team deliverables.

### Isolated MongoDB integration tests

From the repository root on macOS or Linux, use Bash, Python 3 and a
running Docker engine with the Compose plugin (including `up --wait`).
The Docker daemon needs access to the checkout for a read-only test mount.
The application stack can stay stopped. Use the same command on a CI runner
with a local Docker daemon.

```sh
bash scripts/test_mongodb.sh
```

The script creates a fresh `p5tc-it-<uuid>` Compose project with its own
network and volume and publishes no ports. It runs the tests in the backend
image in three stages. Use the script for the full sequence because each
stage needs the state left by the previous one.

1. Verify that PyMongo reached the new MongoDB 8 container and the database
   is empty. Check 20 creatures, 34 embedded links and the archive counter
   against the fixtures, then confirm a second startup leaves them unchanged.
2. Check unique indexes and duplicate-key rejection directly in MongoDB.
   Use two Flask sessions to create and edit creatures, update one direction
   of a relationship and confirm the reverse link survives its removal.
3. Replace the MongoDB container, verify that its ID changed and its original
   volume is mounted at `/data/db`, and recheck the indexes. Before Flask
   initializes, compare the creatures, counters and account identities
   against a checksum taken just before replacement. Sign back in and
   verify that the next creature receives archive number 23.

Expect three `OK` summaries and a zero exit code. The script exits nonzero
on test or cleanup failure. On normal exit or Ctrl+C, it tears down its own
project and checks the volume's ownership before requesting removal. A
forced kill or Docker outage can leave test resources behind. Use the
printed project name to identify them.

### Character B artwork

The lobby uses the [Waterpaint profile](.agents/skills/art-style-library/references/styles/waterpaint.md)
from [Art Style Library](.agents/skills/art-style-library/SKILL.md). The checkout
includes the Waterpaint references supplied with the brief. The
[pose studies](Assets/character/pose_prompts.md) and
[walking cycles](Assets/character/walk_prompts.md) record the prompts and
source sheets used for B.

## Earlier static preview — The Fern Postern

The lobby is a watercolor study where a young wizard researches magical creatures.
The Compose desk sits on the left and the Archive cabinet on the right.
The wizard starts at the terrarium. Hold WASD or the arrow keys to walk.
Combine two directions to walk diagonally. Release the keys to finish a
step, or switch away from the window to stop immediately. Returning to
the lobby requires a fresh key press to move again.

### Preview locally

From the repository root, start a local server with Python 3.

```sh
python3 -m http.server 8081 --bind 127.0.0.1 --directory web/lobby
```

Open [the lobby](http://127.0.0.1:8081/) in a wide browser window.
Open [the lobby](http://127.0.0.1:8000/) in a wide browser window.
Walk across the room and up the aisles on either side of the terrarium.
Resize the window to check that the wizard stays on the same floor tile.
The [pose sheet](http://127.0.0.1:8000/tests/poses.html)
shows all five still poses side by side for checking the coat hems, shoes,
and contact shadows.

Press `Ctrl+C` in the terminal to stop the server.

### Test the lobby

From the repository root, run the movement and drawing tests with Node.js 24.
They use the built-in test runner and need no package installation.

```sh
node --test --experimental-test-coverage --test-coverage-include='web/lobby/*.js' --test-coverage-lines=80 web/lobby/tests/*.test.mjs
```
