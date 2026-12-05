# Playtest notes

A running record of the lead's impressions from playing each build. The lead is the only human
playtester so far. Agents append the lead's reactions here as they come in, newest at the
bottom, quoting the lead where possible and keeping the agent's own interpretation out or
clearly marked.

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

- No impressions yet.
