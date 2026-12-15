# AGENTS.md

Ferret is a fast prototype of a browser game about running a small space company. The lead
(the project's owner) is building it with AI agents in focused, interactive sessions, in the
spirit of a game jam.

The lead's vision and direction change as they play. They are recorded in the lead's own words
in [docs/playtest-notes.md](docs/playtest-notes.md), newest at the bottom; read it before
proposing a direction. [docs/brief.md](docs/brief.md) is background written before development
started.

As of 2026-12-15 no prototype is current: the lead has stepped back from all three below. Do
not take any of the three, or a plan written for one of them, as the direction.

If [docs/handoff.md](docs/handoff.md) exists, read it first, then delete it and this paragraph.

## Why this project exists

The lead has a vision for a game about running a space enterprise. Ferret tests that vision in
game form, as quickly as possible:

- Does the vision hold up as a game? Which parts work, and which don't?
- How fast can a fun, playable game be prototyped with current AI models?
- What ways of working with AI agents are most effective?

The goal is a playable game on itch.io as soon as possible, so other people can play it and give
feedback.

## How we work

- The lead plays the game in a browser while it is being built and decides what to try next.
  Expect short, frequent requests driven by how the game feels.
- Keep the game playable after every change. A small working step beats a large unfinished one.
- Commit after every playable step, one commit per step, without waiting to be asked.
- Iteration speed matters more than code quality. Code is disposable. The lead judges the game by
  playing it, not by reading code.
- When something can be tried, build it and let the lead react, instead of asking in advance.
  Ask when a choice changes the direction of the game or would be expensive to undo.
- Bring design observations to the lead: dominant strategies, dead time, confusing feedback,
  systems that do not affect decisions.
- Append the lead's impressions of each build to [docs/playtest-notes.md](docs/playtest-notes.md)
  as they come in, under the commit they played. Use judgment: record game design feedback
  (how it feels, what is confusing, what the lead wants from the game), and leave out bugs and
  small tweaks. Keep it short enough to stay readable.
- Taking screenshots for your own iteration is fine. The lead does not need them in the chat.

## Three prototypes

The repository holds three separate games. None imports from another. All three are set
aside; a new prototype gets its own page and source files in the same way.

- **Ferret**, the imaging business: `index.html`, `src/main.ts`, `src/style.css`. This is what
  the release workflow builds and uploads.
- **Rocket field**, started 2026-12-07: `rocket.html`, `src/rocket.ts`, `src/rocket.css`,
  `src/rocket-tiles.ts`. On the dev server it is at `/rocket.html` (http://127.0.0.1:23350/rocket.html on the lead's Mac); `?new` starts a
  fresh game. It is not part of the itch.io build. It records telemetry too (see below).
- **The range**, started 2026-12-10 after the lead found that Rocket field's loop ran out once
  the height marks were reached: `range.html`, `src/range.ts`, `src/range.css`. You run a small
  rocket outfit on a strip of coast, seen from above. Customers pay for instruments carried up
  and brought back; later for data, time above the air, and things that stay up.
  [docs/range-first-hour.md](docs/range-first-hour.md) is the scripted first hour it was built
  from, kept as history; the lead found that playing it felt like following a script. On the dev server
  it is at `/range.html` (http://127.0.0.1:23350/range.html); `?new` starts a fresh game. It is
  not part of the itch.io build. Its telemetry goes to `telemetry/range-<session start time>.jsonl`.

## Commands

The game is TypeScript built with [Vite](https://vite.dev); there is no UI framework yet. The
development container is described in [docker/README.md](docker/README.md).

- `npm install` installs dependencies (once, and after `package.json` changes).
- `npm run dev` starts the dev server on `127.0.0.1:8080`, or the next free port up to 8089.
  Hot reload is off, so the lead's game is not interrupted while agents edit; the lead
  refreshes the page to get a new build. Port 8080 appears on the lead's Mac as http://127.0.0.1:23350, 8081 as
  23351, and so on. Tell the lead which URL to open. Agents run it in the detached tmux
  session `ferret-dev` (`tmux new-session -d -s ferret-dev -c /workspace/repo 'npm run dev'`)
  so it outlives the agent's session; reuse that session if it is already running.
- `npm run build` type-checks and builds the game into `dist/`, an itch.io HTML5 upload with
  `index.html` at the root and relative asset paths. `npm run preview` serves the build.
- `npm run typecheck` type-checks without building.

## Seeing the game

Agents can drive the game themselves with [Playwright](https://playwright.dev) and headless
Chromium.

- `npm run shot -- [url] [file]` screenshots a page (default: the dev server on port 8080, saved
  to `screenshots/shot.png`) and prints console errors. `screenshots/` is not committed.
- For clicks, key presses or several steps, write a throwaway Playwright script, run it with
  `node`, and keep it in `screenshots/` unless it is worth keeping.
- If Playwright reports a missing browser, run `npx playwright install chromium`. When updating
  the `playwright` package, update `PLAYWRIGHT_VERSION` in `Dockerfile` to match.

## Telemetry

While the lead plays on the dev server, the game records what they do and how it turns out:
launches with their orbit, stations, contract decisions, speed changes, each delivered and
missed request, and a snapshot every game day. The dev server appends it to
`telemetry/<session start time>.jsonl`, one file per page load, not committed.
Rocket field writes `telemetry/rocket-<session start time>.jsonl`: every button pressed and
map click, builds with their stability margins, launches with the lean, wind and balloon
reading, each landing (where, how hard, land or sea), damage, what was read at the workshop,
the game's messages, and a snapshot every game hour. Read the latest
file alongside the lead's notes to check for surprises. Nothing is recorded in a built game or
in a browser driven by Playwright.

## Releases

Pushing a version tag, for example `git tag v0.1.0 && git push origin v0.1.0`, runs
[.github/workflows/release.yml](.github/workflows/release.yml). It builds the game and uploads
`dist/` with butler to the itch.io project `zhaop/ferret`, channel `html5`. It can also be run
manually from the Actions tab. The workflow needs the repository secret `BUTLER_API_KEY`, an
itch.io API key. When updating butler, change its version and archive SHA-256 together.

The first upload must be marked as playable in the browser on the itch.io project page.

Publishing to itch.io is always the lead's explicit decision. Do not push a `v*` tag, run the
release workflow, or run `butler push` unless the lead has asked for that specific release.

## Text

All text in a public release must be written by the lead, not by an AI model. During
development, write player-facing text normally. The lead will decide later how to find and
replace it before release.

## Conventions

- US spelling.
- Do not use the middle dot (`·`) as a separator in player-facing text.
- Geography and places are inspired by the real world. Companies and organizations are
  fictional.
- Record the source and license of any third-party asset (data, fonts, sounds, images) in the
  repository.
