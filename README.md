# pzhoumath.github.io

Source for https://pzhoumath.github.io/: plain, hand-written HTML and CSS.
There is no build step and no workflow. GitHub Pages serves the files
exactly as they are in the repository.

## Layout

| Path | URL |
| --- | --- |
| `index.html` | `/` (home) |
| `research/index.html` | `/research/` |
| `research/<topic>/index.html` | `/research/<topic>/` (theme pages) |
| `publications/index.html` | `/publications/` |
| `css/main.css` | the site's one stylesheet |
| `images/profile.jpg` | home page photo |
| `files/` | PDFs (research statement, ...) |
| `code/index.html` | `/code/` (list of projects) |
| `code/<name>/` | one folder per project, e.g. `/code/slmath/`, `/code/spelling-ants/` |
| `c/`, `game/`, `kid/`, `music-room/` | redirect stubs from old URLs to `/code/...` |

Every main page has the same header, nav and footer. To add a page, copy an
existing one (e.g. `research/index.html`), change the `<title>` and the
`<article>` contents, and move `aria-current="page"` to the matching nav
link. To add a project, put it in `code/<name>/index.html` and add an entry
to `code/index.html`.

`.nojekyll` stops GitHub Pages from running Jekyll, so every file is
served exactly as committed.

## Math

KaTeX loads from a CDN and renders math client-side. Write `$...$` or
`\(...\)` for inline math and `$$...$$` or `\[...\]` for display math,
directly in the HTML.

## Local preview

```sh
python3 -m http.server 8000   # http://localhost:8000
```

## Deployment

Settings → Pages → "Build and deployment" → Source: **Deploy from a
branch**, branch `master`, folder `/ (root)`.
