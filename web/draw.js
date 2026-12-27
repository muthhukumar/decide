// How an example is drawn. The agent writes text or a little HTML, everything else is here.
export const $ = (s, f = document) => f.querySelector(s), all = (s, f = document) => [...f.querySelectorAll(s)];
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const { apps: APPS, looks: LOOKS, wallpaper } = await (await fetch('/looks.json')).json();

export const TUNE = { // fine tuning, offered when a sketch uses var(--size) and so on
  size: { title: 'Size', at: [.8, .9, 1, 1.08, 1.16], say: ['much smaller', 'smaller', 'as drawn', 'bigger', 'much bigger'] },
  space: { title: 'Gaps', at: [.4, .7, 1, 1.35, 1.7], say: ['much tighter', 'tighter', 'as drawn', 'looser', 'much looser'] },
  roundness: { title: 'Corners', at: [.25, .6, 1, 1.25, 1.5], say: ['much sharper', 'sharper', 'as drawn', 'rounder', 'much rounder'] },
};

// ---------- A sketch: one picture, and every part of it wears what is chosen

const base = (kind, [w, h]) => `:host { --size: 1; --space: 1; --roundness: 1; display: block; position: absolute; left: 0; top: 0; transform-origin: 0 0; width: ${w}px; height: ${h}px; overflow: hidden; font: 400 15px/1.4 system-ui, sans-serif; color: #EDEFED; background: ${kind === 'piece' ? 'none' : '#0D0E0E'}; ${kind === 'phone' ? 'border-radius: 34px;' : ''} } *, ::before, ::after { box-sizing: border-box; } x-part { display: contents; }
  :where(wallpaper) { position: absolute; inset: 0; background: linear-gradient(transparent 45%, #00100bb0 88%), ${wallpaper ? 'url(/assets/wallpaper.jpg) 50%/cover' : 'radial-gradient(120% 70% at 20% 0, #3E6B5E, transparent), linear-gradient(160deg, #24473F, #0B1B1A 70%)'}; }
  :where(panel) { position: absolute; inset: auto 14px 16px; display: grid; gap: calc(10px * var(--space)); padding: 10px 6px; border-radius: calc(30px * var(--roundness)); transition: all .24s; }
  :where(apps) { display: grid; grid-template-columns: repeat(4, 1fr); justify-items: center; gap: calc(9px * var(--space)); }
  :where(search) { height: 46px; line-height: 46px; padding: 0 18px; border-radius: calc(23px * var(--roundness)); color: #d3dbd6; background: rgba(255,255,255,.1); }
  :where([app]) { --k: 0; --color: oklch(calc(.93 - .24 * var(--k)) calc(.17 * var(--k)) var(--h)); --light: oklch(.86 calc(.12 * var(--k)) var(--h)); --dark: oklch(.36 calc(.1 * var(--k)) var(--h)); display: grid; place-items: center; overflow: hidden; width: min(100%, var(--w, 54px) * var(--size)); height: calc(54px * var(--size)); border-radius: 50%; color: #c0cac4; transition: all .24s; }
  [app]::before { content: ""; width: calc(21px * var(--size)); height: calc(21px * var(--size)); background: currentColor; -webkit-mask: var(--m) center/contain no-repeat; mask: var(--m) center/contain no-repeat; }
  ${Object.entries(APPS).map(([n, h]) => `[app=${n}] { --m: url(/assets/apps/${n}.svg); --h: ${h};${h ? ' --k: 1;' : ''} }`).join(' ')}
  :host([still]) * { transition: none !important; animation: none !important; }`;
const look = (k, name) => { const l = LOOKS[name]; return l ? `[part~=${k}] { ${l.base} } [app][part~=${k}] { ${l.app || ''} } [app][lit~=${k}] { ${l.lit || l.base} }` : ''; };

function fillApps(root) { // <apps part="icons" lit="now">claude* x</apps>: a star is an app that is lit
  for (const a of all('apps', root)) {
    if (a.children.length) continue;
    const [part, lit] = ['part', 'lit'].map((n) => { const v = a.getAttribute(n) || ''; a.removeAttribute(n); return v; }); // the apps wear the look, not the row they stand in
    a.innerHTML = a.textContent.trim().split(/\s+/).map((n) => `<i app="${esc(n.replace('*', ''))}" part="${esc(part)}"${n.endsWith('*') ? ` lit="${esc(lit)}"` : ''}></i>`).join('');
  }
}
const sheet = (text) => { const s = new CSSStyleSheet(); s.replaceSync(text); return s; };
export function sketch(q) { // its own shadow root, so its styles can't touch the page, nor the page's touch it
  const s = q.sketch, host = el('<div class="sketch"></div>'), root = host.attachShadow({ mode: 'open' });
  s.sheets ??= [sheet(base(s.kind, s.size)), sheet(s.css)]; // read once, shared by every small picture
  for (const p of q.parts) for (const o of p.options) o.sheet ??= sheet(look(p.k, o.look) + (o.css || ''));
  root.innerHTML = q.parts.reduce((html, p) => html.replaceAll(`{${p.k}}`, `<x-part k="${p.k}"></x-part>`), s.html);
  fillApps(root);
  return Object.assign(host, { wide: s.size[0], tall: s.size[1] });
}
export function dress(host, q, pick, tune, moment) {
  host.shadowRoot.adoptedStyleSheets = [...q.sketch.sheets, ...q.parts.flatMap((p) => p.options.filter((o) => o.name === pick[p.k]).map((o) => o.sheet))];
  for (const x of all('x-part', host.shadowRoot)) {
    const k = x.getAttribute('k'), v = pick[k] || '';
    if (x.shown !== v) { x.shown = v; x.innerHTML = q.parts.find((p) => p.k === k).options.find((o) => o.name === v)?.html || ''; fillApps(x); }
  }
  for (const t in TUNE) host.style.setProperty(`--${t}`, TUNE[t].at[tune[t] ?? 2]);
  for (const e of all('[at]', host.shadowRoot)) e.style.display = e.getAttribute('at') === moment ? '' : 'none';
}
export const tunes = (q) => { const text = q.sketch ? q.sketch.html + q.sketch.css + q.parts.flatMap((p) => p.options.map((o) => (o.css || '') + (o.html || ''))).join() : ''; return Object.keys(TUNE).filter((t) => q.sketch && (text.includes(`--${t}`) || /<(apps|panel)\b/.test(text))); };
export const partAt = (e) => { for (const n of e.composedPath()) { const k = n.getAttribute?.('lit') || (n.localName === 'x-part' ? n.getAttribute('k') : n.getAttribute?.('part')); if (k) return k.split(' ')[0]; } }; // which part of the picture the mouse is on

function place(host, k) { // where a part is, in the sketch's own pixels. Two of a kind are enough to see its look
  const s = host.getBoundingClientRect(), z = s.width / host.wide || 1, big = (e) => e.offsetWidth || e.getBoundingClientRect().width;
  const seen = all(`[part~=${k}], [lit~=${k}], x-part[k=${k}] > *`, host.shadowRoot).filter(big), own = seen.filter((e) => !e.getAttribute('lit') || e.getAttribute('lit') === k), r = (own.length ? own : seen).slice(0, 2).map((e) => e.getBoundingClientRect());
  if (!r.length) return; // this answer goes without it
  const x = Math.min(...r.map((b) => b.left)), y = Math.min(...r.map((b) => b.top));
  return { x: (x - s.left) / z, y: (y - s.top) / z, w: (Math.max(...r.map((b) => b.right)) - x) / z, h: (Math.max(...r.map((b) => b.bottom)) - y) / z };
}
export function fit(e, box = e.parentElement, max = 1.8) { // the whole thing, as big as the box allows
  const s = Math.min(max, box.clientWidth / e.wide, box.clientHeight / e.tall);
  e.style.transform = `translate(${(box.clientWidth - e.wide * s) / 2}px, ${(box.clientHeight - e.tall * s) / 2}px) scale(${s})`;
}
export function crop(jobs, q, tune, moment) { // small pictures zoomed in on one part: [{ host, k, pick }]. Measure all, then move all
  for (const j of jobs) { j.host.setAttribute('still', ''); j.host.style.transform = ''; dress(j.host, q, j.pick, tune, moment); }
  const [of] = [...jobs.map((j) => place(j.host, j.k)).filter(Boolean).sort((a, b) => b.w * b.h - a.w * a.h), { x: 0, y: 0, w: jobs[0].host.wide, h: jobs[0].host.tall }]; // the same view for every answer, so only the answer differs
  for (const { host } of jobs) {
    const W = host.parentElement.clientWidth, H = host.parentElement.clientHeight, s = Math.max(W / host.wide, Math.min(1.1, (H - 12) / of.h, (W - 12) / of.w)), x = Math.min(0, Math.max(W - host.wide * s, W / 2 - (of.x + of.w / 2) * s)), y = Math.min(0, Math.max(H - host.tall * s, H / 2 - (of.y + of.h / 2) * s));
    host.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
  }
}

// ---------- An answer in words: plain text, shown as what it is

const SIGN = { $: 'do', '#': 'quiet', '!': 'warn', '✓': 'good', '--': 'event' }, rows = (t) => t.split('\n').filter((l) => l.trim());
const src = (q, f) => /^https?:/.test(f) ? f : `/files/${q.key}/${f.split('/').map(encodeURIComponent).join('/')}`;
const frame = (url, own, size) => { const [wide, tall] = size?.match(/\d+/g)?.map(Number) || [1280, 800], f = el(`<iframe sandbox="allow-scripts allow-forms${own ? ' allow-same-origin' : ''}" src="${esc(url)}" style="width:${wide}px;height:${tall}px"></iframe>`); return Object.assign(f, { wide, tall }); };
export const VIEW = {
  terminal: (t) => el(`<div class="terminal">${t.split('\n').map((l, i) => { const [, s, text] = l.match(/^(?:(\$|#|!|✓|--) ?)?(.*)$/); return `<p class="${SIGN[s] || ''}" style="--i:${i}">${esc(text) || '&nbsp;'}</p>`; }).join('')}</div>`),
  text: (t) => el(`<div class="text">${rows(t).map((l) => `<p>${esc(l)}</p>`).join('')}</div>`),
  flow: (t) => el(`<ol class="flow">${t.split(/->|\n/).filter((s) => s.trim()).map((s) => { const n = s.trim(), on = n[0] === '*'; return `<li${on ? ' class="on"' : ''}>${esc(on ? n.slice(1).trim() : n)}</li>`; }).join('')}</ol>`),
  files: (t) => el(`<div class="files">${rows(t).map((l) => { const what = { '+': 'new', '~': 'changed', '-': 'gone' }[l[0]]; return `<p class="${what || ''}"><span>${what || ''}</span><b>${esc(what ? l.slice(1).trim() : l.trim())}</b></p>`; }).join('')}</div>`),
  numbers: (t, q, o, m) => { // the same measure of every answer together, each measure on its own scale
    const read = (o) => rows(o.show[m] ?? Object.values(o.show)[0]).map((l) => l.trim().match(/^(.*?)\s+([\d.]+)\s*(.*)$/).slice(1)), others = q.q.parts.find((p) => p.options.includes(o)).options.filter((x) => x.view === 'numbers');
    return el(`<div class="numbers">${read(o).map(([name]) => {
      const same = others.flatMap((x) => read(x).filter((r) => r[0] === name).map(([, v, unit]) => ({ x, v, unit }))), top = Math.max(...same.map((s) => +s.v)) || 1;
      return `<section><h3>${esc(name)}</h3>${same.map(({ x, v, unit }) => `<p class="${x === o ? 'on' : ''}"><span>${esc(x.name)}</span><b>${v} ${esc(unit)}</b><i style="width:${v / top * 100}%"></i></p>`).join('')}</section>`;
    }).join('')}</div>`);
  },
  change: (t) => el(`<div class="change">${rows(t).map((l) => `<p class="${l[0] === '-' ? 'old' : 'new'}"><span>${l[0] === '-' ? 'Now' : 'Then'}</span>${esc(l.replace(/^[-+]\s*/, ''))}</p>`).join('')}</div>`),
  image: (t, q) => el(`<img src="${esc(src(q, t.trim()))}" alt="">`),
  page: (t, q) => frame(src(q, t.trim()), false, q.q.size),
  url: (t, q) => frame(t.trim(), new URL(t.trim(), location).origin !== location.origin, q.q.size),
};
