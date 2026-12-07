#!/usr/bin/env python3
"""Resize cleared council portraits for the web. Never alters faces: square crop (biased to the upper
part of the frame so heads stay in) and resize only. Review each output by eye before publishing.
usage: optimize-sando-portraits.py <photos-dir containing photo-manifest.json and originals/> <out-dir>"""
import json, sys, pathlib
from PIL import Image, ImageOps
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
for m in json.load(open(src / 'photo-manifest.json'))['members']:
    if not m.get('clearedForPublication'): continue
    p = src / 'originals' / m['file']
    if not p.exists(): print('MISSING', m['file']); continue
    im = ImageOps.exif_transpose(Image.open(p)).convert('RGB'); w, h = im.size; s = min(w, h)
    left = (w - s) // 2; top = int((h - s) * 0.15)
    if m.get('crop'): left, top, s = m['crop']  # optional manual crop [left, top, size] for loosely framed originals
    im = im.crop((left, top, left + s, top + s))
    for px in (240, 480):
        if px > max(240, s): continue  # never upscale far beyond the source
        im.resize((px, px), Image.LANCZOS).save(out / f"{m['slug']}-{px}.webp", 'WEBP', quality=82, method=6)
    print('OK', m['slug'], f'{w}x{h}')
