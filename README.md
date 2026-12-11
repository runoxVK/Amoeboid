# Personal site

Static site generated from a folder of markdown. Write in Obsidian, run one command,
commit the result. No framework, no bundler, no runtime dependencies in the browser.

```bash
npm install      # once — installs sharp for image resizing
node build.js    # regenerate every page
```

Then serve the folder and open http://localhost:3000. The home page loads its shapes as
JavaScript modules, which browsers refuse to run from a file opened straight off disk —
opened that way it falls back to plain links.

```bash
npx --yes serve .
```

## How it works

`build.js` reads `content/`, renders each `.md` file, and writes real HTML pages to the
repo root. GitHub Pages serves those files directly — every section has a shareable URL
and the site works with JavaScript disabled.

| Folder | Becomes |
| --- | --- |
| `content/projects/software/` | `/projects/<slug>/` — software |
| `content/projects/hardware/` | `/projects/<slug>/` — hardware |
| `content/projects/gamedev/` | `/projects/<slug>/` — game dev |
| `content/art/photography/<album>.md` | description for the matching `assets/images/photo/<album>/` folder |
| `content/art/music/<track>.md` | title + notes for the matching file in `assets/music/` |
| `content/art/worldbuild/` | `/art/worldbuild/<slug>/` — Baroque, one page per entry |
| `content/about/intro.md` | About me (`/about/me/`) |
| `content/art/influences.md` | notes under each image on the Influences wall (Art) |
| `content/other/notes/` | `/other/<slug>/` — with the PDF embedded if one matches |
| `content/other/reviews/`, `content/other/writing/` | `/other/<slug>/` |

## Finding your way around

`/art/`, `/projects/`, `/other/` and `/about/` are each a column browser for that one section:
its folders, then their entries, with a preview. You can't jump between sections from
inside one — that is what the home page is for (`~` in the path bar). It works like a
notes app: while you open folders the right-hand pane keeps the section's spinning shape;
click an entry and the entry itself opens in that pane, next to the columns — no new
page. Links between entries and previous / next open there too. It is built from a single
tree in `build.js` (`const tree`) — a new entry appears in it automatically. Each entry
also has its own page (for links from elsewhere), which reads full width under a file
path, with **Close** back to the browser.

Every entry sits on a "sheet" — a dark woven-canvas panel (`assets/textures/canvas.webp`,
a seamless tile) — so text never sits straight on the moving background. About has no
shape, so its browser opens on About me (`/about/me/`). The Influences wall is in Art
(`/art/influences/`).

Each section also has an ASCII background (`backdrop` in `HOME_SHAPES`), drawn very
faintly behind all of its pages by `assets/js/backdrop.js`. Block characters in it are
drawn as plain ASCII.

## Adding things

**A home-page shape.** Drop the shape's `.js` file in `ASCIIShapes/` and add a line to
`HOME_SHAPES` near the top of `build.js` naming the file, the section it opens and the
label that appears on hover. Shapes import `../lib/kit.js` (the grid they draw into);
they are animated, floated and given their labels by `assets/home/home.js`. Rebuild.

**A project.** Drop a `.md` file in `content/projects/software/`, `hardware/` or
`gamedev/`. The categories and their order are `PROJECT_GROUPS` in `build.js`.
For cover artwork, add `assets/thumbnails/<same-name>.<ext>` (or a `cover:` line). It
shows on its own card above the write-up, labelled **Inspiration** — art in the spirit of
the project, not the project itself. A GIF stays animated. Without one the page starts
straight with its text; photos and screenshots of the project belong inside the
write-up. Rebuild.

Projects are listed in filename order, so the `(1)` `(2)` `(3)` prefix sets their
position — editing a file never moves it. Give a new project the next number, or
renumber to move it up. The first game project is also the image on the home page's
Projects panel.

**A photo album.** Create `assets/images/photo/<album-name>/` and put the photos in it.
Add `content/art/photography/<album-name>.md` with a `description:` line. Add the album
to `PHOTO_ORDER` in `build.js` to control where it appears. Rebuild.

**A track.** Drop an mp3 in `assets/music/` and it appears on the Music page. Add
`content/art/music/<filename>.md` with `title:` and `description:` lines to control how
it reads — otherwise the filename is used.

**An influence.** Add the image to `assets/panel-images/`, add an entry to `INFLUENCES`
in `build.js`, and add a note line in `content/art/influences.md`.

## Markdown supported

Standard markdown plus the Obsidian syntax you already write:

- `[[Entry]]` and `[[Entry|alias]]` link to worldbuild pages
- `[[#Section]]` links to a heading on the same page
- `[[Entry#Section]]` links to a heading on another page
- `![[image.png]]` and `![[image.png|64]]` embed from `assets/images/` (the size hint
  renders small images as crisp pixel-art sprites)
- `![[track.mp3]]` embeds an audio player from `assets/music/`
- `- [ ]` / `- [x]` task lists — the `➕ 2026-01-01 ✅` metadata is stripped automatically
- A bare YouTube URL on its own line becomes an embedded player
- `**Key:** value` lines at the top of a file become the spec table in the page header
- A GitHub or itch.io URL on its own line becomes a button in the page header, wherever
  in the file it appears

Recognised `key: value` lines, which can sit anywhere in a file and are stripped from the
rendered page:

| Key | Effect |
| --- | --- |
| `title:` | Overrides the title derived from the filename |
| `description:` | Card blurb and `<meta name="description">` |
| `status:` | Badge on the card (e.g. `status: Dev paused`; anything matching *cancel* also greys the card out) |
| `cover:` | Cover artwork for a project, shown as an Inspiration card above the write-up — a filename in `assets/images/` or `assets/thumbnails/` |
| `tags:` | Comma-separated chips |

A project page shows a cover only when one is set (`cover:` or a matching
`assets/thumbnails/<name>` file). For link previews, an entry without one falls back to
the last image embedded in its document.

### Filenames

A filename containing spaces is treated as a written title and used verbatim, so
`Sub-zero Summits.md` keeps its hyphen and `Zorak's Wrath.md` keeps its lowercase `s`.
A filename without spaces is treated as a slug and title-cased — `seed-breeder.md`
becomes "Seed Breeder".

A leading `(1)` `(2)` `(3)` orders files on disk and in the listing, but is stripped from
the title and the URL: `(3)Zorak's Wrath.md` → "Zorak's Wrath" at `/art/worldbuild/zoraks-wrath/`.
Wikilinks resolve with or without the prefix, so `[[Zorak's Wrath]]` works.

Every worldbuild entry should carry a `description:` line — that is what shows under its
name on the Baroque index. Entries that have not been written yet say `empty`.

## Images

`build.js` generates resized WebP derivatives into `assets/derived/` and the pages point
at those — originals in `assets/images/` are never served. Rebuilds are incremental;
only changed sources are reprocessed. Delete `assets/derived/` to force a full rebuild.

## Config

Everything site-wide lives in the `SITE` object at the top of `build.js`: tagline, the
home page's small about-me (`whoami` and `heroQuote`), social links, the Spotify artist URL, and `basePath` (`/` for the custom domain in `CNAME`; used
only by `404.html` — set it to `/Amoeboid/` if the site is ever served without the domain).

`SITE.spotify` drives the Spotify button in the Music page header and the
Spotify link in the sidebar and footer.

`SITE.releases` is your discography. Spotify has no embed that lists an artist's albums —
the artist embed only ever shows popular tracks — so each release gets its own player.
When you put something new out, copy its share link and add a line, newest first:

```js
releases: [
  { title: 'Ambertala', kind: 'EP', url: 'https://open.spotify.com/album/3tR9ah0…' },
]
```

Album, EP, single, playlist and track links all work; the embed URL is derived from
whatever you paste. Leave `releases` empty and the page falls back to a single artist
embed.

## Layout

```
build.js            pipeline: content → pages
lib/markdown.js     Obsidian markdown → HTML
lib/templates.js    page shells and section layouts (and the home page)
lib/kit.js          the grid every ASCII shape draws into (browser-only)
ASCIIShapes/        the floating shapes on the home page, one per section
assets/home/        the home page: CRT power-on, starfield, shapes, hover labels
assets/css/main.css every page but home: the void, IBM Plex, one accent per section
assets/js/main.js   photo viewer, contents highlighting (enhancement only)
assets/js/browser.js the column browser on /art/, /projects/ and /other/
assets/js/backdrop.js a section's faint ASCII background
assets/js/ascii.js  loads and draws the ASCII shapes (home page and section emblems)
assets/js/emblem.js a section's shape spinning beside its title
```
