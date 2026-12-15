# Handoff

To the next agent, from the agent that built the third prototype, the range. Written
2026-12-15 at the lead's request. "The lead" and the three prototypes are described in
[AGENTS.md](../AGENTS.md).

This says where things stand, and repeats what the lead has said about where they want to go
next. It leaves out what I think should come next; the lead wants to work that out with you
directly. Once you have read it, delete this file from git, and remove the paragraph in
AGENTS.md that points here.

## Where things stand

- No prototype is current. The lead has stepped back from all three (Ferret's imaging
  business, Rocket field, the range). Nothing new has been started.
- The lead last played the range on 2026-12-12, to its end. Their reaction then: "I still
  don't feel this is the right loop", "I'm mostly just following a script", and "I don't feel
  like I'm working towards something except 'the end of the sequence'".
- After that the lead and I only talked, on 2026-12-12 and 2026-12-13, about why the
  prototypes fell short and what to try next. No game code changed. What the lead said is
  recorded in their own words at the end of [playtest-notes.md](playtest-notes.md).
- [range-first-hour.md](range-first-hour.md) is the plan the range was built from. It is not a
  plan for anything now.
- In those notes the lead refers to "the ship proposal". That was a design I proposed for a
  next prototype. It was not approved and not built, and I have left its contents out of this
  file on purpose.
- [design-voices.md](design-voices.md) is a collection I gathered during that discussion of
  what published game designers say about the problems that came up, with sources and a note
  on how far to trust each part.
- The memory directory you load holds eight notes. Three are from my last session and record
  the lead's feedback on how I worked: "Reactions over proposals", "Say how sure" and "Do not
  overquote or drift".
- The branch is `main`, more than 160 commits ahead of `origin/main`. I never pushed.

## The range as I left it

This only matters if someone picks the range up again.

- Its last two code commits are `5d6b8bb` and `9a20ba0`.
- I only ever saw it in a headless browser, never on a real screen.
- Its final stretch, a three-stage rocket and a prize for reaching orbit, was tested by
  setting a saved game straight to that point. I did not play up to it, and I did not check
  what happens when an orbit attempt fails.
- Money, prices and odds were never tuned.
- Part of its code came from another agent's session, in commit `114cdc5`.

## What exists outside git

- `screenshots/` is not committed, so the scripts in it exist only in this development
  container. Among them are scripted players for the range that drive the game in a headless
  browser: `range.mjs` (plays a month), `range-life.mjs` (plays ten weeks),
  `range-phys.mjs` (counts how many days are safe to launch, over several random seeds),
  `range-orbit.mjs` (flies the three-stage rocket to orbit), `range-high.mjs`,
  `range-space.mjs`, `range-plots.mjs`.
- `screenshots/patch-range*.py` are the scripts I used to edit `src/range.ts`. They are a
  record, not something to rerun.
- `telemetry/` is not committed either. The recording of the lead's last session with the
  range is `telemetry/range-2026-12-12-06-31-26.jsonl`.

## What the lead said about where they want to go next

These are the lead's words from 2026-12-12 and 2026-12-13, taken from
[playtest-notes.md](playtest-notes.md), where they sit in context. The lead also said of their
own proposals that they "tend to include a mix of things I really care about and things I care
less about", and "I don't know if my reactions and vibes will result in something coherent".

**In general**

- What the three prototypes' shortcomings seem to point toward: "intricate physics + open
  ended requests (or demand generators) + continuous, multidimensional choices for me rather
  than this/this/or-that buttons", with "demand generators" "not a clear concept yet".
- The nearest the lead came to describing a demand generator: "like passengers in Simutrans,
  which are unpredictable individually but have patterns in the aggregate, and don't require
  me to handle individually, as long as the network I've built can handle them, and they
  reward me when their need is fulfilled."
- Launch vehicles should be their own thing and payloads their own thing, and "which way to
  compose the two is the kind of choice I need to make". "Things" in the game "don't exist to
  fulfill a single scripted role in a sequence, but have a purpose, and players compose
  different components with different purposes into a design for the mission at hand, and
  eventually into a network or an infrastructure."
- In the range, each customer request named one thing to do. Of requests like that: "I don't
  mean that requests are bad, but it seems to me they're not the most 'elegant' model."

**The question they are personally interested in exploring**

"People want to go to all kinds of space for all kinds of reasons. 'To space', yes, but also
'to prospect the lunar south pole', 'to settle in Mariner Valley', 'to work on Ceres', 'on
roadtrips around the asteroid belt', 'to see the rings of Saturn', 'to get up close to the
heart on Pluto'. Some care how long they spend on the 'road'; others are taking a once in a
lifetime trip and don't mind the wait. A few are bringing their lives' possessions to a new
home. Some care more about comfort, or an experience befitting the price they are paying; most
are on a budget. Ultimately, different people want to get from A to B for different purposes,
with different needs along different axes, but most importantly, they want to stay alive and
well throughout the trip. Does this produce interesting choices to a player?"

**Where to start**

- "Maybe just start with Earth-Moon, with various moonside destinations, lunar orbit trips,
  alongside Earth orbital stations, perhaps even Earth-to-Earth."
- Travelers who differ: "different 'market segments'?"
- On travel time: within Earth and Moon "we're probably okay with time (just days at a time),
  but I do want to include near-future engine tech, and eventually maybe something like
  efficient constant acceleration minimal time trips."

**The levels of play**

- The outermost loop is something that generalizes from "does serving a few orbital tourists
  (large budget, Earth surface to LEO) make you want to serve more of them regularly" or "make
  you want to serve the next market segment".
- "The day to day I'm picturing is on the level of designing individual ship (types) and
  planning their production, launch, and orbital operations and then eventually beginning to
  automate parts of that, rather than clicking 'create a line from Earth surface to LEO'."
- When I suggested that a first prototype be at the level of ship design, the lead agreed.
- On scope: "each layer doesn't need 20+ parts, the concepts need to be there."

**People**

- "People are not expendable, unlike freight", but "that distinction needs to be felt
  somewhere".
- A path that falls back to Earth if the engine fails is "something I would like players to
  do", but "by default I'm not sure players would happen to choose something like this".
- Two questions the lead would ask to find what a design is missing: "imagine I'm one of these potential
  passengers. What would make me dissatisfied with this ship?" and "as a potential passenger
  in this universe, what would I not be able to do under the player's current system? Be open
  to being unreasonable, e.g. 'I want to be at Shackleton base tomorrow.'"

**How they would know it works**

"You keep finding reasons to rerun the game / keep playing to try out different ways to
organize your network to see how they would work out through the stats about your operation
(travelers transported, souls lost, etc.), and in the process learn more about / get a better
mental model of the game's world, and thus real world physics and engineering constraints."

**Left open**

- The player being grounded in one place on the ground, an idea from 2026-12-07 that Rocket
  field started from: "it may come back" if a prototype needs it, not as something to start
  with.
- I had suggested that each prototype be built to answer one stated question. The lead is
  "genuinely not sure where the prototype's questions need to be, on what level, at what
  granularity, even why we make a prototype".
