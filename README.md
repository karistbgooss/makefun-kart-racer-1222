# makefun-kart-racer-1222
[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/karistbgooss/makefun-kart-racer-1222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/karistbgooss/makefun-kart-racer-1222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Pasar Malam Grand Prix** — a top-down night-market kart racer. Race your kart
(Klepon) against seven Indonesian street-food rivals over 3 laps of a lantern-lit
market circuit: drift for mini-turbo, grab item boxes (Boost Cabai, Cangkang
Kerupuk, Minyak Licin, Payung Perisai), collect gold coins, hit the boost pads,
and cut the corner through the narrow shortcut alley between the stalls.

## How to run

```sh
node serve.ts
```

Then open http://localhost:8080 in a browser. No build step, no network —
the game is plain static files (`game/index.html` + ES modules), all graphics
drawn on canvas 2D and all sound synthesized with WebAudio.

## Controls

- **Gas:** Up arrow / W — **Brake / reverse:** Down arrow / S
- **Steer:** Left / Right arrows / A / D
- **Drift:** hold Space while steering, release for a mini-turbo (3 tiers)
- **Use item:** E or Shift — **Restart:** R — **Pause:** P — **Mute:** M
- Mouse: click MULAI on the title screen, MAIN LAGI on the results screen.

## What's inside

- `game/src/config.js` — track shape, racers, items, physics tuning
- `game/src/track.js` — spline track, checkpoints, shortcut alley, boost pads
- `game/src/karts.js` — kart physics (accel, steering, drift, boost) + AI drivers
- `game/src/items.js` — item boxes, coins, shells, oil slicks
- `game/src/render.js` — all drawing: market, track, karts, HUD, minimap
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/input.js` — keyboard + mouse
- `game/src/race.js` — race state machine: countdown, laps, positions, results
- `game/src/shots.js` — deterministic screenshot poses (`?shot=start|play|chaos|end`)

Screenshot poses: open `game/index.html?shot=start`, `?shot=play`,
`?shot=chaos` or `?shot=end` (with `&seed=1`) for the four fixed tableaus.

<sub>Entered on [make.fun](https://make.fun/?ref=lepet-rdm&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
