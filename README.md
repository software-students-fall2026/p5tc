# Final Project

An exercise to put to practice software development teamwork, subsystem communication, containers, deployment, and CI/CD pipelines. See [instructions](./instructions.md) for details.

## The Fern Postern lobby

The lobby is a watercolor study where a young wizard researches magical creatures.
The Compose desk sits on the left and the Archive cabinet on the right.
The wizard starts at the terrarium. Hold WASD or the arrow keys to walk.
Combine two directions to walk diagonally. Release the keys to finish a
step, or switch away from the window to stop immediately. Returning to
the lobby requires a fresh key press to move again.

### Preview locally

From the repository root, start a local server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory web/lobby
```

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
