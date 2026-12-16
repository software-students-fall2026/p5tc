# Magical Creature Field Archives

[Report requirements](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/instructions-agentic.md#report) · [Decision log](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md)

> **Working copy for team editing.** The quotations below are extracts from the linked PRs and decision log. The tables collect project records. These are sources for the team’s own analysis and individual reflections.

## 1. Setup

<!-- Confirm the products, tiers and models with their users. Explain why you chose them. -->

[Shiqi’s local setup](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L222-L227) · [Tony’s editor and ChatGPT setup](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L552-L562) · [Lobby prototype #2](https://github.com/software-students-fall2026/p5tc/pull/2) · [Database tooling #19](https://github.com/software-students-fall2026/p5tc/pull/19)

[Shiqi’s decision](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L222-L227)

> I chose Codex so I could edit the lobby, preview it, and run tests in the same local checkout. Writing everything by hand would give me more control. Using a separate chat would mean copying changes back and forth. Codex saves time, but I still need to review the diff and try the preview.

[Tony’s decision](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L552-L562)

> Tony chose the Codex extension in VS Code over running Codex in the terminal because he found it easier to review changes and follow the conversation in the editor. He also used ChatGPT to help plan the work and troubleshoot Docker issues.

## 2. Agents

<!-- Complete the inventory and verify actual model, role, tools, permissions and definition link for each agent. Explain the division of work. -->

[Agent instructions](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/AGENTS.md) · [Tool permissions](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/.codex/config.toml) · [Character art #10](https://github.com/software-students-fall2026/p5tc/pull/10) · [Test review #11](https://github.com/software-students-fall2026/p5tc/pull/11) · [CI planning #14](https://github.com/software-students-fall2026/p5tc/pull/14) · [Five named reviewers #21](https://github.com/software-students-fall2026/p5tc/pull/21) · [Deployment review #23](https://github.com/software-students-fall2026/p5tc/pull/23)

| Record | Agent or tool | Model as recorded | Work |
|---|---|---|---|
| [Art #2](https://github.com/software-students-fall2026/p5tc/pull/2) | Codex | GPT-6.2 Astra, GPT-6.3 Astra | Prototype, refinements and browser checks |
| [Movement #10](https://github.com/software-students-fall2026/p5tc/pull/10) | Codex, ImageGen | GPT-6.3 Astra, GPT-6 for final checks | Movement tests and pose sheets |
| [Client #6](https://github.com/software-students-fall2026/p5tc/pull/6) | [Codex](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L275-L283) | Unspecified in PR | Client and seed data |
| [Validation #11](https://github.com/software-students-fall2026/p5tc/pull/11) | Codex and review subagent | GPT-6.3 Astra | Backend validation tests |
| [CI #14](https://github.com/software-students-fall2026/p5tc/pull/14) | Codex and planning subagent | GPT-6.3 Astra for the main session | Implementation and plan review |
| [Atlas #21](https://github.com/software-students-fall2026/p5tc/pull/21) | `delivery_review`, `prod_topology` | GPT-6.3 Astra | Image delivery and deployment architecture |
| [Atlas #21](https://github.com/software-students-fall2026/p5tc/pull/21) | `capacity_review`, `atlas_permissions` | GPT-6.3 Astra | Memory and database privileges |
| [Atlas #21](https://github.com/software-students-fall2026/p5tc/pull/21) | `review_risks` | GPT-6.3 Astra | Configuration, errors and packaging |
| [Runtime #23](https://github.com/software-students-fall2026/p5tc/pull/23) | Codex in VS Code, ChatGPT review agents | GPT-6.3 Astra Ultra for Codex | Production checks and certificate diagnostic |

## 3. Workflow

<!-- Trace one change from idea through human checks, review and merge. -->

[Review and branches](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L229-L236) · [Backend CI #14](https://github.com/software-students-fall2026/p5tc/pull/14) · [Image publication #22](https://github.com/software-students-fall2026/p5tc/pull/22) · [Deployment #24](https://github.com/software-students-fall2026/p5tc/pull/24)

[Shiqi’s branch review](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L229-L233)

> I put the permission changes on their own branch so the team can review them separately from the lobby. I asked to see the changes and test results before a commit. Another teammate must review each PR.

[Tony’s decision](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L552-L562)

> To stay in control of the implementation, Tony reviewed proposed changes and asked to see failing tests for invalid `ARCHIVE_STORE` values before approving the fix. He ran the final safeguards, backend tests and MongoDB integration tests himself on his Mac.

## 4. Skills, hooks, and integrations

<!-- Describe the purpose of each tool and whether it was worth the effort. -->

[Waterpaint skill](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/.agents/skills/art-style-library/SKILL.md) · [Codex hooks](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/.codex/hooks.json) · [Recorder](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/.automations/save-transcript.py) · [Commit hook](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/.githooks/commit-msg) · [Checkout and recording](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L238-L243)

> The chat stayed rooted in `lobby` after attaching the worktree. The commit hook also expected a real `.git` directory. We switched to a standalone clone. A session started there recorded on `agents`, and the original commit hook rejected a multiline message. No instructor files needed changes.

## 5. Guardrails

<!-- Describe actual exceptions, secret handling and any attempted instructions your team encountered. -->

[Git rules](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/.codex/rules/course.rules) · [PreToolUse check](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/.codex/git_guard.py) · [Safeguard tests](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/tests/test_safeguards.py) · [Safeguard review](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L245-L271)

> Prefix rules alone missed history changes after extra Git options. The guard checks the subcommand and the current branch. We change directories or branches separately so a commit or merge uses the right branch check. Dummy files also showed that protecting only home-directory credentials left project copies readable. The sandbox now covers both locations.

## 6. Key decisions

<!-- Select decisions and explain the trade-offs in your own words. -->

[Decision log](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md) · [Directed relationships](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L330-L339) · [String IDs](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L394-L398) · [Storage](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L503-L514) · [Release matching](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L799-L807)

> The detail route looks up the existing string `_id` directly. Converting it to a MongoDB `ObjectId` would break lookups for both seeded IDs such as `lantern_fox` and the UUID strings assigned to new creatures.

> Tony and Jessie agreed to keep outgoing relationships embedded in each source creature. Tony owns creature and relationship storage. Jessie owns web integration. One revision-checked write saves a creature and its links atomically, avoiding coordination across collections or databases. Each source owner controls one free-text description per direction.

## 7. Supervision in practice

<!-- For each case explain what the agent originally proposed, how the supervisor intervened and what changed. Keep the links. -->

### Jessie · [Creature detail endpoint, PR #9](https://github.com/software-students-fall2026/p5tc/pull/9)

> I approved the plan before implementation and requested changes to avoid conflicts with my search PR.
>
> The initial code placement conflicted with the search feature. The new route, tests and decision note were moved to avoid conflicts.

[Search PR #8](https://github.com/software-students-fall2026/p5tc/pull/8) · [Jessie’s instructions](https://github.com/software-students-fall2026/p5tc/blob/9ce467502b9b3de6df5a96a8bb602b5ca0cca5cf/ai/transcripts/jessiezhang218/codex/01a27853-68e0-7553-aec7-3f0280ed4d92--jessie-creature-detail.jsonl#L207) · [Verification](https://github.com/software-students-fall2026/p5tc/blob/9ce467502b9b3de6df5a96a8bb602b5ca0cca5cf/ai/transcripts/jessiezhang218/codex/01a27853-68e0-7553-aec7-3f0280ed4d92--jessie-creature-detail.jsonl#L249) · [Diff](https://github.com/software-students-fall2026/p5tc/pull/9/files)

### Shiqi · [Lobby layout, PR #12](https://github.com/software-students-fall2026/p5tc/pull/12)

> On December 15, I reviewed the plan and directed the work to `web/game/`. After the first preview, I asked for smaller, centered labels and a bundled font. I also asked for regression tests at 480×320 and 568×320.
>
> I compared the font previews, chose Mali SemiBold and checked the revised lobby visually.
>
> A separate layout check covered 33 sizes in both desktop and touch modes.

[Layout and browser checks](https://github.com/software-students-fall2026/p5tc/pull/12) · [Diff](https://github.com/software-students-fall2026/p5tc/pull/12/files)

### Jacky · [Archive client, PR #6](https://github.com/software-students-fall2026/p5tc/pull/6)

> Abyssjac approved ordinary HTML, CSS and JavaScript for the game client after the Pygbag loader repeatedly failed on localhost. We chose DOM controls and SVG lines so the browser can handle text input, focus, and scrolling.

[Decision log, lines 364–372](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L364-L372) · [Diff](https://github.com/software-students-fall2026/p5tc/pull/6/files)

### Tony · [Certificate rotation, PR #23](https://github.com/software-students-fall2026/p5tc/pull/23)

> Codex initially thought Docker Desktop was taking too long to synchronize the files and added retries for up to ten seconds. However, when I ran the test again on my Mac, it still failed.
>
> I then compared two Mac bind-mount layouts with Docker-managed volumes. All three loaded the first certificate, but only the Docker-managed volumes passed certificate rotation.
>
> Based on these results, I limited the fix to the local smoke test. The smoke test now rotates relative symlinks inside two disposable Docker volumes. Nginx mounts them read-only. Production certificate mounts are unchanged.

[Local diagnostic and verification](https://github.com/software-students-fall2026/p5tc/pull/23) · [Diff](https://github.com/software-students-fall2026/p5tc/pull/23/files)


## 8. Evaluation

<!-- Assess code and test quality, rework, time and cost using your own estimates and evidence. -->

[Main commit 56edb8c](https://github.com/software-students-fall2026/p5tc/commit/56edb8cbc94627aa23e333541791a62564f1cdcc) · [Backend tests](https://github.com/software-students-fall2026/p5tc/actions/runs/49856450632) · [Frontend tests](https://github.com/software-students-fall2026/p5tc/actions/runs/49856450586) · [Deployment](https://github.com/software-students-fall2026/p5tc/actions/runs/49856450568)

| Check on 56edb8c | Passed | Coverage |
|---|---:|---:|
| Backend | 42/42 | 99.00% statements |
| Game and character | 17/17 | 97.35% lines |
| Lobby | 24/24 | 99.71% lines |

[Image verification and HTTPS readiness](https://github.com/software-students-fall2026/p5tc/actions/runs/49856450568) · [Local MongoDB integration checks](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L538-L550)

## 9. Insights

<!-- What surprised you? What would you change? What advice would you give another team? -->

[Browser resize tests](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L188-L190) · [Testing the write path](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L405-L408) · [Local image build](https://github.com/software-students-fall2026/p5tc/blob/56edb8cbc94627aa23e333541791a62564f1cdcc/ai/decisions.md#L538-L544)

> The browser test waits for the rendered stage to match the intended size before measuring the joystick. A fixed delay could finish before the resize handler ran. The same check covers the square viewport.

> We reused the Flask test helpers so we could check HTTP 422 and unchanged records and counters together. Testing the validator alone would miss writes.

## 10. Individual reflections

### Jessie ([jessiezhang218](https://github.com/software-students-fall2026/p5tc/pull/9))

I mainly worked on the backend API and helped connect the website to our database. My part included allowing users to search for creatures by name or habitat and look up individual creatures by ID. I used Codex to help write the code and run tests.While working on the creature detail endpoint, I noticed that the way Codex had placed the new code could cause a merge conflict with the search feature I had worked on earlier. All seven backend tests had already passed, so it would have been easy to overlook. I asked Codex to move the code to a different location and run the tests again. All seven tests passed again, and the merge check found no conflicts with my search branch.
I was actually pretty proud of myself for catching that. When I first started using Codex, I probably would have assumed everything was fine as long as the tests passed. Over time, I became more familiar with our code and felt more confident making my own decisions. I also learned that knowing what to ask Codex and when to question its suggestions makes a big difference.

### Shiqi ([ShiqiWang1115](https://github.com/software-students-fall2026/p5tc/pull/12))

I start by deciding what I want and telling the AI what matters most. The more specific I am, the closer the result usually gets to what I had in mind. For the lobby, I watched each preview and pointed out the movements that still looked off.

I learned that I need to make my own decisions about what to build and whether it works. If I lose sight of my goal, it is easy to follow the AI's suggestions and end up further from what I wanted.

### Jacky ([Abyssjac](https://github.com/software-students-fall2026/p5tc/pull/6))

When using AI, I need to critically evaluate the technical approaches it chooses. For example, it initially used Pygame to build a desktop application and then attempted to deploy it to the web, introducing unnecessary complexity and potential compatibility issues. Since our project is intended to be a native web application, Pygame was not necessary in the first place.

AI performs very well when handling small, self-contained logic tasks. However, when it comes to larger systems and their interactions, more explicit guidance on system architecture and integration is needed.

Visual consistency and aesthetic quality also require clearly defined style guidelines and support from additional AI skills or specialized tools.

### Tony ([TonyyZhou](https://github.com/software-students-fall2026/p5tc/pull/23))

 I was mainly responsible for the production database, Docker Hub publishing, and deployment to DigitalOcean. Honestly, I underestimated how much work deployment would take. Codex was helpful with writing configuration files and scripts, but I ended up spending a lot of time testing them and going back and forth with the agent whenever something went wrong. The most frustrating part was waiting for a full Docker test to finish and seeing the same error again. I learned that sometimes it makes more sense to test a small part of the problem separately before asking the agent to make another change. I would also start working on deployment earlier next time, especially since some parts depended on other teammates finishing and reviewing their work.
