# Magical Creature Field Archives

Explore a watercolor study, browse numbered creature specimens and record
how animals interact. The game uses HTML, CSS and browser JavaScript.
Flask handles accounts, permissions and archive data.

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
invalidates sessions and discards mock accounts and edits. The MongoDB
profile keeps records in a named volume.

```sh
COMPOSE_DISABLE_ENV_FILE=1 ARCHIVE_STORE=mongo docker compose --profile mongo up --build --wait
```

On PowerShell, set `$env:COMPOSE_DISABLE_ENV_FILE="1"` and
`$env:ARCHIVE_STORE="mongo"` before running the MongoDB command. Use
`docker compose --profile mongo down` to stop the stack while retaining the volume.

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
