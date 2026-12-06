// engine.js — the rules of CHAINED! (pure logic, no DOM).
// The twist: every word you play must start with the LAST letter of the
// word before it, so the chain itself is the board. A countdown timer
// drains while you think; each good word buys time back. Three strikes,
// or an empty timer, ends the run. Reach 25 links and you are a CHAIN
// MASTER — then keep going for as long as you can.

import { WORDS, WORD_SET, candidatesFor } from './words.js';
import { makeRng, pick } from './random.js';

export const START_TIME = 30; // seconds on the clock at the start
export const MAX_TIME = 45; // the clock never holds more than this
export const TIME_PER_WORD = 4; // seconds a good word buys back
export const MAX_STRIKES = 3;
export const WIN_LINKS = 25; // links needed for the CHAIN MASTER win
export const MIN_WORD = 3;
export const HINT_COST = 15; // points a hint costs
export const LONG_WORD = 7; // a word this long earns a LONG WORD bonus
export const LONG_BONUS = 50;

// Letter values: rare letters are worth more, like a Scrabble rack.
export const LETTER_VALUES = {
  a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5, l: 1,
  m: 3, n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4, w: 4, x: 8,
  y: 4, z: 10,
};

export function letterValue(ch) {
  return LETTER_VALUES[ch] ?? 1;
}

/** Points for a word at the current streak, before any long-word bonus. */
export function wordPoints(word, streak) {
  let base = 0;
  for (const ch of word) base += letterValue(ch);
  base += word.length * 10;
  const mult = 1 + Math.min(streak, 10) * 0.1; // streak x1.0 .. x2.0
  return Math.round(base * mult);
}

/** How fast the clock drains at a given level (1s per second, faster later). */
export function drainRate(level) {
  return 1 + (level - 1) * 0.15;
}

/** Level from the number of links in the chain: a new level every 5 links. */
export function levelFor(links) {
  return 1 + Math.floor(links / 5);
}

export function newGame(seed) {
  const rng = makeRng(seed ?? (Math.random() * 0xffffffff) >>> 0);
  // Start words are picked from mid-length words so the first link is fair.
  const starters = WORDS.filter((w) => w.length >= 4 && w.length <= 6);
  const start = pick(rng, starters);
  return {
    seed,
    rng,
    status: 'playing', // 'playing' | 'won' | 'over'
    chain: [start],
    used: new Set([start]),
    score: 0,
    streak: 0,
    bestStreak: 0,
    strikes: 0,
    timeLeft: START_TIME,
    won: false,
    lastWord: null, // { word, points, bonus } for the feedback line
    lastError: null, // human-readable reason the last guess failed
    hintsUsed: 0,
    wordsPlayed: 0,
  };
}

/** The letter the next word must start with. */
export function neededLetter(game) {
  const last = game.chain[game.chain.length - 1];
  return last[last.length - 1];
}

export function level(game) {
  return levelFor(game.chain.length - 1);
}

/** Advance the clock by `dt` seconds. Returns true if time just ran out. */
export function tick(game, dt) {
  if (game.status !== 'playing') return false;
  game.timeLeft -= dt * drainRate(level(game));
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.status = 'over';
    game.lastError = 'Time ran out!';
    return true;
  }
  return false;
}

function fail(game, message) {
  game.strikes += 1;
  game.streak = 0;
  game.lastError = message;
  game.lastWord = null;
  if (game.strikes >= MAX_STRIKES) {
    game.status = 'over';
    game.lastError = message + ' That was strike three.';
  }
  return { ok: false, message };
}

/**
 * Try to play `raw` as the next link. Returns { ok, message, points? }.
 * A guess is checked in order: long enough, starts with the needed
 * letter, in the dictionary, not used before.
 */
export function submitWord(game, raw) {
  if (game.status !== 'playing') {
    return { ok: false, message: 'The run is over — start a new game.' };
  }
  const word = raw.trim().toLowerCase();
  if (word.length < MIN_WORD) {
    return fail(game, `"${word || '…'}" is too short — words need at least ${MIN_WORD} letters.`);
  }
  const need = neededLetter(game);
  if (word[0] !== need) {
    return fail(game, `"${word}" must start with "${need.toUpperCase()}" — the last letter of "${game.chain[game.chain.length - 1]}".`);
  }
  if (!WORD_SET.has(word)) {
    return fail(game, `"${word}" is not in this game's dictionary. Try another "${need.toUpperCase()}" word.`);
  }
  if (game.used.has(word)) {
    return fail(game, `"${word}" is already in the chain — find a fresh one.`);
  }

  const points = wordPoints(word, game.streak);
  let bonus = null;
  let gained = points;
  if (word.length >= LONG_WORD) {
    gained += LONG_BONUS;
    bonus = `LONG WORD! +${LONG_BONUS}`;
  }
  game.chain.push(word);
  game.used.add(word);
  game.score += gained;
  game.streak += 1;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  game.wordsPlayed += 1;
  game.timeLeft = Math.min(MAX_TIME, game.timeLeft + TIME_PER_WORD);
  game.lastWord = { word, points: gained, bonus };
  game.lastError = null;
  if (!game.won && game.chain.length - 1 >= WIN_LINKS) {
    game.won = true;
    game.status = 'won';
  } else if (candidatesFor(neededLetter(game), game.used).length === 0) {
    // Nowhere left to go: the chain ends cleanly instead of stranding
    // the player on a letter with no unused word behind it.
    game.status = 'over';
    game.lastError = `Dead end — no unused word starts with "${neededLetter(game).toUpperCase()}". The chain is complete!`;
  }
  return { ok: true, message: bonus ? `${word} — ${bonus}` : `${word} +${gained}`, points: gained };
}

/** Spend points for a hint: a valid next word, if one is left. */
export function hint(game) {
  if (game.status !== 'playing') return null;
  const options = candidatesFor(neededLetter(game), game.used);
  if (options.length === 0) return null;
  const word = pick(game.rng, options);
  game.score = Math.max(0, game.score - HINT_COST);
  game.streak = 0;
  game.hintsUsed += 1;
  return word;
}

/** How many fresh words could follow the current chain end? */
export function optionsLeft(game) {
  return candidatesFor(neededLetter(game), game.used).length;
}

/** Keep playing after a win, with the clock refilled a little. */
export function keepPlaying(game) {
  if (game.status !== 'won') return;
  game.status = 'playing';
  game.timeLeft = Math.min(MAX_TIME, game.timeLeft + 10);
}
