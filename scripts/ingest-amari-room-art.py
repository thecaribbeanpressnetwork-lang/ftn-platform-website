#!/usr/bin/env python3
"""Turn approved room masters into the canonical, content-hashed website derivatives and register them.

Masters (never deployed; GOVERNANCE/ is excluded from the Pages artifact):
    GOVERNANCE/amari-room-masters/<room-id>.png   (or .webp/.jpg), landscape, >= 1400 px wide (ChatGPT's 1536x1024 is accepted; larger is better), aspect >= 1.4
Outputs (deployed, immutable-cache safe because the hash is in the name), in assets/amari-inniss/studio-rooms/:
    <room-id>-<hash8>-desktop.webp   1920 x  900   hero (wide)
    <room-id>-<hash8>-mobile.webp     900 x 1200   hero (portrait crop, focal point aware)
    <room-id>-<hash8>-thumb.webp     1120 x  630   My Worlds / homepage tiles / related worlds
    <room-id>-<hash8>-og.jpg         1200 x  630   social sharing
and updates studioRoom.art for that room in assets/amari-inniss/catalogue.json.
Usage: python3 scripts/ingest-amari-room-art.py soca-carnival [--focus-x 0.5] [--alt "..."]
Then: node scripts/build-amari-universe.mjs && node scripts/build-amari-i18n.mjs --strict
"""
import argparse, glob, hashlib, json, os, sys
from PIL import Image, ImageOps
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ap = argparse.ArgumentParser(); ap.add_argument('room'); ap.add_argument('--focus-x', type=float, default=0.5)
ap.add_argument('--focus-y', type=float, default=0.45); ap.add_argument('--alt', default='')
a = ap.parse_args()
cands = glob.glob(os.path.join(root, 'GOVERNANCE/amari-room-masters', a.room + '.*'))
if not cands: sys.exit(f'No master for {a.room} in GOVERNANCE/amari-room-masters/')
src = cands[0]; im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
W, H = im.size
if W < 1400 or W / H < 1.4: sys.exit(f'Master {W}x{H} is too small or not wide enough (need >=1400 px wide, aspect >=1.4)')
if W < 1920: print(f'note: master is {W}px wide; the 1920px desktop hero is a modest upscale. Use the largest master available.')
def crop(w, h):
    r = w / h; cw, ch = (W, round(W / r)) if W / H > r else (round(H * r), H)
    x = min(max(round(a.focus_x * W - cw / 2), 0), W - cw); y = min(max(round(a.focus_y * H - ch / 2), 0), H - ch)
    return im.crop((x, y, x + cw, y + ch)).resize((w, h), Image.LANCZOS)
h8 = hashlib.sha256(open(src, 'rb').read()).hexdigest()[:8]
out = os.path.join(root, 'assets/amari-inniss/studio-rooms'); os.makedirs(out, exist_ok=True)
for old in glob.glob(os.path.join(out, f'{a.room}-*')): os.remove(old)  # replaced derivatives of this room only
specs = {'desktop': (1920, 900, 'webp', 82), 'mobile': (900, 1200, 'webp', 82), 'thumb': (1120, 630, 'webp', 80), 'og': (1200, 630, 'jpg', 85)}
art = {}
for k, (w, h, ext, q) in specs.items():
    name = f'{a.room}-{h8}-{k}.{ext}'; img = crop(w, h)
    img.save(os.path.join(out, name), 'WEBP' if ext == 'webp' else 'JPEG', quality=q, method=6) if ext == 'webp' else img.save(os.path.join(out, name), 'JPEG', quality=q, optimize=True)
    art[k] = {'src': f'/assets/amari-inniss/studio-rooms/{name}', 'w': w, 'h': h}
art['alt'] = a.alt; art['masterSha256'] = hashlib.sha256(open(src, 'rb').read()).hexdigest(); art['master'] = f'GOVERNANCE/amari-room-masters/{os.path.basename(src)}'
cp = os.path.join(root, 'assets/amari-inniss/catalogue.json'); c = json.load(open(cp))
r = next(x for x in c['realms'] if x['id'] == a.room); r['studioRoom']['art'] = art
json.dump(c, open(cp, 'w'), ensure_ascii=False, indent=2); open(cp, 'a').write('\n')
print(json.dumps(art, indent=1))
