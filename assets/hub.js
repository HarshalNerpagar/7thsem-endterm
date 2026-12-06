// Study hub: multi-subject dashboard, notes reader, revision sheets and quiz.
// One page (index.html) so progress stays together on file:// in every browser.
(() => {
  'use strict';

  const SUBJECTS = {};
  const NOTES = {};          // NOTES[subject][slug] = {title, html, sections, revision}
  const loaded = {};         // subject id -> Promise
  window.QUIZ_BANK = window.QUIZ_BANK || [];
  window.registerSubject = (s) => { SUBJECTS[s.id] = s; };
  window.registerNotes = (subject, slug, data) => { (NOTES[subject] ||= {})[slug] = data; };

  const app = document.getElementById('app');
  const tabs = document.getElementById('subject-tabs');
  const nav = document.getElementById('hub-nav');

  // ---------- helpers ----------
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const slugify = (t) => String(t).replace(/<[^>]+>/g, '').toLowerCase()
    .replace(/[^\p{L}\p{N}_\s-]/gu, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
  const pct = (n, d) => (d ? Math.round((100 * n) / d) : 0);
  const loadScript = (src) => new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = src; s.onload = () => resolve(true); s.onerror = () => resolve(false);
    document.head.append(s);
  });
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- storage ----------
  const memory = {};
  function storeKey(id) { return `study-hub:${id}:v1`; }
  function state(id) {
    if (memory[id]) return memory[id];
    let s = null;
    try { s = JSON.parse(localStorage.getItem(storeKey(id))); } catch {}
    memory[id] = Object.assign({ read: {}, answers: {}, examDate: '' }, s || {});
    return memory[id];
  }
  function save(id) { try { localStorage.setItem(storeKey(id), JSON.stringify(memory[id])); } catch {} }
  function legacy(subject) {
    try { return JSON.parse(localStorage.getItem(subject.legacyProgressKey)) || {}; } catch { return {}; }
  }

  // ---------- loading ----------
  async function loadSubject(id) {
    if (loaded[id]) return loaded[id];
    loaded[id] = (async () => {
      const s = SUBJECTS[id];
      const base = `subjects/${id}/`;
      const files = [];
      for (const b of s.blocks) files.push(base + `notes/${b.slug}.js`, base + `quiz/${b.slug}.js`);
      if (s.pastPapers) files.push(base + `notes/${s.pastPapers}.js`);
      await Promise.all(files.map(loadScript));
    })();
    return loaded[id];
  }

  // ---------- analytics ----------
  function questions(subject) { return window.QUIZ_BANK.filter((q) => q.id.startsWith(subject.quizPrefix + '-')); }

  function topicStats(subject) {
    const st = state(subject.id);
    const qs = questions(subject);
    const map = new Map();
    for (const b of subject.blocks) for (const t of b.topics) map.set(b.id + '|' + t, { block: b, topic: t, total: 0, tried: 0, right: 0, confidentWrong: 0 });
    for (const q of qs) {
      const k = q.block + '|' + q.topic;
      if (!map.has(k)) continue;
      const row = map.get(k); row.total++;
      const a = st.answers[q.id];
      if (a) { row.tried++; if (a.first) row.right++; else if (a.conf === 'sure') row.confidentWrong++; }
    }
    const lg = legacy(subject);
    for (const row of map.values()) {
      row.read = Boolean(st.read[row.block.slug]) || row.block.lessons.some((l) => l.legacy && lg.completed?.[l.legacy]);
      row.acc = row.tried ? row.right / row.tried : null;
      row.status = row.tried ? (row.acc >= 0.7 ? 'ok' : 'weak') : row.read ? 'read' : 'none';
    }
    return [...map.values()];
  }

  function blockStats(subject, block, topics) {
    const st = state(subject.id);
    const qs = questions(subject).filter((q) => q.block === block.id);
    const tried = qs.filter((q) => st.answers[q.id]);
    const right = tried.filter((q) => st.answers[q.id].first);
    const lg = legacy(subject);
    const lessonsDone = block.lessons.filter((l) => l.legacy && lg.completed?.[l.legacy]).length;
    return {
      read: Boolean(st.read[block.slug]), total: qs.length, tried: tried.length, right: right.length,
      hasNotes: Boolean(NOTES[subject.id]?.[block.slug]), lessonsDone,
      topics: topics.filter((t) => t.block === block),
    };
  }

  // ---------- chrome ----------
  function renderTabs(active) {
    tabs.innerHTML = window.SUBJECT_IDS.filter((id) => SUBJECTS[id]).map((id) =>
      `<a href="#/${id}" ${id === active ? 'aria-current="page"' : ''}>${esc(SUBJECTS[id].title)}</a>`).join('') +
      '<button type="button" id="add-subject">+ Add subject</button>';
    document.getElementById('add-subject').onclick = () => document.getElementById('add-dialog').showModal();
  }
  function renderNav(subject, view, arg) {
    // [path, label, is-current]
    const items = [
      ['', 'Dashboard', view === 'dash'],
      ['revise/full', 'Notes', view === 'notes' || (view === 'revise' && arg === 'full')],
      ['revise/day', 'Revise', (view === 'revise' && arg !== 'full') || view === 'order'],
      ['papers', 'Past papers', view === 'papers'],
      ['quiz/mixed', 'Practice', view === 'quiz'],
    ];
    nav.innerHTML = items.map(([path, label, current]) =>
      `<a href="#/${subject.id}${path ? '/' + path : ''}"${current ? ' aria-current="page"' : ''}>${label}</a>`).join('')
      + '<a href="grammar-lab.html">Grammar lab ↗</a>';
  }

  // ---------- theme (shared key with the lesson player) ----------
  const THEME_KEY = 'study:theme';
  const THEMES = ['system', 'light', 'dark'];
  const THEME_LABEL = { system: 'System', light: 'Light', dark: 'Dark' };
  function currentTheme() {
    let t = null;
    try { t = localStorage.getItem(THEME_KEY); } catch {}
    return THEMES.includes(t) ? t : 'system';
  }
  function applyTheme(t) {
    if (t === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const nextT = THEMES[(THEMES.indexOf(t) + 1) % THEMES.length];
    btn.textContent = `Theme: ${THEME_LABEL[t]}`;
    btn.setAttribute('aria-label', `Colour theme: ${THEME_LABEL[t]}. Switch to ${THEME_LABEL[nextT]}.`);
  }
  function setupTheme() {
    const btn = document.getElementById('theme-toggle');
    applyTheme(currentTheme());
    if (!btn) return;
    btn.addEventListener('click', () => {
      const t = THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length];
      try { localStorage.setItem(THEME_KEY, t); } catch {}
      applyTheme(t);
    });
  }
  setupTheme();

  // ---------- dashboard ----------
  const PRIORITY_ORDER = { top: 0, high: 1, core: 2 };
  const PRIORITY_LABEL = { top: 'Top marks', high: 'High', core: 'Core' };

  function daysLeft(date) {
    if (!date) return null;
    const ms = new Date(date + 'T09:00:00') - new Date();
    return Math.ceil(ms / 86400000);
  }

  function nextStep(subject, topics) {
    const ordered = subject.recommendedOrder
      ? subject.recommendedOrder.map((o) => subject.blocks.find((b) => b.id === o.block)).filter(Boolean)
      : [...subject.blocks].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.id.localeCompare(b.id));
    const st = state(subject.id);
    const confident = topics.filter((t) => t.confidentWrong).sort((a, b) => b.confidentWrong - a.confidentWrong)[0];
    if (confident) return { title: `Fix a confident mistake: ${confident.topic}`, why: 'You were sure and still got it wrong. That gap costs marks quietly, so it comes first.', href: `#/${subject.id}/notes/${confident.block.slug}/${slugify(confident.topic)}`, cta: 'Re-read that topic', also: `#/${subject.id}/quiz/weak` };
    const lg = legacy(subject);
    const walked = (b) => b.lessons.some((l) => l.legacy && lg.completed?.[l.legacy]);
    for (const b of ordered) {
      if (!NOTES[subject.id]?.[b.slug]) continue;
      if (!st.read[b.slug] && !walked(b)) return { kind: 'read', block: b, title: `Read: ${b.title}`, why: b.evidence, href: `#/${subject.id}/notes/${b.slug}`, cta: 'Open the notes' };
      const qs = questions(subject).filter((q) => q.block === b.id);
      if (qs.length && !qs.some((q) => st.answers[q.id])) return { title: `Practise: ${b.title}`, why: 'You have studied it. Check it sticks before moving on.', href: `#/${subject.id}/quiz/block-${b.id}`, cta: 'Start practice' };
    }
    const weak = topics.filter((t) => t.status === 'weak');
    if (weak.length) return { title: 'Work through your weak topics', why: `${weak.length} topic${weak.length > 1 ? 's are' : ' is'} below 70%.`, href: `#/${subject.id}/quiz/weak`, cta: 'Practise weak topics' };
    return { title: 'Do a timed past paper', why: 'Everything is read and practised. Write a full answer on paper, the way the exam marks it.', href: `#/${subject.id}/papers`, cta: 'Open past papers' };
  }

  // Primary target for the "Do this now" card: the block's walkthrough when it has one.
  function walkthroughHref(block) {
    const href = block?.lessons?.[0]?.href;
    if (!href) return null;
    return /course-topic\.html\?/.test(href) && !/[?&]stage=/.test(href) ? href + '&stage=walkthrough' : href;
  }

  function renderDashboard(subject) {
    const st = state(subject.id);
    const topics = topicStats(subject);
    const covered = topics.filter((t) => t.read || t.tried).length;
    const practised = topics.filter((t) => t.tried).length;
    const mastered = topics.filter((t) => t.status === 'ok').length;
    const days = daysLeft(st.examDate);
    const step = nextStep(subject, topics);
    const weak = topics.filter((t) => t.status === 'weak' || t.confidentWrong)
      .sort((a, b) => (b.confidentWrong - a.confidentWrong) || (a.acc - b.acc)).slice(0, 8);

    // Reading a block's notes is the default step; when the block has a walkthrough, open that first.
    let primary = { href: step.href, label: step.cta };
    let secondary = step.also ? { href: step.also, label: 'Practise weak topics' } : null;
    const walk = step.kind === 'read' ? walkthroughHref(step.block) : null;
    if (walk) { primary = { href: walk, label: 'Open the walkthrough' }; secondary = { href: step.href, label: 'Read the notes' }; }

    const countdown = days === null ? 'Exam date'
      : days > 0 ? `<strong>${days} day${days === 1 ? '' : 's'}</strong> to the exam`
      : days === 0 ? '<strong>Exam day.</strong> Use the 30-minute sheet' : 'Exam date passed';

    app.innerHTML = `
      <section class="do-now" aria-labelledby="do-now-title">
        <div class="do-now-head">
          <span class="label">Do this now</span>
          <span class="countdown">${countdown}
            <label><span class="visually-hidden">Exam date</span><input type="date" id="exam-date" value="${esc(st.examDate)}"></label></span>
        </div>
        <h1 id="do-now-title">${esc(step.title)}</h1>
        <p class="why">${esc(step.why)}</p>
        <div class="actions">
          <a class="btn" href="${esc(primary.href)}">${esc(primary.label)}</a>
          ${secondary ? `<a class="btn ghost" href="${esc(secondary.href)}">${esc(secondary.label)}</a>` : ''}
        </div>
        <p class="summary-line">${esc(subject.title)} · ${covered}/${topics.length} topics covered · ${practised} practised · ${mastered} mastered</p>
      </section>

      <section class="section" aria-labelledby="weak-title">
        <div class="section-head"><h2 id="weak-title">Weak topics</h2>
          ${weak.length ? `<a class="btn ghost sm" href="#/${subject.id}/quiz/weak">Practise weak topics</a>` : ''}</div>
        ${weak.length ? `<ul class="weak-list">${weak.map((t) => `<li><span><a href="#/${subject.id}/notes/${t.block.slug}/${slugify(t.topic)}">${esc(t.topic)}</a>${t.confidentWrong ? '<span class="flag">sure but wrong</span>' : ''}</span><span class="pct">${Math.round(100 * t.acc)}%</span></li>`).join('')}</ul>`
          : '<p class="muted small">None yet. Topics show up here once you score below 70% on them, with “sure but wrong” answers first.</p>'}
      </section>

      <section class="section" aria-labelledby="blocks-title">
        <div class="section-head">
          <h2 id="blocks-title">Syllabus blocks</h2>
          <span class="legend"><span><i></i>not started</span><span><i class="read"></i>read</span><span><i class="ok"></i>70%+</span><span><i class="weak"></i>weak</span></span>
        </div>
        <ol class="blocks">${subject.blocks.map((b) => blockRow(subject, b, topics)).join('')}</ol>
      </section>

      <section class="section" aria-labelledby="time-title">
        <div class="section-head"><h2 id="time-title">Revise by time left</h2><span class="muted small">Each sheet is cut from the same chapters.</span></div>
        <div class="tiers">
          ${subject.recommendedOrder ? tier(subject, 'order', 'Best order', 'Blocks in the order that earns the most marks, each needing only what came before') : ''}
          ${tier(subject, 'revise/full', 'Full', 'All chapters, concepts and worked examples')}
          ${tier(subject, 'revise/day', '1 day', 'Every definition and recipe with a mini example')}
          ${tier(subject, 'revise/hours', '2 hours', 'What earns the most marks, plus top traps')}
          ${tier(subject, 'revise/minutes', '30 min', 'The lines to read in the exam-hall queue')}
          ${tier(subject, 'papers', 'Papers', 'Every past question, solved her way')}
        </div>
      </section>`;

    document.getElementById('exam-date').addEventListener('change', (e) => { st.examDate = e.target.value; save(subject.id); renderDashboard(subject); });
  }

  function tier(subject, path, time, what) {
    return `<a class="tier" href="#/${subject.id}/${path}"><span class="time">${time}</span><span class="what">${what}</span></a>`;
  }
  function blockRow(subject, b, topics) {
    const s = blockStats(subject, b, topics);
    const heat = s.topics.map((t) => `<i class="${t.status === 'none' ? '' : t.status}" title="${esc(t.topic)}${t.tried ? ` · ${t.right}/${t.tried}` : ''}"></i>`).join('');
    const lg = legacy(subject);
    const lessons = b.lessons.filter((l) => !/^Old /.test(l.label || '')).map((l) => {
      const sc = l.legacy && lg.scores?.[l.legacy];
      const done = l.legacy && (lg.completed?.[l.legacy] || (sc && sc.checked === sc.possible));
      const tip = l.title + (sc ? ` · practice ${sc.earned}/${sc.possible}` : '');
      return `<a class="btn ghost sm" href="${esc(l.href)}" title="${esc(tip)}">${esc(l.label || 'Lesson')}${done ? ' ✓' : ''}</a>`;
    }).join('');
    return `<li class="block">
      <span class="num">${b.id}</span>
      <div><h3>${esc(b.title)}<span class="badge ${b.priority}">${PRIORITY_LABEL[b.priority]}</span></h3><p class="evidence">${esc(b.evidence)}</p></div>
      <div class="heat-wrap"><div class="heat" aria-label="${s.topics.length} topics">${heat}</div>
        <p class="stats">${s.read ? 'Notes read ✓' : 'Notes not read'} · ${s.tried}/${s.total} questions · ${s.tried ? pct(s.right, s.tried) + '% right' : '—'}</p></div>
      <div class="actions">
        ${s.hasNotes ? `<a class="btn ghost sm" href="#/${subject.id}/notes/${b.slug}">Notes</a>` : '<span class="muted small">Notes coming</span>'}
        ${s.total ? `<a class="btn ghost sm" href="#/${subject.id}/quiz/block-${b.id}">Practise</a>` : ''}
        ${lessons}
      </div></li>`;
  }

  // ---------- notes reader ----------
  function fixLinks(root, subject) {
    const base = new URL(`subjects/${subject.id}/notes/`, location.href);
    root.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href');
      if (/^(https?:|mailto:|#\/)/.test(href)) return;
      if (href.startsWith('#')) { a.dataset.anchor = href.slice(1); return; }
      a.href = new URL(href, base).href;
      a.target = '_blank';
    });
  }

  function renderNotes(subject, slug, anchor) {
    const notes = NOTES[subject.id]?.[slug];
    const blocks = subject.blocks;
    const i = blocks.findIndex((b) => b.slug === slug);
    const block = blocks[i];
    if (!notes) {
      app.innerHTML = `<div class="card"><h2>These notes are not built yet</h2><p class="muted">Run <code>python3 tools/build_notes.py</code> after adding <code>subjects/${esc(subject.id)}/notes/${esc(slug)}.md</code>.</p><p><a href="#/${subject.id}">Back to the dashboard</a></p></div>`;
      return;
    }
    const st = state(subject.id);
    const read = Boolean(st.read[slug]);
    const base = `#/${subject.id}/notes/${slug}`;
    const pageBase = block ? base : `#/${subject.id}/papers`;

    // Chapter switcher (replaces the 10-chapter list and the crumb).
    const options = blocks.filter((b) => NOTES[subject.id]?.[b.slug])
      .map((b) => `<option value="#/${subject.id}/notes/${b.slug}"${b.slug === slug ? ' selected' : ''}>${b.id} · ${esc(b.title)}</option>`);
    if (subject.pastPapers && NOTES[subject.id]?.[subject.pastPapers]) {
      options.push(`<option value="#/${subject.id}/papers"${!block ? ' selected' : ''}>Past papers</option>`);
    }

    // Right rail: ## sections; ### children only for the section the hash points to (or the first).
    const current = notes.sections.find((s) => s.id === anchor || s.children.some((c) => c.id === anchor)) || notes.sections[0];
    const hasRecipe = notes.sections.some((s) => s.id === 'exam-recipe');
    const link = (id, title) => `<a href="${pageBase}/${id}"${id === anchor ? ' aria-current="location"' : ''}>${esc(title)}</a>`;
    const rail = `<nav class="page-rail" aria-label="On this page">
        ${hasRecipe ? `<a class="rail-recipe" href="${pageBase}/exam-recipe">Exam recipe ↓</a>` : ''}
        <ol>${notes.sections.map((s) => `<li>${link(s.id, s.title)}${s === current && s.children.length
          ? `<ol>${s.children.map((c) => `<li>${link(c.id, c.title)}</li>`).join('')}</ol>` : ''}</li>`).join('')}</ol>
        ${block ? `<p class="rail-foot"><a href="#/${subject.id}/quiz/block-${block.id}">Practise this block →</a></p>` : ''}
      </nav>`;

    const prev = blocks[i - 1], next = blocks[i + 1];
    app.innerHTML = `
      <div class="reader">
        <article>
          <header class="reader-head">
            <label><span class="visually-hidden">Chapter</span><select class="chapter-pick" id="chapter-pick">${options.join('')}</select></label>
            <h1>${esc(notes.title)}</h1>
            ${block?.evidence ? `<p class="asked">Asked before: ${esc(block.evidence)}</p>` : ''}
          </header>
          <div class="prose" id="prose">${notes.html}</div>
          ${block ? `<nav class="pager">${prev ? `<a class="btn ghost" href="#/${subject.id}/notes/${prev.slug}">← ${esc(prev.title)}</a>` : '<span></span>'}
            ${!read ? `<button class="btn" id="read-next">Mark read${next ? ' and continue' : ''}</button>` : next ? `<a class="btn" href="#/${subject.id}/notes/${next.slug}">${esc(next.title)} →</a>` : ''}</nav>` : ''}
        </article>
        ${rail}
      </div>`;
    fixLinks(app, subject);

    // "Practise this topic" under each ### whose slug matches a quiz topic of this block.
    if (block) {
      const topicSlugs = new Set(questions(subject).filter((q) => q.block === block.id).map((q) => slugify(q.topic)));
      app.querySelectorAll('#prose h3[id]').forEach((h) => {
        if (!topicSlugs.has(h.id)) return;
        const p = document.createElement('p');
        p.className = 'topic-practice';
        p.innerHTML = `<a href="#/${subject.id}/quiz/topic-${block.id}-${h.id}">Practise this topic →</a>`;
        h.after(p);
      });
    }

    document.getElementById('chapter-pick').onchange = (e) => { location.hash = e.target.value; };
    const readNext = document.getElementById('read-next');
    if (readNext) readNext.onclick = () => {
      st.read[slug] = Date.now(); save(subject.id);
      location.hash = next ? `#/${subject.id}/notes/${next.slug}` : `#/${subject.id}`;
    };
    scrollToAnchor(anchor);
  }

  function scrollToAnchor(anchor) {
    if (!anchor) { window.scrollTo(0, 0); return; }
    const el = document.getElementById(anchor);
    if (!el) { window.scrollTo(0, 0); return; }
    el.scrollIntoView({ block: 'start' });
    el.classList.add('flash');
    if (el.closest('details')) el.closest('details').open = true;
  }

  // ---------- revision sheets ----------
  const TIERS = {
    full: { title: 'Full syllabus notes', lead: 'One chapter per syllabus block: plain-English concepts, analogies, her worked examples, how each is asked, recipes, traps and practice.' },
    day: { title: 'Last day: one-day revision', lead: 'Every definition and every recipe, each with a mini example. Work through it in this order:',
      plan: ['Morning: blocks 06, 05 and 04, the procedures worth the most marks. Rework one past-paper table on paper.', 'Afternoon: blocks 02, 03 and 07. Do the block practice after each one.', 'Evening: blocks 08, 09, 10 and 01, then the mixed test. Re-read your weak topics before sleeping.'] },
    hours: { title: 'Last 2 hours', lead: 'Only what is most likely to earn marks. About 10 minutes a block, then:',
      plan: ['Spend the last 20 minutes on your weak topics list on the dashboard.'] },
    minutes: { title: 'Last 30 minutes', lead: 'Read these lines once, calmly. No new material now.' },
  };

  function renderOrder(subject) {
    const st = state(subject.id);
    const lg = legacy(subject);
    const byId = Object.fromEntries(subject.blocks.map((b) => [b.id, b]));
    const studied = (b) => Boolean(st.read[b.slug]) || b.lessons.some((l) => l.legacy && lg.completed?.[l.legacy]);
    const practised = (b) => questions(subject).some((q) => q.block === b.id && st.answers[q.id]);
    const order = subject.recommendedOrder;
    const firstOpen = order.findIndex((o) => byId[o.block] && !(studied(byId[o.block]) && practised(byId[o.block])));
    app.innerHTML = `<article class="order">
      <header class="revise-head"><div><p class="crumbs"><a href="#/${subject.id}">${esc(subject.title)}</a> › Best order</p>
        <h1>Best order for marks</h1>
        <p class="muted">Start at 1 with no background. Each block only needs the blocks listed under it, and each film opens with a one-minute recap of them. Do the film or walkthrough, then the block's practice, before moving on.</p></div></header>
      <ol class="order-list">${order.map((o, i) => {
        const b = byId[o.block]; if (!b) return '';
        const done = studied(b) && practised(b);
        const lesson = b.lessons[0];
        const needs = o.needs.length
          ? 'Needs ' + o.needs.map((n) => { const k = order.findIndex((x) => x.block === n); return `<a href="#/${subject.id}/order" data-anchor="order-${n}">step ${k + 1} · ${esc(byId[n]?.title || n)}</a>`; }).join(', ')
          : 'Needs nothing: start here';
        return `<li id="order-${o.block}" class="order-item${done ? ' is-done' : ''}${i === firstOpen ? ' is-next' : ''}">
          <span class="order-num" aria-hidden="true">${done ? '✓' : i + 1}</span>
          <div class="order-body">
            <p class="order-meta">${i === firstOpen ? '<strong class="order-now">Next up</strong> · ' : ''}Block ${b.id} · film ${esc(o.film)}${studied(b) ? ' · studied ✓' : ''}${practised(b) ? ' · practised ✓' : ''}</p>
            <h2>${esc(b.title)}</h2>
            <p>${esc(o.why)}</p>
            <p class="muted small">${needs}</p>
          </div>
          <div class="order-actions">
            ${lesson ? `<a class="btn${i === firstOpen ? '' : ' ghost'}" href="${lesson.href}">Film + lesson</a>` : ''}
            <a class="btn ghost" href="#/${subject.id}/notes/${b.slug}">Notes</a>
            <a class="btn ghost" href="#/${subject.id}/quiz/block-${b.id}">Practise</a>
          </div>
        </li>`;
      }).join('')}</ol>
    </article>`;
    window.scrollTo(0, 0);
  }

  function renderRevise(subject, key) {
    const t = TIERS[key] || TIERS.day;
    const notes = NOTES[subject.id] || {};
    const st = state(subject.id);
    let body;
    if (key === 'full') {
      body = `<ul class="chapter-list">${subject.blocks.map((b) => {
        const n = notes[b.slug];
        return `<li><a href="#/${subject.id}/notes/${b.slug}"><div class="card"><p class="muted small">Block ${b.id} · ${PRIORITY_LABEL[b.priority]}${st.read[b.slug] ? ' · read ✓' : ''}</p><h2>${esc(b.title)}</h2><p class="muted small" style="margin-top:4px">${n ? esc(b.evidence) : 'Notes coming'}</p></div></a></li>`;
      }).join('')}</ul>`;
    } else {
      body = subject.blocks.map((b) => {
        const html = notes[b.slug]?.revision?.[key];
        return `<section class="sheet-block"><header><h2>${b.id} · ${esc(b.title)}</h2><a class="small" href="#/${subject.id}/notes/${b.slug}">Full chapter →</a></header>
          <div class="prose">${html || '<p class="muted">Not written yet.</p>'}</div></section>`;
      }).join('');
    }
    app.innerHTML = `<article class="revise">
      <header class="revise-head"><div><p class="crumbs"><a href="#/${subject.id}">${esc(subject.title)}</a> › Revise</p><h1>${t.title}</h1></div>
        <div class="tools">${['full', 'day', 'hours', 'minutes'].filter((k) => k !== key).map((k) => `<a class="btn ghost" href="#/${subject.id}/revise/${k}">${{ full: 'Full', day: '1 day', hours: '2 hours', minutes: '30 min' }[k]}</a>`).join('')}
        ${key !== 'full' ? '<button class="btn ghost" onclick="window.print()">Print</button>' : ''}</div></header>
      <div class="tier-plan"><p class="muted">${t.lead}</p>${t.plan ? `<ol>${t.plan.map((p) => `<li>${p}</li>`).join('')}</ol>` : ''}</div>
      ${body}</article>`;
    fixLinks(app, subject);
    window.scrollTo(0, 0);
  }

  // ---------- quiz ----------
  let session = null;

  function pickQuestions(subject, scope) {
    const all = questions(subject);
    const st = state(subject.id);
    if (scope.startsWith('block-')) return all.filter((q) => q.block === scope.slice(6));
    if (scope.startsWith('topic-')) {
      const [, block, ...rest] = scope.split('-');
      const slug = rest.join('-');
      return all.filter((q) => q.block === block && slugify(q.topic) === slug);
    }
    if (scope === 'weak') {
      const stats = topicStats(subject);
      const weakTopics = new Set(stats.filter((t) => t.status === 'weak' || t.confidentWrong).map((t) => t.block.id + '|' + t.topic));
      const qs = all.filter((q) => weakTopics.has(q.block + '|' + q.topic) || (st.answers[q.id] && !st.answers[q.id].first));
      const rank = (q) => { const a = st.answers[q.id]; return !a ? 1 : !a.first && a.conf === 'sure' ? 0 : !a.first ? 1 : 2; };
      return shuffle(qs).sort((a, b) => rank(a) - rank(b)).slice(0, 15);
    }
    // mixed: up to 2 per block, unseen first, then random
    const byBlock = {};
    for (const q of shuffle([...all])) (byBlock[q.block] ||= []).push(q);
    const out = [];
    for (const list of Object.values(byBlock)) {
      list.sort((a, b) => Boolean(st.answers[a.id]) - Boolean(st.answers[b.id]));
      out.push(...list.slice(0, 2));
    }
    return shuffle(out).slice(0, 20);
  }

  function scopeLabel(subject, scope) {
    if (scope.startsWith('block-')) { const b = subject.blocks.find((x) => x.id === scope.slice(6)); return b ? `Block ${b.id} · ${b.title}` : 'Block practice'; }
    if (scope === 'weak') return 'Weak topics';
    if (scope.startsWith('topic-')) return 'Topic practice';
    return 'Mixed test · all blocks';
  }

  function startQuiz(subject, scope) {
    const qs = pickQuestions(subject, scope);
    session = { subject, scope, qs, i: 0, results: [] };
    if (!qs.length) {
      app.innerHTML = `<div class="card quiz"><h2>No questions here yet</h2><p class="muted">${scope === 'weak' ? 'You have no weak topics. Nice. Try the mixed test instead.' : 'This practice set has not been written yet.'}</p>
        <p class="q-actions"><a class="btn" href="#/${subject.id}/quiz/mixed">Mixed test</a><a class="btn ghost" href="#/${subject.id}">Dashboard</a></p></div>`;
      return;
    }
    renderQuestion();
  }

  function renderQuestion() {
    const { subject, scope, qs, i } = session;
    const q = qs[i];
    const block = subject.blocks.find((b) => b.id === q.block);
    const st = state(subject.id);
    const prior = st.answers[q.id];
    session.current = { tries: 0, choice: null, done: false };
    app.innerHTML = `<div class="quiz">
      <div class="quiz-top"><div><p class="crumbs muted small"><a href="#/${subject.id}">${esc(subject.title)}</a> › ${esc(scopeLabel(subject, scope))}</p>
        <h2>Question ${i + 1} of ${qs.length}</h2></div>
        <a class="btn ghost" href="#/${subject.id}">Stop</a></div>
      <div class="quiz-progress"><i style="width:${pct(i, qs.length)}%"></i></div>
      <p class="q-meta">${esc(block ? block.title : '')} · ${esc(q.topic)} · ${{ recognize: 'Recognise', produce: 'Produce', explain: 'Explain' }[q.skill] || ''}${prior ? ` · last time: ${prior.first ? 'right' : 'wrong'}` : ''}</p>
      <div class="q-prompt">${q.prompt}</div>
      ${q.type === 'mcq'
        ? `<div class="options" role="group" aria-label="Options">${shuffle(q.options.map((o, k) => [o, k])).map(([o, k], n) => `<button class="option" data-k="${k}" aria-pressed="false"><span class="key">${'ABCDEFG'[n]}</span><span>${o}</span></button>`).join('')}</div>`
        : `<label><span class="visually-hidden">Your answer</span><input class="q-input" id="q-input" autocomplete="off" spellcheck="false" placeholder="Type your answer"></label>`}
      <div class="q-actions" id="q-actions">
        <button class="btn" id="check-sure" disabled>Check · I'm sure</button>
        <button class="btn ghost" id="check-guess" disabled>Check · guessing</button>
        <button class="btn ghost" id="reveal">Show answer</button>
      </div>
      <div id="q-feedback"></div></div>`;
    const sure = document.getElementById('check-sure'), guess = document.getElementById('check-guess');
    if (q.type === 'mcq') {
      app.querySelectorAll('.option').forEach((btn) => btn.onclick = () => {
        if (session.current.done) return;
        app.querySelectorAll('.option').forEach((b) => b.setAttribute('aria-pressed', 'false'));
        btn.setAttribute('aria-pressed', 'true');
        session.current.choice = Number(btn.dataset.k);
        sure.disabled = guess.disabled = false;
      });
    } else {
      const input = document.getElementById('q-input');
      input.oninput = () => { sure.disabled = guess.disabled = !input.value.trim(); };
      input.onkeydown = (e) => { if (e.key === 'Enter' && input.value.trim()) check('sure'); };
      input.focus();
    }
    sure.onclick = () => check('sure');
    guess.onclick = () => check('guess');
    document.getElementById('reveal').onclick = () => finishQuestion(false, null, true);
    window.scrollTo(0, 0);
  }

  const norm = (v) => String(v).toLowerCase().replace(/\s+/g, '');
  function inputCorrect(q, value) {
    const v = norm(value);
    return q.accept.some((a) => q.set
      ? norm(a).split(',').filter(Boolean).sort().join(',') === v.split(',').filter(Boolean).sort().join(',')
      : norm(a) === v);
  }

  function check(conf) {
    const q = session.qs[session.i];
    const cur = session.current;
    cur.tries++;
    if (cur.tries === 1) cur.conf = conf;
    const ok = q.type === 'mcq' ? cur.choice === q.answer : inputCorrect(q, document.getElementById('q-input').value);
    if (ok) return finishQuestion(cur.tries === 1, conf, false);
    const fb = document.getElementById('q-feedback');
    let reason = '';
    if (q.type === 'mcq') {
      const btn = app.querySelector(`.option[data-k="${cur.choice}"]`);
      btn.classList.add('wrong'); btn.disabled = true; btn.setAttribute('aria-pressed', 'false');
      reason = q.wrong?.[cur.choice] || 'That option does not fit. Look again at what the question gives you.';
      cur.choice = null;
      document.getElementById('check-sure').disabled = document.getElementById('check-guess').disabled = true;
    } else {
      reason = 'Not quite. Check the format in the question, then try again, or show the answer.';
    }
    fb.innerHTML = `<div class="q-feedback bad" role="status"><h3>Not this one${cur.tries === 1 && conf === 'sure' ? ' — and you were sure, so this one matters' : ''}</h3><p>${reason}</p><p class="muted small">Try again. A retry still counts as wrong for your score, so the dashboard can find this gap.</p></div>`;
  }

  function finishQuestion(firstTry, conf, revealed) {
    const { subject, qs, i } = session;
    const q = qs[i];
    const cur = session.current;
    if (cur.done) return;
    cur.done = true;
    const st = state(subject.id);
    const correctFirst = firstTry && !revealed;
    st.answers[q.id] = { first: correctFirst, conf: cur.conf || conf || null, tries: cur.tries, at: Date.now() };
    save(subject.id);
    session.results.push({ q, first: correctFirst, conf: cur.conf || conf });
    if (q.type === 'mcq') {
      app.querySelectorAll('.option').forEach((b) => { b.disabled = true; });
      app.querySelector(`.option[data-k="${q.answer}"]`).classList.add('correct');
    }
    const block = subject.blocks.find((b) => b.id === q.block);
    const answerText = q.type === 'input' ? `<p><strong>Answer:</strong> <code>${esc(q.accept[0])}</code></p>` : '';
    document.getElementById('q-feedback').innerHTML = `<div class="q-feedback ${correctFirst ? 'good' : 'bad'}" role="status">
      <h3>${correctFirst ? 'Right first time' : revealed ? 'Here is the answer' : 'Got there on a retry'}</h3>${answerText}<p>${q.why}</p>
      <p class="small muted">${q.source && q.source !== 'new' ? `Source: ${esc(q.source)} · ` : ''}<a href="#/${subject.id}/notes/${block.slug}/${slugify(q.topic)}" target="_self">Read “${esc(q.topic)}” in the notes</a></p></div>`;
    document.getElementById('q-actions').innerHTML = `<button class="btn" id="next-q">${i + 1 < qs.length ? 'Next question' : 'See results'}</button>`;
    const nextBtn = document.getElementById('next-q');
    nextBtn.onclick = () => { session.i++; session.i < qs.length ? renderQuestion() : renderResults(); };
    nextBtn.focus();
  }

  function renderResults() {
    const { subject, results, scope } = session;
    const right = results.filter((r) => r.first).length;
    const sureWrong = results.filter((r) => !r.first && r.conf === 'sure').length;
    const topics = new Map();
    for (const r of results) {
      const k = r.q.block + '|' + r.q.topic;
      const t = topics.get(k) || { q: r.q, n: 0, right: 0 };
      t.n++; if (r.first) t.right++; topics.set(k, t);
    }
    const rows = [...topics.values()].sort((a, b) => a.right / a.n - b.right / b.n);
    app.innerHTML = `<div class="quiz">
      <p class="crumbs muted small"><a href="#/${subject.id}">${esc(subject.title)}</a> › ${esc(scopeLabel(subject, scope))}</p>
      <h1>Results</h1>
      <div class="result-grid">
        <div class="card"><strong>${right} / ${results.length}</strong><span class="muted">right first time (${pct(right, results.length)}%)</span></div>
        <div class="card"><strong>${results.length - right}</strong><span class="muted">needed a retry or the answer</span></div>
        <div class="card"><strong>${sureWrong}</strong><span class="muted">“sure but wrong”: fix these first</span></div>
      </div>
      <table class="topic-table"><thead><tr><th>Topic</th><th>First try</th><th>Review</th></tr></thead><tbody>
        ${rows.map((t) => { const b = subject.blocks.find((x) => x.id === t.q.block); return `<tr><td>${esc(t.q.topic)}</td><td>${t.right}/${t.n}</td><td>${t.right < t.n ? `<a href="#/${subject.id}/notes/${b.slug}/${slugify(t.q.topic)}">Read notes</a>` : '✓'}</td></tr>`; }).join('')}
      </tbody></table>
      <p class="muted small" style="margin-top:12px">These checks test recognition and short answers. For written procedures (tables, traces, TAC), also do the past-paper question on paper and compare it with the model answer.</p>
      <div class="q-actions"><a class="btn" href="#/${subject.id}/quiz/${scope}" id="again">Try this set again</a>
        ${right < results.length ? `<a class="btn ghost" href="#/${subject.id}/quiz/weak">Practise weak topics</a>` : ''}
        <a class="btn ghost" href="#/${subject.id}">Dashboard</a></div></div>`;
    document.getElementById('again').onclick = (e) => { e.preventDefault(); startQuiz(subject, scope); };
    window.scrollTo(0, 0);
  }

  // ---------- router ----------
  async function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    let [id, view, arg, anchor] = parts;
    if (!SUBJECTS[id]) id = window.SUBJECT_IDS.find((x) => SUBJECTS[x]);
    const subject = SUBJECTS[id];
    if (!subject) { app.innerHTML = '<p>No subjects registered. See subjects/AUTHORING.md.</p>'; return; }
    renderTabs(id);
    document.title = `${subject.title} · Study hub`;
    await loadSubject(id);
    const v = view || 'dash';
    renderNav(subject, v, arg);
    if (v === 'notes') renderNotes(subject, arg, anchor);
    else if (v === 'revise') renderRevise(subject, arg || 'day');
    else if (v === 'papers') renderNotes(subject, subject.pastPapers, arg);
    else if (v === 'quiz') startQuiz(subject, arg || 'mixed');
    else if (v === 'order') renderOrder(subject);
    else { renderDashboard(subject); window.scrollTo(0, 0); }
  }

  // In-page anchors inside notes (e.g. Markdown TOC links) scroll instead of routing.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-anchor]');
    if (!a) return;
    e.preventDefault();
    scrollToAnchor(a.dataset.anchor);
  });
  window.addEventListener('hashchange', route);

  (async () => {
    await Promise.all(window.SUBJECT_IDS.map((id) => loadScript(`subjects/${id}/subject.js`)));
    route();
  })();
})();
