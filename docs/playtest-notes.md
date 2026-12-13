# Playtest notes

A running record of the lead's impressions from playing each build. The lead is the only human
playtester so far. Agents append the lead's reactions here as they come in, newest at the
bottom, quoting the lead where possible and keeping the agent's own interpretation out or
clearly marked. This is for game design feedback; bugs and small tweaks are left out.

## 2026-12-05

### Before the first build: direction

- The brief does not capture the vision well yet. The main idea is "space is challenging,
  building infra makes it easier", more than "the orbit is the economic choice". The lead does
  not disagree with the brief, but would not overindex on it, and expects a lot of iteration,
  possibly in directions the brief does not describe.

### Build `ef5497b`: world map, one satellite, ground track, time warp

- "Didn't expect to get a whole mission control and a satellite in less than 5 minutes."
- Did not expect the lemniscate to show up at geosynchronous altitude.
- Was able to move the satellite around the longitudes by tweaking altitude around 35,800 km.
- The visibility circle is "awesome".
- The RimWorld-like time warp hotkeys are a nice touch.
- Afterward, on the longitude drift matching how real operators relocate satellites: "one of
  the things I really want is to have the physics be good enough that players can come up with
  play strategies that work here, and happen to also work in the real world."

### Build `7432abc`: ground station, contact, commands wait for contact

- "Quite cool, love the predicted ground station contacts and the visualization."
- "Kinda frustrated when I see I can't control it and have to wait or warp or something (even if
  it doesn't matter right now)." Useful to know, no need to act: "it's part of the game".
- The ends of the green predicted-contact segments jitter as time moves; the real segment
  should not move. (Fixed in `81c63b6`.)
- Changing inclination or altitude makes the satellite's position jump, especially when a
  change is queued and then suddenly uploaded. "Feels a bit immersion-breaking", but fine at
  this stage since that part of the game is not being designed yet.
- Overall: "a neat toy". Looking for what kind of game loop to set up.

### Before the imaging loop: direction

- Not convinced that collect, downlink, get paid, buy a station will be the actual loop. The
  lead has spent much more time thinking about designing and launching than about operating.
  Operating is still an integral part of the game the lead set out to make, so the lead is
  curious how it feels, and wants to try out several possible loops.

### Builds `c62fe8a`, `7e32d55`, `be9feee`: imaging requests, downlink and money, buying stations

- The imaging requests panel hides Tokyo.
- Not sure whether the circles for the cities show the area the city covers, "and so I have to
  take pictures of the whole thing, or if it's just a symbol".
- "Love the idea of losing value on board and how clearly it's shown."
- Would like a more obvious visual indication when something is imaged or delivered.
- Aiming is hard: "it's kinda hard to predict how to do the sliders properly / how to aim the
  satellite at cities. I can only do it in a pass and it's usually a panicked 'slide until it
  goes somewhere I think is interesting' and then it's out of range again, at least until I
  figured out I can actually pause and tweak to aim. And then I accidentally lower the inc too
  much and suddenly it's out of range again (even paused)."
- "Maybe the 'unrealism' of the sliders' effects contributes to making it harder to reason about
  how to aim at something."

### Build `008e961`: orbit plan with preview, burn at the equator, sidebar, flashes

- "This is all pretty cool!"
- Got rich enough to buy a ground station in Hokkaido, "which felt awesome, I could finally get
  more control over my trajectory (even if I wasn't exactly sure how I'd use that extra
  control)".
- "The choice of location was really cool, especially given I'd been given a few orbits and
  interactions with Madrid at that point to see the importance of ground station location."
- Sometimes lowered the inclination enough to forget that ground station passes were still a
  thing, "but that's all part of the game".
- "The ability to plan is nice too and seeing the plan; the visuals show things clearly."
- Biggest feeling now: real imaging satellites probably don't do burns that drastically change
  altitude and inclination. "As a KSP player this felt 'not real' in the sense that I know these
  burns take a lot of propellant, and is probably not the lever for an actual imaging satellite
  that is meant to sell images as a service." Asked what controls real operators have.

### After `008e961`: direction

- On a propellant budget: "from intuition I guess the prop budget would get used up quite
  quickly, or conversely at this budget scale I'd want control over things like burn timing too.
  And with prop gone it would be only a pointing game?"
- "It kinda feels like aiming or pointing at cities by hand isn't the real fun and it wouldn't
  be real either." Automated pointing "makes sense definitely".
- If launch is where choices get made: "I'd want ways to know up front what kinds of places an
  orbit can reach and what impact altitude has on my revenue, as well as ways to look back on my
  current satellites and understand how well they have been performing."

### Build `2853882`: orbit chosen at launch, fleet, automatic pointing

- "This is becoming pretty cool."
- Played: an 850 km, 62° satellite first; around day 12 a ground station near Anchorage; a
  1,640 km, 50° satellite on day 18; a 500 km, 62° satellite on day 22.
- "The curse of knowledge strikes, since I have to remember now to forget that orbits can no
  longer change. So I just realized all I can do after a launch is watch as money comes in and
  wait until I have enough to pay for my next action."
- "Satellite choice itself is interesting but it only happens at launch."
- "Maybe that's the next thing to think about. Do I just wait and watch while my satellite tries
  to do things. It is a lot of waiting though. Which already feels nicer than the previous game
  where I was doing a lot of nervous tweaking, maybe I just need to get used to this."
- "I hadn't clocked this as an idle game. Which is also not necessarily bad, there is some of
  the Wuselfaktor I'd been hearing about, which is a good thing, even if an idle game is not
  what I was initially going for."
- "Watching 3 satellites do their thing is kinda satisfying though while I passively watch money
  number go up (albeit slowly)." The lines get crowded with three satellites.
- Confusing: the "paid ... of list price" line (which image, or an average?) and the order of
  the request list.

## 2026-12-06

### Build `6b6c367`: contracts. A long playthrough to day 110, 13 satellites, 6 stations

The lead's caveat: "I wouldn't index too hard on any of these. These are just notes from one
playthrough of one version of one variant of the project where I tried to learn the properties
of this particular minmaxing puzzle."

Contracts:

- No real choice: "I just take anything that is net positive and decline anything that is net
  negative." Past the first week, never refused anything. By day 60 wanted auto-accept.
- But each new offer gave "a small rush", "like a pleasant surprise, like, 'oh, extra money!'".
  "It felt like my first deliberate experience of 'intermittent rewards', so more of a principle
  I feel we can keep", even if this contract mechanic is not the one to keep.
- Contracts fed a fantasy: "it almost feels like a story, where Kestrel Energy is a real thing
  and for some reason they want to take images of Manila and I'm making a choice that actually
  affects them; and I'm searching the map for places like 'Dhaka' to imagine these things."
- "I'm humbled by how much I don't know about the limits of my ability to predict the effects of
  certain mechanics on the player downstream."
- "With the planned launch" on a contract does not make sense: a satellite outlives any one
  contract, so a launch should not be decided on a single contract.

What the lead was optimizing:

- "What I'm really optimizing for, it seems, is 'profit over time'." Suggested a trace of money
  over time with a prediction of future money that accounts for known rewards and costs, as in
  Mars Horizon.
- The "$ per day" and average figures "seemed important to me in the long run. I really used
  those as signals for whether my fleet is doing a good job at things and if not, why; and then
  decide how to further develop my imaging fleet". "That seems like part of the 'outer loop'",
  especially for a simulation too intractable to predict mentally.
- Wanted stats for defunct satellites: "I frantically look for sat lifetime revenue and stats
  before they die", to learn the lifetime versus altitude trade.
- Reasoning about orbits: demand seems fixed, so maximize list price by flying low, traded
  against lifetime, launch price and reach. Settled on 660 km, 62° after exploratory early
  launches. A satellite high up can cannibalize revenue from more lucrative ones. Added a 22°
  satellite and a station near Kourou after equatorial contracts were being missed.
- Around day 43 realized that satellites at one altitude keep their relative positions. Launched
  a useless satellite that trailed another, then worked out a layout: two pairs, each pair
  sharing an equator crossing time with ascending nodes 180° apart, the pairs half a period
  apart. "Demand doesn't seem to come in fast enough to sustain more than 4."
- Idea: a freshness bonus for how soon after the request an image is delivered, in place of time
  on board, could make global coverage matter more.

Stations:

- Bought more than needed because balancing the pass graph "just feels nice", and because a
  station has no ongoing cost or lifetime, so it "feels like a 'correct' investment".
- Dislikes the doubling station price: "I find it economically implausible", "arbitrary
  ungrounded exponential costs". Ongoing costs would make more sense.
- The pass bar was rarely used, but showed passes going from bunched to spread out as stations
  were added. Maybe it could help when placing a new station.

Pace and controls:

- Never used "Skip to next pass", and did not trust it to keep events that warping would give.
- Never pauses; 1x serves as pause, 100x or 1000x to watch things move, 10000x "when I want
  money to do the next thing".
- Wanted hovering a contract to highlight its city, for the fantasy more than for information.

### Builds `9b53450`, `be52542`: outer-loop tools, speed of delivery, cash flow projection

- On ways demand could grow: "these ways all sound exciting (maybe except reputation, which
  seems least connected to reality)". "It's telling that I don't have a clear preference. I
  think I'm learning game design by experience and example at the same time." Chose regional
  markets first, to get a feel for the mechanic, and wondered whether anything should be shown
  to the player or whether it stays in the background.
- "At list price" on a contract was not understood as different from what is actually paid, so
  a "+$25k" offer whose projection ended below the baseline was confusing. That also made
  auto-accept doubtful.
- Forecasts that flip without anything happening ("3 of 4" to "4 of 4" and back, "flyover is
  too late" to "flyover in x h") undermine trust in them.

### Build `b5834e0`: regional markets

- The markets added a lot of text: "the left sidebar and the map are a bit text-swamped now".
  Satellites became hard to reach in the sidebar, and contracts ran off the right of the screen.
  "There's a little too much text all over the place to the point where I don't see the things I
  care about at once anymore." New contracts should be on the left where they can be seen.

### Build `385a8f3`: tooltips, cost preview

- Growing demand "is really a game changer". The regions themselves do not add much beyond
  flavor yet.
- Only cities as targets is getting boring. Wants demand for things other than a fixed list of
  cities.
- Constellation management is tedious: a lot of precise warping to find the right moment to
  launch. Wants a diagram of the fleet, something built on the ascending node.
- The number being min-maxed is profit over time: image income less running costs, without
  one-off construction, and with launches either left out or spread over the satellite's life.
  Also wants per-request timings (wait for an image, time on board), maybe by region.
- It is hard to see when a new ground station complements existing passes.

### Build `91ee5a1`: orbit planes diagram, company figures

- Profit per day "is great". Prefers the figures always visible in the top bar with details on
  hover, over a dialog that has to be opened.
- Auto-accepting fully deliverable offers should be the default.
- Ground stations should only go on land.

### Build `262e57b`: events, top bar figures. A step back

- Satellite wear in the profit breakdown was a surprise: "didn't realize satellite wear cost this
  much, this makes things so much clearer".
- "A really cool loop", well tuned, and enjoyable. It has become a management sim in the vein of
  Simutrans: look for demand, plan, get profit, grow the network. It is not much of an
  operations game. Telling: the lead first asked to remove per-image handling, then in effect
  the contracts too (auto-accept).
- It is clearly neither KSP nor Mars Horizon, which was part of the aim.
- What is missed: launch is just "satellite pops into orbit", and all satellites are the same.
  "I do miss doing some good satellite design in a context where that really does matter."
- Compares the process to simulated annealing: the temperature has come down a lot and the
  game is in a good spot. Wondering whether to raise it again.
- Follow-up: "imaging -> profit" as the main goal feels too thin. The fantasy is running a
  vertically integrated space company, not "just" an Earth imaging company. Going deep on
  imaging alone is not everything the lead wants to explore. Aware this pulls toward
  overscoping, and wants to test for it without blowing up scope.

### Interview on direction (2026-12-06)

- Twenty hours in, it should feel like RimWorld, Factorio or Simutrans: a system that runs on
  its own, whose pieces can be seen working, with an overview of larger goals. The system is
  ground infrastructure (launch sites, downlink, uplink, radars) and space infrastructure
  (relays, trackers).
- The imagined moment: a space agency offers a well-paid contract to reboost a failing
  satellite within months. The lead works out how: a prototype lab builds a servicer (robot
  arm, attitude determination, power, comms), a launch slot is ordered from a medium-lift
  provider, a few launch windows fit the rendezvous, and four relay satellites placed "last
  year" give coverage for the planned orbit.
- "Vertically integrated" means seeing my own pieces work together: ground, space, perhaps also
  automations, procedures, people and assignments.
- Design is satisfying for seeing it succeed afterward, and for tinkering until the predictions
  line up.
- What keeps play going: "there's so much more I could link up on this map", and marginal
  improvements to profit, coverage and delivery time. It stops when keeping track of the state
  and the interface is more work than thinking about the game.
- What should be hard: not the unfamiliar geometry of orbits, which should get easier as the
  player learns. The hard part should be that the system could always work better if the
  physics and its nonlinearities were understood better. More pressure is welcome if it forces
  interesting choices: people (survival), or the unpredictability of space. The imaging
  satellites feel "on rails on a predictable timeline".
- Of rockets, satellite design, a second business and going beyond Earth orbit, the one the
  lead would be saddest to lose is going beyond Earth orbit.
- A buy-or-own launch choice "lands a lot in economic simulation".

### Reactions to sample scenarios (2026-12-06)

The reboost story was "one sample out of a distribution", so the lead reacted to seven more.

- Coverage for one customer in one region: not realistic. Constellations cover the globe.
- Relays that cut delivery time for the whole fleet: "I really like this idea." It extends
  imaging: you care about profit, and get it by doing more engineering and building more.
  Needs balancing taken from reality.
- A custom sensor in a special orbit: likes time of day becoming a factor ("who wants city
  pictures at night?") and sun-synchronous orbits getting a purpose. Likes different sensors and
  customers if their requirements differ in real ways.
- A solar storm forcing triage: doubts the player could tell which contract to protect, and
  whether real operators drop contracts at all.
- A lunar probe: out of scope for now and "a different game", but wanted at some point.
- A crewed station: scope. "Am I trying to reimagine the imaging game we have or build another
  prototype?"
- Fleet rules and factories: useful later. Lifetimes are unrealistically short, and replacing
  satellites should not be the core loop. Imaging should be "a thing you can set up and it runs
  well for a while so you can do other stuff", where the setup can take many forms and is never
  solved all at once: coverage to tune, kinds of images, running costs for satellites, capacity
  limits on stations and relays, deorbiting early, and a small propellant budget to shift a
  satellite along its orbit.

### Build `8b15600`: daylight (from a side chat, 2026-12-06)

- With daylight, "there is no right answer besides sun synchronous orbit at max lifetime
  altitude". And: "there's always half the world I can never image at any given time. That
  kinda sucks." Daylight adds a constraint with nothing the player can build to answer it.
- Takeaway: bring satellite design, and eventually launchers, in "through the back door" of the
  imaging game. Each real constraint introduces one design choice as its answer. The chain that
  came up: daylight, then radar that works at night, then power (radar is hungry, a dawn-dusk
  orbit is always in sunlight), then panels and batteries, mass and launch cost. Likewise
  station capacity leads to downlink speed and storage, and long lifetimes to propellant.
  "So it turns out this is all one game. (I hope?)"
- Worry: choices collapsing to one right answer. A right answer per satellite is fine; the
  question "what do I build next" must stay open.
- Worry, the stronger one: coupled systems becoming overload. Wanted guards: show each
  satellite's bottleneck, one headline number with detail on hover, design a class once and
  launch copies, always a workable standard design, one dial per subsystem added one at a time.
- Long-term map, not this prototype's scope: requests ask for things and the player builds
  systems to fulfil them. Images of Earth, then cargo to a station, images of the Moon,
  transporting people. Imaging or comms stay the revenue base, and earlier layers must stay in
  use. For this repo: "the imaging business / imaging requests + another rung of requests will
  suffice."
- On a first radar that could take any request at lower sharpness: radar should be connected
  to requests. "A visible image or a radar image are not the same thing. A request usually
  knows what kind it wants."
- Requests losing value through a night in which no camera could take them felt wrong: part of
  the "speed" factor was outside the player's control. Decision: camera requests and camera
  events only appear where it is day. Rejected: creating them at local sunrise, because every
  request would then be freshest just after sunrise and an early-morning sun-synchronous orbit
  would be the single best slot, a recipe made by the rule and not by physics.
- Reversed soon after in favor of a more general rule: camera requests do not lose value
  overnight. It also covers contract images, which are requested on a fixed schedule.

### Build `da1b7aa`: radar, daylight rules

- "I keep unrealistically setting altitudes to 660 km everywhere to get the max lifetime, this
  is no longer an interesting choice." Wants long-lived satellites.

### Build `b38f5f6`: long-lived satellites (from a side chat, before playing)

- A session is about 100 days: "100 days is short but also I wouldn't want to play more than
  that atm". So lifetime beyond that is worth nothing, and the first reaction was "now I'm just
  going to size my satellites to a 100 day lifetime instead". That is about 340 km, right where
  sharpness reaches its cap, so a new single right answer may be forming. Camera reach is the
  trade that pushes back, and the lead wants it kept.
- On the cost scale: running costs and image prices are both sped up against capital cost by a
  similar factor. "Looks like we still have relative consistency."
- An earnings estimate in the launch planner was discussed and put off. It should not be based
  on open requests: "launch time planning shouldn't depend on the tiny list of current
  requests". Not objected to: predicted average request-to-image time over all cities, weighted
  by demand, now versus with this launch.

### Build `dff4291`: long-lived satellites, played

- "About to ragequit." By day 17 with one satellite (1040 km, 100 degrees) there was $350k and
  about $12k per day of profit, and nothing interesting to buy. Low demand, the fixed running
  cost as a "regressive tax", and a fleet of one make the start especially hard. Contracts
  mostly do not help, do not pay well enough, or are about radar.
- "Deciding on a launch and then basically nothing (besides the occasional auto-accepted
  contract) isn't much game." Wants the start paced better without making the later game too
  fast.

### Build `b50ed45`: paced start

- "Seeing numba go up so quickly is quite satisfying. Fighting for that 3rd sat (and all the
  subsequent ones) feels right." Started a radar-first game now that the starting money allows.
- New ground stations feel oddly cheap and easy next to a launch, "in an almost unrealistic
  way".
- Wants to change satellites' orbits after launch: reposition within a plane, or lower an early
  high satellite for sharpness once the fleet has grown. Agreed: every satellite starts with a
  fixed propellant tank, shifts along the orbit take time, and holding a low orbit against drag
  is a later step ("decay will need some thinking anyway").
- Wants to see what a new satellite did to the company's numbers: 10-day sparklines on the top
  bar figures, and regions colored by how well they are doing.
- The game starting with the launch site in deep night forces a warp before the first launch.

### Build `88e2c76`: orbit changes and station capacity

Played for more than 2 hours, to day 66: 20 satellites, 7 stations, almost $33M, about
$1.07M per day.

- "I really get into this mode where I try to optimize for everything": a train of
  sun-synchronous cameras, one per hour of local time from 7 am to 5 pm, then playing with the
  local times. Not sure it was still maximizing profit; the aim had become minimizing wait and
  downlink times, on the assumption that demand would follow.
- Demand reached its 2.0x cap in every region around day 35, so "my game is done then (or has
  been for a while now)". Telemetry agrees: income stayed near $1.3M to $1.5M per day from day
  31 (13 satellites) to day 65 (20 satellites), while the average wait fell from 8 to 5 hours.
- Almost every station is "idle, busy 1% of the time, kept other satellites waiting 0 min per
  day". The capacity limit never bites.
- "I feel a pang of sadness every time I have to abandon a game to talk to you", since a new
  build meant starting over. (The game is now kept across reloads.)
- The 10-day sparklines are not helpful: too sensitive to the shot noise of random demand,
  "they go up and down and I don't know why".

### Demand, after the day-66 game (2026-12-06)

- The lead's test for a kind of demand: "something has no purpose when removing it does not
  change the player's strategy." By it, city contracts and events do little; camera versus
  radar passes. Background on real imaging businesses is in
  [remote-sensing-business.md](remote-sensing-business.md).
- Agreed direction: kinds of demand should differ in what they make scarce. Tasked looks make
  the moment scarce; area subscriptions make data volume scarce. Sharpness should be a
  requirement per customer, not a multiplier.
- Clouds stay out for now: "mostly imagining this as a tax with no recourse for the player"
  until there is design work on ways around them.
- Hundreds of cheap satellites, weather and on-board processing are each a system of their
  own; the aim is to pick one or two, not all.

### Build `ffcdb1a`: scanners and subscriptions, first try with one scanner

- "Neat." The delay between imaging and payment felt unsatisfying without a sign that scenes
  are on board, and delivery needs a "money is coming in" moment like the cities have.
- The regional resolution requirement "feels a bit artificial": it should inform a choice and
  does not. "What am I meant to do with the information that Oceania cares less than Europe?
  I'm going to just aim for the finest level then."
- Two products per region (build `5628449`): "the tiny squares are quite distracting in the
  grand scheme of things". Wants scanners to paint continents as they pass, with the paint
  changing color on delivery and as it goes stale. Contracts removed at the lead's request:
  "they can come back in a different form in the future".
- Paint (build `7c66343`): mixing both subscriptions in one picture is confusing: "I can't tell
  which areas were mapped but not monitored, or which were monitored but not mapped." Wants
  layers, one subscription at a time, and fading makes sense again within a layer.

### Build `952a712`: scanners, paint layers, no contracts (played to day 25)

Fleet at day 25: two scanners at 1,000 km, two at 300 km, six cameras, one radar, nine
stations. Monitoring 94% and mapping 100% covered; subscriptions paid about $400k per day.

- Scanners are too strong: a pair of high sun-synchronous scanners made $182k and $74k per
  day "and they do the whole map". Wants "something more interesting for those".
- Cannot tell whether stations matter. Never noticed a satellite being full, "or if they do, I
  don't know, and I'm not seeing anything that suggests being full is a problem". Already
  builds several stations out of habit, and the pass bars lead to polar sites. The station
  tooltip's busy and waiting figures "don't tell me much": a waiting satellite may just
  unload at the next station.
- Subscriptions "do feel like a new mission type where I'm asked to position satellites so
  that they paint the map a certain way". Some frustration when one satellite followed
  another almost exactly, one period apart; altitude changes fixed it.
- With two scanners of each kind and polar stations it reached 90 to 100%, "and then it was
  basically a solved problem and a free lucrative source of cash". Not sure this is the right
  model: like city requests, "random revenue, except much more predictable and
  self-contained".
- "I'm still looking for a problem to introduce such that designing sats would make sense."

### Build 9726d18: storage and radio chosen at launch (2026-12-06)

- The launch panel "looks like a very familiar looking online shopping cart".
- As a new player the lead is "at a loss as to how to pick": nothing says how much data a
  satellite will need.
- Expects that once rich they "would just max out all the specs" (not played out yet). A
  choice paid for only in money stops being a choice.

### After the weekend: the loop is not the feeling (2026-12-07)

Said the morning after, with the builds through 36aa80f played.

- The loop "leans a bit too hard into the make money number go up aspect". Every choice is
  about expected return: "the only thing guiding my decision on what storage to use is what
  expected ROI I get". Interesting on its own, but it should not be the only consideration.
- It is the Simutrans loop, and that is not what the lead is going for. It feels restrictive
  and is "missing the human aspect": maximizing profit or coverage "is something machines can
  do as well". Mastery of an optimization satisfies but "can get thin".
- Wanted instead, as in RimWorld or Kerbal Space Program: "being part of the place and
  building yourself up in that place". Things that are yours, built "because you needed them
  as part of being a thing that lives in that place". Then slowly expanding what you can call
  yours and the places you can reach, discovering and learning about the world out there.
- Money, services and market demand are part of that world. Money is "a means towards your
  continued presence and survival", a constraint, an enabler, an objective if the player
  wants it, but not the conceit the game is built around.
- The lead notes they steered the prototype this way themselves, and that building it is what
  showed them this.

Follow-up the same morning, answering questions about the feeling:

- The human aspect: "the player is the human here", with purposes of their own that the game
  does not score, projecting human values such as curiosity into the world. People inside the
  game are one way to do that, as a proxy for people the player may care about. "A pure
  automation game doesn't technically require a human player."
- The place: start from the ground. The company is "the extended presence of the player in the
  simulated world" (a company, because agencies have been done too often). "You need to
  possess a piece of land to be grounded in the world. You're not a floating God's eye."
  More land, things built and placed, everything that moves is yours; places you reach and
  land on may become yours too.
- Threats: not sure yet. An older idea is that the player has "a vulnerable physical presence"
  with needs: on the home planet these are covered by spending dollars per month, elsewhere
  you need the actual food. The lead cringes at the scope but it "feels important" for
  presence: "you are an embodied agent, and embodied agents have threats to them." Everything
  built has its own threats too (drag, re-entry, radiation, failure), and unknown places hold
  unknown ones: a probe dies in a radiation belt you did not know about.
- Keep: engineering systems, "perfectly optimized contraptions" for purposes the player came
  up with. "The objective is yours. Profit can be one of them, but not the mandatory one."

Later the same morning, on a new game built on a different basis:

- Not attached to the current prototype: "let's make a new game". Start with one place: a
  launch site, a station, a control room. "You only see what you can see from there."
  Tracking could be bought as a service, since this is the home planet.
- Likes a student team framing: little money, trying things out, learning along the way.
- Discovery: some things the player knows in their head, but "your save doesn't know it, so
  your planning tools don't know it". You find it out with the game's systems (a probe, an
  instrument), and then "all of your subsequent planning can make use of the facts".
- Screen: a site view of what you have on the ground, and a mission control view, a map
  zoomed on your location showing "a synthesized version of where your things have gone".
- "It sounds like I'm making KSP, but unmanned and with a first-person point of view."
- Worry: building "a world that you can play in" leads to something overscoped, or to a
  simulated place that is not a game and "might be even pretty boring".
- The goal, in order: "can I get to all the places in space and even make it safe enough
  that other people can also get to all the places in space and stay there". That needs
  getting there reliably, which needs getting there at all (people or things), which needs
  knowing what is there, "by getting things there to look at it". "Can I find out" is the way
  toward "can I get there", not a replacement.
- Waiting: take inspiration from reality. "Warp until next event" and "warp until this is
  complete" will be common; a prototype has to find out how fun that is.

- First project: leans toward "something that goes up and comes back down", the natural thing
  for people starting from the ground. The alternative is designing a satellite and getting
  it launched and tracked. Low orbit felt like a stretch for a first student project.
- The open question in either case is "why this?", meaning why a player should care. It joins
  a second concern: that this is turning into a "linear story" game, or at least prototype.
- Corrections to my reading: the lead did not name fixed stages (some are probably missing),
  and "take inspiration from reality" is a general principle, not a rule about time warp.

Brainstorm on a rocket as the first project (still 2026-12-07, nothing built):

- Chose the rocket over a satellite on a bought ride: the satellite "seems like a later game
  thing", and "the game needs to work from the start".
- What sets it apart from Kerbal's opening, in the lead's words: "the camera stays on the
  ground, you mostly don't hand fly it, and you actually see the science (the instrument
  outputs)". The camera on the ground means the embodied player: "the narrative and/or
  perspective of the UI is with you at a specific location", not a literal camera.
- "Predicted 2.1 km, reached 1.6, why?" is not compelling when there is no reason to care
  about the numbers. Reducing the rocket to science plus altitude is "a very limited almost
  1D strawman"; the question is "what's the human experience of launching a freaking rocket?"
- Liked: the launch not being the end ("if you want what's on it you have to go get it,
  wherever it ended up"); the onboard film you only see if you recover it (how much fidelity
  is needed?); the site wearing its history ("intriguing", unsure how it looks); testing,
  prepping and making things, provided they are meaningful and not padding.
- Flying things for other people is not quite the human proxy the lead meant.
- Open concern: scope. Some of this is art work, some technical. "We'd need to play to our
  strengths, you and me."

## Rocket field

### Build 274f316: first slice (2026-12-07, played to day 29, lead very sleepy)

- Lost the first rocket after walking far and forgetting to search near home. Finding a
  rocket for the first time "felt unexpectedly good", and it was reflown several times.
- Photographing and showing more of the world "felt really nice", even with no use for the
  terrain itself. A lake landing soaking the electronics: "a little sad", not mad.
- The launch messages ("lost sight", "there it is under its parachute") "made the world feel
  more alive".
- The wall "is really neat": a picture "represents a past achievement". Wants to keep all of
  them and reopen past flight reports: "they're part of my story!"
- Searching was "a bit frustrating": moving between the map and the side button is tedious.
  The beacon became a must-have. Every launch is now fully loaded, with small fins.
- Ground tests "basically just cost time and I had an infinite amount": wants one button.
- "On the whole the play feels a bit too scripted, like I can't do much else than follow the
  exact launch sequence, like I'm going through a story rather than be in a world with things
  I can interact with." It is coherent and never confusing, though.
- By day 29: thinking of using lean and wind to draw paths and uncover terrain, "but I'm also
  a bit bored now".
- Unclear at first: what the things on the plot are, where "you" stand, why large fins tear
  off. Noticed small fins survive ("nice detail") and that nose weight raises speed.
- Terrain is coarse and blurry; passes as a first iteration.
- Added afterwards: liked where the world had "detail" or "resolution": a lake soaks
  electronics, the logbook notes firsts, parts fail in different ways, the hints kept during
  a search. But such touches can take long to make while "the effect wears off quickly", so
  do not overindex on them.
- Wants to think about doing "more with the world, and with the things we can put out into
  the world".

### Build ad2757c: a place you walk around in (2026-12-08)

- "Searching for the rocket feels really good now": a quick loop of walking that way, hoping
  something pops up, and uncovering terrain as you go. Climbing trees taking time is "a nice
  touch".
- Set objectives of their own: uncover more of the map by waiting for the wind to blow the
  right way and aiming further, while judging how far the lakes extend to avoid them.
  "Relatively nice."
- Left the beacon off on purpose to save weight and go further. It seemed to work, and the
  rocket was lost after a night of searching. The first dead rocket "felt a bit sad".
- Uncovering the map is great, "but the moment of discovery kinda falls flat": the film
  stills in the report get the attention, and the new land on the map is barely noticed.
- Time "is generally not really a factor": anything that takes time is answered by sleeping.
  Money likewise: sleeps seven times in a row to collect the weekly dues. Sleep is also used
  to reroll the wind. Not sure yet if that is good or bad.
- "It's funny I can stand on the pad right next to a rocket launch now."
- Heights printed on film from a rocket with no altimeter are suspiciously precise.

After fd8cd1a (2026-12-08): "This is pretty cool." The map "feels a bit flat", and uncovering
it by walking feels slower than real sight: "anywhere I have line of sight to from my current
place, I should be able to see", with mountains blocking the view and a mountaintop showing
"a lot more all of a sudden". The farther away, the less finely it is seen. The rocket's
camera is "the same vision mechanism": higher uncovers more, but less finely.

After 3e662c5 (2026-12-08): "This is really lovely." Loves that the forest blocks most of the
view. The blocky coarse areas, and maybe the mix of grades of detail, make the map hard to
read. The reveal pattern is "quite complex as I move around": wonders whether real land has
this much detail at this scale, or whether this is just very hilly ground.

After 8a18f20 (2026-12-08): the blur and wash read as haze, "as if now I have a goal to erase
all the haze from the map, which is tedious / not my idea of fun"; wants less resolution
without a hazy indication. Contours should not be hazed "as if they were features of the
territory itself". Wants a feeling for the general terrain from farther away, not only color,
and to see where a lake ends from its shore. Enjoys going up hills ("whenever I actually do
figure out that it was meant to be a hill"), hiking over a ridge, discovering a lake and
seeing its shores.

After 7327e0b (2026-12-08): clarifies that less detail in the distance is wanted, "to give a
sense of scale, so we don't have super crispy world everywhere just from the top of one
hill". What bothered before was inconsistency (sharp edge to the view but blurry colors,
colors without terrain shape) and the haze coloring. "It's almost like I'm asking to simulate
a first person view from a third person visualization?"

After 559ece8 (2026-12-08): the simplified crisp grades "just look a bit confusing": contour
lines do not close up, while biome boundaries stay as crisp as ever. Some blur in the
distance is fine as a way to say "lower resolution"; it was the haze, and the crisp edge
around blurry colors, that bothered. Hill shading may make contour lines unnecessary.

Background thinking from the lead: exploring every corner of the world is not the main goal.
The aim is to communicate that "there is a world out there, you live inside of it and you do
your things, and more of the world just reveals itself as you go around". "The world is a
supporting character": interesting enough to do more interesting things inside of, not so
interesting that the player wants to see all of it. It is fine if hiking for its own sake is
boring; the point for now is launching and recovering rockets.

After f683252 (2026-12-08): "The hill shading feels quite good." The blur "feels a bit
blurry, like there's something on my screen I didn't wash off", left for later. Wants to go
deeper on shading: sun and terrain shadows by time of day. It "still doesn't make time a
factor for decisions, but it becomes better embedded into this world".

After 48969dc (2026-12-08): the sun shadows had "less of an effect than I was hoping for",
maybe because the land is fairly flat; removed for simplicity, keeping plain hill shading.
The broader problem: the map is hard to understand at a glance. At the start there is "a
thing in the middle, and then a bunch of disconnected islands", and the colors and shading
do not explain what terrain causes them. Hill shading works but is a local indication, and
the blur washes it out; there is no big picture of the land. The terrain should "have its
own character" and still be "understandable at a glance".

After bbb0ed8 (2026-12-08, discussion): wants to try larger structure in the landforms,
since it "adds to the character of that world". Not ready to color by height: "we're more
going for the terrain shows what you would have actually seen until now", and wants to push
that further before trying a schematic map. On blur: maybe it is not in the knowledge but in
the egocentric view, "I don't see it well right now because it's far away, but I remember
some things", or a function of attention, which is mostly where you are. Pushed further, the
map could be locked to your position, with blur toward the edges of the screen.

After f3e56f3 (2026-12-08, from screenshots only): "My goodness the terrain looks gorgeous."
The lake is too round and low-res next to the valleys. Islands at the start are "probably
fine for now". Wants to try the egocentric camera with a generous but limited zoom: the map
as a "first person view" representation, "where you're really not god and you don't see or
know much beyond yourself". How memory is shown can wait until it is played. Daydream, not to
build until the loop needs it: this map is the view for your body in its surroundings; as
your reach grows the character uses interfaces (an in-game computer, later a Mission
Control) that extend reach only through that interface, with maps of a different kind.

After c363b25 (from screenshots, not played):
- The start might read better with a difference between land never looked at and land that could have been seen but for a hill in between, so the patches seem less like isolated islands. Tried next: hidden ground in a pale tone.
- Unsure about blur by distance: land visited and now far away looks the same as land only ever glimpsed from afar. It feels odd that the river by home blurs when you walk away, "as if I'd forgotten", yet things out of your current focus also need showing somehow. The lead is not sure yet what the underlying principle is.

After 701bc55 (from screenshots, not played):
- The fan shape of the hidden ground is too loud.
- Wants to try blur for memory and fade for attention, with about 1 km around you before the fade starts, so the world does not feel like it is closing in on you ("almost claustrophobic").

After ec153bf (played):
- The fans of hidden ground are fine in practice.
- Still hard to tell terrain. When "hiking" uphill, often would not know which way to go without reading "xxx m above the lake". Wonders if a 3D view would be better, with the camera slightly off top-down and otherwise not user-controllable.
- The blur still really bothers: combined with the low resolution of the sharp areas, it feels like something is wrong with the display, the game, or "my glasses (but i don't have glasses)".
- Wants to try several experiments one after the other, expecting to revert some: a tilted view first, then others (height relative to you, truly sharp near land, omission instead of blur).

After bc341f3, the tilted view (played):
- Interesting: 3D might work if the camera is nudged around a tiny bit on occasion, so there is some parallax. Reverted for now to try other options first.
- Wants sharp land to be truly sharp, so that zoomed in to the max it does not look like "we ran out of pixels on your image, so here's an upsampled blurry mess".

After 71d98a6 (played):
- "The sharp looks really nice." It feels a bit slower than before, and the sharpest view sometimes takes a while to appear: "feels like google maps on a mediocre connection".
- Asked to tackle the blur next. Tried: roughly known land drawn plain and crisp (simpler outlines, flat color, broad hill shapes) instead of blurred.

After 49fcabf (played), stepping back:
- "We have a pretty nice world": could still be tweaked, but good enough for further experiments.
- Asked whether there is a game loop yet. Assessment given: a working cycle (build, fly, search, recover, read) but no loop, since a flight produces nothing you need, nothing pushes back, and nothing escalates. Candidates offered: reach (higher flights, harder recovery, infrastructure), jobs, diagnosis. The lead has not chosen.
- The lead's goal stays: the player is finding ways to go to space. The ground is mainly there to ground the experience in a place the player knows and to start somewhere familiar, and possibly so that once they reach other places in space they know what to do on their surfaces.

After c77d540, design discussion:
- Scale is a worry: "we have a cool world at walkable scale", and large rockets will soon stop being walkably recoverable. Looked at how real teams handle it (limit drift, track, drive, stop recovering and receive data instead, guided return); "it doesn't seem as hopeless as one would think".
- Chose to try the reach loop: altitude marks proven by a recovered altimeter, each earning the next motor size. First step built: marks at 100 m, 300 m, 1 km and 3 km, an extra-large motor, a two-stage parachute, heavier nose weight.

After a955678 (played about 30 minutes):
- The goal was a real motivator: "very simple (min altitude, altimetry only) and i just had to figure out the rest". Each target motivated different designs and more learning about stability. After the marks ran out at 3 km, set own goals (what the camera sees from the big rocket, an altitude record), hoping "to be surprised by a result i couldn't exactly predict yet"; after doing that once or twice, felt done.
- Every mark was overshot by far (100 m to 250 m, 300 m to 961 m); expected them to be harder. Switching to small fins to save money and getting 1.1 km felt great ("my evil plan to minimize cost worked out").
- Stability was interesting to learn from flights and the string test. One crash stayed unexplained; may have skimmed a warning.
- Recovery never felt harder as rockets went higher, partly from launching only in light wind (prior knowledge), partly because the red dashed line is very reliable. Never lost a rocket, even without a beacon. Suggests winds aloft could differ from the surface.
- A cracked body "hurt me personally, like seeing your creation in pieces"; often left cracked rockets on the shelf instead of refitting. Wanted to move the altimeter from a cracked rocket into a new one and keep the cracked one.
- Money is sleep: matters only as friction (taking rockets off the pad, walking to the shed to sleep).
- Waiting out the wind until evening, calling it off, launching at 8 the next morning, hiking across the river valley and finding the rocket intact: "elation". The film revealing new land is "awesome", but can't zoom out far enough to see it.
- Too many options on the very first rocket (two-stage, camera, beacon, nose weight that doubles the mass). Odd to build a rocket at the workshop but add the motor at the pad. Motors only have names, which forces trial and error; wants "some number" to extrapolate from.
- Sky view at launch is confusing: is it looking up, which way is the head turned, shouldn't one axis be flipped? Asked what other launch views could make sense.
- Stopping when something is spotted is confusing. Refit then "Build it" flow is confusing. Walking through forest and uphill should take some effort.
- Correction on the sky view: it showed north up and east right, like the map, which is not what you see lying on your back with your head to the north (west would be on your right). Agreed to try a side view toward the rocket during flight, with the map for searching.
- The money point is not "attachment beats money" but that attachment to rockets is stronger than the current money, which is not really scarce.
- Wants the loop to aim at space, not 3 km: "we want to go to space today (ok not literally today; and maybe not to orbit yet)", because it will break or add to a big part of the experience and raise many new design questions. Water should slow walking too.
- The UI gives off "text adventure vibes" with growing lists of text (shelf, lately, flights, logbook); feels like a different genre than intended, though hard to describe what is wanted. Not to change yet.

Side chat on the launch view, after 8da337f (played):
- The panorama launch view is "cool". Wanted the direction it faces shown on the map too, rather than reading "SW" and "SE"; it lagged behind the rocket and showed an arrow with a slow pan. With faster turning, looking up at high rockets and a wedge on the map: "came out much better than i'd imagine. like i'm really looking at it in 3d (combined with the map wedge)".
- The rocket used to appear halfway up the sky because you stood at the pad. A moment on the pad before ignition helps: "watching it ignite in the launch view is really nice". A long countdown and an automatic step back felt arbitrary; real launches use a wire, so you now walk the wire out past the motor's blast area and launch from there.
- The pad was "suspiciously close to our base infra", so it can be picked up and set down elsewhere.
- Idea, not built: allow launching from inside the blast area, with a chance of injury that costs money to treat, maybe death with large motors, for the feeling of an embodied presence.

Discussion on the climb to space (2026-12-09):
- An ever-expanding map is wanted eventually but not load-bearing for this prototype. Long walks to something you care about are good, and faster land travel fits the spirit ("finding ways to get to places"), but surface travel already exists in other games; the risky, unproven part is space, so prioritize that. The surface map keeps things interesting while the focus is moving around in 3D space.
- Attachment to rockets can stay with the small first rockets ("a cute little rocket"); losing big rockets in space is fine. Agreed to try the split: booster lost, payload recovered. Curious how the payload could still land somewhere recoverable.
- Progression: rungs toward space should each introduce a distinct new mechanic (heating, recovery, staging, planning tools, timing, new views such as telemetry or radar), list everything a space rocket needs and introduce them one by one, then set the altitudes around those.
- Money: maximum profit must not drive the loop, but money is still real: things cost money, jobs and contracts can pay alongside easy early income like club dues. Time pressure can come later (job dates, launch windows, missions depending on each other). Start innocent and chill; pressures are there all along and grow in importance. Unsure what "pressure" in a game loop really means or how build time would apply it; asked for other sources (Factorio enemies, RimWorld raids, story deadlines).
- Launch site: a space rocket cannot leave from a hilltop in a forest. Going to other places is interesting; or start in a desert by the sea with minimal terrain, water for splashdowns, nobody to hurt, room to expand the base ("a Boca Chica situation").
- Beyond walking range, would like to drive; beyond driving range, would like more say in where the rocket goes or lands, or stop finding it and focus on the next step, as will be the case once things stay in orbit.

The lead loved the middle way for the launch site: keep the current land, but put the plot on a
flat coastal strip with the sea on one side and the hills behind. They don't mind a rocket
sometimes coming down in the hills. They chose to try the coast and the weather balloon (the
first planning tool) together.

Feedback on the flow around a flight (2026-12-09): "in good shape" hid that a flown rocket needs
a refit, and the pad didn't say what was wrong. Buying the motor at the pad felt like a weird
concept. The ground tests felt like a button to remember and "reading a novel"; the lead
didn't read the results and saw no purpose in them. Walking to a fallen rocket and then
picking it up was two steps, and they sometimes forgot the second. The launch countdown was
easy to miss, and the launch view climbed in steps. Locked motors should stay hidden like
locked parts.

## Rocket field at 43d49f5, on the coast (2026-12-10)

- The sea was "incredibly frustrating": many rockets sank even after checking the ground wind
  and pointing the rod. No way to check winds aloft before the balloon. The balloon's path on
  the map was "really interesting" and gave a feeling for the space, but it was unclear how the
  character knows that track, and waiting for the balloon felt forced. Maybe move the sea a
  kilometer further out. Also: how does the game know a rocket sank beyond sight?
- Walking: wants to say "go here, then there" to avoid forest. Never found a use for antennas.
- The nagging thing: pleasant, but less "addicting" than the imaging game. Three suspects, in
  the lead's words. (1) The sidebar: constant reading and clicking, remembering a long sequence
  of similar-looking buttons; rebuilding a lost rocket click by click is tedium. Fun parts:
  watching the launch with trepidation, looking for the rocket, anticipating and reading the
  report. Not fun: waiting under the parachute, everything before launch. (2) Presentation: 2D
  views feel cheap; the map's semantics are at their limit (heights of things, far places).
  (3) The loop itself: build choices are guesses from a sparse mental model, nothing tells you
  until you fly, and once flown the flight is "spoiled"; only the next mark matters, and when
  marks ran out it felt done. The imaging game always had something happening to watch
  (predictable ground tracks, unpredictable requests, earlier choices playing out). Here
  nothing happens unless you act, and each response plays out at once.
- Telemetry from this playthrough: 15 flights, 5 lost at sea. 309 of 591 button presses were
  "Sleep until morning": money ran out by day 3, and each later rocket was paid for by
  sleeping 40 to 60 days for club dues (the game ended on day 298).
- Follow-up: the lead sees an instinct in these sessions to turn the game into a text game
  ("need more information? let me add another line in the sidebar"). The most interesting parts
  are visual: the small launch view, and hiking the map while it is mostly unseen. The most
  tedious are reading text and buttons and making choices, "almost like a conversation with an
  AI". "I'm a character in a world, not a character in a novel." Didn't know they had a
  handheld receiver; thought they were hearing the beacon. Agrees more with treating small
  rockets as a short prologue and getting to things that stay up.

## Rocket field at 7fc0880, the in-world rework (2026-12-10)

- "Oh that looks quite good!" Likes the sun for the time of day and the wind streaks (read as
  rain). The string-swing picture is interesting, "a pic is really worth a lot of words", but
  distracting when it never stops. Seeing the balance instead of reading it worked.
- Buttons on the map get in the way of clicking to walk, and take a lot of room; "Walk out
  with the wire" was unnecessary since walking is already a click. Wants a small panel for what
  is carried, with its actions. Fast dark cloud shadows were very distracting.
- The height ladder was not understood: why those heights, and why parts sit next to it.
- Wants to see when a mark was just reached and which buttons are new unlocks.
- Follow-up at 6facfe4: the flight report had become too spartan for someone who doesn't know
  what to expect there: "I'm not completely anti-text!" On-map information that is not an
  action should not look like a button. Things in the same color read as related (the lean
  rings and the blast area were not). The path in the launch view is expected to be "in the
  world", not tied to where the viewer walked.

### 0bff27d, the same loop seen in the world (2026-12-10)

- "This game is much more pleasant to play when I can see all these things." The same loop
  (hit marks, get unlocks, build bigger rockets) with the visual upgrade: "I am loving it and
  would likely play it until I get all the marks", which happens pretty quickly.
- Suspects it will get old quickly after that: "definitely not as replayable as the imaging
  business yet". Time to throw around ideas for the loop again.
- On the fantasy: "we're letting the player build a space enterprise." The student rocketry
  team is a good start, but the lead is no longer sure it can sustain all the way to space.
  Look to real small space companies and fledgling national agencies for inspiration instead.
- The coastal range (early Rocket Lab, Thumba, Esrange) is compelling. National agencies feel
  overdone in rocket games. A satellite-first company is intriguing, but it assumes players
  know what an orbit is and why it is useful. Filling that gap is why the lead keeps thinking
  about rockets: not to retrace NASA or the Soviet program, but to introduce the concepts one
  at a time inside a fantasy with a vision to build toward.
- No sunk costs: find the game loop first, for its own sake. Controls and what the player sees
  fall out of it, and only then decide whether to build on Rocket field or start again.

### 060fc7c, the range: up and back (2026-12-11)

- The running clock is at odds with the game. Reading a job and choosing a day takes time, and
  the first job expired while the lead was still reading. After that, pausing before every
  decision and pressing run after it became "a mandatory part of the thing, and also something
  that I don't actually really want to think about". Waiting for the launch day with nothing
  to do is fine once and slowly gets annoying.
- Liked: watching the launch on the map with the height scale on the right; the preview of
  where it would land on different days ("I really like that"); seeing things run and the
  truck go off to fetch it (the truck read as a small American flag, moving very fast).
- The best moment: a job due Sunday when every day had some chance of the sea, "an interesting
  choice where I had to think about how much chance I felt like I wanted to take".
- The motor is a rubber stamp: the height picks it for you. No engineering yet; fine for a
  first iteration.
- Wants to keep going with the next part on this basis.
- Replaying while one iteration is tweaked gives the lead the curse of knowledge: they can no
  longer think like a new player.

### 3f26f81, the range: high flights, dish and boat (2026-12-11)

- "No rocket in the shed" did not stop the game: notices rolled up one after another and the
  lead could do nothing until they found the right button. Ordering a rocket took an unknown
  time.
- Confused about how many rockets there are and what a loss costs. The model did not hold
  together: "how am I fitting different engines into the same rocket, like the $60 engine and
  the $600 one?"
- Standing request for fixes: do not patch the thing brought up as a surface. Find the
  fundamental reason it happened and fix that.

### 5286ddc, the range: rockets as things you own (2026-12-11)

- "That's nice." Waiting for time to go by is still a bit of a chore, during a launch or
  between jobs: "I can't skip it and there is nothing I can do."
- Wants to keep going with the next part.
- With one large rocket flying today and a new job needing it a few days later, the game
  insisted on a decision for the new job and then said no rocket was available. The lead
  wanted to launch first and plan the other flight afterwards.

### e75d5c8, the range: the space project (2026-12-11)

- "The UI is all full of text again. That is a lot of work to read and parse for a player, for
  what are relatively simple content." So much text "feels like scar tissue from corrections
  I've asked for in this chat". Think about the player's point of view: "this is a video game,
  not a textbook."
- Pictures and icons are not the fix. "The text itself needs to match a new player's context
  better." Example of the principle: "Click the map to hurry things along" becomes a mouse
  icon with "fast-forward time".

### 537231c, the range: text for a first-time player (2026-12-11)

- "Okay, nice."
- Misses the physics. It feels like "some kind of text adventure game with a few choices
  inside, and an animation that plays to illustrate the text". The wind and the launch
  predictions make it a bit more than that, but "a rocket launch can get more physical than
  that. Not necessarily in the animation, but even in the path that it takes." It feels like
  "watching some sort of animation tweening".
- On the loop, as a feel to aim for rather than a request: the games named earlier always
  have things happening outside the player, doing their own things, that the player cares
  about. RimWorld has pawns satisfying their needs. Simutrans has vehicles carrying goods and
  passengers. KSP has less of that, but physics is always happening to the vehicle and there
  is always a choice of how to control it. Mars Horizon has many things moving forward at
  once (construction, research, missions, payloads and vehicles being built), in steps to the
  next thing that needs a choice.

### 61a1a36, the range: simulated flights and a leaned launcher (2026-12-11)

- "The physics and the flight preview really add to the physicality of the world."
- The lean is fine. Some days still do not work, because a job's height limits how far the
  launcher can lean.
- Wants to change both the lean and the day and look at the preview before committing to
  either (from a side chat, as relayed).
- A rocket drawn going straight up while drifting sideways was "pretty confusing"; drawn
  leaning along its path it was "beautiful work". A sudden speed-up after the highest point
  and a "dog leg" in the fall were confusing too (the dog leg is the main parachute opening).
- "Let's keep going with the things happening on their own!"

### efffda2, the range: standing orders, balloon, moving crew (2026-12-12)

- What happens on its own is not clear from the player's point of view. "Stuff is happening
  yes, but why it happens and what for is confusing. Why did that rocket just launch? What is
  going on with that red balloon?"
- "This feels less like I asked for stuff to be done and more like 'I'm doing things and
  they're doing things' (even if those things were supposed to be for me)."
- Ground facilities unlock late and "feel more like part of a scripted sequence than an 'I can
  build stuff on my base' feel". Wonders whether the radar and the boat should unlock sooner.

### 9a20ba0, the range: round Earth, three-stage rocket, orbit prize (2026-12-12)

- "Something doesn't feel right. I still don't feel this is the right loop." Some part of it
  "feels very formulaic and I'm mostly just following a script, even if it's one that I can't
  predict."
- "I don't feel like I'm working towards something except 'the end of the sequence'."
- "The only part that seemed somewhat satisfying is the part where I could choose days and aim
  the launches and see how the outcome changes."
- Asked the agent to step back, look over what has been asked for and built, and say what it
  sees.
- On why it feels like a script: "the structure of the requests is key". Each request asks for
  one thing, the UI shows a clear way to do it ("click this, then choose that"), and then you
  do it. The rockets were already there, and if not you just order them: "there was never
  really a reason to order more than needed", only to not have fewer than needed. Much of it
  felt like "fake choices", or overly simple ones, "where I just needed to click at the right
  time (and it's obvious when that is)".
- Asked what they are forgetting now that felt important enough to steer toward the coast and
  small rockets and spend a whole set of iterations there.
- On the process: "it's really hard for me to articulate what I'm looking for, and the things
  I propose or say tend to include a mix of things I really care about and things I care less
  about." So the work is "taking a lot of shots at the problem", and the lead's reactions to
  those are what point toward where they really want to go.
- The lead's summary of where this points: "intricate physics + open ended requests (or demand
  generators) + continuous, multidimensional choices for me rather than this/this/or-that
  buttons", with "demand generators" not yet a clear concept.
- The city requests in the imaging game "seem more like a kind of stochastic latent demand
  than actual requests of the rocket range kind. Like passengers in Simutrans, which are
  unpredictable individually but have patterns in the aggregate, and don't require me to
  handle individually, as long as the network I've built can handle them, and they reward me
  when their need is fulfilled."
- Your own things' needs as a source of demand: "yes definitely", and it "derives from but
  multiplies" the demand generators from the world.
- The unknown as a source: "we haven't even explored this so much". The wind balloon was
  probably going that way, but it was not clear how it helped "find out" or how much better it
  made the forecasts. That ties into "how information and uncertainty are managed, visualized,
  and explained".
- On the two scales (one mission you sweat over, then traffic the network handles): "this is
  so true." Simutrans has a small version: the first train line between two cities comes with
  tension ("was this the right place? is anyone actually going to board? how many?"), and once
  that is past you scale easily (copy convoy, organize schedules) and have a part of the
  network to leave alone while you do something else or extend the line. "The first of
  something eventually repeatable always has a bit of that."
- KSP lacks this: single missions are as fun as the ship builder and flight sim (which are fun
  on their own), and comm networks, relays and mining only hint at network building. "I would
  definitely have played another 200h if both the game demanded more of me (beyond single
  missions or the tech tree's science demands, towards e.g. commercial services,
  manufacturing) and offered ways to scale up operations in ways that didn't require scaling
  up attention and effort."
- RimWorld does it well: internal needs (each pawn's body and mood) and external demands
  (raids that scale and so need defenses that scale; quests and events that either challenge
  what was built for internal needs, or offer special rewards for one-off effort made easier
  by what is already built). Its scaling is more depth than breadth, limited to one world tile
  with pressure to keep the base small, maybe because most needs can be met locally; the depth
  of content keeps it interesting.
- Factorio: everything is toward one external request that is not really a need, but the
  systems interlock so much that working out how to scale and balance each is the whole game.
  Internal needs come from that: "a thing duplicated a few times works, but as it continues
  scaling, other needs are generated."
- Factorio's world does push back: "have you met the biters and their cousins??"
- The unit that gets copied: "I really don't know", and suspects it is downstream of designing
  the external and internal needs the player is trying to fulfill.
- Not sure "scaling creates a new need" is the main point of the loop pictured. Scaling is one
  way to get qualitatively different needs, not the only one, and there are many kinds of
  scaling. KSP's is mass to orbit and delta-v: you cannot just add boosters or make the tank
  bigger, and the rocket equation forces staging, refueling, off-world propellant. The breadth
  of the world generates needs too: Simutrans has many goods, passengers, mail; speed bonuses
  can justify a whole new express line; and lines spread across limited land run into each
  other, which needs separation and traffic management, then tunnels and bridges. "It doesn't
  have to be that every single thing you make a first time needs to horizontally scale into
  many many things"; the world also has breadth, with other needs that need satisfying.
- On the imaging game being "solved": maybe it lacked breadth more than scale. Any game runs
  out of scale eventually (KSP: every body explored; Factorio: a tileable megabase). The
  imaging game had some of both (limited revisits, more satellites, stations limited, more
  stations; cameras and radars with different physics sharing stations), and it may just be
  that the point where we stopped happened to feel solved. "Anyway, I'm just theorycrafting."
- Suggested thinking about Tynan Sylvester's game design book and Jesse Schell's book of
  lenses.
- Agreed to a proper pass on both books, and wants outside voices from the industry brought
  in alongside the back-and-forth between lead and agent, which "made decent progress".
- What the lead is converging toward: "what is the game loop that is aligned with my vision
  and will be really fun in the way I'm looking for?" Hard because a fun loop has many
  elements that are tricky to discover or describe, and the vision and what the lead is
  looking for have been hard to verbalize "except as reactions to things or playtests".
- On how precise a prototype's question must be: offered an imaging version only as an
  example. The question the lead is personally interested in exploring, in their words:
  "People want to go to all kinds of space for all kinds of reasons. 'To space', yes, but also
  'to prospect the lunar south pole', 'to settle in Mariner Valley', 'to work on Ceres', 'on
  roadtrips around the asteroid belt', 'to see the rings of Saturn', 'to get up close to the
  heart on Pluto'. Some care how long they spend on the 'road'; others are taking a once in a
  lifetime trip and don't mind the wait. A few are bringing their lives' possessions to a new
  home. Some care more about comfort, or an experience befitting the price they are paying;
  most are on a budget. Ultimately, different people want to get from A to B for different
  purposes, with different needs along different axes, but most importantly, they want to
  stay alive and well throughout the trip. Does this produce interesting choices to a player?"
- On "one ship suits everyone": it depends on the problem the player is asked to solve.
  Whenever it becomes a risk, ask: "imagine I'm one of these potential passengers. What would
  make me dissatisfied with this ship?"
- On people turning out to be freight: "that is a worry". The idea is "people are not
  expendable, unlike freight", but "that distinction needs to be felt somewhere".
- On taking every traveler: ask "as a potential passenger in this universe, what would I not
  be able to do under the player's current system? Be open to being unreasonable, e.g. 'I want
  to be at Shackleton base tomorrow.'"
- Scope for a start: Earth and Moon, with various moonside destinations, lunar orbit trips,
  Earth orbital stations, "perhaps even Earth-to-Earth". Doubts people would service
  satellites through the network; they would go up in their own specialized ship.
- The lead's "yes": "you keep finding reasons to rerun the game / keep playing to try out
  different ways to organize your network to see how they would work out through the stats
  about your operation (travelers transported, souls lost, etc.), and in the process learn
  more about / get a better mental model of the game's world, and thus real world physics and
  engineering constraints."
- Travel time: within Earth and Moon it is fine (days). Wants near-future engine technology,
  and eventually maybe efficient constant-acceleration, minimal-time trips.
- "In my brain there is a lot of fighting between 'what is a small prototype that answers the
  question' and 'the reason this prototype didn't work out is because we haven't added enough
  depth / mechanics'."
- Corrections to the agent. Demand comes from passengers wanting to go places; a passenger who
  can always be more demanding "can be the engine that drives future unserved demand", which
  is not the same as being the demand generator.
- A path that falls back to Earth if the engine fails is "something I would like players to
  do", but "by default I'm not sure players would happen to choose something like this". How
  to make it the case is open.
- "I don't think 'serving one passenger is fun' implies 'designing a network that serves
  passengers is fun'", nor the reverse. Handling single imaging requests by hand was not fun,
  and was not the same kind of fun as designing a fleet that satisfies requests globally.
  Working out one passenger's trip is not a bad idea (a network probably starts that way), but
  conclusions drawn from it are less definite than the agent put it.

2026-12-13, reactions to the agent's proposed first question (a service between a few places,
watching who boards):

- Yes: a few places around Earth and Moon; travelers who differ ("different 'market
  segments'?").
- No: the focus on watching who boards, who is left behind, who is unhappy.
- Missing: something that generalizes from "does serving a few orbital tourists (large budget,
  Earth surface to LEO) make you want to serve more of them regularly" or "make you want to
  serve the next market segment".
- That is "only the outermost loop". The day to day pictured is "on the level of designing
  individual ship (types) and planning their production, launch, and orbital operations and
  then eventually beginning to automate parts of that, rather than clicking 'create a line
  from Earth surface to LEO'".
- This depth is why the lead is "genuinely not sure where the prototype's questions need to
  be, on what level, at what granularity, even why we make a prototype".
- "I don't know if my reactions and vibes will result in something coherent, so I think it'll
  be good to discover that as well."
- Earlier the same discussion: not used to asking questions in the concrete form the agent
  proposed; it "sounds like the new question is focusing on a lot of things I wasn't really
  focusing on".
- On the imaging game's launch panel: the failure "was not the design screen itself"; the
  pressures guiding the choices on it were too simplistic. There was no tradeoff between
  specs, the price was low against a satellite's lifetime revenue, and price was the only
  factor to care about.
- On scope: wonders if there are ways that do not blow it up. "Each layer doesn't need 20+
  parts, the concepts need to be there." Designing parts of systems is where AI agents excel;
  the scope question is how the whole system gets tested, or having AI design test harnesses.
- "Being in a place": leans toward "it may come back" if a prototype needs it, not as
  something to start with, "even if I really liked the idea".
- Agrees the first shot should be at the ship-design level.
- On who proposes designs: unsure whether to let the agent propose whole designs (the ship
  proposal is "very nice" and "I would play a prototype made out of this") or to spend more of
  their own effort proposing upfront and have the agent react. Three worries. (1) Their own
  proposals may be inconsistent or bias things, especially since the agent tends "to overindex
  on specific things I say, quoting them in and out of context throughout a long session, and
  bending certain things out of shape to fit them". (2) The agent's proposals have "a certain
  'flavor'" and move the lead away from their idea slowly enough that they notice only later
  and have to step back and reset once the gap is large. (3) As a novice designer they cannot
  evaluate a proposal upfront, except by a feeling of "hmm not exactly this but I can't put a
  finger on exactly what, I'm not sure this would be fun".
