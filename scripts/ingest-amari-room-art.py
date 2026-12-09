#!/usr/bin/env python3
"""Turn approved room masters into the canonical, content-hashed website derivatives and register them.

Masters (never deployed; GOVERNANCE/ is excluded from the Pages artifact and blocked by the middleware):
    GOVERNANCE/amari-room-masters/primary/<room-id>.png     cinematic room introduction (16:9)
    GOVERNANCE/amari-room-masters/secondary/<room-id>.png   second moment in the same room (16:9)
Outputs go to assets/amari-inniss/studio-rooms/ (immutable-cache safe: the hash is in the file name):
    primary:   <room>-<hash8>-desktop.webp  full frame, native size (no crop, no upscale)
               <room>-<hash8>-mobile.webp   3:4 portrait crop centred on Amari's face
               <room>-<hash8>-thumb.webp    1120 x 630 tiles (My Worlds, homepage, related worlds)
               <room>-<hash8>-og.jpg        1200 x 630 social sharing
    secondary: <room>-<hash8>-sec.webp (full frame, native) and <room>-<hash8>-sec-sm.webp (640 wide)
and writes the result into studioRoom.art of assets/amari-inniss/catalogue.json (the single artwork registry).

Usage:
  python3 scripts/ingest-amari-room-art.py <room-id> --kind primary   --face 0.45,0.22 --alt "..." [--original-name file.png]
  python3 scripts/ingest-amari-room-art.py <room-id> --kind secondary --alt "..." [--original-name file.png]
Then: node scripts/build-amari-universe.mjs && node scripts/build-amari-i18n.mjs --strict
"""
import argparse, glob, hashlib, json, os, sys
from PIL import Image, ImageOps
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ap = argparse.ArgumentParser(); ap.add_argument('room'); ap.add_argument('--kind', choices=['primary', 'secondary'], default='primary')
ap.add_argument('--face', default='0.5,0.3', help='face centre as x,y fractions of the master')
ap.add_argument('--alt', default=''); ap.add_argument('--original-name', default=''); ap.add_argument('--approved', default='founder-approved 2026-12-09')
a = ap.parse_args()
cands = glob.glob(os.path.join(root, 'GOVERNANCE/amari-room-masters', a.kind, a.room + '.*'))
if not cands: sys.exit(f'No {a.kind} master for {a.room}')
src = cands[0]; raw = open(src, 'rb').read(); sha = hashlib.sha256(raw).hexdigest(); h8 = sha[:8]
im = ImageOps.exif_transpose(Image.open(src)).convert('RGB'); W, H = im.size
if W < 1400 or W / H < 1.5: sys.exit(f'Master {W}x{H} too small / not wide enough')
fx, fy = [float(v) for v in a.face.split(',')]
out = os.path.join(root, 'assets/amari-inniss/studio-rooms'); os.makedirs(out, exist_ok=True)
slots = ('desktop', 'mobile', 'thumb', 'og') if a.kind == 'primary' else ('sec', 'sec-sm')
for old in glob.glob(os.path.join(out, f'{a.room}-*')):
    if any(old.endswith(f'-{s}.webp') or old.endswith(f'-{s}.jpg') for s in slots): os.remove(old)
def crop(ratio):
    cw, ch = (round(H * ratio), H) if W / H > ratio else (W, round(W / ratio))
    x = min(max(round(fx * W - cw / 2), 0), W - cw); y = min(max(round(fy * H - ch * 0.35), 0), H - ch)
    return im.crop((x, y, x + cw, y + ch))
def save(img, name, q=84):
    p = os.path.join(out, name); img.save(p, 'JPEG', quality=q, optimize=True) if name.endswith('.jpg') else img.save(p, 'WEBP', quality=q, method=6)
    return {'src': f'/assets/amari-inniss/studio-rooms/{name}', 'w': img.size[0], 'h': img.size[1]}
cp = os.path.join(root, 'assets/amari-inniss/catalogue.json'); c = json.load(open(cp))
r = next(x for x in c['realms'] if x['id'] == a.room); art = r['studioRoom'].setdefault('art', {})
prov = {'master': f'GOVERNANCE/amari-room-masters/{a.kind}/{os.path.basename(src)}', 'masterSha256': sha, 'masterSize': [W, H], 'originalName': a.original_name, 'approval': a.approved,
        'source': 'ChatGPT image generation (founder subscription, US$0), approved by the founder; Amari canonical identity preserved'}
if a.kind == 'primary':
    art.update({'desktop': save(im, f'{a.room}-{h8}-desktop.webp', 86), 'mobile': save(crop(3 / 4), f'{a.room}-{h8}-mobile.webp', 86),
                'thumb': save(im.resize((1120, 630), Image.LANCZOS), f'{a.room}-{h8}-thumb.webp', 82),
                'og': save(crop(1200 / 630).resize((1200, 630), Image.LANCZOS), f'{a.room}-{h8}-og.jpg', 86),
                'alt': a.alt, 'focus': [fx, fy], 'primary': prov})
else:
    art['secondary'] = {**save(im, f'{a.room}-{h8}-sec.webp', 84), 'sm': save(im.resize((640, round(640 * H / W)), Image.LANCZOS), f'{a.room}-{h8}-sec-sm.webp', 80), 'alt': a.alt, **prov}
json.dump(c, open(cp, 'w'), ensure_ascii=False, indent=2); open(cp, 'a').write('\n')
print(a.room, a.kind, h8, {k: v['src'].split('/')[-1] for k, v in art.items() if isinstance(v, dict) and 'src' in v})
