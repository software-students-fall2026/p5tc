# Decision log

## Lobby — ShiqiWang1115

### 2026-12-11 — Local previews for the lobby

Codex can edit files, run tests, and show me a local preview. That lets me
check each change without copying code between apps.

### 2026-12-11 — Review the layout first

I asked Codex to sketch layouts before writing code. In some sketches,
the entrances felt too close together, so I asked for more walking space
between the Compose desk on the left and the Archive cabinet on the right.

### 2026-12-11 — The Fern Postern

The early rooms felt cramped, and some later ones felt too empty. I chose
watercolor concept 74, The Fern Postern. The tall windows give the room
depth, and the books and instruments make it feel like a working lab.

### 2026-12-12 — Scope of the first PR

I limited the first PR to the artwork and layout so teammates could review
the room on its own. Walking, controls, and interactions stayed in the
prototype for later PRs. I asked Codex to show me the changes and test
results before any commit or push.

### 2026-12-12 — HTML and CSS

The prototype’s camera follows the wizard. The static lobby only needs to
resize with the window, so Codex used an HTML image with alt text and CSS
`object-fit: cover` to preserve the painting’s proportions.

### 2026-12-12 — Desktop and mobile

I wanted the room to fill the desktop window, but the first crop cut off
the signs on tablets. The painting now fills the screen at aspect ratios
from 8:5 to 12:5. Outside that range, Codex added blurred margins to keep
both entrances visible. In portrait, a prompt below the full painting
suggests turning the phone or tablet to landscape.

## Agent safeguards — ShiqiWang1115

### 2026-12-11 — Why I chose Codex (ShiqiWang1115)

I chose Codex so I could edit the lobby, preview it, and run tests in the
same local checkout. Writing everything by hand would give me more control.
Using a separate chat would mean copying changes back and forth. Codex
saves time, but I still need to review the diff and try the preview.

### 2026-12-12 — Supervision (ShiqiWang1115)

I put the permission changes on their own branch so the team can review
them separately from the lobby. I asked to see the changes and test results
before a commit. Another teammate must review each PR.

On December 13, I asked Codex to submit both PRs. Codex pushed the two
feature branches and kept the transcripts local for privacy review.

### 2026-12-12 — Checkout and recording (ShiqiWang1115 and Codex)

The chat stayed rooted in `lobby` after attaching the worktree. The commit
hook also expected a real `.git` directory. We switched to a standalone
clone. A session started there recorded on `agents`, and the original commit
hook rejected a multiline message. No instructor files needed changes.

### 2026-12-12 — Permissions (Codex, requested by ShiqiWang1115)

Use the workspace sandbox with network access off and explicit secret
denials. Ignoring files in Git alone would still let commands read them.
The project profile reserves pushes and pulls for the supervisor because
a force flag, forced refspec or rebase option can appear after the remote.

### 2026-12-12 — Git arguments (Codex, requested by ShiqiWang1115)

The old rules prompted for `git -C … rebase` and missed `--git-dir=…`.
We now block Git overrides and use a separate PreToolUse check for joined
and repeated options. Listing flag orders alone would miss valid combinations.
Tests check both denials and ordinary commands without executing risky examples.

### 2026-12-13 — Commit flags (Codex, requested by ShiqiWang1115)

Prefix rules missed `--amend` and `--no-verify` after other arguments.
Listing every possible order would be hard to maintain. The guard checks
each option and skips message text and paths after `--`.

### 2026-12-13 — Safeguard review (Codex, supervised by ShiqiWang1115)

Prefix rules alone missed history changes after extra Git options. The
guard checks the subcommand and the current branch. We change directories
or branches separately so a commit or merge uses the right branch check.
Dummy files also showed that protecting only home-directory credentials
left project copies readable. The sandbox now covers both locations.

## Field Archives client — Abyssjac

### 2026-12-13 — Recording and scope (Abyssjac)

Abyssjac moved development from a chat with the wrong working directory
to this standalone Jacky checkout. The first Stop event saved the matching
Codex transcript here. Abyssjac reserved Git publishing and review for
people and asked Codex to build a local client against replaceable seed data
while the team defines the database API. The earlier static lobby stays
available for comparison. The new entrance follows the supplied composition
with Archive on the left and Compose on the right.

### 2026-12-13 — Atlas direction (Codex, delegated by Abyssjac)

I chose Naturalist Atlas from four Waterpaint studies. The light paper
continues the hall palette, and a uniform circle has a predictable hit area
at different zoom levels. Field Journal leaves less room for the graph.
The terrain in Ecological Network competes with edges, and Botanical Archive
introduces a much darker screen between the hall and reading view.
The choice is pending human review.

### 2026-12-13 — Browser runtime (Codex)

I chose Brython with SVG and native form controls for this local prototype.
Pygame CE with Pygbag would need extra text editing, focus and scrolling
code. Package downloads failed during the initial Pygbag check, so its
browser performance remains untested. Python handles movement and scene
transitions. A JSON endpoint keeps storage separate from the browser.

### 2026-12-13 — Local desktop prototype (Abyssjac and Codex)

Abyssjac chose Pygame CE for the local milestone after the browser page
opened without artwork or input. The desktop entry loads the lobby directly
from disk. It opens a mock repository only when the player uses a station.
The web prototype remains separate. A service adapter can replace the
in-memory repository once the team defines the MongoDB-backed API.

### 2026-12-13 — Browsing individual specimens (Abyssjac and Codex)

Abyssjac replaced the searchable global graph with a scrolling cabinet.
Each numbered card opens a split overview. Opening either half gives the
network or full text more space. One card per neighbour keeps parallel
links readable. A stack remembers each visit and the cabinet scroll offset.
Edits last for this run only to keep mock records separate from future
shared data.

### 2026-12-13 — Local browser and accounts (Abyssjac and Codex)

Abyssjac clarified that local means a localhost website. We kept Pygame
for rendering and added an asynchronous Pygbag entry instead of maintaining
two sets of game logic. Nginx serves the build and proxies Flask on one
origin. Flask-Login keeps user identity on the server side of the API.
The default uses shared mock storage until the database team is ready.
An optional MongoDB profile uses the same adapter. The native entry remains
a renderer preview only. Container build and browser behaviour still need
verification because the Docker pipe and PyPI were unavailable.

### 2026-12-13 — One description per direction (Abyssjac and Codex)

Abyssjac selected free text and independent directions. We dropped type
selectors and multiple records. A blank note preserves its connection.
Only the source owner can change it. All signed-in readers see both sides.
Codex stored outgoing connections inside their source document so a single
revision-checked write saves an edit without replacing the other author's
links. The alternative of separate collections needs extra coordination on
a standalone MongoDB instance. Older seeds with repeated directed pairs
keep the descriptions together, in their original order.

### 2026-12-14 — One browser entry (Codex)

Opening HTML files from the checkout showed the older prototype or raw
Jinja tags. Play.cmd now waits for Compose and opens the public localhost
URL. Flask still selects sign-in or the generated Pygbag page from the
session. Renaming the template and labeling the earlier prototype make
the source files easier to distinguish from the running site.

### 2026-12-14 — Serve the Pygbag archive separately (Codex)

Abyssjac's browser reached the game page, then Nginx redirected the
Pygbag archive request to sign-in. We serve only the static game bundle
at its exact URL without a session check. The game page and data APIs
still require sign-in. The image build checks that the archive exists.

### 2026-12-14 — Package the browser Pygame wheel (Codex)

The browser downloaded the archive but received a 404 for the WebAssembly
Pygame wheel at /cdn/cp312/. Pin the Pygbag and CPython versions shown in
the browser log and copy the matching wheel into the client image. Skip
Pygbag's media prompt because the game has no audio. The browser also
starts with the canvas dimensions directly, without querying host displays.

### 2026-12-14 — Native browser client (Abyssjac and Codex)

Abyssjac approved ordinary HTML, CSS and JavaScript for the game client
after the Pygbag loader repeatedly failed on localhost. We chose DOM
controls and SVG lines so the browser can handle text input, focus, and
scrolling. Nginx serves the source files directly. Flask still verifies
sessions, author permissions and revisions. The archive rules and assets
carry over to the new UI. The superseded Pygame and Brython prototypes
were removed. The course hooks and the earlier teammate lobby are retained.

### 2026-12-14 — Connection notes belong to the source profile (Abyssjac)

The specimen overview shares the page grid below the header. Each
profile now shows its outgoing descriptions inline. The graph shows
directions and links to specimens. Connection lines do not open pages.
