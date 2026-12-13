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
