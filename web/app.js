// The page: every question that waits, one at a time, answered by filling the blanks of one sentence.
import { $, all, crop, dress, esc, fit, partAt, sketch, TUNE, tunes, VIEW } from './draw.js';

const root = $('#app');
let list = [], now, peek, went, problem, view; // peek: the answer under the mouse, shown but not taken. went: the question just sent

// ---------- What is filled in so far. It is kept in the browser, so closing the page loses nothing
// pick[k]: a name = that answer, '' = without it, missing = open, so the agent decides

const steps = (tune) => Object.fromEntries(Object.entries(tune).map(([t, word]) => [t, TUNE[t].say.indexOf(word)])); // an answer keeps the words, the page counts steps
const drafts = {}, key = (q) => `${q.id}:${q.round}`, part = (q, k) => q.q.parts.find((p) => p.k === k), option = (q, k, v) => part(q, k).options.find((o) => o.name === v);
function draft(q) {
  if (drafts[key(q)]) return drafts[key(q)];
  let d = JSON.parse(localStorage.getItem(key(q)));
  if (!d) {
    const a = q.answer, taken = q.q.technical && !q.q.sketch ? Object.fromEntries(q.q.parts.map((p) => [p.k, p.options.find((o) => o.suggested)?.name]).filter(([, v]) => v)) : {}; // a technical suggestion starts taken, a look never does
    d = a ? { pick: a.choice, tune: steps(a.tune), others: a.others, words: a.words, no: a.kind === 'answer' ? '' : a.kind } : { pick: { ...taken, ...q.keep }, tune: steps(q.keepTune), others: [], words: '', no: '' };
  }
  return drafts[key(q)] = Object.assign(d, { past: [], when: {} });
}
function save(q) { const { pick, tune, others, words, no } = draft(q); localStorage.setItem(key(q), JSON.stringify({ pick, tune, others, words, no })); }
function change(f) { // every choice goes through here, so all of them can be undone
  const d = draft(now), { pick, tune, others, no } = d;
  d.past.push(structuredClone({ pick, tune, others, no }));
  f(d); save(now); update();
}

const says = (q, k, v) => v === '' ? part(q, k).without : option(q, k, v).say;
const NO = { none: 'None of these, fresh ideas please.', unclear: 'Not clear, show me another way.' };
function sentence(q, every) { // in pieces: what stands still, and what is filled in
  const d = draft(q), out = q.q.say.split(/\{(\w+)\}/).map((s, i) => i % 2 ? { k: s, open: d.pick[s] === undefined, text: d.pick[s] === undefined ? '[you decide]' : says(q, s, d.pick[s]) } : { text: s });
  tunes(q.q).filter((t) => every || (d.tune[t] ?? 2) !== 2).forEach((t, i, a) => out.push({ text: `${i ? ', ' : ' '}${i ? TUNE[t].title.toLowerCase() : TUNE[t].title} ` }, { t, open: (d.tune[t] ?? 2) === 2, text: TUNE[t].say[d.tune[t] ?? 2] }, { text: i === a.length - 1 ? '.' : '' }));
  return out;
}
const said = (q) => { const d = draft(q); return d.no ? NO[d.no] : sentence(q).map((p) => p.text).join('') + (d.others.length ? ` Give me other ideas for: ${d.others.map((k) => part(q, k).title.toLowerCase()).join(', ')}.` : ''); };

// ---------- What stands on the page

const time = (iso) => { const t = new Date(iso), day = t.toDateString() === new Date().toDateString() ? '' : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) + ', '; return day + t.toTimeString().slice(0, 5); };
const redo = (q) => q.answer && (q.answer.kind !== 'answer' || q.answer.others.length);
const waiting = () => list.filter((q) => !q.answer).sort((a, b) => a.asked.localeCompare(b.asked));
const answered = () => list.filter((q) => q.answer).sort((a, b) => b.answer.sent.localeCompare(a.answer.sent));
const blanks = (q) => [...q.q.parts.map((p) => p.k), ...tunes(q.q)], at = (q) => draft(q).at || blanks(q)[0];
const moments = (q, k) => q.q.sketch ? [...new Set([...q.q.sketch.html.matchAll(/ at="([^"]+)"/g)].map((m) => m[1]))] : [...new Set(part(q, k).options.flatMap((o) => Object.keys(o.show)))].filter(Boolean);
const moment = (q, k = '') => draft(q).when[k] || moments(q, k)[0] || '';
const state = (q) => `${redo(q) ? `Sent back at ${time(q.answer.sent)}` : `Sent at ${time(q.answer.sent)}`}. ${q.read ? `${q.from} read it at ${time(q.read)}${redo(q) ? ', and will ask again' : ''}.` : `${q.from} hasn’t read it yet. It is kept until it does.`}`;

function top() {
  const w = waiting(), n = answered().length, trying = now?.id[0] === '_';
  document.title = w.length ? `(${w.length}) Decide` : 'Decide';
  return `${trying ? '<p><b>Only a try.</b> The user does not see this.</p>' : w.map((q) => `<button data-open="${q.id}" aria-current="${q === now}"><b>${esc(q.project)}</b> ${esc(q.topic.replaceAll('-', ' '))}</button>`).join('')}
    <span class="right">${n ? `<button data-list aria-current="${view === 'list'}">${n} answered</button>` : ''}<button data-theme-switch>${document.documentElement.dataset.theme === 'dark' ? 'Light' : 'Dark'}</button></span>`;
}
const news = () => problem ? `<b>Not sent.</b> ${esc(problem)}` : went?.answer && went !== now ? `<b>${esc(went.project)}:</b> ${esc(went.answer.said)} ${state(went)} <button data-open="${went.id}">Change it</button>` : now?.answer ? state(now) : '';

function draw() {
  peek = null;
  root.className = !now ? 'all' : now.q.sketch?.size[0] > 700 || now.q.parts.some((p) => p.options.some((o) => ['page', 'url', 'image'].includes(o.view))) ? 'ask wide' : 'ask';
  if (!now) {
    const done = answered();
    root.innerHTML = `<main><nav>${top()}</nav><p class="news">${news()}</p><h1>${waiting().length ? 'What you answered' : 'Nothing is waiting for you.'}</h1>${done.length ? `<div class="done">${done.map((q) => `<button data-open="${q.id}"><span>${esc(q.project)}<small>${esc(q.q.ask)}</small></span><b>${esc(q.answer.said)}</b><small>${state(q)}</small></button>`).join('')}</div>` : '<p class="none">When an agent has a question, it shows here by itself.</p>'}</main>`;
    return;
  }
  const q = now, d = draft(q);
  root.innerHTML = `
    <main><nav>${top()}</nav><p class="news">${news()}</p>
      <div class="say"><h1><span>${esc(q.from)} asks, in ${esc(q.project)}</span>${esc(q.q.ask)}</h1><p class="sentence"></p></div>
      <section class="choices"></section>
      <input aria-label="Add a word" value="${esc(d.words)}">
      <footer><button class="send" data-send></button><button data-undo>Undo</button><button data-no="unclear">Not clear</button><button data-no="none">None of these</button></footer></main>
    <aside><div class="figure"></div><div class="whens"></div></aside>`;
  if (q.q.sketch) $('.figure').append(sketch(q.q));
  update();
  sizes.disconnect(); sizes.observe($('.figure'));
}

function figure() { // the example, for what is chosen or for what the mouse is on
  const q = now, d = draft(q), pick = peek ? { ...d.pick, [peek.k]: peek.v } : d.pick, box = $('.figure'), k = q.q.sketch ? '' : part(q, at(q)) ? at(q) : blanks(q)[0], m = moments(q, k);
  const big = q.q.sketch || ['image', 'page', 'url'].includes(option(q, k, pick[k])?.view);
  $('.whens').innerHTML = (m.length > 1 ? m.map((x) => `<button data-when="${esc(k)}" data-m="${esc(x)}" aria-pressed="${x === moment(q, k)}">${esc(x)}</button>`).join('') : '') + (big ? `<button data-big>${root.classList.contains('full') ? 'Back to the sentence' : 'Fill the window'}</button>` : '');
  if (q.q.sketch) { dress(box.firstElementChild, q.q, pick, d.tune, moment(q)); return fit(box.firstElementChild); }
  const v = pick[k], o = v && option(q, k, v), id = [k, v, moment(q, k)].join('|');
  if (box.dataset.id !== id) {
    box.dataset.id = id;
    box.innerHTML = o ? `<h2>${esc(o.name)}</h2>` : `<p class="none">${v === '' ? `Without: ${esc(part(q, k).without)}.` : `Nothing chosen here. ${esc(q.from)} decides, and tells you what it chose.`}</p>`;
    if (o) box.append(VIEW[o.view](o.show[moment(q, k)] ?? Object.values(o.show)[0], q, o, moment(q, k)));
    box.classList.toggle('framed', o?.view === 'page' || o?.view === 'url');
  }
  const f = $('iframe', box); if (f) fit(f, box, 1);
}

function update() {
  const q = now, d = draft(q), k = at(q), p = part(q, k);
  const words = sentence(q, true).map((s) => { const n = s.k || s.t; return n ? `<button data-blank="${n}" class="blank${s.open ? ' open' : ''}" aria-current="${n === k}">${s.k && s.open ? '<span class="gap" role="img" aria-label="open"></span>' : esc(s.text)}</button>` : esc(s.text); }), main = q.q.parts.length * 2 + 1;
  $('.sentence').innerHTML = words.slice(0, main).join('') + (words[main] ? `<span class="fine">${words.slice(main).join('')}</span>` : ''); // the fine tuning is said more quietly
  $('.say').classList.toggle('off', !!d.no);
  const box = $('.choices'), id = p ? k + JSON.stringify(q.q.sketch ? [Object.entries(d.pick).filter(([n]) => n !== k), moment(q)] : '') : k;
  if (box.dataset.id !== id) {
    box.dataset.id = id;
    const names = p ? [...p.options.map((o) => o.name), ...(p.without ? [''] : [])] : [];
    box.innerHTML = p ? `<h2>${esc(p.title)}</h2><button class="others" data-others="${k}"></button><div class="${q.q.sketch ? 'pics' : 'rows'}" style="--n:${names.length > 5 ? Math.ceil(names.length / 2) : Math.max(names.length, 3)}">${names.map((v, i) => { const o = option(q, k, v); return `<button data-k="${k}" data-v="${esc(v)}">${q.q.sketch ? '<span class="pic"></span>' : ''}<b><i>${i + 1}</i>${esc(says(q, k, v))}</b><small>${esc(o?.why || '')}${o?.suggested ? ' <em>Suggested</em>' : ''}</small></button>`; }).join('')}</div>`
      : `<h2>${TUNE[k].title}</h2><div class="steps">${TUNE[k].say.map((s, i) => `<button data-to="${i}"><b><i>${i + 1}</i>${s}</b></button>`).join('')}</div>`;
    if (p && q.q.sketch) crop(all('.pic', box).map((f, i) => ({ host: f.appendChild(sketch(q.q)), k, pick: { ...d.pick, [k]: names[i] } })), q.q, d.tune, moment(q));
  }
  all('[data-k]', box).forEach((b) => b.setAttribute('aria-pressed', d.pick[k] === b.dataset.v));
  all('[data-to]', box).forEach((b) => b.setAttribute('aria-pressed', (d.tune[k] ?? 2) === +b.dataset.to));
  if (p) { const on = d.others.includes(k); $('.others').setAttribute('aria-pressed', on); $('.others').textContent = on ? `${q.from} will draw others` : 'Draw others'; }
  all('[data-no]').forEach((b) => b.setAttribute('aria-pressed', d.no === b.dataset.no));
  $('input').placeholder = { none: 'What is wrong with them?', unclear: 'What is not clear?' }[d.no] || 'Add a word';
  const open = q.q.parts.filter((p) => d.pick[p.k] === undefined).length;
  $('.send').textContent = d.no ? 'Send it back' : open === q.q.parts.length && !d.others.length ? `Let ${q.from} decide` : open ? `Send, ${q.from} decides the rest` : `Send to ${q.from}`;
  $('.send').disabled = q.id[0] === '_';
  $('[data-undo]').disabled = !d.past.length;
  figure();
}
const sizes = new ResizeObserver(() => now && figure());

// ---------- Getting questions, sending answers

const open = (q) => { now = q; view = q ? 'ask' : 'list'; root.classList.remove('full'); history.replaceState(null, '', q ? `#${q.id[0] === '_' ? 'try/' + q.id.slice(1) : q.id}` : '#'); draw(); scrollTo(0, 0); };
async function load() {
  const got = await (await fetch('/state')).json(), was = now && got.find((q) => q.id === now.id), first = !view;
  list = got;
  went &&= got.find((q) => q.id === went.id);
  if (first && location.hash.startsWith('#try/')) return open(await (await fetch(`/try/${location.hash.slice(5)}`)).json());
  if (first) return open(got.find((q) => `#${q.id}` === location.hash) || waiting()[0]);
  if (now?.id[0] === '_') return;
  if (now && was?.round === now.round) { now = Object.assign(was, { q: now.q }); $('nav').innerHTML = top(); $('.news').innerHTML = news(); } // something else changed: don't touch what is being filled in
  else open(now ? was || waiting()[0] : userList ? undefined : waiting()[0]);
}
let userList = false; // the list was opened on purpose, so a new question doesn't take it away

async function send() {
  const q = now, d = draft(q);
  try {
    const r = await fetch('/answer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: q.id, round: q.round, kind: d.no || 'answer', choice: d.pick, tune: Object.fromEntries(Object.entries(d.tune).filter(([, v]) => v !== 2).map(([t, v]) => [t, TUNE[t].say[v]])), others: d.others, words: d.words.trim(), said: said(q) }) });
    if (!r.ok) throw Error((await r.json()).error);
    q.answer = await r.json(); q.read = null; problem = ''; went = q;
    save(q); userList = false;
    open(waiting()[0]);
  } catch (e) { problem = e instanceof TypeError ? 'Decide has stopped on this computer. Your choices are still here. Run `decide open` in a terminal, then send again.' : e.message; $('.news').innerHTML = news(); } // stay here: moving on would hide that it failed
}

root.onclick = (e) => {
  const b = e.target.closest('button'), d = b?.dataset;
  if (!b) { const k = now?.q.sketch && e.target.closest('.figure') && partAt(e); if (k) { draft(now).at = k; update(); } return; } // pressing a part of the picture goes to its blank
  if ('open' in d) open(list.find((q) => q.id === d.open));
  else if ('list' in d) { userList = true; open(); }
  else if ('themeSwitch' in d) { localStorage.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; setTheme(); $('nav').innerHTML = top(); }
  else if ('blank' in d) { draft(now).at = d.blank; peek = null; update(); }
  else if ('k' in d) { peek = null; change((s) => { s.no = ''; if (s.pick[d.k] === d.v) delete s.pick[d.k]; else s.pick[d.k] = d.v; }); } // pressing the taken one lets it go
  else if ('to' in d) change((s) => { s.tune[at(now)] = +d.to; });
  else if ('others' in d) change((s) => { s.no = ''; s.others = s.others.includes(d.others) ? s.others.filter((k) => k !== d.others) : [...s.others, d.others]; });
  else if ('no' in d) { change((s) => { s.no = s.no === d.no ? '' : d.no; }); if (draft(now).no) $('input').focus(); }
  else if ('when' in d) { draft(now).when[d.when] = d.m; update(); }
  else if ('big' in d) { root.classList.toggle('full'); figure(); }
  else if ('undo' in d) { const s = draft(now); Object.assign(s, s.past.pop()); save(now); update(); }
  else if ('send' in d) send();
};
root.onpointerover = (e) => {
  if (!now || e.pointerType === 'touch') return;
  const b = e.target.closest('.choices [data-k]'), next = b ? { k: b.dataset.k, v: b.dataset.v } : null;
  if (JSON.stringify(next) !== JSON.stringify(peek)) { peek = next; figure(); }
};
root.oninput = (e) => { draft(now).words = e.target.value; save(now); };
onkeydown = (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !now) return;
  const typing = e.target.matches('input');
  if (e.key === 'Enter' && (typing || !e.target.closest('button'))) return now.id[0] !== '_' && send();
  if (e.key === 'Escape') return typing ? e.target.blur() : root.classList.contains('full') && $('[data-big]').click();
  if (typing) return;
  const all = blanks(now), step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (step) { e.preventDefault(); draft(now).at = all[(all.indexOf(at(now)) + step + all.length) % all.length]; peek = null; update(); }
  else if (e.key >= 1 && e.key <= 9) $(`.choices div button:nth-child(${e.key})`)?.click();
};
onhashchange = () => location.reload(); // nothing is lost: what was filled in is kept

if (location.hash.startsWith('#try/')) load(); // an agent is looking. An open connection would mean that the user has the page open
else new EventSource('/events').onmessage = load; // also when the connection comes back, so a restart is caught up with
