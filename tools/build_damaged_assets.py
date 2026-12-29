#!/usr/bin/env python3
"""
Cuts out battle-damaged SD Gundam/enemy sprites & textured Zaku Comet Missile,
generates color-matched damaged Zaku Red/White and Form-2 micro-missile variants,
creates damaged HUD portraits, and builds articulated damaged sprite sheets.
"""
import math
import subprocess
import sys
import tempfile
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_IMG = ROOT / 'src' / 'assets' / 'images'
ASSETS = ROOT / 'assets'
SHEETS = ASSETS / 'sheets'
SHEETS.mkdir(parents=True, exist_ok=True)


def run_magick(args):
    subprocess.run(['convert', *map(str, args)], check=True)


def get_size(path: Path):
    out = subprocess.check_output(['convert', str(path), '-format', '%w %h', 'info:'], text=True).strip()
    w, h = map(int, out.split())
    return w, h


def load_rgba(path: Path):
    w, h = get_size(path)
    raw = subprocess.check_output(['convert', str(path), '-depth', '8', 'rgba:-'])
    return w, h, bytearray(raw)


def save_rgba(w: int, h: int, buf: bytearray, out_path: Path, lossless=False, quality=88):
    with tempfile.NamedTemporaryFile(suffix='.rgba', delete=False) as tf:
        tf.write(buf)
        tmp_raw = Path(tf.name)
    try:
        cmd = ['-size', f'{w}x{h}', '-depth', '8', f'rgba:{tmp_raw}']
        if str(out_path).endswith('.webp'):
            if lossless:
                cmd += ['-define', 'webp:lossless=true']
            else:
                cmd += ['-quality', str(quality)]
            cmd += [str(out_path)]
        else:
            cmd += ['PNG32:' + str(out_path)]
        run_magick(cmd)
    finally:
        tmp_raw.unlink(missing_ok=True)


def flood_remove_white(w: int, h: int, buf: bytearray, seeds, threshold=236, max_sat=26, soft_edge=True):
    """
    BFS flood fill from seed coordinates removing near-white exterior background pixels
    while preserving interior white armor locked behind black ink outlines.
    """
    def is_bg(idx):
        r, g, b = buf[idx], buf[idx + 1], buf[idx + 2]
        mn = min(r, g, b)
        mx = max(r, g, b)
        if mx - mn > max_sat:
            return False
        return mn >= threshold

    visited = bytearray(w * h)
    q = deque()
    for sx, sy in seeds:
        sx = max(0, min(w - 1, int(sx)))
        sy = max(0, min(h - 1, int(sy)))
        p = sy * w + sx
        if not visited[p] and is_bg(p * 4):
            visited[p] = 1
            q.append(p)

    # Also seed all 4 outer borders
    for x in range(w):
        for y in (0, h - 1):
            p = y * w + x
            if not visited[p] and is_bg(p * 4):
                visited[p] = 1
                q.append(p)
    for y in range(h):
        for x in (0, w - 1):
            p = y * w + x
            if not visited[p] and is_bg(p * 4):
                visited[p] = 1
                q.append(p)

    while q:
        p = q.popleft()
        idx = p * 4
        buf[idx + 3] = 0
        x = p % w
        y = p // w
        if x > 0 and not visited[p - 1] and is_bg((p - 1) * 4):
            visited[p - 1] = 1; q.append(p - 1)
        if x + 1 < w and not visited[p + 1] and is_bg((p + 1) * 4):
            visited[p + 1] = 1; q.append(p + 1)
        if y > 0 and not visited[p - w] and is_bg((p - w) * 4):
            visited[p - w] = 1; q.append(p - w)
        if y + 1 < h and not visited[p + w] and is_bg((p + w) * 4):
            visited[p + w] = 1; q.append(p + w)

    if soft_edge:
        # Clean 1px white anti-alias halo directly touching transparent pixels
        to_trim = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                p = y * w + x
                idx = p * 4
                if buf[idx + 3] == 0:
                    continue
                if (buf[(p - 1) * 4 + 3] == 0 or buf[(p + 1) * 4 + 3] == 0 or
                        buf[(p - w) * 4 + 3] == 0 or buf[(p + w) * 4 + 3] == 0):
                    r, g, b = buf[idx], buf[idx + 1], buf[idx + 2]
                    lum = (r + g + b) / 3.0
                    sat = max(r, g, b) - min(r, g, b)
                    if lum > 208 and sat < 36:
                        to_trim.append((idx, max(0, int((250 - lum) * 3.2))))
        for idx, na in to_trim:
            buf[idx + 3] = min(buf[idx + 3], na)


def remove_interior_white_pockets(w: int, h: int, buf: bytearray, norm_seeds, threshold=232, max_sat=24):
    seeds = [(sx * w, sy * h) for sx, sy in norm_seeds]
    def is_bg(idx):
        if buf[idx + 3] == 0:
            return False
        r, g, b = buf[idx], buf[idx + 1], buf[idx + 2]
        return min(r, g, b) >= threshold and (max(r, g, b) - min(r, g, b)) <= max_sat

    visited = bytearray(w * h)
    q = deque()
    for sx, sy in seeds:
        sx = max(0, min(w - 1, int(sx)))
        sy = max(0, min(h - 1, int(sy)))
        p = sy * w + sx
        if not visited[p] and is_bg(p * 4):
            visited[p] = 1
            q.append(p)
    while q:
        p = q.popleft()
        buf[p * 4 + 3] = 0
        x = p % w
        y = p // w
        for np_ in ((p - 1) if x > 0 else -1, (p + 1) if x + 1 < w else -1,
                    (p - w) if y > 0 else -1, (p + w) if y + 1 < h else -1):
            if np_ >= 0 and not visited[np_] and is_bg(np_ * 4):
                visited[np_] = 1
                q.append(np_)


def trim_alpha(w: int, h: int, buf: bytearray, pad=0):
    minx, miny, maxx, maxy = w, h, -1, -1
    for y in range(h):
        row = y * w * 4
        for x in range(w):
            if buf[row + x * 4 + 3] > 8:
                if x < minx: minx = x
                if x > maxx: maxx = x
                if y < miny: miny = y
                if y > maxy: maxy = y
    if maxx < minx:
        return w, h, buf
    minx = max(0, minx - pad)
    miny = max(0, miny - pad)
    maxx = min(w - 1, maxx + pad)
    maxy = min(h - 1, maxy + pad)
    nw = maxx - minx + 1
    nh = maxy - miny + 1
    out = bytearray(nw * nh * 4)
    for y in range(nh):
        src_off = ((miny + y) * w + minx) * 4
        dst_off = y * nw * 4
        out[dst_off:dst_off + nw * 4] = buf[src_off:src_off + nw * 4]
    return nw, nh, out


def recolor_green_to_red(buf: bytearray):
    """Selective green-armor -> Char coral-red transform preserving soot, dark metal, pink eye & outlines."""
    out = bytearray(buf)
    for i in range(0, len(out), 4):
        if out[i + 3] < 10:
            continue
        r, g, b = out[i], out[i + 1], out[i + 2]
        # Detect olive-green armor pixels (clearly greener than red & blue)
        if g > r + 6 and g > b + 12 and g > 38:
            strength = min(1.0, (g - max(r, b)) / 42.0)
            lum = 0.28 * r + 0.58 * g + 0.14 * b
            # Char's Zaku coral-red target hue
            tr = min(255, lum * 1.48 + 18)
            tg = min(255, lum * 0.58 + 2)
            tb = min(255, lum * 0.50 + 2)
            out[i] = int(r * (1 - strength) + tr * strength)
            out[i + 1] = int(g * (1 - strength) + tg * strength)
            out[i + 2] = int(b * (1 - strength) + tb * strength)
    return out


def recolor_green_to_white(buf: bytearray):
    """Selective green-armor -> heavy white/silver steel transform preserving soot, dark frame & red mono-eye."""
    out = bytearray(buf)
    for i in range(0, len(out), 4):
        if out[i + 3] < 10:
            continue
        r, g, b = out[i], out[i + 1], out[i + 2]
        if g > r + 5 and g > b + 10 and g > 38:
            strength = min(1.0, (g - max(r, b)) / 40.0)
            lum = 0.26 * r + 0.58 * g + 0.16 * b
            # Cool battle-worn ceramic white / light slate
            tr = min(255, lum * 1.32 + 24)
            tg = min(255, lum * 1.35 + 26)
            tb = min(255, lum * 1.42 + 30)
            out[i] = int(r * (1 - strength) + tr * strength)
            out[i + 1] = int(g * (1 - strength) + tg * strength)
            out[i + 2] = int(b * (1 - strength) + tb * strength)
        # Shift pink eye slightly sharper crimson for White Heavy Zaku identity
        elif r > 165 and b > 105 and g < r - 30:
            out[i + 1] = int(g * 0.48)
            out[i + 2] = int(b * 0.52)
    return out


def recolor_missile_gunmetal(buf: bytearray):
    """Recolor crimson Zaku Comet Missile fuselage/fins to gunmetal slate for Form-2 micro-missiles."""
    out = bytearray(buf)
    for i in range(0, len(out), 4):
        if out[i + 3] < 10:
            continue
        r, g, b = out[i], out[i + 1], out[i + 2]
        # Crimson painted regions (high red, much lower green & blue)
        if r > g + 35 and r > b + 35 and r > 55:
            strength = min(1.0, (r - max(g, b)) / 75.0)
            lum = 0.45 * r + 0.35 * g + 0.20 * b
            tr = min(255, lum * 0.72 + 10)
            tg = min(255, lum * 0.84 + 14)
            tb = min(255, lum * 1.02 + 22)
            out[i] = int(r * (1 - strength) + tr * strength)
            out[i + 1] = int(g * (1 - strength) + tg * strength)
            out[i + 2] = int(b * (1 - strength) + tb * strength)
    return out


def cut_all_sources():
    specs = [
        # (src_file, out_webp, max_dim, pocket_seeds, threshold, max_sat, trim_pad)
        ('damaged_hero_1798570842141.jpg', 'gundam_hero_damaged.webp', 360,
         [(0.47, 0.89), (0.61, 0.89), (0.28, 0.58)], 238, 24, 2),
        ('damaged_hero_awakened_1798570843547.jpg', 'gundam_awakened_damaged.webp', 440,
         [(0.42, 0.16), (0.24, 0.30), (0.78, 0.28), (0.44, 0.86), (0.58, 0.84), (0.20, 0.20), (0.81, 0.18)], 236, 24, 2),
        ('damaged_zaku_green_1798570843185.jpg', 'zaku_green_damaged.webp', 270,
         [(0.49, 0.88), (0.26, 0.55)], 236, 24, 2),
        ('damaged_acguy_1798570843923.jpg', 'acguy_damaged.webp', 240,
         [(0.49, 0.88), (0.19, 0.65)], 236, 24, 2),
        ('damaged_rx78_1798570845540.jpg', 'rx78_damaged.webp', 300,
         [(0.48, 0.88), (0.24, 0.64), (0.48, 0.16)], 238, 24, 2),
        ('comet_missile_1798570846010.jpg', 'comet_missile.webp', 240,
         [], 238, 22, 4),
    ]

    with tempfile.TemporaryDirectory() as tmp:
        td = Path(tmp)
        for src_name, out_name, max_dim, pockets, thr, msat, pad in specs:
            src_path = SRC_IMG / src_name
            w, h, buf = load_rgba(src_path)
            flood_remove_white(w, h, buf, [], threshold=thr, max_sat=msat, soft_edge=True)
            if pockets:
                remove_interior_white_pockets(w, h, buf, pockets, threshold=thr - 6, max_sat=msat)
                # Clean anti-alias fringes created by interior pockets
                flood_remove_white(w, h, buf, [], threshold=thr, max_sat=msat, soft_edge=True)
            tw, th, tbuf = trim_alpha(w, h, buf, pad=pad)
            raw_png = td / (out_name + '.png')
            save_rgba(tw, th, tbuf, raw_png)
            # Resize neatly to match game sprite resolution
            out_path = ASSETS / out_name
            run_magick([
                str(raw_png),
                '-resize', f'{max_dim}x{max_dim}>',
                '-quality', '90',
                str(out_path),
            ])
            fw, fh = get_size(out_path)
            print(f'Cut {out_name}: {fw}x{fh} (from {w}x{h})')

        # Build recolored damaged Zaku Red & White + Form-2 micro-missile
        zg_w, zg_h, zg_buf = load_rgba(ASSETS / 'zaku_green_damaged.webp')
        save_rgba(zg_w, zg_h, recolor_green_to_red(zg_buf), ASSETS / 'zaku_red_damaged.webp', quality=90)
        save_rgba(zg_w, zg_h, recolor_green_to_white(zg_buf), ASSETS / 'zaku_white_damaged.webp', quality=90)
        print(f'Derived zaku_red_damaged.webp & zaku_white_damaged.webp: {zg_w}x{zg_h}')

        cm_w, cm_h, cm_buf = load_rgba(ASSETS / 'comet_missile.webp')
        save_rgba(cm_w, cm_h, recolor_missile_gunmetal(cm_buf), ASSETS / 'micro_missile.webp', quality=90)
        print(f'Derived micro_missile.webp: {cm_w}x{cm_h}')

        # Generate damaged HUD portraits matching head framing of originals
        portrait_crops = [
            ('gundam_hero_damaged.webp', 'gundam_damaged_portrait.webp', '66%x52%+14%+2%', '160x132^'),
            ('gundam_awakened_damaged.webp', 'gundam_awakened_damaged_portrait.webp', '62%x58%+18%+4%', '180x180^'),
            ('zaku_red_damaged.webp', 'zaku_red_damaged_portrait.webp', '62%x54%+22%+0%', '140x124^'),
            ('rx78_damaged.webp', 'rx78_damaged_portrait.webp', '60%x52%+22%+0%', '140x118^'),
        ]
        for src_w, dst_p, crop_spec, fit in portrait_crops:
            sw, sh = get_size(ASSETS / src_w)
            parts = crop_spec.replace('%', '').split('+')
            cw_p, ch_p = map(float, parts[0].split('x'))
            ox_p, oy_p = float(parts[1]), float(parts[2])
            cx = int(sw * ox_p / 100)
            cy = int(sh * oy_p / 100)
            cw = int(sw * cw_p / 100)
            ch = int(sh * ch_p / 100)
            run_magick([
                str(ASSETS / src_w),
                '-crop', f'{cw}x{ch}+{cx}+{cy}', '+repage',
                '-resize', fit,
                '-quality', '90',
                str(ASSETS / dst_p),
            ])
            print(f'Portrait {dst_p} built from {src_w}')


def make_cutout_check():
    names = [
        'gundam_hero_damaged.webp', 'gundam_awakened_damaged.webp',
        'zaku_green_damaged.webp', 'zaku_red_damaged.webp',
        'zaku_white_damaged.webp', 'acguy_damaged.webp',
        'rx78_damaged.webp', 'comet_missile.webp', 'micro_missile.webp',
    ]
    chk = ROOT / 'tools' / '_cutouts_check.png'
    subprocess.run([
        'montage',
        *[str(ASSETS / n) for n in names],
        '-tile', '3x3',
        '-geometry', '240x240+6+6',
        '-background', '#162a45',
        str(chk),
    ], check=True)
    print(f'Wrote {chk}')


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
        '-compose', 'DstIn', '-composite',
        'PNG32:' + str(part_png),
    ])
    piv_x = norm_piv[0] * W
    piv_y = norm_piv[1] * H
    return {
        'name': name, 'path': part_png, 'W': W, 'H': H,
        'piv': (piv_x, piv_y), 'base_piv': (piv_x - W * 0.5, piv_y - H),
    }


def render_pose_frame(part_objs, pose: dict, out_png: Path, cell_w: int, cell_h: int, foot_pad: int, extra_draw_cmds=None):
    ax = cell_w * 0.5 + pose.get('_gx', 0.0)
    ay = cell_h - foot_pad + pose.get('_gy', 0.0)
    t_dx = pose.get('torso', {}).get('dx', 0.0)
    t_dy = pose.get('torso', {}).get('dy', 0.0)

    cmd = ['-size', f'{cell_w}x{cell_h}', 'xc:none']
    for part in part_objs:
        name = part['name']
        p_pose = pose.get(name, {})
        dx = p_pose.get('dx', 0.0)
        dy = p_pose.get('dy', 0.0)
        if name in ('head', 'front_arm', 'back_arm', 'cape_backpack', 'backpack') and 'abs_off' not in p_pose:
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
            '-define', f'distort:viewport={cell_w}x{cell_h}+0+0',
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
        for ops in extra_draw_cmds(ax, ay):
            cmd.extend(ops)
    cmd.append('PNG32:' + str(out_png))
    run_magick(cmd)


def vfx_spark_burst(x, y, r=10, col='rgba(255,214,102,0.92)'):
    return [
        ['-fill', col, '-draw', f'polygon {x-r:.1f},{y:.1f} {x:.1f},{y-r*0.24:.1f} {x+r:.1f},{y:.1f} {x:.1f},{y+r*0.24:.1f}'],
        ['-fill', 'rgba(255,255,255,0.96)', '-draw', f'polygon {x:.1f},{y-r*0.85:.1f} {x+r*0.22:.1f},{y:.1f} {x:.1f},{y+r*0.85:.1f} {x-r*0.22:.1f},{y:.1f}'],
    ]


def vfx_smoke_puff(x, y, r=12, a=0.45):
    return [
        ['-fill', f'rgba(38,34,36,{a:.2f})', '-draw', f'circle {x:.1f},{y:.1f} {x+r:.1f},{y:.1f}'],
        ['-fill', f'rgba(72,62,58,{a*0.7:.2f})', '-draw', f'circle {x-r*0.25:.1f},{y-r*0.25:.1f} {x+r*0.55:.1f},{y-r*0.25:.1f}'],
    ]


def vfx_eye_flicker(x, y, col='rgba(125,249,255,0.82)'):
    return [
        ['-fill', col, '-draw', f'polygon {x-10:.1f},{y:.1f} {x:.1f},{y-2.2:.1f} {x+10:.1f},{y:.1f} {x:.1f},{y+2.2:.1f}'],
    ]


def vfx_thruster(x, y, ang_deg, length, width, col='rgba(255,105,65,0.88)'):
    rad = math.radians(ang_deg)
    ca, sa = math.cos(rad), math.sin(rad)
    px, py = -sa, ca
    p0 = f'{x + px * width * 0.5:.1f},{y + py * width * 0.5:.1f}'
    p1 = f'{x + ca * length:.1f},{y + sa * length:.1f}'
    p2 = f'{x - px * width * 0.5:.1f},{y - py * width * 0.5:.1f}'
    q0 = f'{x + px * width * 0.24:.1f},{y + py * width * 0.24:.1f}'
    q1 = f'{x + ca * length * 0.6:.1f},{y + sa * length * 0.6:.1f}'
    q2 = f'{x - px * width * 0.24:.1f},{y - py * width * 0.24:.1f}'
    return [
        ['-fill', col, '-draw', f'polygon {p0} {p1} {p2}'],
        ['-fill', 'rgba(255,248,200,0.92)', '-draw', f'polygon {q0} {q1} {q2}'],
    ]


def vfx_muzzle(x, y, r, col='rgba(255,180,72,0.92)'):
    return [
        ['-fill', col, '-draw', f'circle {x:.1f},{y:.1f} {x+r:.1f},{y:.1f}'],
        ['-fill', 'rgba(255,255,255,0.94)', '-draw', f'circle {x:.1f},{y:.1f} {x+r*0.48:.1f},{y:.1f}'],
    ]


def box_poly(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def save_sheet(frame_paths, out_webp: Path, quality=86):
    run_magick([
        *map(str, frame_paths),
        '+append',
        '-quality', str(quality),
        str(out_webp),
    ])
    sw, sh = get_size(out_webp)
    kb = out_webp.stat().st_size // 1024
    print(f'Saved {out_webp.name}: {sw}x{sh} ({len(frame_paths)} frames, {kb} KB)')


def build_damaged_hero_sheet():
    src = ASSETS / 'gundam_hero_damaged.webp'
    w0, h0 = get_size(src)
    target_h = 196
    W, H = int(round(w0 * target_h / h0)), target_h
    cw, ch = 256, 256
    with tempfile.TemporaryDirectory() as tmp:
        td = Path(tmp)
        sp = td / 's.png'
        run_magick([str(src), '-resize', f'{W}x{H}!', 'PNG32:' + str(sp)])
        specs = [
            ('cape_backpack', box_poly(0.72, 0.44, 1.00, 0.84), (0.76, 0.52)),
            ('back_arm',      box_poly(0.58, 0.36, 0.98, 0.78), (0.66, 0.46)),
            ('back_leg',      box_poly(0.52, 0.68, 0.90, 1.00), (0.64, 0.72)),
            ('torso',         box_poly(0.28, 0.48, 0.74, 0.80), (0.50, 0.62)),
            ('front_leg',     box_poly(0.26, 0.68, 0.58, 1.00), (0.42, 0.72)),
            ('head',          box_poly(0.14, 0.00, 0.86, 0.56), (0.50, 0.48)),
            ('front_arm',     box_poly(0.00, 0.48, 0.38, 0.92), (0.28, 0.56)),
        ]
        parts = [build_part_with_poly(sp, W, H, poly, piv, td, name) for name, poly, piv in specs]
        # Slightly hunched / labored damaged animation matching exact 21-frame layout of hero_sheet.webp
        poses = [
            # 0..3 Damaged Idle (heavy breathing slump + flickering visor + torn shoulder sparks!)
            ({'torso': {'rot': -4, 'dy': 2}, 'head': {'rot': -3, 'dy': 2}, 'front_arm': {'rot': 4, 'dy': 2}},
             lambda ax, ay: vfx_smoke_puff(ax + 44, ay - 118, 9, 0.42)),
            ({'torso': {'rot': -6, 'dy': 4}, 'head': {'rot': -5, 'dy': 4}, 'cape_backpack': {'rot': -4}, 'front_arm': {'rot': 8, 'dy': 3}},
             lambda ax, ay: vfx_spark_burst(ax + 42, ay - 96, 11, 'rgba(255,190,65,0.94)') + vfx_smoke_puff(ax + 50, ay - 128, 11, 0.36)),
            ({'torso': {'rot': -3, 'dy': 1}, 'head': {'rot': -2, 'dy': 1}, 'cape_backpack': {'rot': -7}},
             lambda ax, ay: vfx_eye_flicker(ax - 12, ay - 122, 'rgba(255,110,92,0.85)')),
            ({'torso': {'rot': -7, 'dy': 5}, 'head': {'rot': -4, 'dy': 4}, 'front_arm': {'rot': 6, 'dy': 3}},
             lambda ax, ay: vfx_spark_burst(ax + 38, ay - 92, 8, 'rgba(125,249,255,0.9)')),
            # 4..9 Heavy Limping Run (asymmetric stagger bob!)
            ({'front_leg': {'rot': 24, 'dx': -3}, 'back_leg': {'rot': -20, 'dx': 3}, 'torso': {'rot': -14, 'dy': 4}, 'head': {'rot': -8}, 'front_arm': {'rot': -14}, 'back_arm': {'rot': 18}, 'cape_backpack': {'rot': -14}},
             lambda ax, ay: vfx_smoke_puff(ax + 46, ay - 112, 10, 0.38)),
            ({'front_leg': {'rot': 6}, 'back_leg': {'rot': -8}, 'torso': {'rot': -16, 'dy': 7}, 'head': {'rot': -10}, 'front_arm': {'rot': -4}, 'back_arm': {'rot': 8}, 'cape_backpack': {'rot': -20}},
             lambda ax, ay: vfx_spark_burst(ax + 40, ay - 96, 10)),
            ({'front_leg': {'rot': -16, 'dx': 2}, 'back_leg': {'rot': 14, 'dx': -2}, 'torso': {'rot': -11, 'dy': -1}, 'head': {'rot': -7}, 'front_arm': {'rot': 12}, 'back_arm': {'rot': -16}, 'cape_backpack': {'rot': -14}}, None),
            ({'front_leg': {'rot': -22, 'dx': 3}, 'back_leg': {'rot': 22, 'dx': -3}, 'torso': {'rot': -14, 'dy': 4}, 'head': {'rot': -8}, 'front_arm': {'rot': 16}, 'back_arm': {'rot': -20}, 'cape_backpack': {'rot': -16}},
             lambda ax, ay: vfx_smoke_puff(ax + 48, ay - 116, 11, 0.36)),
            ({'front_leg': {'rot': -4}, 'back_leg': {'rot': 4}, 'torso': {'rot': -17, 'dy': 8}, 'head': {'rot': -10}, 'front_arm': {'rot': 6}, 'back_arm': {'rot': -6}, 'cape_backpack': {'rot': -22}}, None),
            ({'front_leg': {'rot': 16, 'dx': -2}, 'back_leg': {'rot': -16, 'dx': 2}, 'torso': {'rot': -12, 'dy': -1}, 'head': {'rot': -7}, 'front_arm': {'rot': -10}, 'back_arm': {'rot': 14}, 'cape_backpack': {'rot': -14}},
             lambda ax, ay: vfx_spark_burst(ax + 44, ay - 98, 9, 'rgba(255,150,70,0.9)')),
            # 10..12 Jump / Fall (strained mid-air tuck)
            ({'torso': {'rot': -9, 'dy': -4}, 'front_leg': {'rot': 22, 'dy': -6}, 'back_leg': {'rot': -10, 'dy': -3}, 'front_arm': {'rot': -10}, 'cape_backpack': {'rot': -24}},
             lambda ax, ay: vfx_smoke_puff(ax + 42, ay - 110, 10, 0.4)),
            ({'torso': {'rot': -2, 'dy': -6}, 'front_leg': {'rot': 16, 'dy': -8}, 'back_leg': {'rot': 8, 'dy': -6}, 'front_arm': {'rot': 8}, 'cape_backpack': {'rot': -32}}, None),
            ({'torso': {'rot': 8, 'dy': -3}, 'front_leg': {'rot': -10}, 'back_leg': {'rot': 6}, 'front_arm': {'rot': -14}, 'cape_backpack': {'rot': -36}},
             lambda ax, ay: vfx_spark_burst(ax + 38, ay - 98, 10)),
            # 13..14 Slide
            ({'_gy': 22, 'torso': {'rot': -24, 'dy': 6}, 'head': {'rot': -14, 'dy': 4}, 'front_leg': {'rot': 60, 'dx': -10, 'dy': -4}, 'back_leg': {'rot': -30, 'dx': 10, 'dy': -6}, 'front_arm': {'rot': 32, 'dx': -6}, 'back_arm': {'rot': -22}, 'cape_backpack': {'rot': -42}},
             lambda ax, ay: vfx_spark_burst(ax + 44, ay - 62, 11)),
            ({'_gy': 20, 'torso': {'rot': -22, 'dy': 4}, 'head': {'rot': -12, 'dy': 3}, 'front_leg': {'rot': 62, 'dx': -12, 'dy': -4}, 'back_leg': {'rot': -32, 'dx': 12, 'dy': -6}, 'front_arm': {'rot': 34, 'dx': -6}, 'back_arm': {'rot': -24}, 'cape_backpack': {'rot': -46}}, None),
            # 15..16 Shoot / Recoil
            ({'torso': {'dx': 5, 'rot': 6}, 'head': {'dx': 4, 'rot': 3}, 'front_arm': {'rot': 50, 'dx': -8, 'dy': -5}, 'back_arm': {'rot': -10}, 'cape_backpack': {'rot': -12}},
             lambda ax, ay: vfx_muzzle(ax - 82, ay - 92, 15, 'rgba(88,245,203,0.9)')),
            ({'torso': {'dx': 2, 'rot': 3}, 'front_arm': {'rot': 32, 'dx': -4, 'dy': -3}, 'cape_backpack': {'rot': -6}},
             lambda ax, ay: vfx_spark_burst(ax + 40, ay - 92, 9)),
            # 17..20 Chipped Katana Slash
            ({'torso': {'rot': 10, 'dx': 4}, 'head': {'rot': 5}, 'front_arm': {'rot': -60, 'dx': 8, 'dy': -12}, 'front_leg': {'rot': 12}, 'cape_backpack': {'rot': 8}}, None),
            ({'torso': {'rot': -18, 'dx': -4, 'dy': 4}, 'head': {'rot': -10}, 'front_arm': {'rot': 58, 'dx': -2, 'dy': -6}, 'front_leg': {'rot': 22, 'dx': -4}, 'back_leg': {'rot': -16}, 'cape_backpack': {'rot': -22}},
             lambda ax, ay: vfx_spark_burst(ax + 42, ay - 96, 12, 'rgba(255,140,60,0.92)')),
            ({'torso': {'rot': -13, 'dx': -2}, 'head': {'rot': -8}, 'front_arm': {'rot': 66, 'dx': -2, 'dy': -4}, 'front_leg': {'rot': 18, 'dx': -3}, 'back_leg': {'rot': -14}, 'cape_backpack': {'rot': -28}}, None),
            ({'torso': {'rot': -6}, 'front_arm': {'rot': 38, 'dx': -4}, 'cape_backpack': {'rot': -14}},
             lambda ax, ay: vfx_smoke_puff(ax + 40, ay - 110, 10, 0.36)),
        ]
        fps = []
        for idx, (pose, vfx) in enumerate(poses):
            fp = td / f'f_{idx:02d}.png'
            render_pose_frame(parts, pose, fp, cw, ch, 8, vfx)
            fps.append(fp)
        save_sheet(fps, SHEETS / 'hero_damaged_sheet.webp', quality=86)


def build_damaged_awakened_sheet():
    src = ASSETS / 'gundam_awakened_damaged.webp'
    w0, h0 = get_size(src)
    target_h = 184
    W, H = int(round(w0 * target_h / h0)), target_h
    cw, ch = 256, 256
    with tempfile.TemporaryDirectory() as tmp:
        td = Path(tmp)
        sp = td / 's.png'
        run_magick([str(src), '-resize', f'{W}x{H}!', 'PNG32:' + str(sp)])
        part_specs = [
            ('backpack', [(0.04, 0.00), (1.00, 0.00), (1.00, 0.57), (0.72, 0.56), (0.64, 0.38), (0.31, 0.38), (0.24, 0.44), (0.14, 0.44), (0.04, 0.14)], (0.49, 0.44)),
            ('back_arm', [(0.55, 0.36), (0.94, 0.36), (0.94, 0.90), (0.44, 0.92), (0.44, 0.56)], (0.67, 0.45)),
            ('back_leg', [(0.47, 0.65), (0.86, 0.65), (0.86, 1.00), (0.45, 1.00)], (0.57, 0.70)),
            ('torso', [(0.31, 0.43), (0.65, 0.43), (0.65, 0.79), (0.31, 0.79)], (0.47, 0.58)),
            ('front_leg', [(0.20, 0.64), (0.49, 0.64), (0.48, 1.00), (0.20, 1.00)], (0.38, 0.70)),
            ('head', [(0.23, 0.01), (0.35, 0.01), (0.45, 0.11), (0.65, 0.01), (0.71, 0.15), (0.66, 0.48), (0.32, 0.49), (0.27, 0.34)], (0.47, 0.45)),
            ('front_arm', [(0.00, 0.41), (0.36, 0.41), (0.36, 0.68), (0.18, 0.90), (0.00, 0.90)], (0.32, 0.48)),
        ]
        parts = [build_part_with_poly(sp, W, H, poly, piv, td, name) for name, poly, piv in part_specs]
        poses = []
        # 0..3 Damaged Idle (slumped heavy breathing + sparks from exposed crimson chest frame!)
        for i in range(4):
            ph = (i / 4.0) * math.pi * 2
            breath = math.sin(ph)
            vfx = None
            if i == 1:
                vfx = lambda ax, ay: vfx_spark_burst(ax + 18, ay - 76, 11, 'rgba(255,190,65,0.95)')
            elif i == 2:
                vfx = lambda ax, ay: vfx_eye_flicker(ax - 12, ay - 120, 'rgba(255,92,108,0.88)')
            elif i == 3:
                vfx = lambda ax, ay: vfx_smoke_puff(ax + 24, ay - 92, 10, 0.36)
            poses.append(({
                'torso': {'rot': -3.5 + breath * 1.2, 'dy': 2.0 - breath * 1.8},
                'head': {'rot': -2.5, 'dy': 2.0 - breath * 1.4},
                'backpack': {'dy': 1.5 - breath * 1.2, 'rot': -1.0},
                'front_arm': {'rot': 3.0 + breath * 2.0, 'dy': 1.0 - breath},
                'back_arm': {'rot': -3.0 - breath * 2.0, 'dy': 1.0 - breath},
            }, vfx))
        # 4..11 Damaged Hover-Jet Glide (no baked thrusters so live jets align cleanly!)
        for i in range(8):
            ph = (i / 8.0) * math.pi * 2
            bob = math.sin(ph) * 2.8 - 6.0
            vfx = (lambda ax, ay: vfx_spark_burst(ax + 16, ay - 78, 9, 'rgba(125,249,255,0.9)')) if i in (2, 6) else None
            poses.append(({
                '_gy': bob,
                'front_leg': {'rot': -11, 'dx': 4, 'dy': -2},
                'back_leg': {'rot': -17, 'dx': 6, 'dy': -2},
                'torso': {'rot': -15, 'dy': bob * 0.25},
                'head': {'rot': -8, 'dy': bob * 0.2},
                'front_arm': {'rot': 11 + 2.5 * math.sin(ph), 'dx': -2},
                'back_arm': {'rot': -15 - 2.5 * math.sin(ph), 'dx': 2},
                'backpack': {'rot': -6, 'dy': bob * 0.2},
            }, vfx))
        # 12..14 Jump / Hover / Fall
        poses.extend([
            ({'_gy': -6, 'torso': {'rot': -8, 'dy': -3}, 'head': {'rot': -4}, 'front_leg': {'rot': 22, 'dy': -7}, 'back_leg': {'rot': -12, 'dy': -4}, 'front_arm': {'rot': -10}, 'back_arm': {'rot': 12}, 'backpack': {'rot': -3, 'dy': -3}}, None),
            ({'_gy': -8, 'torso': {'rot': -3, 'dy': -4}, 'head': {'rot': -2}, 'front_leg': {'rot': 14, 'dy': -8}, 'back_leg': {'rot': 8, 'dy': -6}, 'front_arm': {'rot': 10}, 'back_arm': {'rot': -14}, 'backpack': {'rot': -1, 'dy': -4}}, lambda ax, ay: vfx_spark_burst(ax + 18, ay - 82, 9)),
            ({'_gy': -4, 'torso': {'rot': 6, 'dy': -2}, 'front_leg': {'rot': -10}, 'back_leg': {'rot': 8}, 'front_arm': {'rot': -16}, 'back_arm': {'rot': 16}, 'backpack': {'rot': 4, 'dy': -2}}, None),
        ])
        # 15..16 Slide
        poses.extend([
            ({'_gy': 22, 'torso': {'rot': -24, 'dy': 6}, 'head': {'rot': -13, 'dy': 4}, 'front_leg': {'rot': 60, 'dx': -10, 'dy': -4}, 'back_leg': {'rot': -32, 'dx': 10, 'dy': -6}, 'front_arm': {'rot': 34, 'dx': -6}, 'back_arm': {'rot': -24, 'dx': 4}, 'backpack': {'rot': -12, 'dy': 3}}, None),
            ({'_gy': 20, 'torso': {'rot': -22, 'dy': 4}, 'head': {'rot': -11, 'dy': 3}, 'front_leg': {'rot': 62, 'dx': -12, 'dy': -4}, 'back_leg': {'rot': -34, 'dx': 12, 'dy': -6}, 'front_arm': {'rot': 36, 'dx': -6}, 'back_arm': {'rot': -26, 'dx': 4}, 'backpack': {'rot': -10, 'dy': 2}}, None),
        ])
        # 17..18 Wave Shoot
        poses.extend([
            ({'torso': {'dx': 4, 'rot': 5}, 'head': {'dx': 3, 'rot': 2}, 'front_arm': {'rot': 48, 'dx': -10, 'dy': -6}, 'back_arm': {'rot': 24, 'dx': -10, 'dy': -4}, 'backpack': {'rot': 3}}, lambda ax, ay: vfx_muzzle(ax - 88, ay - 96, 16, 'rgba(255,80,108,0.9)')),
            ({'torso': {'dx': 1, 'rot': 2}, 'front_arm': {'rot': 30, 'dx': -5, 'dy': -3}, 'back_arm': {'rot': 12, 'dx': -4}, 'backpack': {'rot': 1}}, lambda ax, ay: vfx_spark_burst(ax + 16, ay - 76, 9)),
        ])
        # 19..22 Dual Katana Cross-Slash
        poses.extend([
            ({'torso': {'rot': 10, 'dx': 4}, 'head': {'rot': 5}, 'front_arm': {'rot': 104, 'dx': -4, 'dy': -14}, 'back_arm': {'rot': -38, 'dx': 4, 'dy': -10}, 'front_leg': {'rot': 14}, 'backpack': {'rot': 5}}, None),
            ({'torso': {'rot': -19, 'dx': -8, 'dy': 4}, 'head': {'rot': -9}, 'front_arm': {'rot': -22, 'dx': -16, 'dy': -4}, 'back_arm': {'rot': 84, 'dx': -18, 'dy': -6}, 'front_leg': {'rot': 26, 'dx': -6}, 'back_leg': {'rot': -20}, 'backpack': {'rot': -8}}, lambda ax, ay: vfx_spark_burst(ax + 18, ay - 76, 11)),
            ({'torso': {'rot': -15, 'dx': -5}, 'head': {'rot': -7}, 'front_arm': {'rot': -32, 'dx': -14, 'dy': 2}, 'back_arm': {'rot': 94, 'dx': -16, 'dy': -4}, 'front_leg': {'rot': 22, 'dx': -4}, 'back_leg': {'rot': -16}, 'backpack': {'rot': -6}}, None),
            ({'torso': {'rot': -5}, 'front_arm': {'rot': -10, 'dx': -4}, 'back_arm': {'rot': 36, 'dx': -6}, 'backpack': {'rot': -2}}, None),
        ])
        fps = []
        for idx, (pose, vfx) in enumerate(poses):
            fp = td / f'f_{idx:02d}.png'
            render_pose_frame(parts, pose, fp, cw, ch, 22, vfx)
            fps.append(fp)
        save_sheet(fps, SHEETS / 'hero_awakened_damaged_sheet.webp', quality=86)


def build_damaged_zaku_std_sheet(src_name: str, out_name: str, target_h=150, cw=192, ch=192, is_boss=False):
    src = ASSETS / src_name
    w0, h0 = get_size(src)
    W, H = int(round(w0 * target_h / h0)), target_h
    with tempfile.TemporaryDirectory() as tmp:
        td = Path(tmp)
        sp = td / 's.png'
        run_magick([str(src), '-resize', f'{W}x{H}!', 'PNG32:' + str(sp)])
        specs = [
            ('cape_backpack', box_poly(0.72, 0.28, 0.98, 0.66), (0.76, 0.40)),
            ('back_arm',      box_poly(0.62, 0.20, 1.00, 0.70), (0.72, 0.35)),
            ('back_leg',      box_poly(0.54, 0.66, 0.92, 1.00), (0.68, 0.71)),
            ('torso',         box_poly(0.32, 0.44, 0.76, 0.78), (0.54, 0.61)),
            ('front_leg',     box_poly(0.24, 0.66, 0.58, 1.00), (0.41, 0.71)),
            ('head',          box_poly(0.26, 0.00, 0.84, 0.54), (0.55, 0.46)),
            ('front_arm',     box_poly(0.00, 0.22, 0.44, 0.70), (0.34, 0.42)),
        ]
        parts = [build_part_with_poly(sp, W, H, poly, piv, td, name) for name, poly, piv in specs]
        if not is_boss:
            # 11-frame layout matching zaku_green_sheet.webp
            poses = [
                ({'torso': {'rot': -5, 'dy': 3}, 'head': {'rot': -3, 'dy': 3}}, lambda ax, ay: vfx_spark_burst(ax + 10, ay - 62, 8)),
                ({'_gy': 16, 'torso': {'dy': 9, 'rot': -12}, 'head': {'dy': 7, 'rot': -6}, 'front_leg': {'rot': 26, 'dx': -6}, 'back_leg': {'rot': -24, 'dx': 6}, 'front_arm': {'rot': 18, 'dx': -4}, 'back_arm': {'rot': -14}}, lambda ax, ay: vfx_smoke_puff(ax + 12, ay - 80, 9, 0.4)),
                ({'front_leg': {'rot': 22, 'dx': -9, 'dy': -2}, 'back_leg': {'rot': -20, 'dx': 9, 'dy': 2}, 'torso': {'rot': -12, 'dy': 6}, 'head': {'rot': -7}, 'front_arm': {'rot': -14}, 'back_arm': {'rot': 18}}, lambda ax, ay: vfx_spark_burst(ax + 8, ay - 60, 8)),
                ({'front_leg': {'rot': 6, 'dx': -2, 'dy': -3}, 'back_leg': {'rot': -6, 'dx': 2}, 'torso': {'rot': -7, 'dy': -2}, 'head': {'rot': -4}, 'front_arm': {'rot': -5}, 'back_arm': {'rot': 6}}, None),
                ({'front_leg': {'rot': -20, 'dx': 8, 'dy': 2}, 'back_leg': {'rot': 20, 'dx': -8, 'dy': -2}, 'torso': {'rot': -12, 'dy': 6}, 'head': {'rot': -7}, 'front_arm': {'rot': 15}, 'back_arm': {'rot': -18}}, lambda ax, ay: vfx_smoke_puff(ax + 10, ay - 76, 10, 0.36)),
                ({'front_leg': {'rot': -6, 'dx': 2}, 'back_leg': {'rot': 6, 'dx': -2, 'dy': -3}, 'torso': {'rot': -6, 'dy': -2}, 'front_arm': {'rot': 5}, 'back_arm': {'rot': -6}}, None),
                ({'front_arm': {'rot': 30, 'dx': -14, 'dy': -4}, 'back_arm': {'rot': -10}, 'torso': {'rot': -10, 'dx': -5}, 'head': {'rot': -5}, 'front_leg': {'rot': 14, 'dx': -5}, 'back_leg': {'rot': -16, 'dx': 5}}, lambda ax, ay: vfx_muzzle(ax - 74, ay - 80, 18)),
                ({'front_arm': {'rot': 18, 'dx': -6, 'dy': -2}, 'back_arm': {'rot': -16}, 'torso': {'dx': 9, 'rot': 12, 'dy': 3}, 'head': {'dx': 6, 'rot': 8}, 'front_leg': {'rot': 8}, 'back_leg': {'rot': -10}}, lambda ax, ay: vfx_spark_burst(ax + 6, ay - 64, 10)),
                ({'front_arm': {'rot': 10, 'dx': -3}, 'torso': {'dx': 2, 'rot': 3}, 'back_arm': {'rot': 6}}, None),
                ({'_gy': -10, 'torso': {'rot': -16, 'dy': -2}, 'head': {'rot': -10}, 'front_leg': {'rot': -24, 'dx': 4}, 'back_leg': {'rot': -10, 'dx': 8}, 'front_arm': {'rot': 22, 'dx': -5}, 'back_arm': {'rot': -18}}, lambda ax, ay: vfx_thruster(ax - 10, ay - 16, 98, 28, 11, 'rgba(255,140,60,0.85)') + vfx_thruster(ax + 12, ay - 16, 98, 22, 10, 'rgba(255,100,60,0.75)')),
                ({'_gy': -14, 'torso': {'rot': -10, 'dy': -4}, 'head': {'rot': -5}, 'front_leg': {'rot': -12, 'dx': 6}, 'back_leg': {'rot': -26, 'dx': 2}, 'front_arm': {'rot': 10, 'dx': -2}, 'back_arm': {'rot': -28}}, lambda ax, ay: vfx_thruster(ax - 10, ay - 18, 98, 36, 13, 'rgba(255,170,65,0.9)') + vfx_smoke_puff(ax + 14, ay - 76, 10, 0.36)),
            ]
        else:
            # 13-frame layout matching zaku_red_sheet.webp
            poses = [
                ({'_gy': -6, 'torso': {'rot': -5}, 'front_leg': {'rot': 12}, 'back_leg': {'rot': -12}, 'front_arm': {'rot': -8}}, lambda ax, ay: vfx_thruster(ax, ay - 14, 90, 28, 15, 'rgba(255,89,100,0.88)')),
                ({'_gy': -12, 'torso': {'dy': -3, 'rot': -8}, 'front_leg': {'rot': 4}, 'back_leg': {'rot': -4}, 'front_arm': {'rot': 6}, 'back_arm': {'rot': -10}}, lambda ax, ay: vfx_spark_burst(ax + 12, ay - 78, 11)),
                ({'_gy': -15, 'torso': {'dy': -5, 'rot': -6}, 'front_leg': {'rot': -14}, 'back_leg': {'rot': 14}, 'front_arm': {'rot': 12}, 'back_arm': {'rot': -14}}, lambda ax, ay: vfx_eye_flicker(ax - 14, ay - 134, 'rgba(255,82,110,0.9)')),
                ({'_gy': -9, 'torso': {'dy': -1, 'rot': -4}, 'front_leg': {'rot': -4}, 'back_leg': {'rot': 4}, 'front_arm': {'rot': -4}}, lambda ax, ay: vfx_smoke_puff(ax + 16, ay - 96, 11, 0.42)),
                ({'_gy': -10, 'torso': {'rot': -26}, 'head': {'rot': -13}, 'front_leg': {'rot': -28}, 'back_leg': {'rot': -32}, 'front_arm': {'rot': 26, 'dx': -8}, 'back_arm': {'rot': -24}}, lambda ax, ay: vfx_thruster(ax + 34, ay - 80, 12, 54, 17, 'rgba(255,89,100,0.9)')),
                ({'_gy': -14, 'torso': {'rot': -30}, 'head': {'rot': -15}, 'front_leg': {'rot': -32}, 'back_leg': {'rot': -36}, 'front_arm': {'rot': 32, 'dx': -10}, 'back_arm': {'rot': -28}}, lambda ax, ay: vfx_thruster(ax + 36, ay - 82, 8, 66, 20, 'rgba(255,190,85,0.92)') + vfx_spark_burst(ax + 12, ay - 82, 10)),
                ({'_gy': -10, 'torso': {'rot': -22}, 'front_leg': {'rot': -22}, 'back_leg': {'rot': -24}, 'front_arm': {'rot': 18}}, lambda ax, ay: vfx_thruster(ax + 32, ay - 78, 12, 46, 15, 'rgba(255,89,100,0.85)')),
                ({'_gy': -8, 'back_arm': {'rot': -50, 'dy': -12}, 'front_arm': {'rot': 30, 'dx': -12}}, None),
                ({'_gy': -8, 'back_arm': {'rot': -56, 'dy': -14}, 'front_arm': {'rot': 34, 'dx': -14}, 'torso': {'dx': 7, 'rot': 8}}, lambda ax, ay: vfx_muzzle(ax - 86, ay - 96, 20, 'rgba(255,89,100,0.92)')),
                ({'_gy': -12, 'back_arm': {'rot': -44, 'dy': -10}, 'front_arm': {'rot': 22, 'dx': -6}}, lambda ax, ay: vfx_spark_burst(ax + 10, ay - 78, 11)),
                ({'_gy': -8, 'back_arm': {'rot': -30, 'dy': -8}, 'front_arm': {'rot': 32, 'dx': -12}, 'torso': {'dx': 7, 'rot': 8}}, lambda ax, ay: vfx_muzzle(ax - 84, ay - 96, 18, 'rgba(255,190,85,0.9)')),
                ({'torso': {'rot': 14, 'dx': 8}, 'front_arm': {'rot': -24}, 'back_arm': {'rot': 28}}, lambda ax, ay: vfx_smoke_puff(ax + 16, ay - 92, 12, 0.44)),
                ({'torso': {'rot': 8, 'dx': 4}, 'front_arm': {'rot': -12}, 'back_arm': {'rot': 16}}, None),
            ]
        fps = []
        for idx, (pose, vfx) in enumerate(poses):
            fp = td / f'f_{idx:02d}.png'
            render_pose_frame(parts, pose, fp, cw, ch, 8, vfx)
            fps.append(fp)
        save_sheet(fps, SHEETS / out_name, quality=86)


def build_damaged_zaku_white_sheet():
    src = ASSETS / 'zaku_white_damaged.webp'
    w0, h0 = get_size(src)
    target_h = 164
    W, H = int(round(w0 * target_h / h0)), target_h
    cw, ch = 208, 208
    with tempfile.TemporaryDirectory() as tmp:
        td = Path(tmp)
        sp = td / 's.png'
        run_magick([str(src), '-resize', f'{W}x{H}!', 'PNG32:' + str(sp)])
        specs = [
            ('cape_backpack', box_poly(0.72, 0.28, 0.98, 0.66), (0.76, 0.40)),
            ('back_arm',      box_poly(0.62, 0.20, 1.00, 0.70), (0.72, 0.35)),
            ('back_leg',      box_poly(0.54, 0.66, 0.92, 1.00), (0.68, 0.71)),
            ('torso',         box_poly(0.32, 0.44, 0.76, 0.78), (0.54, 0.61)),
            ('front_leg',     box_poly(0.24, 0.66, 0.58, 1.00), (0.41, 0.71)),
            ('head',          box_poly(0.26, 0.00, 0.84, 0.54), (0.55, 0.46)),
            ('front_arm',     box_poly(0.00, 0.22, 0.44, 0.70), (0.34, 0.42)),
        ]
        parts = [build_part_with_poly(sp, W, H, poly, piv, td, name) for name, poly, piv in specs]
        # 9-frame layout matching zaku_white_sheet.webp
        poses = [
            ({'torso': {'rot': -4, 'dy': 3}}, lambda ax, ay: vfx_spark_burst(ax + 12, ay - 68, 9)),
            ({'torso': {'dy': 8, 'rot': -9}, 'front_arm': {'rot': 14, 'dx': -4}, 'front_leg': {'rot': 12, 'dx': -4}, 'back_leg': {'rot': -12, 'dx': 4}}, lambda ax, ay: vfx_smoke_puff(ax + 12, ay - 88, 10, 0.4)),
            ({'front_leg': {'rot': 22, 'dx': -9, 'dy': -2}, 'back_leg': {'rot': -22, 'dx': 9, 'dy': 2}, 'torso': {'rot': -10, 'dy': 6}, 'head': {'rot': -6}, 'front_arm': {'rot': -16}, 'back_arm': {'rot': 16}}, lambda ax, ay: vfx_spark_burst(ax + 10, ay - 66, 9)),
            ({'front_leg': {'rot': 8, 'dx': -3, 'dy': -3}, 'back_leg': {'rot': -8, 'dx': 3}, 'torso': {'rot': -5, 'dy': -3}, 'front_arm': {'rot': -6}, 'back_arm': {'rot': 6}}, None),
            ({'front_leg': {'rot': -22, 'dx': 9, 'dy': 2}, 'back_leg': {'rot': 22, 'dx': -9, 'dy': -2}, 'torso': {'rot': -10, 'dy': 6}, 'head': {'rot': -6}, 'front_arm': {'rot': 16}, 'back_arm': {'rot': -16}}, lambda ax, ay: vfx_smoke_puff(ax + 12, ay - 86, 10, 0.36)),
            ({'front_leg': {'rot': -8, 'dx': 3}, 'back_leg': {'rot': 8, 'dx': -3, 'dy': -3}, 'torso': {'rot': -5, 'dy': -3}, 'front_arm': {'rot': 6}, 'back_arm': {'rot': -6}}, None),
            ({'front_arm': {'rot': -38, 'dx': 8, 'dy': -14}, 'back_arm': {'rot': 14}, 'torso': {'rot': 14, 'dx': 6}, 'head': {'rot': 8}, 'front_leg': {'rot': 14, 'dx': -4}, 'back_leg': {'rot': -14, 'dx': 4}}, lambda ax, ay: vfx_muzzle(ax - 22, ay - 142, 13, 'rgba(56,189,248,0.88)')),
            ({'front_arm': {'rot': 58, 'dx': -14, 'dy': -4}, 'back_arm': {'rot': -20}, 'torso': {'rot': -18, 'dx': -8, 'dy': 5}, 'head': {'rot': -10}, 'front_leg': {'rot': 22, 'dx': -6}, 'back_leg': {'rot': -22, 'dx': 6}}, lambda ax, ay: vfx_spark_burst(ax + 10, ay - 66, 11)),
            ({'front_arm': {'rot': 28, 'dx': -6, 'dy': 2}, 'torso': {'rot': -8, 'dx': -4}, 'front_leg': {'rot': 12}, 'back_leg': {'rot': -12}}, None),
        ]
        fps = []
        for idx, (pose, vfx) in enumerate(poses):
            fp = td / f'f_{idx:02d}.png'
            render_pose_frame(parts, pose, fp, cw, ch, 8, vfx)
            fps.append(fp)
        save_sheet(fps, SHEETS / 'zaku_white_damaged_sheet.webp', quality=86)


def build_damaged_acguy_sheet():
    src = ASSETS / 'acguy_damaged.webp'
    w0, h0 = get_size(src)
    target_h = 142
    W, H = int(round(w0 * target_h / h0)), target_h
    cw, ch = 192, 192
    with tempfile.TemporaryDirectory() as tmp:
        td = Path(tmp)
        sp = td / 's.png'
        run_magick([str(src), '-resize', f'{W}x{H}!', 'PNG32:' + str(sp)])
        specs = [
            ('cape_backpack', box_poly(0.64, 0.26, 0.90, 0.60), (0.70, 0.38)),
            ('back_arm',      box_poly(0.68, 0.32, 1.00, 0.70), (0.76, 0.43)),
            ('back_leg',      box_poly(0.52, 0.58, 0.94, 1.00), (0.70, 0.65)),
            ('torso',         box_poly(0.24, 0.32, 0.78, 0.74), (0.51, 0.53)),
            ('front_leg',     box_poly(0.08, 0.58, 0.50, 1.00), (0.30, 0.65)),
            ('head',          box_poly(0.20, 0.00, 0.82, 0.44), (0.51, 0.36)),
            ('front_arm',     box_poly(0.00, 0.32, 0.30, 0.70), (0.23, 0.43)),
        ]
        parts = [build_part_with_poly(sp, W, H, poly, piv, td, name) for name, poly, piv in specs]
        # 10-frame layout matching acguy_sheet.webp
        poses = [
            ({'torso': {'rot': -4, 'dy': 2}}, lambda ax, ay: vfx_smoke_puff(ax + 12, ay - 122, 9, 0.42)),
            ({'_gy': 10, 'torso': {'dy': 9, 'sy': 0.82, 'sx': 1.08}, 'head': {'dy': 10, 'sy': 0.86}, 'front_leg': {'rot': 18, 'sy': 0.82}, 'back_leg': {'rot': -18, 'sy': 0.82}, 'front_arm': {'rot': -24, 'dx': 6}, 'back_arm': {'rot': 24, 'dx': 6}}, lambda ax, ay: vfx_spark_burst(ax + 18, ay - 110, 9, 'rgba(255,95,120,0.92)')),
            ({'_gy': -12, 'torso': {'rot': -12, 'sy': 1.12, 'sx': 0.92}, 'head': {'rot': -8, 'dy': -5}, 'front_leg': {'rot': -20, 'dy': -4}, 'back_leg': {'rot': -24, 'dy': -2}, 'front_arm': {'rot': 28, 'dx': -6, 'dy': -6}, 'back_arm': {'rot': -24, 'dy': -5}}, None),
            ({'_gy': -14, 'torso': {'rot': 10, 'sy': 1.06}, 'head': {'rot': 6, 'dy': -4}, 'front_leg': {'rot': 24, 'dy': -8}, 'back_leg': {'rot': 20, 'dy': -8}, 'front_arm': {'rot': 16, 'dx': -4}, 'back_arm': {'rot': -18}}, lambda ax, ay: vfx_spark_burst(ax + 16, ay - 48, 8)),
            ({'front_leg': {'rot': 22, 'dx': -7}, 'back_leg': {'rot': -22, 'dx': 7}, 'torso': {'rot': -12, 'dy': 5}, 'head': {'rot': -8}, 'front_arm': {'rot': -20}, 'back_arm': {'rot': 20}}, lambda ax, ay: vfx_smoke_puff(ax + 10, ay - 122, 10, 0.36)),
            ({'front_leg': {'rot': 6}, 'back_leg': {'rot': -6}, 'torso': {'rot': -2, 'dy': -2}, 'front_arm': {'rot': -6}, 'back_arm': {'rot': 6}}, None),
            ({'front_leg': {'rot': -22, 'dx': 7}, 'back_leg': {'rot': 22, 'dx': -7}, 'torso': {'rot': 11, 'dy': 5}, 'head': {'rot': 6}, 'front_arm': {'rot': 20}, 'back_arm': {'rot': -20}}, lambda ax, ay: vfx_spark_burst(ax + 16, ay - 112, 9)),
            ({'front_leg': {'rot': -6}, 'back_leg': {'rot': 6}, 'torso': {'rot': -2, 'dy': -2}, 'front_arm': {'rot': 6}, 'back_arm': {'rot': -6}}, None),
            ({'front_arm': {'rot': 30, 'dx': -10, 'dy': -4}, 'back_arm': {'rot': -24, 'dx': -6}, 'torso': {'dx': 9, 'rot': 10}, 'head': {'dx': 4}}, lambda ax, ay: vfx_muzzle(ax - 70, ay - 76, 17, 'rgba(255,115,60,0.92)')),
            ({'front_arm': {'rot': 14, 'dx': -4}, 'torso': {'dx': 3, 'rot': 4}}, lambda ax, ay: vfx_smoke_puff(ax - 56, ay - 74, 11, 0.42)),
        ]
        fps = []
        for idx, (pose, vfx) in enumerate(poses):
            fp = td / f'f_{idx:02d}.png'
            render_pose_frame(parts, pose, fp, cw, ch, 8, vfx)
            fps.append(fp)
        save_sheet(fps, SHEETS / 'acguy_damaged_sheet.webp', quality=86)


def build_damaged_rx78_sheet():
    src = ASSETS / 'rx78_damaged.webp'
    w0, h0 = get_size(src)
    target_h = 198
    W, H = int(round(w0 * target_h / h0)), target_h
    cw, ch = 256, 256
    with tempfile.TemporaryDirectory() as tmp:
        td = Path(tmp)
        sp = td / 's.png'
        run_magick([str(src), '-resize', f'{W}x{H}!', 'PNG32:' + str(sp)])
        specs = [
            ('cape_backpack', box_poly(0.68, 0.30, 0.92, 0.64), (0.73, 0.40)),
            ('back_arm',      box_poly(0.52, 0.32, 1.00, 0.90), (0.67, 0.48)),
            ('back_leg',      box_poly(0.50, 0.66, 0.84, 1.00), (0.64, 0.71)),
            ('torso',         box_poly(0.30, 0.46, 0.70, 0.78), (0.50, 0.62)),
            ('front_leg',     box_poly(0.16, 0.66, 0.56, 1.00), (0.37, 0.71)),
            ('head',          box_poly(0.20, 0.00, 0.80, 0.54), (0.50, 0.45)),
            ('front_arm',     box_poly(0.00, 0.14, 0.40, 0.74), (0.31, 0.49)),
        ]
        parts = [build_part_with_poly(sp, W, H, poly, piv, td, name) for name, poly, piv in specs]
        # 13-frame layout matching rx78_sheet.webp
        poses = [
            ({'torso': {'rot': -4, 'dy': 2}, 'front_leg': {'rot': 6}, 'back_leg': {'rot': -6}}, lambda ax, ay: vfx_spark_burst(ax + 12, ay - 88, 10, 'rgba(255,145,55,0.92)')),
            ({'torso': {'dy': -2, 'rot': -7}, 'head': {'dy': -2}, 'front_arm': {'rot': -8}, 'back_arm': {'rot': 8}}, lambda ax, ay: vfx_smoke_puff(ax + 12, ay - 96, 11, 0.4)),
            ({'torso': {'dy': -4, 'rot': -8}, 'head': {'dy': -3}, 'front_arm': {'rot': -12}, 'back_arm': {'rot': 12}}, lambda ax, ay: vfx_eye_flicker(ax - 14, ay - 134, 'rgba(255,214,82,0.92)')),
            ({'torso': {'dy': 1, 'rot': -5}, 'head': {'dy': 1}, 'front_arm': {'rot': -4}}, lambda ax, ay: vfx_spark_burst(ax + 14, ay - 86, 9, 'rgba(125,249,255,0.9)')),
            ({'torso': {'rot': -24, 'dx': -6}, 'head': {'rot': -12}, 'front_leg': {'rot': 26, 'dx': -6}, 'back_leg': {'rot': -28, 'dx': 6}, 'back_arm': {'rot': 22, 'dx': -16}, 'front_arm': {'rot': -26}}, None),
            ({'torso': {'rot': -28, 'dx': -10}, 'head': {'rot': -14}, 'front_leg': {'rot': 32, 'dx': -8}, 'back_leg': {'rot': -34, 'dx': 8}, 'back_arm': {'rot': 26, 'dx': -22}, 'front_arm': {'rot': -32}}, lambda ax, ay: vfx_thruster(ax + 46, ay - 88, 10, 52, 17, 'rgba(255,89,100,0.9)')),
            ({'torso': {'rot': -18, 'dx': -4}, 'front_leg': {'rot': 18}, 'back_leg': {'rot': -20}, 'back_arm': {'rot': 14, 'dx': -12}, 'front_arm': {'rot': -16}}, lambda ax, ay: vfx_smoke_puff(ax + 18, ay - 92, 12, 0.38)),
            ({'torso': {'rot': 12, 'dx': 6}, 'head': {'rot': 6}, 'front_arm': {'rot': -64, 'dx': 10, 'dy': -14}, 'front_leg': {'rot': 14}, 'back_leg': {'rot': -12}}, None),
            ({'torso': {'rot': -22, 'dx': -8, 'dy': 5}, 'head': {'rot': -12}, 'front_arm': {'rot': 90, 'dx': -18, 'dy': -6}, 'front_leg': {'rot': 26, 'dx': -6}, 'back_leg': {'rot': -24, 'dx': 6}}, lambda ax, ay: vfx_spark_burst(ax + 14, ay - 88, 12)),
            ({'torso': {'rot': -15, 'dx': -4}, 'head': {'rot': -8}, 'front_arm': {'rot': 102, 'dx': -16, 'dy': -4}, 'front_leg': {'rot': 20}, 'back_leg': {'rot': -18}}, None),
            ({'torso': {'rot': -5}, 'front_arm': {'rot': 38, 'dx': -4}}, lambda ax, ay: vfx_smoke_puff(ax + 16, ay - 96, 11, 0.36)),
            ({'torso': {'rot': 8}, 'back_arm': {'rot': 24, 'dx': -34, 'dy': -6}, 'front_arm': {'rot': -20}}, lambda ax, ay: vfx_spark_burst(ax + 10, ay - 84, 10)),
            ({'torso': {'rot': 10}, 'back_arm': {'rot': 28, 'dx': -40, 'dy': -8}, 'front_arm': {'rot': -24}}, None),
        ]
        fps = []
        for idx, (pose, vfx) in enumerate(poses):
            fp = td / f'f_{idx:02d}.png'
            render_pose_frame(parts, pose, fp, cw, ch, 8, vfx)
            fps.append(fp)
        save_sheet(fps, SHEETS / 'rx78_damaged_sheet.webp', quality=86)


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if mode in ('all', 'cutouts'):
        cut_all_sources()
        make_cutout_check()
    if mode in ('all', 'sheets'):
        build_damaged_hero_sheet()
        build_damaged_awakened_sheet()
        build_damaged_zaku_std_sheet('zaku_green_damaged.webp', 'zaku_green_damaged_sheet.webp', target_h=150, cw=192, ch=192, is_boss=False)
        build_damaged_zaku_std_sheet('zaku_red_damaged.webp', 'zaku_red_damaged_sheet.webp', target_h=186, cw=240, ch=240, is_boss=True)
        build_damaged_zaku_white_sheet()
        build_damaged_acguy_sheet()
        build_damaged_rx78_sheet()


if __name__ == '__main__':
    main()
