# makefun-tactics-game-1213

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/theo1603/makefun-tactics-game-1213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/theo1603/makefun-tactics-game-1213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# Ember Banner — a turn-based tactics tale of the River Sarn

The Ashen Host stole the Ember Banner and fled east across the River Sarn.
Lead five companions over the stone bridges, hold the emberwood and the high
ground, and defeat Kaizar, Warden of Ash, before your company falls. A complete
original turn-based tactics game on a bounded 13×9 grid, drawn entirely with
canvas paths and scored with synthesised WebAudio — no images, no audio files,
no network requests.

## How to play

- **Your phase:** click a companion (or press Tab to cycle). Blue tiles show
  where they can move, red tiles their strike reach, and a dotted path previews
  the route. Click a blue tile to move, then click a red-rimmed enemy to attack,
  an ally to heal, or use **Wait** / **Undo move**.
- **Combat forecast:** hover an enemy in weapon range to see damage, hit
  chance, crit chance and the counterattack before you commit.
- **Enemy phase:** the six foes of the Ashen Host act fastest-first (the turn
  order strip at the top shows initiative for everyone), hunt your weakest
  companions, use cover, and counterattack when in range.
- **Win / lose:** defeat all six enemies to reclaim the banner; if all five
  companions fall, the banner is lost. Either ending shows battle statistics
  and a play-again button.

## The company and the host

Knight (armoured front line), Lancer (fast flanker), Archer (shoots 2–3 tiles,
no close counter), Pyromancer (ember magic ignores half of DEF) and
Lanternbearer (heals 14 HP) face an Ash Brute, two Thorn Stalkers, a Cinder
Slinger, a Gloom Hexer and Kaizar, Warden of Ash.

## Terrain

Emberwood forest grants +2 DEF and is harder to hit in; high ground grants
+2 ATK and +1 DEF; the river and ruined walls block movement entirely, so the
two stone bridges become chokepoints worth holding. Forest and hills cost
2 movement to enter.

## Controls

Mouse to select, move and attack. Keyboard: arrows/WASD + Enter for the cursor,
Tab next unit, U undo, E end phase, H help overlay, M mute, R restart.

## Layout

- `game/index.html` — the page; opens offline in desktop Chrome.
- `game/src/main.js` — game state, ranges, combat, enemy AI, UI, input,
  deterministic `?shot=…&seed=1` screenshot scenes.
- `game/src/art.js` — canvas terrain and unit figures.
- `game/src/data.js` — map, terrain, classes and roster.
- `game/src/audio.js` — WebAudio synthesis (lute arpeggio, steel, bow, magic).
- `main.ts` / `vendor/makefun-game.ts` — hands the game in and writes the dossier.
- `serve.ts` — local static server: `node serve.ts`, then http://localhost:8080
- `screenshots/` — battle, enemy-phase combat, title and victory renders.
