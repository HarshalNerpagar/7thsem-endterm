(() => {
  const topics = ['regex', 'automata', 'lexer', 'cfg', 'predictive', 'bottomup', 'tac', 'turing', 'runtime', 'optimization', 'phases', 'thompson', 'scanner', 'grammars', 'llfull', 'b01', 'b02', 'b03', 'b04', 'b05'];
  const key = 'compiler-design:progress:v1';
  let state = { scores: {}, completed: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.scores && saved?.completed) state = saved;
  } catch {}

  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); return true; }
    catch { return false; }
  }

  function valid(topic, values) {
    if (!topics.includes(topic)) return false;
    const { earned, checked, possible, at } = values;
    return [earned, checked, possible, at].every(Number.isSafeInteger)
      && earned >= 0 && earned <= checked && checked > 0 && checked <= possible
      && possible <= 300 && at > 0;
  }

  function receive() {
    const url = new URL(location.href);
    const receipt = url.searchParams.get('progress');
    if (!receipt) return;
    const [topic, earned, checked, possible, at] = receipt.split('.');
    const score = { earned: Number(earned), checked: Number(checked), possible: Number(possible), at: Number(at) };
    if (!valid(topic, score)) return;
    if ((state.scores[topic]?.at ?? 0) <= score.at) state.scores[topic] = score;
    if (save()) {
      url.searchParams.delete('progress');
      history.replaceState(null, '', url);
    }
  }

  function record(topic, earned, checked, possible) {
    const score = { earned, checked, possible, at: Date.now() };
    if (!valid(topic, score)) return;
    state.scores[topic] = score;
    save();
    document.querySelectorAll('a.roadmap-link').forEach(link => {
      const url = new URL(link.href);
      url.searchParams.set('progress', [topic, earned, checked, possible, score.at].join('.'));
      link.href = url.href;
    });
  }

  function complete(topic, done) {
    if (!topics.includes(topic)) return false;
    state.completed[topic] = Boolean(done);
    return save();
  }

  window.studyProgress = { state, receive, record, complete };
})();
