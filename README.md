# Sunset Coast Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/ardanfthllh/best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/ardanfthllh/best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original 2D top-down racing game that plays offline in a desktop
browser. Three laps around a sunset coast circuit against three rival drivers
— brake late into the lighthouse hairpin, drift the harbour twisties, ride
the cyan boost pads, and mind the grass: it is slow out there.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **Arrows / WASD** — drive
- **Space** — handbrake (drift)
- **R** — restart the race
- **P** — pause
- **M** — mute

Pick your car colour on the title screen with ← → or by clicking a swatch.
The HUD shows the lap counter, your position, race time, best lap, a live
minimap and a big speed readout in km/h. First across the line after 3 laps
wins; the results screen shows the finishing order with gaps.

## How it is built

Plain static files under `game/` — no build step, no libraries, no network.
The code is split by job so each file does one thing:

| File | Job |
| --- | --- |
| `game/src/config.js` | Tuning numbers: track, cars, drivers, boost pads |
| `game/src/random.js` | Seeded RNG so a seed replays the same race |
| `game/src/track.js` | The closed spline circuit, curvature, boost pads, scenery |
| `game/src/car.js` | Car physics: grip, drift, off-track, collisions, grid |
| `game/src/rivals.js` | Rival AI: racing line, corner braking, rubber band |
| `game/src/race.js` | Race state: clock, laps, positions, finish, results |
| `game/src/audio.js` | Synthesised WebAudio engine, skid and beeps — no files |
| `game/src/input.js` | Keyboard and mouse |
| `game/src/render.js` | World layer, cars, particles, HUD, title and results |
| `game/src/shots.js` | Deterministic screenshot scenes (`?shot=start\|play\|drift\|end`) |
| `game/src/main.js` | Screen state machine and the fixed-timestep loop |

`main.ts` (Node 22, standard library only) hands the game in: it copies
`game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
with the vendored make.fun library.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game's own
code, staged deterministically with `?shot=…&seed=1`:

1. `1-play.jpg` — mid-race, lap 2, the pack through a corner (the cover)
2. `2-drift.jpg` — a handbrake drift with skid marks
3. `3-start.jpg` — the title screen over the cars on the grid
4. `4-end.jpg` — the results screen after the finish

## License

MIT — see [LICENSE](LICENSE).
