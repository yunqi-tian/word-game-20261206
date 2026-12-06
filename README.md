# CHAINED! — the last-letter word chain game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yunqi-tian/word-game-20261206/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yunqi-tian/word-game-20261206/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A small, complete, original word game for the [make.fun bounty "Build a Word Game People Want to Play"](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) ($100, 10 places).

## The wordplay at its heart

Every word you play must start with the **last letter of the word before it** — the chain itself is the board. The game hands you a starting word (say **ORANGE**); your word must start with **E** (try **EAGLE**); EAGLE ends in **E** too, so the next word starts with E again (**ELEPHANT**); now you need a **T** word, and so on. One bad link breaks the chain, and the clock never stops draining, so the game is a race between your vocabulary and the timer.

## Rules

- The game gives you a starting word. Each word you play must:
  1. start with the last letter of the previous word,
  2. be in the game's book (1,900+ common English words, written for this game),
  3. not have been used before in this chain,
  4. be at least 3 letters long.
- Each good word scores points (length × 10 + letter values — rare letters J, Q, X, Z are worth more) and buys **+4 seconds** on the clock (max 45s).
- Words of 7+ letters earn a **+50 LONG WORD bonus**. Consecutive good words build a **streak multiplier** up to ×2; a mistake resets it.
- The clock drains faster every 5 links (a new level). **Three strikes** — wrong starting letter, unknown word, repeat, or too short — or an empty clock ends the run.
- Reach **25 links** to become a **CHAIN MASTER**; you can keep chaining endlessly after that.
- If a word ends on a letter with no unused word left (a dead end), the run ends cleanly and the chain counts as complete.

## Controls

- **Type** letters, **Enter** to play a word, **Esc** to clear the input.
- **Hint** reveals a valid next word for 15 points (and resets your streak).
- **How to play** re-opens the rules panel at any time. Mouse or keyboard — both work.

## How to run

No install, no network, no build step — plain static files:

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open http://localhost:8080 in desktop Chrome. Or open `game/index.html` directly from the file system.

Screenshot demo states (used for the entry's screenshots, deterministic per seed):

- `?shot=start&seed=7` — title / how-to-play screen
- `?shot=play&seed=7` — a round in progress
- `?shot=end&seed=7` — the end of a round

## Files

- `game/index.html` — page shell
- `game/src/style.css` — the look (system fonts only, no external assets)
- `game/src/words.js` — the dictionary (1,900+ hand-written words)
- `game/src/random.js` — seeded RNG for replayable games
- `game/src/engine.js` — the rules: chain, scoring, timer, strikes, win/lose
- `game/src/ui.js` — the board, clock, input, feedback, overlays, demo states
- `game/src/main.js` — boot
- `main.ts` — the make.fun entrypoint: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged from the kit
- `screenshots/` — 3 screenshots of the game (cover first by name)
- `serve.ts` — tiny static server for local play

## License

MIT — see `LICENSE`.
