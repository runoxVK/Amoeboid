/* ═══════════════════════════════════════════════════════
   browser.js — the column browser on /art/, /projects/ and /other/.

   Sections, then their folders, then entries, each in its own column, with a
   preview of the selection on the right. The selection lives in the URL:
   the section is the page (/projects/), the rest is the hash (#hardware/the-robot),
   so reloading, sharing and the back button all keep your place.

   Desktop: click selects, clicking a selected entry (or Open, or Enter) opens it;
            arrow keys move through the columns.
   Phone:   one column at a time — tap a folder to go in, an entry to open it.
   ═══════════════════════════════════════════════════════ */

import { mountEmblem } from './emblem.js';

const finder = document.querySelector('.finder');
const tree = JSON.parse(document.getElementById('finder-data').textContent);
const ROOT = finder.dataset.root;
const colsEl = finder.querySelector('.finder__cols');
const countEl = finder.querySelector('.finder__count');
const pathEl = document.querySelector('.pathbar__path');
const narrow = matchMedia('(max-width: 760px)');
const SEP = '<span class="pathbar__sep" aria-hidden="true">/</span>';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

let path = [];                    // keys from the top: ['projects', 'hardware', 'the-robot']
const emblems = new Map();        // one spinning shape per section, kept between renders

// ── The tree ──────────────────────────────────────────

/** The nodes along a path of keys, stopping at the first key that does not exist. */
function walk(keys) {
  const out = [];
  let list = tree;
  for (const k of keys) {
    const n = (list || []).find((x) => x.key === k);
    if (!n) break;
    out.push(n);
    list = n.children;
  }
  return out;
}

/** Everything a render needs, worked out from `path`. */
function model() {
  const nodes = walk(path);
  path = nodes.map((n) => n.key);
  const lists = [tree];
  for (const n of nodes) { if (n.children) lists.push(n.children); else break; }
  const last = nodes[nodes.length - 1];
  return {
    nodes, lists, last,
    // where the arrow keys work: the column of the deepest selection
    keys: Math.max(0, nodes.length - 1),
    // what a phone shows: a selected folder's contents, else the selection's own column
    shown: !last ? 0 : last.children ? lists.length - 1 : nodes.length - 1,
  };
}

/** The browser URL for a path: the section's own page, the rest in the hash. */
function urlFor(keys) {
  const top = tree.find((s) => s.key === keys[0]);
  if (!top) return ROOT;
  if (!top.children) return ROOT + top.href;
  return ROOT + top.key + '/' + (keys.length > 1 ? '#' + keys.slice(1).join('/') : '');
}

function fromLocation() {
  const segs = location.pathname.split('/').filter((s) => s && s !== 'index.html');
  const top = tree.find((s) => s.key === segs[segs.length - 1]);
  const rest = decodeURIComponent(location.hash.slice(1)).split('/').filter(Boolean);
  return [top ? top.key : finder.dataset.section, ...rest];
}

// ── Drawing ───────────────────────────────────────────

function column(list, depth, m) {
  const sel = m.nodes[depth];
  const head = depth > 0
    ? `<li class="col__head"><a class="col__back" href="${esc(urlFor(path.slice(0, depth - 1)))}" data-to="${depth - 1}" aria-label="Back">‹</a><span>${esc(m.nodes[depth - 1].title)}</span></li>`
    : '';
  const items = list.length ? list.map((n) => {
    const keys = [...path.slice(0, depth), n.key];
    const href = n.children ? urlFor(keys) : ROOT + n.href;
    const cls = ['fi',
      n.children && 'is-folder',
      sel === n && (depth === m.nodes.length - 1 ? 'is-focus' : 'is-sel'),
      n.dim && 'is-dim'].filter(Boolean).join(' ');
    return (n.divider ? `<li class="col__divider" aria-hidden="true">${esc(n.divider)}</li>` : '') +
      `<li><a class="${cls}" href="${esc(href)}" data-depth="${depth}" data-key="${esc(n.key)}"${sel === n ? ' aria-current="true"' : ''}>` +
      `<span class="fi__name">${esc(n.title)}` +
      // phones have no preview pane, so each row carries one line of its own
      ((n.meta || n.description) ? `<span class="fi__sub">${esc(n.meta || n.description)}</span>` : '') + `</span>` +
      (n.children ? `<span class="fi__meta">${n.children.length}<span aria-hidden="true"> ›</span></span>` : '') +
      `</a></li>`;
  }).join('') : '<li class="col__empty">Nothing here yet.</li>';
  return `<ul class="col${depth === m.shown ? ' is-shown' : ''}" data-depth="${depth}">${head}${items}</ul>`;
}

function preview(m) {
  const { nodes, last } = m;
  if (!last) return '<div class="preview"></div>';

  // A section on its own: its shape, as on the home page.
  if (nodes.length === 1 && last.children) {
    return `<div class="preview preview--section">
      <div class="pv__emblem" data-emblem="${esc(last.key)}"></div>
      <p class="pv__section">${esc(last.title)}</p>
      <p class="pv__meta">${plural(last.children.length, 'folder')}</p>
    </div>`;
  }

  const parent = nodes[nodes.length - 2];
  const kind = last.kind || (parent ? parent.title : '');
  const kids = last.children;
  const image = last.image || (kids && (kids.find((k) => k.image) || {}).image);
  const meta = last.meta || (kids ? plural(kids.length, 'item') : '');
  return `<div class="preview"><article class="pv">
    ${image ? `<div class="pv__media"><img src="${esc(ROOT + image)}" alt="" decoding="async"></div>` : ''}
    ${kind ? `<p class="pv__kind">${esc(kind)}</p>` : ''}
    <h2 class="pv__title">${esc(last.title)}</h2>
    ${meta ? `<p class="pv__meta">${esc(meta)}</p>` : ''}
    ${last.description ? `<p class="pv__desc">${esc(last.description)}</p>` : ''}
    ${kids && !kids.length ? '<p class="pv__meta">Nothing here yet.</p>' : ''}
    ${last.href ? `<a class="link pv__open" href="${esc(ROOT + last.href)}">Open <span aria-hidden="true">→</span></a>` : ''}
  </article></div>`;
}

function renderPath(m) {
  if (!pathEl) return;
  pathEl.innerHTML = [`<a href="${ROOT}" aria-label="Home">~</a>`].concat(m.nodes.map((n, i) =>
    i === m.nodes.length - 1
      ? `<span aria-current="page">${esc(n.title)}</span>`
      : `<a href="${esc(urlFor(path.slice(0, i + 1)))}" data-to="${i + 1}">${esc(n.title)}</a>`)).join(SEP);
  pathEl.scrollLeft = pathEl.scrollWidth;     // on a narrow screen, show where you are
}

function render(focus) {
  const m = model();
  const top = m.nodes[0];
  if (top && top.children) {
    document.body.className = `s-${top.key} is-browser`;
    document.title = `${top.title} — Vivaan Kaushal`;
  }

  colsEl.style.setProperty('--cols', m.lists.length);
  colsEl.innerHTML = m.lists.map((list, d) => column(list, d, m)).join('') + preview(m);
  renderPath(m);
  const n = m.lists[m.shown].length;
  countEl.textContent = plural(n, 'item');

  // The section's shape lives on between renders, so it keeps spinning.
  const slot = colsEl.querySelector('.pv__emblem');
  if (slot) {
    const s = tree.find((x) => x.key === slot.dataset.emblem);
    let canvas = emblems.get(s.key);
    if (!canvas && s.emblem) {
      canvas = document.createElement('canvas');
      canvas.className = 'emblem';
      canvas.dataset.src = ROOT + s.emblem;
      canvas.setAttribute('aria-hidden', 'true');
      emblems.set(s.key, canvas);
      slot.appendChild(canvas);
      mountEmblem(canvas);
    } else if (canvas) slot.appendChild(canvas);
  }

  if (narrow.matches) {
    if (focus) window.scrollTo(0, 0);
  } else {
    for (const a of colsEl.querySelectorAll('.is-sel, .is-focus')) a.scrollIntoView({ block: 'nearest' });
  }
  if (focus) {
    const target = colsEl.querySelector('.is-focus') || colsEl.querySelector('.col.is-shown .fi');
    if (target) target.focus({ preventScroll: true });
  }
}

// ── Moving around ─────────────────────────────────────

function select(keys, focus = true) {
  const newSection = keys[0] !== path[0];
  path = keys;
  render(focus);
  const top = tree.find((s) => s.key === path[0]);
  if (!top || !top.children) return;          // About and friends have no browser URL
  const url = new URL(urlFor(path), location.href).href;
  if (url === location.href) return;
  if (newSection) history.pushState(null, '', url);
  else history.replaceState(null, '', url);
}

const plainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

colsEl.addEventListener('click', (e) => {
  if (!plainClick(e)) return;                 // new tab, new window: let the link do it
  const to = e.target.closest('[data-to]');
  if (to) { e.preventDefault(); select(path.slice(0, +to.dataset.to)); return; }

  const a = e.target.closest('a.fi');
  if (!a) return;
  const depth = +a.dataset.depth;
  const { nodes } = model();
  const list = depth === 0 ? tree : nodes[depth - 1].children;
  const node = list.find((n) => n.key === a.dataset.key);
  if (!node) return;
  const keys = [...path.slice(0, depth), node.key];
  // An entry opens on a phone, or when it is already selected; otherwise select it.
  const already = path.length === keys.length && path[depth] === node.key;
  if (!node.children && (narrow.matches || already)) return;
  e.preventDefault();
  select(keys);
});

if (pathEl) pathEl.addEventListener('click', (e) => {
  const to = e.target.closest('[data-to]');
  if (!to || !plainClick(e)) return;
  e.preventDefault();
  select(path.slice(0, +to.dataset.to));
});

document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
  if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
  const m = model();
  const list = m.lists[m.keys];
  const i = list.indexOf(m.nodes[m.keys]);
  let next = null;
  switch (e.key) {
    case 'ArrowDown': next = list[Math.min(list.length - 1, i + 1)]; next = next && [...path.slice(0, m.keys), next.key]; break;
    case 'ArrowUp':   next = list[Math.max(0, i - 1)];               next = next && [...path.slice(0, m.keys), next.key]; break;
    case 'ArrowRight': if (m.last && m.last.children && m.last.children.length) next = [...path, m.last.children[0].key]; break;
    case 'ArrowLeft':  if (path.length > 1) next = path.slice(0, -1); break;
    case 'Enter':
      if (m.last && m.last.href) { e.preventDefault(); location.href = ROOT + m.last.href; return; }
      if (m.last && m.last.children && m.last.children.length) next = [...path, m.last.children[0].key];
      break;
    default: return;
  }
  e.preventDefault();
  if (next) select(next);
});

addEventListener('popstate', () => { path = fromLocation(); render(false); });
addEventListener('hashchange', () => { path = fromLocation(); render(false); });
narrow.addEventListener('change', () => render(false));

// ── Start ─────────────────────────────────────────────

path = fromLocation();
finder.classList.add('is-live');
render(false);
