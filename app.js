(() => {
'use strict';

/* ---------- helpers ---------- */
const KEY = 'liftlog.v1';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const r2 = n => Math.round(n * 100) / 100;
const fmt = n => (n == null || isNaN(n)) ? '–' : String(r2(n));
const same = (a, b) => Math.abs(a - b) < 1e-6;
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
const dateStr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; // local yyyy-mm-dd
const todayStr = () => dateStr(new Date());
const shortDate = s => s.split('-').reverse().join('/'); // yyyy-mm-dd -> dd/mm/yyyy
const niceDate = s => `${new Date(s + 'T00:00').toLocaleDateString('en', { weekday: 'short' })} ${shortDate(s)}`;
const clock = ms => { // running timer: 4:05, 1:04:05
  const s = Math.max(0, Math.floor(ms / 1000)), p = n => String(n).padStart(2, '0'), h = Math.floor(s / 3600);
  return (h ? h + ':' + p(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p(s % 60);
};
const duration = ms => { const m = Math.max(1, Math.round(ms / 60000)); return (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`).replace(/ /g, '\u00a0'); };
const whole = n => Math.round(n).toLocaleString('en');
const monday = (shift = 0) => { const d = new Date(); return dateStr(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7 + shift * 7)); }; // of this week, or shift weeks away
const e1rm = (w, r) => r > 0 ? w * (1 + r / 30) : 0; // Epley estimate

/* ---------- state ---------- */
function fresh() {
  return {
    v: 4,
    settings: { repMin: 7, repMax: 10, rest: 90 },
    custom: [],          // user-created exercises
    prefs: {},           // per-exercise overrides {repMin, repMax, inc, rest}
    days: [],            // routines {id, name, exercises, sets: {exId: planned [{w,r}], or just how many once it has been logged}}
    sessions: [],        // {id, date, createdAt, ms (workout length), dayId, dayName, entries:[{exId, sets:[{w,r}], off}]}
    overrides: [],       // manual "next weight" settings {id, exId, date, createdAt, w}
    draft: null,
    ui: {},
    sync: null,          // last online backup {uid, at, items}, see account.js
  };
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const d = JSON.parse(raw); migrate(d); return Object.assign(fresh(), d, { ui: Object.assign(fresh().ui, d.ui) }); }
  } catch (e) { /* storage blocked or corrupt */ }
  return fresh();
}
// v1 shipped preset exercises in each routine, v2 three empty routines, v3 starts with none.
// Only untouched presets are removed. v4 keeps weights and reps typed before a workout in the routine.
function migrate(d) {
  if ((d.v || 1) < 2) dropPresetExercises(d);
  if ((d.v || 1) < 3) dropPresetRoutines(d);
  if (d.v >= 4) return;
  const x = d.draft, day = x && !x.started && [d.ui && d.ui.form, ...d.days].find(r => r && r.id === x.dayId);
  if (day) for (const id in x.entries) if (x.entries[id].touched) (day.sets = day.sets || {})[id] = x.entries[id].sets;
  d.v = 4;
}
function dropPresetRoutines(d) {
  const V2 = { 'd-chest-biceps': 'Chest + Biceps', 'd-shoulders-back': 'Shoulders + Back', 'd-legs': 'Legs' };
  const live = d.draft && d.draft.started && d.draft.dayId;
  d.days = (d.days || []).filter(x => x.exercises.length || V2[x.id] !== x.name || x.id === live);
}
function dropPresetExercises(d) {
  const V1 = {
    'd-chest-biceps': 'barbell-bench-press,incline-dumbbell-press,cable-fly,barbell-curl,hammer-curl,incline-dumbbell-curl',
    'd-shoulders-back': 'seated-dumbbell-press,lateral-raise,rear-delt-fly,lat-pulldown,barbell-row,seated-cable-row',
    'd-legs': 'back-squat,romanian-deadlift,leg-press,lying-leg-curl,leg-extension,standing-calf-raise',
  };
  (d.days || []).forEach(x => { if (V1[x.id] === x.exercises.join()) x.exercises = []; });
  if (d.draft && !Object.values(d.draft.entries || {}).some(e => e.sets.some(s => s.done))) d.draft = null;
}
let S = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); dispatchEvent(new Event('saved')); }
  catch (e) { toast('Could not save — browser storage is blocked'); }
}

// used by account.js to back up and restore
window.store = {
  get: () => S,
  reset() { S = fresh(); render(); },
  apply(data, sync) { // data: merged with other devices, or null if nothing changed here
    S.sync = sync;
    if (!data) return save();
    const live = S.draft && S.draft.started && S.days.find(d => d.id === S.draft.dayId);
    if (live && !data.days.some(d => d.id === live.id)) data.days.push(live); // deleted elsewhere during a workout
    Object.assign(S, data, { settings: { ...fresh().settings, ...data.settings } });
    const { order } = S.settings, pos = d => order.includes(d.id) ? order.indexOf(d.id) : order.length;
    if (order) S.days.sort((a, b) => pos(a) - pos(b)); // routines made since the last reorder stay at the end
    if (document.activeElement.matches('input')) save(); else render(); // don't close the keyboard
  },
};

const allEx = () => LIBRARY.concat(S.custom);
function exById(id) {
  return allEx().find(e => e.id === id) || { id, name: id, muscle: '?', equip: 'barbell', missing: true };
}
function cfg(id) {
  const e = exById(id), p = S.prefs[id] || {};
  return {
    repMin: p.repMin ?? S.settings.repMin,
    repMax: p.repMax ?? S.settings.repMax,
    inc: p.inc ?? EQUIP_INC[e.equip] ?? 2.5,
    rest: p.rest ?? S.settings.rest ?? 90, // seconds, 0 = off
  };
}
const byTime = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0);

/* ---------- progression engine ----------
   Replays every session for an exercise and keeps a "working weight":
   - all sets at the working weight reach the top of the rep range  -> working weight goes up
   - best set inside the range                                      -> same weight, beat your reps
   - below the range, or you dropped the weight                      -> a "miss"; working weight is kept
   - 2 misses in a row                                               -> working weight steps down
   - sessions marked "off day" are kept in history but ignored here
   So one bad week never drags your target down.                         */
function analyze(id) {
  const c = cfg(id);
  const items = [];
  for (const s of S.sessions) {
    const e = s.entries.find(x => x.exId === id);
    if (e && e.sets.length) items.push({ kind: 's', date: s.date, createdAt: s.createdAt, e });
  }
  for (const o of S.overrides) if (o.exId === id) items.push({ kind: 'o', date: o.date, createdAt: o.createdAt, w: o.w });
  items.sort(byTime);

  let working = null, misses = 0, missed = [], note = null, lastOff = false, last = null;
  const points = [];

  for (const it of items) {
    if (it.kind === 'o') { working = it.w; misses = 0; missed = []; note = { k: 'manual' }; lastOff = false; continue; }
    const sets = it.e.sets;
    const top = Math.max(...sets.map(s => s.w));
    const atTop = sets.filter(s => same(s.w, top));
    const reps = atTop.map(s => s.r);
    const best = Math.max(...reps);
    const allTop = reps.every(r => r >= c.repMax);
    last = { date: it.date, sets, top, best, off: !!it.e.off };
    points.push({ date: it.date, v: Math.max(...sets.map(s => e1rm(s.w, s.r))), off: !!it.e.off });

    if (it.e.off) { lastOff = true; continue; }
    lastOff = false;

    if (working === null) working = top;
    if (top > working + 1e-6) {
      if (best >= c.repMin) working = top;           // went heavier and made it: new baseline
      else { note = { k: 'heavy', w: top }; continue; } // tried heavier, too much: nothing changes
    }
    if (same(top, working)) {
      if (allTop) { working = r2(top + c.inc); misses = 0; missed = []; note = { k: 'up', from: top }; }
      else if (best >= c.repMin) { misses = 0; missed = []; note = { k: 'hold', w: top, reps }; }
      else { misses++; missed.push({ top, best }); note = { k: 'miss', w: top, best, date: it.date }; }
    } else {
      misses++; missed.push({ top, best }); note = { k: 'drop', w: top, date: it.date };
    }
    if (misses >= 2) {
      const from = working;
      const proven = missed.filter(m => m.best >= c.repMin && m.top < from).map(m => m.top);
      working = Math.max(0, r2(proven.length ? Math.min(Math.max(...proven), from - c.inc) : from - c.inc));
      misses = 0; missed = [];
      note = { k: 'deload', from };
    }
  }

  let rec = null;
  if (working !== null) {
    const kg = `${fmt(working)} kg`;
    const why = {
      up:     () => `hit ${c.repMax}+ reps on every set at ${fmt(note.from)} kg → add ${fmt(c.inc)} kg`,
      hold:   () => `in range at ${fmt(note.w)} kg — same weight, add a rep. Go up once every set hits ${c.repMax}`,
      miss:   () => `below ${c.repMin} reps on ${shortDate(note.date)} — one rough session doesn't count, retry ${kg}`,
      drop:   () => `dropped to ${fmt(note.w)} kg on ${shortDate(note.date)} — not counted as a step back, retry ${kg}`,
      deload: () => `missed ${fmt(note.from)} kg twice in a row → step back to ${kg} and build up again`,
      heavy:  () => `${fmt(note.w)} kg was too heavy for ${c.repMin} reps — stay at ${kg}`,
      manual: () => `weight set manually`,
    };
    const target = note && note.k === 'hold' ? `beat ${note.reps.join('·')}` : `${c.repMin}+ reps`;
    const tag = !note ? '' : { up: '↑', hold: '=', miss: '↻', drop: '↻', deload: '↓', heavy: '=', manual: '•' }[note.k];
    let text = note ? why[note.k]() : '';
    if (lastOff) text = `last session marked off day, ignored · ` + text;
    rec = { w: working, target, why: text, tag, k: note && note.k };
  } else if (last) {
    rec = { w: last.top, target: `${c.repMin}+ reps`, why: 'only off days logged so far', tag: '•', k: 'off' };
  }
  return { rec, last, points, cfg: c, misses };
}

function setsText(sets) {
  // "60 × 10, 10, 9 · 50 × 12"
  const groups = [];
  for (const s of sets) {
    const g = groups[groups.length - 1];
    if (g && same(g.w, s.w)) g.r.push(s.r); else groups.push({ w: s.w, r: [s.r] });
  }
  return groups.map(g => `${fmt(g.w)} × ${g.r.join(', ')}`).join(' · ');
}

/* ---------- draft workout ---------- */
const isLive = () => !!(S.draft && S.draft.started);
// the routine on screen: being edited, in a workout, or opened from the first page
const currentDay = () => S.ui.form || S.days.find(d => d.id === (isLive() ? S.draft.dayId : location.hash.split('/')[1]));
const draftHasReps = d => d && Object.values(d.entries).some(e => e.sets.some(s => num(s.r)));
function getDraft(day) {
  if (!S.draft || S.draft.dayId !== day.id) S.draft = { dayId: day.id, date: todayStr(), off: false, entries: {} };
  const d = S.draft;
  if (Object.values(d.entries).some(e => e.sets.some(s => s.done))) d.started = true; // workouts logged before the start button existed
  // a live workout has its own exercise list, so changes don't touch the routine until you choose to at finish
  if (d.started && !d.list) d.list = [...new Set(day.exercises.concat(d.extra || []))];
  return d;
}
const exerciseList = day => day !== S.ui.form && isLive() ? S.draft.list : day.exercises;
function getEntry(d, exId, day) {
  let en = d.entries[exId];
  if (!en || !en.touched || !d.started) { // before the workout starts, the routine is what counts
    const a = analyze(exId);
    const w = a.rec ? a.rec.w : '';
    const planned = (day.sets || {})[exId];
    const n = planned || (a.last ? Math.max(1, Math.min(6, a.last.sets.length)) : 3);
    en = d.entries[exId] = { sets: Array.isArray(planned) ? planned.map(s => ({ ...s })) : Array.from({ length: n }, () => ({ w: w === '' ? '' : String(w), r: '' })), off: en ? en.off : false, touched: false };
  }
  return en;
}
// what you did in the last two sessions of an exercise, newest first; each set shows its own beside the weight
const pastSets = exId => S.sessions.map(s => ({ ...s, e: s.entries.find(e => e.exId === exId) })).filter(s => s.e).sort(byTime).slice(-2).reverse().map(s => s.e.sets);
function lastCell(past, i) {
  const rows = past.map(sets => sets[i]).filter(Boolean).map(s => `${fmt(s.w)} × ${s.r}`);
  return `<span class="last">${rows.length ? rows.map(t => `<span>${t}</span>`).join('') : '–'}</span>`;
}
function hintFor(exId) {
  const d = S.draft; if (!d) return '';
  const en = d.entries[exId]; if (!en || en.off || d.off) return '';
  const a = analyze(exId); if (!a.rec || a.rec.k === 'off') return '';
  const done = en.sets.filter(s => num(s.r) && num(s.w) !== null).map(s => ({ w: num(s.w), r: num(s.r) }));
  if (!done.length) return '';
  const top = Math.max(...done.map(s => s.w));
  const best = Math.max(...done.filter(s => same(s.w, top)).map(s => s.r));
  if (top < a.rec.w - 1e-6 || best < a.cfg.repMin) return 'below plan — if you weren\'t feeling it, tick "off day" so this session is ignored';
  return '';
}

/* ---------- views ---------- */
const app = $('#app');

const route = hash => (hash.slice(1) || 'today').split('/')[0];
let from = 'exercises'; // page an exercise was opened from: 'today', 'routine/<id>' or 'exercises'
function nav() {
  let r = route(location.hash);
  if (r === 'ex') r = route('#' + from);
  if (r === 'routine') r = 'today';
  if (r === 'exercises') r = 'settings'; // the list lives under settings
  document.querySelectorAll('header nav a').forEach(a => a.classList.toggle('on', a.dataset.r === r));
}

// round body-part icon: the stats figure cropped around that part, with the part lit up
const ICON_BOX = { biceps: '106 70 100 100', triceps: '106 70 100 100', core: '30 92 140 140', back: '30 62 140 140', legs: '26 176 148 148' };
function icon(m) {
  const d = (m === 'back' ? BODY.back : { ...BODY.back, ...BODY.front })[m] || '';
  const half = `<path opacity=".3" d="${BODY_SHAPE}"/><path d="${d}"/>`;
  return `<span class="icon" data-m="${esc(m)}"><svg viewBox="${ICON_BOX[m] || '22 6 156 156'}" aria-hidden="true">${half}<g transform="matrix(-1 0 0 1 200 0)">${half}</g></svg></span>`;
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const doneSets = en => en.sets.filter(s => s.done).length;
const setCount = en => (doneSets(en) ? `${doneSets(en)} of ` : '') + plural(en.sets.length, 'set');

// top of a routine: name field while creating or editing, title and timer during a workout
function routineBar(day, live) {
  if (live) return `<div class="routine"><h2>${esc(day.name)}</h2>${S.draft.startedAt ? `<span class="timer" role="timer" aria-label="workout time">${clock(Date.now() - S.draft.startedAt)}</span>` : ''}</div>`;
  if (day === S.ui.form) return `<div class="routine"><input class="day-name" value="${esc(day.name)}" placeholder="routine name" aria-label="routine name" maxlength="40"></div>`;
  return `<div class="view-nav"><a class="back" href="#today">‹ routines</a><button class="link edit-day">edit</button></div><div class="routine"><h2>${esc(day.name)}</h2></div>
    <p class="sub">${plural(day.exercises.length, 'exercise')} · ${plural(day.exercises.reduce((n, id) => n + getEntry(S.draft, id, day).sets.length, 0), 'set')}</p>`;
}
// weights, reps and sets entered outside a workout belong to the routine
function planSets(day, exId) { if (!isLive()) (day.sets = day.sets || {})[exId] = S.draft.entries[exId].sets.map(s => ({ ...s })); }
// once an exercise is logged or its next weight is set by hand, the routine keeps only its number of sets
function unplan(day, exId) { const p = day.sets && day.sets[exId]; if (Array.isArray(p)) day.sets[exId] = p.length; }
function closeForm(hash) {
  Object.assign(S.ui, { adding: false, form: null, backup: null });
  if (hash && hash !== location.hash) location.hash = hash; else render();
}

// rest times in 15 s steps up to 5 min
const restOptions = sel => Array.from({ length: 21 }, (_, i) => i * 15).map(s => `<option value="${s}" ${s === sel ? 'selected' : ''}>${s ? clock(s * 1000) : 'off'}</option>`).join('');

// one day in the week row or the calendar; a trained day opens its workout
function dayCell(d, on, style = '') {
  const n = +d.slice(8), today = d === todayStr() ? ' today' : '';
  return on ? `<button class="on${today}" data-date="${d}" ${style} aria-haspopup="dialog" aria-label="${n}, trained, show workout">${n}</button>` : `<span class="${today}" ${style}>${n}</span>`;
}
function showDay(date) {
  showWorkouts(niceDate(date), S.sessions.filter(s => s.date === date).sort(byTime).map(s => [s, s.dayName || '']));
}
// the sheet: [session, line above it] for a day, or for the workout you just finished
function showWorkouts(title, list) {
  const dlg = $('#day'), box = (n, unit) => `<div><b>${n}</b><span>${unit}${n === 1 ? '' : 's'}</span></div>`, min = s => s.ms ? Math.max(1, Math.round(s.ms / 60000)) : '–';
  $('h3', dlg).textContent = title;
  $('div', dlg).innerHTML = list.map(([s, text]) => `<p class="sub">${esc(text)}</p>
    <div class="nums">${box(min(s), 'minute')}${box(totals([s]).sets, 'set')}<div><b>${whole(totals([s]).weight)}</b><span>kg lifted</span></div></div>
    <ul class="items">${s.entries.map(e => exItem(e.exId, `<b>${esc(exById(e.exId).name)}</b>`, e.off ? 'off day' : isBest(s, e) ? '<span class="t-up">↑ new best</span>' : '', e.sets)).join('')}</ul>`).join('');
  dlg.showModal(); $('div', dlg).scrollTop = 0;
}
// better than every earlier session of that exercise, by estimated 1-rep max, or by reps when no weight is logged
function isBest(s, e) {
  const top = x => Math.max(...x.sets.map(({ w, r }) => e1rm(w, r) || r / 1000));
  const before = S.sessions.filter(x => byTime(x, s) < 0).flatMap(x => x.entries.filter(y => y.exId === e.exId));
  return before.length > 0 && top(e) > Math.max(...before.map(top)) + 1e-6;
}
$('#day').addEventListener('click', ev => { if (ev.target.id === 'day') ev.target.close(); }); // tapped outside the sheet

// first page: this week, the routine that is up next, then the others
function viewHome() {
  if (!S.days.length) return `<h2>Create your first routine</h2><p class="muted">Name it, for example Push or Legs, then add its exercises. Used PhaseLift before? Sign in at the top right to get your workouts back.</p><div class="finish"><button class="btn new-day">create routine</button></div>`;
  const log = S.sessions.slice().sort(byTime).reverse(), trained = new Set(log.map(s => s.date)), now = new Date();
  const goal = S.settings.goal ?? 3, count = log.filter(s => s.date >= monday() && s.date < monday(1)).length;
  const week = [...'MTWTFSS'].map((l, i) => {
    const d = dateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7 + i)), on = trained.has(d);
    return `<div><i>${l}</i>${dayCell(d, on)}</div>`;
  }).join('');
  // the split loops in your order: the routine after the last one you did is next, then the rest follow
  const done = log.find(s => S.days.some(d => d.id === s.dayId)), at = done ? S.days.findIndex(d => d.id === done.dayId) + 1 : 0;
  const [next, ...others] = S.days.slice(at).concat(S.days.slice(0, at));
  const parts = day => { // body parts, most exercises first
    const n = {}; day.exercises.forEach(id => { const m = exById(id).muscle; n[m] = (n[m] || 0) + 1; });
    return Object.keys(n).sort((a, b) => n[b] - n[a]);
  };
  const last = day => { const s = log.find(x => x.dayId === day.id); return s ? `last ${niceDate(s.date)}` : 'not done yet'; };
  const lit = parts(next), order = S.ui.order && others.length;
  return `<h2 class="goal">This week <span>${count < goal ? `<b>${count}</b> of ${goal} workouts` : `<b>${plural(count, 'workout')}</b>, goal reached`}</span></h2>
    <div class="week">${week}</div><div class="goal-bar" aria-hidden="true">${Array.from({ length: goal }, (_, i) => `<i class="${i < count ? 'on' : ''}"></i>`).join('')}</div>
    <section class="next" data-m="${esc(lit[0] || '')}">
      <div class="next-text"><span class="sub">up next</span><a class="next-name" href="#routine/${next.id}">${esc(next.name)}</a>
        <span class="sub">${plural(next.exercises.length, 'exercise')}</span><span class="sub">${last(next)}</span></div>
      <div class="figures">${['front', 'back'].map(side => figure(side, m => lit.includes(m) ? `data-m="${m}" style="--heat:var(--c)"` : 'class="skin"')).join('')}</div>
      ${next.exercises.length ? `<button class="btn start-btn" data-day="${next.id}">start workout</button>` : ''}
    </section>
    <h3 class="routines-head">${order ? 'Routine order' : others.length ? 'Then' : 'Routines'}<span>${others.length ? `<button class="link order-days">${order ? 'done' : 'reorder'}</button>` : ''}${order ? '' : '<button class="link new-day">+ new</button>'}</span></h3>
    ${others.length ? `<ul class="plain routines">${(order ? S.days : others).map((d, i, all) => `<li><span class="icons">${parts(d).slice(0, 3).map(icon).join('')}</span>${order
      ? `<b class="about">${esc(d.name)}</b><button class="link mv-day" data-i="${i}" data-d="-1" aria-label="move ${esc(d.name)} up" ${i ? '' : 'disabled'}>↑</button><button class="link mv-day" data-i="${i}" data-d="1" aria-label="move ${esc(d.name)} down" ${i < all.length - 1 ? '' : 'disabled'}>↓</button>`
      : `<span class="about"><a href="#routine/${d.id}">${esc(d.name)}</a><span class="sub">${plural(d.exercises.length, 'exercise')} · ${last(d)}</span></span>`}</li>`).join('')}</ul>` : ''}`;
}

// an exercise with every set as a chip: in a routine, and in a finished workout
function setChip({ w, r }, min) {
  if (!w) return `<span>${esc(r) || min + '+'} <i>reps</i></span>`;
  return `<span>${esc(w)} <i>×</i> ${esc(r) || min + '+'}</span>`;
}
function exItem(id, name, note, sets) {
  const { muscle } = exById(id);
  return `<li data-m="${esc(muscle)}">${icon(muscle)}<div><p>${name}<span class="sub">${note}</span></p><div class="chips">${sets.map(s => setChip(s, cfg(id).repMin)).join('')}</div></div></li>`;
}
function routineList(day) {
  return `<ul class="items">${day.exercises.map(id => {
    const { rest } = cfg(id);
    return exItem(id, `<a href="#ex/${encodeURIComponent(id)}">${esc(exById(id).name)}</a>`, `rest ${rest ? clock(rest * 1000) : 'off'}`, getEntry(S.draft, id, day).sets);
  }).join('')}</ul>`;
}
const finished = en => en.sets.every(s => s.done);
function viewRoutine() {
  const day = currentDay();
  if (!day) return viewHome();
  const d = getDraft(day);
  const list = exerciseList(day), edit = day === S.ui.form; // form: unsaved copy of the routine being created or edited
  const open = edit || d.started; // otherwise the routine is only shown
  const editBar = edit ? `<div class="edit-bar"><button class="link cancel-day">cancel</button>${!d.started && S.days.some(x => x.id === day.id) ? `<button class="link danger del-day" data-day="${day.id}">delete</button>` : ''}<button class="btn save-day">save</button></div>` : '';
  const actions = edit ? ''
    : d.started ? '<button class="btn finish-btn">finish workout</button><button class="discard-btn" aria-label="discard workout" aria-expanded="false"><span>discard</span></button>'
    : list.length ? '<button class="btn start-btn">start workout</button>' : '';
  let h = editBar + routineBar(day, d.started);
  if (d.started && draftHasReps(d) && d.date !== todayStr()) h += `<p class="note">Unfinished workout from ${esc(niceDate(d.date))}. Finish or discard it.</p>`;
  if (actions) h += `<div class="finish">${actions}</div>`;
  if (d.started && !edit) h += `<div class="meta">
      <span>${esc(niceDate(d.date))}</span>
      <label class="check"><input type="checkbox" class="sess-off" ${d.off ? 'checked' : ''}> off day</label>
      <button class="link edit-day">edit</button>
    </div>`;
  if (!list.length) h += `<p class="muted">No exercises in this routine yet. ${open ? 'Add the ones you want below.' : 'Tap edit to add some.'}</p>`;
  if (!open) return list.length ? h + routineList(day) : h;
  h += `<div class="plan${edit ? ' editing' : ''}">`;
  // a workout shows one exercise at a time, starting with the first unfinished one
  if (!edit && !list.includes(S.ui.open)) S.ui.open = list.find(id => !finished(getEntry(d, id, day)));
  list.forEach((exId, idx) => {
    const ex = exById(exId), a = analyze(exId), en = getEntry(d, exId, day);
    const rec = a.rec, past = edit ? [] : pastSets(exId);
    h += `<section class="ex${S.ui.open === exId ? ' open' : ''}${finished(en) ? ' fin' : ''}" data-ex="${esc(exId)}" data-m="${esc(ex.muscle)}">
      ${icon(ex.muscle)}
      <div class="ex-head">
        <a class="ex-name" href="#ex/${encodeURIComponent(exId)}">${esc(ex.name)}</a>
        <span class="sub">${esc(ex.muscle)} · <span class="count">${setCount(en)}</span></span>
        ${rec ? `<span class="target"><span class="tag t-${rec.k}">${rec.tag}</span> ${fmt(rec.w)} kg × ${esc(rec.target)}</span>` : ''}
      </div>
      ${edit ? `<p class="tools"><button class="link mv" data-d="-1" ${idx === 0 ? 'disabled' : ''}>↑ up</button><button class="link mv" data-d="1" ${idx === list.length - 1 ? 'disabled' : ''}>↓ down</button><button class="link rm">remove</button></p>` : ''}
      <div class="fold"><div><div class="sets${past.length ? ' has-last' : ''}"><p class="row units" aria-hidden="true"><span></span>${past.length ? `<span>last${past.length > 1 ? ' two' : ''}</span>` : ''}<span>kg</span><span></span><span>reps</span></p>${en.sets.map((s, i) => `
        <div class="set${s.done ? ' done' : ''}"><div class="row"><span class="n">${i + 1}</span>${past.length ? lastCell(past, i) : ''}<input class="w" data-i="${i}" inputmode="decimal" value="${esc(s.w)}" aria-label="weight set ${i + 1}"><span class="u">×</span><input class="r" data-i="${i}" inputmode="numeric" value="${esc(s.r)}" placeholder="${rec && rec.k === 'hold' ? '' : a.cfg.repMin}" aria-label="reps set ${i + 1}"><button class="done-set" data-i="${i}" aria-pressed="${!!s.done}" aria-label="mark set ${i + 1} done" ${d.started && !edit ? '' : 'disabled'}>✓</button>${en.sets.length > 1 ? `<button class="link del-set" data-i="${i}" aria-label="remove set">×</button>` : ''}</div></div>`).join('')}
      </div>
      <div class="ex-foot"><button class="link add-set">+ set</button><label class="rest-pick">rest <select class="rest-time">${restOptions(a.cfg.rest)}</select></label><label class="check"><input type="checkbox" class="ex-off" ${en.off ? 'checked' : ''}> off day</label></div>
      <p class="hint">${esc(hintFor(exId))}</p></div></div>
    </section>`;
  });
  h += `<div class="add">
      <button class="link toggle-add">add exercise</button>
      <div class="add-box" ${S.ui.adding || !list.length ? '' : 'hidden'}>
        <input class="search add-q" placeholder="search, e.g. curl, rdl, lateral" value="${esc(S.ui.addQ || '')}">
        <div class="add-results">${addResults(day)}</div>
      </div>
    </div></div>`;
  return h;
}

function search(q) {
  const t = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!t.length) return [];
  return allEx().filter(e => { const hay = `${e.name} ${e.muscle} ${e.sub || ''} ${e.equip} ${e.aliases || ''}`.toLowerCase(); return t.every(x => hay.includes(x)); });
}
function addResults(day) {
  const q = S.ui.addQ || '';
  if (!q.trim()) return '';
  const res = search(q).slice(0, 12);
  if (!res.length) return `<p class="muted">Nothing found. <a href="#exercises">Create a custom exercise</a>.</p>`;
  return `<ul class="plain">${res.map(e => `<li data-add="${esc(e.id)}"><span>${esc(e.name)} <span class="muted">${esc(e.muscle)}</span></span><button class="link add-ex" ${exerciseList(day).includes(e.id) ? 'disabled' : ''}>add</button></li>`).join('')}</ul>`;
}

function viewHistory() {
  const ss = S.sessions.slice().sort(byTime).reverse();
  if (!ss.length) return `<h2>History</h2><p class="muted">Nothing logged yet.</p>`;
  return `<h2>History</h2>` + ss.map(s => `
    <section class="sess">
      <div class="ex-head"><div><b>${esc(niceDate(s.date))}</b><p class="muted">${[s.dayName && esc(s.dayName), s.ms && duration(s.ms)].filter(Boolean).join(' · ')}</p></div><button class="link del-sess" data-id="${s.id}">delete</button></div>
      <ul class="plain">${s.entries.map((e, i) => `<li><span class="part-name" data-m="${esc(exById(e.exId).muscle)}">${esc(exById(e.exId).name)}</span><span class="muted">${esc(setsText(e.sets))}${e.off ? ' · off day' : ''}</span><button class="link del-entry" data-id="${s.id}" data-i="${i}" aria-label="remove ${esc(exById(e.exId).name)}">×</button></li>`).join('')}</ul>
    </section>`).join('');
}

/* ---------- stats ---------- */
let monthShift = 0; // 0 = this month, -1 = last month
function calendar() {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth() + monthShift;
  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), blanks = (first.getDay() + 6) % 7; // weeks start on Monday
  const trained = new Set(S.sessions.map(s => s.date));
  let count = 0, cells = '';
  for (let i = 1; i <= days; i++) {
    const ds = dateStr(new Date(y, m, i)), on = trained.has(ds);
    count += on;
    cells += dayCell(ds, on, i === 1 ? `style="grid-column:${blanks + 1}"` : '');
  }
  const older = S.sessions.some(s => s.date < dateStr(first));
  return `<section class="cal">
    <div class="cal-head"><b>${first.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</b><span class="muted">${count} day${count === 1 ? '' : 's'}</span>
      <button class="link month" data-d="-1" aria-label="previous month" ${older ? '' : 'disabled'}>‹</button><button class="link month" data-d="1" aria-label="next month" ${monthShift < 0 ? '' : 'disabled'}>›</button></div>
    <div class="cal-grid">${[...'MTWTFSS'].map(d => `<i>${d}</i>`).join('')}${cells}</div>
  </section>`;
}
const totals = list => {
  const sets = list.flatMap(s => s.entries).flatMap(e => e.sets);
  return { weight: sets.reduce((n, { w, r }) => n + w * r, 0), sets: sets.length, time: list.reduce((n, s) => n + (s.ms || 0), 0) };
};
// the last 12 weeks as bars, this week last
function trend() {
  const by = S.ui.trend || 'weight', text = n => by === 'weight' ? `${whole(n)} kg` : by === 'time' ? (n ? duration(n) : '0 min') : plural(n, 'set');
  const weeks = Array.from({ length: 12 }, (_, i) => totals(S.sessions.filter(s => s.date >= monday(i - 11) && s.date < monday(i - 10)))[by]);
  const max = Math.max(...weeks) || 1;
  return `<section class="trend">
    <p><b>${text(weeks[11])}</b> ${{ weight: 'lifted', sets: 'done', time: 'trained' }[by]} this week</p>
    <div class="bars" role="img" aria-label="per week, oldest first: ${weeks.map(text).join(', ')}">${weeks.map(n => `<i style="height:${Math.round(n / max * 100)}%"></i>`).join('')}</div>
    <p class="axis"><span>${shortDate(monday(-11)).slice(0, 5)}</span><span>this week</span></p>
    <div class="pick">${['weight', 'sets', 'time'].map(k => `<button data-trend="${k}" aria-pressed="${k === by}">${k}</button>`).join('')}</div>
  </section>`;
}
// per body part since a date: sets, volume (kg x reps), training load and average strength change, each split by sub-muscle
function muscleStats(since) {
  const row = name => ({ name, sets: 0, vol: 0, load: 0, gains: [] });
  const list = MUSCLES.map(m => ({ ...row(m), subs: PARTS[m].map(row) }));
  const recent = S.sessions.filter(s => s.date >= since);
  for (const id of new Set(recent.flatMap(s => s.entries.map(e => e.exId)))) {
    const ex = exById(id), part = list.find(x => x.name === ex.muscle); if (!part) continue;
    const sn = ex.sub || 'other'; // custom exercises made before sub-muscles existed
    let sub = part.subs.find(x => x.name === sn); if (!sub) part.subs.push(sub = row(sn));
    const points = analyze(id).points, best = Math.max(...points.map(p => p.v));
    const sets = recent.flatMap(s => s.entries).filter(e => e.exId === id).flatMap(e => e.sets);
    // first session against the better of the last two, so one bad day doesn't read as lost strength
    const v = points.filter(p => !p.off && p.v > 0 && p.date >= since).map(p => p.v);
    for (const o of [part, sub]) {
      sets.forEach(({ w, r }) => {
        o.sets++; o.vol += w * r;
        // load: reps x weight as a share of your best on that exercise, so heavy leg lifts don't drown out curls
        o.load += r * (best ? w / best : .7); // .7: bodyweight sets have no logged weight
      });
      if (v.length > 1) o.gains.push(Math.max(...v.slice(-2)) / v[0] - 1);
    }
  }
  // body parts are compared with each other, sub-muscles with all other sub-muscles
  for (const rows of [list, list.flatMap(x => x.subs)]) {
    const max = Math.max(...rows.map(x => x.load)) || 1;
    rows.forEach(x => {
      x.heat = Math.min(4, Math.floor(x.load / max * 5)); // five steps, 0 = lacking, 4 = trained
      x.gain = x.gains.length ? Math.round(x.gains.reduce((p, q) => p + q) / x.gains.length * 100) : null;
    });
  }
  return list.sort((x, y) => y.load - x.load);
}
// body figure; paint(part) gives the attributes that colour it
function figure(side, paint) {
  const half = `<path class="skin" d="${BODY_SHAPE}"/>${Object.entries(BODY[side]).map(([m, d]) => `<path d="${d}" ${paint(m)}/>`).join('')}`;
  // hexagon lines in the card colour cut the muscles into tiles
  return `<figure><svg viewBox="8 2 184 394" aria-hidden="true">
    <pattern id="hex-${side}" width="6.928" height="12" patternUnits="userSpaceOnUse" patternTransform="translate(100)"><path d="M0 2 L3.464 0 L6.928 2 V6 L3.464 8 L0 6 Z M3.464 8 V12"/></pattern>
    <g>${half}</g><g transform="matrix(-1 0 0 1 200 0)">${half}</g><rect width="200" height="400" fill="url(#hex-${side})"/></svg><figcaption>${side}</figcaption></figure>`;
}
function viewStats() {
  const since = new Date(); since.setDate(since.getDate() - 27);
  const stats = muscleStats(dateStr(since));
  const colour = i => `style="--heat:var(--h${i})"`, heat = m => colour(stats.find(x => x.name === m).heat);
  const gain = g => g === null ? '<span class="muted">–</span>' : g > 0 ? `<span class="t-up">↑ ${g}%</span>` : g < 0 ? `<span class="t-deload">↓ ${-g}%</span>` : '<span class="muted">=</span>';
  const cells = x => `<span class="name${x.sets ? '' : ' muted'}"><i ${colour(x.heat)}></i>${x.name}</span><span>${x.sets}</span><span>${Math.round(x.vol).toLocaleString('en')}</span><span>${gain(x.gain)}</span>`;
  return `<h2>Stats</h2>${trend()}
    <h3>Calendar</h3>${calendar()}
    <h3>Last 4 weeks</h3>
    <section class="body">
      <div class="figures">${figure('front', heat)}${figure('back', heat)}</div>
      <div class="heat-bar"><span>lacking</span>${[0, 1, 2, 3, 4].map(i => `<i ${colour(i)}></i>`).join('')}<span>trained</span></div>
      <p class="cols"><span></span><span>sets</span><span>volume</span><span>strength</span></p>
      ${stats.map(x => `<div class="part"><button class="cols" aria-expanded="false">${cells(x)}</button><div class="drawer"><div>${x.subs.map(y => `<p class="cols">${cells(y)}</p>`).join('')}</div></div></div>`).join('')}
    </section>`;
}

function viewExercises() {
  const q = S.ui.exQ || '';
  return `<p><a class="back" href="#settings">← settings</a></p>
    <h2>Exercises</h2>
    <input class="search ex-q" placeholder="search ${allEx().length} exercises" value="${esc(q)}">
    <div class="ex-list">${exList(q)}</div>
    <h3>Create custom exercise</h3>
    <form class="custom">
      <input name="name" placeholder="name" aria-label="name" required maxlength="60">
      <select name="part" aria-label="muscle">${MUSCLES.map(m => `<optgroup label="${m}">${PARTS[m].map(s => `<option value="${m}:${s}">${s}</option>`).join('')}</optgroup>`).join('')}</select>
      <select name="equip" aria-label="equipment">${Object.keys(EQUIP_INC).map(m => `<option>${m}</option>`).join('')}</select>
      <button class="btn">add</button>
    </form>`;
}
function exList(q) {
  const list = q.trim() ? search(q) : allEx();
  if (!list.length) return `<p class="muted">Nothing found — create it below.</p>`;
  return MUSCLES.concat('?').map(m => {
    const xs = list.filter(e => (MUSCLES.includes(e.muscle) ? e.muscle : '?') === m);
    if (!xs.length) return '';
    return `<h3 class="titled">${m === '?' ? 'other' : icon(m) + m}</h3><ul class="plain">${xs.map(e => {
      const a = analyze(e.id);
      return `<li><a href="#ex/${encodeURIComponent(e.id)}">${esc(e.name)}</a><span class="muted">${a.rec ? `next ${fmt(a.rec.w)} kg` : esc(e.equip)}</span></li>`;
    }).join('')}</ul>`;
  }).join('');
}

function chart(points) {
  const ps = points.filter(p => p.v > 0);
  if (ps.length < 2) return `<p class="muted">Log two sessions to see your strength trend.</p>`;
  const W = 600, H = 140, P = 8;
  const vs = ps.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const x = i => P + i * (W - 2 * P) / (ps.length - 1);
  const y = v => H - P - (v - lo) / span * (H - 2 * P);
  const line = ps.map((p, i) => p.off ? null : `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).filter(Boolean).join(' ');
  return `<figure class="chart">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="estimated one-rep max over time">
      <polyline points="${line}" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
    </svg>
    <div class="dots">${ps.map((p, i) => `<span class="dot ${p.off ? 'off' : ''} ${i === ps.length - 1 ? 'now' : ''}" style="left:${(x(i) / W * 100).toFixed(2)}%;top:${(y(p.v) / H * 100).toFixed(2)}%" title="${esc(niceDate(p.date))}: ${fmt(p.v)} kg${p.off ? ' (off day)' : ''}"></span>`).join('')}</div>
    <figcaption><span>${esc(shortDate(ps[0].date))}</span><span>estimated 1-rep max · ${fmt(lo)}–${fmt(hi)} kg · hollow = off day</span><span>${esc(shortDate(ps[ps.length - 1].date))}</span></figcaption>
  </figure>`;
}

function viewExercise(id) {
  const ex = exById(id), a = analyze(id), c = a.cfg, p = S.prefs[id] || {};
  const hist = S.sessions.filter(s => s.entries.some(e => e.exId === id)).sort(byTime).reverse();
  return `<p><a class="back" href="#${from}">← ${from === 'exercises' ? from : 'workout'}</a></p>
    <div class="titled">${icon(ex.muscle)}<h2>${esc(ex.name)}</h2></div>
    <p class="muted">${esc(ex.muscle)}${ex.sub ? ` · ${esc(ex.sub)}` : ''} · ${esc(ex.equip)}${ex.equip === 'dumbbell' ? ' · log weight per dumbbell' : ''}${ex.equip === 'bodyweight' ? ' · log added weight, 0 if none' : ''}</p>
    ${a.rec ? `<p class="big"><span class="tag t-${a.rec.k}">${a.rec.tag}</span> next: <b>${fmt(a.rec.w)} kg × ${esc(a.rec.target)}</b></p><p class="why">${esc(a.rec.why)}</p>` : `<p class="muted">No sessions yet.</p>`}
    ${chart(a.points)}
    <h3>Settings for this exercise</h3>
    <form class="prefs" data-ex="${esc(id)}">
      <label><span>rep range</span><input name="repMin" aria-label="minimum reps" inputmode="numeric" value="${p.repMin ?? ''}" placeholder="${S.settings.repMin}">–<input name="repMax" aria-label="maximum reps" inputmode="numeric" value="${p.repMax ?? ''}" placeholder="${S.settings.repMax}"></label>
      <label><span>increase by</span><input name="inc" inputmode="decimal" value="${p.inc ?? ''}" placeholder="${fmt(EQUIP_INC[ex.equip] ?? 2.5)}"> kg</label>
      <button class="btn">save</button>
    </form>
    <form class="override" data-ex="${esc(id)}">
      <label><span>set next weight yourself</span><input name="w" inputmode="decimal" placeholder="${a.rec ? fmt(a.rec.w) : 'kg'}"> kg</label>
      <button class="btn">set</button>
    </form>
    <p class="muted small">Using ${c.repMin}–${c.repMax} reps, +${fmt(c.inc)} kg steps. Blank fields use the defaults.</p>
    <h3>In these routines</h3>
    <ul class="plain">${!S.days.length ? '<li class="muted">No routines yet</li>' : S.days.map(d => `<li><label class="check"><input type="checkbox" class="on-day" data-day="${d.id}" data-ex="${esc(id)}" ${d.exercises.includes(id) ? 'checked' : ''}> ${esc(d.name)}</label></li>`).join('')}</ul>
    <h3>History</h3>
    ${hist.length ? `<ul class="plain">${hist.map(s => { const e = s.entries.find(x => x.exId === id); return `<li><span>${esc(niceDate(s.date))}</span><span class="muted">${esc(setsText(e.sets))}${e.off ? ' · off day' : ''}</span></li>`; }).join('')}</ul>` : `<p class="muted">Nothing yet.</p>`}
    ${ex.missing ? '' : (S.custom.some(e => e.id === id) ? `<p><button class="link danger del-custom" data-ex="${esc(id)}">delete this custom exercise</button></p>` : '')}`;
}

function viewSettings() {
  return `<h2>Settings</h2>
    <ul class="plain"><li><a href="#exercises">Exercises</a><span class="muted">${allEx().length} ›</span></li>
      <li><label for="theme">Theme</label><select id="theme">${[['light', 'light'], ['dark', 'dark'], ['', 'automatic']].map(([v, t]) => `<option value="${v}" ${v === (S.settings.theme ?? 'light') ? 'selected' : ''}>${t}</option>`).join('')}</select></li>
      <li><label for="goal">Workouts per week</label><select id="goal">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option ${n === (S.settings.goal ?? 3) ? 'selected' : ''}>${n}</option>`).join('')}</select></li></ul>
    <h3>Defaults</h3>
    <form class="defaults">
      <label><span>rep range</span><input name="repMin" aria-label="minimum reps" inputmode="numeric" value="${S.settings.repMin}">–<input name="repMax" aria-label="maximum reps" inputmode="numeric" value="${S.settings.repMax}"></label>
      <label><span>rest between sets</span><select name="rest">${restOptions(S.settings.rest ?? 90)}</select></label>
      <button class="btn">save</button>
    </form>
    <h3>Data</h3>
    <p class="muted small">Workouts are saved on this device, and backed up online after each change when you are signed in. A workout in progress is backed up once you finish it.</p>
    <ul class="plain rows"><li><button class="link export">export backup</button></li><li><label class="link file">import backup<input type="file" accept="application/json" class="import"></label></li><li><button class="link danger reset">erase everything</button></li></ul>
    <h3>How progression works</h3>
    <ol class="how">
      <li>Each exercise has a <b>working weight</b> and a rep range (default ${S.settings.repMin}–${S.settings.repMax}).</li>
      <li><b>Every set hits the top of the range</b> → next time add one step (2.5 kg barbell, 2 kg dumbbell, 5 kg machine; change per exercise).</li>
      <li><b>Best set is inside the range</b> → same weight, try to beat your reps.</li>
      <li><b>Bad day</b> — fewer reps than the minimum, or you dropped the weight → your working weight is kept. Next week you retry it.</li>
      <li><b>Two bad sessions in a row</b> → the working weight steps down to what you actually managed, then builds up again.</li>
      <li>Tick <b>off day</b> when you were tired or underfed: the session stays in history but is ignored for progression.</li>
      <li>The trend chart uses estimated 1-rep max, so 8 kg × 7 and 6 kg × 12 are comparable.</li>
    </ol>`;
}

function render(keep = true) {
  nav();
  const [r, arg] = (location.hash.slice(1) || 'today').split('/');
  const views = { today: () => currentDay() ? viewRoutine() : viewHome(), routine: viewRoutine, history: viewHistory, stats: viewStats, exercises: viewExercises, settings: viewSettings, ex: () => viewExercise(decodeURIComponent(arg || '')) };
  app.innerHTML = (views[r] || views.today)();
  if (keep) save();
  applyTheme(); // erase and import can change the theme
}

/* ---------- events ---------- */
// elapsed time comes from the start timestamp, so it stays right after a reload or a locked phone
function tick() {
  const t = $('.timer'), d = S.draft, rest = d && d.rest, bar = $('#rest');
  if (t && d) t.textContent = clock(Date.now() - d.startedAt);
  const left = rest ? rest.end - Date.now() : 0;
  if (rest && left <= 0) { delete d.rest; save(); beep(); toast('Rest over, next set'); }
  bar.hidden = left <= 0;
  if (left > 0) {
    $('b', bar).textContent = clock(Math.ceil(left / 1000) * 1000);
    bar.style.setProperty('--left', left / rest.total);
  }
}
setInterval(tick, 250);

/* rest countdown: starts when a set is ticked, lives in the draft so it survives a reload */
let audio;
function startRest(exId) {
  const ms = cfg(exId).rest * 1000;
  if (!ms) return;
  S.draft.rest = { end: Date.now() + ms, total: ms };
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { /* no sound */ } // needs a tap to unlock
}
function beep() {
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  if (!audio) return;
  [0, .25, .5].forEach(at => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
    o.frequency.value = 880; g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .18);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .2);
  });
}
$('#rest').addEventListener('click', ev => {
  const t = ev.target.closest('button'), rest = S.draft && S.draft.rest; if (!t || !rest) return;
  if (t.dataset.add) { rest.end += t.dataset.add * 1000; rest.total = Math.max(rest.total, rest.end - Date.now()); }
  if (!t.dataset.add || rest.end <= Date.now()) delete S.draft.rest; // skipped
  save(); tick();
});
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

app.addEventListener('input', ev => {
  const t = ev.target, sec = t.closest('.ex');
  if (sec && (t.classList.contains('w') || t.classList.contains('r'))) {
    const exId = sec.dataset.ex, en = S.draft.entries[exId], i = +t.dataset.i;
    en.touched = true;
    const f = t.classList.contains('w') ? 'w' : 'r';
    const v = f === 'r' ? t.value.replace(/\D/g, '') : t.value;
    if (v !== t.value) t.value = v;
    en.sets[i][f] = v;
    en.sets[i]['m' + f] = true; // typed by hand: this set no longer copies the one above
    // the sets below copy this value, up to the next set you've typed into yourself
    for (let j = i + 1; j < en.sets.length && !en.sets[j]['m' + f]; j++) {
      en.sets[j][f] = v;
      const el = sec.querySelector(`.${f}[data-i="${j}"]`); if (el) el.value = v;
    }
    sec.querySelector('.hint').textContent = hintFor(exId);
    planSets(currentDay(), exId); save(); return;
  }
  if (t.classList.contains('day-name')) { const n = t.value.trim(); if (n) { currentDay().name = n; save(); } return; }
  if (t.classList.contains('add-q')) { S.ui.addQ = t.value; $('.add-results').innerHTML = addResults(currentDay()); return; }
  if (t.classList.contains('ex-q')) { S.ui.exQ = t.value; $('.ex-list').innerHTML = exList(t.value); return; }
});

app.addEventListener('change', ev => {
  const t = ev.target;
  if (t.classList.contains('sess-off')) { S.draft.off = t.checked; render(); }
  else if (t.classList.contains('ex-off')) { const en = S.draft.entries[t.closest('.ex').dataset.ex]; en.off = t.checked; en.touched = true; render(); }
  else if (t.classList.contains('rest-time')) { const id = t.closest('.ex').dataset.ex; S.prefs[id] = { ...S.prefs[id], rest: +t.value }; save(); }
  else if (t.classList.contains('on-day')) {
    const d = S.days.find(x => x.id === t.dataset.day), id = t.dataset.ex;
    d.exercises = t.checked ? d.exercises.concat(id) : d.exercises.filter(x => x !== id); save();
  }
  else if (t.id === 'theme') { S.settings.theme = t.value; save(); applyTheme(); }
  else if (t.id === 'goal') { S.settings.goal = +t.value; save(); }
  else if (t.classList.contains('import')) importFile(t.files[0]);
});

// the exercise you're on is unfolded; toggled in place so it animates
function openEx(id) {
  S.ui.open = id;
  app.querySelectorAll('.ex').forEach(x => x.classList.toggle('open', x.dataset.ex === id));
  save();
}
function choose(ev) {
  const sec = ev.target.closest('.ex'); if (!sec || sec.classList.contains('open')) return;
  if (!S.ui.form) ev.preventDefault(); // on a folded exercise the name unfolds it, once open it leads to its page
  openEx(sec.dataset.ex);
}
// all sets ticked: after a moment to see it, fold this one and move on to the next unfinished exercise
function nextEx(exId) {
  setTimeout(() => {
    const d = S.draft; if (!d || !d.list || S.ui.form || S.ui.open !== exId || !$('.ex.open') || !finished(d.entries[exId])) return;
    const at = d.list.indexOf(exId), next = d.list.slice(at + 1).concat(d.list.slice(0, at)).find(id => !finished(d.entries[id]));
    openEx(next);
    const sec = $('.ex.open'); // once unfolded, bring it into view
    if (sec) setTimeout(() => sec.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 350);
  }, 600);
}
app.addEventListener('focusin', ev => { if (ev.target.matches('.w, .r')) choose(ev); });
app.addEventListener('click', choose);
// red dot on the finish button: first tap stretches it into "discard", a tap anywhere else shrinks it back
let discardAt = 0; // when the dot was opened
document.addEventListener('click', ev => {
  const dot = $('.discard-btn'); if (!dot) return;
  const open = dot.contains(ev.target);
  if (open && !dot.classList.contains('open')) discardAt = Date.now();
  dot.classList.toggle('open', open); dot.setAttribute('aria-expanded', open);
});
app.addEventListener('click', ev => {
  const t = ev.target.closest('button'); if (!t) return;
  const sec = t.closest('.ex'), exId = sec && sec.dataset.ex;
  const day = currentDay();
  const c = t.classList;

  if (c.contains('new-day')) { S.ui.form = { id: 'd-' + uid(), name: '', exercises: [], sets: {} }; S.ui.adding = false; render(); $('.day-name').focus(); }
  else if (c.contains('edit-day')) { S.ui.form = { id: day.id, name: day.name, exercises: exerciseList(day).slice(), sets: { ...day.sets } }; S.ui.backup = JSON.parse(JSON.stringify(S.draft.entries)); S.ui.adding = false; render(); }
  else if (c.contains('save-day')) {
    const saved = S.days.find(x => x.id === day.id), live = S.draft.started;
    if (!live && !$('.day-name').value.trim()) { $('.day-name').focus(); return toast('Name your routine'); }
    if (!saved && !day.exercises.length) return toast('Add at least one exercise');
    if (live) S.draft.list = day.exercises;
    else if (saved) Object.assign(saved, day);
    else S.days.push(day);
    Object.keys(S.draft.entries).forEach(k => day.exercises.includes(k) || delete S.draft.entries[k]);
    closeForm(!live && '#routine/' + day.id); toast('Saved');
  }
  else if (c.contains('cancel-day')) { if (S.ui.backup) S.draft.entries = S.ui.backup; closeForm(); }
  else if (c.contains('add-set')) {
    const en = S.draft.entries[exId], l = en.sets[en.sets.length - 1];
    en.sets.push({ w: l ? l.w : '', r: l ? l.r : '' }); en.touched = true; planSets(day, exId); render();
    const inputs = app.querySelectorAll(`.ex[data-ex="${CSS.escape(exId)}"] .r`); inputs[inputs.length - 1].focus();
  }
  else if (c.contains('done-set')) {
    const en = S.draft.entries[exId], s = en.sets[+t.dataset.i];
    if (!s.done && !(parseInt(s.r, 10) > 0)) return toast('Enter reps first');
    s.done = !s.done; en.touched = true;
    delete S.draft.rest; if (s.done) startRest(exId);
    save(); tick();
    // toggle in place (no re-render) so only this row animates
    t.closest('.set').classList.toggle('done', s.done); t.setAttribute('aria-pressed', s.done);
    sec.classList.toggle('fin', finished(en)); $('.count', sec).textContent = setCount(en);
    if (finished(en)) nextEx(exId);
  }
  else if (c.contains('del-set')) { const en = S.draft.entries[exId]; en.sets.splice(+t.dataset.i, 1); en.touched = true; planSets(day, exId); render(); }
  else if (c.contains('order-days')) { S.ui.order = !S.ui.order; render(); }
  else if (c.contains('mv-day')) {
    const i = +t.dataset.i, j = i + +t.dataset.d;
    [S.days[i], S.days[j]] = [S.days[j], S.days[i]];
    S.settings.order = S.days.map(d => d.id); // backed up as one item, so other devices follow it
    render();
  }
  else if (c.contains('mv')) {
    const l = exerciseList(day), i = l.indexOf(exId), j = i + +t.dataset.d;
    if (j >= 0 && j < l.length) { [l[i], l[j]] = [l[j], l[i]]; render(); }
  }
  else if (c.contains('rm')) {
    const l = exerciseList(day); l.splice(l.indexOf(exId), 1); render();
  }
  else if (c.contains('toggle-add')) { S.ui.adding = !S.ui.adding; render(); if (S.ui.adding) $('.add-q').focus(); }
  else if (c.contains('add-ex')) {
    const id = t.closest('[data-add]').dataset.add;
    exerciseList(day).push(id); S.ui.open = id;
    S.ui.addQ = ''; S.ui.adding = false; render(); toast(`Added ${exById(id).name}`);
  }
  else if (c.contains('start-btn')) {
    const go = day || S.days.find(x => x.id === t.dataset.day), d = getDraft(go);
    go.exercises.forEach(id => getEntry(d, id, go));
    Object.assign(d, { started: true, startedAt: Date.now(), date: todayStr() }); S.ui.adding = false; S.ui.open = null; render(); scrollTo(0, 0);
  }
  else if (c.contains('finish-btn')) finish();
  else if (c.contains('discard-btn')) {
    // ignored just after opening, so a double tap can't discard
    if (c.contains('open') && Date.now() - discardAt > 500) { S.draft = null; render(); toast('Workout discarded'); }
  }
  else if (c.contains('del-sess')) {
    if (confirm('Delete this session? This cannot be undone.')) { S.sessions = S.sessions.filter(s => s.id !== t.dataset.id); render(); }
  }
  else if (c.contains('del-entry')) {
    const s = S.sessions.find(x => x.id === t.dataset.id), i = +t.dataset.i;
    if (confirm(`Remove ${exById(s.entries[i].exId).name} from this workout? This cannot be undone.`)) {
      s.entries.splice(i, 1);
      if (!s.entries.length) S.sessions = S.sessions.filter(x => x !== s); // nothing left of the workout
      render();
    }
  }
  else if (c.contains('del-day')) {
    const d = S.days.find(x => x.id === t.dataset.day);
    if (confirm(`Delete "${d.name}"? Logged sessions stay in history.`)) { S.days = S.days.filter(x => x !== d); S.draft = null; closeForm('#today'); }
  }
  else if (t.dataset.date) showDay(t.dataset.date);
  else if (t.dataset.trend) { S.ui.trend = t.dataset.trend; render(); }
  else if (t.matches('.part > button')) t.setAttribute('aria-expanded', t.parentNode.classList.toggle('open'));
  else if (c.contains('month')) { monthShift += +t.dataset.d; render(); }
  else if (c.contains('export')) exportData();
  else if (c.contains('reset')) {
    if (confirm(`Erase all workouts, settings and custom exercises${S.sync ? ', here and in your online backup' : ''}? Export a backup first if unsure.`)) { S = Object.assign(fresh(), { sync: S.sync }); render(); toast('Erased'); }
  }
  else if (c.contains('del-custom')) {
    const id = t.dataset.ex;
    if (confirm('Delete this exercise? Its logged sets stay in history.')) {
      S.custom = S.custom.filter(e => e.id !== id); S.days.concat(S.ui.form || []).forEach(d => d.exercises = d.exercises.filter(x => x !== id));
      if (S.draft && S.draft.list) S.draft.list = S.draft.list.filter(x => x !== id);
      location.hash = '#exercises';
    }
  }
});

app.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target, fd = new FormData(f), c = f.classList;
  const int = k => { const n = parseInt(fd.get(k), 10); return isNaN(n) ? undefined : n; };
  if (c.contains('custom')) {
    const name = String(fd.get('name')).trim(); if (!name) return;
    const [muscle, sub] = fd.get('part').split(':');
    const e = { id: 'c-' + uid(), name, muscle, sub, equip: fd.get('equip'), aliases: '' };
    S.custom.push(e); save(); location.hash = '#ex/' + encodeURIComponent(e.id); toast('Exercise created');
  }
  else if (c.contains('prefs')) {
    const id = f.dataset.ex, { rest } = S.prefs[id] || {}, p = { repMin: int('repMin'), repMax: int('repMax'), inc: num(fd.get('inc')) ?? undefined };
    if (p.repMin && p.repMax && p.repMin > p.repMax) return toast('Min reps must be ≤ max reps');
    Object.keys(p).forEach(k => (p[k] === undefined || p[k] <= 0) && delete p[k]);
    if (rest !== undefined) p.rest = rest; // set on the workout page
    if (Object.keys(p).length) S.prefs[id] = p; else delete S.prefs[id];
    render(); toast('Saved');
  }
  else if (c.contains('override')) {
    const w = num(fd.get('w')); if (w === null || w < 0) return toast('Enter a weight');
    S.overrides.push({ id: uid(), exId: f.dataset.ex, date: todayStr(), createdAt: Date.now(), w: r2(w) });
    S.days.forEach(d => unplan(d, f.dataset.ex));
    render(); toast(`Next target set to ${fmt(w)} kg`);
  }
  else if (c.contains('defaults')) {
    const a = int('repMin'), b = int('repMax');
    if (!a || !b || a > b) return toast('Enter a valid range, e.g. 7 – 10');
    Object.assign(S.settings, { repMin: a, repMax: b, rest: int('rest') }); render(); toast('Saved');
  }
});

function finish() {
  const d = S.draft, day = currentDay();
  const entries = [];
  let skipped = 0;
  for (const [exId, en] of Object.entries(d.entries)) {
    const filled = en.sets.map(s => ({ w: num(s.w), r: parseInt(s.r, 10), done: s.done })).filter(s => s.w !== null && s.r > 0);
    const sets = filled.filter(s => s.done).map(({ w, r }) => ({ w, r }));
    if (en.touched) skipped += filled.length - sets.length; // exercises you never got to are left out without asking
    if (sets.length) entries.push({ exId, sets, off: !!(en.off || d.off) });
  }
  if (!entries.length) return toast('Tick ✓ the sets you completed');
  if (skipped && !confirm(`${skipped} set${skipped > 1 ? 's' : ''} not ticked won't be saved. Finish anyway?`)) return;
  entries.sort((a, b) => d.list.indexOf(a.exId) - d.list.indexOf(b.exId));
  if (d.list.join() === day.exercises.join()) return saveSession(entries);
  // the exercise list changed during the workout: keep that change in the routine, or only in this log?
  const names = (from, not) => from.filter(x => !not.includes(x)).map(x => exById(x).name).join(', ');
  const added = names(d.list, day.exercises), removed = names(day.exercises, d.list);
  const dlg = $('#update');
  $('h3', dlg).textContent = `Update ${day.name}?`;
  $('p', dlg).textContent = [added && `Added ${added}.`, removed && `Removed ${removed}.`].filter(Boolean).join(' ') || 'You changed the exercise order.';
  dlg.returnValue = '';
  dlg.onclose = () => {
    if (!dlg.returnValue) return; // dismissed: back to the workout
    if (dlg.returnValue === 'update') day.exercises = d.list;
    saveSession(entries);
  };
  dlg.showModal();
}
function saveSession(entries) {
  const d = S.draft, day = currentDay();
  const s = { id: uid(), date: d.date || todayStr(), createdAt: Date.now(), ms: d.startedAt && Date.now() - d.startedAt, dayId: day.id, dayName: day.name, entries };
  S.sessions.push(s);
  entries.forEach(e => unplan(day, e.exId));
  S.draft = null; closeForm('#today'); scrollTo(0, 0);
  showWorkouts(s.dayName, [[s, 'workout saved · next targets updated']]);
}

function exportData() {
  const data = Object.assign({}, S, { ui: undefined, sync: undefined });
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `phaselift-${todayStr()}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importFile(file) {
  if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (!d || !Array.isArray(d.sessions) || !Array.isArray(d.days)) throw new Error('bad file');
      if (!confirm(`Replace current data${S.sync ? ', here and online,' : ''} with this backup (${d.sessions.length} sessions)?`)) return;
      migrate(d); S = Object.assign(fresh(), d, { ui: fresh().ui, sync: S.sync }); render(); toast('Backup imported');
    } catch (e) { toast('That file is not a PhaseLift backup'); }
  };
  rd.readAsText(file);
}

// changed in another tab: take that over, or this tab would later save its old copy on top.
// Not saved again here, so two tabs can't keep answering each other.
window.addEventListener('storage', ev => { if (ev.key === KEY && ev.newValue) { S = load(); render(false); } });
window.addEventListener('hashchange', ev => {
  const old = new URL(ev.oldURL).hash.slice(1) || 'today', r = route('#' + old);
  if (r !== 'ex') from = r === 'today' || r === 'routine' ? old : 'exercises';
  monthShift = 0; S.ui.order = false; render(); scrollTo(0, 0);
});
render();
})();
