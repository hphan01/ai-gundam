#!/usr/bin/env python3
"""
Articulated Multi-Frame Sprite Sheet Builder for Gundam: Dual Override.
Decomposes each base left-facing RGBA cutout into 7 articulated part layers
with soft-edge interior alpha feathering, joint-overlap padding, explicit
(pivotX, pivotY) rotation, painter's Z-order composition, and procedural VFX.
"""
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops

ROOT = Path('/home/antigravity/gundam-dual-override')
ASSETS = ROOT / 'assets'
SHEETS = ASSETS / 'sheets'
SHEETS.mkdir(parents=True, exist_ok=True)


# Normalized part bounding boxes [x0, y0, x1, y1] and part-local pivot [px, py]
PART_SPECS = {
    'gundam_hero': {
        'cape_backpack': ([0.72, 0.46, 1.00, 0.84], [0.15, 0.20]),
        'back_arm':      ([0.58, 0.34, 0.96, 0.76], [0.22, 0.25]),
        'back_leg':      ([0.52, 0.68, 0.88, 1.00], [0.38, 0.14]),
        'torso':         ([0.28, 0.48, 0.74, 0.80], [0.50, 0.50]),
        'front_leg':     ([0.26, 0.68, 0.58, 1.00], [0.52, 0.14]),
        'head':          ([0.15, 0.00, 0.86, 0.55], [0.52, 0.84]),
        'front_arm':     ([0.00, 0.48, 0.38, 0.92], [0.76, 0.22]),
    },
    'zaku_std': {
        'cape_backpack': ([0.72, 0.28, 0.98, 0.66], [0.20, 0.30]),
        'back_arm':      ([0.62, 0.20, 1.00, 0.70], [0.25, 0.30]),
        'back_leg':      ([0.54, 0.66, 0.92, 1.00], [0.40, 0.15]),
        'torso':         ([0.32, 0.44, 0.76, 0.78], [0.50, 0.50]),
        'front_leg':     ([0.24, 0.66, 0.58, 1.00], [0.50, 0.15]),
        'head':          ([0.26, 0.00, 0.84, 0.54], [0.50, 0.84]),
        'front_arm':     ([0.00, 0.22, 0.44, 0.70], [0.76, 0.42]),
    },
    'zaku_white': {
        'cape_backpack': ([0.72, 0.28, 0.98, 0.64], [0.20, 0.30]),
        'back_arm':      ([0.66, 0.26, 1.00, 0.76], [0.25, 0.28]),
        'back_leg':      ([0.54, 0.66, 0.90, 1.00], [0.40, 0.15]),
        'torso':         ([0.32, 0.44, 0.76, 0.78], [0.50, 0.50]),
        'front_leg':     ([0.24, 0.66, 0.58, 1.00], [0.50, 0.15]),
        'head':          ([0.30, 0.00, 0.78, 0.52], [0.50, 0.84]),
        'front_arm':     ([0.00, 0.04, 0.44, 0.74], [0.78, 0.56]),
    },
    'acguy': {
        'cape_backpack': ([0.64, 0.26, 0.90, 0.60], [0.25, 0.35]),
        'back_arm':      ([0.68, 0.32, 1.00, 0.70], [0.25, 0.28]),
        'back_leg':      ([0.52, 0.58, 0.94, 1.00], [0.42, 0.18]),
        'torso':         ([0.24, 0.32, 0.78, 0.74], [0.50, 0.50]),
        'front_leg':     ([0.08, 0.58, 0.50, 1.00], [0.52, 0.18]),
        'head':          ([0.20, 0.00, 0.82, 0.44], [0.50, 0.82]),
        'front_arm':     ([0.00, 0.32, 0.30, 0.70], [0.76, 0.28]),
    },
    'rx78_boss': {
        'cape_backpack': ([0.68, 0.30, 0.92, 0.64], [0.20, 0.30]),
        'back_arm':      ([0.52, 0.32, 1.00, 0.90], [0.32, 0.28]),
        'back_leg':      ([0.50, 0.66, 0.84, 1.00], [0.42, 0.15]),
        'torso':         ([0.30, 0.46, 0.70, 0.78], [0.50, 0.50]),
        'front_leg':     ([0.16, 0.66, 0.56, 1.00], [0.52, 0.15]),
        'head':          ([0.20, 0.00, 0.80, 0.54], [0.50, 0.84]),
        'front_arm':     ([0.00, 0.14, 0.40, 0.74], [0.78, 0.58]),
    },
}

Z_ORDER = [
    'cape_backpack',
    'back_arm',
    'back_leg',
    'torso',
    'front_leg',
    'head',
    'front_arm',
]


def extract_parts(img: Image.Image, spec_key: str, target_h: float):
    """
    Scale base cutout so its height matches target_h (leaving room inside cell),
    then extract 7 RGBA part layers with soft interior feathering and pivot coords.
    """
    W0, H0 = img.size
    scale = target_h / H0
    W = int(round(W0 * scale))
    H = int(round(H0 * scale))
    scaled = img.resize((W, H), Image.Resampling.LANCZOS)

    parts = {}
    spec = PART_SPECS[spec_key]
    for name in Z_ORDER:
        box_norm, piv_norm = spec[name]
        x0 = max(0, int(round(box_norm[0] * W)))
        y0 = max(0, int(round(box_norm[1] * H)))
        x1 = min(W, int(round(box_norm[2] * W)))
        y1 = min(H, int(round(box_norm[3] * H)))
        pw = max(1, x1 - x0)
        ph = max(1, y1 - y0)

        crop = scaled.crop((x0, y0, x1, y1)).copy()

        # Soft 1.5px interior feathering on edges that are NOT touching the outer image boundary
        mask = Image.new('L', (pw, ph), 255)
        draw = ImageDraw.Draw(mask)
        feather = 3
        if x0 > 0:
            draw.rectangle([0, 0, feather, ph], fill=140)
        if x1 < W:
            draw.rectangle([pw - feather - 1, 0, pw, ph], fill=140)
        if y0 > 0:
            draw.rectangle([0, 0, pw, feather], fill=140)
        if y1 < H:
            draw.rectangle([0, ph - feather - 1, pw, ph], fill=140)
        mask = mask.filter(ImageFilter.GaussianBlur(1.4))

        r, g, b, a = crop.split()
        new_a = ImageChops.multiply(a, mask)
        crop.putalpha(new_a)

        px = piv_norm[0] * pw
        py = piv_norm[1] * ph
        # Base position of pivot in unposed character space (origin at bottom-center of char)
        base_piv_x = (x0 + px) - W * 0.5
        base_piv_y = (y0 + py) - H

        parts[name] = {
            'img': crop,
            'piv': (px, py),
            'base_piv': (base_piv_x, base_piv_y),
        }
    return parts, W, H


def paste_part(canvas: Image.Image, part, anchor_x: float, anchor_y: float,
               dx: float = 0.0, dy: float = 0.0, rot_cw: float = 0.0,
               sx: float = 1.0, sy: float = 1.0):
    """
    Rotate part around its local pivot by rot_cw degrees (clockwise in screen space)
    and composite onto canvas at (anchor_x + base_piv_x + dx, anchor_y + base_piv_y + dy).
    """
    im = part['img']
    px, py = part['piv']
    bx, by = part['base_piv']

    if sx != 1.0 or sy != 1.0:
        nw = max(1, int(round(im.width * sx)))
        nh = max(1, int(round(im.height * sy)))
        im = im.resize((nw, nh), Image.Resampling.BICUBIC)
        px *= sx
        py *= sy

    if abs(rot_cw) > 0.01:
        # Rotate around center of a padded canvas centered on pivot (px, py)
        rad = math.ceil(math.hypot(im.width, im.height)) + 8
        box = Image.new('RGBA', (rad * 2, rad * 2), (0, 0, 0, 0))
        ox = int(round(rad - px))
        oy = int(round(rad - py))
        box.paste(im, (ox, oy))
        # PIL rotate() is CCW, so -rot_cw gives clockwise screen rotation
        rot_box = box.rotate(-rot_cw, resample=Image.Resampling.BICUBIC, expand=False)
        dst_x = int(round(anchor_x + bx + dx - rad))
        dst_y = int(round(anchor_y + by + dy - rad))
        canvas.alpha_composite(rot_box, (dst_x, dst_y))
    else:
        dst_x = int(round(anchor_x + bx + dx - px))
        dst_y = int(round(anchor_y + by + dy - py))
        canvas.alpha_composite(im, (dst_x, dst_y))


def compose_frame(cell_w: int, cell_h: int, parts: dict, pose: dict,
                  vfx_fn=None) -> Image.Image:
    """
    Compose a single articulated frame with grounded feet at y = cell_h - 8.
    pose maps part_name -> dict(dx, dy, rot, sx, sy) plus optional '_all' offset/lean.
    """
    frame = Image.new('RGBA', (cell_w, cell_h), (0, 0, 0, 0))
    anchor_x = cell_w * 0.5 + pose.get('_gx', 0.0)
    anchor_y = cell_h - 8 + pose.get('_gy', 0.0)

    # Torso offset propagates lightly to connected upper-body parts unless overridden
    t_dx = pose.get('torso', {}).get('dx', 0.0)
    t_dy = pose.get('torso', {}).get('dy', 0.0)

    for name in Z_ORDER:
        p_pose = pose.get(name, {})
        dx = p_pose.get('dx', 0.0)
        dy = p_pose.get('dy', 0.0)
        if name in ('head', 'front_arm', 'back_arm', 'cape_backpack') and 'abs_off' not in p_pose:
            dx += t_dx * 0.85
            dy += t_dy * 0.85
        rot = p_pose.get('rot', 0.0)
        sx = p_pose.get('sx', 1.0)
        sy = p_pose.get('sy', 1.0)
        paste_part(frame, parts[name], anchor_x, anchor_y, dx, dy, rot, sx, sy)

    if vfx_fn is not None:
        vfx_fn(frame, anchor_x, anchor_y)

    return frame


def draw_thruster(frame: Image.Image, x: float, y: float, angle_deg: float,
                  length: float, width: float, color=(59, 240, 194, 225)):
    """Draw a crisp cel-shaded thruster cone pointing at angle_deg (0 = right, 90 = down)."""
    overlay = Image.new('RGBA', frame.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    rad = math.radians(angle_deg)
    ca, sa = math.cos(rad), math.sin(rad)
    px, py = -sa, ca
    p0 = (x + px * width * 0.5, y + py * width * 0.5)
    p1 = (x + ca * length, y + sa * length)
    p2 = (x - px * width * 0.5, y - py * width * 0.5)
    d.polygon([p0, p1, p2], fill=color)
    # Hot white core
    q0 = (x + px * width * 0.25, y + py * width * 0.25)
    q1 = (x + ca * length * 0.62, y + sa * length * 0.62)
    q2 = (x - px * width * 0.25, y - py * width * 0.25)
    d.polygon([q0, q1, q2], fill=(255, 255, 255, 245))
    frame.alpha_composite(overlay)


def draw_muzzle_glow(frame: Image.Image, x: float, y: float, r: float,
                     color=(88, 245, 203, 220)):
    overlay = Image.new('RGBA', frame.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    d.ellipse([x - r, y - r, x + r, y + r], fill=color)
    r2 = r * 0.5
    d.ellipse([x - r2, y - r2, x + r2, y + r2], fill=(255, 255, 255, 250))
    # 4-point star flare
    d.polygon([(x - r * 1.5, y), (x, y - r * 0.3), (x + r * 1.5, y), (x, y + r * 0.3)], fill=(255, 255, 255, 230))
    d.polygon([(x, y - r * 1.5), (x + r * 0.3, y), (x, y + r * 1.5), (x - r * 0.3, y)], fill=(255, 255, 255, 230))
    frame.alpha_composite(overlay)


def draw_slash_arc(frame: Image.Image, cx: float, cy: float, r: float,
                   outer_col=(43, 224, 166, 225), inner_col=(255, 245, 170, 245)):
    overlay = Image.new('RGBA', frame.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    # Left-facing crescent arc spanning top-left to bottom-left
    bbox = [cx - r, cy - r, cx + r, cy + r]
    d.arc(bbox, start=125, end=250, fill=outer_col, width=18)
    bbox2 = [cx - r + 4, cy - r + 4, cx + r - 4, cy + r - 4]
    d.arc(bbox2, start=132, end=242, fill=inner_col, width=7)
    frame.alpha_composite(overlay)


def draw_eye_glint(frame: Image.Image, x: float, y: float, col=(88, 245, 203, 240)):
    overlay = Image.new('RGBA', frame.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    d.polygon([(x - 12, y), (x, y - 3), (x + 12, y), (x, y + 3)], fill=col)
    d.polygon([(x, y - 10), (x + 3, y), (x, y + 10), (x - 3, y)], fill=(255, 255, 255, 245))
    frame.alpha_composite(overlay)


# =====================================================================
# 1. HERO GUNDAM SHEET (256x256, 21 frames -> 5376x256)
# =====================================================================
def build_hero_sheet():
    im = Image.open(ASSETS / 'gundam_hero.webp').convert('RGBA')
    parts, _, _ = extract_parts(im, 'gundam_hero', target_h=196)
    cw, ch = 256, 256

    # Note: Character faces LEFT (-X).
    # For legs/arms hanging down: +rot_cw swings bottom FORWARD (-X); -rot_cw swings bottom BACK (+X).
    # For torso/head upright: -rot_cw leans top FORWARD (-X); +rot_cw leans BACK (+X).
    # For cape hanging down-right: -rot_cw lifts cape UP-RIGHT (+X, -Y) streaming behind!
    poses = [
        # 0..3 Idle
        ({}, lambda f, ax, ay: None),
        ({'torso': {'dy': -2}, 'head': {'dy': -1}, 'cape_backpack': {'rot': -4}, 'front_arm': {'dy': -1}}, None),
        ({'torso': {'dy': -3}, 'head': {'dy': -2}, 'cape_backpack': {'rot': -7}},
         lambda f, ax, ay: draw_eye_glint(f, ax - 18, ay - 128, (255, 224, 102, 245))),
        ({'torso': {'dy': -1}, 'head': {'dy': -1}, 'cape_backpack': {'rot': -3}}, None),

        # 4..9 Run (6 frames)
        ({'front_leg': {'rot': 28, 'dx': -4}, 'back_leg': {'rot': -24, 'dx': 4},
          'torso': {'rot': -10, 'dy': 2}, 'head': {'rot': -6},
          'front_arm': {'rot': -18}, 'back_arm': {'rot': 22}, 'cape_backpack': {'rot': -16}}, None),
        ({'front_leg': {'rot': 8}, 'back_leg': {'rot': -8},
          'torso': {'rot': -12, 'dy': 5}, 'head': {'rot': -8},
          'front_arm': {'rot': -6}, 'back_arm': {'rot': 10}, 'cape_backpack': {'rot': -22}}, None),
        ({'front_leg': {'rot': -20, 'dx': 3}, 'back_leg': {'rot': 18, 'dx': -3},
          'torso': {'rot': -8, 'dy': -4}, 'head': {'rot': -5},
          'front_arm': {'rot': 14}, 'back_arm': {'rot': -18}, 'cape_backpack': {'rot': -15}}, None),
        ({'front_leg': {'rot': -26, 'dx': 4}, 'back_leg': {'rot': 26, 'dx': -4},
          'torso': {'rot': -10, 'dy': 2}, 'head': {'rot': -6},
          'front_arm': {'rot': 18}, 'back_arm': {'rot': -22}, 'cape_backpack': {'rot': -18}}, None),
        ({'front_leg': {'rot': -6}, 'back_leg': {'rot': 6},
          'torso': {'rot': -12, 'dy': 5}, 'head': {'rot': -8},
          'front_arm': {'rot': 8}, 'back_arm': {'rot': -8}, 'cape_backpack': {'rot': -24}}, None),
        ({'front_leg': {'rot': 20, 'dx': -3}, 'back_leg': {'rot': -20, 'dx': 3},
          'torso': {'rot': -8, 'dy': -4}, 'head': {'rot': -5},
          'front_arm': {'rot': -14}, 'back_arm': {'rot': 18}, 'cape_backpack': {'rot': -15}}, None),

        # 10..12 Jump / Fall (3 frames)
        ({'torso': {'rot': -6, 'dy': -6}, 'front_leg': {'rot': 24, 'dy': -8}, 'back_leg': {'rot': -12, 'dy': -4},
          'front_arm': {'rot': -12}, 'cape_backpack': {'rot': -28}},
         lambda f, ax, ay: draw_thruster(f, ax + 18, ay - 22, 65, 34, 14)),
        ({'torso': {'rot': 0, 'dy': -8}, 'front_leg': {'rot': 18, 'dy': -10}, 'back_leg': {'rot': 10, 'dy': -8},
          'front_arm': {'rot': 10}, 'cape_backpack': {'rot': -36}}, None),
        ({'torso': {'rot': 6, 'dy': -4}, 'front_leg': {'rot': -10}, 'back_leg': {'rot': 6},
          'front_arm': {'rot': -16}, 'cape_backpack': {'rot': -42}}, None),

        # 13..14 Slide (2 frames)
        ({'_gy': 22, 'torso': {'rot': -22, 'dy': 6}, 'head': {'rot': -14, 'dy': 4},
          'front_leg': {'rot': 62, 'dx': -10, 'dy': -4}, 'back_leg': {'rot': -32, 'dx': 10, 'dy': -6},
          'front_arm': {'rot': 34, 'dx': -6}, 'back_arm': {'rot': -24}, 'cape_backpack': {'rot': -48}},
         lambda f, ax, ay: draw_thruster(f, ax + 48, ay - 52, 8, 52, 16)),
        ({'_gy': 20, 'torso': {'rot': -20, 'dy': 4}, 'head': {'rot': -12, 'dy': 3},
          'front_leg': {'rot': 64, 'dx': -12, 'dy': -4}, 'back_leg': {'rot': -34, 'dx': 12, 'dy': -6},
          'front_arm': {'rot': 36, 'dx': -6}, 'back_arm': {'rot': -26}, 'cape_backpack': {'rot': -52}},
         lambda f, ax, ay: draw_thruster(f, ax + 48, ay - 52, 4, 64, 18, (255, 209, 102, 230))),

        # 15..16 Shoot / Charge (2 frames)
        ({'torso': {'dx': 4, 'rot': 4}, 'head': {'dx': 3, 'rot': 2},
          'front_arm': {'rot': 52, 'dx': -8, 'dy': -6}, 'back_arm': {'rot': -10}, 'cape_backpack': {'rot': -12}},
         lambda f, ax, ay: draw_muzzle_glow(f, ax - 84, ay - 92, 18)),
        ({'torso': {'dx': 1, 'rot': 2}, 'front_arm': {'rot': 34, 'dx': -4, 'dy': -3}, 'cape_backpack': {'rot': -6}},
         lambda f, ax, ay: draw_muzzle_glow(f, ax - 76, ay - 86, 10)),

        # 17..20 Katana Slash (4 frames)
        ({'torso': {'rot': 12, 'dx': 4}, 'head': {'rot': 6},
          'front_arm': {'rot': -65, 'dx': 8, 'dy': -14}, 'front_leg': {'rot': 14}, 'cape_backpack': {'rot': 10}}, None),
        ({'torso': {'rot': -18, 'dx': -6, 'dy': 4}, 'head': {'rot': -10},
          'front_arm': {'rot': 88, 'dx': -14, 'dy': -10}, 'front_leg': {'rot': 26, 'dx': -6}, 'back_leg': {'rot': -20},
          'cape_backpack': {'rot': -26}},
         lambda f, ax, ay: draw_slash_arc(f, ax - 32, ay - 88, 76)),
        ({'torso': {'rot': -14, 'dx': -4}, 'head': {'rot': -8},
          'front_arm': {'rot': 102, 'dx': -14, 'dy': -6}, 'front_leg': {'rot': 22, 'dx': -4}, 'back_leg': {'rot': -16},
          'cape_backpack': {'rot': -35}},
         lambda f, ax, ay: draw_slash_arc(f, ax - 36, ay - 86, 82, (43, 224, 166, 150), (255, 255, 255, 190))),
        ({'torso': {'rot': -4}, 'front_arm': {'rot': 42, 'dx': -4}, 'cape_backpack': {'rot': -14}}, None),
    ]

    sheet = Image.new('RGBA', (cw * len(poses), ch), (0, 0, 0, 0))
    for i, (pose, vfx) in enumerate(poses):
        fr = compose_frame(cw, ch, parts, pose, vfx)
        sheet.paste(fr, (i * cw, 0))
    out = SHEETS / 'hero_sheet.webp'
    sheet.save(out, 'WEBP', lossless=True, quality=95)
    print(f"Saved {out.name}: {sheet.size}, {len(poses)} frames")
    return out, sheet, cw, ch, len(poses)


# =====================================================================
# 2. ZAKU GREEN & GOLD SHEETS (192x192, 11 frames -> 2112x192)
# =====================================================================
def build_zaku_std_sheet(src_name: str, out_name: str):
    im = Image.open(ASSETS / src_name).convert('RGBA')
    parts, _, _ = extract_parts(im, 'zaku_std', target_h=150)
    cw, ch = 192, 192

    poses = [
        # 0..1 Idle / Deep Crouch Guard (F1 crouches for met guard!)
        ({}, None),
        ({'_gy': 16, 'torso': {'dy': 8, 'rot': -10}, 'head': {'dy': 6, 'rot': -4},
          'front_leg': {'rot': 26, 'dx': -6}, 'back_leg': {'rot': -24, 'dx': 6},
          'front_arm': {'rot': 20, 'dx': -4}, 'back_arm': {'rot': -14}}, None),

        # 2..5 Walk / Patrol (4 frames — bold ±24° + ±10px stride, ±5px torso bob, ±18° arm swing)
        ({'front_leg': {'rot': 24, 'dx': -10, 'dy': -2}, 'back_leg': {'rot': -24, 'dx': 10, 'dy': 2},
          'torso': {'rot': -8, 'dy': 5}, 'head': {'rot': -5},
          'front_arm': {'rot': -18}, 'back_arm': {'rot': 20}, 'cape_backpack': {'rot': -10}}, None),
        ({'front_leg': {'rot': 8, 'dx': -3, 'dy': -4}, 'back_leg': {'rot': -8, 'dx': 3, 'dy': 0},
          'torso': {'rot': -4, 'dy': -5}, 'head': {'rot': -2},
          'front_arm': {'rot': -6}, 'back_arm': {'rot': 8}, 'cape_backpack': {'rot': -5}}, None),
        ({'front_leg': {'rot': -24, 'dx': 10, 'dy': 2}, 'back_leg': {'rot': 24, 'dx': -10, 'dy': -2},
          'torso': {'rot': -8, 'dy': 5}, 'head': {'rot': -5},
          'front_arm': {'rot': 18}, 'back_arm': {'rot': -20}, 'cape_backpack': {'rot': -10}}, None),
        ({'front_leg': {'rot': -8, 'dx': 3, 'dy': 0}, 'back_leg': {'rot': 8, 'dx': -3, 'dy': -4},
          'torso': {'rot': -4, 'dy': -5}, 'head': {'rot': -2},
          'front_arm': {'rot': 6}, 'back_arm': {'rot': -8}, 'cape_backpack': {'rot': -5}}, None),

        # 6..8 Attack / Shoot (3 frames — bold rifle thrust +16px forward, -14° recoil + bright muzzle flash)
        ({'front_arm': {'rot': 34, 'dx': -16, 'dy': -4}, 'back_arm': {'rot': -12},
          'torso': {'rot': -8, 'dx': -6}, 'head': {'rot': -4},
          'front_leg': {'rot': 16, 'dx': -6}, 'back_leg': {'rot': -18, 'dx': 6}},
         lambda f, ax, ay: draw_muzzle_glow(f, ax - 78, ay - 82, 22, (255, 209, 102, 240))),
        ({'front_arm': {'rot': 20, 'dx': -8, 'dy': -2}, 'back_arm': {'rot': -18},
          'torso': {'dx': 8, 'rot': 10, 'dy': 2}, 'head': {'dx': 5, 'rot': 6},
          'front_leg': {'rot': 10}, 'back_leg': {'rot': -12}},
         lambda f, ax, ay: draw_muzzle_glow(f, ax - 70, ay - 80, 16, (255, 240, 150, 230))),
        ({'front_arm': {'rot': 12, 'dx': -4}, 'torso': {'dx': 2, 'rot': 2}, 'back_arm': {'rot': 8}}, None),

        # 9..10 Hover / Jet (2 frames — distinct leg kick & thruster pulse)
        ({'_gy': -10, 'torso': {'rot': -14, 'dy': -2}, 'head': {'rot': -8},
          'front_leg': {'rot': -26, 'dx': 4}, 'back_leg': {'rot': -12, 'dx': 8},
          'front_arm': {'rot': 24, 'dx': -6}, 'back_arm': {'rot': -20}, 'cape_backpack': {'rot': -18}},
         lambda f, ax, ay: (draw_thruster(f, ax - 12, ay - 16, 98, 30, 12, (56, 189, 248, 230)),
                            draw_thruster(f, ax + 14, ay - 16, 98, 30, 12, (56, 189, 248, 230)))),
        ({'_gy': -16, 'torso': {'rot': -8, 'dy': -6}, 'head': {'rot': -4},
          'front_leg': {'rot': -14, 'dx': 8}, 'back_leg': {'rot': -30, 'dx': 2},
          'front_arm': {'rot': 10, 'dx': -2}, 'back_arm': {'rot': -32}, 'cape_backpack': {'rot': -26}},
         lambda f, ax, ay: (draw_thruster(f, ax - 12, ay - 20, 98, 42, 15, (56, 189, 248, 245)),
                            draw_thruster(f, ax + 14, ay - 20, 98, 40, 15, (56, 189, 248, 245)))),
    ]

    sheet = Image.new('RGBA', (cw * len(poses), ch), (0, 0, 0, 0))
    for i, (pose, vfx) in enumerate(poses):
        fr = compose_frame(cw, ch, parts, pose, vfx)
        sheet.paste(fr, (i * cw, 0))
    out = SHEETS / out_name
    sheet.save(out, 'WEBP', lossless=True, quality=95)
    print(f"Saved {out.name}: {sheet.size}, {len(poses)} frames")
    return out, sheet, cw, ch, len(poses)


# =====================================================================
# 3. WHITE ZAKU HEAVY SHEET (208x208, 9 frames -> 1872x208)
# =====================================================================
def build_zaku_white_sheet():
    im = Image.open(ASSETS / 'zaku_white.webp').convert('RGBA')
    parts, _, _ = extract_parts(im, 'zaku_white', target_h=164)
    cw, ch = 208, 208

    poses = [
        # 0..1 Idle / Guard
        ({}, None),
        ({'torso': {'dy': 6, 'rot': -6}, 'front_arm': {'rot': 16, 'dx': -4},
          'front_leg': {'rot': 12, 'dx': -4}, 'back_leg': {'rot': -12, 'dx': 4}}, None),

        # 2..5 Heavy Walk (4 frames — bold ±24° + ±10px stride, ±5px torso bob, ±18° axe/arm swing)
        ({'front_leg': {'rot': 24, 'dx': -10, 'dy': -2}, 'back_leg': {'rot': -24, 'dx': 10, 'dy': 2},
          'torso': {'rot': -8, 'dy': 5}, 'head': {'rot': -4},
          'front_arm': {'rot': -18}, 'back_arm': {'rot': 18}, 'cape_backpack': {'rot': -8}}, None),
        ({'front_leg': {'rot': 8, 'dx': -3, 'dy': -4}, 'back_leg': {'rot': -8, 'dx': 3, 'dy': 0},
          'torso': {'rot': -3, 'dy': -5}, 'front_arm': {'rot': -6}, 'back_arm': {'rot': 6}}, None),
        ({'front_leg': {'rot': -24, 'dx': 10, 'dy': 2}, 'back_leg': {'rot': 24, 'dx': -10, 'dy': -2},
          'torso': {'rot': -8, 'dy': 5}, 'head': {'rot': -4},
          'front_arm': {'rot': 18}, 'back_arm': {'rot': -18}, 'cape_backpack': {'rot': -8}}, None),
        ({'front_leg': {'rot': -8, 'dx': 3, 'dy': 0}, 'back_leg': {'rot': 8, 'dx': -3, 'dy': -4},
          'torso': {'rot': -3, 'dy': -5}, 'front_arm': {'rot': 6}, 'back_arm': {'rot': -6}}, None),

        # 6..8 Heat Hawk Cleave (3 frames — raised high +35° -> sweeping downward cleave -45° + cyan/gold trail)
        ({'front_arm': {'rot': -42, 'dx': 10, 'dy': -16}, 'back_arm': {'rot': 16},
          'torso': {'rot': 14, 'dx': 6}, 'head': {'rot': 8},
          'front_leg': {'rot': 16, 'dx': -4}, 'back_leg': {'rot': -16, 'dx': 4}},
         lambda f, ax, ay: draw_muzzle_glow(f, ax - 18, ay - 154, 14, (56, 189, 248, 220))),
        ({'front_arm': {'rot': 64, 'dx': -16, 'dy': -4}, 'back_arm': {'rot': -22},
          'torso': {'rot': -18, 'dx': -8, 'dy': 4}, 'head': {'rot': -10},
          'front_leg': {'rot': 24, 'dx': -8}, 'back_leg': {'rot': -24, 'dx': 8}},
         lambda f, ax, ay: draw_slash_arc(f, ax - 36, ay - 84, 74, (56, 189, 248, 235), (255, 224, 120, 245))),
        ({'front_arm': {'rot': 32, 'dx': -8, 'dy': 2}, 'torso': {'rot': -8, 'dx': -4},
          'front_leg': {'rot': 14}, 'back_leg': {'rot': -14}},
         lambda f, ax, ay: draw_slash_arc(f, ax - 40, ay - 82, 78, (56, 189, 248, 140), (255, 224, 120, 175))),
    ]

    sheet = Image.new('RGBA', (cw * len(poses), ch), (0, 0, 0, 0))
    for i, (pose, vfx) in enumerate(poses):
        fr = compose_frame(cw, ch, parts, pose, vfx)
        sheet.paste(fr, (i * cw, 0))
    out = SHEETS / 'zaku_white_sheet.webp'
    sheet.save(out, 'WEBP', lossless=True, quality=95)
    print(f"Saved {out.name}: {sheet.size}, {len(poses)} frames")
    return out, sheet, cw, ch, len(poses)


# =====================================================================
# 4. ACGUY SHEET (192x192, 10 frames -> 1920x192)
# =====================================================================
def build_acguy_sheet():
    im = Image.open(ASSETS / 'acguy.webp').convert('RGBA')
    parts, _, _ = extract_parts(im, 'acguy', target_h=142)
    cw, ch = 192, 192

    poses = [
        # 0..1 Idle / Deep Pre-Jump Squat (sy=0.82, arms back)
        ({}, None),
        ({'_gy': 10, 'torso': {'dy': 8, 'sy': 0.82, 'sx': 1.08}, 'head': {'dy': 10, 'sy': 0.86},
          'front_leg': {'rot': 20, 'sy': 0.82}, 'back_leg': {'rot': -20, 'sy': 0.82},
          'front_arm': {'rot': -28, 'dx': 8}, 'back_arm': {'rot': 28, 'dx': 8}},
         lambda f, ax, ay: draw_eye_glint(f, ax - 14, ay - 96, (255, 92, 120, 235))),

        # 2..3 Hop / Mid-Air Stretch (sy=1.14, missile arms raised forward +30°)
        ({'_gy': -12, 'torso': {'rot': -10, 'sy': 1.14, 'sx': 0.92}, 'head': {'rot': -6, 'dy': -6},
          'front_leg': {'rot': -22, 'dy': -4}, 'back_leg': {'rot': -26, 'dy': -2},
          'front_arm': {'rot': 32, 'dx': -8, 'dy': -8}, 'back_arm': {'rot': -26, 'dy': -6}}, None),
        ({'_gy': -14, 'torso': {'rot': 8, 'sy': 1.08}, 'head': {'rot': 4, 'dy': -4},
          'front_leg': {'rot': 26, 'dy': -8}, 'back_leg': {'rot': 22, 'dy': -8},
          'front_arm': {'rot': 18, 'dx': -4}, 'back_arm': {'rot': -20}}, None),

        # 4..7 Walk / Wide Waddle Sway (4 frames)
        ({'front_leg': {'rot': 24, 'dx': -8}, 'back_leg': {'rot': -24, 'dx': 8},
          'torso': {'rot': -10, 'dy': 4}, 'head': {'rot': -6},
          'front_arm': {'rot': -22}, 'back_arm': {'rot': 22}}, None),
        ({'front_leg': {'rot': 8}, 'back_leg': {'rot': -8},
          'torso': {'rot': 0, 'dy': -4}, 'front_arm': {'rot': -8}, 'back_arm': {'rot': 8}}, None),
        ({'front_leg': {'rot': -24, 'dx': 8}, 'back_leg': {'rot': 24, 'dx': -8},
          'torso': {'rot': 10, 'dy': 4}, 'head': {'rot': 6},
          'front_arm': {'rot': 22}, 'back_arm': {'rot': -22}}, None),
        ({'front_leg': {'rot': -8}, 'back_leg': {'rot': 8},
          'torso': {'rot': 0, 'dy': -4}, 'front_arm': {'rot': 8}, 'back_arm': {'rot': -8}}, None),

        # 8..9 Missile Pod Firing Recoil (2 frames)
        ({'front_arm': {'rot': 34, 'dx': -12, 'dy': -4}, 'back_arm': {'rot': -28, 'dx': -6},
          'torso': {'dx': 8, 'rot': 8}, 'head': {'dx': 4}},
         lambda f, ax, ay: draw_muzzle_glow(f, ax - 72, ay - 76, 18, (255, 115, 60, 240))),
        ({'front_arm': {'rot': 16, 'dx': -4}, 'torso': {'dx': 2, 'rot': 2}}, None),
    ]

    sheet = Image.new('RGBA', (cw * len(poses), ch), (0, 0, 0, 0))
    for i, (pose, vfx) in enumerate(poses):
        fr = compose_frame(cw, ch, parts, pose, vfx)
        sheet.paste(fr, (i * cw, 0))
    out = SHEETS / 'acguy_sheet.webp'
    sheet.save(out, 'WEBP', lossless=True, quality=95)
    print(f"Saved {out.name}: {sheet.size}, {len(poses)} frames")
    return out, sheet, cw, ch, len(poses)


# =====================================================================
# 5. CHAR'S ZAKU II BOSS SHEET (240x240, 13 frames -> 3120x240)
# =====================================================================
def build_zaku_red_sheet():
    im = Image.open(ASSETS / 'zaku_red.webp').convert('RGBA')
    parts, _, _ = extract_parts(im, 'zaku_std', target_h=186)
    cw, ch = 240, 240

    poses = [
        # 0..3 Idle / Hover-March (4 frames — bold hover bob, leg & arm poise)
        ({'_gy': -6, 'front_leg': {'rot': 14}, 'back_leg': {'rot': -14}, 'front_arm': {'rot': -10}},
         lambda f, ax, ay: draw_thruster(f, ax, ay - 14, 90, 30, 16, (255, 89, 100, 225))),
        ({'_gy': -12, 'torso': {'dy': -4, 'rot': -6}, 'front_leg': {'rot': 4}, 'back_leg': {'rot': -4},
          'front_arm': {'rot': 8}, 'back_arm': {'rot': -12}},
         lambda f, ax, ay: draw_thruster(f, ax, ay - 20, 90, 38, 18, (255, 89, 100, 240))),
        ({'_gy': -16, 'torso': {'dy': -6, 'rot': -4}, 'front_leg': {'rot': -16}, 'back_leg': {'rot': 16},
          'front_arm': {'rot': 14}, 'back_arm': {'rot': -16}},
         lambda f, ax, ay: (draw_thruster(f, ax, ay - 24, 90, 34, 17, (255, 209, 102, 235)),
                            draw_eye_glint(f, ax - 16, ay - 138, (255, 90, 120, 245)))),
        ({'_gy': -10, 'torso': {'dy': -2}, 'front_leg': {'rot': -4}, 'back_leg': {'rot': 4},
          'front_arm': {'rot': -6}},
         lambda f, ax, ay: draw_thruster(f, ax, ay - 18, 90, 28, 15, (255, 89, 100, 220))),

        # 4..6 Dash / Charge (3 frames — deep comet forward lean)
        ({'_gy': -10, 'torso': {'rot': -24}, 'head': {'rot': -12}, 'front_leg': {'rot': -30}, 'back_leg': {'rot': -34},
          'front_arm': {'rot': 28, 'dx': -8}, 'back_arm': {'rot': -26}, 'cape_backpack': {'rot': -28}},
         lambda f, ax, ay: draw_thruster(f, ax + 34, ay - 80, 12, 58, 18, (255, 89, 100, 240))),
        ({'_gy': -14, 'torso': {'rot': -28}, 'head': {'rot': -14}, 'front_leg': {'rot': -34}, 'back_leg': {'rot': -38},
          'front_arm': {'rot': 34, 'dx': -10}, 'back_arm': {'rot': -30}, 'cape_backpack': {'rot': -34}},
         lambda f, ax, ay: draw_thruster(f, ax + 36, ay - 82, 8, 72, 22, (255, 209, 102, 245))),
        ({'_gy': -10, 'torso': {'rot': -20}, 'front_leg': {'rot': -24}, 'back_leg': {'rot': -26},
          'front_arm': {'rot': 20}},
         lambda f, ax, ay: draw_thruster(f, ax + 32, ay - 78, 12, 50, 16, (255, 89, 100, 225))),

        # 7..10 Funnel Command / Rifle Barrage (4 frames)
        ({'_gy': -8, 'back_arm': {'rot': -54, 'dy': -14}, 'front_arm': {'rot': 32, 'dx': -12}}, None),
        ({'_gy': -8, 'back_arm': {'rot': -60, 'dy': -16}, 'front_arm': {'rot': 36, 'dx': -14}, 'torso': {'dx': 6, 'rot': 6}},
         lambda f, ax, ay: draw_muzzle_glow(f, ax - 88, ay - 98, 22, (255, 89, 100, 240))),
        ({'_gy': -12, 'back_arm': {'rot': -48, 'dy': -12}, 'front_arm': {'rot': 24, 'dx': -6}}, None),
        ({'_gy': -8, 'back_arm': {'rot': -34, 'dy': -8}, 'front_arm': {'rot': 34, 'dx': -12}, 'torso': {'dx': 6, 'rot': 6}},
         lambda f, ax, ay: draw_muzzle_glow(f, ax - 86, ay - 98, 20, (255, 209, 102, 240))),

        # 11..12 Guard / Recoil (2 frames)
        ({'torso': {'rot': 12, 'dx': 6}, 'front_arm': {'rot': -22}, 'back_arm': {'rot': 28}}, None),
        ({'torso': {'rot': 6, 'dx': 3}, 'front_arm': {'rot': -10}, 'back_arm': {'rot': 16}}, None),
    ]

    sheet = Image.new('RGBA', (cw * len(poses), ch), (0, 0, 0, 0))
    for i, (pose, vfx) in enumerate(poses):
        fr = compose_frame(cw, ch, parts, pose, vfx)
        sheet.paste(fr, (i * cw, 0))
    out = SHEETS / 'zaku_red_sheet.webp'
    sheet.save(out, 'WEBP', lossless=True, quality=95)
    print(f"Saved {out.name}: {sheet.size}, {len(poses)} frames")
    return out, sheet, cw, ch, len(poses)


# =====================================================================
# 6. RX-78-2 BOSS SHEET (256x256, 13 frames -> 3328x256)
# =====================================================================
def build_rx78_sheet():
    im = Image.open(ASSETS / 'rx78_boss.webp').convert('RGBA')
    parts, _, _ = extract_parts(im, 'rx78_boss', target_h=198)
    cw, ch = 256, 256

    poses = [
        # 0..3 Idle / March-Ready (4 frames — bold breathing & stance shift)
        ({'front_leg': {'rot': 8}, 'back_leg': {'rot': -8}}, None),
        ({'torso': {'dy': -5, 'rot': -4}, 'head': {'dy': -4}, 'front_arm': {'rot': -10}, 'back_arm': {'rot': 10}}, None),
        ({'torso': {'dy': -7, 'rot': -6}, 'head': {'dy': -5}, 'front_arm': {'rot': -14}, 'back_arm': {'rot': 14}},
         lambda f, ax, ay: draw_eye_glint(f, ax - 18, ay - 138, (255, 224, 102, 245))),
        ({'torso': {'dy': -2}, 'head': {'dy': -2}, 'front_arm': {'rot': -4}}, None),

        # 4..6 Dash / Lunge (3 frames)
        ({'torso': {'rot': -22, 'dx': -6}, 'head': {'rot': -12}, 'front_leg': {'rot': 28, 'dx': -6}, 'back_leg': {'rot': -30, 'dx': 6},
          'back_arm': {'rot': 22, 'dx': -16}, 'front_arm': {'rot': -28}}, None),
        ({'torso': {'rot': -26, 'dx': -10}, 'head': {'rot': -14}, 'front_leg': {'rot': 34, 'dx': -8}, 'back_leg': {'rot': -36, 'dx': 8},
          'back_arm': {'rot': 26, 'dx': -22}, 'front_arm': {'rot': -34}},
         lambda f, ax, ay: draw_thruster(f, ax + 46, ay - 88, 10, 56, 18, (255, 89, 100, 235))),
        ({'torso': {'rot': -18, 'dx': -4}, 'front_leg': {'rot': 20}, 'back_leg': {'rot': -22},
          'back_arm': {'rot': 16, 'dx': -12}, 'front_arm': {'rot': -18}}, None),

        # 7..10 Beam Saber Slash (4 frames)
        ({'torso': {'rot': 14, 'dx': 6}, 'head': {'rot': 8},
          'front_arm': {'rot': -68, 'dx': 10, 'dy': -16}, 'front_leg': {'rot': 16}, 'back_leg': {'rot': -14}}, None),
        ({'torso': {'rot': -20, 'dx': -8, 'dy': 5}, 'head': {'rot': -12},
          'front_arm': {'rot': 94, 'dx': -18, 'dy': -6}, 'front_leg': {'rot': 28, 'dx': -6}, 'back_leg': {'rot': -26, 'dx': 6}},
         lambda f, ax, ay: draw_slash_arc(f, ax - 36, ay - 94, 86, (255, 59, 92, 235), (255, 255, 255, 245))),
        ({'torso': {'rot': -14, 'dx': -4}, 'head': {'rot': -8},
          'front_arm': {'rot': 108, 'dx': -16, 'dy': -4}, 'front_leg': {'rot': 22}, 'back_leg': {'rot': -20}},
         lambda f, ax, ay: draw_slash_arc(f, ax - 40, ay - 92, 90, (255, 59, 92, 165), (255, 224, 120, 210))),
        ({'torso': {'rot': -4}, 'front_arm': {'rot': 42, 'dx': -4}}, None),

        # 11..12 Shield Guard (2 frames)
        ({'torso': {'rot': 6}, 'back_arm': {'rot': 24, 'dx': -36, 'dy': -6}, 'front_arm': {'rot': -22}}, None),
        ({'torso': {'rot': 8}, 'back_arm': {'rot': 28, 'dx': -42, 'dy': -8}, 'front_arm': {'rot': -26}}, None),
    ]

    sheet = Image.new('RGBA', (cw * len(poses), ch), (0, 0, 0, 0))
    for i, (pose, vfx) in enumerate(poses):
        fr = compose_frame(cw, ch, parts, pose, vfx)
        sheet.paste(fr, (i * cw, 0))
    out = SHEETS / 'rx78_sheet.webp'
    sheet.save(out, 'WEBP', lossless=True, quality=95)
    print(f"Saved {out.name}: {sheet.size}, {len(poses)} frames")
    return out, sheet, cw, ch, len(poses)


def main():
    built = [
        build_hero_sheet(),
        build_zaku_std_sheet('zaku_green.webp', 'zaku_green_sheet.webp'),
        build_zaku_std_sheet('zaku_gold.webp', 'zaku_gold_sheet.webp'),
        build_zaku_white_sheet(),
        build_acguy_sheet(),
        build_zaku_red_sheet(),
        build_rx78_sheet(),
    ]

    # Verify non-empty alpha on every single frame
    for path, sheet, cw, ch, count in built:
        for idx in range(count):
            cell = sheet.crop((idx * cw, 0, (idx + 1) * cw, ch))
            bbox = cell.getbbox()
            assert bbox is not None, f"Empty frame {idx} in {path.name}!"

    if '--check' in sys.argv:
        # Build a temporary contact sheet for visual verification
        cols = 11
        thumb = 128
        rows = sum((c + cols - 1) // cols for _, _, _, _, c in built)
        grid = Image.new('RGBA', (cols * thumb, rows * thumb), (24, 34, 52, 255))
        r = 0
        for _, sheet, cw, ch, count in built:
            for idx in range(count):
                cell = sheet.crop((idx * cw, 0, (idx + 1) * cw, ch)).resize((thumb, thumb), Image.Resampling.LANCZOS)
                grid.alpha_composite(cell, ((idx % cols) * thumb, (r + idx // cols) * thumb))
            r += (count + cols - 1) // cols
        chk = ROOT / 'tools' / '_contact_check.png'
        grid.save(chk)
        print(f"Wrote temporary contact sheet: {chk}")


if __name__ == '__main__':
    main()
