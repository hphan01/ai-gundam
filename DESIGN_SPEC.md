# Gundam: Dual Override — Design & Animation Specification
**Target Aesthetic:** *Mega Man: Dual Override — Twinkle Girl Stage (Gamescom 2026 Demo)*  
**Scope:** Concrete, implementation-ready art, animation, scaling, and level-background specification for `/home/antigravity/gundam-dual-override`.

---

## 1. Articulated Multi-Frame Sprite Sheet Pipeline

### 1.1 Problem Statement
Currently, [`src/sprites.js`](file:///home/antigravity/gundam-dual-override/src/sprites.js) renders each character as a single static `.webp` cutout with simple `scaleX`/`scaleY`/`rotate` squash-and-stretch. This reads as a static sticker rather than a frame-animated 2D action game.

### 1.2 Pipeline Architecture (`tools/build_sheets.py` → `assets/sheets/`)
Create a deterministic Python PIL script (`tools/build_sheets.py`) that:
1. Loads each base RGBA cutout from `assets/`.
2. Decomposes the cutout into **7 articulated RGBA part layers** using normalized bounding-box masks and soft-edge alpha feathering (1–2px) with joint-overlap padding so rotations never expose gaps:
   - `cape_backpack` (rear cape / thruster pack / funnels)
   - `back_arm` (off-hand / shield arm / spiked shoulder)
   - `back_leg` (rear leg + foot)
   - `torso` (chest + waist skirt armor)
   - `front_leg` (lead leg + foot)
   - `head` (helmet + V-fin / mono-eye)
   - `front_arm` (weapon arm: buster / katana / machine gun / heat hawk / beam saber)
3. Composites each animation frame onto a fixed-size transparent cell by transforming parts around explicit `(pivotX, pivotY)` joints in strict painter's Z-order (`cape_backpack → back_arm → back_leg → torso → front_leg → head → front_arm`), plus procedural frame-baked VFX (eye glint, thruster exhaust, muzzle flash, katana crescent).
4. Exports **horizontal sprite strips** as lossless/high-quality WebP/PNG files in `assets/sheets/`, and updates [`build.py`](file:///home/antigravity/gundam-dual-override/build.py) to embed them into `window.GAME_ASSETS.sheets`.

### 1.3 Normalized Part Segmentation Boxes (All Base Cutouts Face LEFT)
All 7 base cutouts naturally face **LEFT (`-X`)**. Coordinates below are normalized `[x0, y0, x1, y1]` fractions of `(W, H)` and joint pivot `[px, py]` in part-local normalized space:

| Asset | Size `(W×H)` | `head` | `torso` | `front_arm` (Left side of img) | `back_arm` (Right side of img) | `front_leg` | `back_leg` | `cape_backpack` |
|---|---|---|---|---|---|---|---|---|
| `gundam_hero.webp` | `332×340` | `[0.16, 0.00, 0.85, 0.54]` | `[0.30, 0.50, 0.72, 0.78]` | `[0.00, 0.52, 0.36, 0.90]` (Katana/Buster) | `[0.60, 0.36, 0.94, 0.74]` | `[0.28, 0.72, 0.56, 1.00]` | `[0.54, 0.72, 0.88, 1.00]` | `[0.72, 0.48, 1.00, 0.82]` |
| `zaku_green.webp` / `zaku_red.webp` / `zaku_gold.webp` | `249×256` | `[0.28, 0.00, 0.82, 0.52]` | `[0.34, 0.46, 0.74, 0.76]` | `[0.00, 0.24, 0.42, 0.68]` (Rifle) | `[0.64, 0.22, 1.00, 0.68]` (Spiked) | `[0.26, 0.70, 0.56, 1.00]` | `[0.56, 0.70, 0.92, 1.00]` | `[0.74, 0.30, 0.96, 0.64]` |
| `zaku_white.webp` | `226×231` | `[0.32, 0.02, 0.76, 0.50]` | `[0.34, 0.46, 0.74, 0.76]` | `[0.00, 0.04, 0.42, 0.72]` (Heat Hawk) | `[0.70, 0.28, 1.00, 0.74]` (Blue Spike) | `[0.26, 0.70, 0.56, 1.00]` | `[0.56, 0.70, 0.88, 1.00]` | `[0.74, 0.30, 0.96, 0.62]` |
| `acguy.webp` | `220×208` | `[0.22, 0.00, 0.80, 0.42]` | `[0.26, 0.34, 0.76, 0.72]` | `[0.00, 0.34, 0.28, 0.68]` | `[0.72, 0.34, 1.00, 0.68]` | `[0.10, 0.62, 0.48, 1.00]` | `[0.54, 0.62, 0.92, 1.00]` | `[0.66, 0.28, 0.88, 0.58]` |
| `rx78_boss.webp` | `280×274` | `[0.22, 0.00, 0.78, 0.52]` | `[0.32, 0.48, 0.68, 0.76]` | `[0.00, 0.16, 0.38, 0.72]` (Beam Saber) | `[0.54, 0.34, 1.00, 0.88]` (Cross Shield) | `[0.18, 0.70, 0.54, 1.00]` | `[0.52, 0.70, 0.82, 1.00]` | `[0.70, 0.32, 0.90, 0.62]` |

### 1.4 Sprite Sheet Manifest & Exact Frame Specs
Every sheet is a single horizontal strip (`width = frameW * totalFrames`, `height = frameH`). Grounded feet align to `y = frameH - 8` (8px bottom pad for thruster/shadow bleed).

#### A. Hero Gundam (`assets/sheets/hero_sheet.webp`)
- **Cell Size:** `256 × 256 px` | **Total Frames:** `21` (`5376 × 256 px`) | **Default Playback:** 12–16 fps
- **Frame Layout:**
  - `0..3` **Idle (4 frames, 6 fps, loop):**
    - F0: Neutral stance, `torso y+0`, `cape rot 0°`, normal visor.
    - F1: Inhale `torso y-2`, `head y-2`, `cape rot +4°`, `front_arm y-1`.
    - F2: Peak breath `torso y-3`, `head y-3`, `cape rot +7°`, **cyan/gold eye glint** overlay on visor.
    - F3: Exhale `torso y-1`, `head y-1`, `cape rot +3°`.
  - `4..9` **Run (6 frames, 14 fps, loop):**
    - F4 (Contact L): `front_leg rot -28°` (forward), `back_leg rot +24°` (back), `torso lean -10°`, `front_arm rot +18°`, `back_arm rot -22°`, `cape rot +16°`.
    - F5 (Down/Pass L): `front_leg rot -8°`, `back_leg rot +8°`, `torso y+4, lean -12°`, `cape rot +22°`.
    - F6 (Push-off L): `front_leg rot +20°`, `back_leg rot -18°`, `torso y-4, lean -8°`, `front_arm rot -14°`, `back_arm rot +18°`.
    - F7 (Contact R): Mirror of F4 (`front_leg rot +26°`, `back_leg rot -26°`), `cape rot +18°`.
    - F8 (Down/Pass R): `front_leg rot +6°`, `back_leg rot -6°`, `torso y+4, lean -12°`, `cape rot +24°`.
    - F9 (Push-off R): `front_leg rot -20°`, `back_leg rot +20°`, `torso y-4, lean -8°`, `cape rot +15°`.
  - `10..12` **Jump / Fall (3 frames, state-driven by `p.vy`):**
    - F10 (Launch, `vy < -180`): `torso lean -6°`, `front_leg` tucked `rot -24°, y-8`, `back_leg rot +12°`, `cape` streaming down `rot +28°`, boot thruster flare.
    - F11 (Apex, `-180 <= vy <= 180`): `torso` level, knees tucked (`front_leg -18°`, `back_leg -10°`), `cape` billowing horizontally `+36°`.
    - F12 (Descent, `vy > 180`): `torso lean +6°`, legs extended down (`front_leg +10°`, `back_leg -6°`), `cape` trailing upward `+42°`.
  - `13..14` **Slide (2 frames, 16 fps, loop):**
    - F13: Low dash crouch (`torso y+26, lean -24°`), `front_leg` extended forward (`rot -65°`), `back_leg` tucked (`rot +35°`), `cape` flat `+48°`, cyan thruster cone behind.
    - F14: Same pose with `torso y+24`, extended thruster flare + spark streak.
  - `15..16` **Shoot / Charge (2 frames, overlay/state for 0.14s on fire):**
    - F15 (Fire): `front_arm` snapped horizontal forward (`rot -52°` toward `-X`), `torso` recoil `x+4, rot +4°`, bright buster barrel glow.
    - F16 (Recover): `front_arm rot -34°`, `torso x+1`.
  - `17..20` **Katana Slash (4 frames, 20 fps, 0.20s total):**
    - F17 (Windup): `front_arm` raised behind head (`rot +65°`), `torso rot +12°`, `front_leg` braced.
    - F18 (Wide Crescent Cleave): `front_arm` whipped forward-down (`rot -88°`), `torso lean -18°`, `front_leg` lunging (`-24°`), baked glowing emerald/gold katana arc.
    - F19 (Extension): `front_arm rot -105°`, `torso lean -14°`, `cape` snapped `+35°`.
    - F20 (Follow-through): `front_arm` recovering (`rot -45°`), `torso` returning upright.

#### B. Standard Enemies (`assets/sheets/`)
- **Zaku II Green (`zaku_green_sheet.webp`)** & **Gold Ace (`zaku_gold_sheet.webp`)**:
  - **Cell Size:** `192 × 192 px` | **Total Frames:** `11` (`2112 × 192 px`)
  - `0..1` **Idle / Guard (2 frames):** Breathing (`torso y±2`) + mono-eye pulse; F1 crouches `y+10` for `met` guard stance.
  - `2..5` **Walk / Patrol (4 frames, 10 fps):** Alternating leg stride (`±22°`), opposing arm swing (`±14°`), `torso y±3`.
  - `6..8` **Attack / Shoot (3 frames, 12 fps):** Rifle raised horizontal (`front_arm rot -24°`), recoil kickback (`x+5`), muzzle flash.
  - `9..10` **Hover / Jet (2 frames, 14 fps):** Legs angled back (`+16°`), `torso lean -10°`, alternating blue-cyan jet plume under feet.
- **White Zaku Heavy (`zaku_white_sheet.webp`)**:
  - **Cell Size:** `208 × 208 px` | **Total Frames:** `9` (`1872 × 208 px`)
  - `0..1` **Idle / Guard (2 frames):** Heavy stance, Heat Hawk poised.
  - `2..5` **Walk / Patrol (4 frames, 8 fps):** Heavy stomping stride (`±18°`, `torso y+4` on impact).
  - `6..8` **Attack / Cleave (3 frames, 12 fps):** Heat Hawk windup (`+40°`) → forward cleave (`-60°`) → recovery.
- **Acguy (`acguy_sheet.webp`)**:
  - **Cell Size:** `192 × 192 px` | **Total Frames:** `8` (`1536 × 192 px`)
  - `0..1` **Idle / Crouch (2 frames):** Squatting `y+6` / `y+0`, mono-eye glow.
  - `2..3` **Hop / Jump (2 frames):** Launch stretch (`legs +18°`, claws raised) & midair tuck (`legs -20°`).
  - `4..5` **Walk / Waddle (2 frames):** Alternating stubby leg waddle (`±16°`) + torso tilt (`±5°`).
  - `6..7` **Missile Shoot (2 frames):** Claw arms aimed forward (`rot -20°`), barrel flash.

#### C. Bosses (`assets/sheets/`)
- **Char's Zaku II (`zaku_red_sheet.webp`)**:
  - **Cell Size:** `240 × 240 px` | **Total Frames:** `13` (`3120 × 240 px`)
  - `0..3` **Idle / Hover (4 frames, 10 fps):** Aerial hover bob (`y±4`), alternating crimson thruster plumes, mono-eye glint.
  - `4..6` **Dash / Charge (3 frames, 14 fps):** Extreme forward lean (`-22°`), legs swept back (`+28°`), high-output red/gold thruster trail.
  - `7..10` **Funnel Command / Rifle Barrage (4 frames, 12 fps):** Left arm raised commanding funnels (`back_arm rot +45°`), rifle firing (`front_arm -28°`).
  - `11..12` **Guard / Recoil (2 frames):** Braced defensive stance.
- **RX-78-2 Gundam (`rx78_sheet.webp`)**:
  - **Cell Size:** `256 × 256 px` | **Total Frames:** `13` (`3328 × 256 px`)
  - `0..3` **Idle / Hover (4 frames, 10 fps):** Heroic breathing (`torso y±2`), saber hum glow, shield poise.
  - `4..6` **Dash / Lunge (3 frames, 14 fps):** Forward dash lean (`-20°`), shield angled ahead, beam saber trailing.
  - `7..10` **Beam Saber Slash (4 frames, 16 fps):** Overhead windup (`+60°`) → wide crimson crescent cleave (`-85°`) → lunge extension → recovery.
  - `11..12` **Shield Guard (2 frames, 8 fps):** `back_arm` swung across front (`x-24, rot +18°`), golden cross shield braced forward.

### 1.5 Runtime Rendering in `src/sprites.js`
Replace `ctx.drawImage(heroImg, ...)` and `drawSpriteCutout(...)` with a unified `drawSheetFrame(ctx, sheetKey, frameIdx, frameCount, drawH, dir, flash, opts)` helper:
```js
const fw = sheet.width / frameCount;
const fh = sheet.height;
const dw = drawH * (fw / fh);
ctx.drawImage(sheet, frameIdx * fw, 0, fw, fh, -dw * 0.5, -drawH, dw, drawH);
```
Pre-generate `whiteTint`, `goldTint`, and `cyanTint` offscreen canvases per sheet on load so hit-flash and Override afterimages use the exact same `frameIdx` source rect!

---

## 2. Facing-Direction Fix & Anchor Verification

### 2.1 Root Cause
`assets/gundam_hero.webp` (and all enemy/boss cutouts) **naturally face LEFT (`-X`)**.  
In [`src/sprites.js`](file:///home/antigravity/gundam-dual-override/src/sprites.js):
- Line 537 (`drawPlayer`): `let scaleX = p.dir;` is **INVERTED**. When `p.dir === 1` (moving/shooting right), `scaleX = 1` keeps the hero facing LEFT.
- Line 478 (`p.trails` afterimages): `ctx.scale(tr.dir, 1);` is **INVERTED** for the same reason.

### 2.2 Exact Fix
1. In `drawPlayer` (`src/sprites.js`):
   - Set base horizontal flip to **`scaleX = -p.dir`** (so `p.dir === 1` flips `-1` to face **RIGHT**, and `p.dir === -1` stays `1` to face **LEFT**).
   - In afterimage trails (line 478): change `ctx.scale(tr.dir, 1)` to **`ctx.scale(-tr.dir, 1)`**.
   - **Transform order for tilt:** Apply `ctx.translate(p.x, p.y + bobY)` → `ctx.scale(-p.dir * sx, sy)` → `ctx.rotate(-tilt)`. Because `scaleX` flips `-X` to `+X` when facing right, a negative local rotation (`-tilt` for positive `tilt`) tilts the sprite's nose **forward** in world space for both directions.
2. **Verified World-Space Anchor Coordinates (`src/sprites.js` & `src/engine.js`):**
   - **Muzzle (Buster / Charge Shot):** `p.x + p.dir * 38`, `p.y + bobY - (p.sliding ? 26 : 36)` (matches `engine.js` projectile spawn `p.x + dir * 36`, `p.y - (p.sliding ? 26 : 38)`).
   - **Katana Slash Arc:** `p.x + p.dir * 16`, `p.y - 44` with `ctx.scale(p.dir, 1)` (arc spans `-1.45..+1.15` rad around `+X`, so `ctx.scale(p.dir, 1)` correctly faces the slash in front of the player; matches `engine.js` wave spawn `p.x + p.dir * 46`).
   - **Slide / Jump Thruster:** `p.x - p.dir * 26`, `p.y - (p.sliding ? 24 : 18)` with flame tip at `-p.dir * fLen` (correctly behind the player).

---

## 3. 1.5× Enemy & Boss Scaling Table

All enemies and bosses must be scaled **+50% (1.5×)** in visual height (`drawH` in `src/sprites.js`) and proportionally in collision hitboxes (`w`, `h` in `src/engine.js` `makeEnemy` and `spawnBoss`) so they have imposing *Mega Man: Dual Override* presence:

| Enemy / Boss | `engine.js` Type | Sprite Key | Old `drawH` | **New `drawH` (1.5×)** | Old Hitbox `(w × h)` | **New Hitbox `(w × h)`** | Notes |
|---|---|---|---|---|---|---|---|
| Zaku II Jet Scout | `drone` | `zakuGreen` | `78 px` | **`118 px`** | `62 × 62` | **`92 × 92`** | Jet plume offset `hover + 44` |
| Zaku II Guard Trooper | `met` | `zakuGreen` | `72 / 80 px` | **`108 / 120 px`** | `60 × 68` | **`90 × 102`** | Guard arc radius `38 → 56 px` |
| White Zaku Heavy | `shield` | `zakuWhite` | `94 px` | **`140 px`** | `68 × 84` | **`102 × 126`** | Riot shield rect `(32, -132, 22, 124)` |
| Acguy Hopper | `hopper` | `acguy` | `78 px` | **`118 px`** | `62 × 68` | **`92 × 102`** | Ground shadow radius `34 → 50 px` |
| Acguy Ceiling Turret | `turret` | `acguy` | `68 px` | **`102 px`** | `56 × 56` | **`84 × 84`** | Ceiling hang offset `62 → 92 px` |
| Gold Ace Zaku | `antiEddie` | `zakuGold` | `82 px` | **`124 px`** | `64 × 74` | **`96 × 112`** | Overhead star `y = -142 - bob` |
| Char's Zaku II (Mid-Boss) | `astro` | `zakuRed` | `114 px` | **`155 px`** | `92 × 108` | **`124 × 146`** | Funnel orbit radius `76 → 104 px` |
| RX-78-2 Gundam (Main Boss) | `twinkle` | `rx78` | `132 px` | **`175 px`** | `92 × 122` | **`132 × 168`** | Saber arc `r = 96 → 128 px`; Shield `(50, -76)` |

---

## 4. Twinkle Girl Stage (Gamescom 2026 Demo) Multi-Layer Background & Level Art

Upgrade `drawBackground(ctx, camX, time, areaId, bgFireworks)` in [`src/sprites.js`](file:///home/antigravity/gundam-dual-override/src/sprites.js) to a **5-layer parallax pipeline** (`L0` Sky → `L1` Far Skyline `0.12×` → `L2` Midground Landmarks `0.28×` → `L3` Near Exhibition Structures `0.52×` → `L4` Foreground Framing `1.12×` drawn *after* platforms/characters or along the bottom/top edges).

### 4.1 Area 1: Exhibition Skyline (`x: 0..2560`)
- **L0 Sky & Sun:** Deep cerulean-to-coral-gold sunset gradient (`#163d70 → #3c82bd → #f4b77a → #e77a5c`), warm low sun disc (`0.04×`), layered soft volumetric clouds (`0.07×`).
- **L1 Far Skyline (`0.14×`):** Futuristic World's Fair skyscrapers with glowing cyan/amber window grids, rooftop red aviation beacons pulsing at `sin(time * 3)`, and spotlit geodesic exhibition domes.
- **L2 Animated Landmarks (`0.26×`):**
  - **Giant Rotating Ferris Wheel:** Spoke truss rotating at `time * 0.22`, **12 articulated gondolas** hanging vertically (`counter-rotated`) with color-cycling neon cabin lights (`#ffd166`, `#2be0a6`, `#ff5964`, `#7cc7ff`).
  - **Elevated Sky-Monorail Viaduct:** Sleek 3-car bullet monorail train gliding continuously across a horizontal beam (`x = ((time * 180) % 1800) - 300`) with illuminated passenger windows and cyan under-glow.
- **L3 Near Exhibition Structures (`0.48×`):** Glowing neon exhibition archways with chasing marquee bulbs, vertical **holographic exhibition banners** (flickering scanline alpha + "EXPO 2026" geometric emblems), and upward sweeping pavilion spotlights.
- **L4 Foreground Framing (`1.10×`, subtle bottom/top edge):** Silhouette exhibition railing posts & warm street-lamp heads passing cleanly below `y = 675` so gameplay platforms remain 100% unobstructed.

### 4.2 Area 2: Pyrotechnic Foundry (`x: 2560..4720`)
- **L0 Atmosphere:** Industrial slate-blue to molten-copper gradient (`#121e2e → #25374d → #6e3b28 → #c95b2b`).
- **L1 Far Factory (`0.18×`):**
  - **Rotating Giant Interlocking Gears:** 3–4 toothed silhouette gears (`r = 85..135 px`) meshing and rotating in alternating directions (`±time * 0.35`).
  - **Reciprocating Hydraulic Pistons:** Vertical steel cylinders pumping up and down (`sin(time * 2.4 + phase) * 34 px`) with steam-vent puffs.
- **L2 Midground Furnaces (`0.32×`):** Glowing molten furnace vats (`#ffdf6b → #ff6d2e`) with pulsing heat-shimmer, riveted steel I-beams, and hazard-striped catwalks.
- **L3 Overhead Gantry Crane (`0.50×`):** Steel ceiling truss with a **moving crane trolley** (`sin(time * 0.45)`) carrying a suspended firework-shell crate and flashing amber warning beacons.
- **L4 Rising Embers & Sparks (`0.65×`):** 28+ glowing orange/gold embers drifting upward with sinusoidal horizontal sway.

### 4.3 Area 3: Starlight Arena (`x: 4720..6300`)
- **L0 Midnight Sky:** Deep midnight-navy to teal horizon (`#071222 → #102b4a → #1d4d6b`), twinkling multi-size starfield (`0.05×`).
- **L1 Bursting Fireworks:** Multi-color celebratory firework bursts (`#ffd166`, `#ff5964`, `#58f5cb`, `#7cc7ff`, `#ff9f1c`) with radial spark trails and gravity droop.
- **L2 Stadium Light Towers & Searchlights (`0.24×`):** Towering truss light rigs with 4×3 grids of blazing stadium floodlights and **sweeping volumetric searchlight cones** crisscrossing the night sky.
- **L3 Lit Exhibition Grandstands (`0.42×`):** Multi-tiered stadium seating arches lined with **cheering, bobbing crowd light-sticks** (hundreds of tiny cyan/gold/pink glowing pixels pulsing to the beat) and glowing "TWINKLE ARENA" neon ribbon boards.
