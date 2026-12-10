/* ═══════════════════════════════════════════════════════
   browser.js — the column browser on /art/, /projects/ and /other/.

   One section only: its folders, then their entries, each in a column, with
   a preview on the right. The other sections are reached from the home page.
   The selection lives in the URL hash (/projects/#hardware/the-robot), so
   reloading, sharing and the back button all keep your place.

   Click a folder to see inside it; click an entry to open it. Hovering an
   entry previews it. Arrow keys move through the columns and Enter opens.
   On a phone it is one column at a time.
   ═══════════════════════════════════════════════════════ */

import { mountEmblem } from './emblem.js';

const finder = document.querySelector('.finder');
const section = JSON.parse(document.getElementById('finder-data').textContent);
const ROOT = finder.dataset.root;
const HOME = ROOT;                            // the home page — the only way to another section
const colsEl = finder.querySelector('.finder__cols');
const countEl = finder.querySelector('.finder__count');
const pathEl = document.querySelector('.pathbar__path');
const narrow = matchMedia('(max-width: 760px)');
const SEP = '<span class="pathbar__sep" aria-hidden="true">/</span>';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

let path = [];                    // keys below the section: ['hardware', 'the-robot']
let emblem = null;                // the section's spinning shape, kept between renders

// ── The tree ──────────────────────────────────────────

/** The nodes along a path of keys, stopping at the first key that does not exist. */
function walk(keys) {
  const out = [];
  let list = section.children;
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
  const lists = [section.children];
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

const urlFor = (keys) => ROOT + section.key + '/' + (keys.length ? '#' + keys.join('/') : '');
const fromLocation = () => decodeURIComponent(location.hash.slice(1)).split('/').filter(Boolean);
const nodeFor = (depth, key) => {
  const list = depth === 0 ? section.children : (walk(path)[depth - 1] || {}).children || [];
  return list.find((n) => n.key === key);
};

// ── Drawing ───────────────────────────────────────────

function column(list, depth, m) {
  const sel = m.nodes[depth];
  // phones: a heading with a way back — to the parent folder, or home from the top
  const up = depth === 0 ? HOME : urlFor(path.slice(0, depth - 1));
  const head = `<li class="col__head"><a class="col__back" href="${esc(up)}"${depth > 0 ? ` data-to="${depth - 1}"` : ''} aria-label="${depth === 0 ? 'Home' : 'Back'}">‹</a><span>${esc(depth === 0 ? section.title : m.nodes[depth - 1].title)}</span></li>`;
  const items = list.length ? list.map((n) => {
    const href = n.children ? urlFor([...path.slice(0, depth), n.key]) : ROOT + n.href;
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

/** The preview pane: the section's shape when nothing is chosen, else `node`. */
function previewHtml(node, parent) {
  if (!node) {
    return `<div class="preview--section">
      <div class="pv__emblem"></div>
      <p class="pv__section">${esc(section.title)}</p>
      <p class="pv__meta">${plural(section.children.length, 'folder')}</p>
    </div>`;
  }
  const kids = node.children;
  const kind = node.kind || (parent ? parent.title : section.title);
  const image = node.image || (kids && (kids.find((k) => k.image) || {}).image);
  const meta = node.meta || (kids ? plural(kids.length, 'item') : '');
  return `<article class="pv">
    ${image ? `<div class="pv__media"><img src="${esc(ROOT + image)}" alt="" decoding="async"></div>` : ''}
    ${kind ? `<p class="pv__kind">${esc(kind)}</p>` : ''}
    <h2 class="pv__title">${esc(node.title)}</h2>
    ${meta ? `<p class="pv__meta">${esc(meta)}</p>` : ''}
    ${node.description ? `<p class="pv__desc">${esc(node.description)}</p>` : ''}
    ${kids && !kids.length ? '<p class="pv__meta">Nothing here yet.</p>' : ''}
    ${node.href ? `<a class="link pv__open" href="${esc(ROOT + node.href)}">Open <span aria-hidden="true">→</span></a>` : ''}
  </article>`;
}

let previewEl = null;
let previewing = null;            // the node the pane shows right now

function showPreview(node, parent) {
  if (!previewEl || node === previewing && previewEl.childElementCount) return;
  previewing = node;
  previewEl.innerHTML = previewHtml(node, parent);
  const slot = previewEl.querySelector('.pv__emblem');
  if (slot && section.emblem) {
    if (!emblem) {
      emblem = document.createElement('canvas');
      emblem.className = 'emblem';
      emblem.dataset.src = ROOT + section.emblem;
      emblem.setAttribute('aria-hidden', 'true');
      slot.appendChild(emblem);
      mountEmblem(emblem);
    } else slot.appendChild(emblem);
  }
}

/** Back to previewing the selection, after hovering something else. */
function showSelection() {
  const m = model();
  showPreview(m.last || null, m.nodes[m.nodes.length - 2]);
}

function renderPath(m) {
  if (!pathEl) return;
  const top = m.nodes.length
    ? `<a href="${esc(urlFor([]))}" data-to="0">${esc(section.title)}</a>`
    : `<span aria-current="page">${esc(section.title)}</span>`;
  pathEl.innerHTML = [`<a href="${HOME}" aria-label="Home">~</a>`, top].concat(m.nodes.map((n, i) =>
    i === m.nodes.length - 1
      ? `<span aria-current="page">${esc(n.title)}</span>`
      : `<a href="${esc(urlFor(path.slice(0, i + 1)))}" data-to="${i + 1}">${esc(n.title)}</a>`)).join(SEP);
  pathEl.scrollLeft = pathEl.scrollWidth;     // on a narrow screen, show where you are
}

function render(focus) {
  const m = model();
  colsEl.style.setProperty('--cols', m.lists.length);
  colsEl.innerHTML = m.lists.map((list, d) => column(list, d, m)).join('') + '<div class="preview"></div>';
  previewEl = colsEl.querySelector('.preview');
  previewing = undefined;
  showSelection();
  renderPath(m);
  countEl.textContent = plural(m.lists[m.shown].length, 'item');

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
  path = keys;
  render(focus);
  const url = new URL(urlFor(path), location.href).href;
  if (url !== location.href) history.replaceState(null, '', url);
}

const plainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

colsEl.addEventListener('click', (e) => {
  if (!plainClick(e)) return;                 // new tab, new window: let the link do it
  const to = e.target.closest('[data-to]');
  if (to) { e.preventDefault(); select(path.slice(0, +to.dataset.to)); return; }

  const a = e.target.closest('a.fi');
  if (!a) return;
  const node = nodeFor(+a.dataset.depth, a.dataset.key);
  if (!node || !node.children) return;       // an entry: the link opens it
  e.preventDefault();                        // a folder: show what is inside
  select([...path.slice(0, +a.dataset.depth), node.key]);
});

// Hovering an item previews it — a peek, nothing changes. Anywhere else in the
// columns, or leaving them, the pane goes back to the selection.
colsEl.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse' || narrow.matches) return;
  const a = e.target.closest('a.fi');
  if (a) {
    const depth = +a.dataset.depth;
    showPreview(nodeFor(depth, a.dataset.key), walk(path)[depth - 1]);
  } else if (!e.target.closest('.preview')) showSelection();
});
colsEl.addEventListener('pointerleave', showSelection);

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
    case 'ArrowLeft':  if (path.length) next = path.slice(0, -1); break;
    case 'Enter':
      if (m.last && !m.last.children && m.last.href) { e.preventDefault(); location.href = ROOT + m.last.href; return; }
      if (m.last && m.last.children && m.last.children.length) next = [...path, m.last.children[0].key];
      break;
    default: return;
  }
  e.preventDefault();
  if (next) select(next);
});

addEventListener('hashchange', () => { path = fromLocation(); render(false); });
narrow.addEventListener('change', () => render(false));

// ── Start ─────────────────────────────────────────────

path = fromLocation();
finder.classList.add('is-live');
render(false);
