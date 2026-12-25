'use strict';
(async function () {
  const EMO = ['😣', '🙁', '😐', '🙂', '😄'];
  let me, data, att;
  try {
    me = await api('/api/me');
    if (me.attempt.status === 'submitted') { location.replace('dashboard.html'); return; }
    [att, data] = await Promise.all([api('/api/exam/start', {}), api('/api/questions')]);
    att = att.attempt;
    if (att.status === 'submitted') { location.replace('dashboard.html'); return; }
  } catch (e) {
    if (e.status === 401) { location.href = 'login.html'; return; }
    if (e.status === 403) { location.replace('dashboard.html'); return; } // not paid yet / outside the school's test window
    $('#qCard').innerHTML = `<div class="empty">${esc(e.message)}<br><br><button class="btn btn-primary" id="retryLoad">Try again</button></div>`;
    $('#retryLoad').onclick = () => location.reload();
    return;
  }

  const Q = data.questions;
  const secOf = Object.fromEntries(data.sections.map((d, i) => [d.key, { ...d, n: i + 1 }]));
  const LS_KEY = 'nxpath_answers_' + me.profile.id + '_' + data.key;
  let answers = { ...(att.answers || {}) };
  try { Object.assign(answers, JSON.parse(localStorage.getItem(LS_KEY) || '{}')); } catch {}
  const isAnswered = (q) => { const v = answers[q.id]; return v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length); };
  const REQUIRED = Q.filter((q) => !q.optional);
  const KEYS = 'ABCDEFGHIJKLMNO';
  // Timed part (Career Discovery Assessment: question 100 to the end, 15 minutes). It opens only when every question before it
  // is answered, and once it starts the earlier questions are locked; the server keeps the clock.
  const TIMED = data.timed || null;
  const isTimed = (q) => !!TIMED && typeof q.id === 'number' && q.id >= TIMED.from;
  let timedStarted = !!att.timedStartedAt;
  const canVisit = (i) => !TIMED || (timedStarted ? isTimed(Q[i]) : !isTimed(Q[i]));
  const firstTimedIdx = TIMED ? Q.findIndex(isTimed) : -1;
  const firstUnanswered = Q.findIndex((q, i) => !q.optional && !isAnswered(q) && canVisit(i));
  let cur = firstUnanswered !== -1 ? firstUnanswered : TIMED ? (timedStarted ? firstTimedIdx : firstTimedIdx - 1) : 0;
  let violations = att.violations || 0;
  const maxV = att.maxViolations || 3;
  let started = false, submitting = false, dirty = false, lastViolation = 0, ignoreBlurUntil = 0;
  const fsSupported = !!document.documentElement.requestFullscreen && !/iPhone|iPad|iPod/.test(navigator.userAgent);
  const clockSkew = att.serverNow ? att.serverNow - Date.now() : 0;

  // ---------- rendering ----------
  const idxOf = (id) => Q.findIndex((q) => String(q.id) === String(id));
  const NUMBERED = Q.filter((q) => typeof q.id === 'number').length;
  const label = (q) => (typeof q.id === 'number' ? `Question ${q.id} of ${NUMBERED}` : `${q.dim === 'info' ? 'Student information' : 'Reflection'} · ${q.id}${q.optional ? ' · optional' : ''}`);

  function renderQuestion() {
    const q = Q[cur], d = secOf[q.dim];
    const sel = answers[q.id];
    const likert = q.type === 'single' && q.scale && q.options.length === 5;
    const emoji = likert && q.scale !== 'importance';
    let body;
    if (q.type === 'text') {
      body = `<textarea class="input" id="textAns" maxlength="300" placeholder="${esc(q.placeholder || 'Type your answer')}">${esc(sel || '')}</textarea>
        <div class="small muted" style="margin-top:6px">${q.optional ? 'Optional — you may leave this blank.' : ''}</div>`;
    } else if (q.type === 'multi') {
      const chosen = Array.isArray(sel) ? sel : [];
      body = `<div class="multi-hint">Select up to ${q.max} · <span id="multiCount">${chosen.length}</span> selected</div>
        <div class="options">${q.options.map((o, i) => `
          <button class="opt ${chosen.includes(i) ? 'sel' : ''} ${!chosen.includes(i) && chosen.length >= q.max ? 'dim' : ''}" data-i="${i}" type="button">
            <span class="box">${chosen.includes(i) ? '✓' : ''}</span><span>${esc(o)}</span></button>`).join('')}</div>`;
    } else {
      body = `<div class="options ${likert ? 'likert' : ''}">${q.options.map((o, i) => `
          <button class="opt ${sel === i ? 'sel' : ''}" data-i="${i}" type="button">
            ${emoji ? `<span class="emo">${EMO[i]}</span>` : `<span class="key">${likert ? i + 1 : KEYS[i]}</span>`}
            <span>${esc(o)}</span>
          </button>`).join('')}</div>`;
    }
    $('#qCard').innerHTML = `
      <div class="q-section"><span class="dot"></span>Section ${d.n} of ${data.sections.length} · ${esc(d.name)}</div>
      ${d.intro ? `<div class="q-intro">${esc(d.intro)}</div>` : ''}
      <div class="q-num">${label(q)}</div>
      <div class="q-text">${esc(q.text)}</div>
      ${q.image ? `<figure class="q-figure"><img src="${esc(q.image)}" alt="${esc(q.imageAlt || '')}"></figure>` : ''}
      ${body}
      <div class="q-nav">
        <button class="btn btn-outline" id="prev" ${cur === 0 || !canVisit(cur - 1) ? 'disabled' : ''}>← Previous</button>
        ${cur === Q.length - 1 ? '<button class="btn btn-accent" id="finish">Review & submit</button>'
          : !canVisit(cur + 1) && !timedStarted ? '<button class="btn btn-accent" id="next">Review & go to Part 4 →</button>' : '<button class="btn btn-primary" id="next">Next →</button>'}
      </div>
      ${q.type === 'single' ? `<div class="kbd-hint hide-sm">Tip: press ${likert ? '1–5' : 'A–' + KEYS[q.options.length - 1]} to answer · ← → to move</div>` : ''}`;
    if (q.type === 'text') {
      const ta = $('#textAns');
      ta.addEventListener('input', () => { setAnswer(q, ta.value.slice(0, 300)); });
    } else if (q.type === 'multi') {
      $$('.opt').forEach((b) => b.onclick = () => toggleMulti(Number(b.dataset.i)));
    } else {
      $$('.opt').forEach((b) => b.onclick = () => choose(Number(b.dataset.i)));
    }
    $('#prev').onclick = () => go(cur - 1);
    const n = $('#next'); if (n) n.onclick = () => go(cur + 1);
    const f = $('#finish'); if (f) f.onclick = confirmSubmit;
    renderPalette();
  }

  function renderPalette() {
    const done = REQUIRED.filter(isAnswered).length;
    $('#answeredStat').textContent = `${done} / ${REQUIRED.length}`;
    $('#progressBar').style.width = (done / REQUIRED.length * 100) + '%';
    $('#palette').innerHTML = data.sections.map((d) => {
      const qs = Q.filter((q) => q.dim === d.key);
      const n = qs.filter(isAnswered).length;
      return `<div class="palette-sec"><span>${esc(d.short)}</span><span>${n}/${qs.length}</span></div>
        ${TIMED && firstTimedIdx >= 0 && d.key === Q[firstTimedIdx].dim ? `<div class="palette-note">${timedStarted ? '⏱ Timed part in progress' : `🔒 Opens after questions 1–${TIMED.from - 1} · ${TIMED.minutes} min timer`}</div>` : ''}
        <div class="palette">${qs.map((q) => `<button class="pq ${typeof q.id === 'number' ? '' : 'x'} ${isAnswered(q) ? 'done' : ''} ${Q[cur].id === q.id ? 'cur' : ''} ${canVisit(Q.indexOf(q)) ? '' : 'locked'}" data-q="${q.id}">${q.id}</button>`).join('')}</div>`;
    }).join('') + `<div class="legend"><span><i style="background:#c6f0f6"></i>Answered</span><span><i style="background:var(--surface-2)"></i>Not yet</span></div>`;
    $$('.pq').forEach((b) => b.onclick = () => go(idxOf(b.dataset.q)));
  }

  function setAnswer(q, v) {
    if (v === '' || (Array.isArray(v) && !v.length)) delete answers[q.id]; else answers[q.id] = v;
    dirty = true;
    try { localStorage.setItem(LS_KEY, JSON.stringify(answers)); } catch {}
    $('#saveStat').textContent = 'Saving…';
    renderPalette();
  }
  function toggleMulti(i) {
    const q = Q[cur];
    const arr = Array.isArray(answers[q.id]) ? [...answers[q.id]] : [];
    const at = arr.indexOf(i);
    if (at >= 0) arr.splice(at, 1);
    else if (arr.length >= q.max) { toast(`You can select up to ${q.max}.`); return; }
    else arr.push(i);
    setAnswer(q, arr);
    $$('.opt').forEach((b) => {
      const j = Number(b.dataset.i), on = arr.includes(j);
      b.classList.toggle('sel', on); b.classList.toggle('dim', !on && arr.length >= q.max);
      $('.box', b).textContent = on ? '✓' : '';
    });
    $('#multiCount').textContent = arr.length;
  }

  let advanceTimer;
  function choose(i) {
    const q = Q[cur];
    setAnswer(q, i);
    $$('.opt').forEach((b) => b.classList.toggle('sel', Number(b.dataset.i) === i));
    clearTimeout(advanceTimer);
    if (cur < Q.length - 1) advanceTimer = setTimeout(() => go(cur + 1), 260);
  }
  function go(i) {
    clearTimeout(advanceTimer);
    if (i < 0 || i >= Q.length) return;
    if (!canVisit(i)) {
      if (!timedStarted) openTimedGate();
      else toast(`Questions 1–${TIMED.from - 1} are locked now that Part 4 has started.`);
      return;
    }
    cur = i; renderQuestion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- autosave ----------
  async function save() {
    if (!dirty || submitting) return;
    dirty = false;
    try {
      const r = await api('/api/exam/save', { answers });
      if (r.submitted) { // the time was up and the server has already submitted the test
        submitting = true; window.removeEventListener('beforeunload', beforeUnload);
        try { localStorage.removeItem(LS_KEY); } catch {}
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        location.replace('dashboard.html'); return;
      }
      $('#saveStat').textContent = 'Saved ✓';
    }
    catch (e) { dirty = true; $('#saveStat').textContent = 'Offline — will retry'; if (e.status === 401) location.href = 'login.html'; }
  }
  setInterval(save, 4000);

  // ---------- submit ----------
  // ---------- the timed part ----------
  const answerText = (q) => {
    const v = answers[q.id];
    if (q.type === 'text') return String(v);
    return Array.isArray(v) ? v.map((i) => q.options[i]).join(', ') : q.options[v];
  };
  function showMissing(missing, msg) {
    const m = modal(`
      <div class="modal-icon" style="background:var(--warn-soft);color:var(--warn)">!</div>
      <h2>${missing.length} question${missing.length > 1 ? 's' : ''} not answered</h2>
      <p class="muted">${msg}</p>
      <div class="palette" style="margin-bottom:20px">${missing.map((q) => `<button class="pq ${typeof q.id === 'number' ? '' : 'x'}" data-q="${q.id}" style="background:var(--warn-soft);color:var(--warn)">${q.id}</button>`).join('')}</div>
      <button class="btn btn-primary btn-block" id="gotoFirst">Go to question ${missing[0].id}</button>`);
    $$('[data-q]', m.el).forEach((b) => b.onclick = () => { m.close(); go(idxOf(b.dataset.q)); });
    $('#gotoFirst', m.el).onclick = () => { m.close(); go(idxOf(missing[0].id)); };
  }
  function openTimedGate() {
    if (!TIMED || timedStarted) return;
    const before = Q.filter((q) => !isTimed(q));
    const missing = before.filter((q) => !q.optional && !isAnswered(q));
    if (missing.length) { showMissing(missing, `Please answer every question up to ${TIMED.from - 1} before Part 4.`); return; }
    const last = Q[Q.length - 1].id;
    const m = modal(`
      <div class="modal-icon" style="background:var(--warn-soft);color:var(--warn)">⏱</div>
      <h2>Review your answers before Part 4</h2>
      <p>Questions ${TIMED.from} to ${last} have a <b>timer of ${TIMED.minutes} minutes</b>. When the time is up, <b>your test is submitted automatically</b>.</p>
      <p class="muted">Once Part 4 starts you <b>cannot go back</b> to questions 1–${TIMED.from - 1}. Check your answers below now. Tap a question to change it.</p>
      <div class="review-list">${before.map((q) => `<button type="button" class="review-row" data-q="${q.id}"><span class="rn">${q.id}</span><span class="rt">${esc(q.text)}</span><b>${esc(answerText(q) ?? '—')}</b></button>`).join('')}</div>
      <div class="grid-2" style="gap:10px;margin-top:16px"><button class="btn btn-outline" data-close>Keep reviewing</button><button class="btn btn-accent" id="startTimed">Start Part 4 · ${TIMED.minutes} min</button></div>`, { wide: true });
    $$('[data-q]', m.el).forEach((b) => b.onclick = () => { m.close(); go(idxOf(b.dataset.q)); });
    $('#startTimed', m.el).onclick = async (e) => {
      const btn = e.currentTarget;
      busy(btn, true, 'Starting…');
      try {
        const r = await api('/api/exam/start-timed', { answers });
        att = r.attempt; timedStarted = true; dirty = false;
        m.close();
        startTimer();
        go(firstTimedIdx);
        toast(`Part 4 has started. You have ${TIMED.minutes} minutes.`, 'ok');
      } catch (err) {
        busy(btn, false);
        if (err.status === 401) { location.href = 'login.html'; return; }
        toast(err.message || 'Could not start Part 4. Check your internet and try again.', 'bad');
      }
    };
  }

  function confirmSubmit() {
    if (TIMED && !timedStarted) { openTimedGate(); return; }
    const missing = REQUIRED.filter((q) => !isAnswered(q));
    if (missing.length) {
      const m = modal(`
        <div class="modal-icon" style="background:var(--warn-soft);color:var(--warn)">!</div>
        <h2>${missing.length} question${missing.length > 1 ? 's' : ''} not answered</h2>
        <p class="muted">Please answer every question before submitting.</p>
        <div class="palette" style="margin-bottom:20px">${missing.map((q) => `<button class="pq ${typeof q.id === 'number' ? '' : 'x'}" data-q="${q.id}" style="background:var(--warn-soft);color:var(--warn)">${q.id}</button>`).join('')}</div>
        <button class="btn btn-primary btn-block" id="gotoFirst">Go to question ${missing[0].id}</button>`);
      $$('[data-q]', m.el).forEach((b) => b.onclick = () => { m.close(); go(idxOf(b.dataset.q)); });
      $('#gotoFirst', m.el).onclick = () => { m.close(); go(idxOf(missing[0].id)); };
      return;
    }
    const m = modal(`
      <div class="modal-icon" style="background:var(--brand-soft);color:var(--brand)">✓</div>
      <h2>Submit your assessment?</h2>
      <p class="muted">You have answered all the questions. Once submitted, you can't change your answers.</p>
      <div class="grid-2" style="gap:10px"><button class="btn btn-outline" data-close>Review again</button><button class="btn btn-primary" id="doSubmit">Submit now</button></div>`);
    $('#doSubmit', m.el).onclick = (e) => { busy(e.currentTarget, true, 'Submitting…'); submit(false); };
  }

  async function submit(auto) {
    if (submitting) return;
    submitting = true;
    for (let i = 0; i < 5; i++) {
      try {
        await api('/api/exam/submit', { answers, auto: auto || false });
        try { localStorage.removeItem(LS_KEY); } catch {}
        sessionStorage.setItem('nxpath_just_submitted', '1');
        window.removeEventListener('beforeunload', beforeUnload);
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        location.replace('dashboard.html');
        return;
      } catch (e) {
        if (e.status === 400 && !auto) { submitting = false; $$('.modal-back').forEach((x) => x.remove()); toast(e.message, 'bad'); return; }
        await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
      }
    }
    submitting = false;
    toast('Could not submit — check your internet and press Submit again.', 'bad');
  }
  $('#submitTop').onclick = () => started && confirmSubmit();

  // ---------- integrity: tab switching / fullscreen ----------
  async function violation(type) {
    if (!started || submitting) return;
    const now = Date.now();
    if (now - lastViolation < 2000) return; // one event = one violation (blur + visibility fire together)
    lastViolation = now;
    try { const r = await api('/api/exam/violation', { type }); violations = r.violations; }
    catch { violations++; }
    updateBanner();
    if (violations >= maxV) {
      lock(`<div class="modal-icon" style="background:var(--bad-soft);color:var(--bad)">⛔</div>
        <h2>Assessment submitted automatically</h2>
        <p class="muted">You left the assessment screen ${violations} times. Your answers so far have been submitted.</p>
        <button class="btn btn-primary btn-block" disabled><span class="spin"></span>Submitting…</button>`);
      await save();
      submit('violations');
    } else {
      showGate(`Warning ${violations} of ${maxV}`, `You left the assessment screen. Switching tabs, windows or apps is not allowed. ${maxV - violations === 1 ? '<b>One more time and your test will be submitted automatically.</b>' : `After ${maxV} times your test will be submitted automatically.`}`, true);
    }
  }
  function updateBanner() {
    const b = $('#vBanner');
    b.classList.toggle('hidden', !violations);
    b.textContent = `⚠ ${violations} of ${maxV} warnings used — stay on this screen until you submit.`;
  }

  let lockEl;
  function lock(html) {
    if (lockEl) lockEl.remove();
    lockEl = document.createElement('div');
    lockEl.className = 'lock-screen';
    lockEl.innerHTML = `<div class="modal">${html}</div>`;
    document.body.appendChild(lockEl);
    return lockEl;
  }
  function unlock() { if (lockEl) { lockEl.remove(); lockEl = null; } }

  function showGate(title, msg, isWarning) {
    const el = lock(`
      <div class="modal-icon" style="background:${isWarning ? 'var(--bad-soft);color:var(--bad)' : 'var(--brand-soft);color:var(--brand)'}">${isWarning ? '⚠' : '⛶'}</div>
      <h2>${title}</h2>
      <p class="muted">${msg}</p>
      <button class="btn btn-primary btn-block btn-lg" id="enter">${isWarning ? 'Return to assessment' : 'Begin in full screen'}</button>`);
    $('#enter', el).onclick = () => {
      ignoreBlurUntil = Date.now() + 1500;
      if (fsSupported && !document.fullscreenElement) {
        try { const p = document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch {}
      }
      unlock();
      setTimeout(() => { started = true; }, 300); // let the fullscreen transition settle before monitoring
    };
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); violation('tab_switch'); } });
  window.addEventListener('blur', () => { if (Date.now() > ignoreBlurUntil && !document.hidden) setTimeout(() => { if (!document.hasFocus()) violation('window_blur'); }, 400); });
  document.addEventListener('fullscreenchange', () => { if (fsSupported && !document.fullscreenElement && started && !submitting) violation('fullscreen_exit'); });

  // block copy / context menu / common shortcuts
  ['copy', 'cut', 'paste', 'contextmenu', 'dragstart', 'selectstart'].forEach((ev) => document.addEventListener(ev, (e) => {
    if (ev === 'selectstart' && e.target.closest && e.target.closest('textarea')) return; // allow editing written answers
    e.preventDefault();
  }));
  function beforeUnload(e) { if (!submitting) { save(); e.preventDefault(); e.returnValue = ''; } }
  window.addEventListener('beforeunload', beforeUnload);
  history.pushState(null, '', location.href);
  window.addEventListener('popstate', () => { history.pushState(null, '', location.href); toast('Please use the buttons on the page.'); });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && /^[cvxpsua]$/i.test(e.key)) { e.preventDefault(); return; }
    if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && /^[ijc]$/i.test(e.key))) { e.preventDefault(); return; }
    if (!started || lockEl || $('.modal-back')) return;
    if (/^(TEXTAREA|INPUT)$/.test(e.target.tagName)) return; // typing a written answer
    const q = Q[cur];
    if (q.type !== 'single') { if (e.key === 'ArrowRight') go(cur + 1); else if (e.key === 'ArrowLeft') go(cur - 1); return; }
    const likert = q.scale && q.options.length === 5;
    const k = e.key.toUpperCase();
    if (likert && /^[1-5]$/.test(k)) choose(Number(k) - 1);
    else if (!likert && KEYS.includes(k) && KEYS.indexOf(k) < q.options.length && k.length === 1) choose(KEYS.indexOf(k));
    else if (e.key === 'ArrowRight') go(cur + 1);
    else if (e.key === 'ArrowLeft') go(cur - 1);
  });

  // ---------- timer ----------
  let timerOn = false;
  function startTimer() {
    if (!att.deadline || timerOn) return;
    timerOn = true;
    const t = $('#timer'); t.classList.remove('hidden');
    const tick = () => {
      const left = att.deadline - (Date.now() + clockSkew);
      if (left <= 0) { t.textContent = '00:00'; if (!submitting) { save(); submit('time'); } return; }
      const h = Math.floor(left / 3600000), m = Math.floor(left / 60000) % 60, s = Math.floor(left / 1000) % 60;
      t.textContent = `⏱ ${h ? h + ':' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      t.classList.toggle('low', left < 5 * 60000);
      setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    tick();
  }
  startTimer();

  // ---------- start ----------
  renderQuestion();
  updateBanner();
  const answered = Q.filter(isAnswered).length;
  showGate(answered ? 'Welcome back!' : `All the best, ${esc(me.profile.name.split(' ')[0])}!`,
    `${answered ? `Your ${answered} saved answers are restored. ` : ''}${timedStarted ? '<b>Part 4 is timed and its clock is still running.</b> ' : ''}The assessment will open in full screen. <b>Do not switch tabs, windows or apps</b> — after ${maxV} warnings your test is submitted automatically.`, false);
})();
