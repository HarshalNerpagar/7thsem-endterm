(() => {
  const folders = {
    lexer: '02-lexer', cfg: '03-cfg', predictive: '04-predictive', 'automata-basics': '01-automata',
    bottomup: '05-bottom-up', tac: '06-ast-tac', turing: '07-turing', runtime: '08-runtime', optimization: '09-optimization',
    b01: 'b01-foundations', b02: 'b02-automata', b03: 'b03-lexer', b04: 'b04-cfg', b05: 'b05-predictive',
    phases: '10-phases', thompson: '11-thompson', scanner: '12-scanner', grammars: '13-grammars', llfull: '14-ll1-full',
  };
  const position = new URLSearchParams(location.search);
  const topic = position.get('topic');
  const folder = Object.hasOwn(folders, topic) ? folders[topic] : '';
  const warmup = topic === 'automata-basics';
  const practiceUrl = warmup ? '01-automata/topic.html?stage=practice' : null;
  const nextTopics = {
    lexer: ['cfg', 'Continue to CFG and PDA'], cfg: ['predictive', 'Continue to Predictive parsing'],
    predictive: ['bottomup', 'Continue to Bottom-up parsing'], bottomup: ['tac', 'Continue to AST, types and TAC'],
    tac: ['turing', 'Continue to Turing machines'], turing: ['runtime', 'Continue to Runtime and code generation'],
    runtime: ['optimization', 'Continue to Optimization'],
    b01: ['b02', 'Continue to DFA and NFA'], b02: ['b03', 'Continue to Lexical analysis'], b03: ['b04', 'Continue to CFG and PDA'], b04: ['b05', 'Continue to Predictive parsing'], b05: ['bottomup', 'Continue to Bottom-up parsing'],
  };
  const byId = id => document.getElementById(id);
  const validNumber = (value, limit) => {
    const number = Number(value);
    return Number.isInteger(number) && number >= 1 && number <= limit ? number : 1;
  };
  const stage = ['walkthrough', 'practice'].includes(position.get('stage')) ? position.get('stage') : 'watch';

  function url(where, extra = {}) {
    const params = new URLSearchParams({ topic, ...(where === 'watch' ? {} : { stage: where }), ...extra });
    return `course-topic.html?${params}`;
  }

  function read(key) {
    for (const area of ['sessionStorage', 'localStorage']) {
      try {
        const value = JSON.parse(window[area].getItem(key));
        if (value !== null) return value;
      } catch {}
    }
    return null;
  }

  function store(key, value) {
    const encoded = JSON.stringify(value);
    try {
      localStorage.setItem(key, encoded);
      try { sessionStorage.removeItem(key); } catch {}
    } catch {
      try { sessionStorage.setItem(key, encoded); }
      catch { return false; }
    }
    return true;
  }

  function roadmap(extra) {
    const params = new URLSearchParams({ lesson: topic, stage, ...extra });
    document.querySelectorAll('.roadmap-link').forEach(link => link.href = `../study.html?${params}`);
  }

  function markStage() {
    const tabs = { watch: 'watch-stage', walkthrough: 'walk-stage', practice: 'practice-stage' };
    Object.entries(tabs).forEach(([where, id]) => byId(id).href = url(where));
    if (warmup) {
      byId('watch-stage').href = '01-automata/topic.html';
      byId('practice-stage').href = practiceUrl;
    }
    byId(tabs[stage]).setAttribute('aria-current', 'step');
  }

  function showWatch(lesson) {
    const name = warmup ? 'basics' : 'lesson';
    const file = `${folder}/video/${name}.mp4`;
    byId('watch').hidden = false;
    byId('watch-title').textContent = lesson.title;
    byId('topic-video').poster = `${folder}/video/${name}.jpg`;
    byId('film-download').href = file;
    byId('watch-note').textContent = lesson.intro;
    byId('start-walkthrough').href = url('walkthrough', { step: 1 });
    roadmap();
    mountTopicVideo({
      source: file,
      chapters: lesson.chapters || [],
      storageKey: `compiler-design:${topic}:film-time`,
      parameters: position,
      walkthrough: url('walkthrough'),
      endedText: 'Next, work through the example one move at a time.',
    });
  }

  // ---- Walkthrough: setupWalk() binds everything once, renderStep(n) draws one step. ----
  const walk = { lesson: null, total: 0, number: 0, key: '', retry: null, predict: null, tries: 0, done: true };
  const plainClick = event => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const withRetry = extra => ({ ...extra, ...(walk.retry ? { q: walk.retry } : {}) });
  const stepUrl = n => url('walkthrough', withRetry({ step: n }));
  const predictKey = n => `${walk.key}:predict:${n}`;
  const boardItems = selector => Array.from(document.querySelectorAll(
    `#walk-board :is(${selector}), #walk-keep :is(${selector})`));

  function stepFromLocation() {
    const hashStep = new URLSearchParams(location.hash.slice(1)).get('step');
    const queryStep = new URLSearchParams(location.search).get('step');
    return validNumber(history.state?.step || hashStep || queryStep || read(walk.key), walk.total);
  }

  function setupWalk(lesson) {
    walk.lesson = lesson;
    walk.total = lesson.steps.length;
    walk.key = `compiler-design:${topic}:walk-step`;
    walk.retry = position.get('q');
    byId('walk').hidden = false;
    byId('outline').hidden = false;
    byId('walk-where').hidden = false;
    document.body.classList.add('walk-mode');
    if (walk.retry) byId('practice-stage').href = url('practice', { q: walk.retry });
    // Boards that hard-code dark-board colours (some SVGs) stay dark in the light theme.
    // Hex values inside var(--x, #fallback) do not count.
    let boards = lesson.steps.map(step => step.board || '').join('');
    for (let previous = ''; previous !== boards;) { previous = boards; boards = boards.replace(/var\([^()]*\)/g, ''); }
    byId('walk').classList.toggle('board-fixed-dark', /(?:fill|stroke)="#|style="[^"]*#[0-9a-f]{3}/i.test(boards));

    // Steps outline, grouped by film chapter, with the sources at the bottom.
    const chapters = lesson.chapters || [];
    const links = byId('outline-links');
    links.innerHTML = lesson.steps.map((item, index) => `
      ${chapters.filter(chapter => chapter.step === index + 1).map(chapter => `<p class="outline-group">${chapter.title}</p>`).join('')}
      <a class="outline-step" data-step="${index + 1}" href="${stepUrl(index + 1)}">
        <span class="outline-number">${index + 1}</span><span>${item.title}</span>
      </a>`).join('');
    links.append(byId('lesson-sources'));
    links.addEventListener('click', event => {
      const link = event.target.closest('a[data-step]');
      if (!link || !plainClick(event)) return;
      event.preventDefault();
      byId('outline').open = false;
      go(Number(link.dataset.step));
    });
    byId('outline').addEventListener('toggle', () => {
      if (byId('outline').open) links.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'nearest' });
    });
    document.addEventListener('click', event => {
      if (byId('outline').open && !byId('outline').contains(event.target)) byId('outline').open = false;
    });

    byId('previous-step').addEventListener('click', event => {
      if (walk.number > 1 && plainClick(event)) { event.preventDefault(); go(walk.number - 1); }
    });
    byId('next-step').addEventListener('click', event => {
      if (!walk.done) { event.preventDefault(); nudgePredict(); return; }
      if (walk.number < walk.total && plainClick(event)) { event.preventDefault(); go(walk.number + 1); }
    });

    const box = byId('walk-predict');
    box.addEventListener('click', event => {
      const option = event.target.closest('button[data-i]');
      if (option && !option.disabled) choose(Number(option.dataset.i));
      if (event.target.closest('.predict-show')) finish('skip');
    });
    box.addEventListener('submit', event => { event.preventDefault(); checkTyped(); });

    const full = byId('expand-lesson');
    full.hidden = !document.fullscreenEnabled;
    full.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', () => {
      full.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
    });

    document.addEventListener('keydown', onKey);
    window.addEventListener('popstate', () => renderStep(stepFromLocation()));

    const first = stepFromLocation();
    history.replaceState({ ...(history.state || {}), step: first }, '', location.href);
    renderStep(first, true);
  }

  function go(n) {
    if (n < 1 || n > walk.total) return;
    history.pushState({ step: n }, '', stepUrl(n));
    renderStep(n);
  }

  function renderStep(number, initial = false) {
    const lesson = walk.lesson;
    const step = lesson.steps[number - 1];
    walk.number = number;
    store(walk.key, number);
    if (number === walk.total) window.studyProgress?.complete(topic, true);
    roadmap(withRetry({ step: number }));

    byId('step-title').textContent = step.title;
    let chapter = null;
    (lesson.chapters || []).forEach(item => { if (item.step <= number && (!chapter || item.step >= chapter.step)) chapter = item; });
    byId('walk-chapter').textContent = chapter ? chapter.title : '';
    byId('step-progress-copy').textContent = `${number}/${walk.total}`;
    byId('step-progress-copy').setAttribute('aria-label', `Step ${number} of ${walk.total}`);

    // keep: carried forward from the latest step that sets it; '' clears it.
    let keep = '';
    for (let index = number - 1; index >= 0; index--) {
      if (lesson.steps[index].keep !== undefined && lesson.steps[index].keep !== null) { keep = lesson.steps[index].keep || ''; break; }
    }
    byId('walk-keep').hidden = !keep;
    byId('walk-keep').innerHTML = keep;

    const board = byId('walk-board');
    board.innerHTML = step.board;
    board.scrollTop = 0;
    board.scrollLeft = 0;
    byId('walk-caption').innerHTML = step.caption || '';
    const more = byId('walk-more');
    more.hidden = !step.more;
    more.open = false;
    more.querySelector('div').innerHTML = step.more || '';

    renderPredict(step, number);
    byId('previous-step').href = number === 1 ? byId('watch-stage').href : stepUrl(number - 1);
    updateNext();
    byId('walk-keys').hidden = number !== 1;
    byId('outline-links').querySelectorAll('a[data-step]').forEach(link => {
      if (Number(link.dataset.step) === number) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });

    if (!reduceMotion()) {
      const focus = board.querySelector('.is-focus, .active, [data-focus]');
      focus?.animate([{ opacity: .45, translate: '0 7px' }, { opacity: 1, translate: '0 0' }],
        { duration: 450, easing: 'ease-out' });
    }
    if (!initial && byId('walk').getBoundingClientRect().top < 0) byId('walk').scrollIntoView({ block: 'start' });
    byId('step-title').focus({ preventScroll: true });
  }

  function updateNext() {
    const next = byId('next-step');
    const last = walk.number === walk.total;
    if (!walk.done) {
      next.removeAttribute('href');
      next.setAttribute('role', 'link');
      next.setAttribute('aria-disabled', 'true');
      next.textContent = 'Answer to continue';
      return;
    }
    next.removeAttribute('aria-disabled');
    next.removeAttribute('role');
    next.href = !last ? stepUrl(walk.number + 1)
      : warmup ? '01-automata/topic.html?film=dfa' : url('practice', walk.retry ? { q: walk.retry } : {});
    next.textContent = !last ? 'Next' : warmup ? 'Watch the full DFA lesson' : walk.retry ? 'Return to practice' : 'Start practice';
  }

  // Show options in a stable shuffled order so the answer's position gives nothing away.
  // "All / None / Both / Neither of …" options stay last. Values keep the original index.
  function optionOrder(options, seed) {
    const index = options.map((_, i) => i);
    let h = 2166136261;
    for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = h || 1;
    const rand = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
    const pinned = index.filter(i => /^\s*(all|none|both|neither)\b/i.test(String(options[i]).replace(/<[^>]+>/g, '')));
    const free = index.filter(i => !pinned.includes(i));
    for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
    return free.concat(pinned);
  }

  // Optional in-step prediction. Options: { prompt, options, correct, explain, wrong: { index: reason } }.
  // Typed: { prompt, answer: 'r2' | ['r2', 'reduce 2'], explain, hint?, wrong?: { 'given': reason },
  //          ignoreCase? (default true), whitespace? ('tokens' | 'exact'; default ignores all spaces) }.
  // Next stays disabled until the predict is answered or "Show me" is used.
  // Stored per step as { first, tries, skipped }; an older { first } record still counts as answered.
  function renderPredict(step, number) {
    const box = byId('walk-predict');
    const p = step.predict;
    walk.predict = p || null;
    walk.tries = 0;
    walk.done = !p;
    box.hidden = !p;
    if (!p) { box.innerHTML = ''; return; }
    const typed = p.answer !== undefined && p.answer !== null;
    box.dataset.kind = typed ? 'typed' : 'options';
    box.innerHTML = `<p class="course-predict-tag">Predict before you move on</p>
      <p class="course-predict-prompt" id="predict-prompt">${p.prompt}</p>
      ${typed ? `<form class="course-predict-typed" autocomplete="off">
          <label class="visually-hidden" for="predict-input">Your answer</label>
          <input id="predict-input" type="text" spellcheck="false" autocapitalize="off" maxlength="200" aria-describedby="predict-prompt">
          <button type="submit" class="predict-check">Check</button></form>`
        : `<div class="course-predict-options" role="group" aria-labelledby="predict-prompt">${optionOrder(p.options, `${topic}:p:${number}`).map((index, position) =>
          `<button type="button" data-i="${index}">${position < 4 ? `<span class="option-key" aria-hidden="true">${position + 1}</span>` : ''}<span>${p.options[index]}</span></button>`).join('')}</div>`}
      <p class="course-predict-feedback" role="status"></p>
      <button type="button" class="predict-show">Show me</button>`;
    const saved = read(predictKey(number));
    if (saved && typeof saved === 'object') finish(saved.skipped ? 'saved-skip' : 'saved');
  }

  function feedbackBox() { return byId('walk-predict').querySelector('.course-predict-feedback'); }

  function choose(index) {
    const p = walk.predict;
    if (!p || walk.done || !p.options) return;
    const button = byId('walk-predict').querySelector(`[data-i="${index}"]`);
    if (!button || button.disabled) return;
    walk.tries++;
    if (index === p.correct) { finish('correct'); return; }
    button.dataset.grade = 'review';
    button.disabled = true;
    const feedback = feedbackBox();
    feedback.dataset.grade = 'review';
    feedback.innerHTML = `<strong>Not this one.</strong> ${p.wrong?.[index] || 'Look again at the marked part of the board.'} Try another option.`;
    point(String(index));
    byId('walk-predict').querySelector('button[data-i]:not(:disabled)')?.focus({ preventScroll: true });
  }

  // Typed answers: case, spaces and spacing around { } , are ignored; {a, b} matches {b,a}.
  function canonical(text, p) {
    let value = String(text).trim();
    if (p.ignoreCase !== false) value = value.toLowerCase();
    value = value.replace(/\s*([{},])\s*/g, '$1');
    const set = value.match(/^\{(.*)\}$/);
    if (set && !/[{}]/.test(set[1])) value = `{${[...new Set(set[1].split(','))].filter(Boolean).sort().join(',')}}`;
    return value;
  }

  function typedMatches(p, given, accepted) {
    const list = Array.isArray(accepted) ? accepted : [accepted];
    return score({ correct: list.map(answer => canonical(answer, p)), whitespace: p.whitespace, ignoreCase: p.ignoreCase !== false },
      canonical(given, p));
  }

  function checkTyped() {
    const p = walk.predict;
    if (!p || walk.done) return;
    const input = byId('predict-input');
    const feedback = feedbackBox();
    if (!input.value.trim()) {
      feedback.dataset.grade = 'review';
      feedback.textContent = 'Type an answer first, or choose Show me.';
      input.focus();
      return;
    }
    walk.tries++;
    if (typedMatches(p, input.value, p.answer)) { finish('correct'); return; }
    const reason = Object.entries(p.wrong || {}).find(([given]) => typedMatches(p, input.value, given))?.[1];
    feedback.dataset.grade = 'review';
    feedback.innerHTML = `<strong>Not yet.</strong> ${reason || p.hint || 'Check the marked part of the board.'} Try again.`;
    point(null);
    input.select();
  }

  // Pulse the deciding board item: [data-why~="i"], else .is-evidence, else the focus item.
  function point(why) {
    boardItems('.is-pointed').forEach(item => item.classList.remove('is-pointed'));
    let targets = why === null ? [] : boardItems(`[data-why~="${CSS.escape(why)}"]`);
    if (!targets.length) targets = boardItems('.is-evidence');
    if (!targets.length) targets = boardItems('.is-focus, .active');
    targets.forEach(item => { void item.offsetWidth; item.classList.add('is-pointed'); });
    targets[0]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function finish(kind) {
    const p = walk.predict;
    if (!p) return;
    const box = byId('walk-predict');
    const fresh = kind === 'correct' || kind === 'skip';
    walk.done = true;
    const typed = box.dataset.kind === 'typed';
    const accepted = typed ? (Array.isArray(p.answer) ? p.answer : [p.answer]) : [];
    if (typed) {
      const input = byId('predict-input');
      if (kind !== 'correct') input.value = accepted[0];
      input.disabled = true;
      input.dataset.grade = 'correct';
      box.querySelector('.predict-check').disabled = true;
    } else {
      box.querySelectorAll('button[data-i]').forEach(button => { button.disabled = true; });
      box.querySelector(`[data-i="${p.correct}"]`)?.setAttribute('data-grade', 'correct');
    }
    box.querySelector('.predict-show').hidden = true;
    const lead = { correct: walk.tries <= 1 ? 'Yes.' : 'Now you have it.', skip: 'Here is the answer.',
      saved: 'Answered before.', 'saved-skip': 'Shown before.' }[kind];
    const feedback = feedbackBox();
    feedback.dataset.grade = 'correct';
    feedback.innerHTML = `<strong>${lead}</strong> ${typed && kind !== 'correct' ? `Answer: <code>${accepted[0]}</code>. ` : ''}${p.explain || ''}`;
    boardItems('.is-pointed').forEach(item => item.classList.remove('is-pointed'));
    boardItems('.is-hidden').forEach(item => {
      item.classList.remove('is-hidden');
      if (fresh) item.classList.add('is-new');
    });
    if (fresh) store(predictKey(walk.number), { first: kind === 'correct' && walk.tries === 1, tries: walk.tries, skipped: kind === 'skip' });
    updateNext();
    if (fresh) byId('next-step').focus({ preventScroll: true });
  }

  function nudgePredict() {
    byId('walk-status').textContent = 'Answer the question first, or choose Show me.';
    const box = byId('walk-predict');
    box.scrollIntoView({ block: 'nearest' });
    (box.querySelector('#predict-input:not(:disabled), button[data-i]:not(:disabled)'))?.focus({ preventScroll: true });
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await byId('topic-main').requestFullscreen();
    } catch { byId('walk-status').textContent = 'Full screen is unavailable in this window.'; }
  }

  function onKey(event) {
    if (byId('walk').hidden || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    const outline = byId('outline');
    const key = event.key;
    if (key === 'ArrowRight') { event.preventDefault(); byId('next-step').click(); }
    else if (key === 'ArrowLeft') { event.preventDefault(); byId('previous-step').click(); }
    else if (/^[1-4]$/.test(key) && walk.predict?.options && !walk.done) {
      const button = byId('walk-predict').querySelectorAll('button[data-i]')[Number(key) - 1];
      if (button) { event.preventDefault(); choose(Number(button.dataset.i)); }
    }
    else if (key === 's' || key === 'S') {
      event.preventDefault();
      outline.open = !outline.open;
      if (outline.open) byId('outline-links').querySelector('[aria-current="step"]')?.focus({ preventScroll: true });
    } else if (key === 'f' || key === 'F') { if (document.fullscreenEnabled) { event.preventDefault(); toggleFullscreen(); } }
    else if (key === 'Escape' && outline.open) { outline.open = false; outline.querySelector('summary').focus(); }
  }

  function score(check, value) {
    if (check.options) {
      const expected = Array.isArray(check.correct) ? check.correct : [check.correct];
      const given = Array.isArray(value) ? value : [value];
      return given.length === expected.length && expected.every(index => given.includes(index));
    }
    const normalize = text => {
      const trimmed = String(text).trim();
      const spaced = check.whitespace === 'exact' ? trimmed
        : check.whitespace === 'tokens' ? trimmed.replace(/\s+/g, ' ') : trimmed.replace(/\s+/g, '');
      return check.ignoreCase ? spaced.toLowerCase() : spaced;
    };
    const possible = Array.isArray(check.correct) ? check.correct : [check.correct];
    return possible.some(answer => normalize(answer) === normalize(value));
  }

  function summary(lesson) {
    return lesson.checks.map((check, index) => {
      const attempt = read(`compiler-design:${topic}:check:${index + 1}`) || {};
      const checked = attempt.answer !== undefined;
      return { check, attempt, checked, correct: checked && score(check, attempt.answer) };
    });
  }

  function publish(lesson) {
    const items = summary(lesson);
    const earned = items.filter(item => item.correct).length;
    const checked = items.filter(item => item.checked).length;
    window.studyProgress.record(topic, earned, checked, items.length);
    return { items, earned, checked };
  }

  function report(lesson, root) {
    roadmap({ report: 1 });
    const { items, earned, checked } = publish(lesson);
    const unaided = items.filter(item => item.correct && !item.attempt.assisted).length;
    const weaknesses = items.filter(item => item.checked && !item.correct);
    root.innerHTML = `
      <header class="step-header course-result-top"><h1 tabindex="-1">Practice results</h1>
        ${nextTopics[topic] ? `<a class="study-button" href="course-topic.html?topic=${nextTopics[topic][0]}">${nextTopics[topic][1]}</a>` : ''}
      </header>
      <div class="course-score"><strong>${checked ? earned : '—'} / ${items.length} points</strong>
        <p>${checked} of ${items.length} checked · ${unaided} correct unaided · ${earned - unaided} correct after help</p>
        ${weaknesses.length ? `<p>Review next · ${weaknesses.slice(0, 3).map(item => `<a href="${url('walkthrough', { step: item.check.step, q: items.indexOf(item) + 1 })}">${item.check.skill}</a>`).join(' · ')}</p>` : ''}
      </div>
      <div class="course-skill-grid">${items.map(({ check, checked, correct, attempt }, index) => `
        <article class="course-skill" data-grade="${checked ? correct ? 'correct' : 'review' : 'unchecked'}">
          <h2>${check.skill}</h2><p><strong>${checked ? correct ? '1 / 1' : '0 / 1' : 'Unchecked'}</strong></p>
          ${attempt.draft !== undefined && JSON.stringify(attempt.draft) !== JSON.stringify(attempt.answer) ? '<p>Draft waiting to be checked</p>' : ''}
          ${checked && !correct ? `<p>${check.feedback}</p>` : ''}
          <a href="${url('walkthrough', { step: check.step, q: index + 1 })}">Review step ${check.step}</a>
          <a href="${url('practice', { q: index + 1 })}">${checked ? 'Retry' : 'Try question'}</a>
        </article>`).join('')}</div>
      <details class="course-paper"><summary>Paper practice</summary>
        <div>${lesson.paper?.prompt || ''}</div>
        <details><summary>Check the written solution</summary><div>${lesson.paper?.solution || ''}</div></details>
      </details>`;
    root.querySelector('h1').focus({ preventScroll: true });
  }

  function showPractice(lesson) {
    const root = byId('practice');
    root.hidden = false;
    if (position.get('report') === '1') { report(lesson, root); return; }
    const number = validNumber(position.get('q'), lesson.checks.length);
    const check = lesson.checks[number - 1];
    const key = `compiler-design:${topic}:check:${number}`;
    const attempt = read(key) || {};
    const last = number === lesson.checks.length;
    const multiple = Array.isArray(check.correct);
    roadmap({ q: number });
    root.innerHTML = `<header class="step-header"><p class="step-tag">Question ${number} of ${lesson.checks.length}</p>
      <h1>${check.skill}</h1></header>
      <form class="course-question" autocomplete="off">
        <fieldset><legend>${check.prompt}</legend>
          ${check.options ? optionOrder(check.options, `${topic}:q:${number}`).map(index =>
            `<label class="course-choice"><input name="answer" type="${multiple ? 'checkbox' : 'radio'}" value="${index}"><span>${check.options[index]}</span></label>`).join('')
            : '<label class="course-text-answer">Your answer <input name="answer" type="text" spellcheck="false" maxlength="200"></label>'}
        </fieldset>
        ${check.help ? `<details class="course-help"><summary>Show a hint</summary><div>${check.help}</div></details>` : ''}
        <div class="course-practice-actions">
          <button class="study-button" type="submit">Check answer</button>
          ${last ? '<button class="secondary" type="submit" value="report">Check and see results</button>' : ''}
        </div>
        <p class="course-feedback" role="status"></p>
      </form>
      <nav class="course-question-nav" aria-label="Practice questions">
        ${number > 1 ? `<a href="${url('practice', { q: number - 1 })}">Previous question</a>` : ''}
        <a href="${url('walkthrough', { step: check.step, q: number })}">Review the move</a>
        <a href="${url('practice', { report: 1 })}">See results</a>
        ${!last ? `<a class="secondary" href="${url('practice', { q: number + 1 })}">Next question</a>` : ''}
      </nav>`;
    const form = root.querySelector('form');
    const feedback = root.querySelector('.course-feedback');
    const inputs = Array.from(form.querySelectorAll('[name="answer"]'));
    const hint = form.querySelector('details');
    const restored = attempt.draft ?? attempt.answer;
    if (check.options) inputs.forEach(input => {
      input.checked = (Array.isArray(restored) ? restored : [restored]).includes(Number(input.value));
    });
    else inputs[0].value = typeof restored === 'string' ? restored : '';
    const showFeedback = answer => {
      const correct = score(check, answer);
      feedback.dataset.grade = correct ? 'correct' : 'review';
      feedback.innerHTML = `<strong>${correct ? 'Correct.' : 'Review this move.'}</strong> ${check.feedback}`;
    };
    if (attempt.answer !== undefined && JSON.stringify(restored) === JSON.stringify(attempt.answer)) showFeedback(attempt.answer);
    function readAnswer() {
      const selected = inputs.filter(input => input.checked).map(input => Number(input.value));
      return check.options ? multiple ? selected : selected[0] : inputs[0].value.trim();
    }
    form.addEventListener('input', () => {
      attempt.draft = readAnswer();
      feedback.textContent = '';
      delete feedback.dataset.grade;
      store(key, attempt);
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const answer = readAnswer();
      if (answer === undefined || answer === '' || (Array.isArray(answer) && !answer.length)) {
        feedback.textContent = 'Enter an answer before checking.';
        inputs[0].focus();
        return;
      }
      attempt.assisted = Boolean(hint?.open || attempt.sawHint ||
        (attempt.answer !== undefined && (attempt.assisted || JSON.stringify(attempt.answer) !== JSON.stringify(answer))));
      attempt.answer = answer;
      delete attempt.draft;
      const saved = store(key, attempt);
      showFeedback(answer);
      if (saved) {
        publish(lesson);
        if (event.submitter?.value === 'report') location.href = url('practice', { report: 1 });
      } else {
        feedback.append(' Browser storage is unavailable, so this check cannot appear in the saved report.');
      }
    });
    if (hint) hint.addEventListener('toggle', () => {
      if (hint.open) {
        attempt.sawHint = true;
        store(key, attempt);
      }
    });
  }

  // Theme toggle: System -> Light -> Dark, stored as study:theme (shared with the hub).
  function setupTheme() {
    const button = byId('theme-toggle');
    if (!button || !window.studyTheme) return;
    const order = ['system', 'light', 'dark'];
    const names = { system: 'System', light: 'Light', dark: 'Dark' };
    let fallback = 'system';
    const current = () => {
      try { const mode = localStorage.getItem('study:theme'); return order.includes(mode) ? mode : 'system'; }
      catch { return fallback; }
    };
    const label = () => {
      const mode = current();
      const next = order[(order.indexOf(mode) + 1) % order.length];
      button.textContent = `Theme: ${names[mode]}`;
      button.setAttribute('aria-label', `Colour theme: ${names[mode]}. Switch to ${names[next]}.`);
    };
    button.addEventListener('click', () => {
      const next = order[(order.indexOf(current()) + 1) % order.length];
      fallback = next;
      let saved = false;
      try { localStorage.setItem('study:theme', next); saved = localStorage.getItem('study:theme') === next; } catch {}
      if (saved) window.studyTheme.apply();
      else {
        const root = document.documentElement;
        if (next === 'system') root.removeAttribute('data-theme'); else root.dataset.theme = next;
        root.dataset.scheme = next === 'system' ? (window.studyTheme.query.matches ? 'dark' : 'light') : next;
      }
      label();
    });
    window.addEventListener('storage', event => {
      if (event.key === 'study:theme') { window.studyTheme.apply(); label(); }
    });
    label();
  }
  setupTheme();

  if (!folder) {
    byId('load-note').textContent = 'Choose a topic from the study roadmap.';
    return;
  }
  const script = document.createElement('script');
  script.src = `${folder}/${warmup ? 'basics-lesson' : 'lesson'}.js`;
  script.addEventListener('load', () => {
    const lesson = window.courseLesson;
    if (!lesson) { byId('load-note').textContent = 'The topic material could not be opened.'; return; }
    byId('load-note').hidden = true;
    document.title = `${lesson.title} · Compiler Design`;
    markStage();
    if (stage === 'watch') showWatch(lesson);
    else if (stage === 'walkthrough') setupWalk(lesson);
    else if (warmup) { location.replace(practiceUrl); return; }
    else showPractice(lesson);
    if (lesson.sources?.length) {
      byId('lesson-sources').hidden = false;
      lesson.sources.forEach(({name, detail}) => {
        const item = document.createElement('li');
        const label = document.createElement('strong');
        label.textContent = name;
        item.append(label, ` · ${detail}`);
        byId('source-list').append(item);
      });
    }
  });
  script.addEventListener('error', () => { byId('load-note').textContent = 'The topic file could not be opened.'; });
  document.head.append(script);
})();
