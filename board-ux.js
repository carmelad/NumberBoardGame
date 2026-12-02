/* Number Board Game: Browser UX extension. Load after existing scripts.
* Adds tutorials, match ownership, local visual snapshots, and automatic forced AI additions.
* Does not modify the benchmark engines or search algorithms. */
(() => {
  'use strict';
  if (window.NumberBoardUX)
    return;
  const $ = id => document.getElementById(id);
  const palette = { Emerald: '#146c50', Blue: '#2563eb', Purple: '#9333ea', Rose: '#be185d', Amber: '#a65c00', Teal: '#087f83' };
  const PREF = 'nbg.ux.preferences.v1', CACHE = 'nbg.ux.visualSnapshots.v1';
  const read = (key, fallback) => { try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  }
  catch {
    return fallback;
  } };
  const write = (key, value) => { try {
    localStorage.setItem(key, JSON.stringify(value));
  }
  catch (e) {
    console.warn('Visual preferences could not be saved:', e);
  } };
  let prefs = read(PREF, { human: 'Emerald', ai: 'Purple' });
  if (!palette[prefs.human])
    prefs.human = 'Emerald';
  if (!palette[prefs.ai] || prefs.ai === prefs.human)
    prefs.ai = Object.keys(palette).find(c => c !== prefs.human);
  let ownership = new WeakMap(); // keys are removedNumbers row arrays, which survive row compaction
  let latest = { human: null, ai: null }, sequence = 0, knownHistory = null;
  let snapshots = read(CACHE, []);
  if (!Array.isArray(snapshots))
    snapshots = [];
  let lastSavedKey = null;
  const strategies = { greedy: ['Quick Thinker', 'Chooses the highest-scoring match available right now.'], minimax: ['Strategist', 'Looks ahead at possible replies before choosing a match.'], mcts: ['Explorer', 'Simulates many possible continuations to choose a promising match.'], mctsReuse: ['Memory Strategist', 'Keeps useful search information from previous turns and builds on it.'] };
  const modeCopy = { solo: 'Play at your own pace. Match equal numbers or pairs totaling 10, clear rows, and build your score.', ai: 'Share a board with a computer opponent. Each match earns points for the player who made it. The computer replies automatically.', target: 'Choose two to four numbers anywhere on the board and use each once in an arithmetic expression that reaches the target.' };
  // The snapshot key identifies an exact gameplay state without changing the original save format.
  function key() { return JSON.stringify([mode, level, score, aiScore, additionsLeft, currentPlayer, board, removedNumbers]); }
  function rowMeta(row) { if (!ownership.has(row))
    ownership.set(row, Array(row.length).fill(null)); return ownership.get(row); }
  // Row identities preserve ownership when cleared rows disappear.
  function syncHistory() {
    if (knownHistory === removedNumbers)
      return;
    const hasKnown = removedNumbers.some(row => ownership.has(row));
    if (!hasKnown) {
      const saved = snapshots.find(s => s.key === key());
      if (saved && Array.isArray(saved.rows) && saved.rows.length === removedNumbers.length) {
        removedNumbers.forEach((row, i) => ownership.set(row, Array.isArray(saved.rows[i]) ? saved.rows[i] : Array(row.length).fill(null)));
        latest = saved.latest || { human: null, ai: null };
        sequence = Number(saved.sequence) || 0;
      }
      else if (knownHistory === null || (typeof restoringSavedGame !== 'undefined' && restoringSavedGame)) {
        latest = { human: null, ai: null };
        sequence = 0;
      }
    }
    removedNumbers.forEach(rowMeta);
    knownHistory = removedNumbers;
  }
  // Keep a bounded visual cache; old saves without a matching snapshot use neutral shading.
  function remember() {
    if (!mode || animating || mode === 'target')
      return;
    const k = key();
    if (k === lastSavedKey)
      return;
    const record = { key: k, rows: removedNumbers.map(row => rowMeta(row).slice()), latest: JSON.parse(JSON.stringify(latest)), sequence };
    snapshots = [record, ...snapshots.filter(s => s.key !== k)].slice(0, 24);
    write(CACHE, snapshots);
    lastSavedKey = k;
  }
  function updateColors() {
    const root = document.documentElement;
    for (const actor of ['human', 'ai']) {
      const color = palette[prefs[actor]];
      root.style.setProperty(`--nbg-${actor}`, color);
      root.style.setProperty(`--nbg-${actor}-soft`, color + '24');
      root.style.setProperty(`--nbg-${actor}-recent`, color + '52');
    }
    document.querySelectorAll('[data-nbg-color]').forEach(b => { const actor = b.dataset.nbgActor, name = b.dataset.nbgColor; b.setAttribute('aria-pressed', String(prefs[actor] === name)); b.disabled = (actor === 'ai' && prefs.human === name); });
  }
  function chooseColor(actor, name) {
    if (actor === 'ai' && name === prefs.human)
      return;
    prefs[actor] = name;
    if (prefs.human === prefs.ai)
      prefs.ai = Object.keys(palette).find(c => c !== prefs.human);
    write(PREF, prefs);
    updateColors();
    if (mode)
      paint();
  }
  function makeColors() {
    const section = document.createElement('section');
    section.className = 'nbg-ux-panel nbg-colors';
    section.innerHTML = '<h3>Make it yours</h3><p>Matched numbers stay visible, but are shaded and cannot be played again. A stronger shade shows each player’s latest match.</p>';
    for (const actor of ['human', 'ai']) {
      const group = document.createElement('div');
      group.className = 'nbg-color-group';
      group.dataset.nbgOpponent = actor === 'ai' ? 'yes' : 'no';
      const title = document.createElement('strong');
      title.textContent = actor === 'human' ? 'Your match color' : 'Opponent match color';
      group.append(title);
      const buttons = document.createElement('div');
      buttons.className = 'nbg-swatches';
      for (const [name, color] of Object.entries(palette)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.nbgColor = name;
        b.dataset.nbgActor = actor;
        b.style.setProperty('--swatch', color);
        b.textContent = name;
        b.setAttribute('aria-label', `${actor === 'human' ? 'Your' : 'Opponent'} color: ${name}`);
        b.onclick = () => chooseColor(actor, name);
        buttons.append(b);
      }
      group.append(buttons);
      section.append(group);
    }
    const preview = document.createElement('div');
    preview.className = 'nbg-color-preview';
    preview.innerHTML = '<span>4</span><span class="nbg-human">2</span><span class="nbg-human nbg-recent">8</span><span class="nbg-ai">5</span><span class="nbg-ai nbg-recent">5</span><span>9</span>';
    section.append(preview);
    return section;
  }
  // Practice examples are isolated from the live game and its scores.
  const examples = [
    { title: 'Equal numbers', desc: 'Select the two 4s. Equal numbers can be matched.', rows: [[4, 4, 1, 3, 6, 7, 9, 2, 5, 8]], pair: [[0, 0], [0, 1]] },
    { title: 'Add to ten', desc: 'Select 2 and 8. Different numbers can match when their sum is 10.', rows: [[2, 8, 1, 3, 4, 5, 6, 7, 9, 1]], pair: [[0, 0], [0, 1]] },
    { title: 'Across empty spaces', desc: 'Select the two 6s. Cleared spaces do not block a straight connection.', rows: [[6, null, null, 6, 1, 3, 4, 5, 7, 8]], pair: [[0, 0], [0, 3]] },
    { title: 'Diagonal connection', desc: 'Select the 3 in the first row and the 7 directly diagonally below it.', rows: [[3, 1, 4, 5, 6, 8, 9, 2, 5, 1], [2, 7, 4, 5, 6, 8, 9, 2, 5, 1]], pair: [[0, 0], [1, 1]] },
    { title: 'Wrap to the next row', desc: 'Select 9 at the end of the first row and 1 at the beginning of the next row. Reading-order connections can cross row boundaries.', rows: [[2, 3, 4, 5, 6, 7, 8, 2, 3, 9], [1, 4, 5, 6, 7, 8, 9, 2, 3, 4]], pair: [[0, 9], [1, 0]] },
    { title: 'Clear a row', desc: 'Only two active 5s remain. Match them to clear the row and earn a bonus.', rows: [[5, null, null, null, null, null, null, null, null, 5], [1, 2, 3, 4, 5, 6, 7, 8, 9, 1]], pair: [[0, 0], [0, 9]] }
  ];
  function makePractice() {
    const details = document.createElement('details');
    details.className = 'nbg-ux-panel nbg-practice';
    details.innerHTML = '<summary>Practice matching — interactive guide</summary><h3></h3><p class="nbg-lesson"></p><div class="nbg-practice-grid"></div><p class="nbg-practice-status" role="status" aria-live="polite"></p><div class="nbg-practice-controls"><button type="button" data-prev>Previous</button><button type="button" data-reset>Try again</button><button type="button" data-next>Next example</button></div><p>Each crossed empty cell earns 1 extra point. A cleared row earns 10 bonus points, and a cleared board earns 150. If no match remains, Add Numbers copies the remaining active numbers; it uses one of three shared additions in Versus AI and does not pass the turn.</p>';
    let step = 0, selected = null, finished = false;
    const grid = details.querySelector('.nbg-practice-grid'), status = details.querySelector('.nbg-practice-status');
    function draw() {
      const ex = examples[step];
      details.querySelector('h3').textContent = `${step + 1}/${examples.length} · ${ex.title}`;
      details.querySelector('.nbg-lesson').textContent = ex.desc;
      grid.replaceChildren();
      ex.rows.forEach((row, r) => row.forEach((v, c) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = v ?? '·'; const expected = ex.pair.some(p => p[0] === r && p[1] === c); b.disabled = v === null || finished; b.className = 'nbg-practice-cell' + (v === null ? ' nbg-practice-empty' : '') + (finished && expected ? ' nbg-human nbg-recent' : '') + (selected && selected[0] === r && selected[1] === c ? ' nbg-practice-selected' : ''); b.setAttribute('aria-label', `${v ?? 'Empty'}, row ${r + 1}, column ${c + 1}`); b.onclick = () => { if (!expected) {
        selected = null;
        status.textContent = 'Try the specific pair described above.';
        draw();
        return;
      } if (selected && selected[0] === r && selected[1] === c) {
        selected = null;
        status.textContent = 'Selection cleared.';
      }
      else if (selected) {
        finished = true;
        selected = null;
        status.textContent = step === 5 ? 'Correct! That row clears. In the game it disappears and awards a row bonus.' : 'Correct! Both numbers are now shaded and cannot be selected again.';
      }
      else {
        selected = [r, c];
        status.textContent = 'Now select the other number.';
      } draw(); }; grid.append(b); }));
      details.querySelector('[data-prev]').disabled = step === 0;
      details.querySelector('[data-next]').disabled = step === examples.length - 1;
    }
    function reset() { selected = null; finished = false; status.textContent = ''; draw(); }
    details.querySelector('[data-prev]').onclick = () => { step--; reset(); };
    details.querySelector('[data-next]').onclick = () => { step++; reset(); };
    details.querySelector('[data-reset]').onclick = reset;
    draw();
    return details;
  }
  const tutorial = $('tutorial-screen'), game = $('game-screen');
  if (!tutorial || !game || !$('board') || typeof removeCells !== 'function' || typeof renderBoard !== 'function' || typeof scheduleAITurn !== 'function') {
    console.warn('NumberBoardUX: incompatible game source; extension not installed.');
    return;
  }
  const intro = document.createElement('section');
  intro.className = 'nbg-ux-panel';
  intro.innerHTML = '<h3>What to expect</h3><p></p>';
  tutorial.insertBefore(intro, $('tutorial-content'));
  const tutorialColors = makeColors(), tutorialPractice = makePractice();
  tutorial.insertBefore(tutorialPractice, $('ai-strategy-panel') || $('tutorial-next').parentElement);
  tutorial.insertBefore(tutorialColors, $('tutorial-next').parentElement);
  const gameTools = document.createElement('details');
  gameTools.className = 'nbg-ux-panel';
  gameTools.innerHTML = '<summary>Colors & quick practice</summary>';
  const gameColors = makeColors(), gamePractice = makePractice();
  gameTools.append(gameColors, gamePractice);
  game.append(gameTools);
  const moves = document.createElement('section');
  moves.className = 'nbg-last-moves';
  moves.setAttribute('aria-label', 'Latest moves');
  moves.innerHTML = '<div class="nbg-move nbg-human"><strong>Your latest match</strong><span data-last="human">No match yet</span></div><div class="nbg-move nbg-ai"><strong>Opponent’s latest match</strong><span data-last="ai">No match yet</span></div>';
  $('board-scroll').insertAdjacentElement('afterend', moves);
  const legend = document.createElement('div');
  legend.className = 'nbg-legend';
  legend.innerHTML = '<span class="nbg-human">Your matches</span><span class="nbg-ai">Opponent matches</span><span>Shaded = already matched · Stronger shade = latest match</span>';
  $('board-scroll').insertAdjacentElement('beforebegin', legend);
  function configure(selectedMode) { intro.querySelector('p').textContent = modeCopy[selectedMode] || ''; tutorialPractice.hidden = selectedMode === 'target'; tutorialColors.hidden = selectedMode === 'target'; tutorialColors.querySelector('[data-nbg-opponent="yes"]').hidden = selectedMode !== 'ai'; tutorialColors.querySelector('.nbg-color-preview').classList.toggle('nbg-solo', selectedMode !== 'ai'); updateColors(); }
  for (const [id, m] of [['solo-button', 'solo'], ['ai-button', 'ai'], ['target-button', 'target']]) {
    $(id)?.addEventListener('click', () => configure(m), true);
    const span = $(id)?.querySelector('span');
    if (span)
      span.textContent = modeCopy[m];
  }
  $('help-tutorial')?.addEventListener('click', e => { if (mode === 'ai' && currentPlayer === 'ai' && !gameOver) {
    e.stopImmediatePropagation();
    return;
  } configure(mode); }, true);
  const select = $('ai-strategy');
  if (select) {
    for (const option of select.options) {
      const s = strategies[option.value];
      if (s)
        option.textContent = `${s[0]} — ${option.value === 'mctsReuse' ? 'MCTS with Tree Reuse' : option.value === 'mcts' ? 'MCTS' : option.value === 'minimax' ? 'Minimax' : 'Greedy'}`;
    }
    const describe = () => { const s = strategies[select.value]; if (s && $('ai-strategy-description'))
      $('ai-strategy-description').textContent = s[1]; };
    select.addEventListener('change', describe);
    $('ai-button')?.addEventListener('click', describe);
    describe();
  }
  // Browser lifecycle hooks: preserve the original functions and augment their behavior.
  const oldStart = startGame;
  startGame = function (selectedMode, tutorialComplete = false) { if (selectedMode === 'ai' && tutorialComplete && select && typeof AIController !== 'undefined' && !(typeof restoringSavedGame !== 'undefined' && restoringSavedGame))
    AIController.setStrategy(select.value); return oldStart.apply(this, arguments); };
  const oldReset = resetLevel;
  resetLevel = function () { const fresh = level === 1 && score === 0 && aiScore === 0; const result = oldReset.apply(this, arguments); if (fresh) {
    ownership = new WeakMap();
    latest = { human: null, ai: null };
    sequence = 0;
    lastSavedKey = null;
  } knownHistory = removedNumbers; removedNumbers.forEach(rowMeta); return result; };
  const oldRemove = removeCells;
  removeCells = function (cells) { if (mode === 'target')
    return oldRemove.apply(this, arguments); syncHistory(); const actor = mode === 'ai' && currentPlayer === 'ai' ? 'ai' : 'human'; const id = ++sequence; const values = cells.map(p => board[p.row][p.col]); for (const p of cells)
    rowMeta(removedNumbers[p.row])[p.col] = { actor, id }; const result = oldRemove.apply(this, arguments); knownHistory = removedNumbers; latest[actor] = { id, values, points: null, rows: result }; return result; };
  const oldMatch = applyMatch;
  applyMatch = function () { const actor = mode === 'ai' && currentPlayer === 'ai' ? 'ai' : 'human', before = actor === 'ai' ? aiScore : score; const result = oldMatch.apply(this, arguments); if (latest[actor])
    latest[actor].points = (actor === 'ai' ? aiScore : score) - before; return result; };
  // Decorate only cells already rendered as removed; the underlying board remains unchanged.
  function paint() {
    if (!mode)
      return;
    const target = mode === 'target';
    moves.hidden = target;
    legend.hidden = target;
    gameTools.hidden = target;
    gameColors.querySelector('[data-nbg-opponent="yes"]').hidden = mode !== 'ai';
    gameColors.querySelector('.nbg-color-preview').classList.toggle('nbg-solo', mode !== 'ai');
    moves.querySelector('.nbg-ai').hidden = mode !== 'ai';
    legend.querySelector('.nbg-ai').hidden = mode !== 'ai';
    if (target)
      return;
    syncHistory();
    const cells = $('board').children;
    board.forEach((row, r) => row.forEach((v, c) => { const b = cells[r * COLS + c]; if (!b)
      return; const meta = rowMeta(removedNumbers[r])[c]; b.classList.remove('nbg-human', 'nbg-ai', 'nbg-recent'); if (v === null && removedNumbers[r][c] !== null && meta && ['human', 'ai'].includes(meta.actor)) {
      b.classList.add('nbg-' + meta.actor);
      if (latest[meta.actor]?.id === meta.id)
        b.classList.add('nbg-recent');
      b.setAttribute('aria-label', `${removedNumbers[r][c]}, matched by ${meta.actor === 'human' ? 'you' : 'opponent'}, row ${r + 1}, column ${c + 1}`);
    } }));
    for (const actor of ['human', 'ai']) {
      const m = latest[actor];
      moves.querySelector(`[data-last="${actor}"]`).textContent = m ? `${m.values.join(' + ')} · ${m.points === null ? '' : `+${m.points} points`}${m.rows ? ` · ${m.rows} row${m.rows === 1 ? '' : 's'} cleared` : ''}` : 'No match recorded';
    }
    if (mode === 'ai') {
      const indicator = $('turn-indicator');
      indicator.style.color = gameOver ? '' : palette[prefs[currentPlayer === 'ai' ? 'ai' : 'human']];
      indicator.textContent = gameOver ? 'Game finished' : currentPlayer === 'ai' ? 'Opponent is thinking…' : 'Your turn — choose a match';
      if (currentPlayer === 'ai')
        $('add-button').disabled = true;
    }
    $('score').style.color = palette[prefs.human];
    $('ai-score').style.color = palette[prefs.ai];
  }
  const oldRender = renderBoard;
  renderBoard = function () { const result = oldRender.apply(this, arguments); paint(); remember(); return result; };
  // Existing AI handles matches. Only automate the forced Add Numbers case.
  const oldSchedule = scheduleAITurn;
  scheduleAITurn = function () { if (mode === 'ai' && currentPlayer === 'ai' && !gameOver && !animating && pendingAI === null && findLegalMatch() === null && additionsLeft > 0) {
    setMessage('Opponent is adding numbers…');
    pendingAI = setTimeout(() => { pendingAI = null; if (mode === 'ai' && currentPlayer === 'ai' && !gameOver && !animating && findLegalMatch() === null && additionsLeft > 0)
      addNumbers(); }, 450);
    return;
  } return oldSchedule.apply(this, arguments); };
  $('add-button')?.addEventListener('click', e => { if (mode === 'ai' && currentPlayer === 'ai') {
    e.preventDefault();
    e.stopImmediatePropagation();
  } }, true);
  updateColors();
  if (mode) {
    paint();
    remember();
    scheduleAITurn();
  }
  window.NumberBoardUX = { version: 1 };
})();
