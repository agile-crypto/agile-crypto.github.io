#!/usr/bin/env python3
"""Renders the site's animated figures from the slide animation scenes, in the site's own colours.

The scenes are the ones in slides/animations (pycairo + Pango, one Python module each). They are drawn
here with the light and the dark palette of the site (tools/media-palettes.json: every deck colour mapped
to a Carbon token) and near-square corners, then encoded as H.264 MP4, which every browser decodes in
hardware where it can. Each figure plays once; its last frame is also written as a WebP poster, which is
what the page shows without hardware graphics, under reduced motion and before the video has loaded.

Usage (from the site root):
    python3 tools/build_media.py ../slides/animations              # every figure, both themes
    python3 tools/build_media.py ../slides/animations deployment   # figures whose name starts with that

Needs the slide generator's own dependencies (pycairo, PyGObject with Pango, Pillow, IBM Plex fonts)
and ffmpeg with libx264. Writes assets/media/<figure>-<light|dark>.mp4 and .webp.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import time

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(SITE, 'assets', 'media')
PALETTES = os.path.join(SITE, 'tools', 'media-palettes.json')
RADIUS = '0.25'      # the deck's 16 px cards get 4 px corners, close to the site's square ones
CRF = '27'           # H.264 quality: flat colour and text compress well, so this stays sharp

# figure name, scene set (relative to slides/animations), scene module, intent-set variant (A = with code hints)
FIGURES = [
    ('intent-to-template', 'intent-api/src', 'v04_intent_flow', 'A'),
    ('template-entry', 'intent-api/src', 'v12_template', 'A'),
    ('deployment-modes', 'src', 's15_deployment_framework', None),
]


def job(anim_root, figure, scene_dir, module, variant, theme):
    """Runs in its own process: the palette is read when the scene's modules are imported."""
    palette = json.load(open(PALETTES))[theme]
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
        json.dump(palette, f)
    os.environ['ANIM_PALETTE'] = f.name
    os.environ['ANIM_RADIUS'] = RADIUS
    if variant:
        os.environ['INTENT_VARIANT'] = variant
    sys.path.insert(0, os.path.join(anim_root, scene_dir))   # this set's scenes and timing first
    sys.path.insert(1, os.path.join(anim_root, 'src'))       # the shared anim package
    import importlib
    from anim import render
    import timing
    scene = importlib.import_module(f'scenes.{module}')
    meta = scene.META
    speed = timing.speed_for(meta['name']) if hasattr(timing, 'speed_for') else 1.0
    specs, _ = render._timeline(meta, render.FPS, speed)
    w, h = meta['W'], meta['H']
    os.makedirs(OUT, exist_ok=True)
    base = os.path.join(OUT, f'{figure}-{theme}')
    enc = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                            '-s', f'{w}x{h}', '-r', str(render.FPS), '-i', '-', '-an',
                            '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF, '-tune', 'animation',
                            '-pix_fmt', 'yuv420p', '-movflags', '+faststart', base + '.mp4'],
                           stdin=subprocess.PIPE)
    last = None
    for kind, t in specs:
        last = render.render_rgb(scene, t)
        enc.stdin.write(last.tobytes())
    enc.stdin.close()
    if enc.wait() != 0:
        raise SystemExit(f'ffmpeg failed for {base}.mp4')
    last.save(base + '.webp', 'WEBP', quality=82, method=6)
    os.unlink(f.name)
    return len(specs), len(specs) / render.FPS


def main(argv):
    if argv and argv[0] == '--job':   # --job anim_root figure scene_dir module variant theme
        n, secs = job(*argv[1:5], argv[5] or None, argv[6])
        print(f'{argv[2]}-{argv[6]}: {n} frames, {secs:.1f} s', flush=True)
        return
    if not argv:
        raise SystemExit(__doc__)
    anim_root, wanted = os.path.abspath(argv[0]), argv[1:]
    todo = [f for f in FIGURES if not wanted or any(f[0].startswith(w) for w in wanted)]
    procs, t0 = [], time.time()
    for figure, scene_dir, module, variant in todo:
        for theme in ('light', 'dark'):
            procs.append(subprocess.Popen([sys.executable, __file__, '--job', anim_root, figure, scene_dir,
                                           module, variant or '', theme]))
            if len(procs) >= 3:
                if procs.pop(0).wait() != 0:
                    raise SystemExit('a figure failed')
    if any(p.wait() != 0 for p in procs):
        raise SystemExit('a figure failed')
    for figure, *_ in todo:
        for theme in ('light', 'dark'):
            b = os.path.join(OUT, f'{figure}-{theme}')
            print(f'{figure}-{theme}: mp4 {os.path.getsize(b + ".mp4") / 1e3:.0f} KB, '
                  f'poster {os.path.getsize(b + ".webp") / 1e3:.0f} KB')
    print(f'done in {time.time() - t0:.0f} s')


if __name__ == '__main__':
    main(sys.argv[1:])
