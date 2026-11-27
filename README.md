# Meridian Sky Courier

A golden-hour island-hop courier flight game, built in 3D with three.js for the
make.fun bounty **“Make the best flight game”**
(`best-flight-game-20261126-0057`).

- $500 reward · 50 places paid (1st $100, 2nd $55, 3rd $30)
- Ends Sat, Nov 28, 2026, 12:57 AM UTC
- $500.00 USDC locked in the bounty escrow account on Solana since 2026-11-26 01:05:24 UTC

## The game

You are the courier pilot of the Meridian archipelago at golden hour. Fly the
little high-wing mail plane through the gold rings in order, mind your fuel and
your speed, and grease the landing back on the lit runway to finish each
sortie. Three sorties, three different ring courses:

1. **Sunrise Mail Run** — six rings down the coast, then home to the runway.
2. **Storm Gap Slalom** — eight tight rings weaving the island gaps.
3. **Golden Hour Grand Tour** — ten rings around the whole archipelago, with
   green fuel rings to keep you flying.

Green rings refuel you (+45 fuel); landing on the runway refills the tank
completely. Hills and sea are unforgiving: a hard landing or a swim ends the
sortie. Beat the clock — the time left when you land becomes bonus score.

## How to play

Serve the game locally and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests at runtime: three.js is vendored under
`game/vendor/`, all sound is synthesised WebAudio, and the world is generated
from a seeded random stream, so the same seed always builds the same islands.

### Controls

| Input | Action |
| --- | --- |
| ↑ / ↓ | Pitch nose up / down |
| ← / → or A / D | Bank and turn |
| W or Shift | Throttle up |
| S or Ctrl | Throttle down |
| Drag mouse | Fine steering |
| C | Toggle chase / cockpit camera |
| P | Pause |
| R | Restart |
| M | Mute |
| Enter / Space | Start, next sortie, back to title |

### HUD

Altitude (m), airspeed (km/h), heading compass, throttle %, fuel gauge, score,
rings remaining, mission timer, and warning lights for low fuel, stall,
terrain and off-course — plus a stall / fuel / off-course advisory line.

### Staged screenshots

The game supports deterministic staged shots for its screenshots:

- `?shot=start&seed=1` — title screen, plane on the runway at golden hour
- `?shot=play&seed=1` — chase view mid-flight through the rings
- `?shot=ring&seed=1` — close pass through a ring
- `?shot=land&seed=1` — final approach to the lit runway

Each shot freezes the simulation in one fixed pose, so the same URL renders
the same frame on every load. See `shots.json`.

## Files

- `game/index.html` — page, import map, HUD and screens
- `game/src/main.js` — game loop, input, camera, mission flow
- `game/src/flight.js` — flight model: throttle, pitch, roll, fuel, stall
- `game/src/terrain.js` — procedural archipelago, ocean, runway, trees, clouds
- `game/src/aircraft.js` — the courier plane, propeller and landing gear
- `game/src/rings.js` — the three missions and ring-pass detection
- `game/src/hud.js` — instruments and screens
- `game/src/audio.js` — synthesised WebAudio: engine, wind, chimes, stingers
- `game/src/shots.js` — staged screenshot scenes
- `game/src/random.js` — seeded RNG (mulberry32) and value noise
- `game/vendor/three.module.min.js` — three.js r160, vendored
- `main.ts` — hand-in program: copies `game/` + `screenshots/` and writes `dossier.json`
- `serve.ts` — local static server on :8080
- `vendor/makefun-game.ts` — make.fun library, copied from the kit unchanged

## License

MIT — see `LICENSE`.
