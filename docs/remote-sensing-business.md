# The Earth imaging business, for Ferret's demand design

Written 2026-12-06 from web searches, to help decide what "demand" in the game should be.
Figures marked (secondary) come from trade press or analyst sites rather than the company or
agency itself. Sources are at the end.

The question this note serves: which kinds of demand force a different company to be built?
A kind of demand has no purpose in the game if removing it would not change the player's
strategy.

## 1. Four business models, and what each one makes scarce

| Model | Example | What the customer buys | What is scarce | What it forces |
|---|---|---|---|---|
| Tasked sharp imaging | Maxar (now Vantor), Airbus | A fresh look at one place, by the square kilometer, with priority tiers | The look at the right moment | A few large, agile satellites; revisit; priority rules |
| Daily monitoring | Planet's Doves | A subscription to an area, imaged every day | Data volume to the ground | Many cheap satellites in one plane; many stations; automation |
| Radar | ICEYE, Capella, Umbra | A look regardless of night and cloud; flood maps within hours | Power, so imaging time per orbit | Short imaging bursts; a choice between sharp and wide |
| Access to capacity | Maxar's Direct Access, ICEYE's sovereign fleets | A guaranteed share of the satellites over the customer's region, or whole satellites | The satellite's time over one region | Long contracts; the customer's own ground station |

### Tasked sharp imaging

- A customer orders a new collection of an area and pays per square kilometer. Published list
  prices show the shape: about $25 to $30 per km2 at the sharpest tier, with new tasking
  costing more than an image already in the archive, minimum orders of 25 to 100 km2, and
  surcharges for priority. One comparison: 100 km2 at 30 cm costs $2,900, the same area at
  1 m costs $800 (secondary).
- An image already taken can be sold again at almost no cost. The archive is a second product.
- Sun-synchronous satellites only see a place from mid-morning to early afternoon. Maxar's six
  WorldView Legion satellites fly in mid-inclination orbits at about 450 km instead, to cover
  the populated mid-latitudes up to 15 times a day, from dawn to dusk.

### Daily monitoring

- Planet's design: 100 to 130 small satellites, evenly spaced in one sun-synchronous plane near
  500 km, each pointing straight down. The Earth turning underneath makes the plane a line
  scanner that images all land every day at 3 to 5 m. No tasking at all.
- The bottleneck is the downlink. Planet reported 1 TB per day in 2016, planned for 5 TB, and
  reported over 30 TB per day by 2022, through 16 or more stations.
- Hundreds of satellites were run by a team of about nine engineers. Routine operation is
  fully automated and people are alerted only to anomalies.
- "Tip and cue": the daily scan notices a change (the tip), and a sharp satellite is then
  tasked to look closer (the cue). Planet bought and built 50 cm tasking satellites to sell
  both halves.

### Radar

- Radar transmits its own signal, so it draws far more power than solar panels supply; small
  radar satellites run from batteries and image for a short time per orbit. I found the
  principle but no per-orbit figure for ICEYE or Capella.
- Sharp and wide are in conflict: spotlight mode gives a small sharp patch, scanning modes give
  a wide coarse strip.
- ICEYE's insurance product delivers flood extent and depth per building within hours of an
  event. Insurers subscribe; they do not order images.

### Access to capacity

- Maxar's Direct Access Program lets a government's own ground station task the satellite
  during an assigned window while it is over their region, and download directly. Two recent
  deals were reported at $35 million.
- ICEYE sells whole satellites and "sovereign" constellations to governments. Seven European
  governments have bought them; Germany's program was reported at 1.7 billion euros
  (secondary).

## 2. How the business changed, and why

- **Governments are the anchor customer.** In 2022 the US reconnaissance office awarded
  ten-year imagery contracts to Maxar (up to $3.24 billion), BlackSky (up to $1.02 billion)
  and Planet. Planet's revenue for the year to January 2026 was $307.7 million, reported as
  59% defense and intelligence, 23% civil government, 18% commercial (the split is secondary).
  Defense grew over 50% in the year; commercial shrank, with agriculture named as the weak
  spot.
- **The commercial market stayed smaller than forecast.** Analysts describe more imaging
  capacity than paying customers, and free government imagery (Sentinel-2) as "good enough"
  for many farm uses. Several sources call this the "if you build it, they will come" mistake
  (secondary).
- **From images to answers.** Because few customers can use raw images, companies moved to
  subscriptions and to finished products: a flood map, a count of ships, an alert.
- **Processing moved on board.** A sensor generation produces about 100 times more raw data
  than the last, and downlinks do not keep up. ESA's PhiSat-1 discarded cloudy images in orbit
  and saved about 30% of its downlink. Planet's newest satellites carry a graphics processor
  and have run object detection in orbit, aiming to send the answer instead of the picture.

## 3. Clouds

- About two thirds of the Earth's surface is under cloud at any moment.
- Operators promise a limit, typically 10 to 15% cloud in a delivered image. A cloudy attempt
  is simply taken again, so a longer tasking window means a better chance of success.
- Planning uses climate (where it is usually clear in this season) for the long term and
  weather forecasts for the next passes.
- Cloud is the main reason revisit matters for cameras, and the main commercial reason for
  radar.

## 4. What this suggests for Ferret

### Each kind of demand should make a different thing scarce

- Tasked looks (today's requests and events) make the moment scarce. This is the game we have.
- Area subscriptions make volume scarce. Nothing in the game does this yet, which is why
  stations sit idle and why storage, relays and on-board processing would have no purpose.
- City contracts make nothing scarce. They are tasked looks on a schedule.

### Sharpness is a requirement, not a multiplier

Real customers need a resolution and pay nothing extra for more: 3 m is enough for fields, 30
to 50 cm is needed for vehicles. In the game sharper always pays more, so everything sinks to
350 km. With a requirement per customer, a monitoring satellite wants to fly high and wide, and
a tasking satellite low and sharp.

### The pressure points, sized for this prototype

| Idea | What it needs | Smallest useful version |
|---|---|---|
| Area subscriptions | Coverage tracking, data volume, some automation | A region pays per day in proportion to the share of it imaged that day at the required sharpness. A handful of wide-swath satellites, not hundreds. |
| Tip and cue | Area subscriptions first | An event only becomes a paid request once one of your own satellites has passed over it. |
| Clouds | Something to show and something to forecast | A cloudiness per region and season; a camera attempt fails with that chance and is retried on the next pass. No weather map. |
| Fleet automation | Already wanted | "Keep this plane evenly spaced" as one command. |
| On-board processing | Volume as a bottleneck first | A satellite option that cuts the data it has to send down. |
| Access contracts | A reason to give up capacity | A government rents a satellite's time over its region for a steady fee. |

## Sources

- Planet results and revenue mix: [Planet FY26 press release](https://s29.q4cdn.com/903184914/files/doc_news/2026/Mar/19/PL-Press-Release-FY26-and-Q4-Earnings.pdf),
  [SatNews on Planet](https://satnews.com/2026/03/22/planet-labs-the-satellite-stock-that-keeps-shooting-to-the-moon/),
  [Payload on softening commercial revenue](https://payloadspace.com/planet-labs-commercial-revenue-is-softening/)
- Planet's constellation, downlink and operations: [eoPortal on Planet](https://www.eoportal.org/satellite-missions/planet),
  [Via Satellite, 5 TB per day](https://www.satellitetoday.com/technology/2016/08/12/planet-preps-ground-network-handle-5-terabytes-data-per-day/),
  [APNIC blog on Planet's network](https://blog.apnic.net/2022/07/27/behind-the-network-that-images-the-whole-world-every-day),
  [Planet operations lessons (NASA-hosted)](https://www.nasa.gov/sites/default/files/atoms/files/how_to_effectively_operate_100s_of_satellites_-_lessons_learned_from_planet_mission_operations.pdf),
  [Autobot paper, IAC 2019](https://iafastro.directory/iac/archive/browse/IAC-19/B6/2/53671/)
- Tip and cue: [Planet on tip and cue](https://www.planet.com/pulse/new-space-opportunities-supplying-the-future-of-tip-and-cue-strategies/),
  [arXiv 2512.09670](https://arxiv.org/abs/2512.09670v1)
- WorldView Legion: [eoPortal](https://www.eoportal.org/satellite-missions/worldview-legion),
  [Payload on dawn-to-dusk collection](https://payloadspace.com/maxars-newest-spacecraft-work-dawn-til-dusk/)
- Government contracts: [CNBC on the 2022 awards](https://www.cnbc.com/2022/05/25/nro-announces-satellite-imagery-contracts-to-maxar-planet-blacksky.html),
  [NRO press release](https://www.nro.gov/Portals/65/documents/news/press/2022/press_release_05-22.pdf)
- Direct access: [Maxar Direct Access Program](https://maxar.com/products/direct-access-program),
  [Maxar Asia-Pacific contracts](https://maxar.com/press-releases/maxar-awarded-35m-in-new-tasking-contracts-by-two-government-customers-in-asia-pacific-region)
- ICEYE: [ICEYE](https://iceye.com/), [Sacra on ICEYE](https://sacra.com/c/iceye/),
  [Reinsurance News](https://www.reinsurancene.ws/iceye-targets-global-expansion-as-latest-funding-round-surpasses-e1bn/)
- Radar trade-offs: [DLR trade study](https://elib.dlr.de/103158/1/finalPaper_EUSAR_Trades_Younis_1570232956.pdf),
  [Taijing-4(03) paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC11511368/)
- Pricing: [SkyWatch data pricing](https://skywatch.com/data), [Landinfo price guide](https://landinfo.com/satellite-imagery-pricing/),
  [Geoawesome pricing guide](https://geoawesome.com/demystifying-satellite-data-pricing-a-comprehensive-guide/),
  [UP42 minimum charges](https://docs.up42.com/data/tasking-min-charges)
- Clouds: [JPL paper on dynamic tasking](https://ai.jpl.nasa.gov/public/documents/papers/kacker-iwpss-2025.pdf),
  [SkyWatch tasking tips](https://intercom.help/skywatch-ab92e82e1a0a/en/articles/9151491-tasking-tips),
  [Maxar on weather in collection planning](https://blog.maxar.com/earth-intelligence/2016/maximizing-image-availability-part-3-weather-modeling-contingency-strategies)
- On-board processing: [IEEE Spectrum](https://spectrum.ieee.org/ai-earth-observation-in-space),
  [eoPortal on onboard processing](https://directory.eoportal.org/other-space-activities/onboard-data-processing),
  [TechCrunch on PhiSat-1](https://techcrunch.com/2020/10/20/intel-is-providing-the-smarts-for-the-first-satellite-with-local-ai-processing-on-board)
- Market: [Why Earth observation companies fail](https://newspaceeconomy.ca/2026/01/31/why-earth-observation-companies-fail/),
  [The satellite imagery glut](https://newspaceeconomy.ca/2026/04/08/the-satellite-imagery-glut-too-much-data-too-few-paying-customers-and-a-coming-shakeout-in-earth-observation/?amp=1),
  [GIM International](https://www.gim-international.com/content/article/why-hasn-t-the-earth-observation-industry-taken-off)
