# agile-crypto.github.io

The website of Citius, the intent-based cryptography API (github.com/agile-crypto), published with GitHub Pages.
Static HTML, CSS and JavaScript; no build step is needed to serve it.

## Pages

| File | What it holds |
|---|---|
| `index.html` | The landing page: the statement, what Citius lets you do (the scroll story), the catalog, components, research, contributing |
| `get-started.html` | Citius UI, quickstart (grpcurl against citius-server), C in-process, install, documentation links |
| `templates.html` | What a template records, how a key request selects one, template status, the discovery RPCs |
| `releases.html` | Components, their versions and the spec each follows |
| `research.html` | The MAgiCS 2026 paper, the two arXiv papers, the PKIC 2025 talk and BibTeX |
| `contribute.html` | Ways to contribute, setup per repository, spec changes, vulnerability reporting, community |

## Layout

- `assets/system.css`, `system.js`, `ui/`, `motion/`, `layout/`, `diagrams/`, `moments/`, `icons/icon.css`:
  the design kit (taste-skill 2.5.1). Do not edit these; page styles go in `assets/site.css`. Three kit `:has()`
  rules style markup the site does not use and made every DOM change restyle the whole page; an inline script in
  the head of `index.html` removes them at load (`tools/build_pages.py` copies it into the sub-pages).
- `assets/site.css`, `assets/site.js`: the site's own styles and the copy buttons.
- `assets/ibm.css`, `assets/fonts/`: the IBM theme (Carbon for IBM.com colour tokens for the light and the dark
  theme, IBM Plex Sans and Mono, self-hosted). It loads after `site.css`.
- `assets/theme.js`: the light and dark switch in the bar. It follows the system setting until the visitor picks
  one (kept in `localStorage`); an inline script in the head sets the theme before the first paint.
- `assets/tier.js`: the motion tier, decided once per visit after the page has loaded. `full` (a GPU draws the
  page): the art moves. `lite` (no hardware graphics, as in a VM or a remote desktop, or Save-Data): every picture
  is drawn once and shown as an image, and the story cross-fades stills. `?motion=full` or `?motion=lite` forces
  one. Reduced motion is honoured on both.
- `assets/exchange.js`, `assets/hero-art.js`: the hero background, Graceful Exchange (seed 7). It is drawn once on a
  strip wider than the hero and slid by the compositor, so no frame redraws it. `art/graceful-exchange.html` is the
  viewer to explore seeds and parameters; `art/graceful-exchange.md` describes the idea. Rebuild the viewer after
  changing `exchange.js` with `python3 tools/build_viewer.py assets/exchange.js art/graceful-exchange.html`.
- `assets/standing-lines.js`, `assets/statement-art.js`: the background of the statement band, Standing Lines
  (`art/standing-lines.md`): a still wall of code whose squares are the keys the calls use. The story plays once,
  about 8 s, when the band comes into view: the policy gets a new version, then the keys move to its new first
  template one at a time. Then it holds its last frame and draws nothing more. The wall is drawn once per size.
- `assets/hero-tabs.js`: the hero window. Five tabs (create, filter, provider, transform, migrate), each one Go SDK
  call and what the server gave back (checked against a running citius-server), above the application's Sign call,
  the same in every tab. It goes through the tabs once by itself (a CSS animation on the chosen tab, so no script
  runs while it waits), pauses on hover, focus or off screen, stops at the first click or key, and never moves
  under reduced motion. The kit's `system.js` also wires every tab list; this script keeps the panels' `hidden` in
  step with it. A code line longer than the window scrolls sideways; lines are never wrapped.
- `assets/story.js`, `assets/story.css`, `assets/story-points.js`, `assets/story-worker.js`: the scroll story in
  "What Citius lets you do". One point sculpture re-forms per chapter (intent, transformation, migration, policy,
  providers, access control, authorization) as the visitor scrolls. The point clouds are built, and the lite
  stills painted, in a Web Worker; WebGL moves the points on the GPU with one draw call a frame, and nothing is
  drawn while the page is still. Without a GPU the points still fly as you scroll: the worker paints each frame
  of the morph into a canvas it owns (OffscreenCanvas), and at rest the page shows the still image with no canvas
  on view. `?story=2d` shows the stills. Without JavaScript the chapters read as text. Each
  chapter shows what you ask (or set) and what you get as label and value rows (`.story__io`), not code: the
  code is in the hero.
- `assets/media/`, `assets/media.js`: the animated figures (template entry, intent to template; deployment modes is built but hidden: `SHOW_DEPLOY` in `tools/build_pages.py`) as
  MP4 per theme, with a WebP poster of the last frame. The player plays a figure once when it is in view, only on the
  `full` motion tier, without reduced motion and on screens 720 px or wider; otherwise the Play button plays it (full
  screen on a phone).
- `assets/icons/*.svg`: real tool marks (Go, Rust, gRPC, protobuf, C, OpenSSL), with `icons-credits.json`.
- `assets/img/paper-intent-api-p1.webp`: the first page of arXiv:2606.13445, 1224 x 1584 (2x). It is a picture of
  `paper-intent-api-p1.svg` (PyMuPDF, text as paths), which is kept as the source: as an `<img>` the SVG took the
  main thread about half a second to parse, and a WebP decodes off it.
- `tools/`: the generators.

## Regenerating

The four sub-pages are generated from `tools/build_pages.py`; edit it and run `python3 tools/build_pages.py .`.
The landing page (`index.html`) is written by hand. The beta date is in `BETA` in `tools/build_pages.py` and, by
hand, in the hero and the footer of `index.html`.

The animated figures come from the slide animation scenes (`slides/animations` in the Citius workspace), drawn in the
site's palettes (`tools/media-palettes.json`):

```sh
python3 tools/build_media.py ../slides/animations    # about 6 minutes; needs pycairo, PyGObject, Pillow, ffmpeg
```

The paper picture, after a change to the SVG (Chrome and Pillow):

```sh
google-chrome --headless=new --hide-scrollbars --force-device-scale-factor=2 --window-size=612,792 \
  --screenshot=/tmp/paper.png "file://$PWD/assets/img/paper-intent-api-p1.svg"
python3 -c "from PIL import Image; Image.open('/tmp/paper.png').convert('RGB').save('assets/img/paper-intent-api-p1.webp', 'WEBP', quality=78, method=6)"
```

## Performance

Keep the page cheap on machines without a GPU, where the browser draws everything on the CPU:

- Nothing redraws per frame while the page is still. Movement is a compositor animation (the hero) or a canvas
  redrawn only while something moves (the statement front, the WebGL story).
- On the lite tier there is no canvas on the page: without hardware graphics the browser re-sends every canvas to
  the compositor on each change anywhere on the page, while an image is drawn once.
- Heavy work runs in the worker or at idle: the story and the components diagram load after the page has loaded.
- Kit loops play a set number of cycles and then rest (`data-ui-cycles`).

## Preview

```sh
python3 tools/serve.py . 8000    # then open http://localhost:8000/
```

`tools/serve.py` is `python3 -m http.server` that sends `Cache-Control: no-cache`, so the browser never shows an
old copy of a page or script you have just changed. With the plain server, reload with Ctrl+Shift+R after a change.

## Publishing and rolling back

GitHub Pages serves `main`: a push to `main` publishes the site in about a minute.

The site as published before the redesign is kept as the tag `site-before-redesign` (73cf0a1). To go back to it
without rewriting history, revert the redesign's commits and push:

```bash
git checkout main && git pull
git revert --no-edit site-before-redesign..main   # one revert commit per redesign commit
git diff site-before-redesign HEAD                 # empty: the files are exactly the old site
git push origin main
```

The redesign stays on the branch `redesign/scroll-story`, so it can be published again later.
