# makefun-turn-based-tactics-game-20261213
[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/alfeindumalang/makefun-turn-based-tactics-game-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/alfeindumalang/makefun-turn-based-tactics-game-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Perang Padi — Taktik Sawah**: a turn-based tactics game on a 10×8 rice-field grid. Command five farmer units — Pendekar Padi (swordsmen), Pemanah Bambu (archers) and a Penjaga Lumbung (tank) — against six pests: Tikus Sawah, Wereng and the Belalang Raja. Every unit has its own move, attack range and HP; blue tiles show where the selected unit can move, red tiles show what it can hit. Turns alternate between your farmers and the pest AI, which closes in and attacks the weakest target. Win by defeating every pest; lose if all your farmers fall. Rocks, coconut palms and ditches block movement, the battle is seeded so every game replays the same way, and the sidebar shows the turn order, the selected unit's stats and a battle log.

## Run it

```sh
npx serve game
```

then open http://localhost:3000 — or any static server, for example:

```sh
python3 -m http.server --directory game
```

Play with mouse and keyboard: click a farmer to select it, click a blue tile to move, click a red tile to attack, press `E` to end the turn, `Tab` to cycle units, `R` to restart. `?seed=N` fixes the battle; `?shot=start|mid|win|lose` stages a screenshot scene.

<sub>Entered on [make.fun](https://make.fun/?ref=41dv6w2c&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
