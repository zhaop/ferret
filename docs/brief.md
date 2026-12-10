# Ferret design brief

This brief records the vision and the ideas discussed before development started. The lead
steers the game by playing it; treat everything below as a starting point, not a specification.
Ideas marked as candidates were brainstormed and have not been tried.

The lead's direction has moved on since this was written, starting with "After the weekend"
(2026-12-07) in [playtest-notes.md](playtest-notes.md), which also led to Rocket field.

## The fantasy

You run a small space startup. You plan and operate space missions that bring in revenue, so
you can expand what your company is able to do and explore further.

The tone is about exploring and expanding possibilities and capabilities. Money matters, but
maximizing profit is not the point.

## What the player does

Operations are the main activity. Operating includes everything needed to get a spacecraft
working and keep it working:

1. Design a spacecraft.
2. Produce it.
3. Launch it.
4. Monitor and operate it, and respond when something goes wrong, for example suspending
   service or changing pointing to reduce drag during a solar storm.

The player starts by designing and launching one spacecraft at a time, with easy access to all
their other spacecraft at any time. Constellations come later.

Trajectory design is abstract: "launch from site X to orbit Y at time T", or "target orbit with
these parameters". The game computes the consequences the player cares about, such as "beyond
the lift capability of this launch vehicle", "needs x kg of propellant out of y kg", and Δv and
mass figures.

## Systems the vision includes

- **Money.** Everything you make costs money: payloads, launch vehicles, launches, ground and
  space infrastructure. You earn money from contracts and services.
- **Revenue.** Early on, the player earns mostly from one-off contracts. Providing services
  needs more game knowledge and capital, and brings recurring revenue. There is always some way
  to make money, though some ways are harder to reach than others.
- **Customers.** Organizations pay for Earth imaging, weather, TV and telecommunications,
  communications for other spacecraft, compute, and transport of their own payloads or people
  to places in space.
- **Knowing where things are.** You only know where a spacecraft is if something sees it: your
  radar, someone else's radar you pay for, or the spacecraft itself talking to your ground
  station.
- **Links.** Communication needs a transmitter, a receiver and line of sight. Contact brings
  telemetry, data (which brings revenue) and control.
- **Orbits.** Different orbits produce different ground tracks. The player chooses orbit
  properties and pointing priorities.
- **Power.** Instruments and links need power. Earth's shadow cuts solar power, batteries bridge
  the gap, and batteries add mass.
- **Mass.** Instruments have mass and power needs that set a lower bound on the spacecraft's
  design. Some contracts may want a particular instrument in a particular place. Mass decides
  which launch vehicles can be used.
- **Δv.** The rocket equation applies. Δv requirements are modeled between orbits, and between
  launch sites and orbits.
- **Humans.** Undecided. Crew could be valuable, heavy payloads that need life support and a way
  home, and could do repair and assembly work that robots can't.

## Design ideas

### Orbits are an economic choice

- Altitude trades resolution and link strength against coverage, drag decay and launch cost.
- Inclination trades which customers you fly over against what your launch site's latitude
  gives you for free.
- Sun-synchronous orbits give constant local lighting, which imaging customers value.
- Eclipse fraction sizes the battery, which adds mass, which picks the launcher.
- Ground station locations decide when you can deliver the data you collected.

Compared with existing games: KSP's career mode mostly uses money as friction, and Mars Horizon
reduces trajectories to minigames. Ferret is about the decisions where the orbit itself is the
economic choice. It sits partly in management-sim territory, but operations are a large part of
play.

### Simple physics that still has consequences

No n-body simulation. Prefer closed-form expressions for things that change over time, or
whatever simple model produces the gameplay effect. The player should get a plausible
environment in which to make interesting decisions. Two-body orbits with J2 precession, a simple
Earth shadow and rough drag decay cover most Earth-orbit services.

### Services and markets (candidate)

- Each market is a service type in a region, with demand as a rate (image area per month over
  farmland, TV channels over a country) and quality dimensions (resolution, revisit time, data
  latency, coverage gaps).
- Customers subscribe with service levels. Revenue continues while you meet the service level.
  Outages lose customers, which ties operations to revenue.
- Competition lowers prices over time, but volume grows much more. You earn more in total with
  thinner margins, which pushes toward scale and infrastructure. Make this feel like growth, not
  decline:
  - Lower prices open new customer segments, so the player's own cost reductions unlock markets.
  - The player's costs can fall faster than prices.
  - Competitors arrive as events the player can react to.
  - New capabilities earn a first-mover premium, so crowded markets become a reason to go further.

### Infrastructure without a single right answer

The player has many choices about infrastructure. Each one makes some services easier than
others without locking the player into one path, and the advantage may be temporary. Candidates:

- Ground stations, whose locations set downlink windows.
- GEO slots, which are scarce and tied to a location.
- Launch sites, whose latitude makes some inclinations cheap.
- Production lines, where repeating a design lowers unit cost.
- Relays, links between satellites, servicing and refueling, spare satellites.

### Time

Real time with pause and warp, as in RimWorld. Warp ranges are wide: launches take minutes and
facility construction takes months. "Warp to the next event" and a visible queue of upcoming
events may be needed.

### Progression (candidates)

- Reach: new orbit types and destinations, each opening markets and needing new capabilities.
- Flight heritage: components that have flown become cheaper and more reliable.
- Infrastructure: ground stations, factories, launch access.
- Reputation: larger customers.
- Team capacity: how many designs and operations can run in parallel.

### What people and organizations want from space

Mission and service types grouped by the systems they exercise. A new type is most valuable
when it brings a new group or a new combination.

| Group | Examples | Systems exercised |
|---|---|---|
| Deliver | Launch a customer's payload, rideshare, move a payload to its final orbit, lunar delivery | Mass, Δv, launch |
| Observe | Optical, radar, thermal and hyperspectral imaging; weather; emissions; ship and aircraft tracking; radio signal location | Instrument, orbit, ground track, downlink |
| Connect | TV, broadband, maritime and in-flight service, IoT, navigation and timing, relay for other spacecraft | Coverage, links, capacity |
| Rendezvous | Inspection, refueling, life extension, debris removal | Phasing, propellant, proximity operations |
| Return | Reentry capsules, in-space manufacturing, sample return | Reentry, recovery |
| Host | Renting room on your spacecraft, in-orbit compute | Your fleet as a platform |
| Track | Tracking objects in orbit | Instruments pointed at space |
| Demonstrate | Technology demonstrations, university missions, a country's first satellite | Flight heritage, risk |
| Crew | Tourism, astronaut missions, station crew, repair and assembly | Life support, safety, abort, return |

## Risks to watch while playing

- Systems that exist but are not fun yet; breadth without a fun core.
- Low decision density: long warps with nothing to decide.
- Repetition: the twentieth contract plays like the first. Solved problems should become
  automatable, so attention moves up a level.
- Micromanagement once there are many spacecraft.
- Alert fatigue: events without a real choice.
- Snowballing in either direction: one launch failure bankrupts the company, or steady revenue
  removes all tension.
- One design or orbit that suits everything.
- No visible next goal.
- Failures the player can't explain. Every "no" needs a visible reason.
- Play that drifts into spreadsheets instead of the map.
- The designer enjoys their own game. Get other people to play it and watch where they stall.

## The starting jam

Development starts with a jam: about two days of focused sessions to get a complete, playable
game up and running.

- **Success:** the lead can see how the vision plays out and imagine how it could be built into
  the full version, or can see which parts would not work and why.
- **Failure:** no complete game, however ugly and minimal, that someone else could try.

A complete minimal game has a start, a way to earn money, a way to lose, a goal to reach, and
enough on-screen guidance that someone can play it without the lead explaining.

## What the prototype has taught so far

Written on 2026-12-06, after two days of play. The details are in
[playtest-notes.md](playtest-notes.md).

### What the game turned into

- The prototype is a management sim in the vein of Simutrans, not an operations game. The lead
  kept asking for per-item decisions to be automated (pointing, burns, even accepting
  contracts) and kept the decisions that are made once and lived with. Those all happen at
  launch.
- The lead's own statement of the core idea is "space is challenging, building infra makes it
  easier", more than "the orbit is the economic choice".
- The fantasy is a vertically integrated space company, meaning "seeing my own pieces work
  together": a standing system of ground and space infrastructure that runs by itself, as in
  RimWorld or Factorio, onto which new kinds of request land.
- The unfamiliar geometry of orbits should get easier as the player learns. The lasting
  difficulty should be that the system could always work better with a better understanding of
  the physics.

### How it should grow: design through the back door

Each real-world constraint is added together with the design choice that answers it, so
spacecraft design (and later launchers) arrives as a consequence of problems the player can see
on the map, never as a design screen for its own sake.

- Daylight means cameras cannot image the night side. Radar can, which makes a second kind of
  satellite.
- Radar needs a lot of power and can image for only part of each orbit. That brings in solar
  panels, batteries and Earth's shadow, and gives the dawn-dusk orbit a purpose.
- Panels, batteries and telescopes add mass, and mass sets the launch cost. That brings in
  launchers.
- Limited ground station capacity brings in downlink speed, storage and relays.
- Long satellite lifetimes bring in propellant, shifting a satellite along its orbit, running
  costs and deorbiting early.

A constraint with no tool that answers it is a tax on the player. Daylight is in that state
until a sensor that works at night exists.

### Guards

- **Right answers.** It is fine for "where does a camera go?" to have an answer the player
  learns. The game is in trouble if "what do I build next?" has one. The next purchase should
  depend on what the player already owns: a good slot fills up, demand differs by place and
  urgency, and money forces an order. Watch for one fleet recipe that wins every game.
- **Overload.** Everything is coupled to everything, and that can become more work to track
  than to think about.
  - Show what is holding each satellite back (light, power, storage, contact), not its internals.
  - Give one headline prediction, with the arithmetic on hover.
  - Design a class of satellite once and launch copies.
  - Always offer a standard design that works.
  - Add one dial per subsystem, one at a time, and remove any dial that never changes a decision.
- **One game.** Earlier layers must stay in play when later ones arrive. If the imaging network
  could be deleted and a later mission would play the same apart from the bank balance, it has
  become two games sharing a wallet. Anomalies such as solar storms are a way to send the
  player back to infrastructure that has been running for a while, and a reason to automate it.

### The long ladder

This is the lead's map of where the game could go, not the scope of this prototype.

Requests ask for things, and the player builds systems that fulfil them, each rung adding one
thing the player does not yet know how to do:

1. Images of Earth (built).
2. Transport of cargo to someone else's station, which introduces maneuvering and rendezvous.
3. Images of the Moon, which introduces the transfer and a way to show it.
4. Transport of people, which is cargo with higher stakes: reliability, abort and return.

Imaging, and perhaps communications, stay as the base layer that brings in revenue and provides
the infrastructure later rungs lean on. Something belongs in the base layer if a later mission
would use it.

For this prototype, the imaging business plus one more rung of requests is enough to test
whether the central moment works: a running business, and the first request that needs something
the player cannot do yet.

## Open questions

- Competition with named rivals, or a single-player economy with abstract market pressure?
- What do humans do in space in this game?
- What role do docking and other physical interactions between spacecraft play, beyond
  communication?
