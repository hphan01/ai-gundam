// Procedural Web Audio API SFX & heroic arcade BGM engine
// Zero external dependencies; unlocks smoothly on first gesture.
const AudioSys = (() => {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let sfxGain = null;
  let muted = false;
  let currentTrack = null;
  let musicTimer = null;
  let stepIdx = 0;

  // Persistent charge hum nodes
  let chargeOsc = null;
  let chargeOsc2 = null;
  let chargeGain = null;
  let chargeTier = -1;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.42;
      master.connect(ctx.destination);

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.24;
      musicGain.connect(master);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.58;
      sfxGain.connect(master);
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setMuted(m) {
    muted = m;
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.42, ctx.currentTime, 0.02);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function tone(freq, endFreq, dur, type = 'square', vol = 0.25, delay = 0, bus = null) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(30, freq), t);
    if (endFreq && endFreq !== freq) {
      o.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus || sfxGain);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol = 0.22, highpass = 600, lowpass = 5000, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = buf;

    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = highpass;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lowpass;

    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(sfxGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // SFX library
  const sfx = {
    shoot(override = false) {
      tone(override ? 1050 : 880, 260, 0.09, 'square', 0.16);
      tone(override ? 520 : 420, 180, 0.07, 'triangle', 0.12);
    },
    chargeStart() {
      const c = ensure();
      if (!c) return;
      if (!chargeOsc) {
        chargeOsc = c.createOscillator();
        chargeOsc2 = c.createOscillator();
        chargeGain = c.createGain();
        chargeOsc.type = 'sawtooth';
        chargeOsc2.type = 'triangle';
        chargeOsc.frequency.value = 180;
        chargeOsc2.frequency.value = 360;
        chargeGain.gain.value = 0.0001;
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1800;
        chargeOsc.connect(lp);
        chargeOsc2.connect(lp);
        lp.connect(chargeGain);
        chargeGain.connect(sfxGain);
        chargeOsc.start();
        chargeOsc2.start();
      }
      chargeTier = 0;
    },
    updateCharge(level, tier) {
      const c = ensure();
      if (!c || !chargeOsc || !chargeGain) return;
      const now = c.currentTime;
      if (tier <= 0) {
        chargeGain.gain.setTargetAtTime(0.0001, now, 0.03);
        return;
      }
      const wob = Math.sin(now * (tier >= 3 ? 52 : 34)) * (tier >= 2 ? 42 : 22);
      const base = tier === 1 ? 260 + level * 140
        : tier === 2 ? 490 + wob
        : 680 + wob * 1.6;
      chargeOsc.frequency.setTargetAtTime(base, now, 0.025);
      chargeOsc2.frequency.setTargetAtTime(base * 1.5, now, 0.025);
      chargeGain.gain.setTargetAtTime(tier === 1 ? 0.065 : tier === 2 ? 0.11 : 0.145, now, 0.03);
      if (tier !== chargeTier) {
        chargeTier = tier;
        if (tier === 2) tone(784, 1046, 0.11, 'triangle', 0.16);
        if (tier === 3) {
          tone(988, 1568, 0.16, 'sawtooth', 0.16);
          tone(494, 784, 0.18, 'triangle', 0.14);
        }
      }
    },
    chargeStop() {
      if (chargeGain && ctx) {
        chargeGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02);
      }
      chargeTier = -1;
    },
    chargeShot(tier) {
      if (tier === 1) {
        tone(680, 140, 0.18, 'sawtooth', 0.25);
        noise(0.14, 0.14, 900, 4200);
      } else if (tier === 2) {
        tone(940, 110, 0.28, 'sawtooth', 0.3);
        tone(470, 90, 0.3, 'square', 0.2);
        noise(0.24, 0.22, 600, 5000);
      } else {
        // Final Charge Shot!
        tone(1240, 75, 0.55, 'sawtooth', 0.34);
        tone(620, 60, 0.58, 'square', 0.26);
        tone(220, 45, 0.62, 'triangle', 0.28);
        noise(0.5, 0.32, 200, 4800);
      }
    },
    katana(powered = false) {
      noise(powered ? 0.22 : 0.15, powered ? 0.28 : 0.22, 1100, 6500);
      tone(powered ? 1320 : 1040, 320, powered ? 0.2 : 0.14, 'triangle', 0.2);
      if (powered) tone(1760, 440, 0.24, 'sawtooth', 0.14, 0.02);
    },
    astro() {
      tone(740, 1280, 0.12, 'triangle', 0.16);
      tone(1108, 1660, 0.12, 'sine', 0.12, 0.04);
      tone(587, 988, 0.12, 'triangle', 0.12, 0.08);
    },
    deflect() {
      tone(1520, 2240, 0.08, 'triangle', 0.22);
      tone(980, 1600, 0.1, 'square', 0.1);
    },
    guardBreak() {
      noise(0.22, 0.26, 800, 6000);
      tone(520, 110, 0.22, 'sawtooth', 0.24);
      tone(1240, 620, 0.16, 'triangle', 0.18);
    },
    jump() {
      tone(220, 520, 0.11, 'triangle', 0.16);
    },
    land() {
      tone(140, 65, 0.06, 'triangle', 0.12);
    },
    slide() {
      noise(0.18, 0.16, 400, 2600);
      tone(340, 150, 0.16, 'sawtooth', 0.1);
    },
    hitEnemy() {
      tone(360, 140, 0.055, 'square', 0.14);
    },
    enemyDie() {
      noise(0.18, 0.22, 180, 3200);
      tone(280, 65, 0.22, 'sawtooth', 0.2);
    },
    bossHit() {
      tone(520, 240, 0.07, 'square', 0.15);
      tone(220, 95, 0.09, 'triangle', 0.16);
    },
    playerHurt() {
      noise(0.16, 0.25, 220, 2400);
      tone(240, 90, 0.22, 'sawtooth', 0.28);
      tone(180, 70, 0.24, 'square', 0.16);
    },
    shieldBlock() {
      tone(880, 1480, 0.14, 'sine', 0.22);
      tone(1320, 660, 0.18, 'triangle', 0.16, 0.03);
    },
    overrideOn() {
      const notes = [392, 523, 659, 784, 1046];
      notes.forEach((n, i) => tone(n, n * 1.04, 0.18, 'sawtooth', 0.14, i * 0.035));
      noise(0.28, 0.16, 700, 5200);
    },
    overrideOff() {
      tone(660, 180, 0.34, 'triangle', 0.2);
      tone(440, 120, 0.34, 'sawtooth', 0.12);
    },
    pickup(kind = 'hp') {
      if (kind === 'bolt') {
        [784, 988, 1175, 1568].forEach((n, i) => tone(n, n, 0.11, 'triangle', 0.18, i * 0.05));
      } else if (kind === 'weapon') {
        [587, 880, 1175].forEach((n, i) => tone(n, n, 0.09, 'sine', 0.16, i * 0.045));
      } else {
        [523, 659, 784].forEach((n, i) => tone(n, n, 0.09, 'triangle', 0.16, i * 0.045));
      }
    },
    door() {
      tone(150, 95, 0.11, 'square', 0.14);
      noise(0.08, 0.12, 180, 1200);
    },
    fireworkPop() {
      noise(0.18, 0.12, 700, 5200);
      tone(420 + Math.random() * 260, 160, 0.14, 'sine', 0.1);
    },
    orbTick(urgent = false) {
      tone(urgent ? 980 : 620, urgent ? 1120 : 660, 0.045, 'square', 0.09);
    },
    bossExplode() {
      for (let i = 0; i < 6; i++) {
        noise(0.28, 0.22, 120, 3200, i * 0.11);
        tone(220 - i * 18, 52, 0.26, 'sawtooth', 0.18, i * 0.11);
      }
    },
    chipUnlock() {
      [523, 659, 784, 1046, 1319, 1568].forEach((n, i) => tone(n, n, 0.16, 'triangle', 0.2, i * 0.07));
    },
    absorbTick(step = 0) {
      const f = 460 + Math.min(12, step) * 75;
      tone(f, f * 1.18, 0.08, 'triangle', 0.14);
      tone(f * 1.5, f * 1.65, 0.06, 'sine', 0.08, 0.015);
    },
    weaponGetFanfare() {
      const seq = [
        [523, 0.0, 0.14], [659, 0.11, 0.14], [784, 0.22, 0.14],
        [1046, 0.34, 0.22], [988, 0.52, 0.14], [1046, 0.66, 0.22],
        [1319, 0.86, 0.28], [1568, 1.12, 0.42]
      ];
      seq.forEach(([n, d, dur]) => {
        tone(n, n, dur, 'triangle', 0.21, d);
        tone(n / 2, n / 2, dur, 'square', 0.08, d);
      });
    },
    stageClear() {
      const seq = [
        [523, 0.0], [659, 0.11], [784, 0.22], [1046, 0.36],
        [784, 0.56], [1046, 0.68], [1319, 0.84], [1568, 1.08]
      ];
      seq.forEach(([n, d]) => {
        tone(n, n, 0.26, 'triangle', 0.2, d);
        tone(n / 2, n / 2, 0.28, 'square', 0.09, d);
      });
    }
  };

  // Heroic upbeat procedural chiptune tracks
  const TRACKS = {
    area1: {
      bpm: 146,
      bass: [110, 0, 110, 110, 130.8, 0, 146.8, 0, 164.8, 0, 146.8, 0, 130.8, 123.5, 110, 0],
      lead: [
        440, 0, 523.3, 659.3, 587.3, 0, 523.3, 440,
        392, 0, 440, 523.3, 493.9, 0, 392, 0,
        440, 0, 523.3, 659.3, 784, 0, 659.3, 587.3,
        659.3, 587.3, 523.3, 493.9, 440, 0, 0, 0
      ],
      arp: [220, 329.6, 440, 329.6]
    },
    area2: {
      bpm: 152,
      bass: [98, 98, 0, 98, 116.5, 0, 130.8, 0, 146.8, 146.8, 0, 130.8, 116.5, 0, 98, 87.3],
      lead: [
        392, 466.2, 587.3, 0, 523.3, 466.2, 392, 0,
        349.2, 392, 466.2, 0, 587.3, 0, 523.3, 0,
        392, 466.2, 587.3, 698.5, 659.3, 587.3, 523.3, 0,
        466.2, 0, 440, 0, 392, 0, 0, 0
      ],
      arp: [196, 293.7, 392, 233.1]
    },
    area3: {
      bpm: 158,
      bass: [130.8, 0, 130.8, 146.8, 164.8, 0, 196, 0, 174.6, 0, 164.8, 0, 146.8, 130.8, 110, 123.5],
      lead: [
        523.3, 659.3, 784, 0, 659.3, 784, 880, 0,
        784, 659.3, 587.3, 0, 523.3, 587.3, 659.3, 0,
        523.3, 659.3, 784, 1046.5, 987.8, 880, 784, 0,
        659.3, 0, 784, 0, 1046.5, 0, 0, 0
      ],
      arp: [261.6, 329.6, 392, 523.3]
    },
    boss: {
      bpm: 168,
      bass: [110, 110, 164.8, 110, 110, 110, 174.6, 110, 110, 110, 196, 110, 146.8, 130.8, 123.5, 110],
      lead: [
        440, 440, 523.3, 440, 659.3, 587.3, 523.3, 493.9,
        440, 0, 659.3, 0, 784, 740, 659.3, 587.3,
        440, 440, 523.3, 587.3, 659.3, 0, 880, 0,
        784, 659.3, 587.3, 523.3, 587.3, 523.3, 493.9, 440
      ],
      arp: [220, 329.6, 440, 523.3]
    }
  };

  function startMusic(trackName) {
    if (currentTrack === trackName && musicTimer) return;
    stopMusic();
    const tr = TRACKS[trackName];
    if (!tr) return;
    currentTrack = trackName;
    stepIdx = 0;
    const stepMs = (60 / tr.bpm / 2) * 1000; // eighth notes
    musicTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || muted) {
        stepIdx++;
        return;
      }
      const bi = stepIdx % tr.bass.length;
      const li = stepIdx % tr.lead.length;
      const ai = stepIdx % tr.arp.length;
      if (tr.bass[bi]) {
        tone(tr.bass[bi], tr.bass[bi] * 0.99, stepMs / 1000 * 0.85, 'triangle', 0.24, 0, musicGain);
      }
      if (tr.lead[li]) {
        tone(tr.lead[li], tr.lead[li], stepMs / 1000 * 0.88, 'square', 0.085, 0, musicGain);
      }
      if (stepIdx % 2 === 1 && tr.arp[ai]) {
        tone(tr.arp[ai], tr.arp[ai], stepMs / 1000 * 0.48, 'sine', 0.06, 0, musicGain);
      }
      // Subtle kick/snare pulse
      if (stepIdx % 4 === 0) {
        tone(125, 42, 0.08, 'sine', 0.26, 0, musicGain);
      } else if (stepIdx % 4 === 2) {
        const c = ctx;
        const t = c.currentTime;
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(190, t);
        o.frequency.exponentialRampToValueAtTime(90, t + 0.045);
        g.gain.setValueAtTime(0.06, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        o.connect(g);
        g.connect(musicGain);
        o.start(t);
        o.stop(t + 0.055);
      }
      stepIdx++;
    }, stepMs);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
    currentTrack = null;
  }

  return {
    ensure,
    setMuted,
    isMuted,
    toggleMute,
    sfx,
    startMusic,
    stopMusic
  };
})();
