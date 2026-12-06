// ui.js — everything the player sees and touches: the chain board, the
// clock, the score and streak, the input, the feedback line, and the
// start / how-to-play / win / game-over screens. It also builds the
// fixed demo states the screenshots use (?shot=start|play|end&seed=N).

import {
  newGame, submitWord, hint, tick, keepPlaying, neededLetter,
  level, optionsLeft, MAX_STRIKES, MAX_TIME, WIN_LINKS, HINT_COST,
} from './engine.js';
import { candidatesFor } from './words.js';

const BEST_KEY = 'chained-best-score';

export function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(score) {
  try {
    if (score > loadBest()) localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // storage unavailable (private mode, file://) — best score just
    // does not persist, the game still plays.
  }
}

/** Play a short deterministic chain for a screenshot: `moves` valid words. */
export function demoGame(seed, moves) {
  const game = newGame(seed);
  for (let i = 0; i < moves; i++) {
    const options = candidatesFor(neededLetter(game), game.used);
    if (options.length === 0) break;
    const word = options[Math.floor(game.rng() * options.length)];
    const res = submitWord(game, word);
    if (!res.ok) break;
  }
  return game;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function mountGame(root) {
  let game = newGame();
  let best = loadBest();
  let timerId = null;
  let hintWord = null;
  let started = false; // the clock only runs once the player presses Start

  // ---- static layout -------------------------------------------------
  root.innerHTML = '';
  const app = el('div', 'app');
  root.appendChild(app);

  const header = el('header', 'header');
  const title = el('h1', 'title', 'CHAINED!');
  const tagline = el('p', 'tagline', 'Every word starts where the last one ended.');
  header.append(title, tagline);
  app.appendChild(header);

  const hud = el('div', 'hud');
  const scoreBox = el('div', 'stat', '');
  scoreBox.append(el('span', 'stat-label', 'SCORE'), el('strong', 'stat-value score-value', '0'));
  const streakBox = el('div', 'stat');
  streakBox.append(el('span', 'stat-label', 'STREAK'), el('strong', 'stat-value streak-value', '0'));
  const levelBox = el('div', 'stat');
  levelBox.append(el('span', 'stat-label', 'LEVEL'), el('strong', 'stat-value level-value', '1'));
  const bestBox = el('div', 'stat');
  bestBox.append(el('span', 'stat-label', 'BEST'), el('strong', 'stat-value best-value', String(best)));
  hud.append(scoreBox, streakBox, levelBox, bestBox);
  app.appendChild(hud);

  const clockWrap = el('div', 'clock-wrap');
  const clockLabel = el('div', 'clock-label');
  clockLabel.append(el('span', null, 'TIME'), el('span', 'clock-seconds', '30s'));
  const clockBar = el('div', 'clock-bar');
  const clockFill = el('div', 'clock-fill');
  clockBar.appendChild(clockFill);
  clockWrap.append(clockLabel, clockBar);
  app.appendChild(clockWrap);

  const strikesRow = el('div', 'strikes-row');
  const strikesLabel = el('span', 'strikes-label', 'STRIKES');
  const strikesDots = el('span', 'strikes-dots');
  strikesRow.append(strikesLabel, strikesDots);
  app.appendChild(strikesRow);

  const needBox = el('div', 'need-box');
  needBox.append(
    el('span', 'need-text', 'Next word must start with'),
    el('span', 'need-letter', '—'),
    el('span', 'need-count', ''),
  );
  app.appendChild(needBox);

  const chainBox = el('div', 'chain-box');
  const chainLabel = el('div', 'chain-label', 'THE CHAIN');
  const chain = el('div', 'chain');
  chainBox.append(chainLabel, chain);
  app.appendChild(chainBox);

  const feedback = el('div', 'feedback', 'Type a word that starts with the big letter, then press Enter.');
  app.appendChild(feedback);

  const inputRow = el('div', 'input-row');
  const input = el('input', 'word-input');
  input.type = 'text';
  input.placeholder = 'type your word…';
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.maxLength = 8;
  const submitBtn = el('button', 'btn btn-primary', 'Play word ⏎');
  const hintBtn = el('button', 'btn', `Hint (−${HINT_COST})`);
  const helpBtn = el('button', 'btn', 'How to play');
  inputRow.append(input, submitBtn, hintBtn, helpBtn);
  app.appendChild(inputRow);

  const hintLine = el('div', 'hint-line');
  app.appendChild(hintLine);

  const overlay = el('div', 'overlay hidden');
  const overlayCard = el('div', 'overlay-card');
  overlay.appendChild(overlayCard);
  app.appendChild(overlay);

  // ---- rendering -----------------------------------------------------
  function render() {
    app.querySelector('.score-value').textContent = String(game.score);
    app.querySelector('.streak-value').textContent = `×${game.streak}`;
    app.querySelector('.level-value').textContent = String(level(game));
    app.querySelector('.best-value').textContent = String(Math.max(best, game.score));
    const secs = Math.ceil(game.timeLeft);
    app.querySelector('.clock-seconds').textContent = `${secs}s`;
    clockFill.style.width = `${(game.timeLeft / MAX_TIME) * 100}%`;
    clockFill.classList.toggle('low', game.timeLeft <= 8);
    const dots = [];
    for (let i = 0; i < MAX_STRIKES; i++) {
      dots.push(i < game.strikes ? '✕' : '●');
    }
    strikesDots.textContent = dots.join(' ');
    strikesDots.classList.toggle('danger', game.strikes >= 2);

    const need = neededLetter(game);
    app.querySelector('.need-letter').textContent = need.toUpperCase();
    const left = optionsLeft(game);
    app.querySelector('.need-count').textContent =
      game.status === 'playing' ? `${left} word${left === 1 ? '' : 's'} in the book start with ${need.toUpperCase()}` : '';

    chain.innerHTML = '';
    game.chain.forEach((word, i) => {
      if (i > 0) chain.appendChild(el('span', 'chain-arrow', '→'));
      const tile = el('span', 'chain-word', word.toUpperCase());
      if (i === game.chain.length - 1) tile.classList.add('current');
      if (i === 0) tile.classList.add('starter');
      chain.appendChild(tile);
    });

    if (game.status === 'over') showGameOver();
    else if (game.status === 'won') showWin();
    else overlay.classList.add('hidden');
  }

  function setFeedback(text, kind) {
    feedback.textContent = text;
    feedback.className = `feedback ${kind || ''}`;
  }

  function showOverlay(html) {
    overlayCard.innerHTML = '';
    overlayCard.appendChild(html);
    overlay.classList.remove('hidden');
  }

  function rulesHtml() {
    const card = el('div', 'rules');
    card.innerHTML = `
      <h2>How to play</h2>
      <p><strong>The twist:</strong> every word must start with the <strong>last letter</strong>
      of the word before it. The chain is the board — one bad link breaks it.</p>
      <ol>
        <li>The game gives you a starting word, e.g. <strong>ORANGE</strong>.</li>
        <li>Your word must start with <strong>E</strong>, the last letter of ORANGE — try <strong>EAGLE</strong>.</li>
        <li>EAGLE ends in <strong>E</strong> too, so the next word starts with E again — try <strong>ELEPHANT</strong>. Now you need a <strong>T</strong> word, then follow its last letter, and so on.</li>
        <li>Each good word scores points and buys <strong>+4 seconds</strong>. Long words (7+ letters) earn a <strong>+50 bonus</strong>. Rare letters (J, Q, X, Z) are worth more.</li>
        <li>Words in a row build a <strong>streak multiplier</strong> up to ×2. A mistake resets it.</li>
        <li>The clock always drains — faster every 5 links. Three strikes, or an empty clock, ends the run.</li>
        <li>Reach <strong>${WIN_LINKS} links</strong> to become a CHAIN MASTER, then keep going as long as you can.</li>
      </ol>
      <p><strong>Controls:</strong> type letters, <strong>Enter</strong> to play a word,
      <strong>Esc</strong> to clear. <strong>Hint</strong> reveals a valid word for ${HINT_COST} points.
      Every word must be in the game's book of 1,900+ words and may be used only once.</p>`;
    return card;
  }

  function showStart() {
    const card = el('div');
    const h = el('h2', null, 'CHAINED!');
    const sub = el('p', 'overlay-sub', 'A word-chain race against the clock.');
    const rules = rulesHtml();
    const startBtn = el('button', 'btn btn-primary btn-big', 'Start chaining ▶');
    startBtn.addEventListener('click', () => {
      started = true;
      overlay.classList.add('hidden');
      input.focus();
    });
    const bestLine = el('p', 'overlay-note', best > 0 ? `Your best score: ${best}` : 'No runs yet — set the first best score!');
    card.append(h, sub, rules, startBtn, bestLine);
    showOverlay(card);
  }

  function showHelp() {
    const card = el('div');
    const rules = rulesHtml();
    const closeBtn = el('button', 'btn btn-primary btn-big', 'Got it — back to the chain');
    closeBtn.addEventListener('click', () => {
      overlay.classList.add('hidden');
      input.focus();
    });
    card.append(rules, closeBtn);
    showOverlay(card);
  }

  function showGameOver() {
    saveBest(game.score);
    best = loadBest();
    const card = el('div');
    const h = el('h2', null, 'Chain broken!');
    const reason = el('p', 'overlay-sub', game.lastError || 'The run is over.');
    const stats = el('div', 'end-stats');
    stats.innerHTML = `
      <div><span>FINAL SCORE</span><strong>${game.score}</strong></div>
      <div><span>CHAIN LINKS</span><strong>${game.chain.length - 1}</strong></div>
      <div><span>BEST STREAK</span><strong>×${game.bestStreak}</strong></div>
      <div><span>BEST SCORE</span><strong>${best}</strong></div>`;
    const againBtn = el('button', 'btn btn-primary btn-big', 'Play again ↻');
    againBtn.addEventListener('click', () => startNewGame());
    const tip = el('p', 'overlay-note', 'Tip: short words buy the same 4 seconds as long ones — but long words pay far better.');
    card.append(h, reason, stats, againBtn, tip);
    showOverlay(card);
  }

  function showWin() {
    saveBest(game.score);
    best = loadBest();
    const card = el('div');
    const h = el('h2', null, '🏆 CHAIN MASTER!');
    const sub = el('p', 'overlay-sub', `You linked ${WIN_LINKS} words in a row. The chain bows to you.`);
    const stats = el('div', 'end-stats');
    stats.innerHTML = `
      <div><span>SCORE</span><strong>${game.score}</strong></div>
      <div><span>CHAIN LINKS</span><strong>${game.chain.length - 1}</strong></div>
      <div><span>BEST STREAK</span><strong>×${game.bestStreak}</strong></div>`;
    const keepBtn = el('button', 'btn btn-primary btn-big', 'Keep chaining ▶');
    keepBtn.addEventListener('click', () => {
      keepPlaying(game);
      overlay.classList.add('hidden');
      render();
      input.focus();
    });
    const newBtn = el('button', 'btn btn-big', 'New game ↻');
    newBtn.addEventListener('click', () => startNewGame());
    card.append(h, sub, stats, keepBtn, newBtn);
    showOverlay(card);
  }

  // ---- actions -------------------------------------------------------
  function startNewGame(seed) {
    game = newGame(seed);
    started = true; // Play again starts the clock right away
    hintWord = null;
    hintLine.textContent = '';
    input.value = '';
    setFeedback('Type a word that starts with the big letter, then press Enter.', '');
    overlay.classList.add('hidden');
    render();
    input.focus();
  }

  function playCurrent() {
    const raw = input.value;
    if (!raw.trim()) return;
    const res = submitWord(game, raw);
    if (res.ok) {
      setFeedback(res.message, 'good');
      hintWord = null;
      hintLine.textContent = '';
    } else {
      setFeedback(res.message, 'bad');
    }
    input.value = '';
    render();
    input.focus();
  }

  submitBtn.addEventListener('click', playCurrent);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') playCurrent();
    else if (e.key === 'Escape') {
      input.value = '';
      hintLine.textContent = '';
    }
  });
  hintBtn.addEventListener('click', () => {
    if (game.status !== 'playing') return;
    const word = hint(game);
    if (word) {
      hintWord = word;
      hintLine.textContent = `Hint: a word that works is “${word.toUpperCase()}” (−${HINT_COST} points, streak reset). Type it in or find your own.`;
      render();
    } else {
      hintLine.textContent = 'No hint left — no unused word starts with that letter.';
    }
    input.focus();
  });
  helpBtn.addEventListener('click', showHelp);

  // ---- clock ---------------------------------------------------------
  timerId = setInterval(() => {
    if (!started || game.status !== 'playing') return;
    if (tick(game, 0.1)) {
      setFeedback(game.lastError || 'Time ran out!', 'bad');
    }
    render();
  }, 100);

  // ---- entry point: normal play or a screenshot demo state -----------
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 7);
  if (shot === 'play') {
    game = demoGame(seed, 8);
    started = false;
    const last = game.lastWord;
    setFeedback(
      last ? `${last.word.toUpperCase()} +${last.points} — nice link! The clock is ticking, keep the chain alive.` : 'Keep the chain alive!',
      'good',
    );
    clearInterval(timerId); // frozen for the screenshot
    render();
  } else if (shot === 'end') {
    game = demoGame(seed, 6);
    game.strikes = MAX_STRIKES;
    game.status = 'over';
    game.timeLeft = 0; // the clock ran out with the final strike
    game.lastError = 'Time ran out! That was strike three.';
    clearInterval(timerId);
    render();
  } else {
    // The start screen uses the URL seed too, so the cover shot is
    // deterministic and matches the other demo states.
    game = newGame(Number(params.get('seed') || 0) || undefined);
    render();
    showStart();
  }

  return { startNewGame, get game() { return game; } };
}
