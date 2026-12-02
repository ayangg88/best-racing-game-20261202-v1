# Ember Circuit 🏁

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A top-down arcade racing game built for the [make.fun](https://make.fun) bounty **best-racing-game-20261202-2000** — *Make the best racing game*.

**Ember Circuit** is a 3-lap sprint around the old harbour loop. You drive the yellow #7 car against three AI rivals — Ember, Moss and Azure — through 15 corners with kerbs, off-track slowdown, wall slides, lap timing and a live minimap. First across the line after 3 laps wins.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **↑ / W** accelerate · **↓ / S** brake & reverse · **← → / A D** steer
- **Hold the mouse** to steer toward it (auto-throttle)
- **P** pause · **R** restart · **Enter / click** start

## What's in the game

- A recognisable closed circuit (Catmull-Rom loop, 12 checkpoint gates, checkered start/finish line, red/white kerbs on corner exits, grandstand, trees)
- Real car physics: acceleration, braking, speed-sensitive steering, off-track grip loss, wall slides, car-to-car collisions
- AI rivals on the racing line with per-driver skill, corner braking and rubber-banding
- Lap counter, race timer, last/best lap, live position (P1–P4), speed readout in km/h, minimap with live dots
- 3-2-1-GO countdown, lap / final-lap / finish callouts, results table with gaps and best laps, restart
- Deterministic: `?seed=N` fixes the decorations and AI behaviour; `?shot=start|play|race|end` stages the screenshot scenes

## Entry

- `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `game/` is plain static files — no build step, no network requests
- Screenshots in `screenshots/` are real renders of this game's own code

Built as an entry for make.fun. Referral code: `ye9vf8mj`.
