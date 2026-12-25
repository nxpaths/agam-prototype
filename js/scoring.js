(function () {
var module = { exports: {} };
var require = function () { return window.NxpathQuestions; };
'use strict';
// Scoring follows "ASSESSMENT LED PROGRAMME-admin ques.docx" §9–10, "How to Interpret Assessment Results.docx"
// and the scoring/results sections of "GRADE 11 & 12.docx". Works for every questionnaire in questions.js.
const { QUESTIONNAIRES } = require('./questions');

const BANDS = [
  { min: 80, label: 'Strong indicator', tone: 'strong' },
  { min: 60, label: 'Positive indicator', tone: 'positive' },
  { min: 40, label: 'Developing indicator', tone: 'developing' },
  { min: 0, label: 'Requires further exploration', tone: 'explore' },
];
const band = (pct) => BANDS.find((b) => pct >= b.min);
const r1 = (n) => Math.round(n * 10) / 10;

function score(qnKey, answers) {
  const qn = QUESTIONNAIRES[qnKey];
  if (qn.kind === 'riasec') return scoreDiscover(qnKey, qn, answers);
  const cfg = qn.scoring;
  const has = (id) => answers[id] !== undefined && answers[id] !== null;
  const rating = (id) => (has(id) ? Number(answers[id]) + 1 : 0); // 1..5, 0 if unanswered
  const byId = Object.fromEntries(qn.questions.map((q) => [String(q.id), q]));

  let unanswered = 0;
  const dimensions = qn.dimensions.map((d) => {
    const qs = qn.questions.filter((q) => q.dim === d.key);
    let raw = 0;
    for (const q of qs) {
      if (!has(q.id)) { unanswered++; continue; }
      raw += d.type === 'mcq' ? (Number(answers[q.id]) === q.correct ? 1 : 0) : rating(q.id);
    }
    const sc = d.type === 'mcq' ? raw : (raw / (qs.length * 5)) * d.max;
    const pct = (sc / d.max) * 100;
    return { key: d.key, name: d.name, short: d.short, raw, score: r1(sc), max: d.max, pct: Math.round(pct), weight: d.weight, weighted: r1((pct / 100) * d.weight), band: band(pct) };
  });
  // Combined score out of 100 (Interests 20 · Personality 20 · Attitude 20 · Aptitude 25 · Values 15)
  const total = r1(dimensions.reduce((s, d) => s + (d.pct / 100) * d.weight, 0) + 1e-9);

  const aptitudeAreas = qn.aptAreas.map((ar) => {
    const got = qn.questions.filter((q) => q.area === ar.key && has(q.id) && Number(answers[q.id]) === q.correct).length;
    return { ...ar, score: got, pct: ar.max ? Math.round((got / ar.max) * 100) : 0 };
  });
  const aptPct = Object.fromEntries(aptitudeAreas.map((x) => [x.key, x.pct]));

  const avgPct = (ids) => Math.round((ids.reduce((s, id) => s + rating(id), 0) / (ids.length * 5)) * 100);
  const interestAreas = cfg.interestAreas.map((ia) => ({ ...ia, pct: avgPct(ia.q) })).sort((x, y) => y.pct - x.pct || x.q[0] - y.q[0]);
  const topInterests = interestAreas.slice(0, 3);
  const groups = (list) => list.map((g) => ({ name: g.name, pct: avgPct(g.q), band: band(avgPct(g.q)) }));
  const personality = groups(cfg.personalityGroups);
  const attitude = groups(cfg.attitudeGroups);

  const values = qn.questions.filter((q) => q.dim === 'values').map((q) => ({ label: q.label, rating: rating(q.id) }));
  const topValues = [...values].sort((x, y) => y.rating - x.rating).filter((v) => v.rating >= 4).slice(0, 5);

  // Stream / pathway fit: 70% interest fit + 30% related reasoning areas
  const streams = cfg.streams.map((s) => {
    const interest = avgPct(s.interests);
    const apt = Math.round(s.apt.reduce((t, k) => t + aptPct[k], 0) / s.apt.length);
    return { key: s.key, name: s.name, why: s.why, paths: s.paths, interest, aptitude: apt, fit: Math.round(interest * 0.7 + apt * 0.3) };
  });
  const pcm = streams.find((s) => s.key === 'PCM');
  const pcb = streams.find((s) => s.key === 'PCB');
  if (pcm.fit >= 65 && pcb.fit >= 65) {
    streams.push({ key: 'PCMB', name: qnKey === 'senior' ? 'Science – Mathematics & Biology (PCMB)' : 'PCMB (Physics, Chemistry, Maths, Biology)',
      why: cfg.pcmb.why, paths: cfg.pcmb.paths, interest: Math.round((pcm.interest + pcb.interest) / 2),
      aptitude: Math.round((pcm.aptitude + pcb.aptitude) / 2), fit: Math.round((pcm.fit + pcb.fit) / 2) + 1 });
  }
  streams.sort((x, y) => y.fit - x.fit);
  streams.forEach((s) => { s.band = band(s.fit); });

  // Unscored sections (Grade 11 & 12): student information and reflections
  const textOf = (q) => {
    const v = answers[q.id];
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return null;
    if (q.type === 'text') return String(v);
    if (q.type === 'multi') return v.map((i) => q.options[i]).filter(Boolean).join(', ');
    return q.options[v] ?? null;
  };
  const extras = qn.questions.filter((q) => q.dim === 'info' || q.dim === 'reflection')
    .map((q) => ({ id: q.id, section: q.dim, text: q.text, answer: textOf(q) }));

  const nextSteps = [];
  const weakApt = aptitudeAreas.filter((x) => x.pct < 60).map((x) => x.name.toLowerCase());
  if (weakApt.length) nextSteps.push(`Practise ${weakApt.join(', ')} with short daily exercises.`);
  const lowAtt = [...attitude].sort((x, y) => x.pct - y.pct).slice(0, 2).filter((g) => g.pct < 70);
  if (lowAtt.length) nextSteps.push(`Build habits around ${lowAtt.map((g) => g.name.toLowerCase()).join(' and ')} — a simple weekly plan helps.`);
  nextSteps.push(`Explore ${topInterests.map((t) => t.name.toLowerCase()).join(', ')} through books, videos, clubs or short projects.`);
  nextSteps.push(qnKey === 'senior'
    ? `Research entrance examinations, eligibility and colleges for ${streams[0].paths.slice(0, 3).join(', ')}, and discuss your options with parents, teachers or a counsellor.`
    : `Discuss the ${streams[0].key}${streams[1] ? ' and ' + streams[1].key : ''} options with your parents and teachers, alongside your subject marks.`);

  return {
    questionnaire: qnKey, title: qn.title, total, maxTotal: 100, dimensions, aptitudeAreas, interestAreas, topInterests, personality, attitude,
    values, topValues, streamsTitle: cfg.streamsTitle, streams, recommendedStreams: streams.slice(0, 2).map((s) => s.key), extras, nextSteps, unanswered,
  };
}

// ---------------------------------------------------------------- Career Discovery Assessment (questionnaire 'discover')
// Follows §3–4 of Assessor_Manual_and_Answer_Key.docx and the Scoring_and_Reliability_Workbook:
// ratings 1–5, reverse items = 6 − rating; interest area = sum of its 10 items (10–50), top three reported, within 3 points = tied;
// personality and attitude = average item score (1–5) with the manual's wording; aptitude = 1 mark per correct answer, raw only.
// A scale is not interpreted if more than 10% of its items are blank; otherwise a blank takes the student's average on that scale.
const WORDING = [
  { upTo: 2.4, label: 'Shows less of this at present', tone: 'explore' },
  { upTo: 3.5, label: 'Shows a moderate or mixed pattern', tone: 'developing' },
  { upTo: 5, label: 'Shows this often', tone: 'strong' },
];
const TIE_POINTS = 3;

function scoreDiscover(qnKey, qn, answers) {
  const has = (id) => answers[id] !== undefined && answers[id] !== null && answers[id] !== '';
  const byId = Object.fromEntries(qn.questions.map((q) => [q.id, q]));
  const ids = (s) => Array.from({ length: s.to - s.from + 1 }, (_, i) => s.from + i);
  const rating = (id) => { const v = Number(answers[id]) + 1; return byId[id].reverse ? 6 - v : v; };
  const r2 = (n) => Math.round(n * 100) / 100;

  // average of the answered items; null when more than 10% are blank
  const scale = (s) => {
    const all = ids(s), got = all.filter(has);
    const blank = all.length - got.length;
    const mean = got.length ? got.reduce((t, id) => t + rating(id), 0) / got.length : null;
    return { items: all.length, blank, mean: blank > all.length * 0.1 ? null : mean };
  };

  const interestAreas = qn.scales.interests.map((s, order) => {
    const x = scale(s);
    const sc = x.mean === null ? null : r1(x.mean * x.items);
    return { key: s.key, name: s.name, enjoys: s.enjoys, careers: s.pathways, pathways: s.pathways, score: sc, max: 5 * x.items, min: x.items,
      pct: sc === null ? null : Math.round(((sc - x.items) / (4 * x.items)) * 100), blank: x.blank, order };
  }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.order - b.order);
  const ranked = interestAreas.filter((a) => a.score !== null);
  const topInterests = ranked.slice(0, 3);
  // areas level with the third (within 3 points) are reported as tied with it
  const cut = topInterests.length === 3 ? topInterests[2].score - TIE_POINTS : Infinity;
  const tiedWithTop = ranked.slice(3).filter((a) => a.score >= cut).map((a) => a.name);
  ranked.forEach((a, i) => { a.tiedWithNext = i + 1 < ranked.length && a.score - ranked[i + 1].score <= TIE_POINTS; });

  const meanScale = (s) => {
    const x = scale(s);
    const mean = x.mean === null ? null : r1(x.mean);
    const w = mean === null ? null : WORDING.find((b) => mean <= b.upTo);
    return { key: s.key, name: s.name, about: s.about, mean, max: 5, pct: mean === null ? null : Math.round(((mean - 1) / 4) * 100),
      wording: w ? w.label : 'Not interpreted: too many questions left blank', tone: w ? w.tone : 'explore', blank: x.blank };
  };
  const personality = qn.scales.personality.map(meanScale);
  const attitude = qn.scales.attitude.map(meanScale);

  // a blank aptitude answer counts as wrong
  const aptitudeAreas = qn.aptAreas.map((ar) => {
    const got = qn.questions.filter((q) => q.area === ar.key && has(q.id) && Number(answers[q.id]) === q.correct).length;
    return { ...ar, score: got, pct: Math.round((got / ar.max) * 100) };
  });
  const aptitude = { score: aptitudeAreas.reduce((t, a) => t + a.score, 0), max: aptitudeAreas.reduce((t, a) => t + a.max, 0) };

  const rated = qn.questions.filter((q) => q.dim !== 'aptitude');
  const unanswered = qn.questions.filter((q) => !has(q.id)).length;
  const ticks = rated.filter((q) => has(q.id)).map((q) => Number(answers[q.id]));
  const sameBox = ticks.length === rated.length && new Set(ticks).size === 1;
  const notInterpreted = [...interestAreas.filter((a) => a.score === null), ...[...personality, ...attitude].filter((s) => s.mean === null)].map((s) => s.name);

  const notes = [];
  if (sameBox) notes.push('The same box was ticked for every question in Parts 1 to 3. Check with the student before using these results.');
  if (notInterpreted.length) notes.push(`Not interpreted because more than 10% of the questions were left blank: ${notInterpreted.join(', ')}.`);
  notes.push('Aptitude scores are raw marks until norms are built from your own students. The Numerical section has only 4 questions, too few for strong decisions about one student.');
  notes.push('This is the pilot version. Its reliability, validity and norms have not yet been established.');

  return {
    questionnaire: qnKey, kind: 'riasec', title: qn.title, total: null, maxTotal: null,
    interestAreas, topInterests, tiedWithTop, personality, attitude, aptitudeAreas, aptitude,
    recommendedStreams: topInterests.slice(0, 2).map((a) => a.name), topKey: topInterests[0] ? topInterests[0].name : null,
    sameBox, notes, nextSteps: notes, unanswered,
  };
}

// ---------------------------------------------------------------- admin CSV export (server.js and the prototype)
// Score columns for both kinds of result; a column that does not apply stays blank.
const CSV_SCORE_HEAD = ['Total /100', 'Interests', 'Personality', 'Attitude', 'Aptitude', 'Values', 'Numerical', 'Verbal', 'Logical', 'Applied', 'Stream 1', 'Stream 2', 'Top interests',
  ...QUESTIONNAIRES.discover.scales.interests.map((s) => `${s.name} /50`), ...[...QUESTIONNAIRES.discover.scales.personality, ...QUESTIONNAIRES.discover.scales.attitude].map((s) => `${s.name} /5`),
  `Aptitude /${QUESTIONNAIRES.discover.aptAreas.reduce((t, a) => t + a.max, 0)}`];
function csvScoreCells(r) {
  if (!r) return CSV_SCORE_HEAD.map(() => '');
  const d = Object.fromEntries((r.dimensions || []).map((x) => [x.key, `${x.score}/${x.max}`]));
  const ap = Object.fromEntries(r.aptitudeAreas.map((x) => [x.key, `${x.score}/${x.max}`]));
  const old = [r.total, d.interests, d.personality, d.attitude, d.aptitude, d.values, ap.numerical, ap.verbal, ap.logical, ap.applied,
    r.recommendedStreams[0], r.recommendedStreams[1], r.topInterests.map((t) => t.name).join('; ')];
  if (r.kind !== 'riasec') return [...old, ...CSV_SCORE_HEAD.slice(old.length).map(() => '')];
  const ia = Object.fromEntries(r.interestAreas.map((x) => [x.key, x.score]));
  return [...old, ...QUESTIONNAIRES.discover.scales.interests.map((s) => ia[s.key]), ...[...r.personality, ...r.attitude].map((s) => s.mean), r.aptitude.score];
}
// Answers as ticked: 1–5 for rating questions of the Career Discovery Assessment (what the Excel workbook takes), A–E otherwise.
const CSV_ANSWER_HEAD = Array.from({ length: Math.max(...Object.values(QUESTIONNAIRES).map((q) => q.questions.filter((x) => typeof x.id === 'number').length)) }, (_, i) => 'Q' + (i + 1));
function csvAnswerCells(qnKey, ans) {
  const qn = QUESTIONNAIRES[qnKey];
  const byId = Object.fromEntries(qn.questions.map((q) => [q.id, q]));
  return CSV_ANSWER_HEAD.map((_, i) => {
    const q = byId[i + 1], v = ans ? ans[i + 1] : null;
    if (!q || v == null) return '';
    return qn.kind === 'riasec' && q.dim !== 'aptitude' ? Number(v) + 1 : 'ABCDE'[v];
  });
}

module.exports = { score, BANDS, WORDING, CSV_SCORE_HEAD, csvScoreCells, CSV_ANSWER_HEAD, csvAnswerCells };

window.NxpathScoring = module.exports;
})();
