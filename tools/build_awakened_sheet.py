#!/usr/bin/env python3
"""
Crisp 24-Frame Articulated Sprite Sheet Builder for Awakened Gundam (Astray Red Frame Custom).
Decomposes assets/gundam_awakened.webp into cleanly non-overlapping articulated parts
with a rigid, unified Tactical Arms backpack (minimal recoil tilt, NO wing flapping),
clean dual-katana arm pivots, smooth leg stride, and zero edge ghosting.
"""
import math
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
SHEETS = ASSETS / 'sheets'
SHEETS.mkdir(parents=True, exist_ok=True)

TARGET_H = 184
CELL_W = 256
CELL_H = 256


def run_magick(args):
    subprocess.run(['convert', *map(str, args)], check=True)


def get_size(path: Path):
    out = subprocess.check_output(['convert', str(path), '-format', '%w %h', 'info:'], text=True).strip()
    w, h = map(int, out.split())
    return w, h


def build_part_with_poly(scaled_png: Path, W: int, H: int, norm_poly, norm_piv, out_dir: Path, name: str):
    pts = ' '.join(f'{px * W:.1f},{py * H:.1f}' for px, py in norm_poly)
    mask_png = out_dir / f'{name}_mask.png'
    part_png = out_dir / f'{name}.png'

    run_magick([
        '-size', f'{W}x{H}', 'xc:black',
        '-fill', 'white',
        '-draw', f'polygon {pts}',
        '-blur', '0x1.0',
        str(mask_png),
    ])

    run_magick([
        str(scaled_png),
        '(', str(mask_png), '-alpha', 'Copy', ')',
        '-compose', 'DstIn',
        '-composite',
        'PNG32:' + str(part_png),
    ])

    piv_x = norm_piv[0] * W
    piv_y = norm_piv[1] * H
    base_piv_x = piv_x - W * 0.5
    base_piv_y = piv_y - H
    return {
        'name': name,
        'path': part_png,
        'W': W,
        'H': H,
        'piv': (piv_x, piv_y),
        'base_piv': (base_piv_x, base_piv_y),
    }


def render_pose_frame(part_objs, pose: dict, out_png: Path, extra_draw_cmds=None):
    ax = CELL_W * 0.5 + pose.get('_gx', 0.0)
    ay = CELL_H - 22 + pose.get('_gy', 0.0)
    t_dx = pose.get('torso', {}).get('dx', 0.0)
    t_dy = pose.get('torso', {}).get('dy', 0.0)

    cmd = ['-size', f'{CELL_W}x{CELL_H}', 'xc:none']

    for part in part_objs:
        name = part['name']
        p_pose = pose.get(name, {})
        dx = p_pose.get('dx', 0.0)
        dy = p_pose.get('dy', 0.0)
        if name in ('head', 'front_arm', 'back_arm', 'backpack') and 'abs_off' not in p_pose:
            dx += t_dx * 0.85
            dy += t_dy * 0.85
        rot = p_pose.get('rot', 0.0)
        sx = p_pose.get('sx', 1.0)
        sy = p_pose.get('sy', 1.0)

        px, py = part['piv']
        bx, by = part['base_piv']
        dst_x = ax + bx + dx
        dst_y = ay + by + dy

        cmd.append('(')
        cmd.append(str(part['path']))
        cmd.extend([
            '-virtual-pixel', 'transparent',
            '-filter', 'Lanczos',
            '-define', f'distort:viewport={CELL_W}x{CELL_H}+0+0',
        ])
        if abs(sx - sy) < 1e-4:
            cmd.extend(['-distort', 'SRT', f'{px:.2f},{py:.2f} {sx:.3f} {rot:.2f} {dst_x:.2f},{dst_y:.2f}'])
        else:
            w_s = max(1, int(round(part['W'] * sx)))
            h_s = max(1, int(round(part['H'] * sy)))
            cmd.extend(['-resize', f'{w_s}x{h_s}!'])
            cmd.extend(['-distort', 'SRT', f'{px * sx:.2f},{py * sy:.2f} 1 {rot:.2f} {dst_x:.2f},{dst_y:.2f}'])
        cmd.append(')')
        cmd.extend(['-compose', 'Over', '-composite'])

    if extra_draw_cmds:
        for draw_ops in extra_draw_cmds(ax, ay):
            cmd.extend(draw_ops)

    cmd.append('PNG32:' + str(out_png))
    run_magick(cmd)


def vfx_thruster(x, y, ang_deg, length, width, col='rgba(255,75,92,0.9)'):
    rad = math.radians(ang_deg)
    ca, sa = math.cos(rad), math.sin(rad)
    px, py = -sa, ca
    p0 = f'{x + px * width * 0.5:.1f},{y + py * width * 0.5:.1f}'
    p1 = f'{x + ca * length:.1f},{y + sa * length:.1f}'
    p2 = f'{x - px * width * 0.5:.1f},{y - py * width * 0.5:.1f}'
    q0 = f'{x + px * width * 0.24:.1f},{y + py * width * 0.24:.1f}'
    q1 = f'{x + ca * length * 0.65:.1f},{y + sa * length * 0.65:.1f}'
    q2 = f'{x - px * width * 0.24:.1f},{y - py * width * 0.24:.1f}'
    return [
        ['-fill', col, '-draw', f'polygon {p0} {p1} {p2}'],
        ['-fill', 'rgba(255,248,215,0.95)', '-draw', f'polygon {q0} {q1} {q2}'],
    ]


def vfx_eye_glint(x, y, col='rgba(16,245,168,0.92)'):
    return [
        ['-fill', col, '-draw', f'polygon {x-12:.1f},{y:.1f} {x:.1f},{y-2.5:.1f} {x+12:.1f},{y:.1f} {x:.1f},{y+2.5:.1f}'],
        ['-fill', 'rgba(255,255,255,0.96)', '-draw', f'polygon {x:.1f},{y-9:.1f} {x+2.5:.1f},{y:.1f} {x:.1f},{y+9:.1f} {x-2.5:.1f},{y:.1f}'],
    ]


def vfx_muzzle(x, y, r, col='rgba(255,80,108,0.92)'):
    return [
        ['-fill', col, '-draw', f'circle {x:.1f},{y:.1f} {x+r:.1f},{y:.1f}'],
        ['-fill', 'rgba(255,255,255,0.95)', '-draw', f'circle {x:.1f},{y:.1f} {x+r*0.5:.1f},{y:.1f}'],
        ['-fill', 'rgba(255,248,210,0.95)', '-draw', f'polygon {x-r*1.5:.1f},{y:.1f} {x:.1f},{y-r*0.28:.1f} {x+r*1.5:.1f},{y:.1f} {x:.1f},{y+r*0.28:.1f}'],
        ['-fill', 'rgba(255,248,210,0.95)', '-draw', f'polygon {x:.1f},{y-r*1.5:.1f} {x+r*0.28:.1f},{y:.1f} {x:.1f},{y+r*1.5:.1f} {x-r*0.28:.1f},{y:.1f}'],
    ]


def main():
    src_webp = ASSETS / 'gundam_awakened.webp'
    w0, h0 = get_size(src_webp)
    W = int(round(w0 * (TARGET_H / h0)))
    H = TARGET_H

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        scaled_png = tmp_dir / 'scaled.png'
        run_magick([str(src_webp), '-resize', f'{W}x{H}!', 'PNG32:' + str(scaled_png)])

        # Unified rigid Tactical Arms backpack (stays cohesive, subtle body lean only!) + clean limbs
        part_specs = [
            ('backpack',
             [(0.04, 0.00), (1.00, 0.00), (1.00, 0.57), (0.72, 0.56), (0.64, 0.38), (0.31, 0.38), (0.24, 0.44), (0.14, 0.44), (0.04, 0.14)],
             (0.49, 0.44)),
            ('back_arm',
             [(0.55, 0.36), (0.94, 0.36), (0.94, 0.90), (0.44, 0.92), (0.44, 0.56)],
             (0.67, 0.45)),
            ('back_leg',
             [(0.47, 0.65), (0.86, 0.65), (0.86, 1.00), (0.45, 1.00)],
             (0.57, 0.70)),
            ('torso',
             [(0.31, 0.43), (0.65, 0.43), (0.65, 0.79), (0.31, 0.79)],
             (0.47, 0.58)),
            ('front_leg',
             [(0.20, 0.64), (0.49, 0.64), (0.48, 1.00), (0.20, 1.00)],
             (0.38, 0.70)),
            ('head',
             [(0.23, 0.01), (0.35, 0.01), (0.45, 0.11), (0.65, 0.01), (0.71, 0.15), (0.66, 0.48), (0.32, 0.49), (0.27, 0.34)],
             (0.47, 0.45)),
            ('front_arm',
             [(0.00, 0.41), (0.36, 0.41), (0.36, 0.68), (0.18, 0.90), (0.00, 0.90)],
             (0.32, 0.48)),
        ]

        parts = [build_part_with_poly(scaled_png, W, H, poly, piv, tmp_dir, name) for name, poly, piv in part_specs]

        poses = []

        # 0..3: Idle (4 frames — crisp stance breath, rigid backpack with almost zero wiggle)
        for i in range(4):
            ph = (i / 4.0) * math.pi * 2
            breath = math.sin(ph)
            poses.append((
                {
                    'torso': {'dy': -1.8 * breath},
                    'head': {'dy': -1.6 * breath},
                    'backpack': {'dy': -1.5 * breath, 'rot': -0.8 * breath},
                    'front_arm': {'rot': 2.0 * breath, 'dy': -1.0 * breath},
                    'back_arm': {'rot': -2.0 * breath, 'dy': -1.0 * breath},
                },
                (lambda ax, ay: vfx_eye_glint(ax - 13, ay - 122)) if i == 2 else None
            ))

        # 4..11: High-Speed Hover-Jet Glide (8 frames — pure silhouette; 60fps dynamic boot/backpack jet plumes drawn live!)
        for i in range(8):
            ph = (i / 8.0) * math.pi * 2
            glide_bob = math.sin(ph) * 2.5 - 8.0
            poses.append((
                {
                    '_gy': glide_bob,
                    'front_leg': {'rot': -10, 'dx': 4, 'dy': -2},
                    'back_leg': {'rot': -16, 'dx': 6, 'dy': -2},
                    'torso': {'rot': -13, 'dy': glide_bob * 0.25},
                    'head': {'rot': -6, 'dy': glide_bob * 0.2},
                    'front_arm': {'rot': 10 + 2.5 * math.sin(ph), 'dx': -2},
                    'back_arm': {'rot': -14 - 2.5 * math.sin(ph), 'dx': 2},
                    'backpack': {'rot': -5, 'dy': glide_bob * 0.2},
                },
                None
            ))

        # 12..14: Jump / Hover / Fall (3 frames — pure silhouette; live boot/backpack jets align cleanly to soles!)
        poses.extend([
            ({'_gy': -6, 'torso': {'rot': -6, 'dy': -4}, 'head': {'rot': -3},
              'front_leg': {'rot': 22, 'dy': -7}, 'back_leg': {'rot': -12, 'dy': -4},
              'front_arm': {'rot': -12}, 'back_arm': {'rot': 12},
              'backpack': {'rot': -3, 'dy': -3}}, None),
            ({'_gy': -8, 'torso': {'rot': -1, 'dy': -5}, 'head': {'rot': -1},
              'front_leg': {'rot': 14, 'dy': -8}, 'back_leg': {'rot': 8, 'dy': -6},
              'front_arm': {'rot': 10}, 'back_arm': {'rot': -14},
              'backpack': {'rot': 0, 'dy': -4}}, None),
            ({'_gy': -4, 'torso': {'rot': 6, 'dy': -2},
              'front_leg': {'rot': -10}, 'back_leg': {'rot': 8},
              'front_arm': {'rot': -16}, 'back_arm': {'rot': 16},
              'backpack': {'rot': 4, 'dy': -2}}, None),
        ])

        # 15..16: Slide / Dash (2 frames — pure silhouette; live boot/backpack thrusters render aligned at runtime)
        poses.extend([
            ({'_gy': 22, 'torso': {'rot': -22, 'dy': 6}, 'head': {'rot': -13, 'dy': 4},
              'front_leg': {'rot': 60, 'dx': -10, 'dy': -4}, 'back_leg': {'rot': -32, 'dx': 10, 'dy': -6},
              'front_arm': {'rot': 34, 'dx': -6}, 'back_arm': {'rot': -24, 'dx': 4},
              'backpack': {'rot': -12, 'dy': 3}}, None),
            ({'_gy': 20, 'torso': {'rot': -20, 'dy': 4}, 'head': {'rot': -11, 'dy': 3},
              'front_leg': {'rot': 62, 'dx': -12, 'dy': -4}, 'back_leg': {'rot': -34, 'dx': 12, 'dy': -6},
              'front_arm': {'rot': 36, 'dx': -6}, 'back_arm': {'rot': -26, 'dx': 4},
              'backpack': {'rot': -10, 'dy': 2}}, None),
        ])

        # 17..18: Wave / Buster Launch Pose (2 frames)
        poses.extend([
            ({'torso': {'dx': 4, 'rot': 4}, 'head': {'dx': 3, 'rot': 2},
              'front_arm': {'rot': 50, 'dx': -10, 'dy': -6}, 'back_arm': {'rot': 26, 'dx': -10, 'dy': -4},
              'backpack': {'rot': 3}},
             lambda ax, ay: vfx_muzzle(ax - 88, ay - 96, 18)),
            ({'torso': {'dx': 1, 'rot': 2},
              'front_arm': {'rot': 32, 'dx': -5, 'dy': -3}, 'back_arm': {'rot': 14, 'dx': -4},
              'backpack': {'rot': 1}},
             lambda ax, ay: vfx_muzzle(ax - 78, ay - 90, 11)),
        ])

        # 19..22: Dual Katana Cross-Slash (4 frames — crisp windup & cleave, steady backpack!)
        poses.extend([
            ({'torso': {'rot': 10, 'dx': 4}, 'head': {'rot': 5},
              'front_arm': {'rot': 108, 'dx': -4, 'dy': -14}, 'back_arm': {'rot': -40, 'dx': 4, 'dy': -10},
              'front_leg': {'rot': 14}, 'backpack': {'rot': 5}}, None),
            ({'torso': {'rot': -18, 'dx': -8, 'dy': 4}, 'head': {'rot': -9},
              'front_arm': {'rot': -22, 'dx': -16, 'dy': -4}, 'back_arm': {'rot': 84, 'dx': -18, 'dy': -6},
              'front_leg': {'rot': 26, 'dx': -6}, 'back_leg': {'rot': -20},
              'backpack': {'rot': -8}}, None),
            ({'torso': {'rot': -14, 'dx': -5}, 'head': {'rot': -7},
              'front_arm': {'rot': -34, 'dx': -14, 'dy': 2}, 'back_arm': {'rot': 96, 'dx': -16, 'dy': -4},
              'front_leg': {'rot': 22, 'dx': -4}, 'back_leg': {'rot': -16},
              'backpack': {'rot': -6}}, None),
            ({'torso': {'rot': -4},
              'front_arm': {'rot': -10, 'dx': -4}, 'back_arm': {'rot': 38, 'dx': -6},
              'backpack': {'rot': -2}}, None),
        ])

        frame_paths = []
        for idx, (pose, vfx) in enumerate(poses):
            fp = tmp_dir / f'f_{idx:02d}.png'
            render_pose_frame(parts, pose, fp, vfx)
            frame_paths.append(fp)

        out_webp = SHEETS / 'hero_awakened_sheet.webp'
        run_magick([
            *map(str, frame_paths),
            '+append',
            '-define', 'webp:lossless=true',
            str(out_webp),
        ])
        sw, sh = get_size(out_webp)
        print(f'Saved {out_webp}: {sw}x{sh} ({len(poses)} frames)')

        if '--check' in sys.argv:
            chk = ROOT / 'tools' / '_awakened_check.png'
            subprocess.run([
                'montage', *map(str, frame_paths),
                '-tile', '6x4',
                '-geometry', '128x128+2+2',
                '-background', '#132238',
                str(chk),
            ], check=True)
            print(f'Wrote {chk}')


if __name__ == '__main__':
    main()
