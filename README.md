# Gundam: Dual Override — 2D Action Side-Scroller

A fast-paced 2D Gundam action side-scroller inspired by **Mega Man: Dual Override — Twinkle Girl Stage (Gamescom 2026 Demo)** and **SD Gundam G Generation Eternal EX Attack Cut-Ins**, starring your SD Samurai Gundam against articulated SD Zaku II, Acguy, Char's Zaku II, and RX-78-2 Gundam bosses.

## Quick Play
Double-click **`index.html`** in any modern web browser (Chrome, Edge, Firefox, Safari). Everything (sprites, sprite sheets, audio engine, CSS, JS) is embedded inline with zero external dependencies.

## Controls
| Action | Key / Mouse |
|---|---|
| Move / Crouch / Jump | **A / D**, **S**, **W** (or **Space** / Arrow keys) |
| Thruster Slide / Dash | **Shift**, **C**, or **S + Space** |
| Shoot / **Charge Shot** | **Left Click** (hold & release for 3-tier Charge Shot; **Final Charge Shot** during Override) |
| **Special Ability** | **Right Click** (**Katana Slash + Wave** that deflects bullets & Guard Breaks; **Zaku Comet** after beating Char's Zaku II) |
| **Override Mode** | **E** / **F** (or Middle Click) — triggers EX cut-in, 3-round burst, free Special Weapons, Final Charge Shot |
| Switch Weapon | **Q**, **1 / 2**, or Mouse Wheel |
| Pause / Restart / Mute | **P** (or **Esc**) / **R** / **M** |

## Included Project Files
- `index.html` — Ready-to-play self-contained game bundle
- `src/` — Modular source (`data.js`, `sprites.js`, `engine.js`, `audio.js`, `style.css`)
- `assets/` — Transparent SD Gundam, Zaku II, Acguy, Char's Zaku II, RX-78-2 cutouts & portraits
- `assets/sheets/` — Articulated multi-frame horizontal sprite sheets (Hero 21f, Zaku Green/Gold 11f, White Zaku Heavy 9f, Acguy 10f, Char's Zaku II 13f, RX-78-2 Boss 13f)
- `tools/build_sheets.py` — Python PIL articulated sprite-sheet generator
- `build.py` — Bundles all assets and source into `index.html`
- `DESIGN_SPEC.md` — Full level, animation, and art specification

## Rebuilding from Source
```bash
python3 tools/build_sheets.py
python3 build.py
```
