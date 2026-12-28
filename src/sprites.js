// Rich cel-shaded renderers using real SD Gundam, Zaku II, Acguy & RX-78-2 sprite cutouts + dynamic VFX
const Renderer = (() => {
  const imgs = {};
  const whiteTint = {};
  const goldTint = {};
  const cyanTint = {};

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
      loadOne('zakuWhite', assetMap.zakuWhite, true),
      loadOne('zakuRed', assetMap.zakuRed, true),
      loadOne('zakuGreen', assetMap.zakuGreen, true),
      loadOne('zakuGold', assetMap.zakuGold, true),
      loadOne('acguy', assetMap.acguy, true),
      loadOne('rx78', assetMap.rx78, true),
      loadOne('rx78Portrait', assetMap.rx78Portrait, false),
      loadOne('zakuRedPortrait', assetMap.zakuRedPortrait, false),
      loadOne('heroSheet', assetMap.heroSheet, true),
      loadOne('zakuGreenSheet', assetMap.zakuGreenSheet, true),
      loadOne('zakuGoldSheet', assetMap.zakuGoldSheet, true),
      loadOne('zakuWhiteSheet', assetMap.zakuWhiteSheet, true),
      loadOne('acguySheet', assetMap.acguySheet, true),
      loadOne('zakuRedSheet', assetMap.zakuRedSheet, true),
      loadOne('rx78Sheet', assetMap.rx78Sheet, true)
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

  function drawGear(ctx, cx, cy, outerR, teeth, rot, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    const innerR = outerR * 0.82;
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
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(255, 190, 100, 0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawBackground(ctx, camX, time, areaId, bgFireworks) {
    if (areaId === 1) {
      // AREA 1: Exhibition Skyline (Twinkle Girl Stage — 5-Layer Parallax)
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
      // AREA 3: Starlight Arena (Twinkle Girl Stage — 5-Layer Parallax)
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

  function drawPlatform(ctx, p, time) {
    if (p.style === 'lavaHazard') {
      const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      g.addColorStop(0, '#ffdf6b');
      g.addColorStop(0.28, '#ff6d2e');
      g.addColorStop(1, '#8c1b12');
      ctx.fillStyle = g;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#fff3b0';
      for (let x = p.x; x < p.x + p.w; x += 28) {
        const wy = Math.sin(time * 6 + x * 0.05) * 4;
        ctx.fillRect(x, p.y + wy, 18, 5);
      }
      return;
    }

    if (p.style === 'expo' || p.style === 'arena1') {
      ctx.fillStyle = '#243c5c';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = p.style === 'arena1' ? '#d8e6f4' : '#e6eff7';
      ctx.fillRect(p.x, p.y, p.w, 18);
      ctx.fillStyle = p.style === 'arena1' ? '#e63946' : '#f4b942';
      ctx.fillRect(p.x, p.y + 18, p.w, 7);
      ctx.strokeStyle = '#15253a';
      ctx.lineWidth = 2;
      for (let x = p.x; x < p.x + p.w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, p.y + 25);
        ctx.lineTo(x, p.y + p.h);
        ctx.stroke();
        ctx.fillStyle = '#31537c';
        ctx.fillRect(x + 14, p.y + 42, 36, 12);
      }
      ctx.strokeStyle = '#122033';
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    } else if (p.style === 'conveyor') {
      ctx.fillStyle = '#263649';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#141e2b';
      ctx.fillRect(p.x, p.y, p.w, 22);
      const dir = Math.sign(p.push || -1);
      const scroll = ((time * 90 * dir) % 44 + 44) % 44;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      for (let x = p.x - 44 + scroll; x < p.x + p.w + 44; x += 44) {
        if (x < p.x - 10 || x > p.x + p.w + 10) continue;
        ctx.beginPath();
        ctx.moveTo(x + (dir < 0 ? 8 : -8), p.y + 4);
        ctx.lineTo(x, p.y + 11);
        ctx.lineTo(x + (dir < 0 ? 8 : -8), p.y + 18);
        ctx.stroke();
      }
      ctx.fillStyle = '#f97316';
      ctx.fillRect(p.x, p.y + 22, p.w, 6);
      ctx.strokeStyle = '#0e1722';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    } else if (p.style === 'foundry' || p.style === 'foundryBlock') {
      ctx.fillStyle = '#2e3e52';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#c8833e';
      ctx.fillRect(p.x, p.y, p.w, 13);
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.x, p.y + 13, p.w, 8);
      ctx.clip();
      ctx.fillStyle = '#1b2430';
      ctx.fillRect(p.x, p.y + 13, p.w, 8);
      ctx.fillStyle = '#ffd166';
      for (let x = p.x - 20; x < p.x + p.w + 20; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, p.y + 21);
        ctx.lineTo(x + 9, p.y + 13);
        ctx.lineTo(x + 17, p.y + 13);
        ctx.lineTo(x + 8, p.y + 21);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = '#141f2d';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    } else if (p.style === 'star' || p.style === 'arena3') {
      ctx.fillStyle = '#183454';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#e7f4fb';
      ctx.fillRect(p.x, p.y, p.w, 16);
      ctx.fillStyle = p.style === 'arena3' ? '#2be0a6' : '#ffd166';
      ctx.fillRect(p.x, p.y + 16, p.w, 7);
      for (let x = p.x + 18; x < p.x + p.w - 18; x += 80) {
        ctx.fillStyle = '#25527c';
        ctx.fillRect(x, p.y + 38, 44, 14);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(x + 18, p.y + 42, 8, 6);
      }
      ctx.strokeStyle = '#0c1c2e';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    } else {
      const topCol = p.style === 'girder' ? '#f4a261' : p.style === 'starDeck' ? '#7debd0' : '#f7fbff';
      const bodyCol = p.style === 'girder' ? '#3d4f63' : p.style === 'starDeck' ? '#1e4a6d' : '#2b5885';
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 5);
      ctx.fill();
      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, Math.min(8, p.h * 0.4), [5, 5, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = '#0f2033';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = p.style === 'girder' ? '#ffb703' : '#58f0c8';
      ctx.beginPath();
      ctx.arc(p.x + 22, p.y + p.h + 2, 4, 0, Math.PI);
      ctx.arc(p.x + p.w - 22, p.y + p.h + 2, 4, 0, Math.PI);
      ctx.fill();
    }
  }

  function drawTimedOrb(ctx, orb, time) {
    if (orb.state === 'gone') {
      const frac = 1 - orb.timer / orb.respawn;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 209, 102, ${0.22 + frac * 0.35})`;
      ctx.lineWidth = 2;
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
    glow.addColorStop(0, armed ? 'rgba(255, 92, 64, 0.7)' : 'rgba(255, 209, 102, 0.35)');
    glow.addColorStop(1, 'rgba(255, 92, 64, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, orb.r + 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pulse ? '#fff2cc' : armed ? '#d9382e' : '#355070';
    ctx.beginPath();
    ctx.arc(0, 0, orb.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = armed ? '#ffd166' : '#7ae8c8';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#fef6e4';
    ctx.beginPath();
    ctx.roundRect(-orb.r * 0.8, -orb.r - 2, orb.r * 1.6, 10, 4);
    ctx.fill();

    ctx.fillStyle = armed ? '#ffd166' : '#ffad5a';
    drawStar(ctx, 0, 2, 5, 13, 6);

    if (armed) {
      ctx.strokeStyle = '#ffe588';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, orb.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (orb.timer / 1.15));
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
    ctx.drawImage(sheet, clampedIdx * fw, 0, fw, fh, -dw * 0.5, -drawH, dw, drawH);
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
    if (p.slashTimer > 0) {
      const prog = Math.max(0, Math.min(0.999, (0.2 - p.slashTimer) / 0.2));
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

  function drawPlayer(ctx, p, time) {
    const sheet = imgs.heroSheet;
    const frameCount = 21;
    const drawH = 104;

    if (p.trails && p.trails.length && cyanTint.heroSheet && goldTint.heroSheet && sheet) {
      const fw = sheet.width / frameCount;
      const fh = sheet.height;
      for (const tr of p.trails) {
        const img = tr.override ? goldTint.heroSheet : cyanTint.heroSheet;
        const fIdx = tr.frameIdx ?? (tr.tilt > 0.15 ? 13 : 5);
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
      ctx.ellipse(p.x, p.y + 1, p.sliding ? 38 : 30, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    let bobY = 0;
    let tilt = 0;
    let sx = 1;
    let sy = 1;
    if (p.crouching && !p.sliding) {
      sx = 1.05;
      sy = 0.86;
    }
    if (p.recoil > 0) tilt -= p.recoil * 0.08;

    if (p.sliding || (!p.grounded && p.vy < -60)) {
      ctx.save();
      ctx.translate(p.x - p.dir * 26, p.y - (p.sliding ? 24 : 18));
      const fLen = (p.sliding ? 42 : 24) + Math.random() * 14;
      ctx.fillStyle = p.overrideActive ? '#ffd166' : '#3bf0c2';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(-p.dir * fLen, 0);
      ctx.lineTo(0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(-p.dir * fLen * 0.55, 0);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const frameIdx = getPlayerFrame(p, time);
    let tint = null;
    let tintAlpha = 0;
    if (p.chargeTier >= 2 && Math.floor(time * 20) % 2 === 0) {
      tint = p.chargeTier === 3 ? 'gold' : 'cyan';
      tintAlpha = p.chargeTier === 3 ? 0.38 : 0.25;
    } else if (p.overrideActive && Math.floor(time * 16) % 3 === 0) {
      tint = 'gold';
      tintAlpha = 0.16;
    }

    ctx.save();
    ctx.translate(p.x, p.y + bobY);
    ctx.globalAlpha = invulnAlpha;
    if (sheet && sheet.complete) {
      drawSheetFrame(ctx, 'heroSheet', frameIdx, frameCount, drawH, p.dir, p.hitFlash > 0, {
        sx, sy, tilt, tint, tintAlpha
      });
    } else if (imgs.hero && imgs.hero.complete) {
      const heroImg = imgs.hero;
      const drawW = 92 * (heroImg.width / heroImg.height);
      ctx.scale(-p.dir * sx, sy);
      ctx.rotate(-tilt);
      ctx.drawImage(heroImg, -drawW * 0.5, -92, drawW, 92);
    }
    ctx.restore();

    const muzzleX = p.x + p.dir * 38;
    const muzzleY = p.y + bobY - (p.sliding ? 26 : 36);
    if (p.muzzleTimer > 0) {
      ctx.save();
      ctx.translate(muzzleX, muzzleY);
      const mr = 14 + p.muzzleTimer * 140;
      ctx.fillStyle = p.overrideActive ? '#ffd166' : '#58f5cb';
      drawStar(ctx, 0, 0, 4, mr, mr * 0.35);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, mr * 0.36, 0, Math.PI * 2);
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
      const prog = 1 - p.slashTimer / 0.2;
      const pow = p.slashPowered;
      ctx.save();
      ctx.translate(p.x + p.dir * 16, p.y - 44);
      ctx.scale(p.dir, 1);
      ctx.globalAlpha = 1 - prog * 0.75;
      ctx.strokeStyle = pow ? '#ff4d6d' : '#2be0a6';
      ctx.lineWidth = (pow ? 26 : 18) * (1 - prog * 0.4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, pow ? 84 : 66, -1.45 + prog * 0.35, 1.15 - prog * 0.2);
      ctx.stroke();
      ctx.strokeStyle = pow ? '#ffe588' : '#e6fff7';
      ctx.lineWidth = (pow ? 10 : 7) * (1 - prog * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, pow ? 84 : 66, -1.35 + prog * 0.35, 1.0 - prog * 0.2);
      ctx.stroke();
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
      ctx.save();
      ctx.translate(0, hover + 42);
      const fl = 28 + Math.random() * 14;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-24, -6); ctx.lineTo(-16, fl); ctx.lineTo(-8, -6);
      ctx.moveTo(8, -6); ctx.lineTo(16, fl); ctx.lineTo(24, -6);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(-20, -6); ctx.lineTo(-16, fl * 0.58); ctx.lineTo(-12, -6);
      ctx.moveTo(12, -6); ctx.lineTo(16, fl * 0.58); ctx.lineTo(20, -6);
      ctx.fill();
      ctx.restore();
      const fIdx = e.timer < 0.35 ? (6 + (Math.floor(time * 12) % 3)) : (9 + (Math.floor(time * 8 + e.seed) % 2));
      drawSheetFrame(ctx, 'zakuGreenSheet', fIdx, 11, 158, e.dir, flash, {
        yOffset: hover + 50,
        tilt: Math.sin(time * 3.4 + e.seed) * 0.08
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
      drawSheetFrame(ctx, 'zakuGreenSheet', fIdx, 11, open ? 164 : 148, e.dir, flash, {
        tilt: open ? 0.03 : -0.02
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
      drawSheetFrame(ctx, 'zakuWhiteSheet', fIdx, 9, 182, e.dir, flash);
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
      drawSheetFrame(ctx, 'acguySheet', fIdx, 10, 158, e.dir, flash);
    } else if (e.type === 'turret') {
      // Perched SD Acguy Missile Pod on gantry ceiling (TRUE 1.5x visual height: drawH 140, 10-frame sheet!)
      const fIdx = e.timer < 0.38 ? (8 + (Math.floor(time * 10) % 2)) : (4 + (Math.floor(time * 5 + e.seed) % 4));
      drawSheetFrame(ctx, 'acguySheet', fIdx, 10, 140, e.dir, flash, { yOffset: 108 });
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

  function drawBoss(ctx, b, time) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const flash = b.hitFlash > 0;

    // Phase-2 OVERRIDE blazing aura!
    if (b.overrideActive) {
      const r = 128 + Math.sin(time * 24) * 14;
      const og = ctx.createRadialGradient(0, -78, 18, 0, -78, r);
      og.addColorStop(0, 'rgba(255, 225, 115, 0.72)');
      og.addColorStop(0.55, 'rgba(239, 71, 111, 0.44)');
      og.addColorStop(1, 'rgba(239, 71, 111, 0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(0, -78, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, -78);
      ctx.rotate(-time * 3.8);
      ctx.strokeStyle = 'rgba(255, 214, 102, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([22, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, 96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (b.kind === 'astro') {
      // AREA 1 MID-BOSS: CHAR'S ZAKU II (1.5x scale: drawH 155)
      const hover = Math.sin(time * 5.2) * 8;
      ctx.save();
      ctx.translate(0, hover + 4);
      const fl = (b.overrideActive ? 46 : 32) + Math.random() * 16;
      ctx.fillStyle = b.overrideActive ? '#ffd166' : '#ff5964';
      ctx.beginPath();
      ctx.moveTo(-26, -6); ctx.lineTo(-17, fl); ctx.lineTo(-8, -6);
      ctx.moveTo(8, -6); ctx.lineTo(17, fl); ctx.lineTo(26, -6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(-20, -6); ctx.lineTo(-17, fl * 0.55); ctx.lineTo(-14, -6);
      ctx.moveTo(14, -6); ctx.lineTo(17, fl * 0.55); ctx.lineTo(20, -6);
      ctx.fill();
      ctx.restore();

      let fIdx = Math.floor(time * 10) % 4;
      if (b.state === 'attack' && b.stateTimer > (b.overrideActive ? 0.9 : 1.35)) {
        fIdx = 7 + (Math.floor(time * 12) % 4);
      } else if (Math.abs(Math.cos(time * (b.overrideActive ? 2.1 : 1.45))) > 0.65) {
        fIdx = 4 + (Math.floor(time * 14) % 3);
      }
      drawSheetFrame(ctx, 'zakuRedSheet', fIdx, 13, 198, b.dir, flash, {
        yOffset: hover + 4,
        tilt: Math.sin(time * 3.2) * 0.06
      });

      // Orbiting Zaku comet funnels (radius 104)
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
    } else {
      // AREA 3 MAIN BOSS: SD RX-78-2 GUNDAM (1.5x scale: drawH 175)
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
      drawSheetFrame(ctx, 'rx78Sheet', fIdx, 13, 220, b.dir, flash);

      // Glowing Crimson Beam Saber slash arc when lunging (r = 128)
      if (b.slashTimer > 0) {
        const prog = 1 - b.slashTimer / 0.3;
        ctx.save();
        ctx.translate(b.dir * 34, -80);
        ctx.scale(b.dir, 1);
        ctx.globalAlpha = 1 - prog * 0.65;
        ctx.strokeStyle = b.overrideActive ? '#ffd166' : '#ff3b5c';
        ctx.lineWidth = 30 * (1 - prog * 0.35);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 128, -1.5 + prog * 0.3, 1.2 - prog * 0.2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(0, 0, 128, -1.35 + prog * 0.3, 1.0 - prog * 0.2);
        ctx.stroke();
        ctx.restore();
      }

      // Iconic Shield Guard shimmer (centered at 50, -76)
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
      const dir = Math.sign(pr.vx || 1);
      if (pr.kind === 'buster') {
        ctx.fillStyle = pr.override ? '#ffd166' : '#3bf0c2';
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(2 * dir, 0, 8, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'charge1') {
        ctx.scale(dir, 1);
        ctx.fillStyle = '#2be0a6';
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f0fff9';
        ctx.beginPath();
        ctx.ellipse(5, 0, 16, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'charge2') {
        ctx.scale(dir, 1);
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
        ctx.scale(dir, 1);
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
        ctx.scale(dir, 1);
        ctx.strokeStyle = pr.powered ? '#ff4d6d' : '#2be0a6';
        ctx.lineWidth = pr.powered ? 16 : 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-18, 0, pr.powered ? 44 : 30, -1.05, 1.05);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = pr.powered ? 6 : 4;
        ctx.beginPath();
        ctx.arc(-16, 0, pr.powered ? 44 : 30, -0.95, 0.95);
        ctx.stroke();
      } else if (pr.kind === 'astro') {
        // Zaku Comet homing missile!
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = '#ff5964';
        ctx.beginPath();
        ctx.roundRect(-14, -6, 26, 12, 5);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(12, -6); ctx.lineTo(22, 0); ctx.lineTo(12, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-20 - Math.random() * 5, -2.5, 8, 5);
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
    const isBoss = cut.kind === 'boss';
    const primary = isBoss ? '#ff4d6d' : (isFinal ? '#ffd166' : (isOverride ? '#f59e0b' : '#2be0a6'));
    const secondary = isBoss ? '#ffd166' : (isFinal ? '#ff4d6d' : (isOverride ? '#ef4444' : '#38bdf8'));

    ctx.save();

    // Cinema letterbox bars on Final Charge / Override / Boss EX
    if (isFinal || isOverride || isBoss) {
      const barH = (isFinal ? 74 : 52) * alpha;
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
    bg.addColorStop(0.5, isBoss ? '#3b0b1e' : (isFinal ? '#331606' : '#0f2b3a'));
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
    const art = cut.bossKind ? (cut.bossKind === 'astro' ? imgs.zakuRed : imgs.rx78) : imgs.hero;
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

  return {
    initAssets,
    getPortrait: () => imgs.portrait,
    getHero: () => imgs.hero,
    getBossPortrait: (kind) => kind === 'astro' ? imgs.zakuRedPortrait : imgs.rx78Portrait,
    drawBackground,
    drawPlatform,
    drawTimedOrb,
    drawPlayer,
    drawEnemy,
    drawBoss,
    drawProjectile,
    drawSuperCutIn,
    drawStar
  };
})();
