// Rich cel-shaded renderers using real SD Gundam, Zaku II, Acguy & RX-78-2 sprite cutouts + dynamic VFX
const Renderer = (() => {
  const imgs = {};
  const whiteTint = {};
  const goldTint = {};
  const cyanTint = {};
  const texPatterns = {};
  let texturesReady = false;
  let dmgCanvas = null;
  let dmgCtx = null;

  function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeStoneTexture(opts) {
    const w = opts.w || 256;
    const h = opts.h || 256;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    const rnd = makeRng(opts.seed || 101);

    // Base fill
    g.fillStyle = opts.base;
    g.fillRect(0, 0, w, h);

    // Subtle tonal mottling clouds (organic watercolor stone wash)
    for (let i = 0; i < (opts.clouds || 90); i++) {
      const cx = rnd() * w;
      const cy = rnd() * h;
      const rx = 14 + rnd() * 38;
      const ry = 10 + rnd() * 26;
      const dark = rnd() < 0.54;
      const col = dark ? opts.mottleDark : opts.mottleLight;
      // Wrap across tile edges for seamlessness
      for (const ox of [-w, 0, w]) {
        for (const oy of [-h, 0, h]) {
          if (cx + ox + rx < 0 || cx + ox - rx > w || cy + oy + ry < 0 || cy + oy - ry > h) continue;
          const rg = g.createRadialGradient(cx + ox, cy + oy, 1, cx + ox, cy + oy, Math.max(rx, ry));
          rg.addColorStop(0, col);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = rg;
          g.beginPath();
          g.ellipse(cx + ox, cy + oy, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
          g.fill();
        }
      }
    }

    // Staggered weathered ashlar masonry blocks with individual tonal drift & bevels
    if (opts.rows && opts.cols) {
      const bh = h / opts.rows;
      const bw = w / opts.cols;
      for (let r = 0; r < opts.rows; r++) {
        const y0 = r * bh;
        const offset = (r % 2) * (bw * 0.5);
        for (let col = -1; col <= opts.cols; col++) {
          const x0 = col * bw + offset;
          const shade = (rnd() - 0.5) * 2; // -1..1
          g.fillStyle = shade > 0
            ? `rgba(${opts.hiRgb}, ${Math.abs(shade) * 0.14})`
            : `rgba(${opts.loRgb}, ${Math.abs(shade) * 0.22})`;
          g.fillRect(x0 + 2, y0 + 2, bw - 4, bh - 4);

          // Top-left worn stone highlight bevel
          g.strokeStyle = `rgba(${opts.hiRgb}, ${0.18 + rnd() * 0.12})`;
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(x0 + 2, y0 + bh - 3);
          g.lineTo(x0 + 2, y0 + 2);
          g.lineTo(x0 + bw - 3, y0 + 2);
          g.stroke();

          // Bottom-right carved shadow bevel
          g.strokeStyle = `rgba(${opts.loRgb}, ${0.42 + rnd() * 0.18})`;
          g.lineWidth = 1.8;
          g.beginPath();
          g.moveTo(x0 + bw - 2, y0 + 2);
          g.lineTo(x0 + bw - 2, y0 + bh - 2);
          g.lineTo(x0 + 2, y0 + bh - 2);
          g.stroke();

          // Deep recessed mortar seam
          g.strokeStyle = opts.mortar;
          g.lineWidth = opts.mortarW || 2.2;
          g.strokeRect(x0, y0, bw, bh);

          // Occasional chipped corner notch
          if (rnd() < 0.45) {
            const cornerX = rnd() < 0.5 ? x0 + 1 : x0 + bw - 7;
            const cornerY = rnd() < 0.5 ? y0 + 1 : y0 + bh - 6;
            g.fillStyle = opts.mortar;
            g.beginPath();
            g.moveTo(cornerX, cornerY);
            g.lineTo(cornerX + 5 + rnd() * 3, cornerY + 1);
            g.lineTo(cornerX + 2, cornerY + 4 + rnd() * 2);
            g.closePath();
            g.fill();
          }

          // Occasional jagged hairline crack across a block
          if (rnd() < (opts.crackChance || 0.36)) {
            let cx = x0 + bw * (0.2 + rnd() * 0.6);
            let cy = y0 + (rnd() < 0.5 ? 2 : bh - 2);
            const dirY = cy < y0 + bh * 0.5 ? 1 : -1;
            g.strokeStyle = opts.crackColor || opts.mortar;
            g.lineWidth = 1 + rnd() * 0.8;
            g.beginPath();
            g.moveTo(cx, cy);
            const steps = 2 + Math.floor(rnd() * 3);
            for (let s = 0; s < steps; s++) {
              cx += (rnd() - 0.5) * 16;
              cy += dirY * (5 + rnd() * 10);
              g.lineTo(cx, Math.max(y0 + 1, Math.min(y0 + bh - 1, cy)));
            }
            g.stroke();
          }

          // Vertical water/soot/rust drip streaks
          if (rnd() < (opts.stainChance || 0.45)) {
            const sx = x0 + 6 + rnd() * (bw - 12);
            const sh = bh * (0.35 + rnd() * 0.65);
            const sg = g.createLinearGradient(0, y0, 0, y0 + sh);
            sg.addColorStop(0, opts.stainColor || 'rgba(20, 16, 12, 0.24)');
            sg.addColorStop(1, 'rgba(20, 16, 12, 0)');
            g.fillStyle = sg;
            g.fillRect(sx, y0 + 1, 2 + rnd() * 5, sh);
          }

          // Subtle moss/lichen speck near horizontal seams
          if (opts.mossColor && rnd() < 0.32) {
            g.fillStyle = opts.mossColor;
            const mx = x0 + 6 + rnd() * (bw - 16);
            g.beginPath();
            g.ellipse(mx, y0 + 1.5, 4 + rnd() * 7, 1.8 + rnd() * 1.8, 0, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
    }

    // Fine mineral grain & pitted stone speckle
    const pits = opts.pits || 900;
    for (let i = 0; i < pits; i++) {
      const px = rnd() * w;
      const py = rnd() * h;
      const sz = rnd() < 0.8 ? 1.2 : 2.1;
      g.fillStyle = rnd() < 0.58
        ? `rgba(${opts.loRgb}, ${0.08 + rnd() * 0.22})`
        : `rgba(${opts.hiRgb}, ${0.06 + rnd() * 0.16})`;
      g.fillRect(px, py, sz, sz);
    }

    return c;
  }

  function makeBrushedMetalTexture(opts) {
    const w = opts.w || 128;
    const h = opts.h || 128;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    const rnd = makeRng(opts.seed || 707);

    g.fillStyle = opts.base;
    g.fillRect(0, 0, w, h);

    // Subtle oxidation / oil patina patches
    for (let i = 0; i < 40; i++) {
      const cx = rnd() * w;
      const cy = rnd() * h;
      const r = 10 + rnd() * 26;
      const rg = g.createRadialGradient(cx, cy, 1, cx, cy, r);
      rg.addColorStop(0, rnd() < 0.5 ? opts.patinaDark : opts.patinaLight);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
    }

    // Horizontal brushed metal micro-streaks
    for (let i = 0; i < 160; i++) {
      const y = rnd() * h;
      const x = rnd() * w;
      const len = 10 + rnd() * 36;
      g.strokeStyle = rnd() < 0.5 ? opts.streakHi : opts.streakLo;
      g.lineWidth = 0.7 + rnd() * 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len, y);
      g.stroke();
    }

    // Fine grit flecks
    for (let i = 0; i < 240; i++) {
      g.fillStyle = rnd() < 0.6 ? opts.patinaDark : opts.streakHi;
      g.fillRect(rnd() * w, rnd() * h, 1.3, 1.3);
    }
    return c;
  }

  function ensureTextures(ctx) {
    if (texturesReady) return;
    texturesReady = true;

    // AREA 1: Dusty ochre sunlit sandstone ruins (matches image_7dc110f9.png)
    const sandstone = makeStoneTexture({
      w: 256, h: 256, seed: 111,
      base: '#7e6648',
      mottleDark: 'rgba(54, 42, 29, 0.24)',
      mottleLight: 'rgba(186, 155, 112, 0.16)',
      hiRgb: '204, 175, 130',
      loRgb: '38, 28, 19',
      mortar: 'rgba(34, 24, 16, 0.85)',
      crackColor: 'rgba(28, 20, 14, 0.72)',
      stainColor: 'rgba(42, 34, 25, 0.22)',
      mossColor: 'rgba(84, 96, 56, 0.34)',
      rows: 7, cols: 4, mortarW: 2.0, pits: 1100, crackChance: 0.42
    });
    const sandstoneCap = makeStoneTexture({
      w: 192, h: 48, seed: 119,
      base: '#b09164',
      mottleDark: 'rgba(84, 65, 42, 0.22)',
      mottleLight: 'rgba(222, 198, 152, 0.22)',
      hiRgb: '230, 206, 160',
      loRgb: '64, 46, 28',
      mortar: 'rgba(38, 27, 18, 0.82)',
      mossColor: 'rgba(88, 102, 56, 0.28)',
      rows: 2, cols: 4, mortarW: 1.8, pits: 360, crackChance: 0.38
    });

    // AREA 2: Warm soot-streaked carved umber foundry masonry (matches image_e5673491.png)
    const foundry = makeStoneTexture({
      w: 256, h: 256, seed: 222,
      base: '#614a34',
      mottleDark: 'rgba(28, 20, 15, 0.32)',
      mottleLight: 'rgba(156, 120, 78, 0.14)',
      hiRgb: '176, 138, 92',
      loRgb: '26, 18, 12',
      mortar: 'rgba(24, 17, 12, 0.90)',
      crackColor: 'rgba(20, 13, 9, 0.82)',
      stainColor: 'rgba(20, 15, 11, 0.34)',
      rows: 7, cols: 4, mortarW: 2.2, pits: 1200, crackChance: 0.50, stainChance: 0.60
    });
    const foundryCap = makeStoneTexture({
      w: 192, h: 48, seed: 229,
      base: '#9b7b51',
      mottleDark: 'rgba(54, 38, 24, 0.28)',
      mottleLight: 'rgba(210, 178, 124, 0.20)',
      hiRgb: '216, 184, 128',
      loRgb: '42, 28, 18',
      mortar: 'rgba(26, 18, 12, 0.88)',
      rows: 2, cols: 4, mortarW: 1.8, pits: 380, crackChance: 0.45
    });

    // AREA 3: Cool moonlit weathered gothic limestone (matches image_5de8badf.png)
    const gothic = makeStoneTexture({
      w: 256, h: 256, seed: 333,
      base: '#4e545d',
      mottleDark: 'rgba(24, 28, 36, 0.32)',
      mottleLight: 'rgba(152, 160, 170, 0.14)',
      hiRgb: '178, 184, 192',
      loRgb: '22, 26, 34',
      mortar: 'rgba(20, 24, 32, 0.88)',
      crackColor: 'rgba(18, 21, 28, 0.78)',
      stainColor: 'rgba(26, 31, 38, 0.30)',
      mossColor: 'rgba(68, 82, 58, 0.28)',
      rows: 7, cols: 4, mortarW: 2.0, pits: 1150, crackChance: 0.46, stainChance: 0.55
    });
    const gothicCap = makeStoneTexture({
      w: 192, h: 48, seed: 339,
      base: '#878b90',
      mottleDark: 'rgba(46, 50, 58, 0.26)',
      mottleLight: 'rgba(188, 194, 200, 0.22)',
      hiRgb: '198, 202, 206',
      loRgb: '34, 38, 46',
      mortar: 'rgba(24, 28, 36, 0.84)',
      mossColor: 'rgba(72, 84, 58, 0.25)',
      rows: 2, cols: 4, mortarW: 1.8, pits: 360, crackChance: 0.40
    });

    // Oxidized forged iron & tarnished antique brass
    const forgedIron = makeBrushedMetalTexture({
      w: 128, h: 128, seed: 444,
      base: '#342f2c',
      patinaDark: 'rgba(14, 12, 11, 0.34)',
      patinaLight: 'rgba(116, 86, 58, 0.16)',
      streakHi: 'rgba(140, 132, 122, 0.12)',
      streakLo: 'rgba(18, 15, 14, 0.24)'
    });
    const antiqueBrass = makeBrushedMetalTexture({
      w: 128, h: 128, seed: 555,
      base: '#7c6238',
      patinaDark: 'rgba(42, 34, 22, 0.32)',
      patinaLight: 'rgba(196, 162, 98, 0.16)',
      streakHi: 'rgba(218, 186, 118, 0.18)',
      streakLo: 'rgba(46, 32, 16, 0.24)'
    });
    const verdigrisBronze = makeBrushedMetalTexture({
      w: 128, h: 128, seed: 666,
      base: '#685038',
      patinaDark: 'rgba(30, 24, 18, 0.32)',
      patinaLight: 'rgba(78, 108, 96, 0.16)',
      streakHi: 'rgba(176, 138, 92, 0.14)',
      streakLo: 'rgba(34, 22, 14, 0.26)'
    });

    texPatterns.sandstone = ctx.createPattern(sandstone, 'repeat');
    texPatterns.sandstoneCap = ctx.createPattern(sandstoneCap, 'repeat');
    texPatterns.foundry = ctx.createPattern(foundry, 'repeat');
    texPatterns.foundryCap = ctx.createPattern(foundryCap, 'repeat');
    texPatterns.gothic = ctx.createPattern(gothic, 'repeat');
    texPatterns.gothicCap = ctx.createPattern(gothicCap, 'repeat');
    texPatterns.iron = ctx.createPattern(forgedIron, 'repeat');
    texPatterns.brass = ctx.createPattern(antiqueBrass, 'repeat');
    texPatterns.bronze = ctx.createPattern(verdigrisBronze, 'repeat');
  }

  function getPattern(key, ctx) {
    if (ctx) ensureTextures(ctx);
    return texPatterns[key] || null;
  }

  function drawDamageDecals(g, w, h, hpFrac, time, seed = 0) {
    // Subtle organic heat/soot feedback ONLY for models that lack a separate hand-drawn damaged sheet (e.g. Form 2/3)
    const dmg = Math.max(0, Math.min(1, (0.62 - hpFrac) / 0.52));
    if (dmg <= 0.01) return;

    g.save();
    g.globalCompositeOperation = 'source-atop';

    const scorches = [
      { x: 0.48, y: 0.46, r: 0.22, min: 0.05 },
      { x: 0.30, y: 0.32, r: 0.16, min: 0.18 },
      { x: 0.68, y: 0.58, r: 0.18, min: 0.30 },
      { x: 0.54, y: 0.24, r: 0.17, min: 0.45 }
    ];
    for (const sc of scorches) {
      if (dmg < sc.min) continue;
      const a = Math.min(0.48, (dmg - sc.min) * 0.65 + 0.12);
      const sx = sc.x * w;
      const sy = sc.y * h;
      const sr = sc.r * Math.max(w, h) * (0.72 + dmg * 0.38);
      const sg = g.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr);
      sg.addColorStop(0, `rgba(18, 12, 10, ${a})`);
      sg.addColorStop(0.55, `rgba(38, 22, 16, ${a * 0.48})`);
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = sg;
      g.beginPath();
      g.arc(sx, sy, sr, 0, Math.PI * 2);
      g.fill();
    }

    // Critical overheating glow pulse (no drawn crack lines)
    if (hpFrac <= 0.28) {
      const pulse = 0.06 + 0.14 * Math.abs(Math.sin(time * 12 + seed));
      g.fillStyle = `rgba(255, 56, 48, ${pulse})`;
      g.fillRect(0, 0, w, h);
    }

    // Brief electrical short-circuit spark across battered armor
    if (hpFrac <= 0.44 && Math.sin(time * 31 + seed * 7) > (hpFrac <= 0.25 ? 0.5 : 0.8)) {
      const ax = (0.35 + ((Math.floor(time * 17 + seed) * 19) % 30) * 0.01) * w;
      const ay = (0.28 + ((Math.floor(time * 13 + seed) * 23) % 36) * 0.01) * h;
      g.strokeStyle = Math.sin(time * 60) > 0 ? '#7df9ff' : '#ffe066';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(ax + (Math.random() - 0.5) * 20, ay + (Math.random() - 0.5) * 16);
      g.lineTo(ax + (Math.random() - 0.5) * 24, ay + (Math.random() - 0.5) * 22);
      g.stroke();
    }

    g.restore();
  }

  function makeTintedCanvas(img, color) {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function loadOne(key, src, makeTints = false) {
    return new Promise((resolve) => {
      if (!src) return resolve();
      const im = new Image();
      im.onload = () => {
        imgs[key] = im;
        if (makeTints) {
          whiteTint[key] = makeTintedCanvas(im, '#ffffff');
          goldTint[key] = makeTintedCanvas(im, '#ffd166');
          cyanTint[key] = makeTintedCanvas(im, '#2be0a6');
        }
        resolve();
      };
      im.onerror = () => resolve();
      im.src = src;
    });
  }

  function initAssets(assetMap) {
    const tasks = [
      loadOne('hero', assetMap.hero, true),
      loadOne('portrait', assetMap.portrait, false),
      loadOne('heroDamaged', assetMap.heroDamaged, true),
      loadOne('damagedPortrait', assetMap.damagedPortrait, false),
      loadOne('heroAwakened', assetMap.heroAwakened, true),
      loadOne('heroAwakenedPortrait', assetMap.heroAwakenedPortrait, false),
      loadOne('heroAwakenedDamaged', assetMap.heroAwakenedDamaged, true),
      loadOne('awakenedDamagedPortrait', assetMap.awakenedDamagedPortrait, false),
      loadOne('zakuWhite', assetMap.zakuWhite, true),
      loadOne('zakuRed', assetMap.zakuRed, true),
      loadOne('zakuGreen', assetMap.zakuGreen, true),
      loadOne('zakuGold', assetMap.zakuGold, true),
      loadOne('acguy', assetMap.acguy, true),
      loadOne('rx78', assetMap.rx78, true),
      loadOne('rx78Portrait', assetMap.rx78Portrait, false),
      loadOne('rx78DamagedPortrait', assetMap.rx78DamagedPortrait, false),
      loadOne('rx78Form2', assetMap.rx78Form2, true),
      loadOne('rx78Form2Portrait', assetMap.rx78Form2Portrait, false),
      loadOne('rx78Form3', assetMap.rx78Form3, true),
      loadOne('rx78Form3Portrait', assetMap.rx78Form3Portrait, false),
      loadOne('zakuRedPortrait', assetMap.zakuRedPortrait, false),
      loadOne('zakuRedDamagedPortrait', assetMap.zakuRedDamagedPortrait, false),
      loadOne('cometMissile', assetMap.cometMissile, false),
      loadOne('microMissile', assetMap.microMissile, false),
      loadOne('heroSheet', assetMap.heroSheet, true),
      loadOne('heroDamagedSheet', assetMap.heroDamagedSheet, true),
      loadOne('heroAwakenedSheet', assetMap.heroAwakenedSheet, true),
      loadOne('heroAwakenedDamagedSheet', assetMap.heroAwakenedDamagedSheet, true),
      loadOne('heroPowerup', assetMap.heroPowerup, true),
      loadOne('heroAwakenedPowerup', assetMap.heroAwakenedPowerup, true),
      loadOne('zakuGreenSheet', assetMap.zakuGreenSheet, true),
      loadOne('zakuGreenDamagedSheet', assetMap.zakuGreenDamagedSheet, true),
      loadOne('zakuGoldSheet', assetMap.zakuGoldSheet, true),
      loadOne('zakuWhiteSheet', assetMap.zakuWhiteSheet, true),
      loadOne('zakuWhiteDamagedSheet', assetMap.zakuWhiteDamagedSheet, true),
      loadOne('acguySheet', assetMap.acguySheet, true),
      loadOne('acguyDamagedSheet', assetMap.acguyDamagedSheet, true),
      loadOne('zakuRedSheet', assetMap.zakuRedSheet, true),
      loadOne('zakuRedDamagedSheet', assetMap.zakuRedDamagedSheet, true),
      loadOne('rx78Sheet', assetMap.rx78Sheet, true),
      loadOne('rx78DamagedSheet', assetMap.rx78DamagedSheet, true),
      loadOne('bgArea1', assetMap.bgArea1, false),
      loadOne('bgArea2', assetMap.bgArea2, false),
      loadOne('bgArea3', assetMap.bgArea3, false)
    ];
    return Promise.all(tasks);
  }

  function drawStar(ctx, x, y, spikes, outerR, innerR) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawGear(ctx, cx, cy, outerR, teeth, rot, color, rimHighlight = 'rgba(218, 182, 118, 0.28)') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    const innerR = outerR * 0.80;
    const step = (Math.PI * 2) / (teeth * 2);
    for (let i = 0; i < teeth * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = i * step;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 14, 10, 0.65)';
    ctx.lineWidth = Math.max(1.2, outerR * 0.055);
    ctx.stroke();

    // Inner recessed gear ring
    ctx.fillStyle = 'rgba(18, 14, 10, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.64, 0, Math.PI * 2);
    ctx.fill();

    // Cutout spokes / axle hole
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, outerR * 0.14);
    for (let s = 0; s < 4; s++) {
      const sa = s * (Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * outerR * 0.2, Math.sin(sa) * outerR * 0.2);
      ctx.lineTo(Math.cos(sa) * outerR * 0.66, Math.sin(sa) * outerR * 0.66);
      ctx.stroke();
    }

    // Center hub + bolt ring highlight
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rimHighlight;
    ctx.lineWidth = Math.max(1.2, outerR * 0.05);
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.68, -Math.PI * 0.85, Math.PI * 0.15);
    ctx.stroke();

    ctx.fillStyle = 'rgba(16, 12, 10, 0.72)';
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMirroredParallax(ctx, img, camX, parallax) {
    const drawH = GAME_H;
    const drawW = Math.ceil(drawH * (img.width / img.height));
    const scroll = camX * parallax;
    const baseTile = Math.floor(scroll / drawW);
    const offsetX = -(scroll - baseTile * drawW);
    for (let i = -1; i <= Math.ceil(GAME_W / drawW) + 1; i++) {
      const tileIdx = baseTile + i;
      const dx = Math.floor(offsetX + i * drawW);
      const flip = Math.abs(tileIdx) % 2 === 1;
      ctx.save();
      if (flip) {
        ctx.translate(dx + drawW, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, drawW + 1, drawH);
      } else {
        ctx.drawImage(img, dx, 0, drawW + 1, drawH);
      }
      ctx.restore();
    }
  }

  function drawJetPlume(ctx, x, y, angle, length, width, theme, time, intensity = 1, hideNozzle = false) {
    const palettes = {
      cyan: { glow: 'rgba(56, 232, 200, 0.72)', outer: '#0ea5e9', mid: '#38f9d7', core: '#ffffff', ring: 'rgba(125, 249, 255, 0.55)' },
      gold: { glow: 'rgba(255, 190, 64, 0.85)', outer: '#f97316', mid: '#ffe066', core: '#ffffff', ring: 'rgba(255, 230, 128, 0.65)' },
      blue: { glow: 'rgba(56, 189, 248, 0.72)', outer: '#2563eb', mid: '#7dd3fc', core: '#f0f9ff', ring: 'rgba(147, 197, 253, 0.55)' },
      red:  { glow: 'rgba(255, 77, 109, 0.82)', outer: '#be123c', mid: '#fb7185', core: '#fff1f2', ring: 'rgba(255, 160, 122, 0.58)' }
    };
    const pal = palettes[theme] || palettes.cyan;
    const flick = 0.88 + Math.sin(time * 68 + x * 0.13) * 0.08 + Math.random() * 0.14;
    const len = length * flick * intensity;
    const w = width * (0.94 + Math.sin(time * 52 + y * 0.09) * 0.06);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    if (!hideNozzle) {
      // Metallic nozzle lip
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-5, -w * 0.56, 9, w * 1.12, 2.5);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-3, -w * 0.48, 3, w * 0.96);
    }

    ctx.globalCompositeOperation = 'lighter';

    // Nozzle exit flare bloom
    const ng = ctx.createRadialGradient(3, 0, 1, 3, 0, w * 1.9);
    ng.addColorStop(0, pal.core);
    ng.addColorStop(0.32, pal.glow);
    ng.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(3, 0, w * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Soft outer plasma trail halo
    const og = ctx.createLinearGradient(0, 0, len * 1.18, 0);
    og.addColorStop(0, pal.glow);
    og.addColorStop(0.45, pal.outer);
    og.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.moveTo(1, -w * 0.78);
    ctx.quadraticCurveTo(len * 0.42, -w * 0.92, len * 1.18, 0);
    ctx.quadraticCurveTo(len * 0.42, w * 0.92, 1, w * 0.78);
    ctx.closePath();
    ctx.fill();

    // Mid electric ionized cone
    const mg = ctx.createLinearGradient(0, 0, len * 0.92, 0);
    mg.addColorStop(0, pal.core);
    mg.addColorStop(0.35, pal.mid);
    mg.addColorStop(0.85, pal.outer);
    mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.moveTo(2, -w * 0.46);
    ctx.quadraticCurveTo(len * 0.34, -w * 0.56, len * 0.94, 0);
    ctx.quadraticCurveTo(len * 0.34, w * 0.56, 2, w * 0.46);
    ctx.closePath();
    ctx.fill();

    // White-hot supersonic core
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(2, -w * 0.23);
    ctx.quadraticCurveTo(len * 0.26, -w * 0.26, len * 0.52, 0);
    ctx.quadraticCurveTo(len * 0.26, w * 0.26, 2, w * 0.23);
    ctx.closePath();
    ctx.fill();

    // Mach shock diamonds along exhaust centerline
    const diamonds = intensity > 0.85 ? 3 : 2;
    for (let i = 0; i < diamonds; i++) {
      const frac = 0.2 + i * 0.24;
      const dx = len * frac;
      const ds = (1 - i * 0.24) * w * 0.34 * (0.85 + Math.sin(time * 80 + i * 2.1) * 0.15);
      ctx.globalAlpha = 0.9 - i * 0.22;
      ctx.fillStyle = i === 0 ? '#ffffff' : pal.mid;
      ctx.beginPath();
      ctx.moveTo(dx - ds * 1.4, 0);
      ctx.lineTo(dx, -ds);
      ctx.lineTo(dx + ds * 1.8, 0);
      ctx.lineTo(dx, ds);
      ctx.closePath();
      ctx.fill();
    }

    // Traveling plasma thrust ring
    const ringPhase = (time * 8.5 + x * 0.02) % 1;
    const rx = 6 + ringPhase * len * 0.68;
    const rr = w * (0.48 + ringPhase * 0.35);
    ctx.globalAlpha = (1 - ringPhase) * 0.52 * intensity;
    ctx.strokeStyle = pal.ring;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(rx, 0, Math.max(1.5, rr * 0.28), rr, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawReticle(ctx, mx, my, player, time) {
    if (!player) return;
    const charging = player.chargeTier > 0;
    const ov = player.overrideActive;
    const col = player.chargeTier === 3 ? '#ff4d6d' : (ov || player.chargeTier === 2) ? '#ffd166' : '#3bf0c2';
    const r = charging ? 13 + Math.sin(time * 24) * 2.5 : 10;

    ctx.save();
    ctx.translate(mx, my);

    // Subtle rotating outer bracket ring
    ctx.save();
    ctx.rotate(time * (charging ? 2.4 : 0.9));
    ctx.strokeStyle = col;
    ctx.globalAlpha = charging ? 0.95 : 0.78;
    ctx.lineWidth = charging ? 2.2 : 1.7;
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI / 2) + 0.35;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a0 + 0.87);
      ctx.stroke();
    }
    ctx.restore();

    // Inner crosshair ticks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r - 5, 0); ctx.lineTo(-4, 0);
    ctx.moveTo(4, 0); ctx.lineTo(r + 5, 0);
    ctx.moveTo(0, -r - 5); ctx.lineTo(0, -4);
    ctx.moveTo(0, 4); ctx.lineTo(0, r + 5);
    ctx.stroke();

    // Precision center pip
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawBackground(ctx, camX, time, areaId, bgFireworks) {
    const bgKey = areaId === 1 ? 'bgArea1' : areaId === 2 ? 'bgArea2' : 'bgArea3';
    const bgImg = imgs[bgKey];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const parallax = areaId === 1 ? 0.16 : areaId === 2 ? 0.20 : 0.14;
      drawMirroredParallax(ctx, bgImg, camX, parallax);

      if (areaId === 1) {
        // Twinkling dusk stars in upper sunset sky
        for (let i = 0; i < 36; i++) {
          const sx = ((i * 197 - camX * 0.04) % GAME_W + GAME_W) % GAME_W;
          const sy = 14 + (i * 53) % 190;
          const tw = 0.25 + 0.75 * Math.abs(Math.sin(time * 2.1 + i));
          ctx.fillStyle = `rgba(255, 248, 220, ${tw * 0.75})`;
          const sz = i % 5 === 0 ? 3 : 2;
          ctx.fillRect(sx, sy, sz, sz);
        }
        // Subtle warm floating dust motes
        for (let i = 0; i < 18; i++) {
          const mx = ((i * 131 + time * (12 + (i % 4) * 6) - camX * 0.28) % GAME_W + GAME_W) % GAME_W;
          const my = 220 + ((i * 79 + Math.sin(time * 1.2 + i) * 28) % 360);
          ctx.fillStyle = `rgba(255, 220, 145, ${0.22 + 0.18 * Math.sin(time * 2.4 + i)})`;
          ctx.beginPath();
          ctx.arc(mx, my, i % 3 === 0 ? 2.6 : 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        // Gentle golden readability scrim near floor
        const scrim = ctx.createLinearGradient(0, 470, 0, GAME_H);
        scrim.addColorStop(0, 'rgba(18, 24, 42, 0)');
        scrim.addColorStop(1, 'rgba(14, 20, 34, 0.34)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 470, GAME_W, GAME_H - 470);
      } else if (areaId === 2) {
        // Warm overhead pulsing spotlight haze & rising foundry embers
        const spotPulse = 0.08 + 0.04 * Math.sin(time * 2.6);
        const sg = ctx.createLinearGradient(0, 0, 0, 360);
        sg.addColorStop(0, `rgba(255, 210, 110, ${spotPulse})`);
        sg.addColorStop(1, 'rgba(255, 160, 60, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, GAME_W, 360);

        for (let i = 0; i < 34; i++) {
          const ex = ((i * 97 + Math.sin(time * 1.6 + i) * 26 - camX * 0.42) % GAME_W + GAME_W) % GAME_W;
          const ey = GAME_H - ((time * (58 + (i % 5) * 16) + i * 73) % GAME_H);
          const hot = i % 3 === 0;
          ctx.fillStyle = hot ? 'rgba(255, 228, 128, 0.78)' : 'rgba(255, 120, 52, 0.62)';
          ctx.beginPath();
          ctx.arc(ex, ey, hot ? 2.8 : 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle lower contrast scrim for crisp silhouettes
        const scrim = ctx.createLinearGradient(0, 480, 0, GAME_H);
        scrim.addColorStop(0, 'rgba(16, 12, 10, 0)');
        scrim.addColorStop(1, 'rgba(12, 10, 10, 0.30)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 480, GAME_W, GAME_H - 480);
      } else {
        // Moonlit Gothic Cathedral Courtyard + Title Screen!
        for (let i = 0; i < 52; i++) {
          const sx = ((i * 173 - camX * 0.04) % GAME_W + GAME_W) % GAME_W;
          const sy = (i * 67) % 270;
          const tw = 0.3 + 0.7 * Math.abs(Math.sin(time * 2.4 + i));
          ctx.fillStyle = `rgba(230, 246, 255, ${tw * 0.72})`;
          const sz = i % 6 === 0 ? 3 : 1.8;
          ctx.fillRect(sx, sy, sz, sz);
        }
        // Celebratory fireworks bursting over the moonlit spires
        if (bgFireworks) {
          for (const fw of bgFireworks) {
            const alpha = Math.max(0, 1 - fw.age / fw.life);
            const rad = fw.age * fw.speed;
            ctx.save();
            ctx.globalAlpha = alpha * 0.78;
            for (let k = 0; k < fw.rays; k++) {
              const a = (k / fw.rays) * Math.PI * 2 + fw.rot;
              const px = fw.x + Math.cos(a) * rad;
              const py = fw.y + Math.sin(a) * rad + fw.age * fw.age * 28;
              ctx.fillStyle = fw.color;
              ctx.beginPath();
              ctx.arc(px, py, 3.0 * alpha + 0.9, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = fw.color;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(fw.x + Math.cos(a) * rad * 0.7, fw.y + Math.sin(a) * rad * 0.7 + fw.age * fw.age * 20);
              ctx.lineTo(px, py);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
        // Drifting moonlit mist wisps
        for (let i = 0; i < 6; i++) {
          const wx = ((i * 260 + time * (16 + i * 3) - camX * 0.22) % (GAME_W + 320) + (GAME_W + 320)) % (GAME_W + 320) - 160;
          const wy = 490 + (i % 3) * 34;
          const wg = ctx.createRadialGradient(wx, wy, 10, wx, wy, 150);
          wg.addColorStop(0, 'rgba(180, 215, 240, 0.14)');
          wg.addColorStop(1, 'rgba(180, 215, 240, 0)');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.ellipse(wx, wy, 150, 42, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Floating warm torch ember flecks
        for (let i = 0; i < 16; i++) {
          const fx = ((i * 119 + Math.sin(time * 2.2 + i) * 18 - camX * 0.35) % GAME_W + GAME_W) % GAME_W;
          const fy = 470 - ((time * (28 + (i % 4) * 10) + i * 41) % 210);
          ctx.fillStyle = `rgba(255, 196, 98, ${0.42 + 0.3 * Math.sin(time * 6 + i)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle lower contrast scrim for platform clarity
        const scrim = ctx.createLinearGradient(0, 490, 0, GAME_H);
        scrim.addColorStop(0, 'rgba(10, 18, 32, 0)');
        scrim.addColorStop(1, 'rgba(8, 14, 28, 0.32)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 490, GAME_W, GAME_H - 490);
      }
      return;
    }

    if (areaId === 1) {
      // AREA 1: Exhibition Skyline (procedural fallback)
      // L0: Deep cerulean-to-coral-gold sunset gradient + low sun + volumetric clouds
      const grad = ctx.createLinearGradient(0, 0, 0, GAME_H);
      grad.addColorStop(0, '#163d70');
      grad.addColorStop(0.45, '#3c82bd');
      grad.addColorStop(0.76, '#f4b77a');
      grad.addColorStop(1, '#e77a5c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, GAME_W, GAME_H);

      const sunX = 940 - (camX * 0.04);
      const sunGrad = ctx.createRadialGradient(sunX, 240, 20, sunX, 240, 230);
      sunGrad.addColorStop(0, 'rgba(255, 248, 210, 0.96)');
      sunGrad.addColorStop(0.35, 'rgba(255, 214, 128, 0.5)');
      sunGrad.addColorStop(1, 'rgba(255, 160, 90, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, 240, 230, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 242, 224, 0.34)';
      for (let i = 0; i < 9; i++) {
        const cx = ((i * 270 - camX * 0.07) % (GAME_W + 340) + (GAME_W + 340)) % (GAME_W + 340) - 170;
        const cy = 85 + (i % 3) * 56;
        ctx.beginPath();
        ctx.roundRect(cx, cy, 140 + (i % 2) * 55, 28, 14);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(cx + 28, cy - 16, 82, 26, 13);
        ctx.fill();
      }

      // L1 (0.14x): Far World's Fair skyscrapers, window grids, pulsing aviation beacons, geodesic domes
      const farOff = -(camX * 0.14) % 720;
      for (let x = farOff - 720; x < GAME_W + 720; x += 720) {
        // Skyscrapers
        ctx.fillStyle = '#23446d';
        ctx.fillRect(x + 30, 240, 74, 420);
        ctx.fillRect(x + 118, 300, 62, 360);
        ctx.fillRect(x + 420, 195, 58, 465);
        // Spire
        ctx.beginPath();
        ctx.moveTo(x + 449, 100);
        ctx.lineTo(x + 466, 195);
        ctx.lineTo(x + 432, 195);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x + 449, 255, 56, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        // Aviation beacon
        const beacon = 0.45 + 0.55 * Math.sin(time * 3);
        ctx.fillStyle = `rgba(255, 77, 109, ${beacon})`;
        ctx.beginPath();
        ctx.arc(x + 449, 100, 4.5, 0, Math.PI * 2);
        ctx.fill();
        // Window grids
        for (let wy = 260; wy < 560; wy += 22) {
          for (let wx = 0; wx < 3; wx++) {
            ctx.fillStyle = (wx + wy) % 5 === 0 ? 'rgba(88, 245, 203, 0.45)' : 'rgba(255, 214, 128, 0.35)';
            ctx.fillRect(x + 42 + wx * 18, wy, 10, 12);
            ctx.fillRect(x + 430 + wx * 14, wy - 40, 8, 10);
          }
        }
        // Spotlit geodesic exhibition dome
        ctx.fillStyle = '#294c78';
        ctx.beginPath();
        ctx.arc(x + 280, 560, 118, Math.PI, 0);
        ctx.lineTo(x + 398, 650);
        ctx.lineTo(x + 162, 650);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(124, 199, 255, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + 280, 560, 118, Math.PI, 0);
        ctx.stroke();
      }

      // L2 (0.26x): Giant Rotating Ferris Wheel (12 articulated gondolas) + Elevated Sky-Monorail Viaduct
      const midFarOff = -(camX * 0.26) % 860;
      const gondolaCols = ['#ffd166', '#2be0a6', '#ff5964', '#7cc7ff'];
      for (let x = midFarOff - 860; x < GAME_W + 860; x += 860) {
        const fwX = x + 640;
        const fwY = 390;
        const fwR = 112;
        ctx.save();
        // Support A-frame legs
        ctx.strokeStyle = '#1d3758';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(fwX - 68, 660);
        ctx.lineTo(fwX, fwY);
        ctx.lineTo(fwX + 68, 660);
        ctx.stroke();
        // Double-ring illuminated rim & spokes
        ctx.strokeStyle = '#335d8f';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(fwX, fwY, fwR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 214, 102, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(fwX, fwY, fwR * 0.78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 232, 160, 0.85)';
        ctx.beginPath();
        ctx.arc(fwX, fwY, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.5;
        for (let a = 0; a < 12; a++) {
          const ang = time * 0.22 + (a * Math.PI * 2) / 12;
          const gx = fwX + Math.cos(ang) * fwR;
          const gy = fwY + Math.sin(ang) * fwR;
          ctx.strokeStyle = '#3e6da3';
          ctx.beginPath();
          ctx.moveTo(fwX, fwY);
          ctx.lineTo(gx, gy);
          ctx.stroke();
          // Counter-rotated hanging gondola
          ctx.fillStyle = '#152a45';
          ctx.fillRect(gx - 8, gy + 2, 16, 13);
          ctx.fillStyle = gondolaCols[(a + Math.floor(time * 2)) % 4];
          ctx.fillRect(gx - 5, gy + 5, 10, 5);
        }
        ctx.restore();
      }

      // Warm atmospheric horizon haze band separating far skyline from midground exhibition
      const haze = ctx.createLinearGradient(0, 390, 0, 620);
      haze.addColorStop(0, 'rgba(255, 198, 132, 0)');
      haze.addColorStop(0.65, 'rgba(255, 178, 120, 0.22)');
      haze.addColorStop(1, 'rgba(235, 122, 92, 0.14)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, 390, GAME_W, 230);

      // Elevated Sky-Monorail Viaduct with support piers + 3-car bullet train & headlight beam
      const pierOff = -(camX * 0.34) % 240;
      ctx.fillStyle = '#182f4c';
      for (let px = pierOff - 240; px < GAME_W + 240; px += 240) {
        ctx.fillRect(px + 80, 502, 18, 190);
        ctx.fillStyle = '#24456d';
        ctx.fillRect(px + 74, 500, 30, 8);
        ctx.fillStyle = '#182f4c';
      }
      ctx.fillStyle = '#1c3554';
      ctx.fillRect(0, 488, GAME_W, 14);
      ctx.fillStyle = '#5eead4';
      ctx.fillRect(0, 498, GAME_W, 2);
      ctx.fillStyle = '#2d5885';
      ctx.fillRect(0, 485, GAME_W, 4);
      const monoX = ((time * 180) % 1800) - 300;
      // Headlight beam cone ahead of lead car
      const hGrad = ctx.createLinearGradient(monoX + 74, 475, monoX + 200, 475);
      hGrad.addColorStop(0, 'rgba(255, 248, 200, 0.52)');
      hGrad.addColorStop(1, 'rgba(255, 248, 200, 0)');
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.moveTo(monoX + 72, 470);
      ctx.lineTo(monoX + 205, 456);
      ctx.lineTo(monoX + 205, 492);
      ctx.lineTo(monoX + 72, 482);
      ctx.closePath();
      ctx.fill();
      for (let c = 0; c < 3; c++) {
        const cx = monoX - c * 82;
        ctx.fillStyle = '#e7f4fb';
        ctx.beginPath();
        ctx.roundRect(cx, 464, 76, 22, c === 0 ? [12, 16, 4, 4] : 5);
        ctx.fill();
        ctx.fillStyle = '#2be0a6';
        ctx.fillRect(cx + 4, 481, 68, 3);
        ctx.fillStyle = '#38bdf8';
        for (let w = 0; w < 4; w++) {
          ctx.fillRect(cx + 10 + w * 15, 469, 10, 7);
        }
        if (c === 0) {
          ctx.fillStyle = '#fff8c9';
          ctx.beginPath();
          ctx.arc(cx + 71, 476, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // L3 (0.48x): Neon exhibition archways with chasing marquee bulbs + holographic EXPO 2026 banners + spotlights
      const nearOff = -(camX * 0.48) % 440;
      for (let x = nearOff - 440; x < GAME_W + 440; x += 440) {
        // Sweeping pavilion spotlight
        ctx.save();
        ctx.translate(x + 220, 650);
        ctx.rotate(Math.sin(time * 0.9 + x * 0.01) * 0.25);
        const sp = ctx.createLinearGradient(0, 0, 0, -480);
        sp.addColorStop(0, 'rgba(255, 224, 130, 0.16)');
        sp.addColorStop(1, 'rgba(255, 224, 130, 0)');
        ctx.fillStyle = sp;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-75, -480);
        ctx.lineTo(75, -480);
        ctx.lineTo(10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Archway pillars & span
        ctx.fillStyle = '#1b3554';
        ctx.fillRect(x + 24, 435, 28, 285);
        ctx.fillRect(x + 344, 435, 28, 285);
        ctx.strokeStyle = '#2c537e';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(x + 198, 435, 160, Math.PI, 0);
        ctx.stroke();

        // Chasing marquee bulbs
        const chase = Math.floor(time * 8);
        for (let k = 0; k < 9; k++) {
          const a = Math.PI + (k + 0.5) * (Math.PI / 9);
          const lx = x + 198 + Math.cos(a) * 160;
          const ly = 435 + Math.sin(a) * 160;
          const lit = (k + chase) % 3 === 0;
          ctx.fillStyle = lit ? '#ffd166' : '#ff8a73';
          ctx.beginPath();
          ctx.arc(lx, ly, lit ? 5.5 : 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Holographic exhibition banners
        const holoA = 0.55 + 0.2 * Math.sin(time * 18 + x);
        ctx.fillStyle = `rgba(43, 224, 166, ${holoA * 0.45})`;
        ctx.fillRect(x + 56, 452, 34, 88);
        ctx.fillStyle = `rgba(255, 89, 100, ${holoA * 0.45})`;
        ctx.fillRect(x + 306, 452, 34, 88);
        ctx.fillStyle = `rgba(255, 255, 255, ${holoA * 0.65})`;
        ctx.fillRect(x + 62, 466, 22, 4);
        ctx.fillRect(x + 62, 480, 22, 4);
        ctx.fillRect(x + 312, 466, 22, 4);
        ctx.fillRect(x + 312, 480, 22, 4);
        // Festive hanging exhibition pennant cable spanning between archways
        ctx.strokeStyle = 'rgba(255, 235, 190, 0.45)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x + 372, 444);
        ctx.quadraticCurveTo(x + 416, 474, x + 464, 444);
        ctx.stroke();
        for (let b = 0; b < 5; b++) {
          const t = (b + 1) / 6;
          const bx = (1 - t) * (1 - t) * (x + 372) + 2 * (1 - t) * t * (x + 416) + t * t * (x + 464);
          const by = (1 - t) * (1 - t) * 444 + 2 * (1 - t) * t * 474 + t * t * 444;
          ctx.fillStyle = (b + Math.floor(time * 4)) % 2 === 0 ? '#ffd166' : '#58f5cb';
          ctx.beginPath();
          ctx.arc(bx, by, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // L4 (1.10x): Subtle foreground railing posts & street-lamp heads below y = 675
      const fgOff = -(camX * 1.10) % 280;
      ctx.fillStyle = '#0e1d30';
      ctx.fillRect(0, 696, GAME_W, 24);
      for (let x = fgOff - 280; x < GAME_W + 280; x += 280) {
        ctx.fillStyle = '#112238';
        ctx.fillRect(x + 40, 676, 8, 44);
        ctx.fillStyle = 'rgba(255, 214, 102, 0.72)';
        ctx.beginPath();
        ctx.arc(x + 44, 676, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (areaId === 2) {
      // AREA 2: Pyrotechnic Foundry (5-Layer Parallax)
      // L0: Industrial slate-blue to molten-copper gradient
      const grad = ctx.createLinearGradient(0, 0, 0, GAME_H);
      grad.addColorStop(0, '#121e2e');
      grad.addColorStop(0.52, '#25374d');
      grad.addColorStop(0.82, '#6e3b28');
      grad.addColorStop(1, '#c95b2b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, GAME_W, GAME_H);

      // L1 (0.18x): Rotating giant interlocking gears + reciprocating hydraulic pistons
      const gOff = -(camX * 0.18) % 520;
      for (let x = gOff - 520; x < GAME_W + 520; x += 520) {
        drawGear(ctx, x + 110, 290, 128, 14, time * 0.35, '#19293d');
        drawGear(ctx, x + 280, 395, 92, 10, -time * 0.49, '#1f334b');
        drawGear(ctx, x + 430, 270, 108, 12, time * 0.42, '#162436');

        // Reciprocating hydraulic piston
        const py = Math.sin(time * 2.4 + x * 0.01) * 34;
        ctx.fillStyle = '#22364d';
        ctx.fillRect(x + 350, 90, 44, 190);
        ctx.fillStyle = '#476482';
        ctx.fillRect(x + 362, 220 + py, 20, 140);
        ctx.fillStyle = '#e89340';
        ctx.fillRect(x + 344, 345 + py, 56, 20);
      }

      // L2 (0.32x): Glowing molten furnace vats + riveted steel I-beams + hazard catwalks
      const fOff = -(camX * 0.32) % 380;
      for (let x = fOff - 380; x < GAME_W + 380; x += 380) {
        ctx.fillStyle = '#1b2b40';
        ctx.fillRect(x, 0, 52, GAME_H);
        const pulse = 0.65 + 0.2 * Math.sin(time * 2.8 + x * 0.02);
        const vatGrad = ctx.createLinearGradient(0, 175, 0, 330);
        vatGrad.addColorStop(0, `rgba(255, 223, 107, ${pulse})`);
        vatGrad.addColorStop(1, `rgba(255, 109, 46, ${pulse * 0.8})`);
        ctx.fillStyle = vatGrad;
        ctx.fillRect(x + 92, 175, 92, 145);
        ctx.fillRect(x + 216, 175, 92, 145);
        ctx.strokeStyle = '#141f2d';
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 92, 175, 92, 145);
        ctx.strokeRect(x + 216, 175, 92, 145);
        // Hazard catwalk
        ctx.fillStyle = '#2d445d';
        ctx.fillRect(x + 64, 340, 280, 18);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(x + 64, 346, 280, 4);
      }

      // L3 (0.50x): Overhead gantry truss + moving crane trolley carrying firework crate
      const tOff = -(camX * 0.50) % 120;
      ctx.strokeStyle = '#18273a';
      ctx.lineWidth = 5;
      for (let x = tOff - 120; x < GAME_W + 120; x += 120) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 60, 72);
        ctx.lineTo(x + 120, 0);
        ctx.stroke();
      }
      ctx.fillStyle = '#142030';
      ctx.fillRect(0, 0, GAME_W, 20);
      const craneX = GAME_W * 0.5 + Math.sin(time * 0.45) * 380 - (camX * 0.50) % 160;
      ctx.fillStyle = '#334d68';
      ctx.fillRect(craneX - 42, 20, 84, 24);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(craneX - 18, 44);
      ctx.lineTo(craneX - 18, 108);
      ctx.moveTo(craneX + 18, 44);
      ctx.lineTo(craneX + 18, 108);
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(craneX - 28, 108, 56, 38);
      ctx.fillStyle = Math.sin(time * 8) > 0 ? '#ffd166' : '#ff6d2e';
      ctx.beginPath();
      ctx.arc(craneX, 28, 5, 0, Math.PI * 2);
      ctx.fill();

      // L4 (0.65x): 32+ rising embers & sparks
      for (let i = 0; i < 32; i++) {
        const ex = ((i * 97 + Math.sin(time * 1.4 + i) * 32 - camX * 0.65) % GAME_W + GAME_W) % GAME_W;
        const ey = GAME_H - ((time * (52 + (i % 5) * 14) + i * 79) % GAME_H);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 209, 102, 0.65)' : 'rgba(255, 112, 67, 0.55)';
        ctx.fillRect(ex, ey, i % 3 === 0 ? 4 : 3, i % 3 === 0 ? 4 : 3);
      }
    } else {
      // AREA 3: Starlight Arena
      // L0: Midnight-navy to teal sky + twinkling multi-size starfield
      const grad = ctx.createLinearGradient(0, 0, 0, GAME_H);
      grad.addColorStop(0, '#071222');
      grad.addColorStop(0.55, '#102b4a');
      grad.addColorStop(0.86, '#1d4d6b');
      grad.addColorStop(1, '#286478');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, GAME_W, GAME_H);

      for (let i = 0; i < 72; i++) {
        const sx = ((i * 173 - camX * 0.05) % GAME_W + GAME_W) % GAME_W;
        const sy = (i * 97) % 390;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.2 + i));
        ctx.fillStyle = `rgba(255, 250, 224, ${tw})`;
        const sz = i % 6 === 0 ? 3.5 : 2;
        ctx.fillRect(sx, sy, sz, sz);
      }

      // L1: Bursting multi-color celebratory fireworks
      if (bgFireworks) {
        for (const fw of bgFireworks) {
          const alpha = Math.max(0, 1 - fw.age / fw.life);
          const rad = fw.age * fw.speed;
          ctx.save();
          ctx.globalAlpha = alpha * 0.88;
          for (let k = 0; k < fw.rays; k++) {
            const a = (k / fw.rays) * Math.PI * 2 + fw.rot;
            const px = fw.x + Math.cos(a) * rad;
            const py = fw.y + Math.sin(a) * rad + fw.age * fw.age * 28;
            ctx.fillStyle = fw.color;
            ctx.beginPath();
            ctx.arc(px, py, 3.4 * alpha + 1, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = fw.color;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(fw.x + Math.cos(a) * rad * 0.68, fw.y + Math.sin(a) * rad * 0.68 + fw.age * fw.age * 20);
            ctx.lineTo(px, py);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // L2 (0.24x): Towering stadium truss light rigs (4x3 floodlights) + sweeping searchlight cones
      const off = -(camX * 0.24) % 520;
      for (let x = off - 520; x < GAME_W + 520; x += 520) {
        ctx.fillStyle = '#0f2740';
        ctx.fillRect(x + 60, 270, 44, 390);
        ctx.fillRect(x + 410, 270, 44, 390);
        // 4x3 floodlight head
        ctx.fillStyle = '#183a5e';
        ctx.fillRect(x + 48, 224, 68, 48);
        ctx.fillRect(x + 398, 224, 68, 48);
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 4; c++) {
            ctx.fillStyle = '#fff3b0';
            ctx.beginPath();
            ctx.arc(x + 58 + c * 15, 234 + r * 13, 4, 0, Math.PI * 2);
            ctx.arc(x + 408 + c * 15, 234 + r * 13, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Sweeping volumetric searchlights
        for (const tx of [x + 82, x + 432]) {
          const sweep = Math.sin(time * 0.75 + tx * 0.01) * 0.32;
          ctx.save();
          ctx.translate(tx, 250);
          ctx.rotate(-0.12 + sweep);
          const sg = ctx.createLinearGradient(0, 0, 0, -420);
          sg.addColorStop(0, 'rgba(130, 232, 210, 0.22)');
          sg.addColorStop(1, 'rgba(130, 232, 210, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(-12, 0);
          ctx.lineTo(-98, -420);
          ctx.lineTo(98, -420);
          ctx.lineTo(12, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // L3 (0.42x): Multi-tiered lit exhibition grandstand arches + cheering crowd light-sticks + neon ribbon
      const gsOff = -(camX * 0.42) % 480;
      const stickCols = ['#2be0a6', '#ffd166', '#ff5964', '#7cc7ff'];
      for (let x = gsOff - 480; x < GAME_W + 480; x += 480) {
        ctx.fillStyle = '#122c49';
        ctx.beginPath();
        ctx.arc(x + 240, 560, 210, Math.PI, 0);
        ctx.lineTo(x + 450, 680);
        ctx.lineTo(x + 30, 680);
        ctx.closePath();
        ctx.fill();
        // Neon ribbon board
        ctx.fillStyle = '#0b1d33';
        ctx.fillRect(x + 64, 520, 352, 20);
        ctx.fillStyle = Math.sin(time * 4 + x) > 0 ? '#2be0a6' : '#ffd166';
        ctx.fillRect(x + 70, 527, 340, 5);
        // Cheering crowd light-sticks
        for (let row = 0; row < 3; row++) {
          for (let s = 0; s < 18; s++) {
            const lx = x + 72 + s * 19;
            const ly = 456 + row * 20 + Math.sin(time * 9 + s + row) * 3;
            ctx.fillStyle = stickCols[(s + row) % 4];
            ctx.fillRect(lx, ly, 4, 7);
          }
        }
      }
    }
  }

  function drawPipeRun(ctx, x, y, len, vertical, color, hi, outline) {
    ctx.save();
    if (vertical) {
      const pg = ctx.createLinearGradient(x, 0, x + 9, 0);
      pg.addColorStop(0, outline);
      pg.addColorStop(0.28, hi);
      pg.addColorStop(0.68, color);
      pg.addColorStop(1, outline);
      ctx.fillStyle = pg;
      ctx.fillRect(x, y, 9, len);
      ctx.strokeStyle = 'rgba(20, 14, 10, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x, y, 9, len);
      // Flange collars
      for (let py = y + 14; py < y + len - 8; py += 30) {
        ctx.fillStyle = color;
        ctx.fillRect(x - 2, py, 13, 5);
        ctx.strokeRect(x - 2, py, 13, 5);
      }
    } else {
      const pg = ctx.createLinearGradient(0, y, 0, y + 9);
      pg.addColorStop(0, outline);
      pg.addColorStop(0.32, hi);
      pg.addColorStop(0.72, color);
      pg.addColorStop(1, outline);
      ctx.fillStyle = pg;
      ctx.fillRect(x, y, len, 9);
      ctx.strokeStyle = 'rgba(20, 14, 10, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x, y, len, 9);
      for (let px = x + 16; px < x + len - 8; px += 38) {
        ctx.fillStyle = color;
        ctx.fillRect(px, y - 2, 5, 13);
        ctx.strokeRect(px, y - 2, 5, 13);
      }
    }
    ctx.restore();
  }

  function drawMossCluster(ctx, x, y, width, seed, colDark, colMid, colHi) {
    const rnd = makeRng(seed);
    ctx.save();
    const count = Math.max(3, Math.floor(width / 8));
    for (let i = 0; i < count; i++) {
      const mx = x + (i / count) * width + (rnd() - 0.5) * 6;
      const my = y + rnd() * 5;
      const r = 3.2 + rnd() * 3.8;
      ctx.fillStyle = colDark;
      ctx.beginPath();
      ctx.arc(mx, my + 1.5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colMid;
      ctx.beginPath();
      ctx.arc(mx - 0.6, my, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      if (rnd() < 0.65) {
        ctx.fillStyle = colHi;
        ctx.beginPath();
        ctx.arc(mx - r * 0.25, my - r * 0.25, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      // Hanging tendril vine
      if (rnd() < 0.42) {
        const len = 8 + rnd() * 14;
        ctx.strokeStyle = colDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mx, my + r * 0.5);
        ctx.quadraticCurveTo(mx + (rnd() - 0.5) * 8, my + len * 0.5, mx + (rnd() - 0.5) * 6, my + len);
        ctx.stroke();
        ctx.strokeStyle = colMid;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawPlatform(ctx, p, time) {
    ensureTextures(ctx);

    if (p.style === 'lavaHazard') {
      ctx.save();
      // Deep molten furnace magma under dark basalt crust
      const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      g.addColorStop(0, '#c86d24');
      g.addColorStop(0.24, '#8f3314');
      g.addColorStop(0.68, '#4a170c');
      g.addColorStop(1, '#1e0b08');
      ctx.fillStyle = g;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Slow pulsing ember glow fissures & floating cooled slag plates
      for (let x = p.x + 6; x < p.x + p.w - 10; x += 38) {
        const drift = Math.sin(time * 2.2 + x * 0.04) * 3;
        const glow = 0.52 + 0.28 * Math.sin(time * 4.1 + x * 0.05);
        ctx.fillStyle = `rgba(242, 160, 62, ${glow})`;
        ctx.beginPath();
        ctx.roundRect(x, p.y + 2 + drift * 0.5, 22, 4, 2);
        ctx.fill();
        // Dark volcanic crust islands
        ctx.fillStyle = '#291c18';
        ctx.beginPath();
        ctx.roundRect(x + 12, p.y + 5 + drift * 0.35, 20, 7, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(235, 130, 48, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Iron furnace trough retaining walls
      ctx.fillStyle = texPatterns.iron || '#2d2623';
      ctx.fillRect(p.x, p.y - 6, 16, p.h + 6);
      ctx.fillRect(p.x + p.w - 16, p.y - 6, 16, p.h + 6);
      ctx.strokeStyle = '#140e0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y - 6, 16, p.h + 6);
      ctx.strokeRect(p.x + p.w - 16, p.y - 6, 16, p.h + 6);

      // Soft heat shimmer lip glow
      const heatG = ctx.createLinearGradient(0, p.y - 18, 0, p.y + 6);
      heatG.addColorStop(0, 'rgba(220, 108, 36, 0)');
      heatG.addColorStop(1, 'rgba(224, 118, 42, 0.34)');
      ctx.fillStyle = heatG;
      ctx.fillRect(p.x + 16, p.y - 18, Math.max(0, p.w - 32), 24);
      ctx.restore();
      return;
    }

    if (p.style === 'expo' || p.style === 'arena1') {
      // AREA 1: Dusty Sunlit Sandstone Aqueduct Ruins (matches image_7dc110f9.png)
      const isBoss = p.style === 'arena1';
      ctx.save();
      ctx.fillStyle = texPatterns.sandstone || '#7e6648';
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Atmospheric depth darkening toward bottom + subtle cool dusk shadow bounce
      const depthG = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      depthG.addColorStop(0, 'rgba(218, 182, 124, 0.14)');
      depthG.addColorStop(0.45, 'rgba(66, 52, 38, 0.18)');
      depthG.addColorStop(1, 'rgba(28, 22, 18, 0.62)');
      ctx.fillStyle = depthG;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Textured flagstone top deck cap with warm sunset rim light
      ctx.fillStyle = texPatterns.sandstoneCap || '#b09164';
      ctx.fillRect(p.x, p.y, p.w, 19);
      const topRim = ctx.createLinearGradient(0, p.y, 0, p.y + 19);
      topRim.addColorStop(0, 'rgba(236, 208, 156, 0.42)');
      topRim.addColorStop(0.28, 'rgba(182, 146, 94, 0.08)');
      topRim.addColorStop(1, 'rgba(42, 30, 18, 0.42)');
      ctx.fillStyle = topRim;
      ctx.fillRect(p.x, p.y, p.w, 19);

      // Deep ambient occlusion shadow tucked beneath overhanging ledge
      const ao = ctx.createLinearGradient(0, p.y + 19, 0, p.y + 38);
      ao.addColorStop(0, 'rgba(22, 15, 10, 0.62)');
      ao.addColorStop(1, 'rgba(22, 15, 10, 0)');
      ctx.fillStyle = ao;
      ctx.fillRect(p.x, p.y + 19, p.w, 19);

      // Tarnished bronze frieze band
      ctx.fillStyle = texPatterns.bronze || '#685038';
      ctx.fillRect(p.x, p.y + 19, p.w, 8);
      ctx.fillStyle = isBoss ? 'rgba(196, 138, 78, 0.55)' : 'rgba(176, 140, 88, 0.40)';
      ctx.fillRect(p.x, p.y + 19, p.w, 2);
      ctx.strokeStyle = 'rgba(28, 20, 13, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 27);
      ctx.lineTo(p.x + p.w, p.y + 27);
      ctx.stroke();

      // Recessed vaulted arches, worn bronze pipes, muted gears & subdued turquoise slits
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.x, p.y + 27, p.w, p.h - 27);
      ctx.clip();
      for (let x = p.x + 58; x < p.x + p.w - 30; x += 156) {
        // Dark vaulted arch cavity with carved voussoir rim
        ctx.fillStyle = '#2e241b';
        ctx.beginPath();
        ctx.arc(x, p.y + 84, 35, Math.PI, 0);
        ctx.lineTo(x + 35, p.y + p.h);
        ctx.lineTo(x - 35, p.y + p.h);
        ctx.closePath();
        ctx.fill();
        // Stone arch molding bevel
        ctx.strokeStyle = '#92744e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x, p.y + 84, 36.5, Math.PI, 0);
        ctx.stroke();
        ctx.strokeStyle = '#241911';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Recessed aged bronze gear
        drawGear(ctx, x, p.y + 94, 24, 9, time * 0.24 + x * 0.01, '#6a4f34', 'rgba(182, 146, 94, 0.25)');

        // Oxidized bronze conduit pipe beside arch
        drawPipeRun(ctx, x + 44, p.y + 28, Math.min(82, p.h - 32), true, '#6d5239', '#a6835c', '#2b1e14');

        // Subdued, painterly turquoise energy slit (matches image_7dc110f9.png aqueduct glow)
        const glow = 0.62 + 0.24 * Math.sin(time * 2.6 + x * 0.03);
        ctx.fillStyle = '#2a221a';
        ctx.beginPath();
        ctx.roundRect(x + 62, p.y + 40, 12, 40, 3);
        ctx.fill();
        ctx.strokeStyle = '#19130e';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        const sg = ctx.createRadialGradient(x + 68, p.y + 60, 2, x + 68, p.y + 60, 24);
        sg.addColorStop(0, `rgba(116, 212, 200, ${0.42 * glow})`);
        sg.addColorStop(1, 'rgba(64, 148, 142, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(x + 68, p.y + 60, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(104, 198, 188, ${glow})`;
        ctx.beginPath();
        ctx.roundRect(x + 65, p.y + 44, 6, 32, 3);
        ctx.fill();
        ctx.fillStyle = `rgba(218, 248, 244, ${glow * 0.72})`;
        ctx.fillRect(x + 67, p.y + 46, 2, 28);
      }

      // Creeping olive-sage moss tufts along weathered seams
      for (let x = p.x + 16; x < p.x + p.w - 28; x += 118) {
        drawMossCluster(ctx, x, p.y + 20, 26, Math.floor(x) + 17, '#353b27', '#535e3a', '#788454');
      }
      ctx.restore();

      // Hand-inked dark sepia perimeter outline
      ctx.strokeStyle = '#241a12';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.restore();
    } else if (p.style === 'conveyor') {
      // AREA 2: Weathered Forged-Iron & Aged Brass-Tread Conveyor Deck
      ctx.save();
      ctx.fillStyle = texPatterns.iron || '#342f2c';
      ctx.fillRect(p.x, p.y, p.w, p.h);

      const bg = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      bg.addColorStop(0, 'rgba(66, 48, 34, 0.25)');
      bg.addColorStop(1, 'rgba(14, 10, 8, 0.68)');
      ctx.fillStyle = bg;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Dark iron belt trough
      ctx.fillStyle = '#1f1b18';
      ctx.fillRect(p.x, p.y, p.w, 24);
      const dir = Math.sign(p.push || -1);
      const scroll = ((time * 95 * dir) % 44 + 44) % 44;
      for (let x = p.x - 44 + scroll; x < p.x + p.w + 44; x += 44) {
        if (x < p.x - 16 || x > p.x + p.w + 16) continue;
        // Scuffed bronze tread slat
        ctx.fillStyle = '#5a4532';
        ctx.fillRect(x - 10, p.y + 3, 20, 18);
        ctx.strokeStyle = '#241911';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x - 10, p.y + 3, 20, 18);
        // Muted warm amber direction chevron
        ctx.strokeStyle = '#d99a42';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(x + (dir < 0 ? 5 : -5), p.y + 7);
        ctx.lineTo(x + (dir < 0 ? -3 : 3), p.y + 12);
        ctx.lineTo(x + (dir < 0 ? 5 : -5), p.y + 17);
        ctx.stroke();
      }
      // Tarnished copper housing flange + rivets
      ctx.fillStyle = texPatterns.bronze || '#685038';
      ctx.fillRect(p.x, p.y + 24, p.w, 9);
      ctx.fillStyle = '#b97a42';
      ctx.fillRect(p.x, p.y + 24, p.w, 2);
      ctx.fillStyle = '#291e16';
      for (let x = p.x + 12; x < p.x + p.w - 8; x += 28) {
        ctx.beginPath();
        ctx.arc(x, p.y + 28.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Recessed rotating tarnished brass drive gears
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.x, p.y + 33, p.w, p.h - 33);
      ctx.clip();
      for (let x = p.x + 42; x < p.x + p.w; x += 86) {
        drawGear(ctx, x, p.y + 62, 25, 9, time * 1.9 * dir, '#6f4e2f', 'rgba(196, 148, 86, 0.3)');
        ctx.fillStyle = '#c47b34';
        ctx.beginPath();
        ctx.arc(x, p.y + 62, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = '#17120e';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.restore();
    } else if (p.style === 'foundry' || p.style === 'foundryBlock') {
      // AREA 2: Warm Fire-Lit Soot-Streaked Clockwork Masonry (matches image_e5673491.png)
      ctx.save();
      ctx.fillStyle = texPatterns.foundry || '#614a34';
      ctx.fillRect(p.x, p.y, p.w, p.h);

      const depthG = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      depthG.addColorStop(0, 'rgba(198, 160, 108, 0.14)');
      depthG.addColorStop(0.5, 'rgba(42, 29, 20, 0.22)');
      depthG.addColorStop(1, 'rgba(18, 12, 9, 0.66)');
      ctx.fillStyle = depthG;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Warm overhead spotlight-lit carved cap stones
      ctx.fillStyle = texPatterns.foundryCap || '#9b7b51';
      ctx.fillRect(p.x, p.y, p.w, 18);
      const topRim = ctx.createLinearGradient(0, p.y, 0, p.y + 18);
      topRim.addColorStop(0, 'rgba(222, 188, 128, 0.42)');
      topRim.addColorStop(0.32, 'rgba(162, 124, 78, 0.08)');
      topRim.addColorStop(1, 'rgba(32, 22, 14, 0.48)');
      ctx.fillStyle = topRim;
      ctx.fillRect(p.x, p.y, p.w, 18);

      // Ambient occlusion under ledge
      const ao = ctx.createLinearGradient(0, p.y + 18, 0, p.y + 38);
      ao.addColorStop(0, 'rgba(18, 12, 8, 0.70)');
      ao.addColorStop(1, 'rgba(18, 12, 8, 0)');
      ctx.fillStyle = ao;
      ctx.fillRect(p.x, p.y + 18, p.w, 20);

      // Riveted dark forged-iron flange beam trim
      ctx.fillStyle = texPatterns.iron || '#342f2c';
      ctx.fillRect(p.x, p.y + 18, p.w, 9);
      ctx.fillStyle = '#9b6e42';
      for (let x = p.x + 12; x < p.x + p.w - 6; x += 26) {
        ctx.beginPath();
        ctx.arc(x, p.y + 22.5, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#18120e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 27);
      ctx.lineTo(p.x + p.w, p.y + 27);
      ctx.stroke();

      // Recessed molten forge arches with iron grate bars & ember seams
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.x, p.y + 27, p.w, p.h - 27);
      ctx.clip();
      if (p.h >= 78) {
        for (let x = p.x + 62; x < p.x + p.w - 36; x += 148) {
          // Recessed dark archway
          ctx.fillStyle = '#1e1612';
          ctx.beginPath();
          ctx.arc(x, p.y + 92, 32, Math.PI, 0);
          ctx.lineTo(x + 32, p.y + p.h);
          ctx.lineTo(x - 32, p.y + p.h);
          ctx.closePath();
          ctx.fill();

          // Warm recessed furnace glow (matches bottom arches of image_e5673491.png)
          const emberPulse = 0.62 + 0.24 * Math.sin(time * 3.8 + x * 0.02);
          const fg = ctx.createRadialGradient(x, p.y + 112, 4, x, p.y + 104, 34);
          fg.addColorStop(0, `rgba(232, 134, 48, ${0.78 * emberPulse})`);
          fg.addColorStop(0.55, `rgba(168, 62, 22, ${0.46 * emberPulse})`);
          fg.addColorStop(1, 'rgba(30, 14, 10, 0)');
          ctx.fillStyle = fg;
          ctx.fillRect(x - 34, p.y + 62, 68, p.h - 62);

          // Iron furnace grate bars inside arch
          ctx.fillStyle = '#251e1a';
          for (let bx = x - 20; bx <= x + 20; bx += 10) {
            ctx.fillRect(bx, p.y + 64, 3.5, p.h - 64);
          }

          // Carved stone voussoir arch border
          ctx.strokeStyle = '#7e603d';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(x, p.y + 92, 34, Math.PI, 0);
          ctx.stroke();
          ctx.strokeStyle = '#1c140e';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Thin copper pipe running vertically along pilaster
          drawPipeRun(ctx, x + 44, p.y + 28, Math.min(88, p.h - 30), true, '#704b2c', '#aa7448', '#261810');

          // Hairline glowing magma seam crack (restrained, warm orange)
          ctx.strokeStyle = `rgba(224, 132, 48, ${0.65 * emberPulse})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(x + 62, p.y + 30);
          ctx.lineTo(x + 56, p.y + 46);
          ctx.lineTo(x + 64, p.y + 64);
          ctx.stroke();
        }
      } else {
        drawGear(ctx, p.x + p.w * 0.5, p.y + p.h * 0.65, 18, 8, time * 0.42, '#6e4e31', 'rgba(196, 152, 92, 0.25)');
      }
      ctx.restore();

      ctx.strokeStyle = '#1c140e';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.restore();
    } else if (p.style === 'star' || p.style === 'arena3') {
      // AREA 3: Moonlit Weathered Limestone Gothic Bridge & Tarnished Brass Gears (matches image_5de8badf.png)
      const isBoss = p.style === 'arena3';
      ctx.save();
      ctx.fillStyle = texPatterns.gothic || '#4e545d';
      ctx.fillRect(p.x, p.y, p.w, p.h);

      const depthG = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      depthG.addColorStop(0, 'rgba(176, 186, 198, 0.14)');
      depthG.addColorStop(0.5, 'rgba(34, 40, 50, 0.26)');
      depthG.addColorStop(1, 'rgba(14, 18, 26, 0.72)');
      ctx.fillStyle = depthG;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Moonlit weathered limestone flagstones with subtle warm torch bounce
      ctx.fillStyle = texPatterns.gothicCap || '#878b90';
      ctx.fillRect(p.x, p.y, p.w, 19);
      const topRim = ctx.createLinearGradient(0, p.y, 0, p.y + 19);
      topRim.addColorStop(0, 'rgba(208, 214, 222, 0.45)');
      topRim.addColorStop(0.32, 'rgba(148, 146, 138, 0.12)');
      topRim.addColorStop(1, 'rgba(28, 32, 42, 0.48)');
      ctx.fillStyle = topRim;
      ctx.fillRect(p.x, p.y, p.w, 19);

      // Deep shadow under projecting stone cornice
      const ao = ctx.createLinearGradient(0, p.y + 19, 0, p.y + 38);
      ao.addColorStop(0, 'rgba(14, 18, 26, 0.68)');
      ao.addColorStop(1, 'rgba(14, 18, 26, 0)');
      ctx.fillStyle = ao;
      ctx.fillRect(p.x, p.y + 19, p.w, 19);

      // Tarnished antique brass gothic frieze trim
      ctx.fillStyle = texPatterns.brass || '#7c6238';
      ctx.fillRect(p.x, p.y + 19, p.w, 8);
      ctx.fillStyle = isBoss ? 'rgba(210, 178, 108, 0.52)' : 'rgba(190, 162, 102, 0.42)';
      ctx.fillRect(p.x, p.y + 19, p.w, 1.8);
      ctx.strokeStyle = '#181c24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 27);
      ctx.lineTo(p.x + p.w, p.y + 27);
      ctx.stroke();

      // Pointed gothic arches with ornate layered tarnished brass clockwork gears & ivy
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.x, p.y + 27, p.w, p.h - 27);
      ctx.clip();
      for (let x = p.x + 68; x < p.x + p.w - 36; x += 144) {
        ctx.fillStyle = '#181c24';
        ctx.beginPath();
        ctx.moveTo(x - 45, p.y + p.h);
        ctx.lineTo(x - 45, p.y + 82);
        ctx.quadraticCurveTo(x - 42, p.y + 42, x, p.y + 34);
        ctx.quadraticCurveTo(x + 42, p.y + 42, x + 45, p.y + 82);
        ctx.lineTo(x + 45, p.y + p.h);
        ctx.closePath();
        ctx.fill();

        // Pointed stone + tarnished brass arch rib molding (stroked before gears replace path)
        ctx.strokeStyle = '#737880';
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.strokeStyle = '#9a7e4a';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Clip recessed gears strictly inside pointed gothic arch cavity
        ctx.save();
        ctx.clip();
        drawGear(ctx, x - 14, p.y + 92, 24, 9, time * 0.20 + x * 0.01, '#6c5631', 'rgba(198, 168, 104, 0.26)');
        drawGear(ctx, x + 20, p.y + 72, 16, 7, -time * 0.29, '#886d3e', 'rgba(218, 188, 122, 0.28)');
        ctx.restore();

        // Subtle brass medallion diamond between arches
        ctx.fillStyle = '#8b7140';
        ctx.beginPath();
        ctx.moveTo(x + 72, p.y + 36);
        ctx.lineTo(x + 78, p.y + 44);
        ctx.lineTo(x + 72, p.y + 52);
        ctx.lineTo(x + 66, p.y + 44);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1b2029';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      // Subtle dark olive cathedral ivy clusters
      for (let x = p.x + 26; x < p.x + p.w - 30; x += 144) {
        drawMossCluster(ctx, x, p.y + 21, 22, Math.floor(x) + 33, '#283024', '#3f4c36', '#5c6b4d');
      }
      ctx.restore();

      ctx.strokeStyle = '#141821';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.restore();
    } else {
      // Floating carved aqueduct / foundry girder / gothic corbel decks (textured!)
      ctx.save();
      if (p.style === 'girder') {
        ctx.fillStyle = texPatterns.iron || '#342f2c';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 3);
        ctx.fill();
        ctx.fillStyle = texPatterns.bronze || '#685038';
        ctx.fillRect(p.x + 2, p.y, p.w - 4, Math.min(7, p.h * 0.36));
        ctx.fillStyle = 'rgba(208, 162, 102, 0.35)';
        ctx.fillRect(p.x + 2, p.y, p.w - 4, 2);
        ctx.fillStyle = '#a67642';
        for (let x = p.x + 12; x < p.x + p.w - 8; x += 26) {
          ctx.beginPath();
          ctx.arc(x, p.y + p.h * 0.65, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle under-shadow
        ctx.fillStyle = 'rgba(14, 10, 8, 0.45)';
        ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
        ctx.strokeStyle = '#19120d';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      } else if (p.style === 'starDeck') {
        ctx.fillStyle = texPatterns.gothic || '#4e545d';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 3);
        ctx.fill();
        ctx.fillStyle = texPatterns.gothicCap || '#878b90';
        ctx.fillRect(p.x + 2, p.y, p.w - 4, Math.min(7, p.h * 0.36));
        ctx.fillStyle = 'rgba(212, 218, 226, 0.42)';
        ctx.fillRect(p.x + 2, p.y, p.w - 4, 2);
        ctx.fillStyle = texPatterns.brass || '#7c6238';
        ctx.fillRect(p.x, p.y + p.h - 5, p.w, 5);
        ctx.strokeStyle = '#151922';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        // Subtle tarnished brass end corbels
        ctx.fillStyle = '#9e824c';
        ctx.beginPath();
        ctx.arc(p.x + 20, p.y + p.h + 1, 3.5, 0, Math.PI);
        ctx.arc(p.x + p.w - 20, p.y + p.h + 1, 3.5, 0, Math.PI);
        ctx.fill();
      } else {
        // Area 1 floating sandstone aqueduct deck
        ctx.fillStyle = texPatterns.sandstone || '#7e6648';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 3);
        ctx.fill();
        ctx.fillStyle = texPatterns.sandstoneCap || '#b09164';
        ctx.fillRect(p.x + 2, p.y, p.w - 4, Math.min(8, p.h * 0.38));
        ctx.fillStyle = 'rgba(232, 206, 156, 0.38)';
        ctx.fillRect(p.x + 2, p.y, p.w - 4, 2);
        ctx.fillStyle = texPatterns.bronze || '#685038';
        ctx.fillRect(p.x, p.y + p.h - 5, p.w, 5);
        ctx.strokeStyle = '#241a12';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        // Subdued inset turquoise vents
        ctx.fillStyle = 'rgba(104, 196, 186, 0.78)';
        ctx.fillRect(p.x + 18, p.y + 9, 13, 4);
        ctx.fillRect(p.x + p.w - 31, p.y + 9, 13, 4);
        drawMossCluster(ctx, p.x + p.w * 0.5 - 10, p.y + p.h - 2, 20, Math.floor(p.x) + 5, '#353b27', '#535e3a', '#788454');
      }
      ctx.restore();
    }
  }

  function drawTimedOrb(ctx, orb, time) {
    ensureTextures(ctx);
    if (orb.state === 'gone') {
      const frac = 1 - orb.timer / orb.respawn;
      ctx.save();
      ctx.strokeStyle = `rgba(186, 154, 96, ${0.28 + frac * 0.42})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r * (0.65 + frac * 0.35), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }
    const armed = orb.state === 'armed';
    const urgency = armed ? 1 - orb.timer / 1.15 : 0;
    const pulse = armed ? Math.sin(time * (18 + urgency * 32)) > 0 : false;
    const shakeX = armed ? (Math.random() - 0.5) * urgency * 7 : 0;

    ctx.save();
    ctx.translate(orb.x + shakeX, orb.y);
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, orb.r + 18);
    glow.addColorStop(0, armed ? 'rgba(232, 102, 46, 0.72)' : 'rgba(196, 152, 82, 0.28)');
    glow.addColorStop(1, 'rgba(196, 92, 42, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, orb.r + 18, 0, Math.PI * 2);
    ctx.fill();

    // Tarnished riveted clockwork bronze sphere
    const sg = ctx.createRadialGradient(-orb.r * 0.28, -orb.r * 0.28, 4, 0, 0, orb.r);
    sg.addColorStop(0, pulse ? '#fae3ad' : (armed ? '#c95c2f' : '#96764c'));
    sg.addColorStop(0.65, armed ? '#7b2a19' : '#57422a');
    sg.addColorStop(1, '#261a12');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, orb.r, 0, Math.PI * 2);
    ctx.fill();

    // Iron-and-brass cage ring
    ctx.strokeStyle = armed ? '#e8b658' : '#8f7244';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = '#19120c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, orb.r + 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // Textured carved stone landing cap plate
    ctx.fillStyle = texPatterns.sandstoneCap || '#b09164';
    ctx.beginPath();
    ctx.roundRect(-orb.r * 0.82, -orb.r - 3, orb.r * 1.64, 11, 3);
    ctx.fill();
    ctx.strokeStyle = '#221810';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Recessed clockwork gear core
    drawGear(ctx, 0, 3, 12, 6, time * (armed ? 4.2 : 0.7), armed ? '#d98f46' : '#7b623b', 'rgba(222, 188, 126, 0.35)');

    if (armed) {
      ctx.strokeStyle = '#f0c66c';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, orb.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (orb.timer / 1.15));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSheetFrame(ctx, sheetKey, frameIdx, frameCount, drawH, dir, flash, opts = {}) {
    const sheet = imgs[sheetKey];
    if (!sheet || !sheet.complete) return;
    const fw = sheet.width / frameCount;
    const fh = sheet.height;
    const dw = drawH * (fw / fh);
    const sx = opts.sx ?? 1;
    const sy = opts.sy ?? 1;
    const tilt = opts.tilt ?? 0;
    const yOffset = opts.yOffset ?? 0;
    const clampedIdx = Math.max(0, Math.min(frameCount - 1, frameIdx | 0));

    ctx.save();
    ctx.translate(0, yOffset);
    ctx.scale((dir > 0 ? -1 : 1) * sx, sy);
    if (tilt) ctx.rotate(-tilt);
    const hasDamage = !opts.skipDecals && opts.hpFrac !== undefined && opts.hpFrac < 0.62;
    if (hasDamage) {
      const cw = Math.max(4, Math.ceil(dw));
      const ch = Math.max(4, Math.ceil(drawH));
      if (!dmgCanvas) {
        dmgCanvas = document.createElement('canvas');
        dmgCtx = dmgCanvas.getContext('2d');
      }
      if (dmgCanvas.width !== cw || dmgCanvas.height !== ch) {
        dmgCanvas.width = cw;
        dmgCanvas.height = ch;
      } else {
        dmgCtx.clearRect(0, 0, cw, ch);
      }
      dmgCtx.globalCompositeOperation = 'source-over';
      dmgCtx.drawImage(sheet, clampedIdx * fw, 0, fw, fh, 0, 0, cw, ch);
      drawDamageDecals(dmgCtx, cw, ch, opts.hpFrac, opts.time ?? 0, opts.seed ?? 0);
      ctx.drawImage(dmgCanvas, -dw * 0.5, -drawH, dw, drawH);
    } else {
      ctx.drawImage(sheet, clampedIdx * fw, 0, fw, fh, -dw * 0.5, -drawH, dw, drawH);
    }
    if (flash && whiteTint[sheetKey]) {
      ctx.globalAlpha = 0.85;
      ctx.drawImage(whiteTint[sheetKey], clampedIdx * fw, 0, fw, fh, -dw * 0.5, -drawH, dw, drawH);
    } else if (opts.tint && (opts.tint === 'gold' ? goldTint[sheetKey] : cyanTint[sheetKey])) {
      const tintImg = opts.tint === 'gold' ? goldTint[sheetKey] : cyanTint[sheetKey];
      ctx.globalAlpha = opts.tintAlpha ?? 0.35;
      ctx.drawImage(tintImg, clampedIdx * fw, 0, fw, fh, -dw * 0.5, -drawH, dw, drawH);
    }
    ctx.restore();
  }

  function getPlayerFrame(p, time) {
    const useAwSheet = !!p.awakened && imgs.heroAwakenedSheet && imgs.heroAwakenedSheet.complete;
    if (useAwSheet) {
      // 23-frame articulated Awakened sheet (Astray Red Frame Custom, rigid backpack)
      if (p.slashTimer > 0) {
        const dur = p.slashMax || 0.24;
        const prog = Math.max(0, Math.min(0.999, (dur - p.slashTimer) / dur));
        return 19 + Math.floor(prog * 4);
      }
      if (p.sliding) {
        return 15 + (Math.floor(time * 16) % 2);
      }
      if (p.shootPoseTimer > 0) {
        return p.shootPoseTimer > 0.06 ? 17 : 18;
      }
      if (!p.grounded) {
        if (p.vy < -180) return 12;
        if (p.vy <= 180) return 13;
        return 14;
      }
      if (Math.abs(p.vx) > 25) {
        return 4 + (Math.floor(p.animTime * 16) % 8);
      }
      return Math.floor(time * 6) % 4;
    }

    if (p.slashTimer > 0) {
      const dur = p.slashMax || 0.24;
      const prog = Math.max(0, Math.min(0.999, (dur - p.slashTimer) / dur));
      return 17 + Math.floor(prog * 4);
    }
    if (p.sliding) {
      return 13 + (Math.floor(time * 16) % 2);
    }
    if (p.shootPoseTimer > 0) {
      return p.shootPoseTimer > 0.06 ? 15 : 16;
    }
    if (!p.grounded) {
      if (p.vy < -180) return 10;
      if (p.vy <= 180) return 11;
      return 12;
    }
    if (Math.abs(p.vx) > 25) {
      return 4 + (Math.floor(p.animTime * 14) % 6);
    }
    return Math.floor(time * 6) % 4;
  }

  function buildCrescentPath(ctx, aStart, aEnd, outerR, maxThick, innerBias, rTaperStart, rTaperEnd, segs) {
    // Variable-thickness sickle crescent: razor-thin trailing tip -> huge fat belly -> clean hilt tip
    const n = segs || 24;
    const outerPts = [];
    const innerPts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const a = aStart + (aEnd - aStart) * u;
      // Outer edge curves smoothly from slightly tucked back-tip out to bold belly then hugs down near hilt
      const rShape = rTaperStart * Math.pow(1 - u, 1.8) + rTaperEnd * Math.pow(u, 2.2);
      const rOut = outerR * (1 - rShape);
      // Forward-shifted sine belly so max width sits on the leading slash face (~u=0.62)
      const thickShape = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 1.28))), 0.72);
      const thick = maxThick * thickShape;
      const rIn = Math.max(0, rOut - thick);
      const ox = Math.cos(a) * (rOut + innerBias * thick);
      const oy = Math.sin(a) * (rOut + innerBias * thick);
      const ix = Math.cos(a) * (rIn + innerBias * thick);
      const iy = Math.sin(a) * (rIn + innerBias * thick);
      outerPts.push([ox, oy]);
      innerPts.push([ix, iy]);
    }
    ctx.beginPath();
    ctx.moveTo(outerPts[0][0], outerPts[0][1]);
    for (let i = 1; i <= n; i++) ctx.lineTo(outerPts[i][0], outerPts[i][1]);
    for (let i = n; i >= 0; i--) ctx.lineTo(innerPts[i][0], innerPts[i][1]);
    ctx.closePath();
  }

  function drawSaberCrescentArc(ctx, opts) {
    const {
      prog,
      outerR = 96,
      maxThick = 56,
      edgeColor = '#00e676',
      midColor = '#28ff99',
      coreColor = '#ffffff',
      echoColor = 'rgba(84, 58, 255, 0.58)',
      flipY = 1,
      time = 0
    } = opts;

    const p = Math.max(0, Math.min(1, prog));
    // 3-phase animation: fast whip-in -> full billowing hold -> trailing tip peels forward & dissolves
    let aStart = -2.18;
    let aEnd = 1.92;
    let thickScale = 1;
    let alpha = 1;
    let rotShift = 0;

    if (p < 0.24) {
      const e = 1 - Math.pow(1 - p / 0.24, 3);
      aStart = -2.28;
      aEnd = -1.2 + e * 3.12;
      thickScale = 0.68 + 0.38 * e;
      rotShift = -0.18 * (1 - e);
      alpha = 0.72 + 0.28 * e;
    } else if (p < 0.56) {
      const m = (p - 0.24) / 0.32;
      aStart = -2.22 + m * 0.28;
      aEnd = 1.92 + m * 0.14;
      thickScale = 1.06 + Math.sin(m * Math.PI) * 0.08 + Math.sin(time * 80) * 0.03;
      rotShift = m * 0.12;
      alpha = 1;
    } else {
      const d = (p - 0.56) / 0.44;
      const de = Math.pow(d, 1.35);
      aStart = -1.94 + de * 3.45;
      aEnd = 2.06 + d * 0.16;
      thickScale = Math.max(0.18, 1.04 * (1 - de * 0.76));
      rotShift = 0.12 + d * 0.18;
      alpha = Math.max(0, 1 - Math.pow(d, 1.65));
    }

    if (aEnd - aStart < 0.12 || alpha <= 0.02) return;

    ctx.save();
    ctx.scale(1, flipY);
    ctx.rotate(rotShift);

    const curThick = maxThick * thickScale;

    // 1. Secondary deep echo afterimage arc (like the cool purple curve behind Zero's slash!)
    if (p > 0.08 && p < 0.85) {
      ctx.save();
      ctx.globalAlpha = alpha * 0.62 * (1 - p * 0.5);
      ctx.rotate(-0.18 - p * 0.14);
      ctx.fillStyle = echoColor;
      buildCrescentPath(ctx, Math.max(-2.4, aStart - 0.24), aEnd - 0.12, outerR * 0.96, curThick * 0.34, 0, 0.12, 0.22, 20);
      ctx.fill();
      ctx.restore();
    }

    // 2. Soft luminous outer energy bloom
    ctx.save();
    ctx.globalAlpha = alpha * 0.28;
    ctx.fillStyle = edgeColor;
    buildCrescentPath(ctx, aStart - 0.04, aEnd + 0.04, outerR * 1.07, curThick * 1.22, 0.02, 0.12, 0.22, 24);
    ctx.fill();
    ctx.restore();

    // 3. Bold saturated emerald/crimson outer crescent frame (creates wide colored concave band)
    ctx.save();
    ctx.globalAlpha = alpha * 0.96;
    ctx.fillStyle = edgeColor;
    buildCrescentPath(ctx, aStart, aEnd, outerR * 1.02, curThick * 1.06, 0, 0.13, 0.22, 24);
    ctx.fill();
    ctx.restore();

    // 4. Vibrant mid-halo band slightly inset from the concave inner edge
    ctx.save();
    ctx.globalAlpha = alpha * 0.94;
    ctx.fillStyle = midColor;
    buildCrescentPath(ctx, aStart + 0.05, aEnd - 0.01, outerR * 0.995, curThick * 0.88, 0.04, 0.13, 0.22, 24);
    ctx.fill();
    ctx.restore();

    // 5. Blazing pure-white core fill pushed toward the leading convex edge (matches Zero reference!)
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha * 1.08);
    ctx.fillStyle = coreColor;
    buildCrescentPath(ctx, aStart + 0.16, aEnd - 0.03, outerR * 0.975, curThick * 0.66, 0.075, 0.12, 0.22, 24);
    ctx.fill();
    ctx.restore();

    // 6. Crisp leading highlight rim along convex edge
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = Math.max(2, curThick * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const leadStart = Math.max(aStart + 0.22, aEnd - 1.55);
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const a = leadStart + (aEnd - leadStart) * t;
      const u = (a - aStart) / Math.max(0.01, aEnd - aStart);
      const rShape = 0.13 * Math.pow(1 - u, 1.8) + 0.22 * Math.pow(u, 2.2);
      const r = outerR * (1 - rShape);
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.restore();

    // 7. Energy flash star at the hilt/leading blade tip during peak swing
    if (p < 0.65) {
      const flashA = Math.sin((p / 0.65) * Math.PI);
      const hx = Math.cos(aEnd) * (outerR * 0.78);
      const hy = Math.sin(aEnd) * (outerR * 0.78);
      ctx.save();
      ctx.translate(hx, hy);
      ctx.globalAlpha = flashA * 0.9;
      ctx.fillStyle = midColor;
      drawStar(ctx, 0, 0, 4, outerR * 0.22 * flashA + 6, outerR * 0.06 * flashA + 2);
      ctx.fillStyle = '#ffffff';
      drawStar(ctx, 0, 0, 4, outerR * 0.13 * flashA + 3, outerR * 0.035 * flashA + 1.2);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawCrescentWavePath(ctx, tipX, halfH, leadX, backX) {
    const frontCpX = 2 * leadX - tipX;
    const backCpX = 2 * backX - tipX;
    ctx.beginPath();
    ctx.moveTo(tipX, -halfH);
    ctx.quadraticCurveTo(frontCpX, 0, tipX, halfH);
    ctx.quadraticCurveTo(backCpX, 0, tipX, -halfH);
    ctx.closePath();
  }

  function drawCrescentWaveProjectile(ctx, pr, time) {
    const pow = !!pr.powered;
    const shimmer = 1 + Math.sin(time * 52 + (pr.seed || 0)) * 0.035;
    const halfH = (pow ? 76 : 54) * shimmer;
    const tipX = pow ? -26 : -19;
    const leadX = pow ? 28 : 20;
    const backX = pow ? 2 : 1;

    const rimCol = pow ? '#ff3b68' : '#26f7a8';
    const auraCol = pow ? '#ff6b8b' : '#7df9e5';
    const mistRgb = pow ? '255, 190, 200' : '225, 255, 248';
    const coreTint = pow ? '#fff5f7' : '#ffffff';

    // 1. Luminous trailing mist curtain directly behind concave back edge (Kirby beam wake!)
    ctx.save();
    const mistLen = pow ? 96 : 68;
    const mg = ctx.createLinearGradient(backX + 6, 0, tipX - mistLen, 0);
    mg.addColorStop(0, `rgba(${mistRgb}, 0.56)`);
    mg.addColorStop(0.35, pow ? 'rgba(255, 110, 145, 0.24)' : 'rgba(130, 255, 224, 0.24)');
    mg.addColorStop(1, `rgba(${mistRgb}, 0)`);
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.moveTo(tipX + 2, -halfH * 0.94);
    ctx.quadraticCurveTo(backX + 18, 0, tipX + 2, halfH * 0.94);
    ctx.lineTo(tipX - mistLen, halfH * 0.72);
    ctx.quadraticCurveTo(tipX - mistLen * 0.65, 0, tipX - mistLen, -halfH * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Attached high-speed micro-streak specks hugging the concave back curve
    ctx.save();
    const speckCount = pow ? 12 : 8;
    for (let i = 0; i < speckCount; i++) {
      const f = ((i / (speckCount - 1)) * 2 - 1) * 0.88;
      const phase = time * 26 + i * 2.13 + (pr.seed || 0);
      const drift = (Math.sin(phase) * 0.5 + 0.5);
      const tNorm = 0.5 + f * 0.5;
      const curveBackX = (1 - tNorm) * (1 - tNorm) * tipX + 2 * (1 - tNorm) * tNorm * (2 * backX - tipX) + tNorm * tNorm * tipX;
      const sx = curveBackX - 4 - drift * (pow ? 52 : 38);
      const sy = f * halfH * (0.92 + drift * 0.08);
      const len = (pow ? 14 : 10) + (1 - drift) * 8;
      ctx.globalAlpha = (1 - drift * 0.75) * 0.82;
      ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : auraCol;
      ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - len, sy + f * 3);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Soft wide outer glow aura (layered translucent fills — fast & zero shadowBlur lag)
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = rimCol;
    drawCrescentWavePath(ctx, tipX - 8, halfH * 1.12, leadX + 12, backX - 10);
    ctx.fill();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = auraCol;
    drawCrescentWavePath(ctx, tipX - 4, halfH * 1.05, leadX + 6, backX - 5);
    ctx.fill();
    ctx.restore();

    // 4. Crisp luminous colored crescent blade body
    ctx.save();
    ctx.fillStyle = rimCol;
    drawCrescentWavePath(ctx, tipX - 1, halfH * 1.01, leadX + 2, backX - 3);
    ctx.fill();

    // Optional gold inner highlight edge when Override-powered
    if (pow) {
      ctx.fillStyle = '#ffe082';
      drawCrescentWavePath(ctx, tipX, halfH * 0.96, leadX + 1, backX + 1);
      ctx.fill();
    }

    // 5. Blazing pure-white core crescent (dominant luminous silhouette like Kirby's sword beam!)
    ctx.fillStyle = coreTint;
    drawCrescentWavePath(ctx, tipX + 1, halfH * 0.95, leadX - 1, backX + 3);
    ctx.fill();

    // 6. Razor-sharp forward edge specular gleam
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = pow ? 3.2 : 2.2;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.92;
    const fCpX = 2 * (leadX + 1) - (tipX + 1);
    ctx.beginPath();
    ctx.moveTo(tipX + 1, -halfH * 0.96);
    ctx.quadraticCurveTo(fCpX, 0, tipX + 1, halfH * 0.96);
    ctx.stroke();

    // 7. Tiny glittering tip glints on top & bottom horns
    const tipPulse = 0.55 + Math.abs(Math.sin(time * 32 + (pr.seed || 0))) * 0.45;
    ctx.globalAlpha = tipPulse * 0.9;
    ctx.fillStyle = '#ffffff';
    drawStar(ctx, tipX, -halfH * 0.96, 4, (pow ? 10 : 7) * tipPulse, 1.8);
    drawStar(ctx, tipX, halfH * 0.96, 4, (pow ? 10 : 7) * tipPulse, 1.8);
    ctx.restore();
  }

  function drawPlayer(ctx, p, time) {
    if (p.dead) return;
    const isAwakened = !!p.awakened && imgs.heroAwakened && imgs.heroAwakened.complete;
    const useAwSheet = !!p.awakened && imgs.heroAwakenedSheet && imgs.heroAwakenedSheet.complete;
    const sheet = useAwSheet ? imgs.heroAwakenedSheet : imgs.heroSheet;
    const frameCount = useAwSheet ? 23 : 21;
    const drawH = useAwSheet ? 178 : (isAwakened ? 128 : 104);

    if (p.trails && p.trails.length) {
      if (useAwSheet && (cyanTint.heroAwakenedSheet || goldTint.heroAwakenedSheet)) {
        const fw = sheet.width / frameCount;
        const fh = sheet.height;
        for (const tr of p.trails) {
          const img = tr.override ? goldTint.heroAwakenedSheet : cyanTint.heroAwakenedSheet;
          const fIdx = Math.max(0, Math.min(frameCount - 1, tr.frameIdx ?? 15));
          ctx.save();
          ctx.globalAlpha = tr.alpha * 0.45;
          ctx.translate(tr.x, tr.y + 13);
          ctx.scale(-tr.dir, 1);
          ctx.rotate(-tr.tilt);
          const h = tr.h || drawH;
          const w = h * (fw / fh);
          ctx.drawImage(img, fIdx * fw, 0, fw, fh, -w * 0.5, -h, w, h);
          ctx.restore();
        }
      } else if (isAwakened && (cyanTint.heroAwakened || goldTint.heroAwakened)) {
        const awImg = imgs.heroAwakened;
        for (const tr of p.trails) {
          const img = tr.override ? (goldTint.heroAwakened || awImg) : (cyanTint.heroAwakened || awImg);
          ctx.save();
          ctx.globalAlpha = tr.alpha * 0.44;
          ctx.translate(tr.x, tr.y);
          ctx.scale(-tr.dir, 1);
          ctx.rotate(-tr.tilt);
          const th = tr.h || drawH;
          const tw = th * (awImg.width / awImg.height);
          ctx.drawImage(img, -tw * 0.5, -th, tw, th);
          ctx.restore();
        }
      } else if (cyanTint.heroSheet && goldTint.heroSheet && imgs.heroSheet) {
        const hSheet = imgs.heroSheet;
        const fw = hSheet.width / 21;
        const fh = hSheet.height;
        for (const tr of p.trails) {
          const img = tr.override ? goldTint.heroSheet : cyanTint.heroSheet;
          const fIdx = Math.max(0, Math.min(20, tr.frameIdx ?? (tr.tilt > 0.15 ? 13 : 5)));
          ctx.save();
          ctx.globalAlpha = tr.alpha * 0.45;
          ctx.translate(tr.x, tr.y);
          ctx.scale(-tr.dir, 1);
          ctx.rotate(-tr.tilt);
          const h = tr.h;
          const w = h * (fw / fh);
          ctx.drawImage(img, fIdx * fw, 0, fw, fh, -w * 0.5, -h, w, h);
          ctx.restore();
        }
      }
    }

    if (p.awakened) {
      ctx.save();
      ctx.translate(p.x, p.y - 52);
      const ap = 1 + Math.sin(time * 16) * 0.06;
      const ag = ctx.createRadialGradient(0, 0, 14, 0, 0, 88 * ap);
      ag.addColorStop(0, p.overrideActive ? 'rgba(255, 224, 118, 0.52)' : 'rgba(255, 62, 92, 0.42)');
      ag.addColorStop(0.55, 'rgba(16, 235, 160, 0.22)');
      ag.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, 0, 88 * ap, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(-time * 3.1);
      ctx.strokeStyle = 'rgba(255, 74, 108, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([16, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }

    if (p.overrideActive) {
      ctx.save();
      ctx.translate(p.x, p.y - 44);
      const pulse = 1 + Math.sin(time * 22) * 0.08;
      const rg = ctx.createRadialGradient(0, 0, 12, 0, 0, 82 * pulse);
      rg.addColorStop(0, 'rgba(255, 224, 118, 0.58)');
      rg.addColorStop(0.55, 'rgba(239, 71, 111, 0.32)');
      rg.addColorStop(1, 'rgba(239, 71, 111, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, 82 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 214, 102, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.save();
      ctx.rotate(time * 4.5);
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }

    if (p.chargeTier > 0) {
      const col = p.chargeTier === 3 ? '#ff4d6d' : p.chargeTier === 2 ? '#ffd166' : '#2be0a6';
      const glowA = p.chargeTier === 3 ? 0.52 : p.chargeTier === 2 ? 0.38 : 0.25;
      ctx.save();
      ctx.translate(p.x, p.y - 44);
      const r = 46 + p.chargeTier * 14 + Math.sin(time * 28) * 6;
      const cg = ctx.createRadialGradient(0, 0, 6, 0, 0, r);
      cg.addColorStop(0, col);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = glowA;
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const invulnAlpha = (p.invuln > 0 && Math.floor(time * 22) % 2 === 0 && !p.overrideActive) ? 0.5 : 1.0;

    if (p.grounded) {
      ctx.fillStyle = 'rgba(8, 18, 34, 0.38)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 1, p.sliding ? 42 : (isAwakened ? 35 : 30), 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    let bobY = 0;
    let tilt = 0;
    let sx = 1;
    let sy = 1;
    if (p.crouching && !p.sliding) {
      sx = 1.05;
      sy = 0.86;
    } else if (isAwakened && !useAwSheet) {
      if (p.sliding) {
        sx = 1.12;
        sy = 0.84;
        tilt = 0.22;
      } else if (p.slashTimer > 0) {
        const sp = 1 - p.slashTimer / (p.slashMax || 0.24);
        sx = 1.06;
        sy = 0.96;
        tilt = 0.16 * Math.sin(sp * Math.PI);
      } else if (!p.grounded) {
        sx = 0.96;
        sy = 1.04;
        tilt = p.vy < -100 ? 0.08 : -0.05;
      } else if (Math.abs(p.vx) > 30) {
        bobY = -Math.abs(Math.sin(p.animTime * 14)) * 5.5;
        tilt = 0.11;
      } else {
        const b = Math.sin(time * 4.5) * 0.025;
        sx = 1 + b * 0.5;
        sy = 1 - b;
      }
    }
    if (p.recoil > 0) tilt -= p.recoil * 0.08;

    // Exact per-frame sole & backpack anchor coordinates in 256x256 cell bottom-center space
    // [frontX, frontY, backX, backY, packMidX, packMidY, packTopX, packTopY]
    const AW_JET_ANCHORS = [
      [-38.0, -30.0, 45.5, -25.0, 48.0, -132.0, 48.0, -156.0], // 0: Idle 0
      [-38.0, -30.0, 45.5, -25.0, 47.9, -135.7, 47.6, -159.7], // 1: Idle 1
      [-38.0, -30.0, 45.5, -25.0, 48.0, -132.0, 48.0, -156.0], // 2: Idle 2
      [-38.0, -30.0, 45.5, -25.0, 48.1, -128.3, 48.4, -152.3], // 3: Idle 3
      [-25.6, -38.0, 64.6, -46.0, 47.2, -147.6, 45.1, -171.5], // 4: Glide 0
      [-25.6, -36.2, 64.6, -44.2, 47.2, -145.1, 45.1, -169.0], // 5: Glide 1
      [-25.6, -35.5, 64.6, -43.5, 47.2, -144.1, 45.1, -168.0], // 6: Glide 2
      [-25.6, -36.2, 64.6, -44.2, 47.2, -145.1, 45.1, -169.0], // 7: Glide 3
      [-25.6, -38.0, 64.6, -46.0, 47.2, -147.6, 45.1, -171.5], // 8: Glide 4
      [-25.6, -39.8, 64.6, -47.7, 47.2, -150.1, 45.1, -174.0], // 9: Glide 5
      [-25.6, -40.5, 64.6, -48.5, 47.2, -151.2, 45.1, -175.1], // 10: Glide 6
      [-25.6, -39.8, 64.6, -47.7, 47.2, -150.1, 45.1, -174.0], // 11: Glide 7
      [-54.5, -52.3, 55.6, -42.9, 47.6, -147.0, 46.3, -171.0], // 12: Jump up
      [-49.0, -51.2, 37.9, -35.0, 48.0, -148.2, 48.0, -172.2], // 13: Hover / Apex
      [-29.6, -32.0, 37.9, -25.0, 48.4, -136.2, 50.0, -160.1], // 14: Fall
      [-81.1, -49.1, 78.2, -34.1, 45.5, -112.1, 40.5, -135.6], // 15: Slide 0
      [-83.4, -52.8, 81.1, -38.0, 46.0, -115.2, 41.9, -138.8], // 16: Slide 1
      [-38.0, -30.0, 45.5, -25.0, 51.7, -129.4, 53.0, -153.3], // 17: Shoot 0
      [-38.0, -30.0, 45.5, -25.0, 49.0, -131.1, 49.4, -155.1], // 18: Shoot 1
      [-49.0, -35.2, 45.5, -25.0, 51.8, -127.6, 53.9, -151.5], // 19: Slash 0
      [-63.1, -41.6, 61.4, -39.2, 39.7, -135.5, 36.4, -159.2], // 20: Slash 1
      [-58.5, -39.3, 58.6, -36.0, 42.7, -137.2, 40.2, -161.0], // 21: Slash 2
      [-38.0, -30.0, 45.5, -25.0, 47.7, -133.7, 46.9, -157.7], // 22: Slash 3
    ];
    const BASE_JET_ANCHORS = [
      [-21.0, -14.0, 56.5, -11.0, 72.0, -108.0, 72.0, -122.0], // 0: Idle 0
      [-21.0, -14.0, 56.5, -11.0, 72.0, -108.0, 72.0, -122.0], // 1: Idle 1
      [-21.0, -14.0, 56.5, -11.0, 72.0, -108.0, 72.0, -122.0], // 2: Idle 2
      [-21.0, -14.0, 56.5, -11.0, 72.0, -108.0, 72.0, -122.0], // 3: Idle 3
      [-48.5, -16.0, 64.0, -21.0, 76.0, -104.0, 76.0, -118.0], // 4: Run 0
      [-22.0, -15.0, 57.0, -14.0, 76.0, -104.0, 76.0, -118.0], // 5: Run 1
      [-12.0, -12.0, 40.5,  -4.0, 75.0, -106.0, 75.0, -120.0], // 6: Run 2
      [ -9.0, -12.0, 33.5,  -3.0, 75.0, -106.0, 75.0, -120.0], // 7: Run 3
      [-19.5, -13.0, 53.0,  -9.0, 76.0, -104.0, 76.0, -118.0], // 8: Run 4
      [-24.0, -15.0, 48.0, -21.0, 76.0, -104.0, 76.0, -118.0], // 9: Run 5
      [-24.0, -24.0, 56.0, -22.0, 74.0, -108.0, 74.0, -122.0], // 10: Jump up
      [-19.5, -25.0, 49.5, -16.0, 78.0, -104.0, 78.0, -118.0], // 11: Hover / Apex
      [-22.0, -12.0, 53.0,  -9.0, 80.0, -102.0, 80.0, -116.0], // 12: Fall
      [-71.0,  -4.0, 36.0,  -5.0, 66.0,  -98.0, 66.0, -112.0], // 13: Slide 0
      [-72.5,  -7.0, 39.0,  -7.0, 66.0, -100.0, 66.0, -114.0], // 14: Slide 1
      [-21.0, -14.0, 56.5, -11.0, 72.0, -108.0, 72.0, -122.0], // 15: Shoot 0
      [-21.0, -14.0, 56.5, -11.0, 72.0, -108.0, 72.0, -122.0], // 16: Shoot 1
      [-24.5, -15.0, 56.5, -11.0, 72.0, -108.0, 72.0, -122.0], // 17: Slash 0
      [-32.0, -16.0, 45.0, -21.0, 72.0, -108.0, 72.0, -122.0], // 18: Slash 1
      [-27.0, -15.0, 61.5, -19.0, 72.0, -108.0, 72.0, -122.0], // 19: Slash 2
      [-21.0, -14.0, 56.5, -11.0, 72.0, -108.0, 72.0, -122.0], // 20: Slash 3
    ];

    const frameIdx = getPlayerFrame(p, time);
    const sheetYOff = useAwSheet ? 13 : 0;
    const sheetScale = drawH / 256;
    const effTilt = useAwSheet ? tilt * 0.45 : tilt;
    const flipX = p.dir > 0 ? -1 : 1;
    const ancRow = useAwSheet
      ? AW_JET_ANCHORS[Math.max(0, Math.min(AW_JET_ANCHORS.length - 1, frameIdx | 0))]
      : BASE_JET_ANCHORS[Math.max(0, Math.min(BASE_JET_ANCHORS.length - 1, frameIdx | 0))];
    const toWorldAnchor = (cx, cy) => {
      const lx = cx * sheetScale;
      const ly = cy * sheetScale;
      const c = effTilt ? Math.cos(-effTilt) : 1;
      const s = effTilt ? Math.sin(-effTilt) : 0;
      const rx = lx * c - ly * s;
      const ry = lx * s + ly * c;
      return {
        x: p.x + flipX * sx * rx,
        y: p.y + bobY + sheetYOff + sy * ry
      };
    };
    const frontFoot = toWorldAnchor(ancRow[0], ancRow[1]);
    const backFoot = toWorldAnchor(ancRow[2], ancRow[3]);
    const packMid = toWorldAnchor(ancRow[4], ancRow[5]);
    const packTop = toWorldAnchor(ancRow[6], ancRow[7]);

    // Upgraded layered mecha jet boosters pinned cleanly to actual boot soles & Tactical Arms backpack
    const boosterTheme = p.overrideActive ? 'gold' : (isAwakened ? 'red' : 'cyan');
    const rearHorizAng = p.dir > 0 ? Math.PI : 0;
    const vxAirTilt = Math.max(-0.22, Math.min(0.22, -(p.vx || 0) / 1450));
    if (p.powerupPose) {
      // Suppress walking/hover foot plumes during cinematic Burning Gundam power-up stance
    } else if (p.hovering) {
      const climbBoost = p.vy < -60 ? Math.min(0.45, Math.abs(p.vy) / 520) : 0;
      const hoverPulse = (0.94 + Math.sin(time * 28) * 0.09) + climbBoost;
      const bootAngF = Math.PI * 0.5 + vxAirTilt + p.dir * 0.04;
      const bootAngB = Math.PI * 0.5 + vxAirTilt + p.dir * 0.12;
      drawJetPlume(ctx, frontFoot.x, frontFoot.y, bootAngF, isAwakened ? 48 : 42, isAwakened ? 11 : 10, boosterTheme, time, 0.98 * hoverPulse, true);
      drawJetPlume(ctx, backFoot.x, backFoot.y, bootAngB, isAwakened ? 48 : 42, isAwakened ? 11 : 10, boosterTheme, time, 0.98 * hoverPulse, true);
      if (isAwakened) {
        const packAng = Math.PI * 0.5 + vxAirTilt * 1.15 + p.dir * 0.34;
        drawJetPlume(ctx, packMid.x, packMid.y, packAng, 44, 11, boosterTheme, time, 1.02 * hoverPulse, true);
        drawJetPlume(ctx, packTop.x, packTop.y, packAng + p.dir * 0.08, 38, 9.5, boosterTheme, time, 0.92 * hoverPulse, true);
      }
    } else if (p.sliding) {
      drawJetPlume(ctx, backFoot.x, backFoot.y, rearHorizAng - p.dir * 0.06, 52, 13, boosterTheme, time, 1.15, true);
      drawJetPlume(ctx, packMid.x, packMid.y, rearHorizAng + p.dir * 0.06, 56, 13, boosterTheme, time, 1.12, true);
      if (isAwakened) {
        drawJetPlume(ctx, frontFoot.x, frontFoot.y, rearHorizAng - p.dir * 0.18, 28, 8.5, boosterTheme, time, 0.8, true);
      }
    } else if (!p.grounded && p.vy < -50) {
      const upRatio = Math.min(1.18, Math.max(0.55, Math.abs(p.vy) / 560));
      const jumpAng = Math.PI * 0.5 + vxAirTilt + p.dir * 0.14;
      drawJetPlume(ctx, frontFoot.x, frontFoot.y, jumpAng - p.dir * 0.04, isAwakened ? 42 : 36, 10.5, boosterTheme, time, upRatio, true);
      drawJetPlume(ctx, backFoot.x, backFoot.y, jumpAng + p.dir * 0.04, isAwakened ? 42 : 36, 10.5, boosterTheme, time, upRatio * 0.96, true);
      if (isAwakened) {
        drawJetPlume(ctx, packMid.x, packMid.y, jumpAng + p.dir * 0.28, 36, 9.5, boosterTheme, time, upRatio * 0.88, true);
      }
    } else if ((isAwakened && p.grounded && Math.abs(p.vx) > 35) || (p.overrideActive && p.grounded && Math.abs(p.vx) > 150)) {
      const spdInt = Math.min(1.15, Math.max(0.68, Math.abs(p.vx) / 360));
      const skateAng = rearHorizAng - p.dir * 0.34;
      drawJetPlume(ctx, frontFoot.x, frontFoot.y, skateAng, 32, 9.5, boosterTheme, time, spdInt * 0.95, true);
      drawJetPlume(ctx, backFoot.x, backFoot.y, skateAng + p.dir * 0.04, 34, 10, boosterTheme, time, spdInt, true);
      drawJetPlume(ctx, packMid.x, packMid.y, rearHorizAng - p.dir * 0.08, 44, 11, boosterTheme, time, spdInt, true);
    } else if (!p.grounded && (p.overrideActive || isAwakened)) {
      const airAng = Math.PI * 0.5 + vxAirTilt + p.dir * 0.1;
      drawJetPlume(ctx, frontFoot.x, frontFoot.y, airAng, 26, 8, boosterTheme, time, 0.55, true);
      drawJetPlume(ctx, backFoot.x, backFoot.y, airAng, 26, 8, boosterTheme, time, 0.55, true);
    }

    // Subtle temporary hover thruster fuel micro-bar while hovering or recharging
    if (p.hoverMax && p.hoverFuel < p.hoverMax - 0.5) {
      const frac = Math.max(0, Math.min(1, p.hoverFuel / p.hoverMax));
      const bw = 54;
      ctx.save();
      ctx.fillStyle = 'rgba(6, 14, 28, 0.78)';
      ctx.beginPath();
      ctx.roundRect(p.x - bw * 0.5, p.y + 8, bw, 6, 3);
      ctx.fill();
      ctx.fillStyle = frac < 0.25 ? '#ff5964' : (p.overrideActive ? '#ffd166' : (isAwakened ? '#34d399' : '#38f9d7'));
      ctx.beginPath();
      ctx.roundRect(p.x - bw * 0.5 + 1, p.y + 9, (bw - 2) * frac, 4, 2);
      ctx.fill();
      ctx.restore();
    }
    const pHpFrac = p.maxHp ? p.hp / p.maxHp : 1;
    let tint = null;
    let tintAlpha = 0;
    if (p.chargeTier >= 2 && Math.floor(time * 20) % 2 === 0) {
      tint = p.chargeTier === 3 ? 'gold' : 'cyan';
      tintAlpha = p.chargeTier === 3 ? 0.38 : 0.25;
    } else if (p.overrideActive && Math.floor(time * 16) % 3 === 0) {
      tint = 'gold';
      tintAlpha = 0.16;
    }

    const isDying = p.dyingTimer > 0;
    const isPowerup = !!p.powerupPose;
    const jitterX = isDying ? (Math.random() - 0.5) * 10 : (isPowerup ? (Math.random() - 0.5) * 2.2 : 0);
    const jitterY = isDying ? (Math.random() - 0.5) * 8 : (isPowerup ? (Math.random() - 0.5) * 1.8 : 0);
    ctx.save();
    ctx.translate(p.x + jitterX, p.y + bobY + jitterY);
    ctx.globalAlpha = invulnAlpha;
    const pDamaged = isDying || pHpFrac < 0.62;
    const critStagger = pHpFrac <= 0.3 && !isPowerup ? Math.sin(time * 9) * 0.028 : 0;
    if (isPowerup && ((isAwakened && imgs.heroAwakenedPowerup && imgs.heroAwakenedPowerup.complete) || (imgs.heroPowerup && imgs.heroPowerup.complete))) {
      const puKey = (isAwakened && imgs.heroAwakenedPowerup && imgs.heroAwakenedPowerup.complete) ? 'heroAwakenedPowerup' : 'heroPowerup';
      const puH = puKey === 'heroAwakenedPowerup' ? 178 : 114;
      const puYOff = puKey === 'heroAwakenedPowerup' ? 15 : 6;
      const breathS = 1 + Math.sin(time * 22) * 0.018;
      // Front-facing heroic Burning Gundam stance (keep upright symmetric orientation)
      drawSingleSprite(ctx, puKey, puH, p.dir, p.hitFlash > 0, {
        sx: sx * breathS, sy: sy * (2 - breathS), tilt: 0, yOffset: puYOff, tint: 'gold', tintAlpha: 0.12 + 0.06 * Math.sin(time * 18), skipDecals: true, time, seed: 4.2
      });
    } else if (useAwSheet) {
      const useAwDmg = pDamaged && imgs.heroAwakenedDamagedSheet && imgs.heroAwakenedDamagedSheet.complete;
      drawSheetFrame(ctx, useAwDmg ? 'heroAwakenedDamagedSheet' : 'heroAwakenedSheet', frameIdx, 23, drawH, p.dir, p.hitFlash > 0 || (isDying && Math.floor(time * 28) % 2 === 0), {
        sx, sy, tilt: tilt * 0.45 + critStagger, yOffset: 13, tint: isDying ? 'gold' : tint, tintAlpha: isDying ? 0.5 : tintAlpha, skipDecals: useAwDmg, hpFrac: isDying ? 0.05 : pHpFrac, time, seed: 3.1
      });
    } else if (isAwakened) {
      const useAwDmg = pDamaged && imgs.heroAwakenedDamaged && imgs.heroAwakenedDamaged.complete;
      drawSingleSprite(ctx, useAwDmg ? 'heroAwakenedDamaged' : 'heroAwakened', drawH, p.dir, p.hitFlash > 0 || (isDying && Math.floor(time * 28) % 2 === 0), {
        sx, sy, tilt: tilt + critStagger, tint: isDying ? 'gold' : tint, tintAlpha: isDying ? 0.5 : tintAlpha, skipDecals: useAwDmg, hpFrac: isDying ? 0.05 : pHpFrac, time, seed: 3.1
      });
    } else if (imgs.heroSheet && imgs.heroSheet.complete) {
      const useHeroDmg = pDamaged && imgs.heroDamagedSheet && imgs.heroDamagedSheet.complete;
      drawSheetFrame(ctx, useHeroDmg ? 'heroDamagedSheet' : 'heroSheet', frameIdx, 21, drawH, p.dir, p.hitFlash > 0 || (isDying && Math.floor(time * 28) % 2 === 0), {
        sx, sy, tilt: tilt + critStagger, tint: isDying ? 'gold' : tint, tintAlpha: isDying ? 0.5 : tintAlpha, skipDecals: useHeroDmg, hpFrac: isDying ? 0.05 : pHpFrac, time, seed: 1.7
      });
    } else if (imgs.hero && imgs.hero.complete) {
      const heroImg = (pDamaged && imgs.heroDamaged && imgs.heroDamaged.complete) ? imgs.heroDamaged : imgs.hero;
      const drawW = 92 * (heroImg.width / heroImg.height);
      ctx.scale(-p.dir * sx, sy);
      ctx.rotate(-tilt);
      ctx.drawImage(heroImg, -drawW * 0.5, -92, drawW, 92);
    }
    ctx.restore();

    // Exterior electric arc snap when heavily damaged (hp <= 42%)
    if (pHpFrac <= 0.42 && Math.sin(time * 27) > (pHpFrac <= 0.22 ? 0.35 : 0.72)) {
      ctx.save();
      ctx.translate(p.x + (Math.random() - 0.5) * 32, p.y - 36 - Math.random() * 36);
      ctx.strokeStyle = Math.random() < 0.5 ? '#7df9ff' : '#ffe066';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 22);
      ctx.lineTo((Math.random() - 0.5) * 34, (Math.random() - 0.5) * 28);
      ctx.stroke();
      ctx.restore();
    }

    const aimAng = p.aimAngle !== undefined ? p.aimAngle : (p.dir > 0 ? 0 : Math.PI);
    const pivotX = p.x;
    const pivotY = p.y + bobY - (p.sliding ? 26 : (isAwakened ? 44 : 38));
    const muzzleX = pivotX + Math.cos(aimAng) * 38;
    const muzzleY = pivotY + Math.sin(aimAng) * 38;
    if (p.muzzleTimer > 0) {
      ctx.save();
      ctx.translate(muzzleX, muzzleY);
      ctx.rotate(aimAng);
      const mr = 14 + p.muzzleTimer * 140;
      ctx.fillStyle = p.overrideActive ? '#ffd166' : (isAwakened ? '#ff4d6d' : '#58f5cb');
      drawStar(ctx, 0, 0, 4, mr, mr * 0.35);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(mr * 0.28, 0, mr * 0.62, mr * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (p.chargeTier > 0) {
      ctx.save();
      ctx.translate(muzzleX, muzzleY);
      const baseR = p.chargeTier === 3 ? 25 : p.chargeTier === 2 ? 17 : 10;
      const rr = baseR + Math.sin(time * 36) * 3.5;
      const col = p.chargeTier === 3 ? '#ff4d6d' : p.chargeTier === 2 ? '#ffd166' : '#2be0a6';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (p.slashTimer > 0) {
      const dur = p.slashMax || 0.24;
      const prog = Math.max(0, Math.min(1, 1 - p.slashTimer / dur));
      const pow = p.slashPowered;
      const sAng = p.slashAngle !== undefined ? p.slashAngle : (p.dir > 0 ? 0 : Math.PI);
      const flipY = p.slashFlipY || 1;
      ctx.save();
      ctx.translate(p.x + Math.cos(sAng) * 18, p.y - 44 + Math.sin(sAng) * 18);
      ctx.rotate(sAng);
      drawSaberCrescentArc(ctx, {
        prog,
        outerR: isAwakened ? (pow ? 132 : 114) : (pow ? 114 : 92),
        maxThick: isAwakened ? (pow ? 72 : 60) : (pow ? 64 : 52),
        edgeColor: pow ? '#ff2b55' : (isAwakened ? '#ef233c' : '#00e064'),
        midColor: pow ? '#ff9f1c' : (isAwakened ? '#32ff9f' : '#32ff9f'),
        coreColor: pow ? '#fff9e6' : '#ffffff',
        echoColor: pow ? 'rgba(139, 36, 255, 0.55)' : (isAwakened ? 'rgba(16, 224, 148, 0.52)' : 'rgba(92, 48, 255, 0.52)'),
        flipY,
        time
      });
      if (isAwakened) {
        // Tiger Pierce counter-slash dual-katana crescent!
        ctx.rotate(0.18 * flipY);
        drawSaberCrescentArc(ctx, {
          prog: Math.min(1, prog * 1.08),
          outerR: pow ? 106 : 88,
          maxThick: pow ? 46 : 38,
          edgeColor: '#10b981',
          midColor: '#ffd166',
          coreColor: '#ffffff',
          echoColor: 'rgba(255, 43, 85, 0.45)',
          flipY: -flipY,
          time
        });
      }
      ctx.restore();
    }

    if (p.shieldActive) {
      ctx.save();
      ctx.translate(p.x, p.y - 44);
      ctx.strokeStyle = `rgba(45, 232, 186, ${0.68 + 0.2 * Math.sin(time * 8)})`;
      ctx.fillStyle = 'rgba(45, 232, 186, 0.12)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + time * 1.1;
        const px = Math.cos(a) * 52;
        const py = Math.sin(a) * 52;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEnemy(ctx, e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.hitFlash > 0;

    if (e.type === 'drone') {
      // Hovering Classic Olive-Green SD Zaku II Jet Scout (TRUE 1.5x visual height: drawH 158)
      const hover = Math.sin(time * 5.2 + e.seed) * 9;
      drawJetPlume(ctx, -18, hover + 34, Math.PI * 0.54, 48, 13, 'blue', time, 0.95);
      drawJetPlume(ctx, 18, hover + 34, Math.PI * 0.46, 48, 13, 'blue', time, 0.95);
      const fIdx = e.timer < 0.35 ? (6 + (Math.floor(time * 12) % 3)) : (9 + (Math.floor(time * 8 + e.seed) % 2));
      const eHpFrac = e.maxHp ? e.hp / e.maxHp : 1;
      const zgDmg = eHpFrac < 0.62 && imgs.zakuGreenDamagedSheet && imgs.zakuGreenDamagedSheet.complete;
      drawSheetFrame(ctx, zgDmg ? 'zakuGreenDamagedSheet' : 'zakuGreenSheet', fIdx, 11, 158, e.dir, flash, {
        yOffset: hover + 50,
        tilt: Math.sin(time * 3.4 + e.seed) * 0.08 + (zgDmg ? Math.sin(time * 11 + e.seed) * 0.04 : 0),
        skipDecals: zgDmg, hpFrac: eHpFrac, time, seed: e.seed
      });
    } else if (e.type === 'met') {
      // Guarding SD Zaku II Trooper (TRUE 1.5x visual height: 148 crouched / 164 open-shoot)
      const open = e.state === 'shoot';
      if (!open) {
        ctx.fillStyle = 'rgba(8, 18, 34, 0.38)';
        ctx.beginPath();
        ctx.ellipse(0, 1, 56, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const fIdx = open ? (6 + (Math.floor(time * 12) % 3)) : 1;
      const eHpFrac = e.maxHp ? e.hp / e.maxHp : 1;
      const zgDmg = eHpFrac < 0.62 && imgs.zakuGreenDamagedSheet && imgs.zakuGreenDamagedSheet.complete;
      drawSheetFrame(ctx, zgDmg ? 'zakuGreenDamagedSheet' : 'zakuGreenSheet', fIdx, 11, open ? 164 : 148, e.dir, flash, {
        tilt: (open ? 0.03 : -0.02) + (zgDmg ? Math.sin(time * 10 + e.seed) * 0.03 : 0),
        skipDecals: zgDmg, hpFrac: eHpFrac, time, seed: e.seed
      });
      if (!open) {
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.82)';
        ctx.fillStyle = 'rgba(255, 209, 102, 0.14)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -64, 68, Math.PI * 0.65, Math.PI * 2.35);
        ctx.stroke();
        ctx.fill();
      }
    } else if (e.type === 'shield') {
      // Heavy White MS-06R-1A Zaku II (TRUE 1.5x visual height: drawH 182)
      ctx.fillStyle = 'rgba(8, 18, 34, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 66, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      const fIdx = e.timer < 0.55 ? (6 + (Math.floor(time * 9) % 3)) : (2 + (Math.floor(time * 8 + e.seed) % 4));
      const eHpFrac = e.maxHp ? e.hp / e.maxHp : 1;
      const zwDmg = eHpFrac < 0.62 && imgs.zakuWhiteDamagedSheet && imgs.zakuWhiteDamagedSheet.complete;
      drawSheetFrame(ctx, zwDmg ? 'zakuWhiteDamagedSheet' : 'zakuWhiteSheet', fIdx, 9, 182, e.dir, flash, {
        skipDecals: zwDmg, hpFrac: eHpFrac, time, seed: e.seed
      });
      if (!e.shieldBroken) {
        ctx.save();
        ctx.scale(e.dir, 1);
        ctx.fillStyle = 'rgba(72, 219, 251, 0.42)';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(42, -148, 24, 140, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(50, -98, 8, 42);
        ctx.restore();
      }
    } else if (e.type === 'hopper') {
      // Bouncy Amphibious SD MSM-04 Acguy (TRUE 1.5x visual height: drawH 158, 10-frame sheet!)
      if (e.grounded) {
        ctx.fillStyle = 'rgba(8, 18, 34, 0.38)';
        ctx.beginPath();
        ctx.ellipse(0, 1, 60, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const fIdx = !e.grounded
        ? (e.vy < 0 ? 2 : 3)
        : (e.timer < 0.32 ? 1 : (4 + (Math.floor(time * 9 + e.seed) % 4)));
      const eHpFrac = e.maxHp ? e.hp / e.maxHp : 1;
      const acDmg = eHpFrac < 0.62 && imgs.acguyDamagedSheet && imgs.acguyDamagedSheet.complete;
      drawSheetFrame(ctx, acDmg ? 'acguyDamagedSheet' : 'acguySheet', fIdx, 10, 158, e.dir, flash, {
        skipDecals: acDmg, hpFrac: eHpFrac, time, seed: e.seed
      });
    } else if (e.type === 'turret') {
      // Perched SD Acguy Missile Pod on gantry ceiling (TRUE 1.5x visual height: drawH 140, 10-frame sheet!)
      const fIdx = e.timer < 0.38 ? (8 + (Math.floor(time * 10) % 2)) : (4 + (Math.floor(time * 5 + e.seed) % 4));
      const eHpFrac = e.maxHp ? e.hp / e.maxHp : 1;
      const acDmg = eHpFrac < 0.62 && imgs.acguyDamagedSheet && imgs.acguyDamagedSheet.complete;
      drawSheetFrame(ctx, acDmg ? 'acguyDamagedSheet' : 'acguySheet', fIdx, 10, 140, e.dir, flash, {
        yOffset: 108, skipDecals: acDmg, hpFrac: eHpFrac, time, seed: e.seed
      });
    } else if (e.type === 'antiEddie') {
      // Fleeing Golden Ace SD Zaku II (TRUE 1.5x visual height: drawH 162)
      const bob = Math.abs(Math.sin(time * 14)) * 9;
      ctx.save();
      const rg = ctx.createRadialGradient(0, -76, 14, 0, -76, 92);
      rg.addColorStop(0, 'rgba(255, 224, 118, 0.52)');
      rg.addColorStop(1, 'rgba(255, 224, 118, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, -76, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const fIdx = 2 + (Math.floor(time * 12) % 4);
      drawSheetFrame(ctx, 'zakuGoldSheet', fIdx, 11, 162, e.dir, flash, { yOffset: -bob });
      ctx.fillStyle = '#ffd166';
      drawStar(ctx, 0, -172 - bob, 6, 16, 7);
    }

    ctx.restore();
  }

  function drawSingleSprite(ctx, key, drawH, dir, flash, opts = {}) {
    const img = imgs[key];
    if (!img || !img.complete || !img.naturalWidth) return;
    const dw = drawH * (img.width / img.height);
    const sx = opts.sx ?? 1;
    const sy = opts.sy ?? 1;
    const tilt = opts.tilt ?? 0;
    const yOffset = opts.yOffset ?? 0;

    ctx.save();
    ctx.translate(0, yOffset);
    ctx.scale((dir > 0 ? -1 : 1) * sx, sy);
    if (tilt) ctx.rotate(-tilt);

    const hasDamage = !opts.skipDecals && opts.hpFrac !== undefined && opts.hpFrac < 0.62;
    if (hasDamage) {
      const cw = Math.max(4, Math.ceil(dw));
      const ch = Math.max(4, Math.ceil(drawH));
      if (!dmgCanvas) {
        dmgCanvas = document.createElement('canvas');
        dmgCtx = dmgCanvas.getContext('2d');
      }
      if (dmgCanvas.width !== cw || dmgCanvas.height !== ch) {
        dmgCanvas.width = cw;
        dmgCanvas.height = ch;
      } else {
        dmgCtx.clearRect(0, 0, cw, ch);
      }
      dmgCtx.globalCompositeOperation = 'source-over';
      dmgCtx.drawImage(img, 0, 0, cw, ch);
      drawDamageDecals(dmgCtx, cw, ch, opts.hpFrac, opts.time ?? 0, opts.seed ?? 0);
      ctx.drawImage(dmgCanvas, -dw * 0.5, -drawH, dw, drawH);
    } else {
      ctx.drawImage(img, -dw * 0.5, -drawH, dw, drawH);
    }
    if (flash && whiteTint[key]) {
      ctx.globalAlpha = 0.85;
      ctx.drawImage(whiteTint[key], -dw * 0.5, -drawH, dw, drawH);
    } else if (opts.tint && (opts.tint === 'gold' ? goldTint[key] : cyanTint[key])) {
      const tintImg = opts.tint === 'gold' ? goldTint[key] : cyanTint[key];
      ctx.globalAlpha = opts.tintAlpha ?? 0.35;
      ctx.drawImage(tintImg, -dw * 0.5, -drawH, dw, drawH);
    }
    ctx.restore();
  }

  function drawBoss(ctx, b, time) {
    // Draw arena telegraphs in world space BEFORE boss body
    if (b.telegraphs && b.telegraphs.length) {
      ctx.save();
      for (const tg of b.telegraphs) {
        const prog = Math.max(0, Math.min(1, 1 - tg.timer / tg.max));
        const flick = 0.65 + 0.35 * Math.sin(time * 42);
        if (tg.kind === 'railLine') {
          ctx.strokeStyle = `rgba(245, 178, 66, ${(0.35 + prog * 0.6) * flick})`;
          ctx.lineWidth = 2 + prog * 6;
          ctx.setLineDash([16, 10]);
          ctx.beginPath();
          ctx.moveTo(tg.x1, tg.y);
          ctx.lineTo(tg.x2, tg.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = `rgba(255, 224, 128, ${0.14 + prog * 0.2})`;
          ctx.fillRect(Math.min(tg.x1, tg.x2), tg.y - 10 * prog, Math.abs(tg.x2 - tg.x1), 20 * prog);
        } else if (tg.kind === 'pillarWarn') {
          const w = tg.w || 58;
          const pg = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
          pg.addColorStop(0, `rgba(239, 68, 68, ${0.06 + prog * 0.24})`);
          pg.addColorStop(1, `rgba(251, 191, 36, ${0.22 + prog * 0.42})`);
          ctx.fillStyle = pg;
          ctx.fillRect(tg.x - w * 0.5, 0, w, FLOOR_Y);
          ctx.strokeStyle = `rgba(255, 214, 102, ${(0.5 + prog * 0.5) * flick})`;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.moveTo(tg.x - w * 0.5, 0); ctx.lineTo(tg.x - w * 0.5, FLOOR_Y);
          ctx.moveTo(tg.x + w * 0.5, 0); ctx.lineTo(tg.x + w * 0.5, FLOOR_Y);
          ctx.stroke();
          ctx.setLineDash([]);
          // Ground rune warning circle
          ctx.fillStyle = `rgba(255, 100, 64, ${0.42 + prog * 0.45})`;
          ctx.beginPath();
          ctx.ellipse(tg.x, FLOOR_Y - 2, w * 0.62, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (tg.kind === 'funnelSight') {
          ctx.strokeStyle = `rgba(255, 84, 104, ${(0.3 + prog * 0.55) * flick})`;
          ctx.lineWidth = 1.8 + prog * 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(tg.x1, tg.y1);
          ctx.lineTo(tg.x2, tg.y2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }

    // Seraphim warp-dash crimson-gold afterimage trails
    if (b.trails && b.trails.length && imgs.rx78Form3) {
      const tImg = goldTint.rx78Form3 || imgs.rx78Form3;
      const dh = 268;
      const dw = dh * (tImg.width / tImg.height);
      for (const tr of b.trails) {
        ctx.save();
        ctx.globalAlpha = tr.alpha * 0.48;
        ctx.translate(tr.x, tr.y);
        ctx.scale(tr.dir > 0 ? -1 : 1, 1);
        ctx.drawImage(tImg, -dw * 0.5, -dh, dw, dh);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(b.x, b.y);
    const flash = b.hitFlash > 0;
    const isTransforming = b.state === 'transforming';

    // Transformation blinding energy cocoon!
    if (isTransforming) {
      const pulse = 1 + Math.sin(time * 36) * 0.16;
      const r = 135 * pulse;
      const tCol = b.transformTarget === 3 ? 'rgba(255, 72, 92, 0.72)' : 'rgba(255, 196, 68, 0.72)';
      const tg = ctx.createRadialGradient(0, -108, 12, 0, -108, r);
      tg.addColorStop(0, 'rgba(255, 252, 232, 0.96)');
      tg.addColorStop(0.42, tCol);
      tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(0, -108, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, -108);
      ctx.rotate(time * 5.2);
      ctx.strokeStyle = b.transformTarget === 3 ? '#ff5964' : '#ffd166';
      ctx.lineWidth = 4;
      ctx.setLineDash([24, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, 108 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Phase-2 / Enraged OVERRIDE blazing aura
    if (b.overrideActive && !isTransforming) {
      const isF3 = b.form === 3;
      const r = (isF3 ? 168 : 128) + Math.sin(time * 24) * 14;
      const og = ctx.createRadialGradient(0, isF3 ? -115 : -78, 18, 0, isF3 ? -115 : -78, r);
      og.addColorStop(0, isF3 ? 'rgba(255, 92, 104, 0.65)' : 'rgba(255, 225, 115, 0.72)');
      og.addColorStop(0.52, isF3 ? 'rgba(218, 165, 52, 0.38)' : 'rgba(239, 71, 111, 0.44)');
      og.addColorStop(1, 'rgba(239, 71, 111, 0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(0, isF3 ? -115 : -78, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, isF3 ? -115 : -78);
      ctx.rotate(-time * (isF3 ? 5.2 : 3.8));
      ctx.strokeStyle = isF3 ? 'rgba(255, 94, 108, 0.85)' : 'rgba(255, 214, 102, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([22, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, isF3 ? 124 : 96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (b.kind === 'astro') {
      // AREA 1 MID-BOSS: CHAR'S ZAKU II (1.5x scale: drawH 198)
      const hover = Math.sin(time * 5.2) * 8;
      const zTheme = b.overrideActive ? 'gold' : 'red';
      const zLen = b.overrideActive ? 74 : 56;
      const zInt = b.overrideActive ? 1.25 : 1.0;
      drawJetPlume(ctx, -20, hover - 2, Math.PI * 0.55, zLen, 16, zTheme, time, zInt);
      drawJetPlume(ctx, 20, hover - 2, Math.PI * 0.45, zLen, 16, zTheme, time, zInt);
      drawJetPlume(ctx, -b.dir * 32, hover - 54, b.dir > 0 ? Math.PI + 0.2 : -0.2, zLen * 0.65, 11, zTheme, time, zInt * 0.78);

      let fIdx = Math.floor(time * 10) % 4;
      if (b.state === 'attack' && b.stateTimer > (b.overrideActive ? 0.9 : 1.35)) {
        fIdx = 7 + (Math.floor(time * 12) % 4);
      } else if (Math.abs(Math.cos(time * (b.overrideActive ? 2.1 : 1.45))) > 0.65) {
        fIdx = 4 + (Math.floor(time * 14) % 3);
      }
      const zrHpFrac = b.maxHp ? b.hp / b.maxHp : 1;
      const zrDmg = zrHpFrac < 0.62 && imgs.zakuRedDamagedSheet && imgs.zakuRedDamagedSheet.complete;
      drawSheetFrame(ctx, zrDmg ? 'zakuRedDamagedSheet' : 'zakuRedSheet', fIdx, 13, 198, b.dir, flash, {
        yOffset: hover + 4,
        tilt: Math.sin(time * 3.2) * 0.06 + (zrDmg ? Math.sin(time * 9.5) * 0.025 : 0),
        skipDecals: zrDmg, hpFrac: zrHpFrac, time, seed: 3.1
      });

      for (let i = 0; i < b.orbCount; i++) {
        const a = time * (b.overrideActive ? 4.2 : 2.6) + (i * Math.PI * 2) / b.orbCount;
        const ox = Math.cos(a) * 104;
        const oy = hover - 74 + Math.sin(a) * 52;
        ctx.fillStyle = b.overrideActive ? '#ffd166' : '#ff5964';
        drawStar(ctx, ox, oy, 4, 15, 7);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ox, oy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.form === 2) {
      // ===== STAGE 2: RX-78-FA FULL ARMOR HEAVY ARTILLERY =====
      const breath = Math.sin(time * 3.6) * 0.015;
      const recoilX = b.recoil ? -b.dir * b.recoil * 16 : 0;
      const jx = isTransforming ? (Math.random() - 0.5) * 10 : recoilX;
      if (b.grounded) {
        ctx.fillStyle = 'rgba(8, 12, 22, 0.52)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 82, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Heavy thruster plumes when soaring for mortar ground slam
      if (!b.grounded) {
        drawJetPlume(ctx, -30, -14, Math.PI * 0.56, 72, 18, 'gold', time, 1.2);
        drawJetPlume(ctx, 30, -14, Math.PI * 0.44, 72, 18, 'gold', time, 1.2);
      } else if (b.dashTimer > 0) {
        const exA = b.dir > 0 ? Math.PI : 0;
        drawJetPlume(ctx, -b.dir * 52, -110, exA, 68, 16, 'gold', time, 1.15);
      }

      ctx.save();
      ctx.translate(jx, 0);
      drawSingleSprite(ctx, 'rx78Form2', 238, b.dir, flash || (isTransforming && Math.floor(time * 24) % 2 === 0), {
        sx: 1 + breath * 0.4,
        sy: 1 - breath,
        tilt: b.dashTimer > 0 ? -0.1 : (b.recoil ? 0.06 : 0),
        hpFrac: b.maxHp ? b.hp / b.maxHp : 1,
        time,
        seed: 7.4
      });
      ctx.restore();

      // Glowing amber twin shoulder cannon muzzle charge flares
      if (b.cannonGlow > 0) {
        const cgR = 20 + b.cannonGlow * 28 + Math.sin(time * 40) * 4;
        for (const ox of [b.dir * 26, b.dir * 62]) {
          const cg = ctx.createRadialGradient(ox, -206, 2, ox, -206, cgR);
          cg.addColorStop(0, '#ffffff');
          cg.addColorStop(0.45, 'rgba(255, 198, 72, 0.92)');
          cg.addColorStop(1, 'rgba(249, 115, 22, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(ox, -206, cgR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Stunned electric sparks after Fortress Guard break!
      if (b.stunTimer > 0) {
        ctx.fillStyle = '#ffe066';
        for (let s = 0; s < 3; s++) {
          const sa = time * 8 + s * 2.1;
          drawStar(ctx, Math.cos(sa) * 48, -222 + Math.sin(sa) * 10, 4, 11, 4);
        }
      }

      // Reinforced Brass Fortress Shield
      if (b.shieldUp) {
        ctx.save();
        ctx.translate(b.dir * 68, -96);
        ctx.strokeStyle = 'rgba(245, 196, 88, 0.95)';
        ctx.fillStyle = 'rgba(180, 116, 40, 0.28)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(-22, -78, 44, 156, 10);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (b.form === 3) {
      // ===== STAGE 3: RX-78-EX SERAPHIM OVERDRIVE =====
      const hover = Math.sin(time * 4.4) * 12;
      const enraged = b.hp / b.maxHp <= 0.42;
      const jx = isTransforming ? (Math.random() - 0.5) * 14 : 0;

      // Rotating sacred antique-gold & crimson psycho-frame halo ring behind wings
      ctx.save();
      ctx.translate(jx, hover - 128);
      ctx.rotate(time * (enraged ? 1.8 : 0.95));
      ctx.strokeStyle = enraged ? 'rgba(255, 82, 98, 0.72)' : 'rgba(232, 188, 86, 0.62)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 118, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.fillStyle = enraged ? '#ff5964' : '#f0c45e';
        drawStar(ctx, Math.cos(a) * 118, Math.sin(a) * 118, 4, 12, 4);
      }
      ctx.restore();

      // Wing thruster energy wisps
      const wLen = enraged ? 86 : 64;
      drawJetPlume(ctx, -38, hover - 64, Math.PI * 0.62, wLen, 14, enraged ? 'red' : 'gold', time, 1.15);
      drawJetPlume(ctx, 38, hover - 64, Math.PI * 0.38, wLen, 14, enraged ? 'red' : 'gold', time, 1.15);

      ctx.save();
      ctx.translate(jx, hover);
      drawSingleSprite(ctx, 'rx78Form3', 268, b.dir, flash || (isTransforming && Math.floor(time * 24) % 2 === 0), {
        tilt: b.dashTimer > 0 ? -0.14 : Math.sin(time * 2.8) * 0.05,
        tint: enraged && Math.floor(time * 18) % 3 === 0 ? 'gold' : null,
        tintAlpha: 0.22,
        hpFrac: b.maxHp ? b.hp / b.maxHp : 1,
        time,
        seed: 9.2
      });
      ctx.restore();

      // Enraged scarlet lightning arcs crackling across Seraphim wings
      if (enraged && Math.sin(time * 29) > 0.25) {
        ctx.save();
        ctx.translate(jx + (Math.random() - 0.5) * 120, hover - 125 + (Math.random() - 0.5) * 90);
        ctx.strokeStyle = Math.random() < 0.5 ? '#ff5964' : '#ffe066';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo((Math.random() - 0.5) * 44, (Math.random() - 0.5) * 38);
        ctx.lineTo((Math.random() - 0.5) * 58, (Math.random() - 0.5) * 48);
        ctx.stroke();
        ctx.restore();
      }

      // Massive scarlet-gold animated crescent halberd slash arc!
      if (b.slashTimer > 0) {
        const prog = Math.max(0, Math.min(1, 1 - b.slashTimer / 0.32));
        ctx.save();
        ctx.translate(b.dir * 34, hover - 108);
        ctx.scale(b.dir, 1);
        drawSaberCrescentArc(ctx, {
          prog,
          outerR: 168,
          maxThick: 86,
          edgeColor: '#ff1f4b',
          midColor: '#ff8a3d',
          coreColor: '#fff9e6',
          echoColor: 'rgba(138, 22, 198, 0.56)',
          flipY: 1,
          time
        });
        ctx.restore();
      }

      // 6 Orbiting or deployed Seraphim Funnel Bits!
      if (b.funnels && b.funnels.length) {
        ctx.restore(); // draw funnels in world space
        for (const fn of b.funnels) {
          ctx.save();
          ctx.translate(fn.x, fn.y);
          ctx.rotate(fn.angle || 0);
          ctx.fillStyle = '#201918';
          ctx.strokeStyle = '#e8b954';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(14, 0); ctx.lineTo(-10, -8); ctx.lineTo(-6, 0); ctx.lineTo(-10, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = fn.firing ? '#ffffff' : '#ff4d6d';
          ctx.beginPath();
          ctx.arc(6, 0, fn.firing ? 6 : 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        return;
      }
    } else {
      // ===== STAGE 1: RX-78-2 GUNDAM (Classic Vanguard) =====
      if (b.grounded) {
        ctx.fillStyle = 'rgba(8, 18, 34, 0.44)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 66, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      let fIdx = Math.floor(time * 10) % 4;
      if (b.slashTimer > 0) {
        const prog = Math.max(0, Math.min(0.999, (0.3 - b.slashTimer) / 0.3));
        fIdx = 7 + Math.floor(prog * 4);
      } else if (b.dashTimer > 0) {
        fIdx = 4 + (Math.floor(time * 14) % 3);
      } else if (b.shieldUp) {
        fIdx = 11 + (Math.floor(time * 8) % 2);
      }
      const jx = isTransforming ? (Math.random() - 0.5) * 12 : 0;
      ctx.save();
      ctx.translate(jx, 0);
      const rxHpFrac = b.maxHp ? b.hp / b.maxHp : 1;
      const rxDmg = rxHpFrac < 0.62 && imgs.rx78DamagedSheet && imgs.rx78DamagedSheet.complete;
      drawSheetFrame(ctx, rxDmg ? 'rx78DamagedSheet' : 'rx78Sheet', fIdx, 13, 220, b.dir, flash || (isTransforming && Math.floor(time * 24) % 2 === 0), {
        skipDecals: rxDmg, hpFrac: rxHpFrac, time, seed: 5.3
      });
      ctx.restore();

      if (b.slashTimer > 0) {
        const prog = Math.max(0, Math.min(1, 1 - b.slashTimer / 0.3));
        ctx.save();
        ctx.translate(b.dir * 32, -80);
        ctx.scale(b.dir, 1);
        drawSaberCrescentArc(ctx, {
          prog,
          outerR: b.overrideActive ? 148 : 134,
          maxThick: b.overrideActive ? 76 : 68,
          edgeColor: b.overrideActive ? '#ff9f1c' : '#ff2b55',
          midColor: b.overrideActive ? '#ffe066' : '#ff7b93',
          coreColor: '#ffffff',
          echoColor: b.overrideActive ? 'rgba(255, 68, 102, 0.48)' : 'rgba(96, 36, 224, 0.5)',
          flipY: 1,
          time
        });
        ctx.restore();
      }

      if (b.shieldUp) {
        ctx.save();
        ctx.translate(b.dir * 50, -76);
        ctx.strokeStyle = 'rgba(255, 224, 118, 0.9)';
        ctx.fillStyle = 'rgba(230, 57, 70, 0.22)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(-18, -68, 36, 126, 10);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawProjectile(ctx, pr, time) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    if (pr.owner === 'player') {
      const ang = pr.angle !== undefined ? pr.angle : Math.atan2(pr.vy, pr.vx);
      if (pr.kind === 'buster') {
        ctx.rotate(ang);
        ctx.fillStyle = pr.override ? '#ffd166' : '#3bf0c2';
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(2, 0, 8, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'charge1') {
        ctx.rotate(ang);
        ctx.fillStyle = '#2be0a6';
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f0fff9';
        ctx.beginPath();
        ctx.ellipse(5, 0, 16, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'charge2') {
        ctx.rotate(ang);
        const grad = ctx.createRadialGradient(12, 0, 6, 0, 0, 56);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.38, '#ffe66d');
        grad.addColorStop(0.75, '#1ec996');
        grad.addColorStop(1, 'rgba(30, 201, 150, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(-6, 0, 62, 38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(42, 0);
        ctx.quadraticCurveTo(10, -28, -32, -22);
        ctx.quadraticCurveTo(-14, 0, -32, 22);
        ctx.quadraticCurveTo(10, 28, 42, 0);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(8, 0, 24, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'finalCharge') {
        ctx.rotate(ang);
        const pulse = 1 + Math.sin(time * 40) * 0.08;
        const grad = ctx.createLinearGradient(-150, 0, 90, 0);
        grad.addColorStop(0, 'rgba(239, 71, 111, 0)');
        grad.addColorStop(0.5, 'rgba(255, 196, 61, 0.92)');
        grad.addColorStop(1, '#ffffff');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(-140, -76 * pulse, 230, 152 * pulse, 68);
        ctx.fill();
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(68, -82 * pulse);
        ctx.quadraticCurveTo(116, 0, 68, 82 * pulse);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(26, 0, 48, 36 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'wave') {
        ctx.rotate(ang);
        drawCrescentWaveProjectile(ctx, pr, time);
      } else if (pr.kind === 'astro') {
        // Textured SD-Gundam Zaku Comet homing missile with dynamic thruster plume!
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        const flick = 0.85 + Math.sin(time * 48 + (pr.x || 0) * 0.2) * 0.22;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // Warm propulsion aura behind the brass exhaust bell
        const tg = ctx.createRadialGradient(-26, 0, 2, -28, 0, 26 * flick);
        tg.addColorStop(0, 'rgba(255, 252, 220, 0.92)');
        tg.addColorStop(0.45, 'rgba(255, 132, 48, 0.68)');
        tg.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(-28, 0, 26 * flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Flickering layered exhaust jet flame
        const flameL = (18 + Math.random() * 12) * flick;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.88)';
        ctx.beginPath();
        ctx.moveTo(-22, -6.5); ctx.lineTo(-22 - flameL * 1.15, 0); ctx.lineTo(-22, 6.5);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.95)';
        ctx.beginPath();
        ctx.moveTo(-22, -4.5); ctx.lineTo(-22 - flameL * 0.85, 0); ctx.lineTo(-22, 4.5);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fffef2';
        ctx.beginPath();
        ctx.moveTo(-21, -2.5); ctx.lineTo(-21 - flameL * 0.45, 0); ctx.lineTo(-21, 2.5);
        ctx.closePath(); ctx.fill();
        // Hand-illustrated cel-shaded Zaku Comet missile sprite!
        const cm = imgs.cometMissile;
        if (cm && cm.complete && cm.naturalWidth) {
          const mw = 54;
          const mh = mw * (cm.height / cm.width);
          ctx.drawImage(cm, -mw * 0.48, -mh * 0.5, mw, mh);
        } else {
          ctx.fillStyle = '#ff5964';
          ctx.beginPath(); ctx.roundRect(-14, -6, 26, 12, 5); ctx.fill();
        }
      }
    } else {
      if (pr.kind === 'firework') {
        // RX-78-2 splitting Hyper-Beam Saber Shot!
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = '#ff3b5c';
        ctx.beginPath();
        ctx.roundRect(-18, -7, 36, 14, 7);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(18, -7); ctx.lineTo(28, 0); ctx.lineTo(18, 7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-26 - Math.random() * 6, -3, 12, 6);
      } else if (pr.kind === 'railBeam') {
        // Form 2 Full Armor twin shoulder rail beam bolt
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.beginPath();
        ctx.roundRect(-72, -14, 132, 28, 14);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.roundRect(-62, -8, 116, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.roundRect(-52, -3.5, 96, 7, 4);
        ctx.fill();
      } else if (pr.kind === 'missile') {
        // Textured Form 2 forearm pod homing micro-missile!
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        const flick = 0.85 + Math.sin(time * 42 + (pr.x || 0) * 0.3) * 0.2;
        const fl = (14 + Math.random() * 8) * flick;
        ctx.fillStyle = 'rgba(249, 115, 22, 0.86)';
        ctx.beginPath();
        ctx.moveTo(-18, -4.5); ctx.lineTo(-18 - fl, 0); ctx.lineTo(-18, 4.5);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.moveTo(-17, -2.5); ctx.lineTo(-17 - fl * 0.52, 0); ctx.lineTo(-17, 2.5);
        ctx.closePath(); ctx.fill();
        const mm = imgs.microMissile || imgs.cometMissile;
        if (mm && mm.complete && mm.naturalWidth) {
          const mw = 42;
          const mh = mw * (mm.height / mm.width);
          ctx.drawImage(mm, -mw * 0.48, -mh * 0.5, mw, mh);
        } else {
          ctx.fillStyle = '#475569';
          ctx.beginPath(); ctx.roundRect(-13, -5, 22, 10, 3); ctx.fill();
        }
      } else if (pr.kind === 'floorWave') {
        // Form 2 rolling molten ground shockwave crest
        const h = 42 + Math.sin(time * 24) * 5;
        ctx.fillStyle = 'rgba(234, 88, 12, 0.72)';
        ctx.beginPath();
        ctx.moveTo(-24, 10);
        ctx.quadraticCurveTo(0, -h, 24, 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.moveTo(-12, 10);
        ctx.quadraticCurveTo(0, -h * 0.72, 12, 10);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === 'judgmentPillar') {
        // Form 3 Seraphim towering sky-to-floor judgment lance
        const w = pr.w || 46;
        const pulse = 0.88 + Math.sin(time * 48) * 0.14;
        ctx.fillStyle = 'rgba(225, 29, 72, 0.45)';
        ctx.fillRect(-w * 0.65 * pulse, -FLOOR_Y, w * 1.3 * pulse, FLOOR_Y);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.fillRect(-w * 0.38 * pulse, -FLOOR_Y, w * 0.76 * pulse, FLOOR_Y);
        ctx.fillStyle = '#fff9eb';
        ctx.fillRect(-w * 0.18 * pulse, -FLOOR_Y, w * 0.36 * pulse, FLOOR_Y);
      } else if (pr.kind === 'funnelShot') {
        // Form 3 Seraphim funnel crossfire laser dart
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.roundRect(-22, -5.5, 42, 11, 5.5);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.roundRect(-14, -2.5, 30, 5, 2.5);
        ctx.fill();
      } else if (pr.kind === 'spark') {
        ctx.rotate(time * 10);
        ctx.fillStyle = pr.color || '#ffd166';
        drawStar(ctx, 0, 0, 4, pr.r + 4, pr.r * 0.45);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pr.color || '#ff5e78';
        ctx.beginPath();
        ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-2, -2, pr.r * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }


  function drawSuperCutIn(ctx, cut, time) {
    if (!cut || cut.life <= 0) return;
    const p = cut.age / cut.life; // 0..1
    const fadeIn = Math.min(1, p / 0.14);
    const fadeOut = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
    const alpha = Math.min(fadeIn, fadeOut);
    const isFinal = cut.kind === 'final';
    const isOverride = cut.kind === 'override';
    const isAwakened = cut.kind === 'awakened';
    const isBoss = cut.kind === 'boss';
    const primary = isBoss ? '#ff4d6d' : (isAwakened ? '#ef233c' : (isFinal ? '#ffd166' : (isOverride ? '#f59e0b' : '#2be0a6')));
    const secondary = isBoss ? '#ffd166' : (isAwakened ? '#10b981' : (isFinal ? '#ff4d6d' : (isOverride ? '#ef4444' : '#38bdf8')));

    ctx.save();

    // Cinema letterbox bars on Final Charge / Override / Awakened / Boss EX
    if (isFinal || isOverride || isAwakened || isBoss) {
      const barH = (isFinal || isAwakened ? 74 : 52) * alpha;
      ctx.fillStyle = 'rgba(5, 10, 20, 0.92)';
      ctx.fillRect(0, 0, GAME_W, barH);
      ctx.fillRect(0, GAME_H - barH, GAME_W, barH);
      ctx.fillStyle = primary;
      ctx.fillRect(0, barH - 3, GAME_W, 3);
      ctx.fillRect(0, GAME_H - barH, GAME_W, 3);
    }

    // Center skewed metallic cut-in band sweeping horizontally!
    const bandY = cut.kind === 'charge' ? GAME_H * 0.30 : GAME_H * 0.28;
    const bandH = cut.kind === 'charge' ? 148 : 230;
    const slideX = p < 0.16 ? (1 - p / 0.16) * -GAME_W : (p > 0.76 ? ((p - 0.76) / 0.24) * GAME_W * 0.65 : 0);

    ctx.save();
    ctx.translate(slideX, bandY);
    ctx.beginPath();
    ctx.moveTo(-40, 24);
    ctx.lineTo(GAME_W + 40, -14);
    ctx.lineTo(GAME_W + 40, bandH - 24);
    ctx.lineTo(-40, bandH + 14);
    ctx.closePath();
    ctx.save();
    ctx.clip();

    // Deep dark gradient backing
    const bg = ctx.createLinearGradient(0, 0, GAME_W, bandH);
    bg.addColorStop(0, '#071022');
    bg.addColorStop(0.5, isBoss || isAwakened ? '#3b0b1e' : (isFinal ? '#331606' : '#0f2b3a'));
    bg.addColorStop(1, '#091529');
    ctx.globalAlpha = alpha * 0.93;
    ctx.fillStyle = bg;
    ctx.fillRect(-50, -30, GAME_W + 100, bandH + 60);

    // High-velocity G-Generation diagonal speedlines!
    ctx.globalAlpha = alpha * 0.75;
    for (let i = 0; i < 24; i++) {
      const sp = 2400 + (i % 5) * 420;
      const lx = GAME_W - (((time * sp + i * 197) % (GAME_W + 420)) - 210);
      const ly = ((i * 31) % bandH);
      const lw = 140 + (i % 4) * 90;
      const lh = 2 + (i % 3) * 2.5;
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? primary : secondary);
      ctx.fillRect(lx, ly - 10, lw, lh);
    }

    // Sweeping dramatic SD Mecha Cut-In Portrait!
    const heroArt = (cut.awakened && imgs.heroAwakened && imgs.heroAwakened.complete) ? imgs.heroAwakened : imgs.hero;
    const art = cut.bossArt ? imgs[cut.bossArt] : (cut.bossKind ? (cut.bossKind === 'astro' ? imgs.zakuRed : imgs.rx78) : heroArt);
    if (art && art.complete) {
      const targetH = cut.kind === 'charge' ? 235 : 370;
      const targetW = targetH * (art.width / art.height);
      const px = isBoss ? GAME_W * 0.66 : GAME_W * 0.25;
      const py = bandH * 0.5 + 16;
      const drift = (p - 0.5) * (isBoss ? -52 : 52);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(px + drift, py);
      if (!isBoss) ctx.scale(-1, 1); // Face inward toward enemy side!
      ctx.drawImage(art, -targetW * 0.5, -targetH * 0.56, targetW, targetH);
      ctx.restore();

      // Glowing anime V-fin / Eye flare streak!
      const flareX = px + drift + (isBoss ? -28 : 28);
      const flareY = bandH * 0.42;
      const fLen = (200 + Math.sin(p * Math.PI) * 320);
      const fg = ctx.createLinearGradient(flareX - fLen, flareY, flareX + fLen, flareY);
      fg.addColorStop(0, 'rgba(255,255,255,0)');
      fg.addColorStop(0.5, primary);
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = fg;
      ctx.fillRect(flareX - fLen, flareY - 3, fLen * 2, 6);
      ctx.fillStyle = '#ffffff';
      drawStar(ctx, flareX, flareY, 4, 24 + Math.sin(p * Math.PI) * 18, 6);
    }

    // Slanted Kinetic Mecha Typography
    ctx.globalAlpha = alpha;
    ctx.textAlign = isBoss ? 'left' : 'right';
    const tx = isBoss ? 86 : GAME_W - 88;
    ctx.font = `900 ${cut.kind === 'charge' ? 14 : 17}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = primary;
    ctx.fillText(cut.kicker, tx, bandH * 0.34);

    ctx.font = `italic 900 ${cut.kind === 'charge' ? 40 : 62}px "Segoe UI", system-ui, sans-serif`;
    ctx.strokeStyle = '#060c18';
    ctx.lineWidth = 10;
    ctx.strokeText(cut.title, tx, bandH * 0.68);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(cut.title, tx, bandH * 0.68);

    // Sub tech barcode stripe
    ctx.fillStyle = secondary;
    ctx.fillRect(isBoss ? 86 : GAME_W - 430, bandH * 0.77, 344, 5);
    ctx.fillStyle = primary;
    ctx.fillRect(isBoss ? 86 : GAME_W - 260, bandH * 0.77, 174, 5);

    ctx.restore(); // end clip

    // Crisp beveled border edges
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-40, 24);
    ctx.lineTo(GAME_W + 40, -14);
    ctx.moveTo(-40, bandH + 14);
    ctx.lineTo(GAME_W + 40, bandH - 24);
    ctx.stroke();

    ctx.restore(); // end slide transform
    ctx.restore();
  }

  function drawExplosions(ctx, blasts, shockwaves, debris) {
    // 1. Thick rolling dark bomb smoke plumes (behind bright fire core)
    for (const bl of blasts) {
      if (!bl.smoke) continue;
      const p = bl.age / bl.life;
      if (p < 0 || p >= 1) continue;
      const easeOut = 1 - Math.pow(1 - p, 2.1);
      const r = bl.r0 + (bl.r1 - bl.r0) * easeOut;
      const fade = p < 0.2 ? (p / 0.2) : Math.max(0, 1 - Math.pow((p - 0.2) / 0.8, 1.55));
      ctx.save();
      ctx.translate(bl.x, bl.y);
      const sg = ctx.createRadialGradient(-r * 0.14, -r * 0.14, r * 0.08, 0, 0, r);
      if (p < 0.35) {
        // Warm under-lit ember soot right after detonation
        sg.addColorStop(0, `rgba(92, 54, 34, ${0.88 * fade})`);
        sg.addColorStop(0.55, `rgba(46, 36, 31, ${0.82 * fade})`);
        sg.addColorStop(0.85, `rgba(26, 22, 20, ${0.52 * fade})`);
        sg.addColorStop(1, 'rgba(18, 15, 14, 0)');
      } else {
        // Dense matte dark bomb smoke
        sg.addColorStop(0, `rgba(68, 62, 58, ${0.86 * fade})`);
        sg.addColorStop(0.55, `rgba(38, 34, 32, ${0.78 * fade})`);
        sg.addColorStop(0.85, `rgba(22, 20, 19, ${0.42 * fade})`);
        sg.addColorStop(1, 'rgba(16, 14, 14, 0)');
      }
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Classic billowing bomb fireball puffs (solid punchy yellow -> orange -> dark red -> soot)
    for (const bl of blasts) {
      if (bl.smoke || bl.flash) continue;
      const p = bl.age / bl.life;
      if (p < 0 || p >= 1) continue;
      const easeOut = 1 - Math.pow(1 - p, 2.7);
      const r = bl.r0 + (bl.r1 - bl.r0) * easeOut;
      const fade = p < 0.6 ? 1 : Math.max(0, 1 - Math.pow((p - 0.6) / 0.4, 1.4));

      ctx.save();
      ctx.translate(bl.x, bl.y);
      const fg = ctx.createRadialGradient(-r * 0.1, -r * 0.1, r * 0.06, 0, 0, r);
      if (p < 0.24) {
        fg.addColorStop(0, `rgba(255, 253, 232, ${fade})`);
        fg.addColorStop(0.45, `rgba(255, 212, 72, ${fade})`);
        fg.addColorStop(0.78, `rgba(255, 114, 24, ${0.95 * fade})`);
        fg.addColorStop(0.95, `rgba(166, 36, 14, ${0.65 * fade})`);
        fg.addColorStop(1, 'rgba(80, 16, 8, 0)');
      } else if (p < 0.56) {
        fg.addColorStop(0, `rgba(255, 206, 78, ${0.96 * fade})`);
        fg.addColorStop(0.42, `rgba(246, 108, 22, ${0.94 * fade})`);
        fg.addColorStop(0.74, `rgba(162, 38, 16, ${0.84 * fade})`);
        fg.addColorStop(0.93, `rgba(54, 24, 18, ${0.46 * fade})`);
        fg.addColorStop(1, 'rgba(24, 14, 12, 0)');
      } else {
        // Cooling fireball collapsing into dark crimson-black smoke
        fg.addColorStop(0, `rgba(232, 98, 28, ${0.86 * fade})`);
        fg.addColorStop(0.45, `rgba(128, 34, 18, ${0.82 * fade})`);
        fg.addColorStop(0.8, `rgba(42, 28, 24, ${0.64 * fade})`);
        fg.addColorStop(1, 'rgba(20, 16, 14, 0)');
      }
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Instant blinding white-gold detonation flash sphere
    for (const bl of blasts) {
      if (!bl.flash) continue;
      const p = bl.age / bl.life;
      if (p < 0 || p >= 1) continue;
      const easeOut = 1 - Math.pow(1 - p, 3);
      const r = bl.r0 + (bl.r1 - bl.r0) * easeOut;
      const alpha = Math.max(0, 1 - Math.pow(p, 1.35));
      ctx.save();
      ctx.translate(bl.x, bl.y);
      ctx.globalCompositeOperation = 'lighter';
      const hg = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
      hg.addColorStop(0, `rgba(255, 255, 245, ${alpha})`);
      hg.addColorStop(0.5, `rgba(255, 224, 128, ${alpha * 0.85})`);
      hg.addColorStop(0.82, `rgba(255, 118, 28, ${alpha * 0.35})`);
      hg.addColorStop(1, 'rgba(255, 80, 0, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      if (p < 0.55) {
        const spA = (1 - p / 0.55) * 0.85;
        ctx.globalAlpha = spA;
        ctx.fillStyle = '#fff9df';
        drawStar(ctx, 0, 0, 4, r * 1.18, r * 0.22);
      }
      ctx.restore();
    }

    // 4. Subtle dark charred soot embers (no bright colored confetti chunks!)
    for (const d of debris) {
      const a = Math.max(0, 1 - d.age / d.life);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.2);
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(0, 0, d.w * 0.48, 0, Math.PI * 2);
      ctx.fill();
      if (d.hot && a > 0.35) {
        ctx.fillStyle = `rgba(255, 148, 42, ${a * 0.78})`;
        ctx.beginPath();
        ctx.arc(d.w * 0.1, -d.h * 0.1, d.w * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Crisp expanding blast shockwave rings
    for (const sw of shockwaves) {
      const p = sw.age / sw.life;
      if (p < 0 || p >= 1) continue;
      const easeOut = 1 - Math.pow(1 - p, 2.5);
      const r = sw.r0 + (sw.r1 - sw.r0) * easeOut;
      const alpha = Math.max(0, 1 - Math.pow(p, 1.25));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.2, sw.lw * (1 - p * 0.8));
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawInfernoRibbon(ctx, cx, cy, width, thickness, amp, freq, phase, colOuter, colMid, colCore, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const segs = 22;
    const topPts = [];
    const botPts = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const env = Math.sin(u * Math.PI);
      const x = cx + (u - 0.5) * width;
      const wave = Math.sin(u * freq + phase) * amp + Math.sin(u * freq * 1.9 - phase * 1.35) * (amp * 0.34);
      const y = cy + wave + (u - 0.5) * (-amp * 0.45);
      const h = thickness * (0.28 + env * 0.92) * (0.85 + 0.3 * Math.sin(u * 14 - phase * 2.1));
      topPts.push([x, y - h]);
      botPts.push([x, y + h * 0.65]);
    }
    const fillBand = (scale, col) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(topPts[0][0], (topPts[0][1] + botPts[0][1]) * 0.5);
      for (let i = 1; i <= segs; i++) {
        const my = (topPts[i][1] + botPts[i][1]) * 0.5;
        ctx.lineTo(topPts[i][0], my + (topPts[i][1] - my) * scale);
      }
      for (let i = segs; i >= 0; i--) {
        const my = (topPts[i][1] + botPts[i][1]) * 0.5;
        ctx.lineTo(botPts[i][0], my + (botPts[i][1] - my) * scale);
      }
      ctx.closePath();
      ctx.fill();
    };
    fillBand(1.22, colOuter);
    fillBand(0.76, colMid);
    fillBand(0.36, colCore);
    ctx.restore();
  }

  function drawVerticalFlamePillar(ctx, x, baseY, height, baseW, time, seed, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const drawTongue = (wMul, hMul, col) => {
      const h = height * hMul * (0.9 + Math.sin(time * 24 + seed) * 0.12);
      const w = baseW * wMul;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x - w, baseY);
      const steps = 6;
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const sway = Math.sin(time * 16 + u * 6.5 + seed) * (10 + u * 18);
        const tw = w * (1 - u * 0.78) * (0.85 + Math.sin(time * 28 + u * 9 + seed) * 0.25);
        ctx.lineTo(x + sway - tw, baseY - h * u);
      }
      ctx.lineTo(x + Math.sin(time * 18 + seed) * 24, baseY - h * 1.12);
      for (let i = steps; i >= 1; i--) {
        const u = i / steps;
        const sway = Math.sin(time * 16 + u * 6.5 + seed) * (10 + u * 18);
        const tw = w * (1 - u * 0.78) * (0.85 + Math.cos(time * 24 + u * 8 + seed) * 0.25);
        ctx.lineTo(x + sway + tw, baseY - h * u);
      }
      ctx.lineTo(x + w, baseY);
      ctx.closePath();
      ctx.fill();
    };
    drawTongue(1.18, 1.08, 'rgba(234, 88, 12, 0.78)');
    drawTongue(0.84, 0.94, 'rgba(251, 146, 60, 0.88)');
    drawTongue(0.46, 0.72, 'rgba(254, 240, 138, 0.95)');
    ctx.restore();
  }

  function drawWeaponAbsorbBack(ctx, seq, player, time) {
    if (!seq || !player) return;
    const dur = seq.dur || 2.55;
    const absorbBuild = Math.max(0, Math.min(1, (seq.age - 0.16) / 0.65));
    const px = player.x;
    const py = player.y - (player.awakened ? 52 : 44);
    const groundY = player.y + 8;

    ctx.save();

    // 1. Dark dramatic ember-smoke backdrop wash behind the Gundam (matches both reference images!)
    if (absorbBuild > 0.01) {
      const darkVig = ctx.createRadialGradient(px, py - 12, 48, px, py - 12, 430);
      darkVig.addColorStop(0, `rgba(68, 24, 12, ${0.42 * absorbBuild})`);
      darkVig.addColorStop(0.55, `rgba(24, 10, 14, ${0.68 * absorbBuild})`);
      darkVig.addColorStop(1, `rgba(10, 5, 10, ${0.84 * absorbBuild})`);
      ctx.fillStyle = darkVig;
      ctx.fillRect(px - 680, py - 460, 1360, 920);

      // Billowing warm orange-lit smoke clouds rolling upward above shoulders
      for (let i = 0; i < 12; i++) {
        const cycle = (time * 0.42 + i * 0.19) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const spread = 32 + ((i * 37) % 155) + cycle * 45;
        const sx = px + side * spread + Math.sin(time * 2.2 + i) * 18;
        const sy = groundY - 35 - cycle * 280;
        const sr = 42 + cycle * 64;
        const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, sr);
        const warm = i % 3 === 0 ? 'rgba(180, 68, 22,' : (i % 3 === 1 ? 'rgba(92, 32, 24,' : 'rgba(42, 18, 22,');
        sg.addColorStop(0, `${warm} ${(1 - cycle) * 0.56 * absorbBuild})`);
        sg.addColorStop(1, 'rgba(18, 8, 12, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.globalCompositeOperation = 'lighter';

    // 2. Massive swirling warm inferno wall behind legs & lower torso
    if (absorbBuild > 0.01) {
      const shOff = player.awakened ? 46 : 36;
      const shBaseY = player.y - (player.awakened ? 60 : 44);
      // Two vertical orange-gold shoulder flame pillars (signature silhouette!)
      drawVerticalFlamePillar(ctx, px - shOff, shBaseY, 165 * absorbBuild, 28, time, 1.2, 0.88 * absorbBuild);
      drawVerticalFlamePillar(ctx, px + shOff, shBaseY, 175 * absorbBuild, 28, time, 4.7, 0.88 * absorbBuild);
      drawVerticalFlamePillar(ctx, px, groundY - 12, 130 * absorbBuild, 68, time, 2.8, 0.55 * absorbBuild);

      // Wide sweeping rear flame waves fanning outward behind legs
      drawInfernoRibbon(ctx, px, groundY - 22, 480 * (0.7 + 0.3 * absorbBuild), 38, 18, 8.2, -time * 7.8, 'rgba(220, 38, 38, 0.65)', 'rgba(249, 115, 22, 0.78)', 'rgba(254, 240, 138, 0.82)', 0.78 * absorbBuild);
      drawInfernoRibbon(ctx, px, groundY - 58, 420 * (0.7 + 0.3 * absorbBuild), 26, 20, 9.4, time * 6.5 + 1.1, 'rgba(194, 65, 12, 0.55)', 'rgba(251, 146, 60, 0.72)', 'rgba(254, 249, 195, 0.76)', 0.68 * absorbBuild);

      // Warm blazing floor fire pool
      const floorGlow = ctx.createRadialGradient(px, groundY - 6, 12, px, groundY - 6, 245 * absorbBuild);
      floorGlow.addColorStop(0, `rgba(255, 236, 153, ${0.85 * absorbBuild})`);
      floorGlow.addColorStop(0.32, `rgba(249, 115, 22, ${0.68 * absorbBuild})`);
      floorGlow.addColorStop(0.7, `rgba(185, 28, 28, ${0.32 * absorbBuild})`);
      floorGlow.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = floorGlow;
      ctx.beginPath();
      ctx.ellipse(px, groundY - 2, 245 * absorbBuild, 54 * absorbBuild, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cool electric cyan-blue reactor vent flare radiating behind the waist/ribs!
      const waistY = player.y - (player.awakened ? 46 : 36);
      const cyanPulse = 0.9 + Math.sin(time * 26) * 0.14;
      const cg = ctx.createRadialGradient(px, waistY, 4, px, waistY, 72 * cyanPulse * absorbBuild);
      cg.addColorStop(0, `rgba(224, 242, 254, ${0.9 * absorbBuild})`);
      cg.addColorStop(0.38, `rgba(56, 189, 248, ${0.72 * absorbBuild})`);
      cg.addColorStop(0.78, `rgba(14, 165, 233, ${0.28 * absorbBuild})`);
      cg.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(px, waistY, 72 * cyanPulse * absorbBuild, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Boss Core Sphere at Char's defeat position + converging plasma ribbons into chest
    const sx = seq.x;
    const sy = seq.y;
    const appear = Math.min(1, seq.age / 0.24);
    const shrink = seq.age > 0.5 ? Math.max(0, 1 - (seq.age - 0.5) / 1.45) : 1;
    const coreScale = appear * shrink;
    if (coreScale > 0.01) {
      const pulse = 1 + Math.sin(time * 22) * 0.14;
      const r = 34 * coreScale * pulse;
      const aura = ctx.createRadialGradient(sx, sy, 2, sx, sy, r * 2.4);
      aura.addColorStop(0, 'rgba(255, 255, 245, 0.95)');
      aura.addColorStop(0.28, 'rgba(255, 117, 143, 0.85)');
      aura.addColorStop(0.62, 'rgba(255, 209, 102, 0.45)');
      aura.addColorStop(1, 'rgba(255, 45, 85, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(time * 3.4);
      ctx.fillStyle = 'rgba(255, 232, 160, 0.65)';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, -4 * coreScale);
        ctx.lineTo(r * 2.15, 0);
        ctx.lineTo(0, 4 * coreScale);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      for (let k = 0; k < 2; k++) {
        const ringP = ((time * 1.9 + k * 0.5) % 1);
        ctx.strokeStyle = k === 0 ? `rgba(255, 117, 143, ${(1 - ringP) * 0.85})` : `rgba(255, 214, 102, ${(1 - ringP) * 0.75})`;
        ctx.lineWidth = 3 * coreScale;
        ctx.beginPath();
        ctx.arc(sx, sy, r * (0.7 + ringP * 1.9), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    if (seq.age >= 0.30) {
      const streamT = Math.max(0, Math.min(1, (seq.age - 0.30) / (dur - 0.40)));
      const orbCount = 24;
      const dist = Math.hypot(px - sx, py - sy);
      const midX = (sx + px) * 0.5;
      const midY = (sy + py) * 0.5 - Math.min(130, 50 + dist * 0.16);
      for (let s = 0; s < 3; s++) {
        const archOffset = (s - 1) * 52;
        const grad = ctx.createLinearGradient(sx, sy, px, py);
        grad.addColorStop(0, 'rgba(255, 117, 143, 0.08)');
        grad.addColorStop(0.5, s === 1 ? 'rgba(255, 232, 165, 0.48)' : 'rgba(251, 146, 60, 0.42)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.65)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = s === 1 ? 5 : 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(midX, midY + archOffset, px, py);
        ctx.stroke();
      }
      for (let i = 0; i < orbCount; i++) {
        const stagger = (i / orbCount) * 0.58;
        const u = Math.max(0, Math.min(1, (streamT - stagger) / 0.42));
        if (u <= 0 || u >= 1) continue;
        const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const arch = (i % 3 - 1) * 58 + Math.sin(i * 2.1 + time * 8) * 28 * (1 - ease);
        const cx = midX;
        const cy = midY + arch;
        const inv = 1 - ease;
        const ox = inv * inv * sx + 2 * inv * ease * cx + ease * ease * px;
        const oy = inv * inv * sy + 2 * inv * ease * cy + ease * ease * py;
        const prevEase = Math.max(0, ease - 0.08);
        const pinv = 1 - prevEase;
        const tx = pinv * pinv * sx + 2 * pinv * prevEase * cx + prevEase * prevEase * px;
        const ty = pinv * pinv * sy + 2 * pinv * prevEase * cy + prevEase * prevEase * py;
        const isGold = i % 3 === 1;
        ctx.strokeStyle = isGold ? 'rgba(255, 214, 102, 0.8)' : 'rgba(249, 115, 22, 0.82)';
        ctx.lineWidth = 7 * (1 - ease * 0.35);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(ox, oy);
        ctx.stroke();
        const orbR = (8.5 + (i % 2) * 2.5) * (0.75 + Math.sin(u * Math.PI) * 0.45);
        const og = ctx.createRadialGradient(ox, oy, 1, ox, oy, orbR * 2);
        og.addColorStop(0, '#ffffff');
        og.addColorStop(0.45, isGold ? '#fde047' : '#fb923c');
        og.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(ox, oy, orbR * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawWeaponAbsorb(ctx, seq, player, time) {
    if (!seq || !player) return;
    const dur = seq.dur || 2.55;
    const t = Math.max(0, Math.min(1, seq.age / dur));
    const px = player.x;
    const py = player.y - (player.awakened ? 52 : 44);
    const groundY = player.y + 8;
    const absorbBuild = Math.max(0, Math.min(1, (seq.age - 0.18) / 0.62));

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (absorbBuild > 0.02) {
      // 1. Diagonal foreground incandescent fire ribbons swirling ACROSS the wide-planted legs (exact match to ref images!)
      drawInfernoRibbon(
        ctx, px, groundY - 26, 460 * (0.65 + 0.35 * absorbBuild),
        19, 14, 7.6, time * 11.2,
        'rgba(234, 88, 12, 0.72)', 'rgba(251, 191, 36, 0.88)', 'rgba(255, 255, 235, 0.96)',
        0.88 * absorbBuild
      );
      drawInfernoRibbon(
        ctx, px, groundY - 52, 410 * (0.65 + 0.35 * absorbBuild),
        12, 18, 9.2, -time * 9.8 + 1.8,
        'rgba(220, 38, 38, 0.62)', 'rgba(249, 115, 22, 0.82)', 'rgba(254, 240, 138, 0.95)',
        0.78 * absorbBuild
      );
      // Fast soaring diagonal flame arc sweeping across upper hips
      ctx.save();
      ctx.translate(px, groundY - 62);
      ctx.rotate(-0.14 + Math.sin(time * 3.5) * 0.04);
      drawInfernoRibbon(
        ctx, 0, 0, 360 * absorbBuild,
        7.5, 11, 6.2, time * 13.5,
        'rgba(249, 115, 22, 0.55)', 'rgba(253, 224, 71, 0.85)', 'rgba(255, 255, 255, 0.98)',
        0.84 * absorbBuild
      );
      ctx.restore();

      // 2. Ground shock rings pulsing under roaring flame pool
      const floorY = seq.floorY || (player.y + 115);
      for (let gIdx = 0; gIdx < 2; gIdx++) {
        const gp = ((time * 2.8 + gIdx * 0.5) % 1);
        ctx.strokeStyle = `rgba(253, 224, 71, ${(1 - gp) * 0.72 * absorbBuild})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(px, floorY - 4, 38 + gp * 135 * absorbBuild, 9 + gp * 20, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Swirling fiery ash streaks & drifting ember chunks crossing foreground
      for (let i = 0; i < 18; i++) {
        const cyc = (time * (0.9 + (i % 4) * 0.22) + i * 0.17) % 1;
        const side = i % 2 === 0 ? 1 : -1;
        const ang = cyc * Math.PI * 1.4 + i * 0.7;
        const radX = 52 + (i % 5) * 32 + cyc * 45;
        const ex = px + Math.cos(ang) * radX * side;
        const ey = groundY - cyc * 195 + Math.sin(ang * 2) * 14;
        const er = (2.2 + (i % 3) * 1.6) * (1 - cyc * 0.55);
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#fde047' : '#fb923c');
        ctx.globalAlpha = (1 - cyc) * 0.92 * absorbBuild;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 4. Crackling golden-orange & cyan ki lightning arcs snapping around fists/torso
      if (absorbBuild > 0.25) {
        const boltsN = 4;
        for (let b = 0; b < boltsN; b++) {
          const seed = Math.floor(time * 24) * 13 + b * 7;
          const a0 = (seed * 1.9) % (Math.PI * 2);
          const r0 = 28 + (seed % 18);
          const r1 = 68 + (seed % 34) * (0.8 + absorbBuild * 0.5);
          let lx = px + Math.cos(a0) * r0;
          let ly = py + Math.sin(a0) * r0 * 1.15;
          ctx.strokeStyle = b % 2 === 0 ? 'rgba(255, 246, 175, 0.92)' : 'rgba(125, 249, 255, 0.9)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          for (let seg = 1; seg <= 3; seg++) {
            const frac = seg / 3;
            const r = r0 + (r1 - r0) * frac;
            const jitA = a0 + Math.sin(seed * seg * 3.7) * 0.44;
            lx = px + Math.cos(jitA) * r;
            ly = py + Math.sin(jitA) * r * 1.15 - frac * 18;
            ctx.lineTo(lx, ly);
          }
          ctx.stroke();
        }
      }

      // 5. Piercing Horizontal Electric Cyan-Blue Eye-Flare Beam (iconic match to BOTH reference images!)
      const isAw = !!player.awakened && imgs.heroAwakenedPowerup && imgs.heroAwakenedPowerup.complete;
      const flipSign = player.dir > 0 ? -1 : 1;
      const eyeY = player.y + (isAw ? 15 - (147.3 * (178 / 256)) : 6 - (136.4 * (114 / 256)));
      const eyeX = player.x + flipSign * (isAw ? -2 : 4.6);
      const flareW = (isAw ? 310 : 250) * absorbBuild * (0.94 + Math.sin(time * 38) * 0.08);
      const fg = ctx.createLinearGradient(eyeX - flareW, eyeY, eyeX + flareW, eyeY);
      fg.addColorStop(0, 'rgba(56, 189, 248, 0)');
      fg.addColorStop(0.28, `rgba(56, 189, 248, ${0.72 * absorbBuild})`);
      fg.addColorStop(0.5, `rgba(255, 255, 255, ${0.98 * absorbBuild})`);
      fg.addColorStop(0.72, `rgba(56, 189, 248, ${0.72 * absorbBuild})`);
      fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(eyeX - flareW, eyeY);
      ctx.lineTo(eyeX, eyeY - 7.5 * absorbBuild);
      ctx.lineTo(eyeX + flareW, eyeY);
      ctx.lineTo(eyeX, eyeY + 7.5 * absorbBuild);
      ctx.closePath();
      ctx.fill();

      // Secondary crisp white horizontal glint streak
      ctx.fillStyle = `rgba(255, 255, 255, ${0.92 * absorbBuild})`;
      ctx.beginPath();
      ctx.moveTo(eyeX - flareW * 0.72, eyeY);
      ctx.lineTo(eyeX, eyeY - 2.4 * absorbBuild);
      ctx.lineTo(eyeX + flareW * 0.72, eyeY);
      ctx.lineTo(eyeX, eyeY + 2.4 * absorbBuild);
      ctx.closePath();
      ctx.fill();

      // Small sharp diamond glint on the visor core
      ctx.fillStyle = `rgba(224, 242, 254, ${0.92 * absorbBuild})`;
      drawStar(ctx, eyeX, eyeY, 4, 15 * absorbBuild, 3);
    }

    // Final convergence starburst right before the Weapon Get screen opens
    if (t > 0.90) {
      const fin = (t - 0.90) / 0.10;
      ctx.fillStyle = `rgba(255, 248, 225, ${fin * 0.92})`;
      drawStar(ctx, px, py, 4, 52 + fin * 240, 14 + fin * 32);
    }

    ctx.restore();
  }

  function drawDbzSpeedLines(ctx, seq, time) {
    if (!seq) return;
    const dur = seq.dur || 2.55;
    const p = Math.max(0, Math.min(1, seq.age / dur));
    const intensity = Math.min(1, Math.max(0, (p - 0.12) / 0.30));
    if (intensity <= 0.02) return;

    ctx.save();
    // Dramatic warm fiery-ember vignette matching the smoky inferno atmosphere
    const vig = ctx.createRadialGradient(GAME_W * 0.5, GAME_H * 0.5, GAME_H * 0.22, GAME_W * 0.5, GAME_H * 0.5, GAME_W * 0.66);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.75, `rgba(60, 18, 8, ${0.36 * intensity})`);
    vig.addColorStop(1, `rgba(18, 6, 8, ${0.72 * intensity})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    // Lower screen blazing flame horizon glow
    const botGlow = ctx.createLinearGradient(0, GAME_H, 0, GAME_H * 0.62);
    botGlow.addColorStop(0, `rgba(249, 115, 22, ${0.42 * intensity})`);
    botGlow.addColorStop(0.55, `rgba(234, 88, 12, ${0.14 * intensity})`);
    botGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = botGlow;
    ctx.fillRect(0, GAME_H * 0.62, GAME_W, GAME_H * 0.38);

    // Classic anime radial kinetic speed lines converging inward + glowing foreground fire embers
    ctx.globalCompositeOperation = 'lighter';
    const lineCount = 42;
    const cx = GAME_W * 0.5;
    const cy = GAME_H * 0.5;
    for (let i = 0; i < lineCount; i++) {
      const a = (i / lineCount) * Math.PI * 2 + Math.sin(time * 9 + i) * 0.02;
      const rInner = 240 + ((i * 37 + Math.floor(time * 28) * 19) % 130);
      const rOuter = 780;
      ctx.strokeStyle = i % 3 === 0
        ? `rgba(253, 224, 71, ${0.24 * intensity})`
        : `rgba(249, 115, 22, ${0.18 * intensity})`;
      ctx.lineWidth = i % 4 === 0 ? 3.0 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
      ctx.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
      ctx.stroke();
    }

    // Drifting big out-of-focus foreground embers sweeping across left/right edges (like reference!)
    for (let e = 0; e < 24; e++) {
      const cyc = (time * (0.28 + (e % 5) * 0.09) + e * 0.31) % 1;
      const ex = ((e * 173 + Math.sin(time * 1.4 + e) * 65) % (GAME_W + 80)) - 40;
      const ey = GAME_H + 30 - cyc * (GAME_H + 80);
      const er = 3.5 + (e % 4) * 3.2;
      const eg = ctx.createRadialGradient(ex, ey, 0.5, ex, ey, er * 2.2);
      eg.addColorStop(0, `rgba(255, 250, 210, ${0.88 * intensity})`);
      eg.addColorStop(0.45, `rgba(251, 146, 60, ${0.65 * intensity})`);
      eg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, ey, er * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    initAssets,
    getPattern,
    getPortrait: (awakened = false, hpFrac = 1) => {
      const dmg = hpFrac < 0.62;
      if (awakened) {
        if (dmg && imgs.awakenedDamagedPortrait && imgs.awakenedDamagedPortrait.complete) return imgs.awakenedDamagedPortrait;
        if (imgs.heroAwakenedPortrait && imgs.heroAwakenedPortrait.complete) return imgs.heroAwakenedPortrait;
      }
      if (dmg && imgs.damagedPortrait && imgs.damagedPortrait.complete) return imgs.damagedPortrait;
      return imgs.portrait;
    },
    getHero: (awakened = false) => (awakened && imgs.heroAwakened && imgs.heroAwakened.complete) ? imgs.heroAwakened : imgs.hero,
    getBossPortrait: (kind, form = 1, hpFrac = 1) => {
      const dmg = hpFrac < 0.62;
      if (kind === 'astro') {
        if (dmg && imgs.zakuRedDamagedPortrait && imgs.zakuRedDamagedPortrait.complete) return imgs.zakuRedDamagedPortrait;
        return imgs.zakuRedPortrait;
      }
      if (form === 3) return imgs.rx78Form3Portrait || imgs.rx78Portrait;
      if (form === 2) return imgs.rx78Form2Portrait || imgs.rx78Portrait;
      if (dmg && imgs.rx78DamagedPortrait && imgs.rx78DamagedPortrait.complete) return imgs.rx78DamagedPortrait;
      return imgs.rx78Portrait;
    },
    drawBackground,
    drawPlatform,
    drawTimedOrb,
    drawPlayer,
    drawEnemy,
    drawBoss,
    drawProjectile,
    drawExplosions,
    drawWeaponAbsorbBack,
    drawWeaponAbsorb,
    drawDbzSpeedLines,
    drawReticle,
    drawSuperCutIn,
    drawStar
  };
})();
