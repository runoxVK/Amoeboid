#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════
   Vivaan Kaushal — static site generator
   Run:  node build.js
   Reads content/**.md, writes real HTML pages to the repo root.
   ═══════════════════════════════════════════════════════ */

'use strict';

const fs   = require('fs');
const path = require('path');

const md = require('./lib/markdown');
const T  = require('./lib/templates');

const ROOT     = __dirname;
const CONTENT  = path.join(ROOT, 'content');
const ASSETS   = path.join(ROOT, 'assets');
const DERIVED  = path.join(ASSETS, 'derived');
const MANIFEST = path.join(DERIVED, '.manifest.json');

// ── Site configuration ────────────────────────────────

const SITE = {
  tagline: 'Electrical engineering and physics at Northeastern. Circuits, games, ' +
           'soundtracks, photographs — and a world called Baroque.',
  heroQuote: 'I love to simply create.',
  // The small "about me" in the corner of the home page.
  whoami: 'Electrical engineering + physics, Northeastern.',
  // Where the site is served from: '/' on the custom domain (see CNAME). Without
  // one, GitHub project pages live under /<repo>/ — use '/Amoeboid/' then.
  // Only 404.html depends on this; every other page uses relative links.
  basePath: '/',
  // Runox on Spotify — shown on the Music page, in the sidebar and in the footer.
  spotify: 'https://open.spotify.com/artist/3JKtS3OZf6Wrio2MFBe2H6',
  // Releases, newest first. Spotify has no "discography" embed, so each one gets its
  // own player. Paste an album/EP/single share link here when you put a new one out.
  releases: [
    { title: 'Ambertala', kind: 'EP',    url: 'https://open.spotify.com/album/3tR9ah0BSHzFUlbO423nzZ' },
    { title: 'GENOTEKK',  kind: 'Album', url: 'https://open.spotify.com/album/6lEVhnBKCv1LFa42bsCYs1' },
  ],
  links: [
    { label: 'GitHub',    url: 'https://github.com/runoxVK' },
    { label: 'itch.io',   url: 'https://runox.itch.io' },
    { label: 'Instagram', url: 'https://instagram.com/vk.artsz' },
    { label: 'Email',     url: 'mailto:kaushal.v@northeastern.edu' },
  ],
};

/** The influences wall (Art). `note` comes from content/art/influences.md. */
const INFLUENCES = [
  { file: 'ROR2SeekersArt.webp', title: 'Risk of Rain 2',  source: 'Hopoo Games' },
  { file: 'ROR2Ukelele.webp',    title: 'Risk of Rain 2',  source: 'Chris Christodoulou — soundtrack' },
  { file: 'ROR2Soundtrack.webp', title: 'Risk of Rain 2',  source: 'Chris Christodoulou — original soundtrack' },
  { file: 'ROR2SurvivorsOfTheVoid.webp', title: 'Survivors of the Void', source: 'Risk of Rain 2 expansion' },
  { file: 'KenshiConcept.webp',  title: 'Kenshi',          source: 'Lo-Fi Games' },
  { file: 'NoitaTitle.webp',     title: 'Noita',           source: 'Nolla Games' },
  { file: 'Hylics2.webp',        title: 'Hylics 2',        source: 'Mason Lindroth' },
  { file: 'MIHArt.webp',         title: 'Made in Heaven',  source: "JoJo's Bizarre Adventure" },
  { file: 'whitesnakeArt.webp',  title: 'Whitesnake',      source: "JoJo's Bizarre Adventure" },
  { file: 'MandomArt.webp',      title: 'Mandom',          source: "JoJo's Bizarre Adventure" },
  { file: 'ArcaneConcept.webp',  title: 'Arcane',          source: 'Fortiche / Riot Games' },
  { file: 'ZurbaranStFrancis.webp', title: 'Saint Francis in Meditation', source: 'Francisco de Zurbarán' },
  { file: 'RainworldBulb.webp',  title: 'Rain World',      source: 'Videocult' },
  { file: 'SubShroom.webp',      title: 'Subnautica',      source: 'Unknown Worlds' },
  { file: 'SLIcon.webp',         title: 'Sister Location', source: "Five Nights at Freddy's" },
  { file: 'Magneto.webp',        title: 'Magneto',         source: 'X-Men' },
];

/**
 * The home page: a void with one floating ASCII shape per section.
 *   shape  a file in ASCIIShapes/, without the .js
 *   label  the section name that appears when you hover it
 *   glow   the faint halo behind it
 *   backdrop  a file in ASCIIShapes/ drawn very faintly behind every page of the section
 *   at     optional [x, y] position as fractions of the screen — otherwise the
 *          shapes are spread out automatically, in this order
 */
const HOME_SHAPES = [
  { shape: 'icosahedron',    label: 'Art',      href: 'art/',      glow: '#1f8f8a', backdrop: 'water-caustics' },
  { shape: 'gyroscope-ring', label: 'Projects', href: 'projects/', glow: '#b07a1c', backdrop: 'liquid-chrome' },
  { shape: 'torus-knot',     label: 'Other',    href: 'other/',    glow: '#a8237a', backdrop: 'metaballs' },
];

/** Project categories, in page order. Each is a folder in content/projects/. */
const PROJECT_GROUPS = [
  { dir: 'software', title: 'Software' },
  { dir: 'hardware', title: 'Hardware' },
  { dir: 'gamedev',  title: 'Game dev' },
];

/** Explicit album order — newest trips first. Unlisted albums follow alphabetically. */
const PHOTO_ORDER = [
  'monroe-2026', 'boston-2026', 'spain-2025',
  'japan-2025', 'wildwood-2025', 'dominican-republic-2024',
];

/** Worldbuild category order on the Baroque index. */
const LORE_ORDER = [
  'Stories', 'Kingdoms', 'Regions', 'Locations',
  'Characters', 'Groups', 'Creatures', 'Flora', 'Power Core', 'Codex',
];

// ── Small filesystem helpers ──────────────────────────

const toUrl = p => p.split(path.sep).join('/');
const exists = p => fs.existsSync(p);

function mkdirp(dir) { fs.mkdirSync(dir, { recursive: true }); }

/* The build runs twice: pass 1 discovers which images are needed, pass 2 emits
   the HTML once every derivative's real dimensions are known. */
let DRY = true;

function writePage(relPath, html) {
  pagesWritten.push(relPath);
  if (DRY) return;
  const abs = path.join(ROOT, relPath);
  mkdirp(path.dirname(abs));
  fs.writeFileSync(abs, html, 'utf8');
}

/**
 * A filename that already contains spaces is a written title — use it verbatim, so
 * "Sub-zero Summits.md" keeps its hyphen and "Zorak's Wrath.md" keeps its lowercase s.
 * Anything else is a slug and gets title-cased.
 */
function titleFromSlug(name) {
  const base = stripOrderPrefix(name.replace(/\.md$/i, ''));
  if (/\s/.test(base)) return base.trim();
  return base
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|\s)(\p{L})/gu, (_, lead, ch) => lead + ch.toUpperCase());
}

/** Files are ordered on disk with a "(3)" prefix; that is sort data, not part of the title. */
function stripOrderPrefix(s) { return s.replace(/^\s*\(\d+\)\s*/, ''); }

let pagesWritten = [];

// ── Image pipeline ────────────────────────────────────

let manifest = {};
try { manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch (_) { manifest = {}; }

const derivations = [];   // queued sharp jobs
const dimensions  = {};   // outRel -> {w,h}

/**
 * Queue a resized WebP derivative. Returns the site-root-relative output path.
 * Idempotent: skipped on rebuild unless the source is newer.
 */
function derive(srcAbs, bucket, name, width, quality) {
  if (!exists(srcAbs)) return null;
  const outRel = toUrl(path.join('assets', 'derived', bucket, name + '.webp'));
  const outAbs = path.join(ROOT, outRel);
  derivations.push({ srcAbs, outAbs, outRel, width, quality });
  const cached = manifest[outRel];
  if (cached && cached.w) dimensions[outRel] = { w: cached.w, h: cached.h };
  return outRel;
}

async function runDerivations() {
  let sharp;
  try { sharp = require('sharp'); }
  catch (_) {
    console.log('  ! sharp is not installed — serving original images.');
    console.log('    run `npm install` to enable resizing.\n');
    return { made: 0, skipped: derivations.length };
  }

  let made = 0, skipped = 0;
  const seen = new Set();

  for (const job of derivations) {
    if (seen.has(job.outAbs)) continue;
    seen.add(job.outAbs);

    const srcStat = fs.statSync(job.srcAbs);
    const fresh = exists(job.outAbs) &&
                  fs.statSync(job.outAbs).mtimeMs >= srcStat.mtimeMs &&
                  manifest[job.outRel] && manifest[job.outRel].w;

    if (fresh) { skipped++; continue; }

    mkdirp(path.dirname(job.outAbs));
    try {
      // GIFs keep every frame: an animated GIF becomes an animated WebP.
      const animated = /\.gif$/i.test(job.srcAbs);
      const info = await sharp(job.srcAbs, animated ? { animated: true } : undefined)
        .rotate()
        .resize({ width: job.width, withoutEnlargement: true })
        .webp({ quality: job.quality, effort: 4 })
        .toFile(job.outAbs);
      const h = info.pageHeight || info.height;     // one frame's height, not the whole strip
      manifest[job.outRel] = { w: info.width, h };
      dimensions[job.outRel] = { w: info.width, h };
      made++;
      if (made % 25 === 0) process.stdout.write(`  … ${made} images\r`);
    } catch (err) {
      console.log('  ! could not process ' + path.relative(ROOT, job.srcAbs) + ': ' + err.message);
    }
  }

  // Drop derivatives nothing references any more (deleted posts, renamed images).
  let pruned = 0;
  const wanted = new Set(derivations.map(d => d.outRel));
  (function sweep(dir) {
    if (!exists(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, ent.name);
      if (ent.isDirectory()) { sweep(abs); continue; }
      if (!ent.name.endsWith('.webp')) continue;
      const rel = toUrl(path.relative(ROOT, abs));
      if (wanted.has(rel)) continue;
      fs.unlinkSync(abs);
      delete manifest[rel];
      pruned++;
    }
  })(DERIVED);

  mkdirp(DERIVED);
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 0), 'utf8');
  return { made, skipped, pruned };
}

/** Resolve an inline markdown image (from ![[Name.png]]) to a derivative. */
function inlineImage(name) {
  const srcAbs = path.join(ASSETS, 'images', name);
  if (!exists(srcAbs)) return null;
  const key = md.slugify(name.replace(/\.[^.]+$/, ''));
  const src = derive(srcAbs, 'inline', key, 1200, 80);
  if (!src) return null;
  const d = dimensions[src] || {};
  return { src, width: d.w, height: d.h };
}

/** Resolve an inline audio embed (from ![[Track.mp3]]). */
function inlineAudio(name) {
  const srcAbs = path.join(ASSETS, 'music', name);
  if (!exists(srcAbs)) return null;
  return { src: toUrl(path.join('assets', 'music', name)), title: prettyTrack(name) };
}

/** Turn a Spotify share link into its embeddable player URL. */
function spotifyEmbedUrl(url) {
  const m = String(url || '').match(/open\.spotify\.com\/(artist|album|playlist|track)\/([A-Za-z0-9]+)/);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : null;
}

function prettyTrack(file) {
  return file
    .replace(/\.[^.]+$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .trim();
}

// ── Content loading ───────────────────────────────────

/** Read one .md file into a structured entry. */
function readEntry(fileAbs) {
  const raw  = fs.readFileSync(fileAbs, 'utf8');
  const name = path.basename(fileAbs);
  const slug = md.slugify(stripOrderPrefix(name.replace(/\.md$/i, '')));
  const parsed = md.parseMeta(raw);

  // Drop a leading H1 — the page template already prints the title.
  let body = parsed.body.replace(/^\s*#\s+[^\n]*\n?/, '').trim();

  return {
    slug,
    file: name,
    title: parsed.meta.title || titleFromSlug(name),
    description: parsed.meta.description || md.autoDescription(body),
    status: parsed.meta.status || '',
    cover: parsed.meta.cover || '',
    tags: parsed.meta.tags ? parsed.meta.tags.split(/[,;]/).map(s => s.trim()).filter(Boolean) : [],
    specs: parsed.specs,
    links: parsed.links,
    bodyMd: body,
    abs: fileAbs,
  };
}

/**
 * All .md entries in a directory, in filename order — so a "(1)" "(2)" prefix sets
 * the listing order, and editing a file never moves it.
 */
function readDir(dirAbs) {
  if (!exists(dirAbs)) return [];
  return fs.readdirSync(dirAbs)
    .filter(f => f.toLowerCase().endsWith('.md'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    .map(f => readEntry(path.join(dirAbs, f)));
}

/** Recursively read a directory into a flat list, tracking folder path. */
function readTreeFlat(dirAbs, skip = [], trail = []) {
  if (!exists(dirAbs)) return [];
  const out = [];
  for (const ent of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    if (skip.includes(ent.name)) continue;
    const abs = path.join(dirAbs, ent.name);
    if (ent.isDirectory()) {
      out.push(...readTreeFlat(abs, skip, trail.concat(ent.name)));
    } else if (ent.name.toLowerCase().endsWith('.md')) {
      const entry = readEntry(abs);
      entry.trail = trail.slice();
      entry.group = trail.length ? trail[trail.length - 1] : '';
      out.push(entry);
    }
  }
  return out;
}

/**
 * Notes are filed as content/other/notes/<Section>/<Course>/*.md — each top-level
 * folder becomes its own group on /other/, and the course folder labels the cards.
 * A section named here gets that blurb and that position; any other folder is
 * appended alphabetically, so adding one needs no code change.
 */
const NOTE_SECTIONS = [
  { name: 'Highschool', note: 'Physics C coursework, written out properly.' },
];

const noteSectionRank = name => {
  if (!name) return NOTE_SECTIONS.length + 1;          // loose files sort last
  const i = NOTE_SECTIONS.findIndex(s => s.name.toLowerCase() === name.toLowerCase());
  return i === -1 ? NOTE_SECTIONS.length : i;
};

/** Section, then course, then filename — so a "(1)" prefix still sets the run. */
function sortNotes(entries) {
  const cmp = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  return entries.sort((a, b) => {
    const sa = a.trail[0] || '', sb = b.trail[0] || '';
    if (sa !== sb) return noteSectionRank(sa) - noteSectionRank(sb) || cmp(sa, sb);
    const ca = a.trail.slice(1).join('/'), cb = b.trail.slice(1).join('/');
    return ca !== cb ? cmp(ca, cb) : cmp(a.file, b.file);
  });
}

/** Thumbnail file matching the entry's filename in assets/thumbnails/. */
function thumbFor(entry, width = 900) {
  const dir = path.join(ASSETS, 'thumbnails');
  if (!exists(dir)) return null;
  const want = stripOrderPrefix(entry.file.replace(/\.md$/i, '')).toLowerCase();
  for (const f of fs.readdirSync(dir)) {
    const base = f.replace(/\.[^.]+$/, '').toLowerCase();
    if (base === want || md.slugify(base) === entry.slug) {
      return derive(path.join(dir, f), 'thumb', entry.slug + '-' + width, width, 78);
    }
  }
  return null;
}

/** The last ![[image]] embedded in the document. */
function lastImageIn(entry, width) {
  const names = [...entry.bodyMd.matchAll(/!\[\[([^\]|]+?)(?:\|[^\]]*)?\]\]/g)]
    .map(m => m[1].split(/[/\\]/).pop().trim())
    .filter(n => /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(n));
  for (let i = names.length - 1; i >= 0; i--) {
    const abs = path.join(ASSETS, 'images', names[i]);
    if (exists(abs)) {
      return derive(abs, 'thumb', md.slugify(names[i].replace(/\.[^.]+$/, '')) + '-' + width, width, 78);
    }
  }
  return null;
}

/**
 * A cover chosen on purpose — the artwork at the top of a project page:
 *   1. `cover: Name.png` in the file  →  assets/images/Name.png
 *   2. assets/thumbnails/<same-name-as-the-md>.<ext>
 * Null if there is neither: the page then starts straight with its text.
 */
function artworkFor(entry, width = 900) {
  if (entry.cover) {
    const name = entry.cover.split(/[/\\]/).pop().trim();
    for (const dir of ['images', 'thumbnails']) {
      const abs = path.join(ASSETS, dir, name);
      if (exists(abs)) {
        return derive(abs, 'thumb', md.slugify(name.replace(/\.[^.]+$/, '')) + '-' + width, width, 78);
      }
    }
    console.log('  ! cover not found for ' + entry.file + ': ' + entry.cover);
  }
  return thumbFor(entry, width);
}

/** Any picture for an entry — its artwork, else the last image in the document (for link previews). */
function coverFor(entry, width = 900) {
  return artworkFor(entry, width) || lastImageIn(entry, width);
}

/** A one-off image in assets/images/ referenced by name, e.g. "MusicCover". */
function imageAsset(name, width, quality = 80) {
  const dir = path.join(ASSETS, 'images');
  if (!exists(dir)) return null;
  const hit = fs.readdirSync(dir).find(f =>
    f.replace(/\.[^.]+$/, '').toLowerCase() === name.toLowerCase() &&
    /\.(png|jpe?g|gif|webp|avif)$/i.test(f));
  return hit ? derive(path.join(dir, hit), 'thumb', md.slugify(name) + '-' + width, width, quality) : null;
}

/** Matching PDF in assets/pdfs/, if any. */
function pdfFor(entry) {
  const dir = path.join(ASSETS, 'pdfs');
  if (!exists(dir)) return null;
  const want = stripOrderPrefix(entry.file.replace(/\.md$/i, '')).toLowerCase();
  for (const f of fs.readdirSync(dir)) {
    if (f.replace(/\.[^.]+$/, '').toLowerCase() === want) {
      return { href: toUrl(path.join('assets', 'pdfs', f)),
               size: Math.round(fs.statSync(path.join(dir, f)).size / 1048576 * 10) / 10 };
    }
  }
  return null;
}

// ── Load everything ───────────────────────────────────

console.log('\n  Vivaan Kaushal — site build\n  ' + '─'.repeat(42));

const projectGroups = PROJECT_GROUPS.map(g => ({ ...g, items: readDir(path.join(CONTENT, 'projects', g.dir)) }));
const projects      = projectGroups.flatMap(g => g.items);

const photoDocs   = readDir(path.join(CONTENT, 'art', 'photography'));
const musicDocs   = readDir(path.join(CONTENT, 'art', 'music'));
const lore        = readTreeFlat(path.join(CONTENT, 'art', 'worldbuild'), ['Tools']);

const notes       = sortNotes(readTreeFlat(path.join(CONTENT, 'other', 'notes')));
const reviews     = readDir(path.join(CONTENT, 'other', 'reviews'));
const writing     = readDir(path.join(CONTENT, 'other', 'writing'));

const aboutDocs   = readDir(path.join(CONTENT, 'about'));
const intro       = aboutDocs.find(d => d.slug === 'intro') || aboutDocs[0] || null;

// Overview is the Baroque preamble, not a lore entry.
const loreOverview = lore.find(l => l.slug === 'overview' && !l.trail.length);
const loreEntries  = lore.filter(l => l !== loreOverview);

// Unique slugs for lore (titles can repeat across folders).
const loreSlugs = new Map();
for (const l of loreEntries) {
  let s = l.slug, n = 2;
  while (loreSlugs.has(s)) s = l.slug + '-' + n++;
  loreSlugs.set(s, l);
  l.slug = s;
  l.href = 'art/worldbuild/' + s + '/';
}

// Wikilink resolution: title or slug → lore page.
// Story files are ordered with a "(3)" prefix, but links say [[Zorak's Wrath]] —
// so index both the raw name and the name with that prefix stripped.
const loreIndex = new Map();
for (const l of loreEntries) {
  const bare = l.file.replace(/\.md$/i, '');
  const keys = [l.title, bare, bare.replace(/^\s*\(\d+\)\s*/, ''), l.slug];
  for (const k of keys) {
    const norm = md.slugify(k);
    if (norm && !loreIndex.has(norm)) loreIndex.set(norm, l);
  }
}

function wikilink(target) {
  const hit = loreIndex.get(md.slugify(target));
  return hit ? { href: '/' + hit.href } : null;
}

// Render context shared by every markdown document.
const CTX = {
  image: inlineImage,
  audio: inlineAudio,
  wikilink: (t) => {
    const hit = wikilink(t);
    if (!hit) return null;
    // href is resolved per-page later via ROOTMARK
    return { href: 'ROOTMARK/' + hit.href.replace(/^\//, '') };
  },
};

/** Render markdown for a page at `depth`, fixing up asset + wikilink paths. */
function body(mdText, depth) {
  const r = md.render(mdText, CTX);
  const prefix = T.rel(depth) || './';
  const html = T.reroot(r.html, depth).replace(/ROOTMARK\//g, prefix);
  return { html, headings: r.headings };
}

// ── Photo albums ──────────────────────────────────────

const PHOTO_DIR = path.join(ASSETS, 'images', 'photo');
const IMG_EXT   = /\.(jpe?g|png|webp|gif|avif)$/i;

const albums = [];
if (exists(PHOTO_DIR)) {
  const dirs = fs.readdirSync(PHOTO_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory()).map(d => d.name);
  const ordered = [
    ...PHOTO_ORDER.filter(n => dirs.some(d => d.toLowerCase() === n.toLowerCase())),
    ...dirs.filter(n => !PHOTO_ORDER.some(o => o.toLowerCase() === n.toLowerCase())).sort(),
  ];

  for (const dirName of ordered) {
    const abs = path.join(PHOTO_DIR, dirName);
    const files = fs.readdirSync(abs)
      .filter(f => IMG_EXT.test(f))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    if (!files.length) continue;

    const doc = photoDocs.find(d => d.slug === md.slugify(dirName));
    const photos = files.map(f => {
      const src = path.join(abs, f);
      const key = md.slugify(f.replace(/\.[^.]+$/, ''));
      return {
        thumb: derive(src, path.join('photo', dirName), key + '-t', 620, 68),
        large: derive(src, path.join('photo', dirName), key + '-l', 1800, 76),
      };
    });

    albums.push({
      slug: md.slugify(dirName),
      title: titleFromSlug(dirName),
      description: doc ? doc.description : '',
      photos,
      count: photos.length,
      href: 'art/photography/' + md.slugify(dirName) + '/',
    });
  }
}

// ── Music tracks ──────────────────────────────────────

const MUSIC_DIR = path.join(ASSETS, 'music');
const tracks = exists(MUSIC_DIR)
  ? fs.readdirSync(MUSIC_DIR)
      .filter(f => /\.(mp3|ogg|wav|m4a)$/i.test(f))
      .sort()
      .map(f => {
        const doc = musicDocs.find(d => d.slug === md.slugify(f.replace(/\.[^.]+$/, '')));
        return {
          file: f,
          src: toUrl(path.join('assets', 'music', f)),
          title: doc ? doc.title : prettyTrack(f),
          description: doc ? doc.description : '',
        };
      })
  : [];

// ── Influence notes (optional, from content/art/influences.md) ──
const influenceNotes = {};
{
  const f = path.join(CONTENT, 'art', 'influences.md');
  if (exists(f)) {
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([\w.\-]+\.(?:webp|png|jpe?g)):\s*(.*)$/i);
      if (m && m[2].trim()) influenceNotes[m[1].trim()] = m[2].trim();
    }
  }
}

const influences = INFLUENCES
  .filter(i => exists(path.join(ASSETS, 'panel-images', i.file)))
  .map(i => ({
    ...i,
    note: influenceNotes[i.file] || '',
    src:  derive(path.join(ASSETS, 'panel-images', i.file), 'wall',  md.slugify(i.file.replace(/\.[^.]+$/, '')), 1000, 80),
    strip:derive(path.join(ASSETS, 'panel-images', i.file), 'strip', md.slugify(i.file.replace(/\.[^.]+$/, '')), 460, 74),
  }));

// ═══════════════════════════════════════════════════════
//  PAGES
// ═══════════════════════════════════════════════════════

const photoCount = albums.reduce((n, a) => n + a.count, 0);

function buildPages() {

/** The section's home-page shape, as a path from the site root — or null. */
function emblemFor(section) {
  const s = HOME_SHAPES.find(h => h.href === section + '/');
  if (!s || !exists(path.join(ROOT, 'ASCIIShapes', s.shape + '.js'))) return null;
  return `ASCIIShapes/${s.shape}.js`;
}

/** Previous / next among sibling pages: entry i of `list`, each at ../<slug>/. */
function neighbours(list, i) {
  const at = j => list[j] ? { title: list[j].title, href: '../' + list[j].slug + '/' } : null;
  return { prev: at(i - 1), next: at(i + 1) };
}

// Baroque categories in index order — also the reading order for previous / next.
const loreGroups = (() => {
  const byGroup = new Map();
  for (const l of loreEntries) {
    const g = l.group || 'Codex';
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(l);
  }
  return [
    ...LORE_ORDER.filter(g => byGroup.has(g)),
    ...[...byGroup.keys()].filter(g => !LORE_ORDER.includes(g)).sort(),
  ].map(g => ({
    title: g,
    // sort by filename so the "(1) (2) (3)" story ordering survives
    entries: byGroup.get(g)
      .sort((a, b) => a.file.localeCompare(b.file, undefined, { numeric: true, sensitivity: 'base' })),
  }));
})();
const loreSequence = loreGroups.flatMap(g => g.entries);

// Notes are filed by school: one folder per section in content/other/notes/.
const noteSections = (() => {
  const by = new Map();
  for (const n of notes) {
    const key = n.trail[0] || '';
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(n);
  }
  return [...by].map(([name, entries]) => ({ name, entries }));
})();

const releases = (SITE.releases || [])
  .map(r => ({ ...r, embed: spotifyEmbedUrl(r.url) }))
  .filter(r => r.embed);

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ── The site tree ─────────────────────────────────────
// Everything the column browser shows. A node with `children` is a folder; a node
// with `href` opens a page (a folder can have both). Paths are from the site root.

const tree = [
  { key: 'art', title: 'Art', emblem: emblemFor('art'),
    about: 'Photography, music as Runox, and the Baroque worldbuilding project.',
    children: [
      { key: 'photography', title: 'Photography', href: 'art/photography/',
        description: 'Shot across Spain, Japan, the Dominican Republic and home.',
        meta: `${plural(albums.length, 'album')} · ${photoCount} photos`,
        image: albums.length ? albums[0].photos[0].thumb : null,
        children: albums.map(a => ({
          key: a.slug, title: a.title, href: `art/photography/${a.slug}/`,
          kind: 'Photography', meta: `${a.count} photos`,
          image: a.photos[0].thumb, description: a.description,
        })) },
      { key: 'music', title: 'Music', href: 'art/music/', kind: 'Art',
        description: 'Instrumental and soundtrack work, released as Runox.',
        meta: [plural(releases.length, 'release'), plural(tracks.length, 'track')].join(' · '),
        image: imageAsset('MusicCover', 900) },
      { key: 'baroque', title: 'Baroque', href: 'art/worldbuild/',
        description: loreOverview ? loreOverview.description : 'A world I have been writing for years.',
        meta: `${loreEntries.length} ${loreEntries.length === 1 ? 'entry' : 'entries'}`,
        children: [
          // the introduction to the world comes first, ahead of the categories
          ...(loreOverview ? [{ key: 'overview', title: 'Overview', href: 'art/worldbuild/',
            kind: 'Baroque', description: loreOverview.description }] : []),
          ...loreGroups.flatMap(g => g.entries.map((l, i) => ({
            key: l.slug, title: l.title, href: `art/worldbuild/${l.slug}/`,
            kind: 'Baroque · ' + g.title, description: l.description,
            divider: i === 0 ? g.title : undefined,
          }))),
        ] },
      ...(influences.length ? [{ key: 'influences', title: 'Influences', href: 'art/influences/',
        kind: 'Art', meta: plural(influences.length, 'piece'),
        description: 'Work that shaped how I make things.' }] : []),
    ] },

  { key: 'projects', title: 'Projects', emblem: emblemFor('projects'),
    about: 'Software, hardware and games by Vivaan Kaushal, with full build documentation.',
    children: projectGroups.map(g => ({
      key: g.dir, title: g.title, meta: plural(g.items.length, 'project'),
      children: g.items.map(p => {
        const archived = /cancel/i.test(p.status) || /cancel/i.test(p.slug);
        return {
          key: p.slug, title: p.title, href: `projects/${p.slug}/`,
          kind: g.title, meta: archived ? 'Archived' : (p.status || ''), dim: archived,
          image: coverFor(p, 900), description: p.description,
        };
      }),
    })) },

  { key: 'other', title: 'Other', emblem: emblemFor('other'),
    about: 'Notes, writing and reviews by Vivaan Kaushal.',
    children: [
      ...noteSections.map(s => ({
        key: md.slugify(s.name || 'notes'), title: s.name ? 'Notes · ' + s.name : 'Notes',
        meta: plural(s.entries.length, 'note'),
        children: s.entries.map(n => ({
          key: n.slug, title: n.title, href: `other/${n.slug}/`,
          kind: ['Notes', ...n.trail].join(' · '), meta: n.trail.slice(1).join(' · '),
          image: coverFor(n, 900), description: n.description,
        })),
      })),
      ...[['reviews', 'Reviews', 'Review', reviews], ['writing', 'Writing', 'Writing', writing]]
        .filter(([, , , list]) => list.length)
        .map(([key, title, kind, list]) => ({
          key, title, meta: plural(list.length, 'piece'),
          children: list.map(x => ({
            key: x.slug, title: x.title, href: `other/${x.slug}/`, kind,
            image: coverFor(x, 900), description: x.description,
          })),
        })),
    ] },

  { key: 'about', title: 'About', about: SITE.tagline,
    children: [
      { key: 'me', title: 'About me', href: 'about/me/', kind: 'About', description: SITE.whoami },
    ] },
];

/**
 * Where each page sits in the tree: the path bar along its top, and where "close"
 * goes — back to the browser with this page's entry selected.
 */
const places = new Map();
for (const s of tree) {
  if (!s.children) { places.set(s.href, { trail: [{ label: s.title }], close: '' }); continue; }
  const up = { label: s.title, href: `${s.key}/` };
  for (const g of s.children) {
    if (g.href) places.set(g.href, { trail: [up, { label: g.title }], close: `${s.key}/#${g.key}` });
    for (const x of g.children || []) {
      const back = `${s.key}/#${g.key}/${x.key}`;
      places.set(x.href, { trail: [up, { label: g.title, href: back }, { label: x.title }], close: back });
    }
  }
}
const placeOf = href => places.get(href) || { trail: [], close: '' };

// ── / ─────────────────────────────────────────────────
{
  const shapes = HOME_SHAPES.filter(s => {
    if (exists(path.join(ROOT, 'ASCIIShapes', s.shape + '.js'))) return true;
    if (!DRY) console.log(`  ! home shape not found: ASCIIShapes/${s.shape}.js (${s.label})`);
    return false;
  }).map(s => ({ ...s, src: `ASCIIShapes/${s.shape}.js` }));

  writePage('index.html', T.home({
    site: SITE, shapes,
    ogImage: influences.length ? influences[0].src : null,
  }));
}

// ── /art/, /projects/, /other/ — the column browser ───
for (const s of tree.filter(x => x.children)) {
  writePage(`${s.key}/index.html`, T.shell({
    title: s.title, description: s.about, at: s.key, section: s.key, site: siteFor(1),
    browser: true,
    main: T.browser({ section: s, links: siteFor(1).links }),
  }));
}

// ── Projects ──────────────────────────────────────────
projects.forEach((p, i) => {
  const r = body(p.bodyMd, 2);
  // Cover artwork sits on its own card above the write-up, labelled as inspiration;
  // photos and screenshots of the project itself live inside the write-up.
  const art = artworkFor(p, 1000);
  writePage(`projects/${p.slug}/index.html`, T.shell({
    title: p.title, description: p.description, at: `projects/${p.slug}`, section: 'projects',
    place: placeOf(`projects/${p.slug}/`), site: siteFor(2), ogImage: art || coverFor(p, 1400),
    inspo: art ? { src: T.rel(2) + art, alt: `Inspiration art for ${p.title}`,
                   w: (dimensions[art] || {}).w, h: (dimensions[art] || {}).h } : null,
    main: T.article({
      kind: projectGroups.find(g => g.items.includes(p)).title,
      title: p.title, description: p.description,
      specs: p.specs, links: p.links,
      body: r.html, headings: r.headings,
      ...neighbours(projects, i),
    }),
  }));
});

// ── Photography ───────────────────────────────────────
{
  const main = T.head({ kind: 'Art', title: 'Photography',
      meta: `${photoCount} photographs · ${albums.length} albums` })
    + T.tiles(albums.map(a => ({ title: a.title, href: a.slug + '/', image: a.photos[0].thumb, meta: String(a.count) })));

  writePage('art/photography/index.html', T.shell({
    title: 'Photography', description: `${photoCount} photographs by Vivaan Kaushal.`,
    at: 'art/photography', section: 'art', place: placeOf('art/photography/'),
    site: siteFor(2), main: T.reroot(main, 2),
    ogImage: albums.length ? albums[0].photos[0].large : null,
  }));
}

albums.forEach((a, i) => {
  const main = T.album({
    title: a.title, description: a.description,
    photos: a.photos.map(p => ({
      thumb: T.rel(3) + p.thumb,
      large: T.rel(3) + p.large,
      w: (dimensions[p.thumb] || {}).w, h: (dimensions[p.thumb] || {}).h,
    })),
    ...neighbours(albums, i),
  });
  writePage(`art/photography/${a.slug}/index.html`, T.shell({
    title: a.title, description: a.description || `${a.count} photographs from ${a.title}.`,
    at: `art/photography/${a.slug}`, section: 'art', place: placeOf(`art/photography/${a.slug}/`),
    site: siteFor(3), main, ogImage: a.photos[0].large,
  }));
});

// ── Music ─────────────────────────────────────────────
{
  const cover = imageAsset('MusicCover', 900);
  const main = T.music({
    tracks: tracks.map(t => ({ ...t, src: T.rel(2) + t.src })),
    intro: 'Instrumental and soundtrack music, heavily shaped by Chris Christodoulou.',
    spotify: SITE.spotify,
    spotifyEmbed: spotifyEmbedUrl(SITE.spotify),
    releases,
  });
  writePage('art/music/index.html', T.shell({
    title: 'Music', description: 'Instrumental and soundtrack music by Vivaan Kaushal, released as Runox.',
    at: 'art/music', section: 'art', place: placeOf('art/music/'), site: siteFor(2), main, ogImage: cover,
  }));
}

// ── Baroque ───────────────────────────────────────────
{
  const ov = loreOverview ? body(loreOverview.bodyMd, 2) : { html: '' };
  const groups = loreGroups.map(g => ({
    title: g.title,
    entries: g.entries.map(l => ({ title: l.title, description: l.description, href: l.slug + '/' })),
  }));

  writePage('art/worldbuild/index.html', T.shell({
    title: 'Baroque', description: loreOverview ? loreOverview.description : 'A worldbuilding project.',
    at: 'art/worldbuild', section: 'art', place: placeOf('art/worldbuild/'), site: siteFor(2),
    main: T.worldbuild({ overviewHtml: ov.html, groups }),
  }));
}

loreSequence.forEach((l, i) => {
  const r = body(l.bodyMd, 3);
  writePage(`art/worldbuild/${l.slug}/index.html`, T.shell({
    title: l.title, description: l.description, at: `art/worldbuild/${l.slug}`, section: 'art',
    place: placeOf(`art/worldbuild/${l.slug}/`), site: siteFor(3),
    main: T.article({
      kind: 'Baroque · ' + (l.trail.join(' / ') || 'Codex'),
      title: l.title, description: l.description, specs: l.specs, links: l.links,
      body: r.html, headings: r.headings,
      ...neighbours(loreSequence, i),
    }),
  }));
});

// ── About me ──────────────────────────────────────────
{
  const r = intro ? body(intro.bodyMd, 2) : { html: '' };
  const facts = [
    { k: 'Studying',   v: 'Electrical Engineering + Physics, Northeastern University' },
    { k: 'Builds',     v: 'Circuits · Games · Instrumentals · Photography' },
    { k: 'Plays',      v: 'Kenshi · Risk of Rain 2 · Terraria · Noita' },
    { k: 'Loves',      v: "JoJo's Bizarre Adventure · Hunter × Hunter · Marvel" },
    { k: 'Listens to', v: 'Soundtrack · Trip-hop · Chris Christodoulou · Massive Attack · ' +
                          'James Primate · From Grotto · 21 Hertz' },
    { k: 'Contact',    html: '<a href="mailto:kaushal.v@northeastern.edu">kaushal.v@northeastern.edu</a>' },
  ];
  writePage('about/me/index.html', T.shell({
    title: 'About me', description: SITE.tagline, at: 'about/me', section: 'about',
    place: placeOf('about/me/'), site: siteFor(2),
    main: T.reroot(T.aboutMe({
      introHtml: r.html, facts, links: siteFor(2).links,
    }), 2),
  }));
}

// ── Art: the influences wall ──────────────────────────
if (influences.length) {
  writePage('art/influences/index.html', T.shell({
    title: 'Influences', description: 'Work that shaped how Vivaan Kaushal makes things.',
    at: 'art/influences', section: 'art', place: placeOf('art/influences/'), site: siteFor(2),
    ogImage: influences[0].src,
    main: T.influences({
      influences: influences.map(i => ({
        ...i,
        src: T.rel(2) + i.src,
        w: (dimensions[i.src] || {}).w,
        h: (dimensions[i.src] || {}).h,
      })),
    }),
  }));
}

// ── Notes, reviews, writing ───────────────────────────
for (const list of [notes, reviews, writing]) {
  list.forEach((n, i) => {
    const r = body(n.bodyMd, 2);
    const pdf = pdfFor(n);
    const links = pdf
      ? [...n.links, { url: T.rel(2) + pdf.href, kind: 'link', label: `PDF · ${pdf.size} MB` }]
      : n.links;
    const embed = pdf
      ? `<figure class="embed embed--pdf"><iframe src="${T.rel(2)}${pdf.href}#view=FitH" title="${md.escapeHtml(n.title)} (PDF)" loading="lazy"></iframe></figure>`
      : '';
    writePage(`other/${n.slug}/index.html`, T.shell({
      title: n.title, description: n.description, at: `other/${n.slug}`, section: 'other',
      place: placeOf(`other/${n.slug}/`), site: siteFor(2),
      main: T.article({
        kind: notes.includes(n)
          ? ['Notes', ...(n.trail || [])].join(' · ')
          : reviews.includes(n) ? 'Review' : 'Writing',
        title: n.title, description: n.description, specs: n.specs, links,
        body: r.html + embed, headings: r.headings,
        ...neighbours(list, i),
      }),
    }));
  });
}

// ── 404 ───────────────────────────────────────────────
{
  writePage('404.html', T.shell({
    title: 'Lost', description: 'Page not found.', site: siteFor(0), base: SITE.basePath, sheet: false,
    main: T.lost(SITE.basePath),
  }));
}

/** Site config for a page at `depth`. */
function siteFor(depth) {
  return {
    ...SITE,
    links: SITE.spotify
      ? [{ label: 'Spotify', url: SITE.spotify }, ...SITE.links]
      : SITE.links,
    // section key → its background module, from the site root
    backdrops: Object.fromEntries(HOME_SHAPES
      .filter(h => h.backdrop && exists(path.join(ROOT, 'ASCIIShapes', h.backdrop + '.js')))
      .map(h => [h.href.replace(/\/$/, ''), `ASCIIShapes/${h.backdrop}.js`])),
  };
}

} // end buildPages

/**
 * Delete pages from a previous build that nothing generates any more — otherwise a
 * renamed or deleted entry leaves its old URL live forever.
 * Scoped strictly to the generated section folders.
 */
function pruneStalePages() {
  const kept = new Set(pagesWritten.map(p => toUrl(p)));
  let removed = 0;

  for (const root of ['projects', 'art', 'about', 'other']) {
    const abs = path.join(ROOT, root);
    if (!exists(abs)) continue;
    (function sweep(dir) {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          sweep(p);
          try { if (!fs.readdirSync(p).length) fs.rmdirSync(p); } catch (_) {}
          continue;
        }
        if (ent.name !== 'index.html') continue;
        if (kept.has(toUrl(path.relative(ROOT, p)))) continue;
        fs.unlinkSync(p);
        removed++;
      }
    })(abs);
  }
  return removed;
}

// ── Static extras ─────────────────────────────────────

fs.writeFileSync(path.join(ROOT, '.nojekyll'), '', 'utf8');

fs.writeFileSync(path.join(ASSETS, 'favicon.svg'),
`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#12100e"/>
  <path d="M8 8h16l8 30 8-30h16L40 56H24z" fill="#efe9dd"/>
  <path d="M0 46l64-22v10L0 56z" fill="#ff2d6f" opacity=".9"/>
</svg>`, 'utf8');

// ── Report ────────────────────────────────────────────

buildPages();                       // pass 1 — discover images

runDerivations().then(({ made, skipped, pruned }) => {
  DRY = false;                      // pass 2 — emit HTML with real dimensions
  pagesWritten = [];
  buildPages();
  const stale = pruneStalePages();

  console.log(`  projects        ${String(projects.length).padStart(4)}  (${projectGroups.map(g => `${g.items.length} ${g.title.toLowerCase()}`).join(' · ')})`);
  console.log(`  photo albums    ${String(albums.length).padStart(4)}  (${photoCount} photographs)`);
  console.log(`  lore entries    ${String(loreEntries.length).padStart(4)}`);
  console.log(`  tracks          ${String(tracks.length).padStart(4)}`);
  console.log(`  other           ${String(notes.length + reviews.length + writing.length).padStart(4)}`);
  console.log('  ' + '─'.repeat(42));
  console.log(`  images          ${String(made).padStart(4)} generated, ${skipped} cached, ${pruned} pruned`);
  console.log(`  pages           ${String(pagesWritten.length).padStart(4)} written, ${stale} stale removed`);
  console.log('  ' + '─'.repeat(42));
  console.log('  done. serve the folder to preview:  npx serve .\n');
}).catch(err => {
  console.error('\n  build failed:', err);
  process.exit(1);
});
