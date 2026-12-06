(() => {
  const progress = window.studyProgress;
  const ids = ['regex', 'automata', 'lexer', 'cfg', 'predictive', 'bottomup', 'tac', 'turing', 'runtime', 'optimization'];
  progress.receive();
  const done = document.getElementById('coverage-finished');
  const meter = document.getElementById('coverage-meter');
  const assessments = document.getElementById('coverage-assessed');
  const storageNote = document.getElementById('coverage-storage');

  function refresh() {
    const completed = ids.filter(id => progress.state.completed[id]).length;
    const attempted = ids.filter(id => progress.state.scores[id]?.checked).length;
    done.textContent = `${completed} / ${ids.length}`;
    assessments.textContent = `${attempted} / ${ids.length}`;
    meter.value = completed;
  }

  document.querySelectorAll('[data-tracking]').forEach(row => {
    const id = row.dataset.tracking;
    const box = row.querySelector('input');
    const output = row.querySelector('[data-result]');
    box.checked = Boolean(progress.state.completed[id]);
    const score = progress.state.scores[id];
    output.textContent = score
      ? `${id === 'regex' ? 'Regex practice' : 'Practice'} ${score.earned}/${score.possible} · ${score.checked} checked`
      : 'No scored result recorded yet';
    box.addEventListener('change', () => {
      storageNote.hidden = progress.complete(id, box.checked);
      refresh();
    });
  });
  refresh();

  document.querySelector('a[href="#marks-panel"]').addEventListener('click', () => {
    document.getElementById('marks-panel').open = true;
  });
  const form = document.getElementById('marks-assumptions');
  const assumptionsKey = 'compiler-design:marks-scenario:v1';
  try {
    const saved = JSON.parse(localStorage.getItem(assumptionsKey));
    for (const name of ['total', 'prepared', 'other']) {
      if (Number.isFinite(saved?.[name])) form.elements[name].value = saved[name];
    }
  } catch {}
  function project() {
    if (!form.checkValidity()) {
      document.querySelectorAll('.marks-value').forEach(output => { output.textContent = '—'; });
      document.querySelectorAll('.marks-bar').forEach(bar => { bar.style.width = 0; });
      return;
    }
    const size = Number(form.elements.total.value);
    const prepared = Number(form.elements.prepared.value);
    const other = Number(form.elements.other.value);
    try { localStorage.setItem(assumptionsKey, JSON.stringify({ total: size, prepared, other })); } catch {}
    document.querySelectorAll('[data-share]').forEach(row => {
      const share = Number(row.dataset.share) / 100;
      const percent = share * prepared + (1 - share) * other;
      row.querySelector('.marks-bar').style.width = `${percent}%`;
      row.querySelector('.marks-value').textContent = `${(size * percent / 100).toFixed(1)} / ${size}`;
    });
  }
  form.addEventListener('input', project);
  form.addEventListener('submit', event => event.preventDefault());
  project();
})();
