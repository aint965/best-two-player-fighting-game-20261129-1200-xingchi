# TIDE FANG: Reef Duel

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/aint965/best-two-player-fighting-game-20261129-1200-xingchi/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/aint965/best-two-player-fighting-game-20261129-1200-xingchi/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Bounty:** [Make the best two-player fighting game — make.fun](https://make.fun/c/best-two-player-fighting-game-20261129-1200) · Pot $100 · Deadline 30 Nov 2026 19:00 WIB

A complete two-player fighting game on a living coral reef at dusk. **KAI the Tideblade** (fast, cyan, trident) duels **MORO the Coral Crusher** (heavy, orange, coral fists) — best of 3 rounds, 60-second timer, meter, specials, blocks, dashes, combos and KO slow-mo. All art is drawn in code, all sound is WebAudio oscillators; no libraries, no network requests, no external assets.

## How to play

Serve it locally and open http://localhost:8080:

```sh
node serve.ts
```

| | Player 1 (KAI / MORO) | Player 2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S (hold) | ↓ (hold) |
| Jab (short, fast) | F | , |
| Kick (longer reach) | G | . |
| Special (full-screen projectile, costs 50 meter) | H | / |

- **Title screen:** `ENTER` = 2 players · `1` / `2` / `3` = vs CPU (Easy / Normal / Hard).
- **Character select:** P1 `A`/`D` + `F` to confirm, P2 `←`/`→` + `,` to confirm. Each card shows the move list and Speed / Reach / Power bars.
- **In a fight:** double-tap a direction to dash, jump in with an air attack, block to take only small chip damage. Meter builds on hits; at 50+ the special is ready. First to win 2 rounds takes the duel.

## The game

- **Moves with distinct ranges:** jab ~115px, kick ~175px, special a full-screen projectile — each with its own startup, active and recovery frames, so the match-up can be learned.
- **Feel:** hitstop on every impact, trauma-based screen shake (squared, so light hits barely move), squash-and-stretch on hits, ghost trails on fast moves, KO slow-mo, damage numbers, callouts (`FIRST HIT!`, `COUNTER!`, `COMBO xN!`).
- **Depth:** character select with stat bars, combo counter, 3 CPU difficulties, camera that eases in as the fighters close, and a reef palette that shifts every round.
- **Structure:** `game/src/` splits the game by job — `config.js` (fighters, moves, palettes), `fighter.js` (state machine + attacks), `game.js` (match flow, rounds, AI, camera), `render.js` (reef, fighters, HUD, screens), `particles.js` (sparks, projectiles, callouts), `input.js` (named, buffered actions), `audio.js` (WebAudio synth), `shots.js` (screenshot scenes), `random.js` (seeded RNG), `main.js` (boot + loop).

## Screenshots

1. `1-start.jpg` — title screen · 2. `2-select.jpg` — character select · 3. `3-special.jpg` — mid-fight, both specials in flight · 4. `4-end.jpg` — KO, loser down, winner banner.

## License

MIT — see [LICENSE](LICENSE).
