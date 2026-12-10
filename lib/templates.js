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

// ── Sections ──────────────────────────────────────────

/** The top bar, in order. Each section's accent colour lives in main.css (.s-<key>). */
const SECTIONS = [
  { key: 'art',      label: 'Art',      href: 'art/' },
  { key: 'projects', label: 'Projects', href: 'projects/' },
  { key: 'other',    label: 'Other',    href: 'other/' },
  { key: 'about',    label: 'About',    href: 'about/' },
];

/**
 * Where you are, written as the URL path: ~ / art / worldbuild / runox.
 * Every segment but the last links up a level; ~ is the home page.
 */
function path(at) {
  const segs = at ? at.split('/') : [];
  const n = segs.length;
  const sep = '<span class="path__sep" aria-hidden="true">/</span>';
  const parts = [`<a href="${rel(n) || './'}" aria-label="Home">~</a>`];
  segs.forEach((s, i) => {
    parts.push(i === n - 1
      ? `<span aria-current="page">${e(s)}</span>`
      : `<a href="${'../'.repeat(n - 1 - i)}">${e(s)}</a>`);
  });
  return `<nav class="path" aria-label="Breadcrumb">${parts.join(sep)}</nav>`;
}

// ── Page shell ────────────────────────────────────────

/**
 * `at` is the page's path from the site root without slashes at either end
 * ('projects/the-elevator'); it sets the depth and the breadcrumb.
 * `base` overrides the relative prefix with an absolute one. Only 404.html needs it:
 * GitHub serves that file for any missing URL, so relative paths would resolve
 * against whatever path the visitor mistyped.
 */
function shell({ title, description, at = '', section = '', main, site, ogImage, base, emblem }) {
  const depth = at ? at.split('/').length : 0;
  const p = base != null ? base : rel(depth);
  const full = title ? `${title} — Vivaan Kaushal` : 'Vivaan Kaushal';
  const desc = description || site.tagline;

  const nav = SECTIONS.map(s => s.key === section
    ? `<a class="is-here" href="${p}${s.href}" aria-current="true">${s.label}</a>`
    : `<a href="${p}${s.href}">${s.label}</a>`).join('');

  const links = site.links.map(l =>
    `<a href="${e(l.url)}" target="_blank" rel="noopener noreferrer">${e(l.label)}</a>`).join('');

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
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400&family=IBM+Plex+Sans:ital,wght@0,400;0,500;1,400&display=swap">
<link rel="stylesheet" href="${p}assets/css/main.css">
</head>
<body class="${section ? 's-' + section : ''}">
<a class="skip" href="#main">Skip to content</a>

<header class="bar">
  <a class="bar__home" href="${p || './'}"><span class="bar__name">Vivaan Kaushal</span><span class="bar__short" aria-hidden="true">VK</span></a>
  <nav class="bar__nav" aria-label="Sections">${nav}</nav>
</header>

<main id="main" class="main">
${at ? path(at) : ''}
${main}
</main>

<footer class="foot">
  <nav class="foot__links" aria-label="Elsewhere">${links}</nav>
</footer>

<script src="${p}assets/js/main.js" defer></script>
${emblem ? `<script type="module" src="${p}assets/js/emblem.js"></script>` : ''}
</body>
</html>`;
}

// ── Small pieces ──────────────────────────────────────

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
 *   emblem   path to an ASCII shape module, drawn spinning beside the title
 */
function head({ kind, title, lede, meta, specs, links: linkList, section, emblem }) {
  const extra = (specs && specs.length) || (linkList && linkList.length)
    ? `<div class="head__meta">${specTable(specs)}${links(linkList)}</div>` : '';
  return `<header class="head${section ? ' head--section' : ''}${emblem ? ' has-emblem' : ''}">
  <div class="head__text">
    ${kind ? `<p class="head__kind">${e(kind)}</p>` : ''}
    <h1 class="head__title">${e(title)}</h1>
    ${lede ? `<p class="head__lede">${e(lede)}</p>` : ''}
    ${meta ? `<p class="head__note">${e(meta)}</p>` : ''}
    ${extra}
  </div>
  ${emblem ? `<canvas class="emblem" data-src="${e(emblem)}" aria-hidden="true"></canvas>` : ''}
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

function about({ introHtml, influences, facts }) {
  return `${head({ title: 'About', section: true })}
<div class="about">
  <div class="prose">${introHtml}</div>
  <dl class="facts">${facts.map(f =>
    `<div><dt>${e(f.k)}</dt><dd>${f.html || e(f.v)}</dd></div>`).join('')}</dl>
</div>
${influences.length ? group({ id: 'influences', title: 'Influences', count: influences.length, body: `<div class="wall">${influences.map(i => `
  <figure class="wall__item">
    <img src="${e(i.src)}" alt="${e(i.title)}" loading="lazy" decoding="async"${i.w && i.h ? ` width="${i.w}" height="${i.h}"` : ''}>
    <figcaption>
      <span class="wall__title">${e(i.title)}</span>
      <span class="wall__source">${e(i.source)}</span>
      ${i.note ? `<span class="wall__note">${e(i.note)}</span>` : ''}
    </figcaption>
  </figure>`).join('')}
</div>` }) : ''}`;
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
  album, worldbuild, music, about, lost, empty, links, specTable, SECTIONS,
};
