# Pocket Cup Soccer

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Erwinsays12/makefun-best-soccer-game/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Erwinsays12/makefun-best-soccer-game/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original 5-a-side arcade soccer game built for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600). The Crimson Foxes take on the Azure Herons in a two-minute match on a striped pitch, in front of a crowd that bounces when the ball crosses the line.

## How to play

- **WASD / arrows** — move
- **Space** — shoot (hold to charge, release to strike; a shot rises off the grass)
- **X** — pass to the most open teammate · **Click** — pass toward the mouse
- **Shift** — sprint (drains stamina; a tired player walks)
- **C** — switch controlled player · **P** — pause · **M** — mute · **R** — restart after full time

## The match

- **Two teams of five** — a keeper plus four outfielders each, with readable kits and numbers.
- **Passing, pressing, shooting and stamina** — teammates spread out and offer for a pass, opponents press the carrier and cut the lanes, keepers hold their line and charge a close shot.
- **A match that ends** — the clock counts down from 02:00, goals bring a celebration banner and a roaring crowd, and full time shows the result, shots and passes, with a restart.
- **Feel** — passes travel with a lead, shots lift off the grass with a shadow underneath, posts ping, and the crowd jumps on every goal.
- **Sound** — every effect is synthesised with WebAudio: kicks, whistles, and the crowd's roar. No audio files, no network requests.

## Play it

Serve `game/` with any static HTTP server and open `game/index.html` in desktop Chrome. No build step, no network requests — every sprite is drawn in code and every sound is synthesised.

## Layout

- `game/index.html` — the page
- `game/src/main.js` — game loop, states, the human player's moves
- `game/src/world.js` — the match: teams, kickoffs, goals, the clock
- `game/src/physics.js` — ball and player movement, collisions, posts
- `game/src/ai.js` — teammates, pressing opponents, keepers
- `game/src/render.js` — stands, crowd, pitch, players, ball, scoreboard
- `game/src/shots.js` — deterministic screenshot setups (`?shot=start|play|goal|end`)
- `game/src/config.js` — every tuning number and colour
- `game/src/random.js` — seeded RNG
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sound effects
