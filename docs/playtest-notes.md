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
