'use strict';
// Renders the full student report (used by student dashboard and admin drawer).
function renderReport(r, opts = {}) {
  if (r.kind === 'riasec') return renderDiscoverReport(r, opts);
  const bandBadge = (b) => `<span class="badge ${b.tone}"><span class="dot"></span>${esc(b.label)}</span>`;
  const pct = Math.round(r.total);
  const C = 2 * Math.PI * 74;
  const top = r.streams.slice(0, 2);
  const apt = r.dimensions.find((d) => d.key === 'aptitude');
  const senior = r.questionnaire === 'senior';
  const info = (r.extras || []).filter((x) => x.section === 'info' && x.answer);
  const refl = (r.extras || []).filter((x) => x.section === 'reflection' && x.answer);

  const html = `
  <div class="report">
    <section class="score-hero">
      <div class="ring">
        <svg width="170" height="170" viewBox="0 0 170 170">
          <circle cx="85" cy="85" r="74" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="14"/>
          <circle class="ring-fg" cx="85" cy="85" r="74" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"
            stroke-dasharray="${C}" stroke-dashoffset="${C}" data-target="${C * (1 - pct / 100)}" style="transition:stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)"/>
        </svg>
        <div class="val"><div><b>${r.total}</b><small>out of 100</small></div></div>
      </div>
      <div>
        <div class="small" style="opacity:.75;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Career Discovery Scorecard${r.title ? ' · ' + esc(r.title) : ''}</div>
        <h2>${opts.name ? esc(opts.name) + ', your' : 'Your'} ${senior ? 'suitable pathways' : 'suggested streams'} to explore</h2>
        <p>Based on your interests, reasoning, attitude and values together — not on the total score alone.</p>
        <div class="stream-pills">${top.map((s, i) => `<span class="stream-pill ${i === 0 ? 'top' : ''}">${i === 0 ? '★ ' : ''}${esc(s.name)}</span>`).join('')}</div>
      </div>
    </section>

    <div class="two-col">
      <section class="card card-pad">
        <div class="section-title"><h3>Five dimensions</h3></div>
        ${r.dimensions.map((d) => `
          <div class="dim-row">
            <div class="nm">${esc(d.name)} ${bandBadge(d.band)}</div>
            <div class="sc">${d.score}<small>/${d.max}</small></div>
            <div class="bar"><i class="${d.band.tone}" data-w="${d.pct}"></i></div>
          </div>`).join('')}
      </section>

      <section class="card card-pad">
        <div class="section-title"><h3>Top interest areas</h3><span class="badge brand">Top 3</span></div>
        ${r.topInterests.map((t, i) => `
          <div class="interest">
            <div class="rank">${i + 1}</div>
            <div style="flex:1">
              <h4>${esc(t.name)} <span class="muted small">· ${t.pct}%</span></h4>
              <div class="chips">${t.careers.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>
            </div>
          </div>`).join('')}
      </section>
    </div>

    <section class="card card-pad">
      <div class="section-title"><h3>${esc(r.streamsTitle || 'Academic stream fit')}</h3><span class="muted small">70% interest fit · 30% related reasoning</span></div>
      <div class="streams">
        ${r.streams.map((s, i) => `
          <div class="stream ${i < 2 ? 'rec' : ''}">
            <h4>${esc(s.name)} ${i < 2 ? '<span class="badge brand" style="margin-left:6px">Suggested</span>' : ''}</h4>
            <div class="fit">${s.fit}%</div>
            <p>${esc(s.why)} · Interest ${s.interest}% · Reasoning ${s.aptitude}%</p>
            <div class="bar" style="grid-column:1/-1;height:7px"><i class="${s.band.tone}" data-w="${s.fit}"></i></div>
            ${i < 2 ? `<div class="paths">${s.paths.map((p) => `<span class="chip">${esc(p)}</span>`).join('')}</div>` : ''}
          </div>`).join('')}
      </div>
    </section>

    <section class="card card-pad">
      <div class="section-title"><h3>Reasoning profile</h3><span class="muted small">Aptitude ${apt.score}/${apt.max}</span></div>
      <div class="apt-grid">
        ${r.aptitudeAreas.map((a) => `
          <div class="apt">
            <div class="t">${esc(a.name)}</div>
            <b>${a.score}<small>/${a.max}</small></b>
            <div class="bar" style="height:6px;margin-top:8px"><i class="${a.pct >= 80 ? 'strong' : a.pct >= 60 ? 'positive' : a.pct >= 40 ? 'developing' : 'explore'}" data-w="${a.pct}"></i></div>
            <p>${esc(a.about)}</p>
          </div>`).join('')}
      </div>
    </section>

    <div class="two-col">
      <section class="card card-pad">
        <div class="section-title"><h3>Working preferences</h3><span class="muted small">Personality</span></div>
        ${r.personality.map((g) => `<div class="mini"><span>${esc(g.name)}</span><b>${g.pct}%</b><div class="bar" style="grid-column:1/-1"><i class="${g.band.tone}" data-w="${g.pct}"></i></div></div>`).join('')}
        <p class="small muted" style="margin:6px 0 0">These are preferences, not strengths or weaknesses.</p>
      </section>
      <section class="card card-pad">
        <div class="section-title"><h3>Learning approach</h3><span class="muted small">Attitude</span></div>
        ${r.attitude.map((g) => `<div class="mini"><span>${esc(g.name)}</span><b>${g.pct}%</b><div class="bar" style="grid-column:1/-1"><i class="${g.band.tone}" data-w="${g.pct}"></i></div></div>`).join('')}
      </section>
    </div>

    <div class="${opts.admin ? 'two-col' : ''}">
      <section class="card card-pad">
        <div class="section-title"><h3>What matters most to you</h3><span class="muted small">Values</span></div>
        <div class="values-list">${(r.topValues.length ? r.topValues : r.values.slice().sort((a, b) => b.rating - a.rating).slice(0, 3))
          .map((v) => `<span class="value-tag">${esc(v.label)}</span>`).join('')}</div>
        <p class="small muted" style="margin:14px 0 0">Values show what is important to you — not what you are capable of.</p>
      </section>
      ${opts.admin && r.nextSteps ? `<section class="card card-pad admin-only">
        <div class="section-title"><h3>Recommended next steps</h3><span class="badge brand">Admin only</span></div>
        <ul class="next-steps">${r.nextSteps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      </section>` : ''}
    </div>

    ${info.length || refl.length ? `
    <div class="two-col">
      ${info.length ? `<section class="card card-pad">
        <div class="section-title"><h3>Student information</h3></div>
        <div class="extras-list">${info.map((x) => `<div><span>${esc(x.text)}</span><span>${esc(x.answer)}</span></div>`).join('')}</div>
      </section>` : ''}
      ${refl.length ? `<section class="card card-pad">
        <div class="section-title"><h3>Your reflections &amp; future preferences</h3></div>
        <div class="extras-list">${refl.map((x) => `<div><span>${esc(x.text)}</span><span>${esc(x.answer)}</span></div>`).join('')}</div>
      </section>` : ''}
    </div>` : ''}

    <p class="disclaimer">These results are exploration suggestions, not a definitive career decision. Please discuss them with your parents and teachers, and consider your subject marks and eligibility requirements before choosing a stream. ${r.unanswered ? `<b>${r.unanswered} question(s) were left unanswered.</b>` : ''}</p>
  </div>`;
  return html;
}

// ---------------------------------------------------------------- Career Discovery Assessment report
// Laid out as the customer's REPORT SAMPLE.docx: cover letter, index, how to read, interest profile, RIASEC analysis,
// personality and work habits (dials), aptitude analysis, career field map, strengths and pathways after Grade 12.
// The field map and pathways are a counsellor's judgement aid, not a calculated or validated match score.
const RIASEC = {
  realistic: { type: 'Builder', types: 'Builders', color: '#5f7f82', adj: 'Practical',
    blurb: 'Enjoy practical tasks, tools, machines, outdoor activity and seeing a solid result.',
    enjoy: 'hands-on, practical and outdoor work. Look for work where you build, fix or operate things and see a solid result',
    people: 'People with this interest like to work with their hands, tools and machines. They often learn best by doing and like to see a finished result.',
    settings: 'Workshops, building sites, farms, factories, sports grounds and the outdoors.',
    matters: 'Practical results, skill, independence and physical activity.',
    tasks: 'Building, repairing, operating machines, growing, testing equipment.',
    test: 'Try a workshop, repair or making project, and see how much you enjoy hands-on work.',
    learn: 'Learn by doing: build models, try experiments and use real objects.' },
  investigative: { type: 'Explorer', types: 'Explorers', color: '#3d6aa6', adj: 'Scientific',
    blurb: 'Enjoy asking questions, studying evidence and working out why things happen.',
    enjoy: 'finding out, analysing and experimenting. Look for work that solves problems with evidence, such as science, medicine or computing',
    people: 'People with this interest like to understand how and why things work. They enjoy ideas, evidence and solving problems step by step.',
    settings: 'Laboratories, hospitals, research centres, technology teams and universities.',
    matters: 'Curiosity, knowledge, accuracy and independent thinking.',
    tasks: 'Researching, experimenting, analysing data, diagnosing, programming.',
    test: 'Try a science project or a short online course to test your interest in research.',
    learn: 'Ask "why", and test your answers with small experiments or practice questions.' },
  artistic: { type: 'Maker of ideas', types: 'Makers of ideas', color: '#11806f', adj: 'Creative',
    blurb: 'Enjoy inventing, designing, writing or performing in their own way.',
    enjoy: 'creating and expressing ideas. Look for work with room for original thinking, such as design, media or performance',
    people: 'People with this interest like to imagine, experiment and put their own stamp on what they make. Open-ended tasks often appeal more than fixed routines.',
    settings: 'Studios, media teams, design firms, theatre and writing spaces.',
    matters: 'Originality, self-expression, beauty and freedom to try things.',
    tasks: 'Designing, writing, composing, performing, shaping images or layouts.',
    test: 'Test it by finishing creative work to a deadline and asking for feedback.',
    learn: 'Turn notes into sketches, mind maps or short stories.' },
  social: { type: 'Supporter', types: 'Supporters', color: '#e2572e', adj: 'Helping',
    blurb: 'Enjoy guiding, teaching and looking after other people.',
    enjoy: 'helping, teaching and caring. This points to work where you communicate with and support people',
    people: 'People with this interest find meaning in helping others learn, cope or grow. They often prefer talking a problem through.',
    settings: 'Schools, counselling centres, health services and community organisations.',
    matters: 'Kindness, teamwork, fairness and being useful to others.',
    tasks: 'Teaching, mentoring, listening, advising and caring.',
    test: 'Volunteer to teach or help others, and notice whether it gives you energy.',
    learn: 'Teach a topic to a friend to check your understanding.' },
  enterprising: { type: 'Initiator', types: 'Initiators', color: '#b7781f', adj: 'Leadership',
    blurb: 'Enjoy starting things, convincing others and taking the lead.',
    enjoy: 'leading, convincing and organising. Look for work where you take charge, make decisions and work with people towards a goal',
    people: 'People with this interest like to start things, lead others and take decisions. They often enjoy competition and turning ideas into action.',
    settings: 'Businesses, start-ups, sales and marketing teams, law firms and public life.',
    matters: 'Leadership, achievement, influence and taking initiative.',
    tasks: 'Leading teams, presenting, selling, negotiating, planning a business.',
    test: 'Take the lead in a school event or a small sale to test your interest in leading and convincing.',
    learn: 'Set yourself targets, and lead a study group.' },
  conventional: { type: 'Planner', types: 'Planners', color: '#12313b', adj: 'Organising',
    blurb: 'Enjoy sorting information, following a system and getting details right.',
    enjoy: 'order, records and accuracy. This can support the planning side of any work, such as production, finance or administration',
    people: 'People with this interest like order. They tend to prefer clear steps, accurate information and tasks that can be checked and completed.',
    settings: 'Offices, finance teams, publishing desks, production and operations units.',
    matters: 'Accuracy, reliability, structure and efficiency.',
    tasks: 'Keeping records, scheduling, budgeting, checking details, managing data.',
    test: 'It can help you organise any work you choose.',
    learn: 'Keep a simple timetable with clear weekly targets.' },
};
const RIASEC_ORDER = ['realistic', 'investigative', 'artistic', 'social', 'enterprising', 'conventional'];
const COMBOS = {
  'realistic+investigative': 'Engineering, robotics, agricultural science, laboratory technician work',
  'realistic+artistic': 'Architecture, product or industrial design, animation and model making, crafts',
  'realistic+social': 'Physiotherapy, sports coaching, nursing, vocational training',
  'realistic+enterprising': 'Construction or site management, running a workshop or farm business, real estate',
  'realistic+conventional': 'Surveying, quality control, logistics, technician roles',
  'investigative+artistic': 'Architecture, scientific illustration, game design, user research',
  'investigative+social': 'Medicine, psychology, nutrition, science teaching',
  'investigative+enterprising': 'Technology start-ups, management consulting, pharmaceutical marketing',
  'investigative+conventional': 'Data analysis, actuarial work, laboratory quality control, research administration',
  'artistic+social': 'Art or drama education, communication design for social causes, arts-based therapy (needs further training)',
  'artistic+enterprising': 'Advertising, film and event production, fashion business, media start-ups',
  'artistic+conventional': 'Publishing, user experience design, media production, archiving',
  'social+enterprising': 'Law, human resources, public relations, school leadership',
  'social+conventional': 'Human resources, school administration, programme coordination',
  'enterprising+conventional': 'Banking, business administration, chartered accountancy, operations management',
};
// what each trait's score suggests and something to try: [shown less, moderate or mixed, shown often]
const TRAITS = {
  extraversion: { short: 'Extraversion', poles: ['Quiet, reserved', 'Outgoing, social'], strength: 'Confidence with people', says: [
    ['You may prefer quiet settings and smaller groups, and recharge on your own.', 'Speak up once in each group task, and keep time to work alone.'],
    ['You may be comfortable both with others and on your own, depending on the situation.', 'Try one group project and one solo project, and notice which gives you energy.'],
    ['You often enjoy company, conversation and lively activity.', 'Balance group time with quiet time for focused study.']] },
  openness: { short: 'Openness', poles: ['Practical, familiar', 'Curious, imaginative'], strength: 'Openness to new ideas', says: [
    ['You may prefer familiar ways and practical ideas to new or abstract ones.', 'Try one new activity each month, and notice what you learn from it.'],
    ['You have a mixed pattern of interest in new ideas and familiar ways.', 'Sample one unfamiliar art form, subject or short course.'],
    ['You often enjoy new ideas, imagination and different ways of doing things.', 'Pick one idea and follow it through to a finished piece of work.']] },
  agreeableness: { short: 'Agreeableness', poles: ['Direct, firm', 'Cooperative, caring'], strength: 'Consideration for others', says: [
    ['You may be direct, and focus on the task more than on keeping everyone happy.', 'Ask how others see a problem before you decide.'],
    ['You can be both cooperative and firm, depending on the situation.', 'Notice when you help others and when you stand your ground.'],
    ['You often show respect, consideration and willingness to help.', 'Practise saying no politely and giving honest feedback.']] },
  workhabits: { short: 'Work habits', poles: ['Easy-going, flexible', 'Planned, steady'], strength: 'Steady work habits', says: [
    ['Planning, finishing work and keeping going may not come easily yet.', 'Break big tasks into small steps and tick them off each day.'],
    ['You plan and keep going some of the time, but not always.', 'Use a simple to-do list for homework and deadlines.'],
    ['You often plan, persist and meet commitments.', 'Keep a weekly planner for exams, forms and project work.']] },
};
// two or three sentences per reasoning section: [all correct, most, about half or some, few]
const APT_TEXT = {
  verbal: ['You answered every question on spelling, word meaning, grammar and logic in words. This is a clear strength in this test. It is useful for reading-heavy courses, writing, presenting and law entrance papers.',
    'You did well on spelling, word meaning, grammar and reasoning with words. This supports reading-heavy courses, writing and presenting.',
    'You answered some of the questions on spelling, word meaning and grammar. Reading every day and learning new words can build this further.',
    'Spelling, word meaning and grammar are areas to build. Daily reading and writing practice helps, and these skills matter for most courses.'],
  applied: ['You answered every question on forces, tools, machines and everyday science. This is a strength for engineering, technical and practical design work.',
    'You handled most questions on forces, tools, machines and everyday science. This may help in practical subjects such as engineering, product design or technician work.',
    'You answered some questions on forces, tools and machines. Hands-on projects and science practicals can build this further.',
    'Forces, tools and machines are an area to build. Practical activities such as repairs or model making can help.'],
  numerical: ['You answered every question on percentages, rates, fractions, ratios and number patterns. This is a strength in this test, useful for science, commerce, data work and architecture.',
    'You handled most questions on percentages, rates, fractions, ratios and number patterns. With only five questions, compare this with your school mathematics marks. It matters for accounting, banking, data work and architecture.',
    'This is the area to check further. With only five questions, one answer changes the score by 20 points in 100, so it does not show that you are weak at mathematics. Compare it with your school marks. It matters for accounting, banking, data work and architecture.',
    'This is the area to check further. With only five questions, one answer changes the score by 20 points in 100, so compare it with your school mathematics marks before deciding anything. Practice with everyday sums can help.'],
  logical: ['You solved every question on patterns, codes, order and drawing conclusions. This is a strength for computing, law, management and competitive examinations.',
    'You solved most questions on patterns, codes and drawing conclusions. This supports problem-solving subjects such as computing, law and management.',
    'You solved some of the pattern and deduction questions. Puzzles, coding games and practice papers can sharpen this.',
    'Patterns, codes and deduction are an area to build. Regular puzzles and practice questions help.'],
};
// career fields: the interest areas, reasoning sections and personal traits each draws on, and courses after Grade 12
const FIELDS = [
  { name: 'Engineering and technology', int: ['realistic', 'investigative'], apt: ['numerical', 'applied', 'logical'], must: 'numerical', traits: ['workhabits'],
    courses: [['B.E. / B.Tech', 'JEE Main, state engineering entrance', 'Civil, mechanical, electrical or software engineer', 'Maths and physics marks']] },
  { name: 'Medicine and health sciences', int: ['investigative', 'social'], apt: ['verbal', 'logical', 'numerical'], traits: ['agreeableness', 'workhabits'],
    courses: [['MBBS / BDS / AYUSH', 'NEET-UG', 'Doctor, dentist', 'Biology, long years of study'], ['B.Sc Nursing / Allied Health', 'NEET or college test', 'Nurse, physiotherapist, lab technologist', 'Biology in Grade 12']] },
  { name: 'Science and research', int: ['investigative'], apt: ['numerical', 'logical'], traits: ['openness', 'workhabits'],
    courses: [['B.Sc (Physics, Chemistry, Biology, Maths)', 'CUET or merit', 'Scientist, researcher (needs further study)', 'Postgraduate study plan']] },
  { name: 'Computing and data', int: ['investigative', 'conventional'], apt: ['numerical', 'logical'], must: 'numerical', traits: ['workhabits'],
    courses: [['BCA / B.Sc Computer Science or Data Science', 'CUET, college test or JEE Main', 'Software developer, data analyst', 'Maths in Grade 12']] },
  { name: 'Design (communication, UX, fashion)', int: ['artistic'], apt: ['verbal', 'applied'], traits: ['openness'],
    courses: [['B.Des (Design)', 'NID DAT, NIFT, UCEED', 'UX, graphic, product or fashion designer', 'Portfolio, subject rules']] },
  { name: 'Media, journalism and content', int: ['artistic', 'enterprising'], apt: ['verbal'], traits: ['extraversion', 'openness'],
    courses: [['BA Journalism / Mass Communication', 'CUET or college test', 'Reporter, content creator, public relations', 'Writing samples']] },
  { name: 'Law', int: ['enterprising'], apt: ['verbal', 'logical'], traits: ['extraversion'],
    courses: [['BA/BBA LL.B (Law)', 'CLAT, AILET', 'Lawyer, legal advisor, policy work', 'Reading load, marks']] },
  { name: 'Psychology, counselling, social work', int: ['social'], apt: ['verbal'], traits: ['agreeableness'],
    courses: [['BA Psychology', 'CUET or merit', 'Counselling and HR; psychologist needs further study', 'Further study plan']] },
  { name: 'Teaching and training', int: ['social'], apt: ['verbal'], traits: ['agreeableness', 'extraversion'],
    courses: [['BA / B.Sc with B.Ed, or integrated B.Ed', 'CUET, state B.Ed admission', 'Teacher, trainer', 'B.Ed after the degree']] },
  { name: 'Performing and visual arts', int: ['artistic'], apt: ['applied'], traits: ['openness', 'extraversion'],
    courses: [['BFA / Performing Arts', 'Aptitude test or audition', 'Artist, illustrator, performer', 'Portfolio or audition']] },
  { name: 'Business and administration', int: ['enterprising', 'conventional'], apt: ['numerical', 'verbal'], traits: ['extraversion', 'workhabits'],
    courses: [['BBA / B.Com', 'CUET, IPMAT, college test', 'Manager, marketing, entrepreneur, administrator', 'Maths requirement']] },
  { name: 'Architecture', int: ['artistic', 'realistic'], apt: ['numerical', 'applied'], must: 'numerical', traits: ['openness'],
    courses: [['B.Arch', 'NATA / JEE Main Paper 2', 'Architect, planner', 'Maths and required subjects']] },
  { name: 'Accounting, banking and data', int: ['conventional'], apt: ['numerical'], must: 'numerical', traits: ['workhabits', 'extraversion'],
    courses: [['B.Com / CA / CMA', 'CA Foundation, CUET', 'Accountant, banker, auditor', 'Maths and accounts']] },
  { name: 'Agriculture and environment', int: ['realistic', 'investigative'], apt: ['applied'], traits: ['workhabits'],
    courses: [['B.Sc Agriculture / Environmental Science', 'ICAR AIEEA, state tests, CUET', 'Agronomist, environmental officer', 'Biology or chemistry']] },
  { name: 'Technical and skilled trades', int: ['realistic'], apt: ['applied'], traits: ['workhabits'],
    courses: [['Diploma / ITI', 'Polytechnic or ITI admission', 'Electrician, technician, mechanic', 'Hands-on training']] },
  { name: 'Sports and fitness', int: ['realistic', 'social'], apt: ['applied'], traits: ['extraversion'],
    courses: [['B.P.Ed / B.Sc Sports Science', 'College test, sports trials', 'Coach, fitness trainer', 'Fitness, sports record']] },
];
const RATING = { Strong: 2, Some: 1, Check: 0, Less: 0 };

function renderDiscoverReport(r, opts = {}) {
  const fmt1 = (n) => (n == null ? '—' : Number(n).toFixed(1));
  const num = (n) => (n == null ? '—' : String(Math.round(n * 10) / 10));
  const area = Object.fromEntries(r.interestAreas.map((a) => [a.key, a]));
  const trait = Object.fromEntries([...r.personality, ...r.attitude].map((t) => [t.key, t]));
  const apt = Object.fromEntries(r.aptitudeAreas.map((a) => [a.key, a]));
  const top = r.topInterests;
  const tied = r.interestAreas.filter((a) => r.tiedWithTop.includes(a.name));
  const band = (m) => (m == null ? -1 : m <= 2.4 ? 0 : m <= 3.5 ? 1 : 2);
  const bandWord = ['Less', 'Moderate', 'Often'];
  const icon = (k, size = 40) => `<img class="rx-ic" src="img/riasec/${k}.png" width="${size}" height="${size}" alt="">`;

  // ----- charts (inline SVG, colours from the sample)
  const radar = () => {
    const cx = 250, cy = 160, R = 105;
    const pt = (i, f) => { const ang = -Math.PI / 2 + (i * Math.PI) / 3; return [cx + R * f * Math.cos(ang), cy + R * f * Math.sin(ang)]; };
    const ring = (f) => RIASEC_ORDER.map((_, i) => pt(i, f).join(',')).join(' ');
    const val = (k) => (area[k].score == null ? 0 : (area[k].score - 10) / 40);
    const poly = RIASEC_ORDER.map((k, i) => pt(i, val(k)).join(',')).join(' ');
    const labels = RIASEC_ORDER.map((k, i) => {
      const [x, y] = pt(i, 1.2), anchor = x < cx - 5 ? 'end' : x > cx + 5 ? 'start' : 'middle';
      return `<text x="${x.toFixed(1)}" y="${(y + (i === 0 ? -6 : i === 3 ? 14 : 4)).toFixed(1)}" text-anchor="${anchor}" font-size="13" font-weight="700" fill="${RIASEC[k].color}">${esc(area[k].name)} <tspan fill="#43585f" font-weight="600">${num(area[k].score)}</tspan></text>`;
    }).join('');
    return `<svg class="rx-radar" viewBox="0 0 500 320" role="img" aria-label="Interest scores on the six RIASEC types">
      ${[0.25, 0.5, 0.75, 1].map((f) => `<polygon points="${ring(f)}" fill="none" stroke="${f === 1 ? '#34c5a0' : '#cfe3e8'}" stroke-width="${f === 1 ? 2 : 1}"/>`).join('')}
      ${RIASEC_ORDER.map((_, i) => { const [x, y] = pt(i, 1); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#dcebef"/>`; }).join('')}
      <polygon points="${poly}" fill="rgba(8,145,178,.18)" stroke="#0891b2" stroke-width="2.5"/>
      ${RIASEC_ORDER.map((k, i) => { const [x, y] = pt(i, val(k)); return `<circle cx="${x}" cy="${y}" r="5.5" fill="${RIASEC[k].color}" stroke="#fff" stroke-width="2"/>`; }).join('')}
      ${labels}
    </svg>`;
  };
  const dial = (t) => {
    const cx = 80, cy = 78, R = 58, w = 20;
    const ang = (v) => Math.PI * (1 - (v - 1) / 4);
    const arc = (a, b, color) => {
      const p = (v) => [cx + R * Math.cos(ang(v)), cy - R * Math.sin(ang(v))];
      const [x1, y1] = p(a), [x2, y2] = p(b);
      return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
    };
    const m = t.mean == null ? null : Math.min(5, Math.max(1, t.mean));
    const needle = m == null ? '' : (() => { const a = ang(m); return `<line x1="${cx}" y1="${cy}" x2="${(cx + (R + 6) * Math.cos(a)).toFixed(1)}" y2="${(cy - (R + 6) * Math.sin(a)).toFixed(1)}" stroke="#16353d" stroke-width="5" stroke-linecap="round"/>`; })();
    return `<div class="dial"><svg viewBox="0 0 160 92" role="img" aria-label="${esc(TRAITS[t.key].short)} ${fmt1(t.mean)} out of 5">
        ${arc(1, 2.43, '#d5e0e2')}${arc(2.47, 3.53, '#f8d9a6')}${arc(3.57, 5, '#a9d8cf')}${needle}<circle cx="${cx}" cy="${cy}" r="7" fill="#16353d"/></svg>
      <div class="dial-poles"><i>${esc(TRAITS[t.key].poles[0])}</i><i>${esc(TRAITS[t.key].poles[1])}</i></div>
      <b>${fmt1(t.mean)} / 5</b><span>${esc(TRAITS[t.key].short)}</span></div>`;
  };
  // Aptitude colours, as the customer chose: by the percentage correct, so sections of different lengths compare fairly
  // (67% and above green, 45–66% yellow, below 45% red), in pastel shades. fill = tiles and bars, line = outlines, ink = the score text (darker, so it stays readable).
  const APT_COLORS = {
    green: { fill: '#a8dcc5', line: '#7cc3a5', ink: '#1f7a5c' },
    yellow: { fill: '#f9e0a0', line: '#ecc76a', ink: '#946400' },
    red: { fill: '#f6b9b3', line: '#e8908a', ink: '#b3463d' },
  };
  const aptColor = (a) => { const p = Math.round(a.score / a.max * 100); return APT_COLORS[p >= 67 ? 'green' : p >= 45 ? 'yellow' : 'red']; };
  const tiles = (a) => { const c = aptColor(a); return `<div class="tiles-row"><span class="tiles-name">${esc(a.name.replace(' Reasoning', '').replace(' and ', ' & '))}</span>
      <span class="tiles">${Array.from({ length: a.max }, (_, i) => `<i style="${i < a.score ? `background:${c.fill};border-color:${c.line}` : `border-color:${c.line}`}"></i>`).join('')}</span>
      <b style="color:${c.ink}">${a.score}/${a.max}</b></div>`; };

  // ----- career field map: interest, reasoning and personal style rated Strong / Some / Check
  const rateInterest = (f) => { const best = Math.max(...f.int.map((k) => area[k].score ?? 0)); return best >= 33 ? 'Strong' : best >= 25 ? 'Some' : 'Less'; };
  const rateReasoning = (f) => {
    if (f.must && apt[f.must].pct < 60) return 'Check';
    const avg = f.apt.reduce((t, k) => t + apt[k].pct, 0) / f.apt.length;
    return avg >= 80 ? 'Strong' : avg >= 60 ? 'Some' : 'Check';
  };
  const rateStyle = (f) => {
    const ms = f.traits.map((k) => trait[k].mean).filter((m) => m != null);
    if (!ms.length) return 'Some';
    const avg = ms.reduce((t, m) => t + m, 0) / ms.length;
    return avg >= 3.6 ? 'Strong' : avg >= 2.5 ? 'Some' : 'Less';
  };
  const fields = FIELDS.map((f, order) => ({ ...f, order, interest: rateInterest(f), reasoning: rateReasoning(f), style: rateStyle(f) }))
    .map((f) => ({ ...f, weight: RATING[f.interest] * 2 + RATING[f.reasoning] + RATING[f.style] }))
    .sort((a, b) => b.weight - a.weight || a.order - b.order);
  const shownFields = fields.slice(0, 9);
  const chip = (v) => `<span class="fit-chip fit-${v.toLowerCase()}">${v}</span>`;

  // ----- strengths and learning ideas
  const bestApt = [...r.aptitudeAreas].sort((a, b) => b.pct - a.pct || b.max - a.max)[0]; // on a tie, the longer section
  const strengths = [];
  if (bestApt && bestApt.pct === 100) strengths.push(`Full score on ${bestApt.name.toLowerCase()}.`);
  else if (bestApt && bestApt.pct >= 75) strengths.push(`A good score on ${bestApt.name.toLowerCase()} (${bestApt.score} of ${bestApt.max}).`);
  if (top[0]) strengths.push(`${RIASEC[top[0].key].adj} interest (${top[0].name}) as your leading area.`);
  const often = Object.keys(TRAITS).filter((k) => trait[k] && band(trait[k].mean) === 2).map((k) => TRAITS[k].strength);
  if (often.length) strengths.push(often.map((s, i) => (i ? s.toLowerCase() : s)).join(often.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1') + '.');
  const learn = [...new Set(top.map((a) => RIASEC[a.key].learn))];
  if (band(trait.extraversion?.mean) === 2) learn.push('Study with a partner or a small group, and talk ideas through aloud.');
  if (band(trait.workhabits?.mean) === 0) learn.push('Use short study blocks of about 25 minutes with breaks.');

  const meaning = (a, i) => {
    let s = i === 0 ? 'Your leading interest. ' + RIASEC[a.key].test : RIASEC[a.key].test;
    if (a.key === 'social' && band(trait.agreeableness?.mean) === 2) s = (i === 0 ? 'Your leading interest. ' : '') + `Alongside your Agreeableness score of ${fmt1(trait.agreeableness.mean)}, it supports trying people-facing work.`;
    if (a.key === 'conventional' && apt.numerical && apt.numerical.pct < 60) s += ' Check your numerical skill before choosing number-heavy work.';
    return s;
  };
  const listed = [...top, ...tied];
  const pairs = [];
  for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) {
    const k = RIASEC_ORDER.indexOf(top[i].key) < RIASEC_ORDER.indexOf(top[j].key) ? `${top[i].key}+${top[j].key}` : `${top[j].key}+${top[i].key}`;
    pairs.push([`${top[i].name} + ${top[j].name}`, COMBOS[k]]);
  }
  const aptSorted = [...r.aptitudeAreas].sort((a, b) => b.pct - a.pct || b.max - a.max);
  const aptLevel = (a) => (a.pct === 100 ? 0 : a.pct >= 75 ? 1 : a.pct >= 40 ? 2 : 3);
  const pathways = shownFields.filter((f) => f.interest !== 'Less').slice(0, 6).flatMap((f) => f.courses);
  const firstName = opts.name || '';

  const st = opts.student || {};
  const coverRow = (k, v) => (v ? `<div><span>${k}</span><b>${esc(v)}</b></div>` : '');
  const cover = `
    <section class="rx-cover">
      <aside class="rx-cover-side">
        <svg class="rx-cover-mark" viewBox="0 0 120 104" aria-hidden="true">${[0, 1, 2].map((n) => { const s = 52 - n * 15; return `<polygon points="${[0, 1, 2, 3, 4, 5].map((v) => { const a = Math.PI / 3 * v - Math.PI / 2; return `${(60 + s * Math.cos(a)).toFixed(1)},${(52 + s * Math.sin(a)).toFixed(1)}`; }).join(' ')}" fill="none" stroke="rgba(255,255,255,${0.35 - n * 0.08})" stroke-width="2"/>`; }).join('')}</svg>
        <div class="rx-cover-who"><small>Prepared for</small><h2>${esc(opts.fullName || firstName || 'Student')}</h2>
          ${coverRow('User ID', st.id)}${coverRow('Class', [st.grade, st.board].filter(Boolean).join(', '))}${coverRow('School', st.school)}${coverRow('Assessment taken', st.date)}
        </div>
      </aside>
      <div class="rx-cover-main">
        <img class="rx-cover-logo" src="img/email-logo.png" alt="Nxpath" width="150" height="48">
        <div class="rx-cover-title"><small>Nxpath Career Navigator</small><h1>Career Discovery Report</h1><p>Discover Your Potential. Define Your Direction.</p></div>
        <div class="rx-cover-grid">${RIASEC_ORDER.map((k) => `<div class="rx-cover-type${top.length && top[0].key === k ? ' is-lead' : top.some((a) => a.key === k) ? ' top' : ''}"><img src="img/riasec/${k}.png" alt=""><b>${esc(RIASEC[k].types)}</b><span>${esc(k[0].toUpperCase() + k.slice(1))}</span></div>`).join('')}</div>
        ${top.length ? `<div class="score-hero solo rx-cover-hero"><div>
          <div class="small" style="opacity:.75;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Career Discovery Scorecard</div>
          <h2>${firstName ? esc(firstName) + ', your' : 'Your'} three leading interest types</h2>
          <p>From what you enjoy most. Use them to explore pathways with your parents, teachers and counsellor.</p>
          <div class="stream-pills">${top.map((a, i) => `<span class="stream-pill ${i === 0 ? 'top' : ''}">${i === 0 ? '★ ' : ''}${esc(RIASEC[a.key].type)} (${esc(a.name)})</span>`).join('')}</div>
        </div></div>` : ''}
        <p class="rx-cover-foot">A personal report for the student and family · www.nxpath.in</p>
      </div>
    </section>`;

  return `
  <div class="report rx">
    ${cover}
    <section class="card card-pad rx-letter">
      <img src="img/email-logo.png" alt="Nxpath" width="150" height="48" class="rx-logo">
      <p><b>Dear ${esc(opts.fullName || firstName || 'Student')},</b></p>
      <p>Thank you for choosing NXPATH Career Navigator to be a part of your career guidance journey.</p>
      <p>Every student has unique interests, abilities, strengths and aspirations. Understanding these individual qualities is an important first step towards making informed academic and career decisions.</p>
      <p>We are pleased to present your personalised Student Career Assessment Report. This report offers insights into your career interests, aptitude, personality preferences and attitude towards learning and personal development.</p>
      <p>Our aim is not to decide your career for you, but to help you discover your potential, explore possibilities and identify pathways that align with your individual profile.</p>
      <p>Remember, your assessment report is a starting point for exploration, not a final definition of who you are or what you can become.</p>
      <p class="rx-tag">Discover Your Potential. Define Your Direction.</p>
      <p>Warm regards,<br><b>Team NXPATH</b></p>
      <div class="rx-index"><b>Index</b>
        <ol><li>Psychometric analysis: how to read this report</li><li>Interest profile</li><li>Personality and work habits</li><li>Aptitude analysis</li><li>Career field map</li><li>Career pathways</li></ol>
      </div>
    </section>

    <section class="score-hero solo">
      <div>
        <div class="small" style="opacity:.75;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Career Discovery Scorecard${r.title ? ' · ' + esc(r.title) : ''}</div>
        <h2>${firstName ? esc(firstName) + ', your' : 'Your'} three leading interest types</h2>
        <p>From what you enjoy most. Use them to explore pathways with your parents, teachers and counsellor.</p>
        <div class="stream-pills">${top.map((a, i) => `<span class="stream-pill ${i === 0 ? 'top' : ''}">${i === 0 ? '★ ' : ''}${esc(RIASEC[a.key].type)} (${esc(a.name)})</span>`).join('')}</div>
      </div>
    </section>

    <section class="card card-pad rx-s1">
      <div class="section-title"><h3><span class="rx-num">1</span>How to read this report</h3><span class="muted small">Psychometric analysis</span></div>
      <table class="rx-table"><thead><tr><th>Section</th><th>What it looked at</th><th>How it was scored</th></tr></thead><tbody>
        <tr><td><b>Interests</b></td><td>Activities you enjoy, in six areas</td><td>10 to 50 for each area</td></tr>
        <tr><td><b>Personality</b></td><td>How you usually are</td><td>Average of 1 to 5</td></tr>
        <tr><td><b>Work habits</b></td><td>How you handle study and duties</td><td>Average of 1 to 5</td></tr>
        <tr><td><b>Aptitude</b></td><td>Numbers, words, applied problems and logic</td><td>Correct answers out of ${r.aptitude.max}</td></tr>
      </tbody></table>
    </section>

    <section class="card card-pad">
      <div class="section-title"><h3><span class="rx-num">2</span>Interest profile</h3><span class="muted small">Each area 10–50</span></div>
      <div class="two-col rx-gap">
        <div>
          ${r.interestAreas.map((a) => `
            <div class="dim-row">
              <div class="nm">${icon(a.key, 26)} ${esc(a.name)} ${top.some((t) => t.key === a.key) ? '<span class="badge brand">Top 3</span>' : ''}</div>
              <div class="sc">${num(a.score)}<small>/${a.max}</small></div>
              <div class="bar"><i style="background:${RIASEC[a.key].color}" data-w="${a.pct ?? 0}"></i></div>
            </div>`).join('')}
          <p class="small muted" style="margin:10px 0 0">Areas within 3 points of each other are treated as tied.</p>
        </div>
        <div class="rx-radar-wrap">${radar()}</div>
      </div>
      <div class="rx-areas">
        ${listed.map((a, i) => `
          <div class="rx-area" style="border-left-color:${RIASEC[a.key].color}">
            <h4 style="color:${RIASEC[a.key].color}">${esc(a.name)}: ${num(a.score)} / 50</h4>
            <p>${i < top.length ? 'You enjoy' : 'You show some enjoyment of'} ${esc(RIASEC[a.key].enjoy)}.</p>
          </div>`).join('')}
      </div>
    </section>

    <section class="card card-pad rx-riasec">
      <div class="section-title"><h3>Interest analysis (RIASEC)</h3></div>
      <p class="muted">RIASEC groups interests into six types. Most people are a mix of several.</p>
      <div class="rx-types">
        ${RIASEC_ORDER.map((k) => `<div class="rx-type">${icon(k, 44)}<div><b style="color:${RIASEC[k].color}">${esc(area[k].name)}: the ${esc(RIASEC[k].types)}</b><span>${esc(RIASEC[k].blurb)}</span></div></div>`).join('')}
      </div>
      <h4 class="rx-h4">Your three leading types</h4>
      <ol class="rx-lead">${top.map((a) => `<li>${icon(a.key, 28)} <b>${esc(RIASEC[a.key].type)}</b> (${esc(a.name)})</li>`).join('')}</ol>
      ${tied.length ? `<p class="small">${tied.map((a) => `<b>${esc(a.name)}</b> (${num(a.score)})`).join(', ')} ${tied.length > 1 ? 'are' : 'is'} within 3 points of ${esc(top[2].name)} (${num(top[2].score)}), so ${tied.length > 1 ? 'they are' : 'it is'} treated as level with your third area.</p>` : ''}
      ${top.map((a, i) => `
        <div class="rx-detail" style="--c:${RIASEC[a.key].color}">
          <div class="rx-detail-head">${icon(a.key, 48)}<div><h4>${esc(a.name)}: ${num(a.score)} / 50</h4><p>${esc(RIASEC[a.key].people)}</p></div></div>
          <table class="rx-table"><tbody>
            <tr><td>Settings you may enjoy</td><td>${esc(RIASEC[a.key].settings)}</td></tr>
            <tr><td>What may matter to you</td><td>${esc(RIASEC[a.key].matters)}</td></tr>
            <tr><td>Typical work tasks</td><td>${esc(RIASEC[a.key].tasks)}</td></tr>
            <tr><td>What this means for you</td><td>${esc(meaning(a, i))}</td></tr>
          </tbody></table>
        </div>`).join('')}
      ${pairs.length ? `<h4 class="rx-h4">How your types combine</h4>
      <table class="rx-table"><thead><tr><th>Combination</th><th>Ideas to explore</th></tr></thead><tbody>
        ${pairs.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join('')}
      </tbody></table>` : ''}
    </section>

    <section class="card card-pad">
      <div class="section-title"><h3><span class="rx-num">3</span>Personality and work habits</h3><span class="muted small">Average 1–5</span></div>
      <div class="dials">${[...r.personality, ...r.attitude].map(dial).join('')}</div>
      <p class="small muted">Dial zones: grey means shown less at present, amber means a moderate or mixed pattern, and green means shown often. These are not good or bad scores.</p>
      <table class="rx-table rx-traits"><thead><tr><th>Trait</th><th>Score</th><th>What your score suggests</th><th>Try this</th></tr></thead><tbody>
        ${[...r.personality, ...r.attitude].map((t) => { const b = band(t.mean); return `<tr>
          <td class="rx-trait-name"><b>${esc(TRAITS[t.key].short)}</b></td>
          <td class="rx-trait-score"><b>${fmt1(t.mean)} / 5</b><div><span class="fit-chip fit-${b === 2 ? 'strong' : b === 1 ? 'some' : 'less'}">${b < 0 ? 'Not interpreted' : bandWord[b]}</span></div></td>
          <td>${b < 0 ? 'Too many questions were left blank to read this scale.' : esc(TRAITS[t.key].says[b][0])}</td><td>${b < 0 ? '—' : esc(TRAITS[t.key].says[b][1])}</td></tr>`; }).join('')}
      </tbody></table>
      <h4 class="rx-h4">How you may like to learn</h4>
      <p class="small muted" style="margin-top:-4px">These are ideas to test, drawn from your pattern as a whole, and were not measured directly.</p>
      <ul class="rx-list">${learn.slice(0, 4).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    </section>

    <section class="card card-pad">
      <div class="section-title"><h3><span class="rx-num">4</span>Aptitude analysis</h3><span class="muted small">Correct answers · total ${r.aptitude.score} of ${r.aptitude.max}</span></div>
      <div class="rx-apt">
        <div class="tiles-chart">${aptSorted.map(tiles).join('')}</div>
        <div class="apt-compare">
          ${aptSorted.map((a) => `<div class="mini"><span>${esc(a.name)}</span><b>${a.pct}%</b><div class="bar" style="grid-column:1/-1"><i style="background:${aptColor(a).fill}" data-w="${a.pct}"></i></div></div>`).join('')}
          <p class="small muted" style="margin:0">Share of questions answered correctly in each section, so sections of different lengths can be compared.</p>
        </div>
      </div>
      ${aptSorted.map((a) => `
        <div class="rx-area" style="border-left-color:${aptColor(a).line}">
          <h4>${esc(a.name)}: ${a.score} of ${a.max}</h4>
          <p>${esc(APT_TEXT[a.key] ? APT_TEXT[a.key][aptLevel(a)] : '')}</p>
        </div>`).join('')}
    </section>

    <section class="card card-pad">
      <div class="section-title"><h3><span class="rx-num">5</span>Bringing it together: career field map</h3></div>
      <p class="muted">This map compares each field with your results. It is a counsellor’s judgement aid, not a calculated or validated match score.</p>
      <div class="table-scroll"><table class="rx-table rx-map"><thead><tr><th>Career field</th><th>Interest</th><th>Reasoning</th><th>Personal style</th></tr></thead><tbody>
        ${shownFields.map((f) => `<tr><td><b>${esc(f.name)}</b></td><td>${chip(f.interest)}</td><td>${chip(f.reasoning)}</td><td>${chip(f.style)}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="small muted">${chip('Strong')} your results clearly support this. ${chip('Some')} partly supports it. ${chip('Check')} gather more evidence first. ${chip('Less')} shown less at present.</p>
      ${strengths.length ? `<h4 class="rx-h4">Your strengths</h4><ul class="rx-list">${strengths.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
    </section>

    <section class="card card-pad">
      <div class="section-title"><h3><span class="rx-num">6</span>Pathways to explore after Grade 12</h3></div>
      <div class="table-scroll"><table class="rx-table"><thead><tr><th>Course</th><th>Entrance or admission route</th><th>Sample careers</th><th>Check first</th></tr></thead><tbody>
        ${pathways.map((c) => `<tr><td><b>${esc(c[0])}</b></td><td>${esc(c[1])}</td><td>${esc(c[2])}</td><td>${esc(c[3])}</td></tr>`).join('')}
      </tbody></table></div>
    </section>

    ${opts.admin && r.notes && r.notes.length ? `<section class="card card-pad admin-only">
      <div class="section-title"><h3>Notes for the counsellor</h3><span class="badge brand">Admin only</span></div>
      <ul class="next-steps">${r.notes.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    </section>` : ''}

    <p class="disclaimer">These results are starting points for a discussion, not decisions. Please talk them over with your parents, teachers or counsellor, alongside your subject marks. Results alone should not be used to choose or reject a stream. ${r.unanswered ? `<b>${r.unanswered} question(s) were left unanswered.</b>` : ''}</p>
  </div>`;
}

function animateReport(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$('[data-w]', root).forEach((el) => { el.style.width = Math.max(2, el.dataset.w) + '%'; });
    $$('.ring-fg', root).forEach((el) => { el.style.strokeDashoffset = el.dataset.target; });
  }));
}
