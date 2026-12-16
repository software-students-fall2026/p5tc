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

### 2026-12-13 — Standing wizard (ShiqiWang1115 and Codex)

ShiqiWang1115 asked to keep the prototype’s latest proportions and leave
movement, controls, and interactions for later PRs. The original study
painting still shows tall boots. Codex kept the painted coat and drew
the prototype’s fitted trousers and low Oxford shoes beneath it. Each
sole anchors its own shadow.

Codex drew the study pose once on a 960 × 1280 canvas to keep the
watercolor details sharp. CSS scales and crops the wizard and room
together. This keeps the feet on the same tile without the prototype’s
moving camera. A separate pose sheet lets reviewers compare the five
stances without adding controls to the lobby.

### 2026-12-13 — Version B shoes (ShiqiWang1115 and Codex)

ShiqiWang1115 thought the shoes looked small for an adult and asked
for a longer toe box with the heels, ankles, and leg proportions fixed.
Codex first set `toeExtension` to `4.8`, adding about 7% to the original
shoe length in profile.

ShiqiWang1115 compared that version (A) with two further increases,
3% (B) and 6% (C), and chose B. Codex changed `toeExtension` from
`4.8` to `7.0`. The extra length ahead of the laces kept the wizard’s
stance intact. ShiqiWang1115 reviewed the updated preview and confirmed
the proportions looked right.

### 2026-12-13 — Keyboard walking (ShiqiWang1115 and Codex)

ShiqiWang1115 asked to reuse the fern-prototype walk cycle, keep the
current wizard and B shoes, and defer the joystick and interactions.
Codex kept the painted poses and adapted the prototype's foot placement,
arm swing and turns. A half-stride launch lets the longer toe roll
before the trailing knee passes the hip. The shorter prototype launch
made that knee pass too soon in the gait tests.

Codex used the floor outline for both the moving wizard and the next
footfall. Checking the body alone let a shoe reach onto the terrarium
base. Wide windows also need to keep the trailing shoe in view as
the wizard walks away. Releasing a key lets the step finish, while
leaving the tab cancels movement immediately to prevent a stuck key.

### 2026-12-14 — Review of keyboard walking (ShiqiWang1115 and Codex)

ShiqiWang1115 will handle human verification and asked Codex to
prepare the draft without committing or pushing. Codex compared
`walk` at `0f2978e` with the team’s `main` at `11a8b1c` on GitHub. The local
`origin/main` still pointed to the room before the wizard was added.
GitHub showed one merge commit and no file differences from the base
of `walk`, so a local merge would add no changes to test.

Codex kept the keyboard and drawing tests in Node’s built-in test
runner. A controlled clock lets the tests interrupt a turn or a step
at the same instant on every run. Checking only the final position
would miss a sliding shoe or an extra frame after focus loss.

All 17 lobby tests passed with 99.69% line coverage. A separate
rendering check kept the head and shoes in view across 555 frames at
12:5. Seven safeguard tests passed. The active sandbox blocked the
dummy file setup for `test_secret_files`. Codex left the protections
and test intact and recorded the blocked check separately.

### 2026-12-14 — Lobby joystick (ShiqiWang1115 and Codex)

ShiqiWang1115 approved a large translucent joystick in the bottom-right
corner and left Compose and Archive for later. Codex anchored the control
outside the moving painting so the wizard can walk without shifting the
stick under a finger.

Mouse and touch share one captured pointer. Simulating key presses would
discard small changes in drag distance, and a second animation loop could
move the wizard twice per frame. The joystick supplies direction and
strength to the same walker as the keyboard. We keep tracking held keys
during a drag so releasing the stick restores WASD or arrow input.

### 2026-12-14 — Character B pose review (ShiqiWang1115 and Codex)

ShiqiWang1115 chose Waterpaint B and asked to review walking and turning
before switching the live character. Codex kept the original naturalist
sprite available and registered three separate review sheets. Each sheet
has its own asset ID so it can be revised without replacing the others.
The first three depth studies had repeated steps or background color.
The fourth keeps alternating steps and transparent space around each pose.

The pose viewer uses the existing hall and separate HTML controls. This
lets the reviewer compare the same frames at the hall scale and close up
without baking labels or scenery into the art. Playback timing is provisional.

### 2026-12-14 — Station buttons (ShiqiWang1115 and Codex)

ShiqiWang1115 requested mouse and touch access to both E prompts. Codex
used native buttons and the same station check as keyboard E. Separate
touch and click handlers could open a station twice for one tap. The
buttons stay independent of the artwork and the pending movement changes.

### 2026-12-14 — Character B walk cycles (ShiqiWang1115 and Codex)

ShiqiWang1115 chose frame-by-frame animation and requested a playable
review before integration. Codex kept the first pose studies intact and
packed ten drawings for each side and eight for each depth direction.
Whole drawings preserve B’s proportions through each step. Stretching
the legs between poses could distort the boots and coat.

The review page uses distance traveled to time the steps, so easing off
the joystick slows the gait. A separate close-up loop lets the reviewer
check both footfalls even when the hall floor limits forward travel.
The live client keeps its existing character pending review.

### 2026-12-14 — Joystick visibility (ShiqiWang1115 and Codex)

ShiqiWang1115 asked to keep the joystick in place and leave B visible
near it. Codex used the distance on screen to fade the whole control
to 30% opacity and restore it as B moves away. A fixed location in the
hall would trigger the fade too early when the camera pans on phones.
The joystick keeps its original size and responds throughout the fade.

### 2026-12-14 — Main hall integration (ShiqiWang1115 and Codex)

ShiqiWang1115 approved the walk study and requested integration into
Jacky’s game before any commit or push. The game and study now share
the same sprite renderer, movement loop and joystick. Docker copies
the two shared files into the game client. Keeping them beside the
study also lets the existing Assets preview run on its own.

The cabinet and desk use B’s foot position in both directions. Checking
only the horizontal position allowed interactions from the front edge
of the floor. Keyboard E and the buttons call the same station check.
Entering a station releases the joystick and held keys immediately so
returning from a form requires fresh input.

The 12 game and walk study tests passed with 95.34% line coverage.
The 22 earlier lobby tests passed. Docker Compose configuration and
the build file list passed local checks. The session could not connect
to the Docker engine, and browser access to localhost was blocked.
Codex prepared a separate offline trial with temporary sample records
and left the existing backend untouched.

### 2026-12-15 — Lobby privacy and resize checks (ShiqiWang1115 and Codex)

ShiqiWang1115 asked to hide the lobby username and keep Log out working.
Codex removed the name from the lobby markup and stopped inserting it
after archive requests. The client still uses the session information
needed for logout and record ownership. The tests check that a failed
logout can be retried and that success returns the player to sign-in.

The browser test waits for the rendered stage to match the intended
size before measuring the joystick. A fixed delay could finish before
the resize handler ran. The same check covers the square viewport.

The local exclusion covered the whole art library. Codex selected the
four Waterpaint files from the supplied brief so the team can review
the profile and both examples without adding the unrelated styles.

### 2026-12-15 — Character sprite retries (ShiqiWang1115 and Codex)

Retry each failed sheet twice in the shared game and walk preview loader.
A fresh image handles each attempt, including retries for incorrect dimensions.
Restarting the whole batch would reload valid sheets. Reporting each failure
separately would overwrite earlier filenames in the shared status area, so
show one message with all exhausted filenames once every sheet has settled.

### 2026-12-16 — Frontend README and previews (ShiqiWang1115 and Codex)

ShiqiWang1115 asked Codex to keep the existing Archive and Compose
instructions and focus new text on the lobby, previews and frontend CI/CD.
A shared walkthrough would confuse players because the desk and cabinet
switch sides in the demo. Both demo links now use port 8081, leaving
port 8000 for the full game.

### 2026-12-16 — One playable lobby (ShiqiWang1115 and Codex)

ShiqiWang1115 chose the watercolor game as the only playable lobby.
Deleting the old lobby and pose sheet would break bookmarks, so Codex
redirected both pages to the home page used by `Play.cmd`. Flask sends
guests to sign-in and signed-in players to the game. The movement and
drawing tests still run alongside new checks for both redirects.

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
### 2026-12-13 — Permissions for the wizard chat (ShiqiWang1115 and Codex)

The wizard chat started with Full Access. The checkout defaulted to
`p5tc` once we brought in the safeguards from `main`, but the open chat
kept its earlier permissions. Running individual checks in the sandbox
would still leave other commands unrestricted.

ShiqiWang1115 approved the Git guard in `/hooks` and switched the chat to
`p5tc`. Codex verified the active turn uses workspace writes, blocks
network access by default, and sends approval requests to ShiqiWang1115.
Codex also confirmed that PreToolUse, Stop, and SessionEnd were trusted.
We kept the instructor's recording hooks and the original transcripts intact.

## Backend API — jessiezhang218

### 2026-12-15 — Creature detail IDs (jessiezhang218 and Codex)

The detail route looks up the existing string `_id` directly. Converting it
to a MongoDB `ObjectId` would break lookups for both seeded IDs such as
`lantern_fox` and the UUID strings assigned to new creatures.

### 2026-12-14 — API scope

I split the API documentation into smaller PRs so the team
can review the Creature model before finalizing the endpoints.

### 2026-12-15 — Creature validation tests (jessiezhang218)

We reused the Flask test helpers so we could check HTTP 422 and unchanged
records and counters together. Testing the validator alone would miss writes.

### 2026-12-15 — Align the API contract with the backend (jessiezhang218 and Codex)

The original contract described a proposed Creature model that the backend
rejects. We considered keeping it as a future design, but that would leave
readers unsure which fields to send. We documented the current routes and
separated request and response examples so clients can submit valid edits.

### 2026-12-14 — Creature model

I made name, appearance, and habitat required.
I also considered supporting external image URLs only.

The optional image_url supports both external URLs and local
image paths so we can use our own illustrations without
building an upload service.

The MongoDB ID format still needs confirmation from Tony.

### 2026-12-14 — Creature search (jessiezhang218 and Codex)

GET `/api/creatures` returns a JSON list of the same records shown in the
archive. The planned model uses different fields, so reusing `records()`
keeps the existing fields and archive order without guessing how to map them.
For this small archive, a case-folded substring check on name and habitat
keeps the search literal and avoids a second database query implementation.

### 2026-12-15 — Backend CI (jessiezhang218 and Codex)

jessiezhang218 approved a separate backend workflow for every push and
pull request targeting `main`. A backend path filter could skip shared
changes that affect the service. The job only needs `contents: read`.

Python 3.12 matches the backend image. The existing unit tests use Mongomock,
so a MongoDB service would add setup time without exercising more code.
CI installs coverage separately from the runtime requirements and enforces
80% coverage of backend code, excluding the tests. After both checks pass,
Docker builds from the repository root because the Dockerfile copies paths
that start with `backend/`.

Docker Hub publishing and DigitalOcean deployment remain pending until the
team agrees on the image repository, deployment target, persistent storage
and who will configure GitHub Actions secrets. Future releases will run only
after successful checks on pushes to `main`.

## 2026-12-15 — Game lobby layout

Owner: ShiqiWang1115 (layout). Codex kept the full 16:9 hall visible and
sized lobby controls in screen pixels. Cropping could hide an entrance,
and scaling the entire interface made phone labels too small. The shared
walker already positions the character by percentage, so the lobby can
resize independently without changing movement or the other game screens.

ShiqiWang1115 chose Mali SemiBold and title case for the lobby. The labels
are centered independently of the nearby E prompt. Keeping the original
Log out label as an invisible sizing reference prevents font swaps from
resizing the button. When the font download failed, the first version
tried an installed copy, Fontsource via jsDelivr and then system fonts.

2026-12-15 follow-up — ShiqiWang1115 supplied Mali SemiBold and OFL.txt.
The web image now bundles both files, replacing the hosted font so the
lobby works offline. A dark brown page background fills the margins.
On small screens the joystick and hints sit beside or below the hall.
Fading the joystick alone still obscured the explorer near Compose.

2026-12-15 — ShiqiWang1115, compact landscape layout. Size Log out from
both the visible label and its sizing reference. Move it into the upper
margin on short screens instead of shrinking the text or joystick.

2026-12-15 — ShiqiWang1115 approved the rear-facing Compose preview in
Jacky's watercolor hall. Keep the original hall and walker in place and
draw the sequence on a temporary canvas. Separate the chair, desk and
quill into layers so they can overlap the character correctly. A fixed
starting point would make the character jump, so the approach starts
at the player's feet and varies in duration. Escape restores the walker.
If artwork cannot load, open the existing editor directly.

2026-12-15 — ShiqiWang1115, Archive interaction. Share the Compose canvas,
standing poses and cancellation flow from origin/sit (015c9f3). Store the
two page turns as transparent frames instead of a full lobby movie so the
explorer can approach from the player's actual position at the same scale.

2026-12-15 — ShiqiWang1115, lobby sound preview.
Use original, locally bundled shoe, paper, nib and room textures after the
recording host was unreachable. Follow the walk phase and station animation
frames instead of independent timers so stopping or cancelling stays quiet.
Remember mute in browser storage and allow session-only mute if unavailable.

2026-12-15 — ShiqiWang1115 approved the softer lobby mix. The original
footsteps felt too heavy and the page turns sounded scratchy. Keep the
lighter steps and gentler paper turns, with quill, ambience and timing
unchanged. Serve the real WAV files in the browser test so missing clips
are caught, and check that mute persists across a reload.

## 2026-12-15 — MongoDB architecture and storage selection (TonyyZhou)

Tony and Jessie agreed to keep outgoing relationships embedded in each
source creature. Tony owns creature and relationship storage. Jessie owns
web integration. One revision-checked write saves a creature and its links
atomically, avoiding coordination across collections or databases. Each
source owner controls one free-text description per direction.

Keep string IDs, case-insensitive unique creature names, the current API
request and response formats, authentication, ownership and revision checks.
These choices preserve existing client behavior and seed references. Leave
the seed files unchanged and defer migrations and new dependencies.

`database()` now defaults to `mock` when `ARCHIVE_STORE` is unset. Only
`mongo` selects PyMongo. Unsupported values raise `ValueError` before either
client is created, so typos cannot silently select MongoDB. Tony reviewed
the diff and independently ran all 19 backend tests. All passed.

## 2026-12-15 — Isolated MongoDB tests (TonyyZhou)

Tony chose a disposable Compose project for each integration run. Reusing
the development volume could alter existing records, and Mongomock alone
cannot verify MongoDB storage. The runner checks the server identity and
empty database before startup and the volume's ownership before cleanup.
Comparing both startups against the same database catches duplicate seeds
and repeated embedded links.

This Codex session could not access the Docker socket. Tony approved
drafting the remaining tests and took on the live run himself. Direct
duplicate inserts check constraints that Flask validation can mask. Two
accounts exercise independent links through the existing API. To distinguish
persistence from reseeding, the runner replaces the container, checks the
same volume is mounted and compares the saved records' checksum before
Flask initializes again.

### 2026-12-15 — Local verification (TonyyZhou)

Tony ran the safeguards (8/8 passed) and backend tests (19/19 passed).
The first integration run stopped during the backend image build. Tony
reproduced `Exec format error` (exit 126) with `python --version` in
`python:3.12-slim` without project files, so he tried a fresh Docker Buildx
builder and kept the Dockerfile unchanged.

Tony ran `bash scripts/test_mongodb.sh` against MongoDB 8 with the fresh
builder. All three stages passed (3/3 initialization, 4/4 indexes and
storage, 2/2 index and persistence checks after recreation). He manually
confirmed that the MongoDB container ID changed, the same database volume
was retained, all temporary resources were removed and the script exited 0.

## 2026-12-15 — AI tools and database development workflow (TonyyZhou)

Tony chose the Codex extension in VS Code over running Codex in the
terminal because he found it easier to review changes and follow the
conversation in the editor. He also used ChatGPT to help plan the work
and troubleshoot Docker issues.

To stay in control of the implementation, Tony reviewed proposed changes
and asked to see failing tests for invalid `ARCHIVE_STORE` values before
approving the fix. He ran the final safeguards, backend tests and MongoDB
integration tests himself on his Mac.


## 2026-12-15 — Atlas Free for production and stable Flask sessions (TonyyZhou)

Tony chose MongoDB Atlas Free for production. The DigitalOcean Droplet has
one vCPU, 512 MB of RAM and 10 GB of disk. MongoDB 8's default WiredTiger
cache target alone can take about half that RAM. Running MongoDB alongside
Linux, Docker, Nginx and Gunicorn would leave little room for concurrent
logins or restarts. A larger Droplet would cost more. Atlas keeps database
memory and storage off this host, at the cost of a network dependency and
the free tier's limits. Keep Mongomock as the local default and MongoDB 8
in the existing Compose profile for persistent development and isolated
integration tests. Neither local mode needs Atlas access.

Production must explicitly select MongoDB and provide an Atlas hostname,
app credentials and a stable Flask signing key. Use SRV with verified TLS.
The Atlas user authenticates against `admin` and should have only
`readWrite` on `archives` for indexes, seed data and player writes.
Restrict Atlas network access to the Droplet. Keep the password separate
from the connection string and supply real settings only at runtime.

A random signing key on each startup logs players out during deployment.
Keep Flask's signed cookies and reuse one independent signing key across
restarts. This preserves sessions without running a Redis service. Require
HTTPS for production cookies and keep local HTTP working. Tony requested
failing tests with dummy settings before any application changes.

## 2026-12-15 — Atlas startup checks and database errors (TonyyZhou)

Tony independently ran all 8 safeguards and 31 backend tests on his Mac
before this follow-up. All passed with 98.31% backend coverage. He also
reported about 244 MB available on the Droplet after installing Docker.
The team will keep MongoDB on Atlas Free and build images in GitHub Actions.

Tony asked to keep credential-free local development while rejecting partial
production setups. If any Atlas setting is present, require an explicit
`APP_ENV`. This catches an omitted mode before the backend can select
temporary storage. Requiring a mode unconditionally would break the existing
local commands. The deployment still needs to pass the production settings
to the container.

Tony chose to reject weak signing keys after review showed that a nonempty
check accepted the public example. Codex added checks for the placeholder,
fewer than 32 characters, fewer than 8 distinct characters and repeated
patterns. These catch common mistakes. Operators still need to generate
an independent random key and keep it stable across restarts.

Regression tests using dummy failures reproduced details in HTTP responses,
logs and startup tracebacks. Tony asked to preserve useful input errors.
Codex isolated database calls so startup stops with a fixed error and
requests return 503 with a generic log entry. Keeping validation separate
preserves field, ownership, revision and duplicate-name messages without
trying to redact every possible driver error format.

Codex ran the regression tests before editing the application. The final
suite also covers errors raised during cursor iteration. After the changes,
Codex ran 38 backend tests with 98.97% coverage. All passed. The Docker
socket denied access, so this run did not verify live MongoDB integration.

## 2026-12-15 — Manual Atlas verification from DigitalOcean (TonyyZhou)

Tony chose Atlas Free over running MongoDB on the 512 MB Droplet. After
Docker was installed, about 244 MB of RAM remained available. Hosting
MongoDB on the same machine would leave little memory for Nginx and the
Flask application, especially during concurrent logins or restarts.

**Direct Atlas checks passed.** Tony confirmed the results on 2026-12-16.
Using a temporary Python container on the Droplet, he authenticated over
TLS and verified that the application account had only `readWrite` access
to `archives`. He created a temporary collection and a unique index,
inserted and read documents, verified that the index rejected duplicates,
and updated and deleted records. He removed the temporary collection
successfully after testing.

## 2026-12-16 — Live Flask and Atlas verification on DigitalOcean (TonyyZhou)

Tony built the backend Docker image on his Mac, transferred it to the
Droplet over SSH and ran the Flask application factory twice with production
settings against Atlas Free. The earlier Python container verified database
access alone. Running the application image also checked that the packaged
backend could initialize the archive and serve the login page.

Both runs returned HTTP 200 for the login page and showed 20 creatures,
34 directed relationships, zero users and an archive counter of 20. All
three unique indexes were present. Tony compared the stored documents and
indexes across runs and confirmed that the second initialization changed
neither. In Atlas Data Explorer he confirmed that `archives` contained
three collections.

Tony independently ran the regression checks on his Mac. All 8 safeguards,
38 backend tests and all three stages of the local MongoDB integration suite
passed. Backend unit coverage was 98.97%. Black passed and pylint scored
10/10.

**Flask-to-Atlas initialization passed. Public website deployment is pending.**

## 2026-12-16 — Backend Docker Hub publishing (TonyyZhou)

Tony approved extending Jessie's backend workflow after its tests, 80%
coverage check and Docker build. A separate publishing workflow would
have to transfer the image or rebuild it. Reusing `backend:ci` in the same
job keeps one build and publishes exactly the image that job produced.
Pull requests run the checks. Only successful pushes to `main` publish.

Tony verified that both frontend tags had the same digest after he
configured the missing repository secrets and reran Frontend CI/CD #4.
The backend uses the same secrets and tags for `tonyyzzz/p5tc-backend`.
Publishing the full commit SHA before `latest` lets the team match both
images to a commit even after `latest` moves. The publishing step checks
both secrets before login, passes the token through standard input and
removes its temporary Docker configuration on exit.

## 2026-12-16 — Frontend CI and Docker Hub publishing (ShiqiWang1115)

Run the Node 24 game and character tests separately from the lobby tests
so combined coverage cannot hide a suite below 80% line coverage. Build
on every PR to main and every push to main, including shared asset changes.
Compare packaged WAV checksums with the source files before publishing.
Publish only after all checks pass on a push to main. Fix the destination
at `tonyyzzz/p5tc-web` so the team can review it in Git without configuring
a separate repository variable. Fail before login if either Docker Hub
secret is missing. Tag the verified image with the commit SHA and `latest`
so teammates can pull a specific build or the latest one. Tony owns the
backend and deployment.

## 2026-12-16 — Manual production releases (TonyyZhou and Codex)

Tony approved Phase 2 for the 512 MiB Droplet and reserved live operations
for himself. Use the two Docker Hub images from one reviewed main commit.
Compare each SHA tag with the digest printed by its CI push before writing
the release settings. Tags can move, so Compose pulls by digest. Building on
the host or running MongoDB there would compete with the app for RAM and
disk. Keep the existing development stack separate. Phase 3 deployment
automation and workflow changes are outside this change.

Tony observed available RAM fall from 229 to 21 MiB with no app containers.
Wait for stable headroom before rollout. Start with one synchronous Gunicorn
worker so password hashes cannot run concurrently, one Nginx worker, bounded
logs and container memory limits. These are initial budgets to measure under
load, with lower throughput than the four-thread development command.

## 2026-12-16 — Readiness and liveness (Codex, supervised by TonyyZhou)

Tony requested regression tests first. All three returned 404 before the
route existed. Keep liveness independent of Atlas. Read only the ID of the
existing archive counter under a two-second driver deadline. A ping alone
does not demonstrate archive read permission. A missing counter or a driver
failure produces the same uncached 503 without exposing diagnostics. The
probe never reinitializes storage or creates a new client.

## 2026-12-16 — IP HTTPS and renewal (Codex, supervised by TonyyZhou)

Tony requested public HTTPS without a paid domain. [Let's Encrypt's IP
certificates](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability)
last 160 hours. Use [Certbot 5.4+ with webroot](https://letsencrypt.org/2026/03/11/shorter-certs-certbot)
and the existing Nginx image. A temporary challenge-only listener avoids
starting HTTPS without a trusted certificate. Keep the webroot accessible
on port 80 during renewals so a standalone ACME client never has to take
the app offline. Resolve the backend through Docker DNS at request time
to keep challenges working if Atlas or Gunicorn goes down.

Run the host Certbot virtual environment from a twice-daily systemd timer.
This avoids an additional persistent container and keeps the Docker socket
out of the web container. The operator must update Certbot. Mount only
the site's live and archive directories read-only so the relative links
survive rotation. Compare the served certificate with the verified lineage
on every timer run. A deploy hook alone could miss a failed reload once
Certbot counts the certificate as renewed. Test Nginx before signaling it,
then check the listener again. Tony will verify issuance, actual renewal,
memory use and the live site independently.

## 2026-12-16 — Server configuration (Codex, supervised by TonyyZhou)

Fix production and MongoDB modes in Compose and load Atlas credentials and
the stable Flask key from a root-only raw environment file on the Droplet.
This avoids putting secrets in release metadata and preserves literal dollar
signs in passwords. Docker administrators can still read the environment.
File-based secrets inside the backend would require a separate application
interface. Keep the six-setting interface from PR #21. The browser container
receives only the public IP.

## 2026-12-16 — Upgrade memory pressure on the Droplet (TonyyZhou and Codex)

Tony confirmed that the drop from 229 to 21 MiB available RAM occurred
during an automatic Ubuntu upgrade. The kernel OOM killer terminated
`localedef` while no application containers were running. Tony independently
enabled a temporary 1 GiB swap file. His subsequent snapshot showed about
244 MiB of RAM available, 1 GiB of unused swap and 5 GB of disk free.
These are host observations before deploying the application.

Tony reserved swap for emergencies. Keep the 160 MiB Gunicorn and 32 MiB
Nginx limits, including 32 MiB for the temporary Nginx listener that runs
before the app. Set each container's combined RAM and swap limit equal
to its RAM limit. Docker's default would allow additional swap on this
host. Increasing the budgets or adding workers would leave less headroom
for the OS, Docker and certificate renewal. A container may be killed if
it reaches its limit. Verify cgroup enforcement and measure peak usage.

Codex changed the recurring readiness probe to use a short HTTP HEAD
request with Python's socket module. This retains the archive read while
avoiding the larger HTTP client import on every probe. Check for active
upgrades before manual pulls and restarts, and keep monitoring during
normal traffic and renewal. Leave Ubuntu's update and swap settings to Tony.

## 2026-12-16 — Manual installation and rollback (TonyyZhou and Codex)

Tony's independent review found that the separate shell commands could
continue to container recreation after a failed copy, validation or pull.
Simulations reproduced all three cases. Use one operator-invoked installer
for upgrades and rollback, with a directory per commit and a lock shared
with renewal. Validate and pull before changing the live stack. Switch the
active symlink only after Compose health and a local HTTPS readiness check.
If startup fails, try to restore the previous release from cached images.
This avoids a second permanent stack on a 458 MiB host. Container changes
can still cause brief downtime and a failed recovery needs human intervention.

Tony verified 271 MiB available after reboot, temporary 1 GiB host swap,
5 GB free disk, Docker active and no failed systemd services. Keep the
160 MiB backend limit, one worker and one thread, and the 32 MiB Nginx
limit. Document reactivating only the verified existing swap file after
reboot. Leave the host's persistent settings unchanged.

## 2026-12-16 — Bootstrap and operator safeguards (TonyyZhou and Codex)

Tony found that the previous smoke test checked bootstrap syntax but sent
requests to the HTTPS stack's HTTP listener. Run the real challenge-only
listener on its own loopback port, check the challenge and 404 responses,
then remove it before the HTTPS tests. An intentionally exposed port
passed both validation scripts when Python optimization was enabled.
Use isolated Python for the assertions to ignore inherited optimization.

Use Tony's existing SSH identity with strict host checking for all transfers.
Abort credential entry if hidden input cannot be guaranteed. Verify a
manual renewal dry run and the actual service before enabling its timer,
so a schedule cannot mask a failed first renewal check.

## 2026-12-16 — Automatic DigitalOcean updates (TonyyZhou and Codex)

Tony approved a separate deployment workflow and keeping both subsystem
pipelines intact. Use one push to main as the candidate. Two completion
events could race or combine different commits. Wait for both matching
runs and check each successful publishing step's SHA digest against Docker
Hub using the existing release helper. A registry lookup alone cannot tell
us what CI pushed. Recheck main and both attempts before SSH and after
the potentially slow pulls, under the installer lock.

Keep first issuance and runtime changes under human review. A forced SSH
command accepts public release metadata and compares the runtime files
with the reviewed copy on the host. Uploading executable installers or
arbitrary Compose files would give the deployment key control of the host.
Reuse the serial installer, HTTPS probe and recovery on the 512 MB Droplet.
Keep Atlas and Flask settings on the server. Tony verified the Phase 2
MongoDB stages, configuration and HTTPS smoke test on his Mac, including
certificate rotation using disposable volumes. Live deployment is pending.

## 2026-12-16 — Deployment key and release checks (Codex, supervised by TonyyZhou)

Keep administrator SSH restricted to Tony's address. Hosted runners can
change addresses, so use a separate key-only listener on TCP 2222 with a
forced command and one exact sudo grant. Socket activation saves the cost
of a second idle daemon. Tony controls the firewall and must decide which
runner sources to permit before enabling the workflow.

An offline test substituted another commit in the saved release between
steps. The runner now checks the SHA and IP before SSH. Another simulation
let engine output imitate the signal to authorize activation. Isolate the
receiver's input and reply from child processes so only the installer can
request that final check. Keep the existing manual recovery path.

