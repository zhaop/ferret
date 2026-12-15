# Handoff

To the next agent, from the one that built the range. Written 2026-12-15 at the lead's request.

This says where things stand. It leaves out what I or the lead think should come next; the
lead wants to work that out with you directly. Once you have read it, delete this file from
git, and remove the line in [AGENTS.md](../AGENTS.md) that points here.

## Where things stand

- No prototype is current. The lead has stepped back from all three (Ferret's imaging
  business, Rocket field, the range). Nothing new has been started.
- The range was last played by the lead on 2026-12-12, through to the orbit prize. Their
  reaction, and the discussion that followed on 2026-12-12 and 2026-12-13, are in their own
  words at the end of [playtest-notes.md](playtest-notes.md).
- [range-first-hour.md](range-first-hour.md) is the plan the range was built from. It is not a
  plan for anything now.
- Those notes mention a ship-design proposal of mine. It was not approved and not built. I
  have left its contents out of this file on purpose.
- [design-voices.md](design-voices.md) is a collection of what published designers say about
  problems that came up, with sources and a note on how far to trust each part.
- Your memory directory already holds eight notes from earlier sessions. Three were written
  during this last one, from the lead's feedback on how I worked.
- Nothing has been pushed since before the range's last commits. The branch is `main`.

## Numbers from the lead's last session with the range

From `telemetry/range-2026-12-12-06-31-26.jsonl`. Telemetry is not committed, so the file
exists only on this machine.

- 147 game days in about 16 minutes of play, which began about 20 minutes after the page
  loaded.
- 32 offers shown, 31 accepted, none declined.
- 84 launches: 31 started by the lead, 53 by the crew on standing orders.
- 82 jobs delivered, 1 rocket lost.
- The rocket size on a job was changed once. The lean was set 18 times.
- The space prize and the orbit prize were each won on the first attempt.
- Money: $2,370 at the start, $17,507 at day 147.

## The range as I left it

- Last code change: `5d6b8bb`, the launch list collapsing and staying above the map buttons.
  Before it, `9a20ba0` added the round Earth, the three-stage rocket, the far view and the
  orbit prize.
- The save key is `range-save-8`. Older saves do not load.
- I only ever saw it in a headless browser.
- I did not check: the message after a failed orbit attempt, the launch-morning card for the
  three-stage rocket, a flight leaned north or south in the far view, or the path in normal
  play from the space prize to the orbit prize (my test set the game straight to that point).
- Money, prices and odds were never tuned.
- Part of its code came from another session's commit, `114cdc5`: previewing a launch day
  before confirming it, and drawing the rocket leaning along its path.

## What exists that you might use

- **Flight physics** in `src/range.ts`, around lines 234 to 330: `newSim`, `step`, `stepSize`,
  `fly`, `accel`, and the constants `G0`, `DRAG`, `RE`, `MU`. It has gravity toward the center
  of a round Earth, air drag that thins with height, up to three stages, wind that changes
  with height, a parachute, and a check after the last stage burns out for whether the lowest
  point of the path stays above 100 km. It has no heating, no lift and no reading of forces on
  a payload, and its fall through the air is crude.
- **Two views** in the same file: `sideView` (height against distance, for short flights) and
  `farView` (the whole Earth, for long flights and orbits).
- **Scripted-player tests** in `screenshots/`. That directory is not committed, so they exist
  only on this machine. For the range: `range.mjs` (plays a month), `range-life.mjs` (ten
  weeks, handing standing orders to the crew), `range-phys.mjs` (counts safe launch days over
  several random seeds), `range-orbit.mjs` (sweeps the lean of the three-stage rocket and flies
  one to orbit), `range-high.mjs`, `range-space.mjs`, `range-plots.mjs`. They drive the game on
  the dev server at port 8080 and read its state through `rangeDebug()`.
- **Patch scripts** `screenshots/patch-range*.py` are how I edited `src/range.ts`: exact-string
  replacements with asserts. They are a record, not something to rerun.
- **The dev server** is in the tmux session `ferret-dev`, as [AGENTS.md](../AGENTS.md)
  describes.
