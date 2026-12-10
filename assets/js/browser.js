/* ═══════════════════════════════════════════════════════
   browser.js — the column browser on /art/, /projects/ and /other/.

   One section, laid out like a notes app: its folders, then their entries,
   each in a column, and on the right a pane. While you are opening folders
   the pane shows the section's spinning shape; click an entry and the entry
   itself opens in the pane — no new page. Links between entries, and
   previous / next, open in the pane too.

   The selection lives in the URL hash (/projects/#hardware/the-robot), so
   reloading, sharing and the back button keep your place. Arrow keys move
   through the columns. On a phone it is one column at a time, and an entry
   is the last screen.
   ═══════════════════════════════════════════════════════ */

import { mountEmblem } from './emblem.js';

const finder = document.querySelector('.finder');
const section = JSON.parse(document.getElementById('finder-data').textContent);
const ROOT = finder.dataset.root;
const HOME = ROOT;                            // the home page — the only way to another section
const SITE = new URL(ROOT, location.href);    // the site root, for reading links
const colsEl = finder.querySelector('.finder__cols');
const countEl = finder.querySelector('.finder__count');
const pathEl = document.querySelector('.pathbar__path');
const narrow = matchMedia('(max-width: 760px)');
const SEP = '<span class="pathbar__sep" aria-hidden="true">/</span>';
const baseTitle = document.title;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const plainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

let path = [];                    // keys below the section: ['hardware', 'the-robot']

/** Every entry's page, from the site root → its path of keys, for links between entries. */
const entryAt = new Map();
(function index(list, keys) {
  for (const n of list) {
    const k = [...keys, n.key];
    if (n.children) index(n.children, k);
    else if (n.href) entryAt.set(n.href, k);
  }
})(section.children, []);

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
  const doc = last && !last.children ? last : null;
  return {
    nodes, lists, last, doc,
    // where the arrow keys work: the column of the deepest selection
    keys: Math.max(0, nodes.length - 1),
    // what a phone shows: an open entry, else the innermost column
    shown: doc ? 'doc' : lists.length - 1,
  };
}

const urlFor = (keys) => ROOT + section.key + '/' + (keys.length ? '#' + keys.join('/') : '');
const fromLocation = () => decodeURIComponent(location.hash.slice(1)).split('/').filter(Boolean);

// ── Columns ───────────────────────────────────────────

function column(list, depth, m) {
  const sel = m.nodes[depth];
  // phones: a heading with a way back — to the parent folder, or home from the top
  const up = depth === 0 ? HOME : urlFor(path.slice(0, depth - 1));
  const head = `<li class="col__head"><a class="col__back" href="${esc(up)}"${depth > 0 ? ` data-to="${depth - 1}"` : ''} aria-label="${depth === 0 ? 'Home' : 'Back'}">‹</a><span>${esc(depth === 0 ? section.title : m.nodes[depth - 1].title)}</span></li>`;
  const items = list.length ? list.map((n) => {
    // real links, so a new tab still works: folders to their place here, entries to their page
    const href = n.children ? urlFor([...path.slice(0, depth), n.key]) : ROOT + n.href;
    const cls = ['fi',
      n.children && 'is-folder',
      sel === n && (depth === m.nodes.length - 1 ? 'is-focus' : 'is-sel'),
      n.dim && 'is-dim'].filter(Boolean).join(' ');
    return (n.divider ? `<li class="col__divider" aria-hidden="true">${esc(n.divider)}</li>` : '') +
      `<li><a class="${cls}" href="${esc(href)}" data-depth="${depth}" data-key="${esc(n.key)}"${sel === n ? ' aria-current="true"' : ''}>` +
      `<span class="fi__name">${esc(n.title)}` +
      // phones show no pane until an entry opens, so each row carries one line of its own
      ((n.meta || n.description) ? `<span class="fi__sub">${esc(n.meta || n.description)}</span>` : '') + `</span>` +
      (n.children ? `<span class="fi__meta">${n.children.length}<span aria-hidden="true"> ›</span></span>` : '') +
      `</a></li>`;
  }).join('') : '<li class="col__empty">Nothing here yet.</li>';
  return `<ul class="col${depth === m.shown ? ' is-shown' : ''}" data-depth="${depth}">${head}${items}</ul>`;
}

// ── The pane ──────────────────────────────────────────

const pane = document.createElement('div');
pane.className = 'preview';
pane.tabIndex = -1;               // so it can take focus and scroll from the keyboard
let paneShows;                    // 'shape', or the entry node on show
let emblem = null;                // the section's spinning shape, kept between renders
let loading = null;               // the entry being fetched; a newer click replaces it
const pages = new Map();          // page URL → promise of its content

const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let layer = null;                 // what the pane shows now: one element, swapped whole

/**
 * Put new content in the pane. The old content drops down and fades while the new
 * slides down from above into place — shape to entry, entry to entry, and back.
 */
function swapPane(html, { doc, animate = true }) {
  const next = document.createElement('div');
  next.className = 'pv-layer' + (doc ? ' is-doc' : '');
  next.innerHTML = html;
  const prev = layer;
  layer = next;

  if (!prev || !motion || !animate) {
    if (prev) prev.remove();
    pane.appendChild(next);
    pane.scrollTop = 0;
    return next;
  }

  // Lift the old layer out of the flow, pinned where it sits on screen, so the new
  // one starts at the top while the old one leaves.
  prev.style.top = -pane.scrollTop + 'px';
  prev.classList.add('is-leaving');
  pane.appendChild(next);
  pane.scrollTop = 0;
  pane.classList.add('is-moving');

  const out = prev.animate(
    [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(64px)', opacity: 0 }],
    { duration: 300, easing: 'cubic-bezier(.5, 0, .75, .25)', fill: 'forwards' });
  const into = next.animate(
    [{ transform: 'translateY(-64px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
    { duration: 440, delay: 110, easing: 'cubic-bezier(.2, .75, .25, 1)', fill: 'backwards' });
  out.finished.then(() => prev.remove(), () => prev.remove());
  into.finished.then(() => { if (layer === next) pane.classList.remove('is-moving'); }, () => {});
  return next;
}

function showShape() {
  if (paneShows === 'shape') return;
  paneShows = 'shape';
  loading = null;
  const el = swapPane(`<div class="preview--section">
    <div class="pv__emblem"></div>
    <p class="pv__section">${esc(section.title)}</p>
  </div>`, { doc: false });
  if (section.emblem) {
    const slot = el.querySelector('.pv__emblem');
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

/** An entry's page, cut down to its content, with every link made absolute. */
function getPage(url) {
  if (!pages.has(url)) {
    pages.set(url, fetch(url)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then((text) => {
        const main = new DOMParser().parseFromString(text, 'text/html').querySelector('main');
        if (!main) throw new Error('no content');
        for (const el of main.querySelectorAll('[src], [href], [data-full]')) {
          for (const attr of ['src', 'href', 'data-full']) {
            const v = el.getAttribute(attr);
            if (v != null && !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(v)) el.setAttribute(attr, new URL(v, url).href);
          }
        }
        return main.innerHTML;
      }));
    pages.get(url).catch(() => pages.delete(url));      // let a failed load be retried
  }
  return pages.get(url);
}

async function showDoc(node, parent) {
  if (paneShows === node) return;
  paneShows = node;
  const url = new URL(ROOT + node.href, location.href).href;
  const me = (loading = node);
  let waiting = false;
  const slow = setTimeout(() => {
    if (loading !== me) return;
    waiting = true;
    swapPane('<p class="pv__loading">Loading…</p>', { doc: true });
  }, 160);
  let html = null;
  try { html = await getPage(url); } catch (_) { /* shown below */ }
  clearTimeout(slow);
  if (loading !== me) return;                 // something newer was clicked meanwhile

  // on a phone the entry is a screen of its own, with a way back to its folder
  const back = `<div class="pv-back"><a class="col__back" href="${esc(urlFor(path.slice(0, -1)))}" data-to="${path.length - 1}" aria-label="Back">‹</a><span>${esc(parent ? parent.title : section.title)}</span></div>`;
  const el = swapPane(back + (html
    ? `<div class="pv-doc">${html}</div>`
    : `<p class="pv__loading">This didn't load. <a href="${esc(url)}">Open it on its own page</a>.</p>`),
    { doc: true, animate: !waiting });       // after "Loading…" just swap; one slide is enough
  if (narrow.matches) window.scrollTo(0, 0);
  if (html && window.siteEnhance) window.siteEnhance(el);
  document.title = `${node.title} — Vivaan Kaushal`;
}

// ── Drawing ───────────────────────────────────────────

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
  const tmp = document.createElement('div');
  tmp.innerHTML = m.lists.map((list, d) => column(list, d, m)).join('');
  colsEl.style.setProperty('--cols', m.lists.length);
  colsEl.replaceChildren(...tmp.children, pane);   // the pane itself is kept, never redrawn
  pane.classList.toggle('is-shown', m.shown === 'doc');

  if (m.doc) showDoc(m.doc, m.nodes[m.nodes.length - 2]);
  else { showShape(); document.title = baseTitle; }

  renderPath(m);
  const list = m.doc ? m.lists[m.nodes.length - 1] : m.lists[m.lists.length - 1];
  countEl.textContent = plural(list.length, 'item');

  if (narrow.matches) {
    if (focus && !m.doc) window.scrollTo(0, 0);
  } else {
    for (const a of colsEl.querySelectorAll('.is-sel, .is-focus')) a.scrollIntoView({ block: 'nearest' });
  }
  if (focus) {
    const target = colsEl.querySelector('.is-focus') || colsEl.querySelector('.col.is-shown .fi');
    if (target && !(narrow.matches && m.doc)) target.focus({ preventScroll: true });
  }
}

// ── Moving around ─────────────────────────────────────

function select(keys, focus = true) {
  path = keys;
  render(focus);
  const url = new URL(urlFor(path), location.href).href;
  if (url !== location.href) history.replaceState(null, '', url);
}

colsEl.addEventListener('click', (e) => {
  if (!plainClick(e)) return;                 // new tab, new window: let the link do it
  if (pane.contains(e.target)) return;        // the pane handles its own clicks
  const to = e.target.closest('[data-to]');
  if (to) { e.preventDefault(); select(path.slice(0, +to.dataset.to)); return; }

  const a = e.target.closest('a.fi');
  if (!a) return;
  e.preventDefault();
  const depth = +a.dataset.depth;
  select([...path.slice(0, depth), a.dataset.key]);
});

// Start loading an entry as the pointer reaches it, so it is ready by the click.
colsEl.addEventListener('pointerover', (e) => {
  const a = e.target.closest('a.fi:not(.is-folder)');
  if (!a || pane.contains(a)) return;
  const node = walk([...path.slice(0, +a.dataset.depth), a.dataset.key]).pop();
  if (node && node.href && !node.children) getPage(new URL(ROOT + node.href, location.href).href).catch(() => {});
});

// Inside an open entry: its own headings scroll the pane; links to other entries
// in this section open in the pane; anything else is an ordinary link.
pane.addEventListener('click', (e) => {
  if (!plainClick(e)) return;
  const to = e.target.closest('[data-to]');
  if (to) { e.preventDefault(); select(path.slice(0, +to.dataset.to)); return; }

  const a = e.target.closest('a[href]');
  if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return;

  const here = paneShows && paneShows !== 'shape' ? new URL(ROOT + paneShows.href, location.href) : null;
  if (here && url.pathname === here.pathname && url.hash) {
    e.preventDefault();
    const target = pane.querySelector('#' + CSS.escape(decodeURIComponent(url.hash.slice(1))));
    if (target) target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return;
  }
  if (!url.pathname.startsWith(SITE.pathname)) return;
  const keys = entryAt.get(url.pathname.slice(SITE.pathname.length).replace(/index\.html$/, ''));
  if (keys) { e.preventDefault(); select(keys); }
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
  if (pane.contains(e.target)) {              // reading: let the keys scroll the entry
    if (e.key === 'Escape') { e.preventDefault(); const s = colsEl.querySelector('.is-focus'); if (s) s.focus(); }
    return;
  }
  const m = model();
  const list = m.lists[m.keys];
  const i = list.indexOf(m.nodes[m.keys]);
  let next = null;
  switch (e.key) {
    case 'ArrowDown': next = list[Math.min(list.length - 1, i + 1)]; next = next && [...path.slice(0, m.keys), next.key]; break;
    case 'ArrowUp':   next = list[Math.max(0, i - 1)];               next = next && [...path.slice(0, m.keys), next.key]; break;
    case 'ArrowRight':
      if (m.last && m.last.children && m.last.children.length) next = [...path, m.last.children[0].key];
      else if (m.doc) { e.preventDefault(); pane.focus(); return; }     // into the entry
      break;
    case 'ArrowLeft':  if (path.length) next = path.slice(0, -1); break;
    case 'Enter':
      if (m.doc) { e.preventDefault(); pane.focus(); return; }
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
// A section with no shape of its own (About) opens on its first entry, not an empty pane.
const first = section.children[0];
if (!path.length && !section.emblem && first && !first.children) path = [first.key];
finder.classList.add('is-live');
render(false);
