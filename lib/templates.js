/* ═══════════════════════════════════════════════════════
   templates.js — page shells and section layouts
   Design: the void. Near-black, IBM Plex, one accent per section
   (the colour of its home-page shape). Few elements, clear hierarchy.
   ═══════════════════════════════════════════════════════ */

'use strict';

const { escapeHtml } = require('./markdown');

const e = escapeHtml;

/** Path back to site root from a page at the given depth. */
function rel(depth) { return depth ? '../'.repeat(depth) : ''; }

/** Rewrite root-relative asset paths inside generated HTML for this page's depth. */
function reroot(html, depth) {
  if (!depth) return html;
  const p = rel(depth);
  return String(html).replace(/(src|href|srcset)="(assets\/)/g, `$1="${p}$2`);
}

// ── Path bar ──────────────────────────────────────────

const SEP = '<span class="pathbar__sep" aria-hidden="true">/</span>';

/**
 * The bar along the top of every page: where you are, as a file path
 * (~ / projects / hardware / the elevator). ~ is the home page; each folder links back
 * to the browser. `trail` items are { label, href } with href from the site root.
 * The right side holds "close" (back to the browser, this entry selected) or your name.
 */
function pathbar({ trail = [], close, p, home }) {
  const parts = [`<a href="${home}" aria-label="Home">~</a>`].concat(trail.map((t, i) =>
    i === trail.length - 1 || t.href == null
      ? `<span aria-current="page">${e(t.label)}</span>`
      : `<a href="${p}${e(t.href)}">${e(t.label)}</a>`));
  const right = close != null
    ? `<a class="pathbar__close" href="${close === '' ? home : p + e(close)}">Close <span aria-hidden="true">✕</span></a>`
    : `<a class="pathbar__me" href="${home}">Vivaan Kaushal</a>`;
  return `<header class="pathbar">
  <nav class="pathbar__path" aria-label="You are here">${parts.join(SEP)}</nav>
  ${right}
</header>`;
}

// ── Page shell ────────────────────────────────────────

/**
 * `at` is the page's path from the site root without slashes at either end
 * ('projects/the-elevator'); it sets the depth.
 * `place` is { trail, close } from the site tree, for the path bar.
 * `browser` marks the column-browser pages (/art/, /projects/, /other/, /about/).
 * `sheet` sets an entry's content on a textured panel, so it never sits straight on
 * the moving background; the browser's pane carries the panel along when it opens one.
 * `inspo` ({ src, alt, w, h }) is a project's cover artwork, shown above the sheet on a
 * card of its own and labelled as inspiration — art that fits the project, not the project.
 * `base` overrides the relative prefix with an absolute one. Only 404.html needs it:
 * GitHub serves that file for any missing URL, so relative paths would resolve
 * against whatever path the visitor mistyped.
 */
function shell({ title, description, at = '', section = '', main, site, ogImage, base, place, browser: isBrowser, sheet = true, inspo }) {
  const depth = at ? at.split('/').length : 0;
  const p = base != null ? base : rel(depth);
  const home = p || './';
  const full = title ? `${title} — Vivaan Kaushal` : 'Vivaan Kaushal';
  const desc = description || site.tagline;
  const backdrop = section && site.backdrops ? site.backdrops[section] : null;
  const bar = isBrowser
    ? pathbar({ trail: [{ label: title }], p, home })
    : pathbar({ trail: (place || {}).trail, close: place ? place.close : undefined, p, home });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(full)}</title>
<meta name="description" content="${e(desc)}">
<meta name="author" content="Vivaan Kaushal">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#030408">
<meta property="og:title" content="${e(full)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:type" content="website">
${ogImage ? `<meta property="og:image" content="${e(p + ogImage)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${p}assets/favicon.svg" type="image/svg+xml">
${isBrowser ? `<script>
/* The browser is drawn by browser.js; until it is, keep the plain list hidden —
   and bring it back if the script never arrives. */
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  setTimeout(function () { if (!document.querySelector('.finder.is-live')) d.classList.add('finder-fallback'); }, 3000);
})();
</script>` : ''}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400&family=IBM+Plex+Sans:ital,wght@0,400;0,500;1,400&display=swap">
<link rel="stylesheet" href="${p}assets/css/main.css">
</head>
<body class="${[section ? 's-' + section : '', isBrowser ? 'is-browser' : ''].filter(Boolean).join(' ')}">
<a class="skip" href="#main">Skip to content</a>
${backdrop ? `<canvas class="backdrop" data-src="${p}${e(backdrop)}" aria-hidden="true"></canvas>` : ''}
${bar}
<main id="main" class="${isBrowser ? 'finder-main' : 'main'}">
${inspo ? inspoCard(inspo) : ''}
${!isBrowser && sheet ? `<div class="sheet">\n${main}\n</div>` : main}
</main>
<script src="${p}assets/js/main.js" defer></script>
${isBrowser ? `<script type="module" src="${p}assets/js/browser.js"></script>` : ''}
${backdrop ? `<script type="module" src="${p}assets/js/backdrop.js"></script>` : ''}
</body>
</html>`;
}

// ── Small pieces ──────────────────────────────────────

/** Cover artwork, kept apart from the write-up and labelled for what it is. */
function inspoCard({ src, alt, w, h }) {
  return `<aside class="inspo" aria-label="Inspiration">
  <img class="inspo__art" src="${e(src)}" alt="${e(alt)}" decoding="async"${w && h ? ` width="${w}" height="${h}"` : ''}>
  <p class="inspo__label"><span>Inspiration</span>Art in the spirit of this project — not the project itself.</p>
</aside>`;
}

const LINK_ICON = { github: '↗', itch: '↗', video: '▶', spotify: '↗', instagram: '↗', link: '↗' };

function links(list) {
  if (!list || !list.length) return '';
  return `<div class="links">${list.map(l =>
    `<a class="link" href="${e(l.url)}"${/^https?:/.test(l.url) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${e(l.label)}<span aria-hidden="true">${LINK_ICON[l.kind] || '↗'}</span></a>`
  ).join('')}</div>`;
}

function specTable(specs) {
  if (!specs || !specs.length) return '';
  return `<dl class="spec">${specs.map(s =>
    `<div><dt>${e(s.key)}</dt><dd>${e(s.value)}</dd></div>`).join('')}</dl>`;
}

function empty(msg) {
  return `<p class="empty">${e(msg)}</p>`;
}

/**
 * The title block at the top of a page.
 *   section  true for a section's own page — the title is set in spaced capitals
 */
function head({ kind, title, lede, meta, specs, links: linkList, section }) {
  const extra = (specs && specs.length) || (linkList && linkList.length)
    ? `<div class="head__meta">${specTable(specs)}${links(linkList)}</div>` : '';
  return `<header class="head${section ? ' head--section' : ''}">
  ${kind ? `<p class="head__kind">${e(kind)}</p>` : ''}
  <h1 class="head__title">${e(title)}</h1>
  ${lede ? `<p class="head__lede">${e(lede)}</p>` : ''}
  ${meta ? `<p class="head__note">${e(meta)}</p>` : ''}
  ${extra}
</header>`;
}

/** A labelled block of content within a page. */
function group({ id, title, count, body }) {
  return `<section class="group"${id ? ` id="${e(id)}"` : ''}>
  <h2 class="group__title">${e(title)}${count != null ? `<span class="group__count">${count}</span>` : ''}</h2>
  ${body}
</section>`;
}

/**
 * A list of links, one per line: [image] title + description, meta on the right.
 * items: { title, href, description, image, meta, dim }
 *   media  false for a text-only list;  cols  two columns on wide screens
 */
function rows(items, { media = true, cols = false } = {}) {
  if (!items.length) return '';
  return `<ul class="rows${media ? '' : ' rows--text'}${cols ? ' rows--cols' : ''}">${items.map(it => `
  <li><a class="row${it.dim ? ' row--dim' : ''}" href="${e(it.href)}">
    ${media ? `<span class="row__media">${it.image
      ? `<img src="${e(it.image)}" alt="" loading="lazy" decoding="async">`
      : `<span class="row__glyph" aria-hidden="true">${e((it.title || '?').slice(0, 1))}</span>`}</span>` : ''}
    <span class="row__body">
      <span class="row__title">${e(it.title)}</span>
      ${it.description ? `<span class="row__desc">${e(it.description)}</span>` : ''}
    </span>
    ${it.meta ? `<span class="row__meta">${e(it.meta)}</span>` : ''}
  </a></li>`).join('')}
</ul>`;
}

/** Previous / next at the foot of an entry. */
function pager(prev, next) {
  if (!prev && !next) return '';
  return `<nav class="pager" aria-label="More entries">
  ${prev ? `<a class="pager__prev" href="${e(prev.href)}"><span class="pager__dir">← Previous</span><span class="pager__title">${e(prev.title)}</span></a>` : '<span></span>'}
  ${next ? `<a class="pager__next" href="${e(next.href)}"><span class="pager__dir">Next →</span><span class="pager__title">${e(next.title)}</span></a>` : ''}
</nav>`;
}

// ── Home: the void ────────────────────────────────────

/**
 * The home page stands apart from the rest of the site: no nav, no footer — a dark
 * screen that powers on, with one floating ASCII shape per section.
 * `shapes`: [{ label, href, src, glow, at }], `src` relative to the site root.
 */
function home({ site, shapes, ogImage }) {
  const title = 'Vivaan Kaushal';
  const shapeHtml = shapes.map(s => `
    <a class="shape" href="${e(s.href)}" data-src="${e(s.src)}"${s.at ? ` data-at="${e(s.at.join(','))}"` : ''}
       style="--glow:${e(s.glow || '#5c6c80')}" aria-label="${e(s.label)}">
      <span class="shape__halo" aria-hidden="true"></span>
      <span class="shape__label" aria-hidden="true"><span class="shape__name">${e(s.label)}</span></span>
    </a>`).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)}</title>
<meta name="description" content="${e(site.tagline)}">
<meta name="author" content="Vivaan Kaushal">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#030408">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(site.tagline)}">
<meta property="og:type" content="website">
${ogImage ? `<meta property="og:image" content="${e(ogImage)}">` : ''}
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<script>
/* Before first paint: power the tube on once per visit, and fall back to plain
   links if the shapes have not appeared within a few seconds. */
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  try {
    if (!sessionStorage.getItem('vk-booted') &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) d.classList.add('is-booting');
  } catch (_) {}
  setTimeout(function () {
    if (!document.querySelector('.void.is-live')) { d.classList.add('void-fallback'); d.classList.remove('is-booting'); }
  }, 4000);
})();
</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400&display=swap">
<link rel="stylesheet" href="assets/home/home.css">
<script type="module" src="assets/home/home.js"></script>
</head>
<body>
<h1 class="sr">${e(title)}</h1>
<main class="void">
  <div class="void__screen">
    <canvas class="void__stars" aria-hidden="true"></canvas>
    <nav class="void__field" aria-label="Sections">${shapeHtml}
    </nav>
    <aside class="whoami" aria-label="About me">
      <p class="whoami__name">Vivaan Kaushal</p>
      ${site.whoami ? `<p class="whoami__line">${e(site.whoami)}</p>` : ''}
      ${site.heroQuote ? `<p class="whoami__line whoami__quote">${e(site.heroQuote)}</p>` : ''}
      <a class="whoami__more" href="about/">About me <span aria-hidden="true">→</span></a>
    </aside>
  </div>
  <div class="void__scan" aria-hidden="true"></div>
  <div class="void__vignette" aria-hidden="true"></div>
</main>
<div class="crt" aria-hidden="true"><div class="crt__beam"></div></div>
</body>
</html>`;
}

// ── Entry (project / lore / note) ─────────────────────

/** True when the body opens with the description — then the lede would say it twice. */
function repeats(description, body) {
  if (!description) return false;
  const flat = s => String(s).replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/[…\s.]+$/, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const first = (String(body).match(/<p>([\s\S]*?)<\/p>/) || [])[1];
  return !!first && flat(first).startsWith(flat(description));
}

function article({ kind, title, description, specs, links: linkList, body, headings, hero, prev, next }) {
  const h2 = (headings || []).filter(h => h.level === 2);
  const toc = h2.length >= 3
    ? `<nav class="toc" aria-label="Contents">
    <p class="toc__title">Contents</p>
    <ol>${h2.map(h => `<li><a href="#${e(h.id)}">${e(h.text)}</a></li>`).join('')}</ol>
  </nav>`
    : '';

  return `<article class="entry">
${head({ kind, title, lede: repeats(description, body) ? '' : description, specs, links: linkList })}
${hero ? `<figure class="hero"><img src="${e(hero)}" alt="" loading="eager" decoding="async"></figure>` : ''}
<div class="entry__body${toc ? ' has-toc' : ''}">
  ${toc}
  <div class="prose">${body}</div>
</div>
${pager(prev, next)}
</article>`;
}

// ── Photography ───────────────────────────────────────

/** Albums as a grid of covers. */
function tiles(items) {
  return `<ul class="tiles">${items.map(a => `
  <li><a class="tile" href="${e(a.href)}">
    <span class="tile__media"><img src="${e(a.image)}" alt="" loading="lazy" decoding="async"></span>
    <span class="tile__cap"><span class="tile__title">${e(a.title)}</span><span class="tile__meta">${e(a.meta || '')}</span></span>
  </a></li>`).join('')}
</ul>`;
}

function album({ title, description, photos, prev, next }) {
  const items = photos.map((ph, i) => `
  <button class="shot" type="button" data-full="${e(ph.large)}" aria-label="Open photo ${i + 1} of ${photos.length}">
    <img src="${e(ph.thumb)}" alt="" loading="${i < 6 ? 'eager' : 'lazy'}" decoding="async"${ph.w && ph.h ? ` width="${ph.w}" height="${ph.h}"` : ''}>
  </button>`).join('');

  return `<article class="entry">
${head({ kind: 'Photography', title, lede: description, meta: `${photos.length} photographs` })}
<div class="shots" data-lightbox>${items}
</div>
${pager(prev, next)}
</article>`;
}

// ── Baroque ───────────────────────────────────────────

function worldbuild({ overviewHtml, groups, lede }) {
  return `${head({ kind: 'Art · Worldbuilding', title: 'Baroque', lede })}
${overviewHtml ? `<div class="prose prose--intro">${overviewHtml}</div>` : ''}
${groups.map(g => group({ title: g.title, count: g.entries.length, body: rows(g.entries, { media: false, cols: true }) })).join('\n')}`;
}

// ── Music ─────────────────────────────────────────────

function music({ tracks, intro, spotify, releases, spotifyEmbed }) {
  const player = (src, title) =>
    `<iframe src="${e(src)}" title="${e(title)}" height="352" loading="lazy"
       allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>`;

  // Spotify has no discography embed — one player per release gets us there.
  const rel_ = releases && releases.length
    ? group({ title: 'Releases', count: releases.length, body: `<div class="releases">${releases.map(r => `
  <div class="release">
    <p class="release__meta"><span>${e(r.title)}</span><span>${e(r.kind || 'Release')}</span></p>
    ${player(r.embed, r.title + ' on Spotify')}
  </div>`).join('')}
</div>` })
    : spotifyEmbed ? group({ title: 'On Spotify', body: `<div class="releases"><div class="release">${player(spotifyEmbed, 'Runox on Spotify')}</div></div>` }) : '';

  const trackList = tracks.length ? group({ title: 'Written for my games', count: tracks.length, body: `<ol class="tracks">${tracks.map((t, i) => `
  <li class="track">
    <span class="track__num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
    <div class="track__body">
      <p class="track__title">${e(t.title)}</p>
      ${t.description ? `<p class="track__desc">${e(t.description)}</p>` : ''}
      <audio controls preload="none" src="${e(t.src)}"></audio>
    </div>
  </li>`).join('')}
</ol>` }) : '';

  return `${head({ kind: 'Art', title: 'Music', lede: intro,
    links: spotify ? [{ url: spotify, kind: 'spotify', label: 'Spotify' }] : [] })}
${rel_}
${trackList}`;
}

// ── About ─────────────────────────────────────────────

/** About me: the introduction, the quick facts, and where else to find me. */
function aboutMe({ introHtml, facts, links: elsewhere, next }) {
  return `<article class="entry">
${head({ kind: 'About', title: 'About me', links: elsewhere })}
<div class="about">
  <div class="prose">${introHtml}</div>
  <dl class="facts">${facts.map(f =>
    `<div><dt>${e(f.k)}</dt><dd>${f.html || e(f.v)}</dd></div>`).join('')}</dl>
</div>
${pager(null, next)}
</article>`;
}

/** The wall of work that shaped how I make things. */
function influences({ influences: list, prev }) {
  return `<article class="entry">
${head({ kind: 'Art', title: 'Influences', lede: 'Work that shaped how I make things.' })}
<div class="wall">${list.map(i => `
  <figure class="wall__item">
    <img src="${e(i.src)}" alt="${e(i.title)}" loading="lazy" decoding="async"${i.w && i.h ? ` width="${i.w}" height="${i.h}"` : ''}>
    <figcaption>
      <span class="wall__title">${e(i.title)}</span>
      <span class="wall__source">${e(i.source)}</span>
      ${i.note ? `<span class="wall__note">${e(i.note)}</span>` : ''}
    </figcaption>
  </figure>`).join('')}
</div>
${pager(prev, null)}
</article>`;
}

// ── The column browser ────────────────────────────────

/**
 * /art/, /projects/ and /other/: one section's folders, then their entries, side by
 * side, with a preview. Only this section — the others are reached from the home page.
 * browser.js draws the columns from the JSON below; the nested list is what shows
 * without JavaScript. The page sits one folder deep, so every path gets ../
 */
function browser({ section, links: elsewhere }) {
  const root = '../';
  const fallback = `<nav class="finder__fallback" aria-label="${e(section.title)}">
  <ul class="fb">${section.children.map(g => `
    <li>${g.href ? `<a href="${root}${e(g.href)}">${e(g.title)}</a>` : `<span>${e(g.title)}</span>`}${g.children && g.children.length ? `
      <ul>${g.children.map(x => `<li><a href="${root}${e(x.href)}">${e(x.title)}</a></li>`).join('')}</ul>` : ''}</li>`).join('')}
  </ul>
</nav>`;

  // </ in a JSON string would close the script element early.
  const json = JSON.stringify(section).replace(/</g, '\\u003c');

  return `<div class="finder" data-section="${e(section.key)}" data-root="${root}">
  <div class="finder__cols"></div>
  ${fallback}
  <footer class="finder__status">
    <span class="finder__count"></span>
    <nav class="finder__links" aria-label="Elsewhere">${elsewhere.map(l =>
      `<a href="${e(l.url)}" target="_blank" rel="noopener noreferrer">${e(l.label)}</a>`).join('')}</nav>
  </footer>
</div>
<script type="application/json" id="finder-data">${json}</script>`;
}

// ── 404 ───────────────────────────────────────────────

function lost(homeHref) {
  return `<section class="lost">
  <p class="lost__code">404</p>
  <h1 class="lost__title">Nothing here.</h1>
  <a class="link" href="${e(homeHref)}">Back to the start</a>
</section>`;
}

module.exports = {
  rel, reroot, shell, home, head, group, rows, tiles, pager, article,
  album, worldbuild, music, aboutMe, influences, browser, lost, empty, links, specTable,
};
