# Outside voices on the game loop

Collected 2026-12-12, after three prototypes each ended with the same reaction from the lead
(scripted, fake choices, solved). What published designers say about the problems recorded in
[playtest-notes.md](playtest-notes.md). Compiled by AI agents from web sources.

How far to trust it:

- **Schell**: read directly in the text of the 2nd edition (2014). Lens numbers are that
  edition's.
- **Sylvester**: the book itself was not read. Claims rest on quoted passages and three reader
  summaries that agree; his articles and interviews were read directly.
- **Others**: from the linked pages. Quotes were pulled by a page-reading tool, so check the
  wording at the source before reusing one.

## Script or loop

- **Daniel Cook, "Loops and Arcs" (2012).** A loop is a repeated cycle of action and feedback
  that updates the player's model of the system. An arc is pre-made content delivered once.
  "An arc is a broken loop you exit immediately." People "burn out on them rapidly". Loops
  build "a holistic understanding of a complex system".
  <https://lostgarden.com/2012/04/30/loops-and-arcs/>
- **Jesper Juul, "The Open and the Closed" (2002).** Emergence: "a small number of rules that
  combine and yield large numbers of game variations". Progression: "the player has to perform
  a predefined set of actions". The guide to a progression game is a walkthrough; the guide to
  an emergence game is a strategy guide of rules of thumb.
  <https://jesperjuul.net/text/openandtheclosed.html>
- **Tynan Sylvester.** "Game designers don't design events. We design systems of mechanics
  that generate events."
  <https://www.goodreads.com/work/quotes/21977458-designing-games-a-guide-to-engineering-experiences>
- **Schell, lens 73, the Story Machine.** "When players have different choices about how to
  achieve goals, new and different stories can arise."
- **Dormans and Adams** (partly verified). Of their five kinds of mechanics, physics, internal
  economy, tactical maneuvering and social interaction produce emergence. Progress should come
  from the state of the player's economy, through feedback loops, not from a script.
  <https://research.hva.nl/en/publications/integrating-emergence-and-progression/>

## Fake choices

- **Sid Meier, GDC 2012.** Interesting decisions involve tradeoffs, are situational, let the
  player express a style, and are informed. If players always pick the same option, or pick at
  random, it is not an interesting decision.
  <https://gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions>
- **Sylvester.** Two failures: "information starvation" (the player flails) and "information
  glut" (the answer is obvious). Outcomes should be partly predictable from a consistent
  system. Ways to keep an answer from being obvious: consequences far in the future, other
  agents' inner states, time pressure. (From summaries.)
- **Schell, lens 39, Meaningful Choices; lens 40, Triangularity.** If one option "is clearly
  better than the rest, again it is like having no choice at all". Triangularity: "to play it
  safe for a low reward or to take a risk for a big reward".
- **Zachtronics (Zach Barth, Matthew Burns), on Opus Magnum.** State the goal, leave the means
  open, and measure several things that conflict (cost, area, cycles). "We don't design with
  specific optimal strategies already in mind." "As long as the toolset is expressive and the
  problem is open-ended, we will see creative solutions." They "deliberately don't offer any
  kind of in-game rewards for optimization".
  <https://gamedeveloper.com/business/road-to-the-igf-zachtronics-i-opus-magnum-i->

## Solved

- **Soren Johnson, "Water Finds a Crack" (2011).** "Given the opportunity, players will
  optimize the fun out of a game." The designer has to make the best path also the fun one.
  (This sentence is Johnson's, not Sid Meier's.)
  <https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/>
- **Schell, chapter 14.** "A Puzzle Is a Game with a Dominant Strategy", and puzzles are
  "games that aren't fun to replay". Lens 8, Problem Solving: "How can my game generate new
  problems so that players keep coming back?"
- **Greg Costikyan, *Uncertainty in Games*** (book not read). Games hold interest through
  uncertainty, which has several sources: skill of execution, analytic complexity, hidden
  information, randomness, anticipation of the story. A solved game has run out.
  <https://gamedeveloper.com/design/sources-of-uncertainty>
- **Factorio's developers, Friday Facts 373 (2023).** The player is "quite omnipotent" at the
  end of the base game. Their answer was planets that each have their "own unique theme,
  resource, challenges and gameplay mechanics": new kinds of constraint, not more of the same.
  <https://factorio.com/blog/post/fff-373>
- **Sylvester.** Skill turns deep decisions into trivial ones, so a game stays unsolved by
  reinventing itself as the player improves. (From summaries.)

## Things with more than one purpose

- **Schell, lens 49, Elegance.** Count the purposes each element serves; merge or remove
  elements with only one or two.
- **Schell, lens 30, Emergence.** Add verbs; make verbs act on many objects ("possibly the
  single most powerful thing"); let goals be reached more than one way; let side effects
  change constraints.
- **Sylvester.** Mechanics should "multiply" and not just add.

## Why the player cares

- **Sylvester.** "What's emotionally relevant about an event is not the event itself, but the
  changes in human values implied by that event."
- **Sylvester, "The Simulation Dream".** "The whole value of a game is in the mental model of
  itself it projects into the player's mind." "For apophenia to work, players have to see and
  understand interesting things happening." Put complexity where human values are at stake.
  Ultima Online's simulated ecology is his example of a system "literally no-one ever
  noticed". RimWorld's cast is small "so the player knows each of these people".
  <https://gamedeveloper.com/design/the-simulation-dream>
- **Schell, lens 7, Endogenous Value.** "What is valuable to the players in my game?" Lens 6,
  Curiosity: "What questions does my game put into the player's mind?" Lens 32, Goals: "Do
  players have a chance to decide on their own goals?"
- **Will Wright (2008).** Of his sims: "they're more like toys". "You can put rules around it
  and play a game with it." Schell's lens 17, the Toy: "If my game had no goal, would it be
  fun at all?"
  <https://www.iconeye.com/back-issues/will-wright-interview-3>

## Information and chance

- **Soren Johnson, "Playing the Odds" (2010).** "When randomness becomes just noise, the luck
  simply detracts from the player's understanding of the game." Make "the probability as
  explicit as possible". "The earlier luck plays a role, the better."
  <https://www.gamedeveloper.com/game-platforms/analysis-soren-johnson-on-playing-the-odds>
- **Schell, lens 29, Secrets.** "Change who has what information, and you change your game
  completely." Chapter 12: "Estimating chance is a skill."

## Growing without more attention

- **Paradox, Stellaris developer diaries** (partly verified). Features that need attention per
  planet "scale poorly", and automation was the first answer. A later diary admitted that
  forced automation covered for a tedious underlying task, and reworked the task.
  <https://forum.paradoxplaza.com/forum/threads/stellaris-dev-diary-21-administrative-sectors.908587/>

## Process

- **Sylvester.** "Don't use feedback to gather suggestions. Use it to gather player
  experiences." Settle the core first, because uncertainty compounds in everything built on
  it. "In game design, temporarily accepting poor-quality work ultimately leads to
  better-quality work."
- **Schell, chapter 9.** Players "don't really know" what they want; "there is a big
  difference between what they think they want and what it is they will actually enjoy".
  Prototyping tips: "Every prototype should be designed to answer a question"; "Build the Toy
  First". Lens 14, the Problem Statement: "How will I be able to tell if the problem is
  solved?"
- **Chaim Gingold and Chris Hecker, "Advanced Prototyping".** A prototype has one hypothesis
  and strips away everything else. "If someone sits down and wants to play, you win."
  <https://www.gamedeveloper.com/pc/migs-keynote-gingold-hecker-on-i-spore-i-prototyping>
- **Mark Cerny, "Method".** Pre-production cannot be scheduled; it is a run of throwaway
  prototypes until one is convincing.
- **Factorio's developers (2014).** "Most content was not planned initially." "We've played
  relentlessly with the prototype to find what we like most and what was missing."
  <https://forums.factorio.com/viewtopic.php?t=3026>

## Looked for and not found

- Any statement from Factorio's developers that biters or pollution exist to generate demand.
- Any statement from Kerbal Space Program's designers on what its contracts got wrong.
- A design postmortem of Mars Horizon.
- Designers of Transport Tycoon, OpenTTD or Dwarf Fortress on delegation.
