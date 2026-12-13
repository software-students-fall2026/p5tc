# Final Project

An exercise to put to practice software development teamwork, subsystem communication, containers, deployment, and CI/CD pipelines. See [instructions](./instructions.md) for details.

## The Fern Postern lobby

The lobby is a watercolor study where a young wizard researches magical creatures.
The Compose desk sits on the left and the Archive cabinet on the right.
The wizard leans over the terrarium. Movement, controls, and interactions
will come later.

### Preview locally

From the repository root, start a local server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory web/lobby
```

Open [the lobby](http://127.0.0.1:8000/) in a wide browser window.
Resize it to check that the wizard stays on the same floor tile and both
signs remain visible. The [pose sheet](http://127.0.0.1:8000/tests/poses.html)
shows all five still poses side by side for checking the coat hems, shoes,
and contact shadows.

Press `Ctrl+C` in the terminal to stop the server.
