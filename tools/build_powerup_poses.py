#!/usr/bin/env python3
"""
Generate crisp front-facing / raised-fists Burning Gundam Power-Up Stance sprites
for both Base Gundam (assets/sheets/hero_powerup.webp) and
Awakened Gundam (assets/sheets/hero_awakened_powerup.webp) using ImageMagick.
"""
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
SHEETS = ASSETS / 'sheets'
SHEETS.mkdir(parents=True, exist_ok=True)

CELL = 256


def run_magick(args):
    subprocess.run(['convert', *map(str, args)], check=True)


def get_size(path: Path):
    out = subprocess.check_output(['convert', str(path), '-format', '%w %h', 'info:'], text=True).strip()
    w, h = map(int, out.split())
    return w, h


def extract_poly(scaled_png: Path, W: int, H: int, norm_poly, norm_piv, out_dir: Path, name: str):
    pts = ' '.join(f'{px * W:.1f},{py * H:.1f}' for px, py in norm_poly)
    mask = out_dir / f'{name}_m.png'
    part = out_dir / f'{name}.png'
    run_magick([
        '-size', f'{W}x{H}', 'xc:black',
        '-fill', 'white',
        '-draw', f'polygon {pts}',
        '-blur', '0x1.0',
        str(mask),
    ])
    run_magick([
        str(scaled_png),
        '(', str(mask), '-alpha', 'Copy', ')',
        '-compose', 'DstIn', '-composite',
        'PNG32:' + str(part),
    ])
    return {
        'path': part,
        'W': W,
        'H': H,
        'piv': (norm_piv[0] * W, norm_piv[1] * H),
        'base_piv': (norm_piv[0] * W - W * 0.5, norm_piv[1] * H - H),
    }


def compose_parts(layers, out_webp: Path, ax=128.0, ay=238.0):
    cmd = ['-size', f'{CELL}x{CELL}', 'xc:none']
    for item in layers:
        part, dx, dy, rot, sx, sy, flop = item
        px, py = part['piv']
        bx, by = part['base_piv']
        dst_x = ax + bx + dx
        dst_y = ay + by + dy
        cmd.append('(')
        cmd.append(str(part['path']))
        if flop:
            cmd.append('-flop')
            px = part['W'] - px
        cmd.extend([
            '-virtual-pixel', 'transparent',
            '-filter', 'Lanczos',
            '-define', f'distort:viewport={CELL}x{CELL}+0+0',
        ])
        if abs(sx - 1.0) > 1e-3 or abs(sy - 1.0) > 1e-3:
            nw = max(1, int(round(part['W'] * sx)))
            nh = max(1, int(round(part['H'] * sy)))
            cmd.extend(['-resize', f'{nw}x{nh}!'])
            px *= sx
            py *= sy
        cmd.extend(['-distort', 'SRT', f'{px:.2f},{py:.2f} 1 {rot:.2f} {dst_x:.2f},{dst_y:.2f}'])
        cmd.append(')')
        cmd.extend(['-compose', 'Over', '-composite'])
    cmd.extend(['-define', 'webp:lossless=true', str(out_webp)])
    run_magick(cmd)


def build_base_powerup(tmp_dir: Path):
    src = ASSETS / 'gundam_hero.webp'
    w0, h0 = get_size(src)
    H = 186
    W = int(round(w0 * (H / h0)))
    scaled = tmp_dir / 'base_scaled.png'
    run_magick([str(src), '-resize', f'{W}x{H}!', 'PNG32:' + str(scaled)])

    # Exact grid-measured parts from gundam_hero.webp:
    # Red fist + white forearm cuff (no shoulder kanji pad!)
    forearm_fist = extract_poly(scaled, W, H, [(0.66, 0.60), (0.78, 0.60), (0.78, 0.75), (0.65, 0.75)], (0.71, 0.62), tmp_dir, 'b_farm')
    cape = extract_poly(scaled, W, H, [(0.74, 0.53), (1.00, 0.53), (1.00, 0.85), (0.72, 0.85)], (0.76, 0.55), tmp_dir, 'b_cape')
    right_sh = extract_poly(scaled, W, H, [(0.59, 0.39), (0.91, 0.39), (0.91, 0.60), (0.59, 0.60)], (0.64, 0.50), tmp_dir, 'b_rsh')
    # Trim lower-fist polygon out of viewer-right leg so no duplicate lowered knuckle shows
    back_leg = extract_poly(scaled, W, H, [(0.50, 0.76), (0.89, 0.76), (0.89, 1.00), (0.50, 1.00)], (0.61, 0.77), tmp_dir, 'b_bleg')
    front_leg = extract_poly(scaled, W, H, [(0.26, 0.72), (0.56, 0.72), (0.56, 1.00), (0.26, 1.00)], (0.45, 0.75), tmp_dir, 'b_fleg')
    torso = extract_poly(scaled, W, H, [(0.34, 0.48), (0.65, 0.48), (0.65, 0.82), (0.34, 0.82)], (0.50, 0.62), tmp_dir, 'b_torso')
    skirt = extract_poly(scaled, W, H, [(0.34, 0.68), (0.66, 0.68), (0.66, 0.87), (0.34, 0.87)], (0.50, 0.74), tmp_dir, 'b_skirt')
    head = extract_poly(scaled, W, H, [(0.14, 0.00), (0.86, 0.00), (0.86, 0.55), (0.14, 0.55)], (0.50, 0.46), tmp_dir, 'b_head')

    # Wide planted A-stance, proud chest thrust forward, both clenched red fists raised & flexed (\ O /)
    layers = [
        (cape,          4,   0,   6, 1.00, 1.00, False),
        # Symmetrical flared shoulder armor
        (right_sh,    -64,  -6,  14, 0.88, 0.90, True),
        (right_sh,      8,  -6, -14, 0.88, 0.90, False),
        # Wide straddled stance legs
        (back_leg,     14,   4, -14, 1.02, 1.00, False),
        (front_leg,   -14,   2,  14, 1.02, 1.00, False),
        # Torso & front skirt armor
        (torso,         0,  -4,   0, 1.06, 1.04, False),
        (skirt,         0,  -1,   0, 1.04, 1.00, False),
        # Raised clenched red fists flexing outward & upward at chest/shoulder height!
        (forearm_fist,-90, -23, 128, 1.38, 1.38, True),
        (forearm_fist, 17, -23,-128, 1.38, 1.38, False),
        # Determined hero head tilted slightly down
        (head,          0,  -6,   0, 1.00, 1.00, False),
    ]
    out = SHEETS / 'hero_powerup.webp'
    compose_parts(layers, out, ax=128.0, ay=240.0)
    print(f'Saved {out}')


def build_awakened_powerup(tmp_dir: Path):
    src = ASSETS / 'gundam_awakened.webp'
    w0, h0 = get_size(src)
    H = 186
    W = int(round(w0 * (H / h0)))
    scaled = tmp_dir / 'aw_scaled.png'
    run_magick([str(src), '-resize', f'{W}x{H}!', 'PNG32:' + str(scaled)])

    backpack = extract_poly(scaled, W, H, [(0.04, 0.00), (1.00, 0.00), (1.00, 0.57), (0.72, 0.56), (0.64, 0.38), (0.31, 0.38), (0.24, 0.44), (0.14, 0.44), (0.04, 0.14)], (0.49, 0.44), tmp_dir, 'a_bp')
    back_arm = extract_poly(scaled, W, H, [(0.58, 0.37), (0.83, 0.37), (0.83, 0.61), (0.58, 0.61)], (0.66, 0.44), tmp_dir, 'a_barm')
    back_leg = extract_poly(scaled, W, H, [(0.47, 0.65), (0.86, 0.65), (0.86, 1.00), (0.45, 1.00)], (0.57, 0.70), tmp_dir, 'a_bleg')
    torso = extract_poly(scaled, W, H, [(0.31, 0.43), (0.65, 0.43), (0.65, 0.79), (0.31, 0.79)], (0.47, 0.58), tmp_dir, 'a_torso')
    front_leg = extract_poly(scaled, W, H, [(0.20, 0.64), (0.49, 0.64), (0.48, 0.99), (0.20, 0.99)], (0.38, 0.70), tmp_dir, 'a_fleg')
    head = extract_poly(scaled, W, H, [(0.23, 0.01), (0.35, 0.01), (0.45, 0.11), (0.65, 0.01), (0.71, 0.15), (0.66, 0.48), (0.32, 0.49), (0.27, 0.34)], (0.47, 0.45), tmp_dir, 'a_head')
    front_arm = extract_poly(scaled, W, H, [(0.14, 0.40), (0.38, 0.40), (0.36, 0.62), (0.14, 0.62)], (0.32, 0.48), tmp_dir, 'a_farm')

    layers = [
        (backpack,   0,  -4,   0, 1.03, 1.02, False),
        (back_arm,  14, -14, -84, 1.08, 1.08, False),
        (back_leg,  12,   0, -14, 1.00, 1.00, False),
        (front_leg,-10,   0,  14, 1.00, 1.00, False),
        (torso,      0,  -4,   0, 1.04, 1.02, False),
        (head,       0,  -6,   3, 1.00, 1.00, False),
        (front_arm,-14, -14,  82, 1.08, 1.08, False),
    ]
    out = SHEETS / 'hero_awakened_powerup.webp'
    compose_parts(layers, out, ax=128.0, ay=236.0)
    print(f'Saved {out}')


def main():
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        build_base_powerup(tmp_dir)
        build_awakened_powerup(tmp_dir)
        if '--check' in sys.argv:
            chk = ROOT / 'tools' / '_powerup_check.png'
            subprocess.run([
                'montage',
                str(SHEETS / 'hero_powerup.webp'),
                str(SHEETS / 'hero_awakened_powerup.webp'),
                '-tile', '2x1', '-geometry', '256x256+4+4', '-background', '#132238',
                str(chk),
            ], check=True)
            print(f'Wrote {chk}')


if __name__ == '__main__':
    main()
