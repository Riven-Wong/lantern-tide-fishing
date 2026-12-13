# Lantern Tide

**Lantern Tide — cast at dawn, fight the line, sell the day's catch by dusk**

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Riven-Wong/lantern-tide-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Riven-Wong/lantern-tide-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

One harbour day, dawn to dusk, from the end of a wooden pier. Aim your cast at
the rings, read the bobber's nibbles, strike on the plunge, then fight the fish
on a tension meter that punishes both bullying and slack. Every catch goes in
the logbook; sell the basket at the harbour shop and upgrade your rod, line,
bait and lantern before the light goes. Rare fish feed at dawn and dusk — and a
better lantern makes dusk catches worth more.

![Dawn cast](screenshots/1-dawn.jpg)
![Fish on the line](screenshots/2-hook.jpg)
![Catch logbook](screenshots/3-log.jpg)
![Dusk settlement](screenshots/4-dusk.jpg)

## How to play

1. **Aim** — move the mouse; the rings mark your target. Shallows are quick
   and small, deep water holds rarer, stronger fish.
2. **Cast** — hold **Space** or the mouse button to charge, release on the
   gold marker to land right on the rings (a sweet-spot cast bites faster and
   tempts rarer fish).
3. **Wait** — little bobber dips are nibbles. Strike early and you scare the
   fish off. When the bobber plunges and **!** pops, press **Space** / click
   immediately to hook it.
4. **Fight** — hold to reel, release to ease. Keep the tension needle in the
   green: red snaps the line, too much slack lets the fish shake the hook, and
   when it surges you must give line or pay for it.
5. **Log & sell** — catches land in the logbook (**L**) with species, rarity,
   weight and value. Sell the basket at the shop (**B**) and buy upgrades.
6. **Beat the dark** — every cast moves the clock. At dusk you get a
   settlement screen with the day's earnings and a grade, then a new dawn
   with your upgrades kept.

## Controls

| Input | Action |
|---|---|
| Mouse move | Aim the cast |
| Hold / release Space or mouse | Charge and cast · reel and ease during the fight |
| Space / click on the plunge | Hook the fish |
| L | Catch logbook |
| B | Harbour shop (Enter sells, 1–4 buy upgrades) |
| H or ? | Help |
| P | Pause |
| M | Mute |
| R | Restart the day (coins and upgrades kept) |
| Esc | Close panel |

Touch works too: tap-and-hold to charge and reel, tap to hook.

## Features

- **A full day arc** — sky, sun, water, harbour lights and the lighthouse all
  change from dawn through midday to a lantern-lit dusk; the clock advances
  with every cast.
- **11 species** with rarity, weight, value, preferred depth and feeding
  time — from harbour sprat to the glowing lanternfish and a legendary
  golden koi (plus the occasional soggy boot).
- **A real fight** — tension meter with slack/sweet/danger zones, fish
  surges, line-snap and hook-shake failures, leaping fish on a taut line.
- **Economy & upgrades** — sell the basket; four upgrade tracks (rod, line,
  bait, lantern) with visible effects on reel speed, line strength, bite
  rate/rarity and dusk prices.
- **Logbook & settlement** — every catch recorded; dusk grade from E to S.
- **Deterministic seed** — `?seed=20261213` replays the same harbour day.
- **Zero assets, fully offline** — every pixel is canvas-drawn and every
  sound is synthesised with WebAudio (mutable with M). No network, no
  downloads, keyboard + mouse.

## The harbour's fish

| Species | Rarity | Where | When |
|---|---|---|---|
| Harbour Sprat | Common | Shallows | Any time |
| Mackerel | Common | Channel | Day |
| Red Mullet | Uncommon | Shallows | Dawn |
| Sea Bass | Uncommon | Channel | Any time |
| Gilt-head Bream | Rare | Channel | Dusk |
| Conger Eel | Rare | Deep water | Dusk |
| Thornback Ray | Rare | Deep water | Day |
| Moonfish | Epic | Deep water | Dusk |
| Lanternfish | Epic | Deep water | Dusk |
| Golden Koi | Legendary | Anywhere | Dawn |
| Soggy Boot | Common | Anywhere | Always, somehow |

## Run it

Open `game/index.html` in any modern browser, or serve the folder:

```sh
node serve.ts        # tiny static server (Node stdlib), http://localhost:8080
```

Screenshot states (the exact scenes in `screenshots/`):
`game/index.html?shot=dawn&seed=20261213`, and likewise `shot=hook`,
`shot=log`, `shot=dusk`.

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/data.js`,
  `src/audio.js`, `src/render.js`, `src/main.js`)
- `screenshots/` — 1280×720 captures of the four staged scenes
- `shots.json` — screenshot manifest
- `serve.ts` — local static server · `main.ts` — make.fun hand-in program

MIT licensed. Built for the make.fun
[best-fishing-game](https://make.fun/bounty/best-fishing-game-20261213-1200)
bounty.
