import base64
from pathlib import Path

ROOT = Path(__file__).resolve().parent
assets = ROOT / 'assets'
src = ROOT / 'src'

def b64(name):
    return base64.b64encode((assets / name).read_bytes()).decode('ascii')

hero_b64 = b64('gundam_hero.webp')
port_b64 = b64('gundam_portrait.webp')
hero_dmg_b64 = b64('gundam_hero_damaged.webp')
dmg_port_b64 = b64('gundam_damaged_portrait.webp')
hero_aw_b64 = b64('gundam_awakened.webp')
hero_aw_port_b64 = b64('gundam_awakened_portrait.webp')
hero_aw_dmg_b64 = b64('gundam_awakened_damaged.webp')
aw_dmg_port_b64 = b64('gundam_awakened_damaged_portrait.webp')
zw_b64 = b64('zaku_white.webp')
zr_b64 = b64('zaku_red.webp')
zg_b64 = b64('zaku_green.webp')
zgold_b64 = b64('zaku_gold.webp')
acguy_b64 = b64('acguy.webp')
rx78_b64 = b64('rx78_boss.webp')
rx_port_b64 = b64('rx78_portrait.webp')
rx_dmg_port_b64 = b64('rx78_damaged_portrait.webp')
rx_f2_b64 = b64('rx78_form2.webp')
rx_f2_port_b64 = b64('rx78_form2_portrait.webp')
rx_f2_dmg_b64 = b64('rx78_form2_damaged.webp')
rx_f2_dmg_port_b64 = b64('rx78_form2_damaged_portrait.webp')
rx_f3_b64 = b64('rx78_form3.webp')
rx_f3_port_b64 = b64('rx78_form3_portrait.webp')
rx_f3_dmg_b64 = b64('rx78_form3_damaged.webp')
rx_f3_dmg_port_b64 = b64('rx78_form3_damaged_portrait.webp')
zr_port_b64 = b64('zaku_red_portrait.webp')
zr_dmg_port_b64 = b64('zaku_red_damaged_portrait.webp')
comet_missile_b64 = b64('comet_missile.webp')
micro_missile_b64 = b64('micro_missile.webp')

hero_sheet_b64 = b64('sheets/hero_sheet.webp')
hero_dmg_sheet_b64 = b64('sheets/hero_damaged_sheet.webp')
hero_aw_sheet_b64 = b64('sheets/hero_awakened_sheet.webp')
hero_aw_dmg_sheet_b64 = b64('sheets/hero_awakened_damaged_sheet.webp')
hero_powerup_b64 = b64('sheets/hero_powerup.webp')
hero_aw_powerup_b64 = b64('sheets/hero_awakened_powerup.webp')
zg_sheet_b64 = b64('sheets/zaku_green_sheet.webp')
zg_dmg_sheet_b64 = b64('sheets/zaku_green_damaged_sheet.webp')
zgold_sheet_b64 = b64('sheets/zaku_gold_sheet.webp')
zw_sheet_b64 = b64('sheets/zaku_white_sheet.webp')
zw_dmg_sheet_b64 = b64('sheets/zaku_white_damaged_sheet.webp')
acguy_sheet_b64 = b64('sheets/acguy_sheet.webp')
acguy_dmg_sheet_b64 = b64('sheets/acguy_damaged_sheet.webp')
zr_sheet_b64 = b64('sheets/zaku_red_sheet.webp')
zr_dmg_sheet_b64 = b64('sheets/zaku_red_damaged_sheet.webp')
rx78_sheet_b64 = b64('sheets/rx78_sheet.webp')
rx78_dmg_sheet_b64 = b64('sheets/rx78_damaged_sheet.webp')
bg1_b64 = b64('bg_area1.webp')
bg2_b64 = b64('bg_area2.webp')
bg3_b64 = b64('bg_area3.webp')
fav32_b64 = b64('favicon-32x32.png')
fav64_b64 = b64('favicon-64x64.png')

css = (src / 'style.css').read_text(encoding='utf-8')
audio_js = (src / 'audio.js').read_text(encoding='utf-8')
data_js = (src / 'data.js').read_text(encoding='utf-8')
sprites_js = (src / 'sprites.js').read_text(encoding='utf-8')
engine_js = (src / 'engine.js').read_text(encoding='utf-8')

html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="DUSTIN OVERRIDE" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="theme-color" content="#0b172a" />
  <title>Gundam - DUSTIN OVERRIDE</title>
  <meta name="description" content="Slash, dash, and trigger Dual Override in Gundam - DUSTIN OVERRIDE, a fast-paced 2D mecha side-scroller with Katana Wave deflect and a 3-stage boss." />

  <!-- Favicons & Touch Icons for iOS / Safari / Android -->
  <link rel="icon" type="image/x-icon" href="https://hphan01.github.io/ai-gundam/assets/favicon.ico" />
  <link rel="shortcut icon" href="https://hphan01.github.io/ai-gundam/assets/favicon.ico" />
  <link rel="icon" type="image/png" sizes="192x192" href="https://hphan01.github.io/ai-gundam/assets/icon-192.png" />
  <link rel="icon" type="image/png" sizes="64x64" href="https://hphan01.github.io/ai-gundam/assets/favicon-64x64.png" />
  <link rel="icon" type="image/png" sizes="32x32" href="https://hphan01.github.io/ai-gundam/assets/favicon-32x32.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="https://hphan01.github.io/ai-gundam/assets/apple-touch-icon.png" />
  <link rel="apple-touch-icon-precomposed" sizes="180x180" href="https://hphan01.github.io/ai-gundam/assets/apple-touch-icon.png" />
  <link rel="manifest" href="manifest.webmanifest" />

  <!-- OpenGraph Social Share Card (1200x630 High-Resolution Large Card) -->
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Gundam - DUSTIN OVERRIDE" />
  <meta property="og:title" content="Gundam - DUSTIN OVERRIDE" />
  <meta property="og:description" content="Slash, dash, and trigger Dual Override in Gundam - DUSTIN OVERRIDE, a fast-paced 2D mecha side-scroller with Katana Wave deflect and a 3-stage boss." />
  <meta property="og:image" content="https://hphan01.github.io/ai-gundam/assets/share-thumbnail.jpg" />
  <meta property="og:image:url" content="https://hphan01.github.io/ai-gundam/assets/share-thumbnail.jpg" />
  <meta property="og:image:secure_url" content="https://hphan01.github.io/ai-gundam/assets/share-thumbnail.jpg" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Gundam - DUSTIN OVERRIDE key art featuring Samurai Gundam, Awakened Dual Override Gundam, Red Zaku Commander, and RX-78-2" />
  <meta property="og:url" content="https://hphan01.github.io/ai-gundam/" />
  <link rel="canonical" href="https://hphan01.github.io/ai-gundam/" />
  <link rel="image_src" href="https://hphan01.github.io/ai-gundam/assets/share-thumbnail.jpg" />
  <meta itemprop="image" content="https://hphan01.github.io/ai-gundam/assets/share-thumbnail.jpg" />

  <!-- Twitter / X Large Image Card -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="Gundam - DUSTIN OVERRIDE" />
  <meta name="twitter:description" content="Slash, dash, and trigger Dual Override in Gundam - DUSTIN OVERRIDE, a fast-paced 2D mecha side-scroller with Katana Wave deflect and a 3-stage boss." />
  <meta name="twitter:image" content="https://hphan01.github.io/ai-gundam/assets/share-thumbnail.jpg" />
  <meta name="twitter:image:src" content="https://hphan01.github.io/ai-gundam/assets/share-thumbnail.jpg" />
  <meta name="twitter:image:alt" content="Gundam - DUSTIN OVERRIDE key art featuring Samurai Gundam, Awakened Dual Override Gundam, Red Zaku Commander, and RX-78-2" />

  <!-- Structured Data -->
  <script type="application/ld+json">
  {{
    "@context": "https://schema.org",
    "@type": "VideoGame",
    "name": "Gundam - DUSTIN OVERRIDE",
    "description": "A fast-paced 2D Gundam action side-scroller with Charge Shot, Katana Wave deflect, Dual Override mode, Custom Chips, and a 3-stage evolving final boss.",
    "genre": ["Action", "Side-Scroller", "Platformer"],
    "gamePlatform": ["Web Browser", "Mobile Browser"],
    "operatingSystem": "All",
    "image": "https://hphan01.github.io/ai-gundam/assets/share-thumbnail.jpg",
    "offers": {{
      "@type": "Offer",
      "price": "0",
      "priceCurrency": "USD"
    }}
  }}
  </script>
  <style>
{css}
  </style>
</head>
<body>
  <!-- Fallback scraper image for bots requiring body img -->
  <img src="https://hphan01.github.io/ai-gundam/assets/share-thumbnail.jpg" alt="Gundam - DUSTIN OVERRIDE promotional card" style="display:none;position:absolute;left:-9999px;width:1px;height:1px;" />
  <div id="game-shell">
    <div id="game-frame">
      <canvas id="game-canvas" width="1280" height="720"></canvas>

      <!-- Quick HUD Icon Buttons -->
      <div id="hud-buttons" class="hidden">
        <button id="touch-toggle-btn" class="hud-icon-btn hidden" title="Toggle Touch Controls" aria-label="Toggle touch controls">🎮</button>
        <button id="mute-btn" class="hud-icon-btn" title="Mute / Unmute (M)" aria-label="Mute audio">🔊</button>
        <button id="restart-btn" class="hud-icon-btn" title="Restart Stage (R)" aria-label="Restart stage">↻</button>
        <button id="pause-btn" class="hud-icon-btn" title="Pause (P / Esc)" aria-label="Pause game">⏸</button>
      </div>

      <!-- Title Screen -->
      <section id="title-screen" class="overlay">
        <div class="title-left">
          <div class="title-kicker">Exhibition Sector · 3-Area Stage</div>
          <h1 class="game-title">
            Gundam
            <span>DUSTIN OVERRIDE</span>
          </h1>

          <div class="chip-section-label">Select Custom Chip Loadout</div>
          <div class="chip-grid" role="group" aria-label="Custom Chip Loadout">
            <button class="chip-card active" data-chip="attack" id="chip-attack">
              <div class="chip-card-tag">Offense</div>
              <div class="chip-card-title">Attack Focus</div>
              <div class="chip-card-desc">Double Charge Shot &amp; +22% Katana Wave damage.</div>
            </button>
            <button class="chip-card" data-chip="survival" id="chip-survival">
              <div class="chip-card-tag">Defense</div>
              <div class="chip-card-title">Survival Focus</div>
              <div class="chip-card-desc">Recharging hit barrier, +25 Max HP &amp; auto E-Tank save.</div>
            </button>
            <button class="chip-card" data-chip="classic" id="chip-classic">
              <div class="chip-card-tag">Skill</div>
              <div class="chip-card-title">Classic Focus</div>
              <div class="chip-card-desc">Faster thruster slide, bolt magnet &amp; 1.5× Score Multiplier.</div>
            </button>
          </div>

          <div class="title-actions">
            <button id="play-btn" class="btn-primary">Play Stage</button>
          </div>

          <div class="controls-strip">
            <span><b>WASD</b>Move / Jump</span>
            <span><b>SPACE</b>Hold Hover</span>
            <span><b>SHIFT</b>Slide</span>
            <span><b>LMB</b>Shoot / Hold Charge</span>
            <span><b>RMB</b>Katana Special</span>
            <span><b>E</b>Override</span>
          </div>
        </div>

        <div class="title-right">
          <div class="hero-halo">
            <div class="hero-ring"></div>
            <img id="title-gundam" alt="SD Samurai Gundam hero" />
          </div>
        </div>
      </section>

      <!-- Pause Overlay -->
      <section id="pause-screen" class="overlay hidden">
        <div class="modal-card">
          <div class="modal-kicker">System Standby</div>
          <div class="modal-title">Paused</div>
          <div class="controls-strip" style="justify-content:center;">
            <span><b>WASD</b>Move/Jump</span>
            <span><b>SHIFT</b>Slide</span>
            <span><b>LMB Hold</b>Charge Shot</span>
            <span><b>RMB</b>Special Ability</span>
            <span><b>E</b>Override Mode</span>
            <span><b>Q / 1 / 2</b>Switch Weapon</span>
          </div>
          <div class="modal-actions">
            <button id="resume-btn" class="btn-primary">Resume</button>
            <button id="pause-restart-btn" class="btn-secondary">Restart</button>
            <button id="pause-title-btn" class="btn-secondary">Title</button>
          </div>
        </div>
      </section>

      <!-- Game Over Overlay -->
      <section id="gameover-screen" class="overlay hidden">
        <div class="modal-card">
          <div class="modal-kicker" style="color:#ff5964;">Unit Offline</div>
          <div class="modal-title" style="color:#ff758f;">System Down</div>
          <div class="stats-grid">
            <div class="stat-item"><span>Reached</span><b id="go-area">AREA 1</b></div>
            <div class="stat-item"><span>Score</span><b id="go-score">0</b></div>
          </div>
          <div class="modal-actions">
            <button id="retry-cp-btn" class="btn-primary">Checkpoint</button>
            <button id="retry-full-btn" class="btn-secondary">Restart Stage</button>
          </div>
        </div>
      </section>

      <!-- Stage Clear Overlay -->
      <section id="clear-screen" class="overlay hidden">
        <div class="modal-card">
          <div class="modal-kicker">Exhibition Secured</div>
          <div class="modal-title">Stage Clear!</div>
          <div class="rank-row">
            <div class="rank-badge" id="clear-rank">S</div>
            <div class="stats-grid" style="flex:1;">
              <div class="stat-item"><span>Time</span><b id="clear-time">00:00.0</b></div>
              <div class="stat-item"><span>Score</span><b id="clear-score">0</b></div>
              <div class="stat-item"><span>Bolts</span><b id="clear-bolts">0 / 6</b></div>
              <div class="stat-item"><span>Damage</span><b id="clear-dmg">0</b></div>
              <div class="stat-item"><span>Max Combo</span><b id="clear-combo">×0</b></div>
              <div class="stat-item"><span>Retries</span><b id="clear-retries">0</b></div>
            </div>
          </div>
          <div class="modal-actions">
            <button id="clear-replay-btn" class="btn-primary">Play Again</button>
            <button id="clear-title-btn" class="btn-secondary">Switch Chip</button>
          </div>
        </div>
      </section>

      <!-- Mega Man Style Weapon Get Overlay -->
      <section id="weapon-get-screen" class="overlay hidden">
        <div class="weapon-get-card">
          <div class="wg-top-bar">
            <span class="wg-kicker">BOSS CORE ABSORBED • DATA INTEGRATED</span>
            <span class="wg-chip-tag">WEAPON GET</span>
          </div>
          <div class="wg-band">
            <div class="wg-hero-stage">
              <div class="wg-hero-halo"></div>
              <img id="weapon-get-gundam" alt="Gundam absorbing Zaku Comet" />
              <div class="wg-pedestal"></div>
            </div>
            <div class="wg-info">
              <div class="wg-skill-header">
                <div class="wg-icon-box" aria-hidden="true">
                  <svg viewBox="0 0 64 64" width="44" height="44">
                    <defs>
                      <linearGradient id="cometFlame" x1="0%" y1="50%" x2="100%" y2="50%">
                        <stop offset="0%" stop-color="#fff8d6" />
                        <stop offset="45%" stop-color="#ff758f" />
                        <stop offset="100%" stop-color="#b91c1c" />
                      </linearGradient>
                    </defs>
                    <path d="M5 36 L22 28 L18 35 L25 40 L7 45 Z" fill="#ffd166" />
                    <path d="M16 32 L42 18 L57 24 L48 39 L21 44 Z" fill="url(#cometFlame)" stroke="#ffe8a3" stroke-width="2" />
                    <path d="M40 20 L57 24 L49 36 Z" fill="#fff3c4" />
                    <path d="M22 26 L30 16 L37 22 Z" fill="#e11d48" stroke="#ffd166" stroke-width="1.5" />
                    <path d="M24 41 L28 51 L38 42 Z" fill="#e11d48" stroke="#ffd166" stroke-width="1.5" />
                  </svg>
                </div>
                <div>
                  <div class="wg-you-got">YOU GOT</div>
                  <div class="wg-skill-name">ZAKU COMET</div>
                </div>
              </div>
              <p class="wg-desc">
                Absorbed Char's Red Comet thruster data! Launches <b>3× high-speed crimson comet rockets</b> that pierce guards and ignite armored foes.
              </p>
              <div class="wg-controls-row">
                <span><b>Q / 2</b> Switch Weapon</span>
                <span><b>RMB / K</b> Launch Comet</span>
                <span><b>AREA 2</b> Gate Unlocked</span>
              </div>
            </div>
          </div>
          <div class="modal-actions wg-actions">
            <button id="weapon-get-equip-btn" class="btn-primary wg-equip-btn">Equip Zaku Comet</button>
            <button id="weapon-get-keep-btn" class="btn-secondary">Keep Katana Wave</button>
          </div>
        </div>
      </section>
    </div>

    <!-- Multi-touch Virtual Controls for iPad & iPhone -->
    <div id="touch-controls" class="hidden" aria-label="Touch Controls">
      <div class="touch-left">
        <div id="touch-dpad" class="touch-dpad" aria-label="Directional Pad">
          <button type="button" class="touch-btn dpad-btn dpad-up" data-dir="up" aria-label="Jump or Hold Hover">▲</button>
          <button type="button" class="touch-btn dpad-btn dpad-left" data-dir="left" aria-label="Move Left">◀</button>
          <button type="button" class="touch-btn dpad-btn dpad-right" data-dir="right" aria-label="Move Right">▶</button>
          <button type="button" class="touch-btn dpad-btn dpad-down" data-dir="down" aria-label="Crouch or Drop">▼</button>
        </div>
      </div>

      <div class="touch-right">
        <div class="touch-aux-row">
          <button type="button" id="touch-weapon" class="touch-btn touch-chip hidden" aria-label="Switch Special Weapon">
            <span id="touch-weapon-label">KATANA</span>
          </button>
          <button type="button" id="touch-slide" class="touch-btn touch-chip touch-slide" aria-label="Thruster Slide">
            <span>SLIDE</span>
          </button>
          <button type="button" id="touch-override" class="touch-btn touch-chip touch-override" aria-label="Activate Override Mode">
            <span>OVERRIDE</span>
          </button>
        </div>
        <div class="touch-action-pad">
          <button type="button" id="touch-special" class="touch-btn touch-toggle touch-special" aria-pressed="false" aria-label="Select Slash Attack">
            <span id="touch-special-icon">⚔</span>
            <small id="touch-special-label">SLASH</small>
            <em class="toggle-dot"></em>
          </button>
          <button type="button" id="touch-fire" class="touch-btn touch-toggle touch-fire selected" aria-pressed="true" aria-label="Select Fire Attack">
            <span>◎</span>
            <small>FIRE</small>
            <em class="toggle-dot"></em>
          </button>
        </div>
      </div>
    </div>

    <!-- Full Portrait Mobile Rotate Prompt with Animated Rotating Device Icon -->
    <div id="rotate-overlay" class="hidden" role="dialog" aria-modal="true" aria-labelledby="rotate-title">
      <div class="rotate-card">
        <div class="rotate-icon-stage" aria-hidden="true">
          <svg class="rotate-arrows-svg" viewBox="0 0 120 120" fill="none">
            <path d="M24 44 A40 40 0 0 1 76 22" stroke="#ffd166" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="6 5" />
            <path d="M71 15 L81 23 L70 28" stroke="#ffd166" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M96 76 A40 40 0 0 1 44 98" stroke="#58f5cb" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="6 5" />
            <path d="M49 105 L39 97 L50 92" stroke="#58f5cb" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <div class="rotate-phone-glyph">
            <div class="rotate-phone-speaker"></div>
            <div class="rotate-phone-screen">
              <span>16:9</span>
            </div>
            <div class="rotate-phone-bar"></div>
          </div>
        </div>
        <h2 id="rotate-title">ROTATE TO LANDSCAPE</h2>
        <p>Turn your device sideways for widescreen mecha combat and full dual-thumb arcade controls.</p>
        <div class="rotate-actions">
          <button type="button" id="rotate-lock-btn" class="btn-primary">⟳ Switch to Landscape</button>
          <button type="button" id="rotate-dismiss-btn" class="btn-secondary">Continue in Portrait</button>
        </div>
      </div>
    </div>

    <!-- Compact Floating Rotate Icon Badge (shown after dismissing modal while still portrait) -->
    <button type="button" id="rotate-hint" class="hidden" aria-label="Rotate device to landscape">
      <svg class="mini-rotate-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect x="8" y="3" width="12" height="22" rx="2.5" stroke="#ffd166" stroke-width="2" />
        <line x1="12" y1="21.5" x2="16" y2="21.5" stroke="#ffd166" stroke-width="1.8" stroke-linecap="round" />
        <path d="M4 12 C3 7 6 3 10 2.5" stroke="#58f5cb" stroke-width="2" stroke-linecap="round" />
        <path d="M2 10 L4.2 13 L6.8 10.6" stroke="#58f5cb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span>ROTATE TO LANDSCAPE</span>
    </button>
  </div>

  <script>
    window.GAME_ASSETS = {{
      hero: "data:image/webp;base64,{hero_b64}",
      portrait: "data:image/webp;base64,{port_b64}",
      heroDamaged: "data:image/webp;base64,{hero_dmg_b64}",
      damagedPortrait: "data:image/webp;base64,{dmg_port_b64}",
      heroAwakened: "data:image/webp;base64,{hero_aw_b64}",
      heroAwakenedPortrait: "data:image/webp;base64,{hero_aw_port_b64}",
      heroAwakenedDamaged: "data:image/webp;base64,{hero_aw_dmg_b64}",
      awakenedDamagedPortrait: "data:image/webp;base64,{aw_dmg_port_b64}",
      zakuWhite: "data:image/webp;base64,{zw_b64}",
      zakuRed: "data:image/webp;base64,{zr_b64}",
      zakuGreen: "data:image/webp;base64,{zg_b64}",
      zakuGold: "data:image/webp;base64,{zgold_b64}",
      acguy: "data:image/webp;base64,{acguy_b64}",
      rx78: "data:image/webp;base64,{rx78_b64}",
      rx78Portrait: "data:image/webp;base64,{rx_port_b64}",
      rx78DamagedPortrait: "data:image/webp;base64,{rx_dmg_port_b64}",
      rx78Form2: "data:image/webp;base64,{rx_f2_b64}",
      rx78Form2Portrait: "data:image/webp;base64,{rx_f2_port_b64}",
      rx78Form2Damaged: "data:image/webp;base64,{rx_f2_dmg_b64}",
      rx78Form2DamagedPortrait: "data:image/webp;base64,{rx_f2_dmg_port_b64}",
      rx78Form3: "data:image/webp;base64,{rx_f3_b64}",
      rx78Form3Portrait: "data:image/webp;base64,{rx_f3_port_b64}",
      rx78Form3Damaged: "data:image/webp;base64,{rx_f3_dmg_b64}",
      rx78Form3DamagedPortrait: "data:image/webp;base64,{rx_f3_dmg_port_b64}",
      zakuRedPortrait: "data:image/webp;base64,{zr_port_b64}",
      zakuRedDamagedPortrait: "data:image/webp;base64,{zr_dmg_port_b64}",
      cometMissile: "data:image/webp;base64,{comet_missile_b64}",
      microMissile: "data:image/webp;base64,{micro_missile_b64}",
      heroSheet: "data:image/webp;base64,{hero_sheet_b64}",
      heroDamagedSheet: "data:image/webp;base64,{hero_dmg_sheet_b64}",
      heroAwakenedSheet: "data:image/webp;base64,{hero_aw_sheet_b64}",
      heroAwakenedDamagedSheet: "data:image/webp;base64,{hero_aw_dmg_sheet_b64}",
      heroPowerup: "data:image/webp;base64,{hero_powerup_b64}",
      heroAwakenedPowerup: "data:image/webp;base64,{hero_aw_powerup_b64}",
      zakuGreenSheet: "data:image/webp;base64,{zg_sheet_b64}",
      zakuGreenDamagedSheet: "data:image/webp;base64,{zg_dmg_sheet_b64}",
      zakuGoldSheet: "data:image/webp;base64,{zgold_sheet_b64}",
      zakuWhiteSheet: "data:image/webp;base64,{zw_sheet_b64}",
      zakuWhiteDamagedSheet: "data:image/webp;base64,{zw_dmg_sheet_b64}",
      acguySheet: "data:image/webp;base64,{acguy_sheet_b64}",
      acguyDamagedSheet: "data:image/webp;base64,{acguy_dmg_sheet_b64}",
      zakuRedSheet: "data:image/webp;base64,{zr_sheet_b64}",
      zakuRedDamagedSheet: "data:image/webp;base64,{zr_dmg_sheet_b64}",
      rx78Sheet: "data:image/webp;base64,{rx78_sheet_b64}",
      rx78DamagedSheet: "data:image/webp;base64,{rx78_dmg_sheet_b64}",
      bgArea1: "data:image/webp;base64,{bg1_b64}",
      bgArea2: "data:image/webp;base64,{bg2_b64}",
      bgArea3: "data:image/webp;base64,{bg3_b64}"
    }};
  </script>
  <script>
{audio_js}
  </script>
  <script>
{data_js}
  </script>
  <script>
{sprites_js}
  </script>
  <script>
{engine_js}
  </script>
</body>
</html>
"""

out = ROOT / 'index.html'
out.write_text(html, encoding='utf-8')
print(f"Built {out} ({len(html):,} bytes)")
