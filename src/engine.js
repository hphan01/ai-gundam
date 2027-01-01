// Core 60fps 2D Side-Scroller Engine for Gundam: Dual Override
const Game = (() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // UI elements
  const titleScreen = document.getElementById('title-screen');
  const pauseScreen = document.getElementById('pause-screen');
  const clearScreen = document.getElementById('clear-screen');
  const gameoverScreen = document.getElementById('gameover-screen');
  const weaponGetScreen = document.getElementById('weapon-get-screen');
  const weaponGetGundamImg = document.getElementById('weapon-get-gundam');
  const hudButtons = document.getElementById('hud-buttons');
  const muteBtn = document.getElementById('mute-btn');
  const titleGundamImg = document.getElementById('title-gundam');
  const touchControlsEl = document.getElementById('touch-controls');
  const touchToggleBtn = document.getElementById('touch-toggle-btn');
  const touchDpadEl = document.getElementById('touch-dpad');
  const touchSlideBtn = document.getElementById('touch-slide');
  const touchFireBtn = document.getElementById('touch-fire');
  const touchSpecialBtn = document.getElementById('touch-special');
  const touchSpecialIcon = document.getElementById('touch-special-icon');
  const touchSpecialLabel = document.getElementById('touch-special-label');
  const touchOverrideBtn = document.getElementById('touch-override');
  const touchWeaponBtn = document.getElementById('touch-weapon');
  const touchWeaponLabel = document.getElementById('touch-weapon-label');
  const rotateOverlayEl = document.getElementById('rotate-overlay');
  const rotateLockBtn = document.getElementById('rotate-lock-btn');
  const rotateHintEl = document.getElementById('rotate-hint');
  const rotateDismissBtn = document.getElementById('rotate-dismiss-btn');

  // High-level state
  let mode = 'title'; // title | playing | paused | clear | gameover
  let selectedChipId = 'attack';
  let stage = null;
  let player = null;
  let enemies = [];
  let projectiles = [];
  let particles = [];
  let blasts = [];
  let shockwaves = [];
  let debris = [];
  let popups = [];
  let pickups = [];
  let bolts = [];
  let timedOrbs = [];
  let bgFireworks = [];
  let boss = null;
  let activeBossBanner = null;
  let areaBanner = null;
  let currentAreaId = 1;

  // Progress / scoring
  let camX = 0;
  let worldTime = 0;
  let runTime = 0;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let comboTimer = 0;
  let damageTaken = 0;
  let retries = 0;
  let boltsFound = 0;
  let collectedBoltIds = new Set();
  let unlockedAstro = false;
  let awakenedUnlocked = false;
  let lastCheckpoint = { x: 110, y: FLOOR_Y - 10, area: 1 };
  let defeatedBosses = new Set();

  // Juice
  let hitstop = 0;
  let shake = 0;
  let flashAlpha = 0;
  let flashColor = '#ffffff';
  let slowMo = 0;
  let victoryTimer = 0;
  let deathSeqTimer = 0;
  let deathSeqStep = 0;
  let absorbSeq = null;
  let fireworkSpawnTimer = 0;
  let superCutIn = null;
  let fpsDisplay = 60;
  let fpsFrames = 0;
  let fpsAccum = 0;

  // Input state
  const keys = {};
  const mouse = { left: false, right: false, x: GAME_W * 0.65, y: GAME_H * 0.5, moved: false };
  let jumpBuffer = 0;
  let prevJumpHeld = false;
  let leftPressedAt = 0;

  // Touch / iPad & iPhone state
  const isTouchDevice = Boolean(
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    ('ontouchstart' in window) ||
    (navigator.maxTouchPoints > 0)
  );
  const isMobileContext = isTouchDevice || /Mobi|Android|iPhone|iPad|iPod|Silk|Kindle/i.test(navigator.userAgent || '');
  let touchEnabled = isTouchDevice;
  let portraitDismissed = false;
  const dpadState = { left: false, right: false, up: false, down: false };
  let touchActionMode = 'fire'; // 'fire' | 'special'
  let canvasAimTouchId = null;
  let touchSpecialHold = false;

  function setTouchActionMode(nextMode) {
    if (nextMode !== 'fire' && nextMode !== 'special') return;
    if (touchActionMode === nextMode) return;
    touchActionMode = nextMode;

    // Cleanly hand off if player switches toggle while already holding the aim area
    if (canvasAimTouchId !== null && mode === 'playing') {
      if (nextMode === 'special') {
        if (mouse.left) {
          mouse.left = false;
          AudioSys.sfx.chargeStop();
          if (player) { player.chargeTime = 0; player.chargeTier = 0; }
        }
        touchSpecialHold = true;
        triggerSpecial();
      } else {
        touchSpecialHold = false;
        if (!mouse.left) {
          mouse.left = true;
          onLeftDown();
        }
      }
    }
    syncTouchActionState();
  }

  function touchControlsVisible() {
    return mode === 'playing' && touchEnabled;
  }

  function syncTouchControlsVisibility() {
    if (!touchControlsEl) return;
    const show = touchControlsVisible();
    touchControlsEl.classList.toggle('hidden', !show);
    if (touchToggleBtn) {
      touchToggleBtn.classList.toggle('hidden', !isTouchDevice);
      touchToggleBtn.style.opacity = touchEnabled ? '1' : '0.45';
    }
    if (!show) clearTouchInputs();
    else syncTouchActionState();
  }

  function isPortraitMobileViewport() {
    const portrait = window.innerHeight > window.innerWidth;
    if (!portrait) return false;
    return isMobileContext || window.innerWidth <= 900;
  }

  function syncOrientationPrompt() {
    const showPortrait = isPortraitMobileViewport();
    if (!showPortrait) {
      if (rotateOverlayEl) rotateOverlayEl.classList.add('hidden');
      if (rotateHintEl) rotateHintEl.classList.add('hidden');
      return;
    }
    if (!portraitDismissed && mode === 'playing') {
      clearAllInputs();
    }
    if (rotateOverlayEl) rotateOverlayEl.classList.toggle('hidden', portraitDismissed);
    if (rotateHintEl) rotateHintEl.classList.toggle('hidden', !portraitDismissed);
  }

  async function tryForceLandscape() {
    let locked = false;
    try {
      const rootEl = document.documentElement;
      if (rootEl && !document.fullscreenElement) {
        const reqFs = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen;
        if (typeof reqFs === 'function') {
          await reqFs.call(rootEl);
        }
      }
    } catch (_) {
      // Fullscreen may be blocked in iframes or unsupported on iOS Safari
    }
    try {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        await screen.orientation.lock('landscape');
        locked = true;
      }
    } catch (_) {
      // Orientation lock unsupported; visual rotate prompt stays active
    }
    syncOrientationPrompt();
    return locked;
  }

  function clearTouchInputs() {
    dpadState.left = false;
    dpadState.right = false;
    dpadState.up = false;
    dpadState.down = false;
    keys['ArrowLeft'] = false;
    keys['ArrowRight'] = false;
    keys['ArrowDown'] = false;
    keys['Space'] = false;
    touchSpecialHold = false;
    canvasAimTouchId = null;
    if (mouse.left) {
      mouse.left = false;
    }
    if (touchDpadEl) {
      touchDpadEl.querySelectorAll('.dpad-btn').forEach(b => b.classList.remove('pressed'));
    }
    [touchSlideBtn, touchFireBtn, touchSpecialBtn, touchOverrideBtn, touchWeaponBtn].forEach(b => {
      if (b) b.classList.remove('pressed');
    });
  }

  function clearAllInputs() {
    for (const k in keys) keys[k] = false;
    clearTouchInputs();
    AudioSys.sfx.chargeStop();
  }

  function syncTouchActionState() {
    if (!touchControlsEl) return;
    if (touchFireBtn) {
      const active = touchActionMode === 'fire';
      touchFireBtn.classList.toggle('selected', active);
      touchFireBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (touchSpecialBtn) {
      const active = touchActionMode === 'special';
      const isAstro = Boolean(player && player.weaponIdx === 1 && unlockedAstro);
      touchSpecialBtn.classList.toggle('selected', active);
      touchSpecialBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
      touchSpecialBtn.classList.toggle('astro', isAstro);
      if (touchSpecialIcon) touchSpecialIcon.textContent = isAstro ? '☄' : '⚔';
      if (touchSpecialLabel) touchSpecialLabel.textContent = isAstro ? 'COMET' : 'SLASH';
    }
    if (!player || !touchControlsVisible()) return;
    if (touchOverrideBtn) {
      const ready = !player.overrideActive && player.overrideGauge >= 30;
      touchOverrideBtn.classList.toggle('ready', ready);
      touchOverrideBtn.classList.toggle('active', player.overrideActive);
    }
    if (touchWeaponBtn) {
      touchWeaponBtn.classList.toggle('hidden', !unlockedAstro);
      if (touchWeaponLabel) {
        touchWeaponLabel.textContent = player.weaponIdx === 1 ? 'COMET' : 'KATANA';
      }
    }
  }

  function init() {
    const assets = window.GAME_ASSETS || {};
    if (titleGundamImg && assets.hero) {
      titleGundamImg.src = assets.hero;
    }
    Renderer.initAssets(assets);
    seedFireworks(6);
    bindEvents();
    syncTouchControlsVisibility();
    syncOrientationPrompt();
    requestAnimationFrame(loop);
  }

  function seedFireworks(n) {
    bgFireworks = [];
    for (let i = 0; i < n; i++) {
      spawnBgFirework(Math.random() * 1.1);
    }
  }

  function spawnBgFirework(startAge = 0) {
    const colors = ['#ffd166', '#ff5964', '#58f5cb', '#7cc7ff', '#ff9f1c'];
    bgFireworks.push({
      x: 110 + Math.random() * (GAME_W - 220),
      y: 75 + Math.random() * 240,
      age: startAge,
      life: 1.25 + Math.random() * 0.65,
      speed: 75 + Math.random() * 65,
      rays: 10 + Math.floor(Math.random() * 8),
      rot: Math.random() * Math.PI,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }

  function resetStage(isFullReset = true) {
    const chip = CHIPS[selectedChipId];
    stage = createStageData();
    enemies = stage.enemies.map((def, i) => makeEnemy(def, i));
    projectiles = [];
    particles = [];
    blasts = [];
    shockwaves = [];
    debris = [];
    popups = [];
    pickups = stage.pickups.map(p => ({ ...p, taken: false }));
    timedOrbs = stage.timedOrbs.map(o => ({ ...o, state: 'idle', timer: 0 }));
    boss = null;
    activeBossBanner = null;
    hitstop = 0;
    shake = 0;
    flashAlpha = 0;
    slowMo = 0;
    victoryTimer = 0;
    deathSeqTimer = 0;
    deathSeqStep = 0;
    absorbSeq = null;
    if (weaponGetScreen) weaponGetScreen.classList.add('hidden');
    superCutIn = null;

    if (isFullReset) {
      runTime = 0;
      score = 0;
      combo = 0;
      maxCombo = 0;
      comboTimer = 0;
      damageTaken = 0;
      retries = 0;
      boltsFound = 0;
      collectedBoltIds = new Set();
      unlockedAstro = false;
      awakenedUnlocked = false;
      defeatedBosses = new Set();
      lastCheckpoint = { x: 120, y: FLOOR_Y, area: 1 };
    } else {
      // Keep defeated bosses & collected bolts at checkpoint!
      if (defeatedBosses.has('astro')) {
        stage.gates = stage.gates.filter(g => g.id !== 'astro_in' && g.id !== 'astro_out');
      }
      if (defeatedBosses.has('twinkle')) {
        stage.gates = stage.gates.filter(g => g.id !== 'twinkle_in');
      }
    }
    bolts = stage.bolts.map(b => ({ ...b, taken: collectedBoltIds.has(b.id) }));

    player = {
      x: lastCheckpoint.x,
      y: lastCheckpoint.y,
      vx: 0,
      vy: 0,
      w: 44,
      h: 74,
      dir: 1,
      grounded: false,
      coyote: 0,
      crouching: false,
      sliding: false,
      slideTimer: 0,
      slideCd: 0,
      hp: chip.maxHp,
      maxHp: chip.maxHp,
      weaponEnergy: 100,
      maxWeaponEnergy: 100,
      weaponIdx: 0,
      overrideGauge: 100, // Start ready so player can immediately test OVERRIDE!
      overrideActive: false,
      burnoutTimer: 0,
      chargeTime: 0,
      chargeTier: 0,
      autoCharging: false,
      shootCd: 0,
      burstQueue: 0,
      burstTimer: 0,
      specialCd: 0,
      slashTimer: 0,
      slashMax: 0.24,
      slashFlipY: 1,
      slashPowered: false,
      slashHitSet: null,
      muzzleTimer: 0,
      shootPoseTimer: 0,
      recoil: 0,
      invuln: 0.6,
      hitFlash: 0,
      shieldActive: chip.shieldCd > 0,
      shieldTimer: 0,
      eTankReady: chip.eTank,
      animTime: 0,
      trails: [],
      onMover: null,
      onOrb: null,
      smokeTimer: 0,
      aimAngle: 0,
      slashAngle: 0,
      hoverFuel: awakenedUnlocked ? 135 : 100,
      hoverMax: awakenedUnlocked ? 135 : 100,
      hovering: false,
      airTime: 0,
      awakened: awakenedUnlocked,
      dyingTimer: 0,
      dead: false
    };

    currentAreaId = lastCheckpoint.area;
    camX = Math.max(0, Math.min(stage.worldW - GAME_W, player.x - GAME_W * 0.32));
    showAreaBanner(stage.areas[currentAreaId - 1].name);
    AudioSys.startMusic(stage.areas[currentAreaId - 1].music);
  }

  function makeEnemy(def, idx) {
    const base = {
      id: idx,
      type: def.type,
      x: def.x,
      baseX: def.x,
      y: def.y,
      vx: 0,
      vy: 0,
      dir: -1,
      seed: idx * 1.7 + 0.3,
      hitFlash: 0,
      dead: false,
      timer: 0.8 + (idx % 3) * 0.4,
      state: 'idle',
      grounded: true,
      shieldBroken: false,
      boltDrop: def.boltDrop || false
    };
    if (def.type === 'drone') {
      base.hp = 28; base.maxHp = 28; base.w = 112; base.h = 118; base.baseY = def.y; base.score = 180;
    } else if (def.type === 'met') {
      base.hp = 32; base.maxHp = 32; base.w = 114; base.h = 124; base.score = 240;
    } else if (def.type === 'shield') {
      base.hp = 76; base.maxHp = 76; base.w = 128; base.h = 152; base.score = 420;
    } else if (def.type === 'hopper') {
      base.hp = 36; base.maxHp = 36; base.w = 116; base.h = 124; base.score = 260;
    } else if (def.type === 'turret') {
      base.hp = 40; base.maxHp = 40; base.w = 104; base.h = 104; base.score = 270;
    } else if (def.type === 'antiEddie') {
      base.hp = 36; base.maxHp = 36; base.w = 118; base.h = 132; base.score = 700; base.dir = 1;
    }
    return base;
  }

  function showAreaBanner(text) {
    areaBanner = { text, timer: 2.6, max: 2.6 };
  }

  function addPopup(x, y, text, color = '#ffd166', size = 18) {
    popups.push({ x, y, text, color, size, life: 0.95, age: 0, vy: -52 });
  }

  function addParticles(x, y, count, color, speed = 220, size = 5, life = 0.45, grav = 420) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (grav > 0 ? 40 : 0),
        size: size * (0.55 + Math.random() * 0.75),
        color,
        life: life * (0.6 + Math.random() * 0.65),
        age: 0,
        grav
      });
    }
  }

  function addBurst(x, y, colors, count = 18, speed = 300) {
    for (let i = 0; i < count; i++) {
      const col = colors[i % colors.length];
      addParticles(x, y, 1, col, speed, 6, 0.55, 220);
    }
  }

  function spawnMechExplosion(x, y, scale = 1, _shardColors = null) {
    // 1. Instant blinding detonation flash core
    blasts.push({ x, y, r0: 14 * scale, r1: 112 * scale, age: 0, life: 0.16, smoke: false, flash: true });

    // 2. Classic billowing cauliflower bomb fireball (tight overlapping fiery lobes)
    blasts.push({ x, y, r0: 12 * scale, r1: 82 * scale, age: 0, life: 0.46, smoke: false });
    const subCount = Math.round(5 * scale + 3);
    for (let i = 0; i < subCount; i++) {
      const a = (i / subCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const dist = (14 + Math.random() * 30) * scale;
      blasts.push({
        x: x + Math.cos(a) * dist,
        y: y + Math.sin(a) * dist - 4 * scale,
        r0: 10 * scale,
        r1: (44 + Math.random() * 26) * scale,
        age: -0.025 * (i % 4),
        life: 0.42 + Math.random() * 0.24,
        smoke: false
      });
    }

    // 3. Heavy rising charcoal/soot bomb smoke plume
    const smokeCount = Math.round(7 * scale + 4);
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = (8 + Math.random() * 38) * scale;
      blasts.push({
        x: x + Math.cos(a) * dist,
        y: y + Math.sin(a) * dist - (6 + Math.random() * 14) * scale,
        r0: 16 * scale,
        r1: (54 + Math.random() * 38) * scale,
        age: -0.07 - Math.random() * 0.14,
        life: 0.9 + Math.random() * 0.65,
        smoke: true
      });
    }

    // 4. Crisp pressure shockwave rings
    shockwaves.push({ x, y, r0: 14 * scale, r1: 126 * scale, age: 0, life: 0.28, color: '#fff3c8', lw: 8 * scale });
    shockwaves.push({ x, y, r0: 10 * scale, r1: 164 * scale, age: 0.02, life: 0.42, color: 'rgba(255, 138, 42, 0.85)', lw: 4 * scale });

    // 5. Fast incandescent orange-white spark streaks (replaces colorful confetti shards/dots!)
    const sparkCount = Math.round(14 * scale + 6);
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (260 + Math.random() * 440) * Math.sqrt(scale);
      const col = i % 3 === 0 ? '#fff6cf' : (i % 3 === 1 ? '#ffbe3d' : '#ff6a14');
      particles.push({
        x: x + Math.cos(a) * 10 * scale,
        y: y + Math.sin(a) * 10 * scale,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 45 * Math.sqrt(scale),
        size: 2.2 + Math.random() * 1.6,
        len: (12 + Math.random() * 18) * Math.min(1.4, Math.max(0.8, scale)),
        color: col,
        life: 0.22 + Math.random() * 0.24,
        age: 0,
        grav: 360,
        drag: 3.4,
        streak: true
      });
    }

    // 6. Subtle charred soot cinders (dark charcoal only, never bright colored squares)
    const cinderCount = Math.round(3 * scale + 2);
    for (let i = 0; i < cinderCount; i++) {
      const a = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const sp = (140 + Math.random() * 220) * Math.sqrt(scale);
      debris.push({
        x: x + (Math.random() - 0.5) * 18 * scale,
        y: y + (Math.random() - 0.5) * 18 * scale,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 80 * Math.sqrt(scale),
        w: 4.5 + Math.random() * 4,
        h: 3.5 + Math.random() * 3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        color: i % 2 === 0 ? '#2b2522' : '#423934',
        hot: true,
        bounces: 0,
        life: 0.55 + Math.random() * 0.35,
        age: 0
      });
    }
  }

  function startGame() {
    AudioSys.ensure();
    if (isMobileContext) tryForceLandscape();
    titleScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    clearScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    if (weaponGetScreen) weaponGetScreen.classList.add('hidden');
    hudButtons.classList.remove('hidden');
    mode = 'playing';
    clearAllInputs();
    syncTouchControlsVisibility();
    syncOrientationPrompt();
    resetStage(true);
  }

  function restartFromCheckpoint() {
    AudioSys.ensure();
    gameoverScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    if (weaponGetScreen) weaponGetScreen.classList.add('hidden');
    mode = 'playing';
    retries++;
    clearAllInputs();
    syncTouchControlsVisibility();
    resetStage(false);
  }

  function togglePause() {
    if (mode === 'playing') {
      mode = 'paused';
      clearAllInputs();
      pauseScreen.classList.remove('hidden');
      syncTouchControlsVisibility();
    } else if (mode === 'paused') {
      mode = 'playing';
      pauseScreen.classList.add('hidden');
      syncTouchControlsVisibility();
    }
  }

  function returnToTitle() {
    clearAllInputs();
    AudioSys.stopMusic();
    mode = 'title';
    titleScreen.classList.remove('hidden');
    pauseScreen.classList.add('hidden');
    clearScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    if (weaponGetScreen) weaponGetScreen.classList.add('hidden');
    hudButtons.classList.add('hidden');
    syncTouchControlsVisibility();
  }

  function showWeaponGetScreen() {
    mode = 'weaponGet';
    clearAllInputs();
    syncTouchControlsVisibility();
    AudioSys.sfx.weaponGetFanfare();
    if (weaponGetGundamImg && window.GAME_ASSETS) {
      weaponGetGundamImg.src = (player && player.awakened && window.GAME_ASSETS.heroAwakened)
        ? window.GAME_ASSETS.heroAwakened
        : window.GAME_ASSETS.hero;
    }
    if (weaponGetScreen) weaponGetScreen.classList.remove('hidden');
  }

  function closeWeaponGetScreen(equipComet = true) {
    if (mode !== 'weaponGet') return;
    if (weaponGetScreen) weaponGetScreen.classList.add('hidden');
    mode = 'playing';
    clearAllInputs();
    syncTouchControlsVisibility();
    if (equipComet) {
      switchWeapon(1);
      if (touchEnabled) setTouchActionMode('special');
      addPopup(player.x, player.y - 120, 'GET EQUIPPED WITH ZAKU COMET!', '#ff758f', 21);
    } else {
      switchWeapon(0);
      addPopup(player.x, player.y - 120, 'ZAKU COMET READY [Q / 2]', '#ffd166', 20);
    }
    AudioSys.startMusic(stage.areas[0].music);
  }

  function selectChip(id) {
    if (!CHIPS[id]) return;
    selectedChipId = id;
    document.querySelectorAll('.chip-card').forEach(el => {
      el.classList.toggle('active', el.dataset.chip === id);
    });
    AudioSys.ensure();
    AudioSys.sfx.pickup('weapon');
  }

  function bindEvents() {
    // Chip cards
    document.querySelectorAll('.chip-card').forEach(el => {
      el.addEventListener('click', () => selectChip(el.dataset.chip));
    });

    document.getElementById('play-btn').addEventListener('click', startGame);
    document.getElementById('resume-btn').addEventListener('click', togglePause);
    document.getElementById('pause-restart-btn').addEventListener('click', () => startGame());
    document.getElementById('pause-title-btn').addEventListener('click', returnToTitle);
    document.getElementById('retry-cp-btn').addEventListener('click', restartFromCheckpoint);
    document.getElementById('retry-full-btn').addEventListener('click', startGame);
    document.getElementById('clear-replay-btn').addEventListener('click', startGame);
    document.getElementById('clear-title-btn').addEventListener('click', returnToTitle);
    const wgEquipBtn = document.getElementById('weapon-get-equip-btn');
    const wgKeepBtn = document.getElementById('weapon-get-keep-btn');
    if (wgEquipBtn) wgEquipBtn.addEventListener('click', () => closeWeaponGetScreen(true));
    if (wgKeepBtn) wgKeepBtn.addEventListener('click', () => closeWeaponGetScreen(false));

    if (touchToggleBtn) {
      touchToggleBtn.addEventListener('click', () => {
        touchEnabled = !touchEnabled;
        syncTouchControlsVisibility();
      });
    }
    if (rotateLockBtn) {
      rotateLockBtn.addEventListener('click', () => {
        AudioSys.ensure();
        tryForceLandscape();
      });
    }
    if (rotateDismissBtn) {
      rotateDismissBtn.addEventListener('click', () => {
        portraitDismissed = true;
        syncOrientationPrompt();
      });
    }
    if (rotateHintEl) {
      rotateHintEl.addEventListener('click', async () => {
        AudioSys.ensure();
        const locked = await tryForceLandscape();
        if (!locked && isPortraitMobileViewport()) {
          portraitDismissed = false;
          syncOrientationPrompt();
        }
      });
    }
    window.addEventListener('resize', syncOrientationPrompt);
    window.addEventListener('orientationchange', syncOrientationPrompt);
    if (screen.orientation && typeof screen.orientation.addEventListener === 'function') {
      screen.orientation.addEventListener('change', syncOrientationPrompt);
    }
    muteBtn.addEventListener('click', () => {
      const m = AudioSys.toggleMute();
      muteBtn.textContent = m ? '🔇' : '🔊';
    });
    document.getElementById('restart-btn').addEventListener('click', () => {
      if (mode === 'playing' || mode === 'paused') startGame();
    });
    document.getElementById('pause-btn').addEventListener('click', togglePause);

    window.addEventListener('keydown', (e) => {
      const k = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) {
        e.preventDefault();
      }
      if (k === 'KeyM') {
        const m = AudioSys.toggleMute();
        muteBtn.textContent = m ? '🔇' : '🔊';
        return;
      }
      if (k === 'KeyP' || k === 'Escape') {
        if (mode === 'playing' || mode === 'paused') togglePause();
        return;
      }
      if (k === 'KeyR' && mode === 'playing') {
        startGame();
        return;
      }
      if (mode !== 'playing') {
        if (k === 'Enter' || k === 'Space') {
          if (mode === 'title') startGame();
          else if (mode === 'weaponGet') closeWeaponGetScreen(true);
        }
        return;
      }
      keys[k] = true;

      if (k === 'KeyW' || k === 'Space' || k === 'ArrowUp') {
        jumpBuffer = 0.13;
      }
      if (k === 'ShiftLeft' || k === 'ShiftRight' || k === 'KeyC') {
        trySlide();
      }
      if (k === 'KeyE' || k === 'KeyF') {
        tryActivateOverride();
      }
      if (k === 'Digit1') {
        switchWeapon(0);
      }
      if (k === 'Digit2') {
        switchWeapon(1);
      }
      if (k === 'KeyQ') {
        switchWeapon(unlockedAstro ? (player.weaponIdx === 0 ? 1 : 0) : 0);
      }
      if (k === 'KeyJ') {
        if (!mouse.left) {
          mouse.left = true;
          onLeftDown();
        }
      }
      if (k === 'KeyK') {
        triggerSpecial();
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.code;
      keys[k] = false;
      if (k === 'KeyJ' && mouse.left) {
        mouse.left = false;
        onLeftUp();
      }
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * GAME_W;
      mouse.y = ((e.clientY - rect.top) / rect.height) * GAME_H;
      mouse.moved = true;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (mode !== 'playing') return;
      AudioSys.ensure();
      const rect = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * GAME_W;
      mouse.y = ((e.clientY - rect.top) / rect.height) * GAME_H;
      mouse.moved = true;

      if (e.button === 0) {
        // Face cursor side on click for intuitive WASD + mouse play!
        faceMouseSide();
        mouse.left = true;
        onLeftDown();
      } else if (e.button === 2) {
        faceMouseSide();
        triggerSpecial();
      } else if (e.button === 1) {
        e.preventDefault();
        tryActivateOverride();
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && mouse.left) {
        mouse.left = false;
        if (mode === 'playing') onLeftUp();
      }
    });

    canvas.addEventListener('wheel', (e) => {
      if (mode !== 'playing' || !unlockedAstro) return;
      e.preventDefault();
      switchWeapon(player.weaponIdx === 0 ? 1 : 0);
    }, { passive: false });

    window.addEventListener('blur', clearAllInputs);
    window.addEventListener('pagehide', clearAllInputs);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearAllInputs();
    });

    // Prevent iOS Safari pinch-zoom gesture
    document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('touchstart', () => { AudioSys.ensure(); }, { passive: true });

    // Multi-touch 4-Way D-Pad (Left / Right / Up=Jump+Hover / Down=Crouch+Drop)
    if (touchDpadEl) {
      const dpadUpBtn = touchDpadEl.querySelector('.dpad-up');
      const dpadLeftBtn = touchDpadEl.querySelector('.dpad-left');
      const dpadRightBtn = touchDpadEl.querySelector('.dpad-right');
      const dpadDownBtn = touchDpadEl.querySelector('.dpad-down');

      const applyDpadTouches = (touchList) => {
        let l = false, r = false, u = false, d = false;
        const pad = 12;
        const uRect = dpadUpBtn.getBoundingClientRect();
        const lRect = dpadLeftBtn.getBoundingClientRect();
        const rRect = dpadRightBtn.getBoundingClientRect();
        const dRect = dpadDownBtn.getBoundingClientRect();
        const dpadRect = touchDpadEl.getBoundingClientRect();
        const cx = dpadRect.left + dpadRect.width * 0.5;
        const cy = dpadRect.top + dpadRect.height * 0.5;

        for (let i = 0; i < touchList.length; i++) {
          const t = touchList[i];
          const x = t.clientX, y = t.clientY;
          if (x < dpadRect.left - 34 || x > dpadRect.right + 34 || y < dpadRect.top - 34 || y > dpadRect.bottom + 34) {
            continue;
          }
          const inUp = x >= uRect.left - pad && x <= uRect.right + pad && y >= uRect.top - pad && y <= uRect.bottom + pad;
          const inLeft = x >= lRect.left - pad && x <= lRect.right + pad && y >= lRect.top - pad && y <= lRect.bottom + pad;
          const inRight = x >= rRect.left - pad && x <= rRect.right + pad && y >= rRect.top - pad && y <= rRect.bottom + pad;
          const inDown = x >= dRect.left - pad && x <= dRect.right + pad && y >= dRect.top - pad && y <= dRect.bottom + pad;
          if (inUp) u = true;
          if (inLeft) l = true;
          if (inRight) r = true;
          if (inDown) d = true;
          // Allow sliding seamlessly through diagonal zones (e.g., Up+Right jump)
          if (!inUp && !inLeft && !inRight && !inDown) {
            if (y < cy - 10) u = true;
            else if (y > cy + 16) d = true;
            if (x < cx - 10) l = true;
            else if (x > cx + 10) r = true;
          }
        }

        // Trigger jump buffer on fresh press of UP!
        if (u && !dpadState.up) {
          jumpBuffer = 0.13;
        }
        dpadState.up = u;
        dpadState.left = l;
        dpadState.right = r;
        dpadState.down = d;
        keys['Space'] = u; // Holding UP in mid-air activates thruster hover-boost!
        keys['ArrowLeft'] = l;
        keys['ArrowRight'] = r;
        keys['ArrowDown'] = d;
        dpadUpBtn.classList.toggle('pressed', u);
        dpadLeftBtn.classList.toggle('pressed', l);
        dpadRightBtn.classList.toggle('pressed', r);
        dpadDownBtn.classList.toggle('pressed', d);
        if ((l || r) && canvasAimTouchId === null) {
          mouse.moved = false;
        }
      };

      const onDpadTouch = (e) => {
        if (mode !== 'playing') return;
        e.preventDefault();
        AudioSys.ensure();
        applyDpadTouches(e.touches);
      };
      touchDpadEl.addEventListener('touchstart', onDpadTouch, { passive: false });
      touchDpadEl.addEventListener('touchmove', onDpadTouch, { passive: false });
      touchDpadEl.addEventListener('touchend', onDpadTouch, { passive: false });
      touchDpadEl.addEventListener('touchcancel', onDpadTouch, { passive: false });
    }

    // Right-hand SLIDE button
    if (touchSlideBtn) {
      touchSlideBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (mode !== 'playing') return;
        AudioSys.ensure();
        touchSlideBtn.classList.add('pressed');
        trySlide();
      }, { passive: false });
      const endSlide = (e) => { e.preventDefault(); touchSlideBtn.classList.remove('pressed'); };
      touchSlideBtn.addEventListener('touchend', endSlide, { passive: false });
      touchSlideBtn.addEventListener('touchcancel', endSlide, { passive: false });
    }

    // Right-hand FIRE toggle button (arms Fire/Charge when holding the aim area)
    if (touchFireBtn) {
      touchFireBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (mode !== 'playing') return;
        AudioSys.ensure();
        touchFireBtn.classList.add('pressed');
        setTouchActionMode('fire');
      }, { passive: false });
      const endFire = (e) => { e.preventDefault(); touchFireBtn.classList.remove('pressed'); };
      touchFireBtn.addEventListener('touchend', endFire, { passive: false });
      touchFireBtn.addEventListener('touchcancel', endFire, { passive: false });
    }

    // Right-hand SLASH / COMET toggle button (arms Special when holding the aim area)
    if (touchSpecialBtn) {
      touchSpecialBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (mode !== 'playing') return;
        AudioSys.ensure();
        touchSpecialBtn.classList.add('pressed');
        setTouchActionMode('special');
      }, { passive: false });
      const endSpec = (e) => { e.preventDefault(); touchSpecialBtn.classList.remove('pressed'); };
      touchSpecialBtn.addEventListener('touchend', endSpec, { passive: false });
      touchSpecialBtn.addEventListener('touchcancel', endSpec, { passive: false });
    }

    // Right-hand OVERRIDE button
    if (touchOverrideBtn) {
      touchOverrideBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (mode !== 'playing') return;
        AudioSys.ensure();
        touchOverrideBtn.classList.add('pressed');
        tryActivateOverride();
      }, { passive: false });
      const endOv = (e) => { e.preventDefault(); touchOverrideBtn.classList.remove('pressed'); };
      touchOverrideBtn.addEventListener('touchend', endOv, { passive: false });
      touchOverrideBtn.addEventListener('touchcancel', endOv, { passive: false });
    }

    // Special weapon switch pill (Katana Wave ↔ Zaku Comet once unlocked)
    if (touchWeaponBtn) {
      touchWeaponBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (mode !== 'playing' || !unlockedAstro) return;
        AudioSys.ensure();
        touchWeaponBtn.classList.add('pressed');
        switchWeapon(player.weaponIdx === 0 ? 1 : 0);
        setTouchActionMode('special');
      }, { passive: false });
      const endWpn = (e) => { e.preventDefault(); touchWeaponBtn.classList.remove('pressed'); };
      touchWeaponBtn.addEventListener('touchend', endWpn, { passive: false });
      touchWeaponBtn.addEventListener('touchcancel', endWpn, { passive: false });
    }

    // Holding / dragging on the aim area (arena canvas) fires the toggled action!
    const updateCanvasTouchAim = (t) => {
      const rect = canvas.getBoundingClientRect();
      let tx = ((t.clientX - rect.left) / rect.width) * GAME_W;
      let ty = ((t.clientY - rect.top) / rect.height) * GAME_H;

      // Gentle magnetic snap assist to nearby enemies/boss so touch aiming feels effortless!
      const snapRadius = 115;
      let bestSnap = snapRadius;
      const worldX = tx + camX;
      if (boss && boss.state !== 'dying' && boss.state !== 'transforming') {
        const bx = boss.x, by = boss.y - boss.h * 0.52;
        const d = Math.hypot(bx - worldX, by - ty);
        if (d < bestSnap) { bestSnap = d; tx = bx - camX; ty = by; }
      }
      for (const e of enemies) {
        if (e.dead) continue;
        const ex = e.x, ey = e.y - e.h * 0.5;
        const d = Math.hypot(ex - worldX, ey - ty);
        if (d < bestSnap) { bestSnap = d; tx = ex - camX; ty = ey; }
      }

      mouse.x = tx;
      mouse.y = ty;
      mouse.moved = true;
      faceMouseSide();
    };

    canvas.addEventListener('touchstart', (e) => {
      if (mode !== 'playing') return;
      e.preventDefault();
      AudioSys.ensure();
      if (canvasAimTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        canvasAimTouchId = t.identifier;
        updateCanvasTouchAim(t);
        if (touchActionMode === 'special') {
          touchSpecialHold = true;
          triggerSpecial();
        } else if (!mouse.left) {
          mouse.left = true;
          onLeftDown();
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      if (mode !== 'playing' || canvasAimTouchId === null) return;
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === canvasAimTouchId) {
          updateCanvasTouchAim(e.changedTouches[i]);
          break;
        }
      }
    }, { passive: false });

    const endCanvasAim = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === canvasAimTouchId) {
          canvasAimTouchId = null;
          touchSpecialHold = false;
          if (mouse.left) {
            mouse.left = false;
            if (mode === 'playing') onLeftUp();
          }
          break;
        }
      }
    };
    canvas.addEventListener('touchend', endCanvasAim, { passive: true });
    canvas.addEventListener('touchcancel', endCanvasAim, { passive: true });
  }

  function findAutoAimTarget(originX, originY) {
    if (!player || !touchControlsVisible() || mouse.moved || canvasAimTouchId !== null) return null;
    const maxRange = 860;
    let best = null;
    let bestScore = Infinity;

    const consider = (tx, ty, isBoss) => {
      const sx = tx - camX;
      if (sx < -60 || sx > GAME_W + 60 || ty < -40 || ty > GAME_H + 40) return;
      const dx = tx - originX;
      const dy = ty - originY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRange || dist < 12) return;
      const inFront = (dx * player.dir) >= -48;
      // Prefer boss, targets in front of the player, and closer distance
      const score = dist - (isBoss ? 190 : 0) - (inFront ? 150 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = { x: tx, y: ty, dist, isBoss };
      }
    };

    if (boss && boss.state !== 'dying' && boss.state !== 'transforming') {
      consider(boss.x, boss.y - boss.h * 0.52, true);
    }
    for (const e of enemies) {
      if (e.dead) continue;
      consider(e.x, e.y - e.h * 0.5, false);
    }
    return best;
  }

  function faceMouseSide() {
    if (!player) return;
    if (mouse.moved) {
      const screenX = player.x - camX;
      if (Math.abs(mouse.x - screenX) > 12) {
        player.dir = mouse.x >= screenX ? 1 : -1;
      }
      return;
    }
    const target = findAutoAimTarget(player.x, player.y - (player.sliding ? 26 : 38));
    if (target && Math.abs(target.x - player.x) > 10) {
      player.dir = target.x >= player.x ? 1 : -1;
    }
  }

  function getAimAngle(originX, originY) {
    if (!player) return 0;
    if (mouse.moved) {
      const worldMX = mouse.x + camX;
      const worldMY = mouse.y;
      const dx = worldMX - originX;
      const dy = worldMY - originY;
      if (Math.hypot(dx, dy) < 6) return player.dir > 0 ? 0 : Math.PI;
      return Math.atan2(dy, dx);
    }
    const target = findAutoAimTarget(originX, originY);
    if (target) {
      return Math.atan2(target.y - originY, target.x - originX);
    }
    return player.dir > 0 ? 0 : Math.PI;
  }

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function rectHitsSlashArc(rx, ry, rw, rh, cx, cy, reach, slashAng, halfArc) {
    const nx = Math.max(rx, Math.min(cx, rx + rw));
    const ny = Math.max(ry, Math.min(cy, ry + rh));
    const dx = nx - cx;
    const dy = ny - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > reach) return false;
    if (dist < 46) return true;
    const ang = Math.atan2(dy, dx);
    if (Math.abs(angleDiff(ang, slashAng)) <= halfArc) return true;
    // Also check center of rect so tall/wide bosses register intuitively
    const tx = (rx + rw * 0.5) - cx;
    const ty = (ry + rh * 0.5) - cy;
    const tDist = Math.hypot(tx, ty);
    return tDist <= reach + Math.min(rw, rh) * 0.3 && Math.abs(angleDiff(Math.atan2(ty, tx), slashAng)) <= halfArc;
  }

  function switchWeapon(idx) {
    if (idx === 1 && !unlockedAstro) {
      addPopup(player.x, player.y - 98, 'BEAT CHAR ZAKU', '#ffd166', 14);
      return;
    }
    if (player.weaponIdx !== idx) {
      player.weaponIdx = idx;
      AudioSys.sfx.pickup('weapon');
      addPopup(player.x, player.y - 102, WEAPONS[idx].short, WEAPONS[idx].color, 16);
    }
  }

  function trySlide() {
    if (!player || player.sliding || player.slideCd > 0) return;
    const chip = CHIPS[selectedChipId];
    player.sliding = true;
    player.slideTimer = 0.32;
    player.slideCd = 0.44;
    player.vx = player.dir * chip.slideSpeed * (player.overrideActive ? 1.12 : 1.0);
    AudioSys.sfx.slide();
    addParticles(player.x - player.dir * 20, player.y - 10, 8, '#a5f3fc', 160, 4, 0.25, 0);
  }

  function tryActivateOverride() {
    if (!player || player.overrideActive) return;
    if (player.burnoutTimer > 0) {
      addPopup(player.x, player.y - 98, 'COOLING...', '#94a3b8', 15);
      return;
    }
    if (player.overrideGauge < 30) {
      addPopup(player.x, player.y - 98, 'NEED 30%', '#ffd166', 15);
      return;
    }
    player.overrideActive = true;
    AudioSys.sfx.overrideOn();
    shake = Math.max(shake, 10);
    flashAlpha = 0.35;
    flashColor = '#ffd166';
    superCutIn = { kind: 'override', awakened: !!player.awakened, kicker: 'EX LIMITER SYSTEM // ACTIVE', title: player.awakened ? 'ASTRAY OVERRIDE!' : 'OVERRIDE RELEASE!', life: 0.92, age: 0 };
    hitstop = 0.14;
    addBurst(player.x, player.y - 44, ['#ffd166', '#ff4d6d', '#ffffff'], 28, 380);
    addPopup(player.x, player.y - 110, 'OVERRIDE!!', '#ffd166', 24);
  }

  function awakenPlayer() {
    if (!player || awakenedUnlocked) return;
    awakenedUnlocked = true;
    player.awakened = true;
    player.hoverMax = 135;
    player.hoverFuel = 135;
    player.hp = player.maxHp;
    player.weaponEnergy = player.maxWeaponEnergy;
    player.burnoutTimer = 0;
    player.overrideGauge = 100;
    player.invuln = Math.max(player.invuln, 1.4);

    AudioSys.sfx.overrideOn();
    AudioSys.sfx.chipUnlock();
    hitstop = 0.22;
    slowMo = 0.45;
    shake = Math.max(shake, 18);
    flashAlpha = 0.65;
    flashColor = '#ffe4e6';
    superCutIn = {
      kind: 'awakened',
      awakened: true,
      kicker: '6 BOLTS RESONANCE // EX AWAKENING',
      title: 'ASTRAY RED FRAME CUSTOM!',
      life: 1.45,
      age: 0
    };
    shockwaves.push({ x: player.x, y: player.y - 44, r0: 16, r1: 220, age: 0, life: 0.42, color: '#ff2b55', lw: 10 });
    shockwaves.push({ x: player.x, y: player.y - 44, r0: 10, r1: 165, age: 0.04, life: 0.36, color: '#10b981', lw: 6 });
    spawnMechExplosion(player.x, player.y - 44, 0.9);
    addPopup(player.x, player.y - 122, 'AWAKENED!! DUAL KATANA!', '#ff5964', 24);
  }

  function onLeftDown() {
    if (!player) return;
    leftPressedAt = worldTime;
    // Fire immediate crisp buster shot on press (classic Mega Man responsiveness!)
    fireBuster();
    AudioSys.sfx.chargeStart();
  }

  function onLeftUp() {
    if (!player) return;
    const tier = player.chargeTier;
    AudioSys.sfx.chargeStop();
    if (tier >= 1) {
      fireChargeShot(tier);
    }
    player.chargeTime = 0;
    player.chargeTier = 0;
    player.autoCharging = false;
  }

  function fireBuster() {
    if (!player || player.shootCd > 0) return;
    faceMouseSide();
    const speed = 940;
    const pivotX = player.x;
    const pivotY = player.y - (player.sliding ? 26 : 38);
    const ang = getAimAngle(pivotX, pivotY);
    player.aimAngle = ang;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);

    const spawnOne = () => {
      projectiles.push({
        owner: 'player',
        kind: 'buster',
        x: pivotX + cosA * 36,
        y: pivotY + sinA * 36,
        vx: cosA * speed,
        vy: sinA * speed,
        angle: ang,
        r: player.awakened ? 12 : 10,
        dmg: (player.overrideActive ? 12 : 10) + (player.awakened ? 3 : 0),
        override: player.overrideActive || player.awakened,
        pierce: false,
        guardBreak: false,
        life: 1.15
      });
      player.muzzleTimer = 0.08;
      player.shootPoseTimer = 0.14;
      player.recoil = 0.6;
      AudioSys.sfx.shoot(player.overrideActive);
    };

    spawnOne();
    if (player.overrideActive) {
      // Dual Override 3-round burst!
      player.burstQueue = 2;
      player.burstTimer = 0.075;
      player.overrideGauge = Math.max(0, player.overrideGauge - 3.2);
      player.shootCd = 0.2;
    } else {
      player.shootCd = 0.14;
    }
  }

  function fireChargeShot(tier) {
    faceMouseSide();
    const chip = CHIPS[selectedChipId];
    const pivotX = player.x;
    const pivotY = player.y - (player.sliding ? 26 : 38);
    const ang = getAimAngle(pivotX, pivotY);
    player.aimAngle = ang;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const sx = pivotX + cosA * 40;
    const sy = pivotY + sinA * 40;

    if (tier === 3) {
      // FINAL CHARGE SHOT! Consumes remaining Override gauge for massive beam blast!
      projectiles.push({
        owner: 'player',
        kind: 'finalCharge',
        x: sx + cosA * 34,
        y: sy + sinA * 34,
        vx: cosA * 1060,
        vy: sinA * 1060,
        angle: ang,
        r: 72,
        dmg: 175,
        pierce: true,
        guardBreak: true,
        hitSet: new Set(),
        life: 1.4
      });
      AudioSys.sfx.chargeShot(3);
      hitstop = 0.16;
      shake = 20;
      flashAlpha = 0.58;
      flashColor = '#ffe588';
      player.recoil = 1.6;
      player.vx -= cosA * 240;
      if (sinA > 0.35 && !player.grounded) {
        player.vy = Math.min(player.vy, -sinA * 240);
      }
      addBurst(sx, sy, ['#ffffff', '#ffd166', '#ff4d6d'], 28, 420);
      addPopup(player.x, player.y - 115, 'FINAL CHARGE!!', '#ffdf6b', 25);
      // Drain remaining Override gauge -> enter burnout cooldown!
      endOverride();
      return;
    }

    const spawnCharge = (offset = 0) => {
      const spd = tier === 2 ? 980 : 880;
      projectiles.push({
        owner: 'player',
        kind: tier === 2 ? 'charge2' : 'charge1',
        x: sx + cosA * offset,
        y: sy + sinA * offset,
        vx: cosA * spd,
        vy: sinA * spd,
        angle: ang,
        r: tier === 2 ? 36 : 19,
        dmg: tier === 2 ? 64 : 28,
        pierce: true,
        guardBreak: tier === 2,
        hitSet: new Set(),
        life: 1.3
      });
    };

    spawnCharge(0);
    if (tier === 2 && (chip.doubleCharge || player.overrideActive)) {
      // Dual Override Double Charge Shot!
      setTimeout(() => {
        if (player && mode === 'playing') {
          spawnCharge(12);
          AudioSys.sfx.chargeShot(1);
          player.recoil = 1.0;
        }
      }, 115);
    }

    AudioSys.sfx.chargeShot(tier);
    player.muzzleTimer = 0.14;
    player.shootPoseTimer = 0.18;
    player.recoil = tier === 2 ? 1.2 : 0.8;
    if (tier === 2) {
      shake = Math.max(shake, 9);
      hitstop = 0.045;
      addBurst(sx, sy, ['#ffd166', '#2be0a6', '#ffffff'], 16, 260);
    }
    if (player.overrideActive) {
      player.overrideGauge = Math.max(0, player.overrideGauge - (tier === 2 ? 14 : 7));
    }
  }

  function triggerSpecial() {
    if (!player || player.specialCd > 0) return;
    faceMouseSide();
    const wpn = WEAPONS[player.weaponIdx];
    const powered = player.overrideActive;

    // Free weapon energy during Override!
    if (!powered && player.weaponEnergy < wpn.cost) {
      addPopup(player.x, player.y - 98, 'LOW ENERGY', '#f87171', 14);
      return;
    }
    if (!powered) {
      player.weaponEnergy = Math.max(0, player.weaponEnergy - wpn.cost);
    } else {
      player.overrideGauge = Math.max(0, player.overrideGauge - 10);
    }

    const originY = player.y - 44;
    const ang = getAimAngle(player.x, originY);
    player.aimAngle = ang;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);

    if (wpn.id === 'katana') {
      const chip = CHIPS[selectedChipId];
      const aw = !!player.awakened;
      player.slashTimer = 0.24;
      player.slashMax = 0.24;
      player.slashFlipY = (player.slashFlipY || 1) * -1;
      player.slashPowered = powered || aw;
      player.slashAngle = ang;
      player.slashHitSet = new Set();
      player.specialCd = aw ? 0.26 : 0.34;
      // Snappy directional iai lunge toward the cursor
      player.vx = cosA * (powered ? 310 : (aw ? 265 : 210));
      if (sinA < -0.35 && !player.grounded) {
        player.vy = Math.min(player.vy, sinA * (powered ? 260 : (aw ? 225 : 190)));
      }
      AudioSys.sfx.katana(powered || aw);
      // Instant sweeping spark arcs along the beam saber crescent edge
      const sparkCount = (powered || aw) ? 14 : 9;
      for (let s = 0; s < sparkCount; s++) {
        const u = s / (sparkCount - 1);
        const sa = ang + (-1.65 + u * 3.1) * player.slashFlipY;
        const sr = (aw ? 102 : (powered ? 94 : 74)) * (0.78 + Math.random() * 0.28);
        const sp = 140 + Math.random() * 180;
        const tangent = sa + Math.PI * 0.5 * player.slashFlipY;
        particles.push({
          x: player.x + cosA * 18 + Math.cos(sa) * sr,
          y: originY + sinA * 18 + Math.sin(sa) * sr,
          vx: Math.cos(tangent) * sp + Math.cos(sa) * 55,
          vy: Math.sin(tangent) * sp + Math.sin(sa) * 55,
          size: (powered || aw) ? 3.2 : 2.5,
          len: 14 + Math.random() * 14,
          color: s % 2 === 0 ? '#ffffff' : (powered ? '#ff6b8b' : (aw ? '#10b981' : '#2dff9f')),
          life: 0.16 + Math.random() * 0.14,
          age: 0,
          grav: 0,
          drag: 4.5,
          streak: true
        });
      }
      // Launch luminous crescent wave blade along cursor aim vector
      const spd = (powered || aw) ? 790 : 660;
      const baseDmg = Math.round(((powered ? 54 : 30) + (aw ? 16 : 0)) * chip.katanaMult);
      projectiles.push({
        owner: 'player',
        kind: 'wave',
        powered: powered || aw,
        awakened: aw,
        x: player.x + cosA * 44,
        y: originY + sinA * 44,
        vx: cosA * spd,
        vy: sinA * spd,
        angle: ang,
        r: (powered || aw) ? 50 : 34,
        dmg: baseDmg,
        pierce: true,
        guardBreak: true,
        hitSet: new Set(),
        seed: Math.random() * 100,
        life: (powered || aw) ? 1.08 : 0.78
      });
      if (aw && powered) {
        // Awakened + Override launches a second staggered Tiger Pierce crescent wave!
        const a2 = ang + 0.14 * player.slashFlipY;
        projectiles.push({
          owner: 'player',
          kind: 'wave',
          powered: true,
          awakened: true,
          x: player.x + Math.cos(a2) * 34,
          y: originY + Math.sin(a2) * 34,
          vx: Math.cos(a2) * 740,
          vy: Math.sin(a2) * 740,
          angle: a2,
          r: 42,
          dmg: Math.round(baseDmg * 0.68),
          pierce: true,
          guardBreak: true,
          hitSet: new Set(),
          seed: Math.random() * 100,
          life: 0.92
        });
      }
      if (powered) {
        addPopup(player.x, player.y - 106, aw ? 'TWIN GERBERA WAVE!' : 'POWER WAVE!', '#ff758f', 16);
        shake = Math.max(shake, 6);
      }
    } else {
      // ZAKU COMET (copied from Char's Zaku II!) aimed toward cursor
      player.specialCd = 0.38;
      AudioSys.sfx.astro();
      const count = powered ? 6 : 3;
      for (let i = 0; i < count; i++) {
        const spread = (-0.55 + (i / (count - 1)) * 1.1) + ang;
        projectiles.push({
          owner: 'player',
          kind: 'astro',
          x: player.x + cosA * 26,
          y: originY + sinA * 26,
          vx: Math.cos(spread) * 460,
          vy: Math.sin(spread) * 460,
          r: 16,
          dmg: powered ? 32 : 24,
          pierce: false,
          guardBreak: powered,
          homing: true,
          life: 1.8
        });
      }
      if (powered) {
        addPopup(player.x, player.y - 106, 'STAR SHOWER!', '#93c5fd', 16);
      }
    }
  }

  function endOverride() {
    if (!player.overrideActive) return;
    player.overrideActive = false;
    player.overrideGauge = 0;
    player.burnoutTimer = 4.6; // Dual Override risk-reward burnout window!
    AudioSys.sfx.overrideOff();
    addPopup(player.x, player.y - 98, 'OVERHEAT!', '#94a3b8', 16);
  }

  function damagePlayer(amount, srcX) {
    if (!player || player.invuln > 0 || victoryTimer > 0) return;

    // Survival Chip Short Barrier blocks 1 full hit!
    if (player.shieldActive) {
      player.shieldActive = false;
      player.shieldTimer = CHIPS[selectedChipId].shieldCd;
      player.invuln = 0.85;
      AudioSys.sfx.shieldBlock();
      addBurst(player.x, player.y - 44, ['#2be0a6', '#ffffff'], 16, 260);
      addPopup(player.x, player.y - 102, 'BLOCKED!', '#2be0a6', 18);
      shake = Math.max(shake, 5);
      return;
    }

    player.hp -= amount;
    damageTaken += amount;
    combo = 0;
    comboTimer = 0;
    player.invuln = 1.1;
    player.hitFlash = 0.14;
    player.sliding = false;
    player.vx = (player.x >= srcX ? 1 : -1) * 260;
    player.vy = -360;
    shake = Math.max(shake, 11);
    hitstop = 0.05;
    AudioSys.sfx.playerHurt();
    addBurst(player.x, player.y - 42, ['#ff5964', '#ffd166', '#ffffff'], 12, 220);

    // Survival Chip Emergency Repair Tank auto-saves you!
    if (player.hp <= 0 && player.eTankReady) {
      player.eTankReady = false;
      player.hp = player.maxHp;
      player.invuln = 1.8;
      AudioSys.sfx.chipUnlock();
      addBurst(player.x, player.y - 44, ['#2be0a6', '#ffd166', '#ffffff'], 24, 340);
      addPopup(player.x, player.y - 110, 'E-TANK REPAIR!', '#2be0a6', 22);
      return;
    }

    if (player.hp <= 0) {
      player.hp = 0;
      player.invuln = 99;
      player.vx = 0;
      player.vy = 0;
      player.sliding = false;
      player.hovering = false;
      player.overrideActive = false;
      player.dyingTimer = 0.28;
      deathSeqTimer = 1.45;
      deathSeqStep = 0;
      AudioSys.sfx.chargeStop();
      AudioSys.sfx.hitEnemy();
      hitstop = 0.10;
      shake = 16;
      flashAlpha = 0.45;
      flashColor = '#ffe5b0';
      spawnMechExplosion(player.x, player.y - 42, 0.65, ['#f1f5f9', '#3b82f6', '#dc2626', '#d9a441']);
    }
  }

  function addScore(pts, x, y, showText = false) {
    combo++;
    maxCombo = Math.max(maxCombo, combo);
    comboTimer = 3.2;
    const mult = Math.min(4, 1 + Math.floor(combo / 3) * 0.5) * CHIPS[selectedChipId].scoreMult;
    const gained = Math.round(pts * mult);
    score += gained;
    if (showText) {
      addPopup(x, y, `+${gained}`, '#ffe588', 15);
    }
  }

  function spawnBoss(kind) {
    AudioSys.startMusic('boss');
    // Clear any minions that followed or sit inside the boss zone + stray enemy bullets
    const zoneMinX = kind === 'astro' ? 1560 : 5140;
    const zoneMaxX = kind === 'astro' ? 2550 : 6300;
    for (const e of enemies) {
      if (!e.dead && e.x >= zoneMinX && e.x <= zoneMaxX) {
        e.dead = true;
      }
    }
    for (let i = projectiles.length - 1; i >= 0; i--) {
      if (projectiles[i] && projectiles[i].owner === 'enemy') {
        projectiles.splice(i, 1);
      }
    }

    if (kind === 'astro') {
      boss = {
        kind: 'astro',
        name: "CHAR'S ZAKU II",
        x: 2320,
        y: 360,
        homeX: 2100,
        vx: 0,
        vy: 0,
        dir: -1,
        hp: 440,
        maxHp: 440,
        w: 124,
        h: 146,
        orbCount: 3,
        phase: 1,
        overrideActive: false,
        state: 'intro',
        stateTimer: 1.5,
        attackIdx: 0,
        hitFlash: 0,
        smokeTimer: 0,
        arenaLeft: 1656,
        arenaRight: 2500
      };
    } else {
      boss = {
        kind: 'twinkle',
        form: 1,
        maxForms: 3,
        name: 'RX-78-2 GUNDAM',
        x: 6040,
        y: FLOOR_Y,
        vx: 0,
        vy: 0,
        dir: -1,
        grounded: true,
        hp: 520,
        maxHp: 520,
        w: 132,
        h: 168,
        phase: 1,
        overrideActive: false,
        shieldUp: false,
        shieldTimer: 0,
        dashTimer: 0,
        dashCount: 0,
        dashStepTimer: 0,
        slashTimer: 0,
        slamPending: false,
        transformTimer: 0,
        transformTarget: 0,
        recoil: 0,
        cannonGlow: 0,
        stunTimer: 0,
        telegraphs: [],
        trails: [],
        funnels: [],
        funnelMode: 'orbit',
        funnelTimer: 0,
        spiralAngle: 0,
        state: 'intro',
        stateTimer: 1.6,
        attackIdx: 0,
        hitFlash: 0,
        smokeTimer: 0,
        arenaLeft: 5246,
        arenaRight: 6240
      };
    }
    activeBossBanner = { name: boss.name, timer: 1.8 };
    flashAlpha = 0.25;
    flashColor = '#ff5964';
  }

  // Main fixed-step update
  function update(dt) {
    worldTime += dt;

    // Background celebratory fireworks on title / Area 3 / Clear
    fireworkSpawnTimer -= dt;
    if (fireworkSpawnTimer <= 0 && (mode === 'title' || currentAreaId === 3 || mode === 'clear')) {
      spawnBgFirework(0);
      fireworkSpawnTimer = mode === 'clear' ? 0.35 : 0.72 + Math.random() * 0.55;
    }
    for (let i = bgFireworks.length - 1; i >= 0; i--) {
      bgFireworks[i].age += dt;
      if (bgFireworks[i].age >= bgFireworks[i].life) bgFireworks.splice(i, 1);
    }

    if (mode === 'gameover') {
      updateParticles(dt);
      updateExplosions(dt);
      if (shake > 0) shake = Math.max(0, shake - dt * 36);
      if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.4);
      return;
    }

    if (mode !== 'playing') return;

    if (slowMo > 0) {
      slowMo = Math.max(0, slowMo - dt);
      dt *= 0.38;
    }
    if (superCutIn) {
      superCutIn.age += dt;
      if (superCutIn.age >= superCutIn.life) superCutIn = null;
    }
    if (hitstop > 0) {
      hitstop -= dt;
      return;
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 42);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.4);

    // Repeat special attack (Katana Wave / Zaku Comet) while holding aim area with SLASH toggled!
    if (touchSpecialHold && touchActionMode === 'special' && canvasAimTouchId !== null && player && !player.dead && deathSeqTimer <= 0 && player.specialCd <= 0) {
      triggerSpecial();
    }

    // Multi-stage player robot explosion sequence before Game Over modal
    if (deathSeqTimer > 0) {
      deathSeqTimer -= dt;
      if (player.dyingTimer > 0) {
        player.dyingTimer = Math.max(0, player.dyingTimer - dt);
        if (Math.random() < 0.75) {
          addParticles(player.x + (Math.random() - 0.5) * 34, player.y - 42 + (Math.random() - 0.5) * 38, 2, '#ffd07a', 260, 4, 0.25, 220);
        }
        if (player.dyingTimer <= 0 && !player.dead) {
          // MASSIVE FINAL DETONATION — shatter robot into flying armor debris!
          player.dead = true;
          AudioSys.sfx.bossExplode();
          shake = 26;
          flashAlpha = 0.72;
          flashColor = '#fff0c9';
          slowMo = 0.35;
          spawnMechExplosion(player.x, player.y - 44, 1.45, ['#e2e8f0', '#2563eb', '#dc2626', '#eab308', '#475569']);
        }
      } else {
        // Staggered secondary explosions echoing across the smoke cloud
        const elapsed = 1.45 - deathSeqTimer;
        if (deathSeqStep === 0 && elapsed > 0.52) {
          deathSeqStep = 1;
          shake = Math.max(shake, 14);
          AudioSys.sfx.enemyDie();
          spawnMechExplosion(player.x - 32, player.y - 54, 0.9, ['#cbd5e1', '#b91c1c', '#475569']);
        } else if (deathSeqStep === 1 && elapsed > 0.78) {
          deathSeqStep = 2;
          shake = Math.max(shake, 12);
          AudioSys.sfx.enemyDie();
          spawnMechExplosion(player.x + 36, player.y - 34, 0.85, ['#f1f5f9', '#1d4ed8', '#d97706']);
        }
      }
      updateParticles(dt);
      updateExplosions(dt);
      updatePopups(dt);
      if (deathSeqTimer <= 0) {
        mode = 'gameover';
        clearAllInputs();
        syncTouchControlsVisibility();
        document.getElementById('go-area').textContent = stage.areas[currentAreaId - 1].name;
        document.getElementById('go-score').textContent = Math.round(score).toLocaleString();
        gameoverScreen.classList.remove('hidden');
      }
      return;
    }

    if (absorbSeq) {
      absorbSeq.age += dt;
      const dur = absorbSeq.dur || 2.55;
      if (player && !player.dead) {
        player.vx *= Math.pow(0.001, dt);
        player.dir = absorbSeq.x >= player.x ? 1 : -1;
        player.sliding = false;
        player.crouching = false;
        player.slashTimer = 0;
        player.trails.length = 0;
        player.invuln = 1.0;

        // Phase 1 (0..0.46s): Heroic DBZ leap up to mid-air power-up altitude!
        const jumpFrac = Math.min(1, absorbSeq.age / 0.46);
        const easeJump = 1 - Math.pow(1 - jumpFrac, 3);
        const hoverBob = jumpFrac >= 1 ? Math.sin((absorbSeq.age - 0.46) * 8.5) * 6 : 0;
        player.y = absorbSeq.startY + (absorbSeq.targetY - absorbSeq.startY) * easeJump + hoverBob;
        player.vy = jumpFrac < 1 ? -280 : hoverBob * 4;
        player.grounded = false;
        player.hovering = true;
        player.powerupPose = true;
        player.animTime += dt;
      }
      if (absorbSeq.age >= 0.25 && absorbSeq.age <= dur - 0.10) {
        shake = Math.max(shake, 2.4 + Math.min(1, (absorbSeq.age - 0.25) / (dur - 0.45)) * 4.2);
        const targetChime = Math.floor((absorbSeq.age - 0.42) / 0.16);
        if (absorbSeq.age >= 0.42 && targetChime > absorbSeq.chimeIdx) {
          absorbSeq.chimeIdx = targetChime;
          AudioSys.sfx.absorbTick(targetChime);
        }
        // Converging boss core energy streaks
        if (Math.random() < 0.72) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 80 + Math.random() * 85;
          const gx = player.x + Math.cos(ang) * dist;
          const gy = (player.y - 44) + Math.sin(ang) * dist;
          particles.push({
            x: gx, y: gy,
            vx: (player.x - gx) * 5.2,
            vy: ((player.y - 44) - gy) * 5.2,
            size: 2.6 + Math.random() * 2,
            len: 14,
            color: Math.random() < 0.45 ? '#fde047' : '#fb923c',
            life: 0.24,
            age: 0,
            grav: 0,
            streak: true
          });
        }
        // Dense blazing orange-gold-white inferno embers rising from beneath the Gundam (matches ref images!)
        for (let k = 0; k < 2; k++) {
          if (Math.random() < 0.85) {
            particles.push({
              x: player.x + (Math.random() - 0.5) * 260,
              y: player.y + 10 + Math.random() * 14,
              vx: (Math.random() - 0.5) * 90,
              vy: -(160 + Math.random() * 290),
              size: 2.0 + Math.random() * 3.4,
              len: 14 + Math.random() * 14,
              color: Math.random() < 0.25 ? '#fff7cd' : (Math.random() < 0.55 ? '#fde047' : '#fb923c'),
              life: 0.55 + Math.random() * 0.45,
              age: 0,
              grav: -160,
              streak: Math.random() < 0.55
            });
          }
        }
        // Subtle cool electric cyan reactor vent sparks around waist
        if (Math.random() < 0.42) {
          const side = Math.random() < 0.5 ? -1 : 1;
          particles.push({
            x: player.x + side * (16 + Math.random() * 14),
            y: player.y - (player.awakened ? 46 : 36) + (Math.random() - 0.5) * 12,
            vx: side * (55 + Math.random() * 65),
            vy: -(45 + Math.random() * 90),
            size: 2.2 + Math.random() * 1.8,
            len: 10,
            color: Math.random() < 0.5 ? '#e0f2fe' : '#38bdf8',
            life: 0.28 + Math.random() * 0.14,
            age: 0,
            grav: -40,
            streak: true
          });
        }
      }
      updateParticles(dt);
      updateExplosions(dt);
      updatePopups(dt);
      if (absorbSeq.age >= dur) {
        absorbSeq = null;
        if (player) player.powerupPose = false;
        flashAlpha = 0.85;
        flashColor = '#fff6f0';
        showWeaponGetScreen();
      }
      return;
    }

    if (victoryTimer > 0) {
      victoryTimer -= dt;
      updateParticles(dt);
      updateExplosions(dt);
      updatePopups(dt);
      if (victoryTimer <= 0) {
        showClearScreen();
      }
      return;
    }

    runTime += dt;
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }
    if (areaBanner) {
      areaBanner.timer -= dt;
      if (areaBanner.timer <= 0) areaBanner = null;
    }
    if (activeBossBanner) {
      activeBossBanner.timer -= dt;
      if (activeBossBanner.timer <= 0) activeBossBanner = null;
    }

    updateMovers(dt);
    updateTimedOrbs(dt);
    updatePlayer(dt);
    updateGates();
    updateCheckpoints();
    updateEnemies(dt);
    updateBoss(dt);
    updateProjectiles(dt);
    updatePickups(dt);
    updateParticles(dt);
    updateExplosions(dt);
    updatePopups(dt);
    updateCamera(dt);
  }

  function updateMovers(dt) {
    for (const m of stage.movers) {
      const oldX = m.x, oldY = m.y;
      if (m.t === undefined) m.t = 0;
      if (m.mDir === undefined) m.mDir = 1;
      const dist = Math.hypot(m.x2 - m.x1, m.y2 - m.y1) || 1;
      m.t += (m.speed / dist) * dt * m.mDir;
      if (m.t >= 1) { m.t = 1; m.mDir = -1; }
      if (m.t <= 0) { m.t = 0; m.mDir = 1; }
      m.x = m.x1 + (m.x2 - m.x1) * m.t;
      m.y = m.y1 + (m.y2 - m.y1) * m.t;
      m.dx = m.x - oldX;
      m.dy = m.y - oldY;
    }
  }

  function updateTimedOrbs(dt) {
    for (const orb of timedOrbs) {
      if (orb.state === 'armed') {
        const prevTick = Math.floor(orb.timer * 5);
        orb.timer -= dt;
        const newTick = Math.floor(orb.timer * 5);
        if (newTick !== prevTick && orb.timer > 0) {
          AudioSys.sfx.orbTick(orb.timer < 0.45);
        }
        if (orb.timer <= 0) {
          // Explode into celebratory firework!
          orb.state = 'gone';
          orb.timer = orb.respawn;
          AudioSys.sfx.fireworkPop();
          addBurst(orb.x, orb.y, ['#ffd166', '#ff5964', '#58f5cb', '#ffffff'], 22, 300);
          shake = Math.max(shake, 6);
          if (Math.hypot(player.x - orb.x, player.y - 30 - orb.y) < orb.r + 36) {
            damagePlayer(14, orb.x);
          }
        }
      } else if (orb.state === 'gone') {
        orb.timer -= dt;
        if (orb.timer <= 0) {
          orb.state = 'idle';
        }
      }
    }
  }

  function getSolidRects() {
    const list = stage.platforms.filter(p => p.style !== 'lavaHazard');
    for (const g of stage.gates) {
      if (g.closed) list.push({ x: g.x, y: g.y, w: g.w, h: g.h, style: 'gate' });
    }
    return list;
  }

  function updatePlayer(dt) {
    const p = player;
    const chip = CHIPS[selectedChipId];
    p.animTime += dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.shootCd > 0) p.shootCd -= dt;
    if (p.specialCd > 0) p.specialCd -= dt;
    if (p.muzzleTimer > 0) p.muzzleTimer -= dt;
    if (p.shootPoseTimer > 0) p.shootPoseTimer -= dt;
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 5);
    if (p.slideCd > 0) p.slideCd -= dt;
    if (p.slashTimer > 0) p.slashTimer -= dt;

    // Gentle passive weapon energy regen so Right Click stays fun
    p.weaponEnergy = Math.min(p.maxWeaponEnergy, p.weaponEnergy + dt * (p.overrideActive ? 8 : 3.2));

    // Survival shield recharge
    if (chip.shieldCd > 0 && !p.shieldActive) {
      p.shieldTimer -= dt;
      if (p.shieldTimer <= 0) {
        p.shieldActive = true;
        AudioSys.sfx.pickup('weapon');
        addPopup(p.x, p.y - 102, 'BARRIER ON', '#2be0a6', 14);
      }
    }

    // Override gauge management
    if (p.overrideActive) {
      p.overrideGauge -= dt * 8.2; // ~12s active if not spending
      if (p.overrideGauge <= 0) {
        endOverride();
      } else if (Math.random() < 0.45) {
        particles.push({
          x: p.x + (Math.random() - 0.5) * 44,
          y: p.y - 12 - Math.random() * 58,
          vx: (Math.random() - 0.5) * 30,
          vy: -120 - Math.random() * 80,
          size: 4,
          color: Math.random() < 0.5 ? '#ffd166' : '#ff4d6d',
          life: 0.35,
          age: 0,
          grav: -60
        });
      }
    } else if (p.burnoutTimer > 0) {
      p.burnoutTimer -= dt;
      p.overrideGauge = Math.min(25, p.overrideGauge + dt * 5);
    } else {
      p.overrideGauge = Math.min(100, p.overrideGauge + dt * 4.5);
    }

    // Progressive HP scorch smoke & sparks (matches visible armor damage!)
    const hpFracDmg = p.hp / p.maxHp;
    if (hpFracDmg <= 0.62) {
      p.smokeTimer -= dt;
      if (p.smokeTimer <= 0) {
        p.smokeTimer = hpFracDmg <= 0.25 ? 0.08 : (hpFracDmg <= 0.42 ? 0.12 : 0.22);
        const isSpark = Math.random() < (hpFracDmg <= 0.25 ? 0.45 : hpFracDmg <= 0.42 ? 0.28 : 0.1);
        particles.push({
          x: p.x + (Math.random() - 0.5) * 32,
          y: p.y - 44 + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * (isSpark ? 140 : 40),
          vy: isSpark ? (-40 - Math.random() * 90) : (-70 - Math.random() * 50),
          size: isSpark ? 2.8 + Math.random() * 2.2 : (6 + Math.random() * 5),
          color: isSpark ? (Math.random() < 0.5 ? '#ffe066' : '#7df9ff') : (hpFracDmg <= 0.25 ? '#1e293b' : '#475569'),
          life: isSpark ? 0.25 : 0.52,
          age: 0,
          grav: isSpark ? 340 : -25
        });
      }
    }

    // Keep aim angle live toward mouse cursor
    p.aimAngle = getAimAngle(p.x, p.y - (p.sliding ? 26 : 38));

    // Burst fire queue during Override! (tracks mouse cursor cleanly)
    if (p.burstQueue > 0) {
      p.burstTimer -= dt;
      if (p.burstTimer <= 0) {
        p.burstQueue--;
        p.burstTimer = 0.075;
        faceMouseSide();
        const pivotX = p.x;
        const pivotY = p.y - (p.sliding ? 26 : 38);
        const bAng = getAimAngle(pivotX, pivotY);
        p.aimAngle = bAng;
        projectiles.push({
          owner: 'player',
          kind: 'buster',
          x: pivotX + Math.cos(bAng) * 36,
          y: pivotY + Math.sin(bAng) * 36,
          vx: Math.cos(bAng) * 960,
          vy: Math.sin(bAng) * 960,
          angle: bAng,
          r: 10,
          dmg: 11,
          override: true,
          pierce: false,
          guardBreak: false,
          life: 1.15
        });
        p.muzzleTimer = 0.06;
        AudioSys.sfx.shoot(true);
      }
    }

    // Charge shot update (Hold Left Click / J only — no auto-charge)
    const holdingCharge = mouse.left;
    if (holdingCharge) {
      const rate = (p.overrideActive ? 1.38 : 1.0) * (p.awakened ? 1.2 : 1.0);
      p.chargeTime += dt * rate;
      const prevTier = p.chargeTier;
      if (p.overrideActive && p.chargeTime >= 1.32) {
        p.chargeTier = 3; // FINAL CHARGE SHOT!
      } else if (p.chargeTime >= 0.90) {
        p.chargeTier = 2; // FULL CHARGE SHOT!
      } else if (p.chargeTime >= 0.30) {
        p.chargeTier = 1; // MID CHARGE!
      } else {
        p.chargeTier = 0;
      }
      AudioSys.sfx.updateCharge(Math.min(1, p.chargeTime / 1.35), p.chargeTier);
      if (p.chargeTier > prevTier && p.chargeTier >= 2) {
        addParticles(p.x, p.y - 44, 10, p.chargeTier === 3 ? '#ff4d6d' : '#ffd166', 180, 4, 0.3, 0);
      }
    } else {
      p.chargeTime = 0;
      p.chargeTier = 0;
      p.autoCharging = false;
    }

    // Carry mover velocity
    if (p.onMover) {
      p.x += p.onMover.dx || 0;
      p.y += p.onMover.dy || 0;
    }

    // Horizontal movement
    const left = keys['KeyA'] || keys['ArrowLeft'];
    const right = keys['KeyD'] || keys['ArrowRight'];
    const down = keys['KeyS'] || keys['ArrowDown'];
    const jumpHeld = keys['KeyW'] || keys['Space'] || keys['ArrowUp'];
    p.crouching = down && p.grounded && !p.sliding;

    if (p.sliding) {
      p.slideTimer -= dt;
      if (p.slideTimer <= 0) {
        p.sliding = false;
      }
      // Afterimage trail (slide dash only)
      if (Math.random() < 0.72) {
        const slideF = p.awakened ? (15 + (Math.floor(worldTime * 16) % 2)) : 13;
        p.trails.push({ x: p.x, y: p.y, dir: p.dir, tilt: 0, h: p.awakened ? 178 : 104, alpha: 0.75, override: p.overrideActive, frameIdx: slideF });
      }
      // High-output jet booster exhaust sparks & heat trail
      if (Math.random() < 0.9) {
        particles.push({
          x: p.x - p.dir * 30,
          y: p.y - 16 - Math.random() * 20,
          vx: -p.dir * (180 + Math.random() * 220),
          vy: (Math.random() - 0.5) * 90,
          size: 3 + Math.random() * 3.5,
          color: p.overrideActive ? (Math.random() < 0.5 ? '#ffe066' : '#f97316') : (Math.random() < 0.5 ? '#38f9d7' : '#e0f2fe'),
          life: 0.24 + Math.random() * 0.14,
          age: 0,
          grav: -40
        });
      }
    } else {
      const moveSpeed = (p.overrideActive ? 415 : 355) * (p.awakened ? 1.12 : 1.0);
      let targetVx = 0;
      if (left) { targetVx -= moveSpeed; if (!mouse.left) p.dir = -1; }
      if (right) { targetVx += moveSpeed; if (!mouse.left) p.dir = 1; }
      // Conveyor belt push when standing on it
      let conveyorPush = 0;
      if (p.grounded) {
        for (const pl of stage.platforms) {
          if (pl.style === 'conveyor' && p.x > pl.x - 10 && p.x < pl.x + pl.w + 10 && Math.abs(p.y - pl.y) < 6) {
            conveyorPush = pl.push || 0;
          }
        }
      }
      const accel = p.grounded ? 3400 : 2200;
      const desired = targetVx + conveyorPush;
      if (Math.abs(desired - p.vx) <= accel * dt) {
        p.vx = desired;
      } else {
        p.vx += Math.sign(desired - p.vx) * accel * dt;
      }
      // Subtle jet booster sparks while ascending or sprinting in Override (no silhouette ghosting!)
      if ((!p.grounded && p.vy < -70 && Math.random() < 0.7) || (p.overrideActive && Math.abs(p.vx) > 200 && Math.random() < 0.55)) {
        const rising = !p.grounded && p.vy < -70;
        const footSide = Math.random() < 0.5 ? 1 : -1;
        const footDx = p.awakened ? footSide * 30 : (footSide > 0 ? 12 : -20);
        particles.push({
          x: p.x + p.dir * footDx + (Math.random() - 0.5) * 8,
          y: p.y - (rising ? (p.awakened ? 18 : 8) : 50 + Math.random() * 14),
          vx: rising ? (Math.random() - 0.5) * 60 : -Math.sign(p.vx || p.dir) * (140 + Math.random() * 140),
          vy: rising ? (160 + Math.random() * 140) : (Math.random() - 0.5) * 55,
          size: 2.6 + Math.random() * 2.5,
          color: p.overrideActive ? (Math.random() < 0.5 ? '#ffe066' : '#fb923c') : (Math.random() < 0.5 ? '#38f9d7' : '#7dd3fc'),
          life: 0.2 + Math.random() * 0.14,
          age: 0,
          grav: rising ? 60 : -20
        });
      }
    }

    // Fade slide afterimages quickly
    for (let i = p.trails.length - 1; i >= 0; i--) {
      p.trails[i].alpha -= dt * 7.5;
      if (p.trails[i].alpha <= 0) p.trails.splice(i, 1);
    }

    // Jump (S + Space slides!)
    if (jumpBuffer > 0) jumpBuffer -= dt;
    if (p.grounded) p.coyote = 0.11;
    else p.coyote = Math.max(0, p.coyote - dt);

    if (jumpBuffer > 0 && down && p.grounded) {
      jumpBuffer = 0;
      trySlide();
    } else if (jumpBuffer > 0 && p.coyote > 0) {
      jumpBuffer = 0;
      p.coyote = 0;
      p.grounded = false;
      p.sliding = false;
      p.vy = -790;
      AudioSys.sfx.jump();
      addParticles(p.x, p.y - 4, 7, '#e2e8f0', 130, 4, 0.25, 0);
    }

    // Variable jump height cut
    if (!jumpHeld && prevJumpHeld && p.vy < -260) {
      p.vy *= 0.56;
    }
    prevJumpHeld = jumpHeld;

    // Thruster hover-boost: holding Space in mid-air actively increases jump height until fuel runs out
    const spaceHeld = !!keys['Space'];
    if (p.grounded) {
      p.airTime = 0;
      p.hovering = false;
      p.hoverFuel = Math.min(p.hoverMax, p.hoverFuel + dt * 110);
    } else {
      p.airTime += dt;
      if (!p.sliding && spaceHeld && p.airTime > 0.12 && p.hoverFuel > 0) {
        p.hovering = true;
        p.hoverFuel = Math.max(0, p.hoverFuel - dt * (p.overrideActive ? 34 : 46));
        // Arrest rapid fall quickly, then climb smoothly upward for extra jump height
        if (p.vy > 70) p.vy = 70;
        p.vy = Math.max(-290, p.vy - 1220 * dt);
        if (Math.random() < 0.9) {
          const footPick = Math.random() < 0.5 ? (p.awakened ? p.dir * 32 : p.dir * 9) : (p.awakened ? -p.dir * 27 : -p.dir * 21);
          const footPy = p.awakened ? (footPick * p.dir > 0 ? 20 : 10) : 7;
          particles.push({
            x: p.x + footPick + (Math.random() - 0.5) * 6,
            y: p.y - footPy,
            vx: (Math.random() - 0.5) * 60,
            vy: 190 + Math.random() * 160,
            size: 2.8 + Math.random() * 2.6,
            color: p.overrideActive ? (Math.random() < 0.5 ? '#ffe066' : '#fb923c') : (Math.random() < 0.5 ? '#38f9d7' : '#e0f2fe'),
            life: 0.24 + Math.random() * 0.12,
            age: 0,
            grav: 45
          });
        }
      } else {
        p.hovering = false;
        p.vy = Math.min(MAX_FALL, p.vy + GRAVITY * dt);
      }
    }

    const effH = p.sliding ? 46 : p.h;
    const solids = getSolidRects();

    // Horizontal collide
    p.x += p.vx * dt;
    p.x = Math.max(28, Math.min(stage.worldW - 28, p.x));
    for (const r of solids) {
      if (p.x + p.w * 0.5 > r.x && p.x - p.w * 0.5 < r.x + r.w &&
          p.y > r.y + 6 && p.y - effH < r.y + r.h - 4) {
        if (p.vx > 0) p.x = r.x - p.w * 0.5;
        else if (p.vx < 0) p.x = r.x + r.w + p.w * 0.5;
        p.vx = 0;
      }
    }

    // Vertical collide
    const wasGrounded = p.grounded;
    p.grounded = false;
    p.onMover = null;
    p.onOrb = null;
    const prevY = p.y;
    p.y += p.vy * dt;
    // Keep hover climb inside the top of the viewport
    if (p.y - effH < 18) {
      p.y = 18 + effH;
      if (p.vy < 0) p.vy = 0;
    }

    for (const r of solids) {
      if (p.x + p.w * 0.44 > r.x && p.x - p.w * 0.44 < r.x + r.w) {
        // Landing on top
        if (p.vy >= 0 && prevY <= r.y + 18 && p.y >= r.y) {
          p.y = r.y;
          p.vy = 0;
          p.grounded = true;
        } else if (p.vy < 0 && prevY - effH >= r.y + r.h - 14 && p.y - effH <= r.y + r.h) {
          p.y = r.y + r.h + effH;
          p.vy = 0;
        }
      }
    }

    // Movers landing
    for (const m of stage.movers) {
      if (p.vy >= 0 && p.x + p.w * 0.4 > m.x && p.x - p.w * 0.4 < m.x + m.w &&
          prevY <= m.y + 18 && p.y >= m.y) {
        p.y = m.y;
        p.vy = 0;
        p.grounded = true;
        p.onMover = m;
      }
    }

    // Timed exploding orb platforms
    for (const orb of timedOrbs) {
      if (orb.state === 'gone') continue;
      const topY = orb.y - orb.r;
      if (p.vy >= 0 && Math.abs(p.x - orb.x) < orb.r + 10 &&
          prevY <= topY + 22 && p.y >= topY) {
        p.y = topY;
        p.vy = 0;
        p.grounded = true;
        p.onOrb = orb;
        if (orb.state === 'idle') {
          orb.state = 'armed';
          orb.timer = 1.15;
          AudioSys.sfx.orbTick(false);
        }
      }
    }

    if (p.grounded && !wasGrounded) {
      AudioSys.sfx.land();
      addParticles(p.x, p.y - 2, 5, '#e2e8f0', 95, 3.5, 0.2, 0);
    }

    // Bounce pads
    for (const pad of stage.bouncePads) {
      if (p.x + p.w * 0.4 > pad.x && p.x - p.w * 0.4 < pad.x + pad.w &&
          p.y >= pad.y && p.y <= pad.y + 24 && p.vy >= -40) {
        p.vy = pad.vy;
        p.grounded = false;
        pad.bounceAnim = 0.25;
        AudioSys.sfx.jump();
        addParticles(pad.x + pad.w * 0.5, pad.y, 10, '#58f5cb', 200, 4, 0.3, 180);
      }
      if (pad.bounceAnim > 0) pad.bounceAnim -= dt;
    }

    // Laser gates
    for (const l of stage.lasers) {
      const cyc = ((worldTime + l.offset) % l.period) / l.period;
      l.active = cyc < l.activeFrac;
      l.warning = !l.active && cyc > l.activeFrac - 0.14;
      if (l.active && Math.abs(p.x - l.x) < 18 && p.y > l.y && p.y - effH < l.y + l.h) {
        damagePlayer(14, l.x);
      }
    }

    // Pit / molten furnace recovery (friendly Dual Override beat-rescue bounce!)
    if (p.y > 670) {
      damagePlayer(18, p.x);
      if (p.hp > 0) {
        p.vy = -880;
        p.y = 630;
        p.x = Math.max(p.x - 100, 80);
        addPopup(p.x, p.y - 80, 'BOOST SAVE!', '#ffd166', 16);
      }
    }

    // Katana melee hitbox + PROJECTILE DEFLECT! (aimed 360° toward cursor)
    if (p.slashTimer > 0) {
      const reach = p.awakened ? (p.slashPowered ? 134 : 116) : (p.slashPowered ? 114 : 94);
      const cx = p.x;
      const cy = p.y - 44;
      const sAng = p.slashAngle !== undefined ? p.slashAngle : (p.dir > 0 ? 0 : Math.PI);
      const halfArc = 1.28;

      // Deflect enemy bullets inside Katana arc toward cursor direction!
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];
        if (pr && !pr.dead && pr.owner === 'enemy' && pr.kind !== 'judgmentPillar' && pr.kind !== 'railBeam' && pr.kind !== 'floorWave') {
          const d = Math.hypot(pr.x - cx, pr.y - cy);
          const inArc = d <= reach + pr.r && (d < 46 || Math.abs(angleDiff(Math.atan2(pr.y - cy, pr.x - cx), sAng)) <= halfArc);
          if (inArc) {
            const defAng = sAng + (Math.random() - 0.5) * 0.08;
            pr.owner = 'player';
            pr.vx = Math.cos(defAng) * 780;
            pr.vy = Math.sin(defAng) * 780;
            pr.angle = defAng;
            pr.dmg = p.awakened ? 28 : 22;
            pr.life = 0.9;
            pr.kind = 'buster';
            pr.override = true;
            AudioSys.sfx.deflect();
            addParticles(pr.x, pr.y, 9, '#ffd166', 220, 4, 0.25, 0);
            addPopup(pr.x, pr.y - 24, 'DEFLECT!', '#58f5cb', 15);
            addScore(100, pr.x, pr.y - 36);
          }
        }
      }

      // Melee hit enemies
      for (const e of enemies) {
        if (e.dead || p.slashHitSet.has(e.id)) continue;
        if (rectHitsSlashArc(e.x - e.w * 0.5, e.y - e.h, e.w, e.h, cx, cy, reach, sAng, halfArc)) {
          p.slashHitSet.add(e.id);
          const hitDir = Math.abs(Math.cos(sAng)) < 0.45 ? e.dir : (Math.cos(sAng) >= 0 ? 1 : -1);
          hitEnemy(e, (p.slashPowered ? 72 : 46) + (p.awakened ? 18 : 0), true, hitDir);
          if (p.awakened && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 2);
        }
      }

      // Melee hit boss
      if (boss && !p.slashHitSet.has('boss')) {
        if (rectHitsSlashArc(boss.x - boss.w * 0.5, boss.y - boss.h, boss.w, boss.h, cx, cy, reach, sAng, halfArc)) {
          p.slashHitSet.add('boss');
          hitBoss((p.slashPowered ? 70 : 48) + (p.awakened ? 18 : 0), true);
          if (p.awakened && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 3);
        }
      }
    }

    // Update Area ID & music when entering new zone
    for (const a of stage.areas) {
      if (p.x >= a.xStart && p.x < a.xEnd && currentAreaId !== a.id) {
        currentAreaId = a.id;
        showAreaBanner(a.name);
        if (!boss) AudioSys.startMusic(a.music);
      }
    }
  }

  function updateGates() {
    for (const g of stage.gates) {
      if (!g.closed && g.boss && !defeatedBosses.has(g.boss) && player.x > g.triggerX) {
        g.closed = true;
        AudioSys.sfx.door();
        spawnBoss(g.boss);
      }
    }
  }

  function updateCheckpoints() {
    for (const cp of stage.checkpoints) {
      if (!cp.activated && player.x >= cp.x) {
        cp.activated = true;
        lastCheckpoint = { x: cp.x, y: cp.y, area: cp.area };
        AudioSys.sfx.pickup('weapon');
        addPopup(cp.x, cp.y - 98, 'CHECKPOINT', '#58f5cb', 15);
      }
    }
  }

  function hitEnemy(e, dmg, guardBreak, hitDir = 1) {
    if (e.dead) return;
    // Shield check for Met & Shield Mech!
    if (e.type === 'met' && e.state !== 'shoot' && !guardBreak) {
      AudioSys.sfx.deflect();
      addParticles(e.x + e.dir * 12, e.y - 18, 5, '#ffd166', 160, 3, 0.2, 0);
      return;
    }
    if (e.type === 'shield' && !e.shieldBroken && hitDir !== e.dir) {
      if (guardBreak) {
        e.shieldBroken = true;
        AudioSys.sfx.guardBreak();
        addBurst(e.x + e.dir * 20, e.y - 40, ['#7dd3fc', '#ffffff', '#ffd166'], 16, 260);
        addPopup(e.x, e.y - 86, 'GUARD BREAK!', '#7dd3fc', 17);
        shake = Math.max(shake, 7);
        hitstop = 0.04;
      } else {
        AudioSys.sfx.deflect();
        addParticles(e.x + e.dir * 22, e.y - 40, 6, '#7dd3fc', 160, 3, 0.2, 0);
        addPopup(e.x, e.y - 82, 'SHIELD', '#93c5fd', 12);
        return;
      }
    }

    e.hp -= dmg;
    e.hitFlash = 0.1;
    player.overrideGauge = Math.min(100, player.overrideGauge + (player.overrideActive ? 0 : 4));

    if (e.hp <= 0) {
      e.dead = true;
      AudioSys.sfx.enemyDie();
      const eShards = e.type === 'shield' ? ['#cbd5e1', '#64748b', '#38bdf8']
        : e.type === 'antiEddie' ? ['#e5b94c', '#b45309', '#fef08a']
        : (e.type === 'hopper' || e.type === 'turret') ? ['#8c6a4a', '#5c4033', '#3f3f46']
        : ['#5c6b43', '#3d4a2d', '#7c2d12'];
      spawnMechExplosion(e.x, e.y - e.h * 0.48, e.type === 'shield' ? 1.05 : 0.78, eShards);
      shake = Math.max(shake, e.type === 'shield' ? 8 : 5);
      addScore(e.score, e.x, e.y - e.h - 10, true);
      player.overrideGauge = Math.min(100, player.overrideGauge + 8);
      if (e.type === 'antiEddie') {
        pickups.push({ x: e.x, y: e.y - 24, kind: 'hpBig', taken: false });
        pickups.push({ x: e.x + 28, y: e.y - 24, kind: 'energyBig', taken: false });
        addPopup(e.x, e.y - 78, 'BONUS DROP!', '#ffd166', 18);
      } else if (Math.random() < 0.36) {
        pickups.push({ x: e.x, y: e.y - 20, kind: Math.random() < 0.55 ? 'energy' : 'hp', taken: false });
      }
    } else {
      AudioSys.sfx.hitEnemy();
      addParticles(e.x, e.y - e.h * 0.5, 5, '#ffe588', 150, 3, 0.2, 0);
    }
  }

  function transformBoss(nextForm) {
    if (!boss) return;
    boss.state = 'transforming';
    boss.transformTarget = nextForm;
    boss.transformTimer = nextForm === 3 ? 2.2 : 1.9;
    boss.stateTimer = boss.transformTimer;
    boss.shieldUp = false;
    boss.shieldTimer = 0;
    boss.dashTimer = 0;
    boss.dashCount = 0;
    boss.slashTimer = 0;
    boss.slamPending = false;
    boss.cannonGlow = 0;
    boss.recoil = 0;
    boss.stunTimer = 0;
    boss.vx = 0;
    boss.vy = 0;
    boss.telegraphs = [];
    boss.trails = [];
    boss.hitFlash = 0;

    // Mark enemy projectiles dead instead of splicing mid-loop (transformBoss can be called inside updateProjectiles)
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      if (pr && pr.owner === 'enemy') {
        pr.dead = true;
        pr.life = 0;
      }
    }

    const shards = nextForm === 3
      ? ['#1e1b1d', '#eab308', '#dc2626', '#fef3c7', '#475569']
      : ['#64748b', '#eab308', '#f59e0b', '#cbd5e1', '#1e293b'];
    spawnMechExplosion(boss.x, boss.y - boss.h * 0.55, 1.35, shards);
    AudioSys.sfx.bossExplode();
    AudioSys.sfx.overrideOn();
    shake = 22;
    flashAlpha = 0.55;
    flashColor = nextForm === 3 ? '#ffe08a' : '#ffcf70';
    slowMo = 0.35;

    // Fair mid-fight recovery reward for defeating each stage
    if (nextForm === 2) {
      player.hp = Math.min(player.maxHp, player.hp + 25);
      player.weaponEnergy = player.maxWeaponEnergy;
      addPopup(player.x, player.y - 108, '+25 HP · ENERGY FULL', '#4ade80', 17);
      superCutIn = {
        kind: 'boss',
        bossKind: 'twinkle',
        bossArt: 'rx78Form2',
        kicker: 'STAGE II EVOLUTION // HEAVY ARMOR',
        title: 'RX-78-FA FULL ARMOR',
        life: 1.55,
        age: 0
      };
    } else {
      player.hp = Math.min(player.maxHp, player.hp + 35);
      player.overrideGauge = Math.min(100, player.overrideGauge + 40);
      addPopup(player.x, player.y - 108, '+35 HP · +40 OVERRIDE', '#ffd166', 17);
      superCutIn = {
        kind: 'boss',
        bossKind: 'twinkle',
        bossArt: 'rx78Form3',
        kicker: 'FINAL AWAKENING // OVERDRIVE',
        title: 'RX-78-EX SERAPHIM',
        life: 1.75,
        age: 0
      };
    }
    addPopup(boss.x, boss.y - boss.h - 24, `STAGE ${nextForm === 2 ? 'II' : 'III'} EVOLUTION!`, nextForm === 3 ? '#ff5964' : '#ffd166', 24);
  }

  function hitBoss(dmg, guardBreak, isAstroWeakness = false) {
    if (!boss || boss.state === 'dying' || boss.state === 'transforming') return;
    if (boss.shieldUp) {
      if (guardBreak) {
        boss.shieldUp = false;
        boss.shieldTimer = 0;
        AudioSys.sfx.guardBreak();
        addBurst(boss.x + boss.dir * 38, boss.y - 58, ['#ffd166', '#ff5964', '#ffffff'], 18, 280);
        if (boss.form === 2) {
          boss.stunTimer = 0.8;
          boss.state = 'think';
          boss.stateTimer = 0.9;
          addPopup(boss.x, boss.y - 148, 'ARMOR STUN!', '#ffd166', 20);
        } else {
          addPopup(boss.x, boss.y - 128, 'SHIELD BREAK!', '#ffd166', 19);
        }
        shake = Math.max(shake, 10);
        hitstop = 0.05;
      } else {
        AudioSys.sfx.deflect();
        addParticles(boss.x + boss.dir * 38, boss.y - 58, 7, '#ffd166', 180, 3.5, 0.22, 0);
        addPopup(boss.x, boss.y - 126, 'GUARDED', '#ffe588', 13);
        return;
      }
    }
    const bonus = (boss.kind === 'twinkle' && isAstroWeakness) ? 1.35 : 1.0;
    const total = Math.round(dmg * bonus);
    boss.hp = Math.max(0, boss.hp - total);
    boss.hitFlash = 0.085;
    player.overrideGauge = Math.min(100, player.overrideGauge + (player.overrideActive ? 0 : 2.8));
    AudioSys.sfx.bossHit();

    if (boss.kind === 'twinkle' && isAstroWeakness) {
      addPopup(boss.x, boss.y - 108, 'WEAK!', '#93c5fd', 15);
    }

    // Trigger Phase 2 OVERRIDE at 50% HP on mid-boss and Form 1; Form 3 enrages under 42%
    if (boss.phase === 1 && boss.hp > 0 && ((boss.kind === 'astro' || boss.form === 1) && boss.hp <= boss.maxHp * 0.5)) {
      boss.phase = 2;
      boss.overrideActive = true;
      boss.orbCount = boss.kind === 'astro' ? 5 : 0;
      shake = 12;
      flashAlpha = 0.32;
      flashColor = '#ff5964';
      AudioSys.sfx.overrideOn();
      hitstop = 0.14;
      addPopup(boss.x, boss.y - 122, 'BOSS OVERRIDE!', '#ff5964', 22);
      addBurst(boss.x, boss.y - 50, ['#ff5964', '#ffd166', '#ffffff'], 26, 360);
    } else if (boss.form === 3 && boss.phase === 1 && boss.hp > 0 && boss.hp <= boss.maxHp * 0.42) {
      boss.phase = 2;
      shake = 16;
      flashAlpha = 0.4;
      flashColor = '#ff3b5c';
      AudioSys.sfx.overrideOn();
      hitstop = 0.12;
      addPopup(boss.x, boss.y - 165, 'SERAPHIM ENRAGED!!', '#ff4d6d', 24);
      addBurst(boss.x, boss.y - 110, ['#ff4d6d', '#ffd166', '#ffffff'], 34, 420);
    }

    if (boss.hp <= 0) {
      if (boss.kind === 'twinkle' && (boss.form || 1) < 3) {
        transformBoss((boss.form || 1) + 1);
      } else {
        defeatBoss();
      }
    }
  }

  function defeatBoss() {
    boss.state = 'dying';
    const defeatedKind = boss.kind;
    const defeatedForm = boss.form || 1;
    defeatedBosses.add(defeatedKind);
    AudioSys.sfx.bossExplode();
    shake = defeatedForm === 3 ? 28 : 22;
    slowMo = defeatedForm === 3 ? 0.95 : 0.7;
    const bShards = defeatedKind === 'astro'
      ? ['#b91c1c', '#ef4444', '#eab308', '#475569']
      : (defeatedForm === 3
        ? ['#1e1b1d', '#eab308', '#dc2626', '#fef3c7', '#64748b']
        : ['#f1f5f9', '#1d4ed8', '#dc2626', '#eab308', '#475569']);
    spawnMechExplosion(boss.x, boss.y - boss.h * 0.5, defeatedForm === 3 ? 1.9 : 1.65, bShards);
    spawnMechExplosion(boss.x - 48, boss.y - boss.h * 0.35, 1.2, bShards);
    spawnMechExplosion(boss.x + 48, boss.y - boss.h * 0.65, 1.2, bShards);
    if (defeatedForm === 3) {
      spawnMechExplosion(boss.x, boss.y - boss.h * 0.85, 1.35, bShards);
      flashAlpha = 0.78;
      flashColor = '#fff4d4';
    }
    addScore(defeatedKind === 'twinkle' ? 10000 : 2500, boss.x, boss.y - 80, true);

    if (defeatedKind === 'astro') {
      // Absorb Char's Zaku II Core Ability -> Mega Man Weapon Get sequence!
      unlockedAstro = true;
      for (const g of stage.gates) {
        if (g.id === 'astro_in' || g.id === 'astro_out') {
          addBurst(g.x + g.w * 0.5, FLOOR_Y - 120, ['#ffd166', '#58f5cb', '#94a3b8'], 16, 220);
        }
      }
      stage.gates = stage.gates.filter(g => g.id !== 'astro_in' && g.id !== 'astro_out');
      projectiles = projectiles.filter(pr => pr.fromPlayer);
      AudioSys.sfx.chargeStop();
      AudioSys.stopMusic();
      AudioSys.sfx.chipUnlock();
      AudioSys.sfx.jump();
      player.hp = player.maxHp;
      player.weaponEnergy = player.maxWeaponEnergy;
      player.overrideGauge = 100;
      absorbSeq = {
        x: boss.x,
        y: boss.y - boss.h * 0.52,
        startY: player.y,
        targetY: Math.min(player.y - 30, FLOOR_Y - 122),
        floorY: FLOOR_Y,
        age: 0,
        dur: 2.55,
        chimeIdx: -1
      };
      addPopup(boss.x, boss.y - boss.h - 24, 'POWER SURGE!!', '#ffd166', 22);
      boss = null;
    } else {
      // STAGE CLEAR!
      for (const g of stage.gates) {
        if (g.id === 'twinkle_in') {
          addBurst(g.x + g.w * 0.5, FLOOR_Y - 120, ['#ffd166', '#58f5cb', '#94a3b8'], 16, 220);
        }
      }
      stage.gates = stage.gates.filter(g => g.id !== 'twinkle_in');
      boss = null;
      AudioSys.sfx.chargeStop();
      AudioSys.stopMusic();
      AudioSys.sfx.stageClear();
      victoryTimer = 2.8;
      addPopup(player.x, player.y - 125, 'SERAPHIM VANQUISHED!!', '#ffd166', 28);
    }
  }

  function updateEnemies(dt) {
    if (boss) return; // Boss arenas are strict 1v1; keep outside minions paused
    for (const e of enemies) {
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      const dx = player.x - e.x;
      const dist = Math.abs(dx);
      if (dist > 980) continue; // sleep offscreen

      e.timer -= dt;
      if (e.type === 'drone') {
        e.dir = dx >= 0 ? 1 : -1;
        e.x += Math.sin(worldTime * 1.6 + e.seed) * 65 * dt;
        e.y = e.baseY + Math.sin(worldTime * 3.1 + e.seed) * 26;
        if (e.timer <= 0 && dist < 640) {
          e.timer = 2.1;
          const ang = Math.atan2((player.y - 42) - e.y, dx);
          projectiles.push({
            owner: 'enemy', kind: 'orb', x: e.x, y: e.y,
            vx: Math.cos(ang) * 320, vy: Math.sin(ang) * 320,
            r: 8, dmg: 10, color: '#ff5964', life: 2.5
          });
        }
      } else if (e.type === 'met') {
        e.dir = dx >= 0 ? 1 : -1;
        if (e.state === 'idle' && e.timer <= 0) {
          e.state = 'shoot';
          e.timer = 1.1;
          for (let k = -1; k <= 1; k++) {
            const ang = (e.dir > 0 ? 0 : Math.PI) + k * 0.25;
            projectiles.push({
              owner: 'enemy', kind: 'orb', x: e.x + e.dir * 16, y: e.y - 16,
              vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340,
              r: 7, dmg: 10, color: '#ffd166', life: 2.2
            });
          }
        } else if (e.state === 'shoot' && e.timer <= 0) {
          e.state = 'idle';
          e.timer = 1.8;
        }
      } else if (e.type === 'shield') {
        e.dir = dx >= 0 ? 1 : -1;
        if (dist > 140 && dist < 560) {
          e.x += e.dir * 52 * dt;
        }
        if (e.timer <= 0 && dist < 600) {
          e.timer = 2.2;
          projectiles.push({
            owner: 'enemy', kind: 'orb', x: e.x + e.dir * 26, y: e.y - 44,
            vx: e.dir * 380, vy: 0,
            r: 9, dmg: 13, color: '#7dd3fc', life: 2.2
          });
        }
      } else if (e.type === 'hopper') {
        if (e.grounded) {
          if (e.timer <= 0) {
            e.dir = dx >= 0 ? 1 : -1;
            e.vx = e.dir * 210;
            e.vy = -560;
            e.grounded = false;
            e.timer = 1.25;
          }
        } else {
          e.vy = Math.min(MAX_FALL, e.vy + GRAVITY * 0.85 * dt);
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (e.y >= FLOOR_Y) {
            e.y = FLOOR_Y;
            e.vy = 0;
            e.vx = 0;
            e.grounded = true;
          }
        }
      } else if (e.type === 'turret') {
        if (e.timer <= 0 && dist < 540) {
          e.timer = 1.9;
          projectiles.push({
            owner: 'enemy', kind: 'orb', x: e.x, y: e.y + 18,
            vx: 0, vy: 360,
            r: 8, dmg: 11, color: '#ff6d2e', life: 2.0
          });
        }
      } else if (e.type === 'antiEddie') {
        // Flees right while bobbing — reward player for catching it!
        if (dist < 420) {
          e.x += 185 * dt;
          if (e.x > camX + GAME_W + 90) e.dead = true;
        }
      }

      // Never allow Area minions to walk/hop/flee past boss entrance shutters
      for (const g of stage.gates) {
        if (g.boss && !defeatedBosses.has(g.boss)) {
          const wallX = g.x - e.w * 0.5 - 6;
          if (e.baseX < g.x && e.x > wallX) {
            if (e.type === 'antiEddie') {
              addParticles(e.x, e.y - 30, 8, '#ffd166', 180, 4, 0.25, 0);
              e.dead = true;
            } else {
              e.x = wallX;
              if (e.vx > 0) e.vx = 0;
            }
          }
        }
      }

      // Player contact damage
      if (!e.dead && Math.abs(player.x - e.x) < (player.w + e.w) * 0.36 &&
          player.y > e.y - e.h + 8 && player.y - (player.sliding ? 44 : player.h) < e.y) {
        damagePlayer(e.type === 'shield' ? 16 : 11, e.x);
      }
    }
  }

  function updateBoss(dt) {
    if (!boss) return;
    if (boss.hitFlash > 0) boss.hitFlash -= dt;

    // Low HP battle-damage smoke puffs & warm ember streaks from battered armor vents
    const bossHpFrac = boss.maxHp ? boss.hp / boss.maxHp : 1;
    if (bossHpFrac <= 0.58) {
      boss.smokeTimer -= dt;
      if (boss.smokeTimer <= 0) {
        const critical = bossHpFrac <= 0.30;
        boss.smokeTimer = critical ? 0.08 : 0.14;
        const spreadW = boss.form === 3 ? 82 : (boss.form === 2 ? 68 : 54);
        const midY = boss.form === 3 ? 118 : (boss.form === 2 ? 105 : 74);
        const sx = boss.x + (Math.random() - 0.5) * spreadW;
        const sy = boss.y - midY + (Math.random() - 0.5) * 46;
        particles.push({
          x: sx,
          y: sy,
          vx: (Math.random() - 0.5) * 42,
          vy: -65 - Math.random() * 55,
          size: (critical ? 10 : 8) + Math.random() * 7,
          color: Math.random() < 0.28 ? '#475569' : '#2b3445',
          life: 0.62,
          age: 0,
          grav: -18
        });
        if (critical || Math.random() < 0.45) {
          particles.push({
            x: sx + (Math.random() - 0.5) * 18,
            y: sy + (Math.random() - 0.5) * 14,
            vx: (Math.random() - 0.5) * 130,
            vy: -95 - Math.random() * 75,
            size: 2.2 + Math.random() * 1.4,
            len: 9 + Math.random() * 7,
            streak: true,
            color: Math.random() < 0.5 ? '#ffd166' : '#ff6b35',
            life: 0.32,
            age: 0,
            grav: 260
          });
        }
      }
    }

    boss.dir = player.x >= boss.x ? 1 : -1;
    boss.stateTimer -= dt;

    if (boss.kind === 'astro') {
      // ASTRO-R floating infinity pattern + star rings + meteor dash
      const speed = boss.overrideActive ? 2.1 : 1.45;
      boss.x = 2075 + Math.sin(worldTime * speed) * 280;
      boss.y = 355 + Math.sin(worldTime * speed * 2) * 85;

      if (boss.state === 'intro' && boss.stateTimer <= 0) {
        boss.state = 'attack';
        boss.stateTimer = 1.4;
      } else if (boss.state === 'attack' && boss.stateTimer <= 0) {
        const atk = boss.attackIdx % 3;
        boss.attackIdx++;
        if (atk === 0) {
          // Aimed comet volley
          const n = boss.overrideActive ? 5 : 3;
          const base = Math.atan2((player.y - 42) - (boss.y - 46), player.x - boss.x);
          for (let i = 0; i < n; i++) {
            const a = base + (i - (n - 1) / 2) * 0.22;
            projectiles.push({
              owner: 'enemy', kind: 'spark', x: boss.x, y: boss.y - 46,
              vx: Math.cos(a) * (boss.overrideActive ? 430 : 350),
              vy: Math.sin(a) * (boss.overrideActive ? 430 : 350),
              r: 10, dmg: 13, color: '#93c5fd', life: 2.8
            });
          }
          AudioSys.sfx.astro();
        } else if (atk === 1) {
          // Radial cosmic burst ring
          const count = boss.overrideActive ? 10 : 6;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + worldTime;
            projectiles.push({
              owner: 'enemy', kind: 'orb', x: boss.x, y: boss.y - 46,
              vx: Math.cos(a) * 290, vy: Math.sin(a) * 290,
              r: 9, dmg: 12, color: boss.overrideActive ? '#ff9f1c' : '#a5b4fc', life: 3.0
            });
          }
        } else {
          // Meteor rain from ceiling!
          const drops = boss.overrideActive ? 5 : 3;
          for (let i = 0; i < drops; i++) {
            const mx = boss.arenaLeft + 90 + (i + 0.5) * ((boss.arenaRight - boss.arenaLeft - 180) / drops);
            projectiles.push({
              owner: 'enemy', kind: 'spark', x: mx, y: 120,
              vx: 0, vy: boss.overrideActive ? 420 : 320,
              r: 11, dmg: 14, color: '#ffd166', life: 2.4
            });
          }
        }
        boss.stateTimer = boss.overrideActive ? 1.35 : 1.85;
      }
    } else {
      // Decay visual timers, trails, and telegraphs across all 3 forms
      if (boss.recoil > 0) boss.recoil = Math.max(0, boss.recoil - dt * 4.5);
      if (boss.cannonGlow > 0) boss.cannonGlow = Math.max(0, boss.cannonGlow - dt * 1.4);
      if (boss.stunTimer > 0) boss.stunTimer = Math.max(0, boss.stunTimer - dt);
      if (boss.slashTimer > 0) boss.slashTimer = Math.max(0, boss.slashTimer - dt);
      if (boss.trails && boss.trails.length) {
        for (let i = boss.trails.length - 1; i >= 0; i--) {
          boss.trails[i].alpha -= dt * 3.1;
          if (boss.trails[i].alpha <= 0) boss.trails.splice(i, 1);
        }
      }

      // Tick arena telegraphs and fire their payloads!
      if (boss.telegraphs && boss.telegraphs.length) {
        for (let i = boss.telegraphs.length - 1; i >= 0; i--) {
          const tg = boss.telegraphs[i];
          tg.timer -= dt;
          if (tg.kind === 'funnelSight' && tg.funnel && boss.funnels) {
            tg.x1 = tg.funnel.x;
            tg.y1 = tg.funnel.y;
          }
          if (tg.timer <= 0) {
            if (tg.kind === 'railLine') {
              const bDir = tg.x2 >= tg.x1 ? 1 : -1;
              projectiles.push({
                owner: 'enemy', kind: 'railBeam',
                x: boss.x + bDir * 44, y: tg.y,
                vx: bDir * 1080, vy: 0,
                r: 18, dmg: 18, life: 1.4
              });
              boss.recoil = 1.0;
              boss.cannonGlow = 1.0;
              shake = Math.max(shake, 9);
              AudioSys.sfx.chargeShot(2);
            } else if (tg.kind === 'pillarWarn') {
              projectiles.push({
                owner: 'enemy', kind: 'judgmentPillar',
                x: tg.x, y: FLOOR_Y,
                vx: 0, vy: 0,
                w: tg.w || 54, r: 26, dmg: 18, pierce: true, life: 0.42
              });
              shake = Math.max(shake, 8);
              AudioSys.sfx.fireworkPop();
              addParticles(tg.x, FLOOR_Y - 12, 10, '#fde68a', 260, 4.5, 0.35, 160);
            } else if (tg.kind === 'funnelSight') {
              const ang = Math.atan2(tg.y2 - tg.y1, tg.x2 - tg.x1);
              projectiles.push({
                owner: 'enemy', kind: 'funnelShot',
                x: tg.x1, y: tg.y1,
                vx: Math.cos(ang) * 690, vy: Math.sin(ang) * 690,
                r: 9, dmg: 12, life: 1.9
              });
              if (tg.funnel) tg.funnel.firing = 0.18;
              AudioSys.sfx.shoot(true);
            }
            boss.telegraphs.splice(i, 1);
          }
        }
      }

      // ===== TRANSFORMATION CINEMATIC SEQUENCE =====
      if (boss.state === 'transforming') {
        boss.transformTimer -= dt;
        const targetMaxHp = boss.transformTarget === 3 ? 860 : 680;
        const dur = boss.transformTarget === 3 ? 2.2 : 1.9;
        const prog = Math.max(0, Math.min(1, 1 - boss.transformTimer / dur));
        boss.hp = Math.round(targetMaxHp * prog);
        boss.maxHp = targetMaxHp;
        if (Math.random() < 0.72) {
          addParticles(
            boss.x + (Math.random() - 0.5) * 110,
            boss.y - 60 - Math.random() * 140,
            2, boss.transformTarget === 3 ? '#ff5964' : '#ffd166', 240, 4.5, 0.32, -80
          );
        }
        if (boss.transformTarget === 3) {
          boss.y += (340 - boss.y) * Math.min(1, dt * 2.5);
          boss.grounded = false;
        }
        if (boss.transformTimer <= 0) {
          const nf = boss.transformTarget;
          boss.form = nf;
          boss.transformTarget = 0;
          boss.phase = 1;
          boss.attackIdx = 0;
          boss.hp = targetMaxHp;
          boss.maxHp = targetMaxHp;
          if (nf === 2) {
            boss.name = 'RX-78-FA FULL ARMOR';
            boss.w = 154;
            boss.h = 196;
            boss.y = FLOOR_Y;
            boss.grounded = true;
            boss.overrideActive = false;
          } else {
            boss.name = 'RX-78-EX SERAPHIM';
            boss.w = 162;
            boss.h = 218;
            boss.y = 330;
            boss.grounded = false;
            boss.overrideActive = true;
            boss.funnelMode = 'orbit';
            boss.funnelTimer = 0;
            boss.funnels = [];
            for (let f = 0; f < 6; f++) {
              boss.funnels.push({
                x: boss.x + Math.cos((f / 6) * Math.PI * 2) * 135,
                y: boss.y - 110 + Math.sin((f / 6) * Math.PI * 2) * 85,
                tx: boss.x,
                ty: boss.y - 110,
                angle: 0,
                firing: 0
              });
            }
          }
          boss.state = 'think';
          boss.stateTimer = 0.85;
          activeBossBanner = { name: boss.name, timer: 1.6 };
          addBurst(boss.x, boss.y - boss.h * 0.55, nf === 3 ? ['#ff4d6d', '#ffd166', '#ffffff'] : ['#ffd166', '#f59e0b', '#ffffff'], 32, 420);
          shake = 18;
        }
        return;
      }

      const form = boss.form || 1;
      if (form === 1) {
        // ===== STAGE 1: RX-78-2 GUNDAM (Classic Vanguard) =====
        if (boss.dashTimer > 0) {
          boss.dashTimer -= dt;
          boss.x = Math.max(boss.arenaLeft + 48, Math.min(boss.arenaRight - 48, boss.x + boss.dashDir * 560 * dt));
        }
        if (boss.shieldUp) {
          boss.shieldTimer -= dt;
          if (boss.shieldTimer <= 0) boss.shieldUp = false;
        }
        if (!boss.grounded) {
          boss.vy = Math.min(MAX_FALL, boss.vy + GRAVITY * 0.9 * dt);
          boss.x += boss.vx * dt;
          boss.y += boss.vy * dt;
          boss.x = Math.max(boss.arenaLeft + 44, Math.min(boss.arenaRight - 44, boss.x));
          if (boss.y >= FLOOR_Y) {
            boss.y = FLOOR_Y;
            boss.vy = 0;
            boss.vx = 0;
            boss.grounded = true;
            AudioSys.sfx.land();
            addParticles(boss.x, boss.y - 4, 8, '#ffd166', 140, 4, 0.25, 0);
          }
        }

        if (boss.state === 'intro' && boss.stateTimer <= 0) {
          boss.state = 'think';
          boss.stateTimer = 0.7;
        } else if (boss.state === 'think' && boss.stateTimer <= 0 && boss.grounded) {
          const atk = boss.attackIdx % 3;
          boss.attackIdx++;
          if (atk === 0) {
            const shots = boss.overrideActive ? 2 : 1;
            for (let s = 0; s < shots; s++) {
              const ang = Math.atan2((player.y - 60) - (boss.y - 56), player.x - boss.x) + (s - (shots - 1) / 2) * 0.28;
              projectiles.push({
                owner: 'enemy', kind: 'firework',
                x: boss.x + boss.dir * 38, y: boss.y - 56,
                vx: Math.cos(ang) * 410, vy: Math.sin(ang) * 410,
                r: 12, dmg: 14, splitTimer: 0.62, life: 2.0
              });
            }
            AudioSys.sfx.fireworkPop();
            boss.stateTimer = boss.overrideActive ? 0.95 : 1.35;
          } else if (atk === 1) {
            boss.shieldUp = true;
            boss.shieldTimer = 1.05;
            boss.dashDir = boss.dir;
            boss.dashTimer = 0.36;
            boss.slashTimer = 0.3;
            AudioSys.sfx.katana(boss.overrideActive);
            projectiles.push({
              owner: 'enemy', kind: 'firework',
              x: boss.x + boss.dir * 42, y: boss.y - 54,
              vx: boss.dir * (boss.overrideActive ? 500 : 410), vy: 0,
              r: 12, dmg: 14, splitTimer: 0.72, life: 1.9
            });
            boss.stateTimer = boss.overrideActive ? 1.0 : 1.35;
          } else {
            const n = boss.overrideActive ? 3 : 2;
            for (let i = 0; i < n; i++) {
              projectiles.push({
                owner: 'enemy', kind: 'firework',
                x: boss.x + boss.dir * 36,
                y: boss.y - 42 - i * 38,
                vx: boss.dir * (430 + i * 35),
                vy: -40 + i * 18,
                r: 11, dmg: 14, splitTimer: 0.72 + i * 0.12, life: 2.2
              });
            }
            AudioSys.sfx.fireworkPop();
            boss.stateTimer = boss.overrideActive ? 1.05 : 1.5;
          }
        }
      } else if (form === 2) {
        // ===== STAGE 2: RX-78-FA FULL ARMOR (Heavy Artillery Juggernaut) =====
        if (boss.dashTimer > 0) {
          boss.dashTimer -= dt;
          boss.x = Math.max(boss.arenaLeft + 68, Math.min(boss.arenaRight - 68, boss.x + boss.dashDir * 290 * dt));
        }
        if (boss.shieldUp) {
          boss.shieldTimer -= dt;
          if (boss.shieldTimer <= 0) boss.shieldUp = false;
        }
        if (!boss.grounded) {
          boss.vy = Math.min(MAX_FALL, boss.vy + GRAVITY * 1.02 * dt);
          boss.x += boss.vx * dt;
          boss.y += boss.vy * dt;
          boss.x = Math.max(boss.arenaLeft + 68, Math.min(boss.arenaRight - 68, boss.x));
          if (boss.y >= FLOOR_Y) {
            boss.y = FLOOR_Y;
            boss.vy = 0;
            boss.vx = 0;
            boss.grounded = true;
            if (boss.slamPending) {
              boss.slamPending = false;
              shake = 18;
              AudioSys.sfx.bossExplode();
              addBurst(boss.x, FLOOR_Y - 10, ['#f97316', '#fde68a', '#ffffff'], 24, 320);
              for (const wDir of [-1, 1]) {
                projectiles.push({
                  owner: 'enemy', kind: 'floorWave',
                  x: boss.x + wDir * 44, y: FLOOR_Y - 10,
                  vx: wDir * 440, vy: 0,
                  r: 24, dmg: 16, pierce: true, life: 2.2
                });
              }
            }
          }
        }

        if (boss.state === 'think' && boss.stateTimer <= 0 && boss.grounded && boss.stunTimer <= 0) {
          const atk = boss.attackIdx % 4;
          boss.attackIdx++;
          if (atk === 0) {
            // Twin Shoulder Rail Beams with staggered laser-sight telegraphs!
            boss.cannonGlow = 1.0;
            const bDir = boss.dir;
            const xEnd = bDir > 0 ? boss.arenaRight + 60 : boss.arenaLeft - 60;
            const yA = Math.max(260, Math.min(FLOOR_Y - 38, player.y - 46));
            const yB = Math.max(230, Math.min(FLOOR_Y - 115, yA - 92));
            boss.telegraphs.push(
              { kind: 'railLine', x1: boss.x + bDir * 40, x2: xEnd, y: yA, timer: 0.72, max: 0.72 },
              { kind: 'railLine', x1: boss.x + bDir * 40, x2: xEnd, y: yB, timer: 1.06, max: 1.06 }
            );
            AudioSys.sfx.astro();
            boss.stateTimer = 1.65;
          } else if (atk === 1) {
            // Homing Forearm Missile Salvo (6 arcing micro-missiles, deflectable!)
            for (let m = 0; m < 6; m++) {
              const ang = -Math.PI * 0.5 + (m - 2.5) * 0.28 + boss.dir * 0.2;
              projectiles.push({
                owner: 'enemy', kind: 'missile', homingEnemy: true,
                x: boss.x + boss.dir * 38, y: boss.y - 122,
                vx: Math.cos(ang) * 320, vy: Math.sin(ang) * 320 - 60,
                r: 10, dmg: 13, life: 2.35
              });
            }
            AudioSys.sfx.fireworkPop();
            boss.recoil = 0.8;
            boss.stateTimer = 1.55;
          } else if (atk === 2) {
            // Thruster Mortar Ground Slam -> rolling molten floor shockwaves!
            const targetX = Math.max(boss.arenaLeft + 100, Math.min(boss.arenaRight - 100, player.x));
            boss.grounded = false;
            boss.slamPending = true;
            boss.vy = -780;
            boss.vx = Math.max(-440, Math.min(440, (targetX - boss.x) * 1.15));
            AudioSys.sfx.slide();
            boss.stateTimer = 1.75;
          } else {
            // Fortress Guard advance + heavy cannon burst (guard-breaking stuns!)
            boss.shieldUp = true;
            boss.shieldTimer = 1.45;
            boss.dashDir = boss.dir;
            boss.dashTimer = 0.85;
            for (let i = 0; i < 3; i++) {
              projectiles.push({
                owner: 'enemy', kind: 'orb',
                x: boss.x + boss.dir * 52, y: boss.y - 96 - (i - 1) * 26,
                vx: boss.dir * (430 + i * 30), vy: (i - 1) * 55,
                r: 10, dmg: 13, color: '#fbbf24', life: 2.1
              });
            }
            AudioSys.sfx.shoot(true);
            boss.stateTimer = 1.6;
          }
        }
      } else {
        // ===== STAGE 3: RX-78-EX SERAPHIM (Winged Final Form + 6 Funnels) =====
        const enraged = boss.hp / boss.maxHp <= 0.42;
        if (boss.funnelTimer > 0) {
          boss.funnelTimer -= dt;
          if (boss.funnelTimer <= 0) boss.funnelMode = 'orbit';
        }

        // Update 6 floating Funnel Bits
        if (boss.funnels && boss.funnels.length) {
          for (let f = 0; f < boss.funnels.length; f++) {
            const fn = boss.funnels[f];
            if (fn.firing > 0) fn.firing = Math.max(0, fn.firing - dt);
            if (boss.funnelMode === 'orbit') {
              const a = worldTime * (enraged ? 2.6 : 1.7) + (f / boss.funnels.length) * Math.PI * 2;
              fn.tx = boss.x + Math.cos(a) * 145;
              fn.ty = boss.y - 122 + Math.sin(a) * 82;
              fn.angle = Math.atan2(player.y - 46 - fn.y, player.x - fn.x);
            }
            fn.x += (fn.tx - fn.x) * Math.min(1, dt * 6.5);
            fn.y += (fn.ty - fn.y) * Math.min(1, dt * 6.5);
            if (boss.funnelMode === 'attack') {
              fn.angle = Math.atan2(player.y - 46 - fn.y, player.x - fn.x);
            }
          }
        }

        // Hover flight motion when not mid-warp-slash
        if (boss.dashTimer > 0) {
          boss.dashTimer -= dt;
          if (Math.random() < 0.72) {
            boss.trails.push({ x: boss.x, y: boss.y, dir: boss.dir, alpha: 0.9 });
          }
          boss.x = Math.max(boss.arenaLeft + 74, Math.min(boss.arenaRight - 74, boss.x + boss.dashDir * (enraged ? 860 : 720) * dt));
        } else {
          const midX = (boss.arenaLeft + boss.arenaRight) * 0.5;
          const hoverTx = midX + Math.sin(worldTime * (enraged ? 1.4 : 0.9)) * 280;
          const hoverTy = 325 + Math.sin(worldTime * 1.65) * 58;
          boss.x += (hoverTx - boss.x) * Math.min(1, dt * 2.2);
          boss.y += (hoverTy - boss.y) * Math.min(1, dt * 2.2);
        }

        // Multi-warp slash chain continuation
        if (boss.dashCount > 0) {
          boss.dashStepTimer -= dt;
          if (boss.dashStepTimer <= 0) {
            boss.dashCount--;
            boss.trails.push({ x: boss.x, y: boss.y, dir: boss.dir, alpha: 0.95 });
            const side = player.x > (boss.arenaLeft + boss.arenaRight) * 0.5 ? -1 : 1;
            boss.x = Math.max(boss.arenaLeft + 88, Math.min(boss.arenaRight - 88, player.x + side * 240));
            boss.y = Math.max(270, Math.min(FLOOR_Y - 12, player.y + 4));
            boss.dir = player.x >= boss.x ? 1 : -1;
            boss.dashDir = boss.dir;
            boss.dashTimer = 0.28;
            boss.slashTimer = 0.32;
            boss.dashStepTimer = enraged ? 0.52 : 0.62;
            AudioSys.sfx.katana(true);
            // Wide slash shockwave dart
            projectiles.push({
              owner: 'enemy', kind: 'funnelShot',
              x: boss.x + boss.dir * 52, y: boss.y - 84,
              vx: boss.dir * (enraged ? 620 : 520), vy: 0,
              r: 12, dmg: 15, life: 1.6
            });
          }
        }

        if (boss.state === 'think' && boss.stateTimer <= 0 && boss.dashCount === 0) {
          const atk = boss.attackIdx % 4;
          boss.attackIdx++;
          if (atk === 0 && boss.funnels && boss.funnels.length) {
            // Funnel Crossfire Matrix!
            boss.funnelMode = 'attack';
            boss.funnelTimer = 2.0;
            const span = boss.arenaRight - boss.arenaLeft - 140;
            for (let f = 0; f < boss.funnels.length; f++) {
              const fn = boss.funnels[f];
              fn.tx = boss.arenaLeft + 70 + (f / (boss.funnels.length - 1)) * span;
              fn.ty = 170 + (f % 2) * 145;
              const tDelay = (enraged ? 0.65 : 0.78) + f * (enraged ? 0.12 : 0.16);
              boss.telegraphs.push({
                kind: 'funnelSight', funnel: fn,
                x1: fn.x, y1: fn.y,
                x2: player.x, y2: player.y - 46,
                timer: tDelay, max: tDelay
              });
            }
            AudioSys.sfx.astro();
            boss.stateTimer = enraged ? 1.6 : 1.95;
          } else if (atk === 1) {
            // Seraphim Warp-Slash Multi-Combo!
            boss.dashCount = enraged ? 3 : 2;
            boss.dashStepTimer = 0.05;
            boss.stateTimer = enraged ? 1.95 : 2.15;
          } else if (atk === 2) {
            // Judgment Sky-Spear Rain with dodgeable gaps!
            const count = enraged ? 6 : 5;
            const span = boss.arenaRight - boss.arenaLeft - 110;
            const offset = Math.random() * 55;
            for (let i = 0; i < count; i++) {
              const px = boss.arenaLeft + 55 + offset + i * (span / count);
              const delay = (enraged ? 0.78 : 0.92) + (i % 2) * 0.22;
              boss.telegraphs.push({
                kind: 'pillarWarn', x: px, w: 56,
                timer: delay, max: delay
              });
            }
            AudioSys.sfx.overrideOn();
            boss.stateTimer = enraged ? 1.7 : 2.0;
          } else {
            // Eclipse Double-Spiral Starburst + splitting firework!
            const arms = enraged ? 14 : 10;
            boss.spiralAngle += 0.45;
            for (let k = 0; k < arms; k++) {
              const a = boss.spiralAngle + (k / arms) * Math.PI * 2;
              const spd = k % 2 === 0 ? 340 : 250;
              projectiles.push({
                owner: 'enemy', kind: 'spark',
                x: boss.x, y: boss.y - 115,
                vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
                r: 9, dmg: 13, color: k % 2 === 0 ? '#ff4d6d' : '#ffd166', life: 2.8
              });
            }
            const fAng = Math.atan2((player.y - 46) - (boss.y - 115), player.x - boss.x);
            projectiles.push({
              owner: 'enemy', kind: 'firework',
              x: boss.x, y: boss.y - 115,
              vx: Math.cos(fAng) * 440, vy: Math.sin(fAng) * 440,
              r: 12, dmg: 14, splitTimer: 0.58, life: 2.0
            });
            AudioSys.sfx.fireworkPop();
            boss.stateTimer = enraged ? 1.35 : 1.75;
          }
        }
      }
    }

    // Boss contact damage (disabled during transformation cinematic)
    if (boss.state !== 'transforming' &&
        Math.abs(player.x - boss.x) < (player.w + boss.w) * 0.36 &&
        player.y > boss.y - boss.h + 10 && player.y - (player.sliding ? 44 : player.h) < boss.y) {
      damagePlayer(boss.form === 3 ? 20 : (boss.overrideActive ? 18 : 14), boss.x);
    }
  }

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      if (!pr || pr.dead) {
        if (i < projectiles.length) projectiles.splice(i, 1);
        continue;
      }
      pr.life -= dt;

      // Homing Astro Meteor logic (player)
      if (pr.homing && pr.owner === 'player') {
        let target = null;
        let best = 620;
        if (boss && boss.state !== 'transforming') {
          const d = Math.hypot(boss.x - pr.x, (boss.y - 48) - pr.y);
          if (d < best) { best = d; target = { x: boss.x, y: boss.y - 48 }; }
        }
        for (const e of enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - pr.x, (e.y - e.h * 0.5) - pr.y);
          if (d < best) { best = d; target = { x: e.x, y: e.y - e.h * 0.5 }; }
        }
        if (target) {
          const ang = Math.atan2(target.y - pr.y, target.x - pr.x);
          const cur = Math.atan2(pr.vy, pr.vx);
          let diff = ang - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const spd = 610;
          const newA = cur + diff * Math.min(1, dt * 8.5);
          pr.vx = Math.cos(newA) * spd;
          pr.vy = Math.sin(newA) * spd;
        }
      }

      // Form 2 Full Armor enemy homing micro-missiles (deflectable & dodgeable!)
      if (pr.homingEnemy && pr.owner === 'enemy' && pr.life > 0.35) {
        const tx = player.x, ty = player.y - 46;
        const ang = Math.atan2(ty - pr.y, tx - pr.x);
        const cur = Math.atan2(pr.vy, pr.vx);
        let diff = ang - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const spd = 345;
        const newA = cur + Math.max(-dt * 2.6, Math.min(dt * 2.6, diff));
        pr.vx = Math.cos(newA) * spd;
        pr.vy = Math.sin(newA) * spd;
      }

      if (pr.grav) pr.vy += pr.grav * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Twinkle Girl / RX-78-2 splitting firework rockets -> 8-direction starburst!
      if (pr.kind === 'firework' && pr.splitTimer !== undefined) {
        pr.splitTimer -= dt;
        if (pr.splitTimer <= 0) {
          AudioSys.sfx.fireworkPop();
          const cols = ['#ffd166', '#ff5964', '#58f5cb', '#ffffff'];
          addBurst(pr.x, pr.y, cols, 12, 180);
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            projectiles.push({
              owner: 'enemy', kind: 'spark', x: pr.x, y: pr.y,
              vx: Math.cos(a) * 290, vy: Math.sin(a) * 290,
              r: 8, dmg: 11, color: cols[k % cols.length], life: 1.9
            });
          }
          projectiles.splice(i, 1);
          continue;
        }
      }

      // Offscreen or expired (keep vertical judgmentPillar anchored to FLOOR_Y)
      const outY = pr.kind === 'judgmentPillar' ? false : (pr.y < -180 || pr.y > GAME_H + 120);
      if (pr.life <= 0 || pr.x < camX - 260 || pr.x > camX + GAME_W + 260 || outY) {
        projectiles.splice(i, 1);
        continue;
      }

      // Directional exhaust & crescent wake particles
      if (pr.kind === 'wave') {
        const sp = Math.hypot(pr.vx, pr.vy) || 1;
        const ux = pr.vx / sp, uy = pr.vy / sp;
        const px = -uy, py = ux;
        const halfH = pr.powered ? 72 : 50;
        const tipX = pr.powered ? -24 : -18;
        const backX = pr.powered ? 2 : 1;
        const wakeCount = pr.powered ? 9 : 6;
        for (let k = 0; k < wakeCount; k++) {
          const f = (Math.random() * 2 - 1) * 0.95;
          const tNorm = 0.5 + f * 0.5;
          // Follow the concave trailing edge of the crescent blade
          const curveX = (1 - tNorm) * (1 - tNorm) * tipX + 2 * (1 - tNorm) * tNorm * (2 * backX - tipX) + tNorm * tNorm * tipX;
          const offsetBack = -(2 + Math.random() * 14);
          const ox = pr.x + ux * (curveX + offsetBack) + px * (f * halfH);
          const oy = pr.y + uy * (curveX + offsetBack) + py * (f * halfH);
          const driftBack = -(85 + Math.random() * 195);
          const fanSide = f * (28 + Math.random() * 64) + (Math.random() - 0.5) * 32;
          const isDustDot = Math.random() < 0.28;
          const colPick = Math.random();
          const pCol = pr.powered
            ? (colPick < 0.58 ? '#ffffff' : colPick < 0.82 ? '#ffe082' : '#ff6b8b')
            : (colPick < 0.62 ? '#ffffff' : colPick < 0.86 ? '#a7ffdf' : '#2efca8');
          particles.push({
            x: ox,
            y: oy,
            vx: ux * driftBack + px * fanSide,
            vy: uy * driftBack + py * fanSide,
            size: isDustDot ? (1.4 + Math.random() * 2.1) : (1.5 + Math.random() * 1.9),
            len: isDustDot ? 0 : (10 + Math.random() * 16),
            color: pCol,
            life: isDustDot ? (0.18 + Math.random() * 0.22) : (0.16 + Math.random() * 0.18),
            age: 0,
            grav: 0,
            drag: 2.8,
            streak: !isDustDot
          });
        }
      } else if (pr.kind === 'finalCharge' && Math.random() < 0.9) {
        const sp = Math.hypot(pr.vx, pr.vy) || 1;
        const ux = pr.vx / sp, uy = pr.vy / sp;
        const spread = (Math.random() - 0.5) * 90;
        addParticles(pr.x - ux * 40 - uy * spread, pr.y - uy * 40 + ux * spread, 2, Math.random() < 0.5 ? '#ffd166' : '#ff4d6d', 120, 6, 0.28, 0);
      } else if (pr.kind === 'charge2' && Math.random() < 0.65) {
        const sp = Math.hypot(pr.vx, pr.vy) || 1;
        const ux = pr.vx / sp, uy = pr.vy / sp;
        const spread = (Math.random() - 0.5) * 32;
        addParticles(pr.x - ux * 18 - uy * spread, pr.y - uy * 18 + ux * spread, 1, '#ffd166', 90, 4, 0.22, 0);
      } else if (pr.kind === 'astro' || pr.kind === 'missile') {
        const sp = Math.hypot(pr.vx, pr.vy) || 1;
        const ux = pr.vx / sp, uy = pr.vy / sp;
        const tail = pr.kind === 'astro' ? 28 : 20;
        const tx = pr.x - ux * tail;
        const ty = pr.y - uy * tail;
        if (Math.random() < 0.85) {
          particles.push({
            x: tx + (Math.random() - 0.5) * 6,
            y: ty + (Math.random() - 0.5) * 6,
            vx: -ux * (35 + Math.random() * 40) + (Math.random() - 0.5) * 28,
            vy: -uy * (35 + Math.random() * 40) + (Math.random() - 0.5) * 28 - 10,
            size: pr.kind === 'astro' ? (5 + Math.random() * 5) : (3.5 + Math.random() * 4),
            color: Math.random() < 0.35 ? '#fb923c' : '#cbd5e1',
            life: 0.30 + Math.random() * 0.2,
            age: 0,
            grav: -18,
            drag: 2.2
          });
        }
        if (pr.kind === 'astro' && Math.random() < 0.55) {
          addParticles(tx, ty, 1, Math.random() < 0.5 ? '#fde047' : '#ff6b4a', 75, 2.8, 0.18, 0);
        }
      }

      let removed = false;
      if (pr.owner === 'player') {
        // Hit enemies
        for (const e of enemies) {
          if (e.dead) continue;
          if (pr.hitSet && pr.hitSet.has(e.id)) continue;
          if (Math.abs(pr.x - e.x) < pr.r + e.w * 0.45 && pr.y + pr.r > e.y - e.h && pr.y - pr.r < e.y) {
            if (pr.hitSet) pr.hitSet.add(e.id);
            const hitDir = Math.abs(pr.vx) < Math.abs(pr.vy) * 0.55 ? e.dir : Math.sign(pr.vx || 1);
            hitEnemy(e, pr.dmg, pr.guardBreak, hitDir);
            if (pr.awakened && player && player.hp < player.maxHp) {
              player.hp = Math.min(player.maxHp, player.hp + 1);
            }
            if (!pr.pierce) {
              removed = true;
              break;
            }
          }
        }
        // Hit boss
        if (!removed && boss && !(pr.hitSet && pr.hitSet.has('boss'))) {
          if (Math.abs(pr.x - boss.x) < pr.r + boss.w * 0.46 &&
              pr.y + pr.r > boss.y - boss.h && pr.y - pr.r < boss.y) {
            if (pr.hitSet) pr.hitSet.add('boss');
            hitBoss(pr.dmg, pr.guardBreak, pr.kind === 'astro');
            if (pr.awakened && player && player.hp < player.maxHp) {
              player.hp = Math.min(player.maxHp, player.hp + 2);
            }
            if (!pr.pierce) removed = true;
            else {
              addParticles(pr.x, pr.y, 10, '#ffe588', 220, 5, 0.28, 0);
            }
          }
        }
      } else {
        // Enemy projectile hitting player
        const effH = player.sliding ? 44 : player.h;
        if (pr.kind === 'judgmentPillar') {
          if (Math.abs(player.x - pr.x) < (pr.w || 54) * 0.42 + player.w * 0.28) {
            damagePlayer(pr.dmg, pr.x);
          }
        } else if (pr.kind === 'railBeam') {
          if (Math.abs(pr.x - player.x) < 58 + player.w * 0.34 &&
              Math.abs(pr.y - (player.y - effH * 0.5)) < 14 + effH * 0.46) {
            damagePlayer(pr.dmg, pr.x);
            removed = true;
          }
        } else if (pr.kind === 'floorWave') {
          if (Math.abs(pr.x - player.x) < 22 + player.w * 0.32 &&
              player.y > FLOOR_Y - 38) {
            damagePlayer(pr.dmg, pr.x);
          }
        } else if (Math.abs(pr.x - player.x) < pr.r + player.w * 0.36 &&
                   pr.y + pr.r > player.y - effH + 6 && pr.y - pr.r < player.y - 4) {
          damagePlayer(pr.dmg, pr.x);
          removed = true;
        }
      }

      if (removed && i < projectiles.length) projectiles.splice(i, 1);
    }
    // Sweep any enemy projectiles marked dead mid-loop (e.g. during boss transformation)
    for (let i = projectiles.length - 1; i >= 0; i--) {
      if (!projectiles[i] || projectiles[i].dead) projectiles.splice(i, 1);
    }
  }

  function updatePickups(dt) {
    const magnet = selectedChipId === 'classic' ? 90 : 48;
    for (const pk of pickups) {
      if (pk.taken) continue;
      const d = Math.hypot(player.x - pk.x, (player.y - 38) - pk.y);
      if (d < 46 + magnet * 0.25) {
        pk.taken = true;
        if (pk.kind === 'hp' || pk.kind === 'hpBig') {
          player.hp = Math.min(player.maxHp, player.hp + (pk.kind === 'hpBig' ? 40 : 18));
          AudioSys.sfx.pickup('hp');
          addPopup(pk.x, pk.y - 18, pk.kind === 'hpBig' ? '+40 HP' : '+18 HP', '#4ade80', 14);
        } else {
          player.weaponEnergy = Math.min(player.maxWeaponEnergy, player.weaponEnergy + (pk.kind === 'energyBig' ? 48 : 22));
          AudioSys.sfx.pickup('weapon');
          addPopup(pk.x, pk.y - 18, '+ENERGY', '#58f5cb', 14);
        }
      }
    }

    for (const b of bolts) {
      if (b.taken) continue;
      const d = Math.hypot(player.x - b.x, (player.y - 40) - b.y);
      if (d < 42 + magnet) {
        b.taken = true;
        collectedBoltIds.add(b.id);
        boltsFound++;
        score += Math.round(500 * CHIPS[selectedChipId].scoreMult);
        AudioSys.sfx.pickup('bolt');
        addBurst(b.x, b.y, ['#ffd166', '#ffffff', '#58f5cb'], 14, 220);
        addPopup(b.x, b.y - 26, `BOLT ${boltsFound}/6`, '#ffd166', 18);
        if (boltsFound >= 6 && !awakenedUnlocked) {
          awakenPlayer();
        }
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.age += dt;
      if (pt.age >= pt.life) {
        particles.splice(i, 1);
        continue;
      }
      if (pt.drag) {
        const damp = Math.exp(-pt.drag * dt);
        pt.vx *= damp;
        pt.vy *= damp;
      }
      pt.vy += pt.grav * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  function updateExplosions(dt) {
    for (let i = blasts.length - 1; i >= 0; i--) {
      const bl = blasts[i];
      bl.age += dt;
      if (bl.smoke && bl.age > 0) bl.y -= dt * 28;
      if (bl.age >= bl.life) blasts.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.life) shockwaves.splice(i, 1);
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.age += dt;
      if (d.age >= d.life) {
        debris.splice(i, 1);
        continue;
      }
      d.vy += 860 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
      if (d.y > FLOOR_Y - 4 && d.vy > 0) {
        d.y = FLOOR_Y - 4;
        d.vy *= -0.42;
        d.vx *= 0.68;
        d.vrot *= 0.6;
        d.bounces++;
      }
      if (d.hot && Math.random() < 0.25) {
        particles.push({
          x: d.x, y: d.y,
          vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30,
          size: 3.5, color: Math.random() < 0.5 ? '#f29e44' : '#3a302b',
          life: 0.35, age: 0, grav: -25
        });
      }
    }
  }

  function updatePopups(dt) {
    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.age += dt;
      pp.y += pp.vy * dt;
      pp.vy *= 0.96;
      if (pp.age >= pp.life) popups.splice(i, 1);
    }
  }

  function updateCamera(dt) {
    let targetX = player.x - GAME_W * 0.36;
    if (boss) {
      targetX = boss.kind === 'astro' ? 1620 : 5180;
    }
    targetX = Math.max(0, Math.min(stage.worldW - GAME_W, targetX));
    camX += (targetX - camX) * Math.min(1, dt * 6.5);
  }

  function computeRank() {
    let pts = 0;
    if (runTime < 110) pts += 35;
    else if (runTime < 165) pts += 26;
    else if (runTime < 230) pts += 18;
    else pts += 10;

    if (damageTaken <= 40) pts += 35;
    else if (damageTaken <= 100) pts += 26;
    else if (damageTaken <= 170) pts += 18;
    else pts += 10;

    pts += boltsFound * 5;
    pts -= retries * 8;
    if (maxCombo >= 8) pts += 6;

    if (pts >= 92) return 'S+';
    if (pts >= 80) return 'S';
    if (pts >= 65) return 'A';
    if (pts >= 48) return 'B';
    return 'C';
  }

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    const ds = Math.floor((s % 1) * 10);
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${ds}`;
  }

  function showClearScreen() {
    mode = 'clear';
    clearAllInputs();
    syncTouchControlsVisibility();
    const rank = computeRank();
    document.getElementById('clear-rank').textContent = rank;
    document.getElementById('clear-time').textContent = formatTime(runTime);
    document.getElementById('clear-score').textContent = Math.round(score).toLocaleString();
    document.getElementById('clear-bolts').textContent = `${boltsFound} / 6`;
    document.getElementById('clear-dmg').textContent = `${damageTaken}`;
    document.getElementById('clear-combo').textContent = `×${maxCombo}`;
    document.getElementById('clear-retries').textContent = `${retries}`;
    clearScreen.classList.remove('hidden');
  }

  // Rendering
  function draw() {
    ctx.save();
    // Apply screen shake
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Background layer
    const bgArea = mode === 'title' ? 3 : currentAreaId;
    Renderer.drawBackground(ctx, mode === 'title' ? worldTime * 28 : camX, worldTime, bgArea, bgFireworks);

    if (mode !== 'title' && stage) {
      ctx.save();
      if (absorbSeq && player) {
        // Dragon Ball Z dramatic camera zoom-in centered on the levitating Gundam!
        const zp = Math.min(1, absorbSeq.age / 0.72);
        const easeZ = 1 - Math.pow(1 - zp, 3);
        const camZoom = 1 + easeZ * 0.74;
        const startCx = Math.round(camX) + GAME_W * 0.5;
        const startCy = GAME_H * 0.5;
        const targetCx = player.x;
        const targetCy = player.y - 54;
        const viewCx = startCx + (targetCx - startCx) * easeZ;
        const viewCy = startCy + (targetCy - startCy) * easeZ;
        ctx.translate(GAME_W * 0.5, GAME_H * 0.5);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-viewCx, -viewCy);
      } else {
        ctx.translate(-Math.round(camX), 0);
      }

      // World platforms
      for (const pl of stage.platforms) {
        if (pl.x + pl.w < camX - 80 || pl.x > camX + GAME_W + 80) continue;
        Renderer.drawPlatform(ctx, pl, worldTime);
      }

      // Movers
      for (const m of stage.movers) {
        Renderer.drawPlatform(ctx, m, worldTime);
      }

      // Checkpoints (weathered stone pedestal + tarnished bronze banner & muted beacon)
      for (const cp of stage.checkpoints) {
        ctx.save();
        ctx.fillStyle = Renderer.getPattern('sandstoneCap', ctx) || '#7c6b53';
        ctx.fillRect(cp.x - 14, cp.y - 12, 28, 12);
        ctx.strokeStyle = '#1f1710';
        ctx.lineWidth = 2;
        ctx.strokeRect(cp.x - 14, cp.y - 12, 28, 12);
        ctx.fillStyle = Renderer.getPattern(cp.activated ? 'brass' : 'iron', ctx) || (cp.activated ? '#8e7142' : '#4a4138');
        ctx.fillRect(cp.x - 4, cp.y - 72, 8, 60);
        ctx.strokeRect(cp.x - 4, cp.y - 72, 8, 60);
        // Worn hanging cloth pennant
        ctx.fillStyle = cp.activated ? '#3d7d74' : '#6c5840';
        ctx.beginPath();
        ctx.moveTo(cp.x + 4, cp.y - 68);
        ctx.lineTo(cp.x + 36, cp.y - 54 + Math.sin(worldTime * 5 + cp.x) * 2);
        ctx.lineTo(cp.x + 4, cp.y - 40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Subtle glowing beacon crystal atop brazier
        if (cp.activated) {
          const cg = ctx.createRadialGradient(cp.x, cp.y - 78, 2, cp.x, cp.y - 78, 22);
          cg.addColorStop(0, 'rgba(116, 212, 200, 0.72)');
          cg.addColorStop(1, 'rgba(64, 148, 142, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(cp.x, cp.y - 78, 22, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = cp.activated ? '#7ccbc2' : '#71767d';
        ctx.beginPath();
        ctx.moveTo(cp.x, cp.y - 88);
        ctx.lineTo(cp.x + 7, cp.y - 78);
        ctx.lineTo(cp.x, cp.y - 68);
        ctx.lineTo(cp.x - 7, cp.y - 78);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Bounce pads (forged iron hydraulic piston with tarnished bronze cap)
      for (const pad of stage.bouncePads) {
        const stretch = pad.bounceAnim > 0 ? 11 : 0;
        ctx.save();
        ctx.fillStyle = Renderer.getPattern('iron', ctx) || '#2f2a27';
        ctx.fillRect(pad.x + 5, pad.y - stretch + 6, pad.w - 10, pad.h + stretch - 6);
        ctx.strokeStyle = '#18120e';
        ctx.lineWidth = 2;
        ctx.strokeRect(pad.x + 5, pad.y - stretch + 6, pad.w - 10, pad.h + stretch - 6);
        ctx.fillStyle = Renderer.getPattern('brass', ctx) || '#88693b';
        ctx.beginPath();
        ctx.roundRect(pad.x, pad.y - stretch, pad.w, 8, 2.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(116, 206, 196, 0.85)';
        ctx.fillRect(pad.x + 8, pad.y - stretch + 2.5, pad.w - 16, 3);
        const lift = Math.sin(worldTime * 5 + pad.x) * 2.5;
        ctx.fillStyle = '#c9a662';
        ctx.beginPath();
        ctx.moveTo(pad.x + pad.w * 0.5, pad.y - stretch - 10 + lift);
        ctx.lineTo(pad.x + pad.w * 0.5 + 7, pad.y - stretch - 3 + lift);
        ctx.lineTo(pad.x + pad.w * 0.5 - 7, pad.y - stretch - 3 + lift);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#221810';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      // Timed exploding clockwork orbs
      for (const orb of timedOrbs) {
        Renderer.drawTimedOrb(ctx, orb, worldTime);
      }

      // Laser gates (soot-stained bronze coil emitters + restrained furnace beam)
      for (const l of stage.lasers) {
        ctx.save();
        for (const ey of [l.y - 12, l.y + l.h - 4]) {
          ctx.fillStyle = Renderer.getPattern('bronze', ctx) || '#59422e';
          ctx.beginPath();
          ctx.roundRect(l.x - 16, ey, 32, 16, 3);
          ctx.fill();
          ctx.strokeStyle = '#18120c';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = l.active ? '#c95e36' : (l.warning ? '#cca04e' : '#8a6d3c');
          ctx.fillRect(l.x - 8, ey + 5, 16, 5);
        }
        if (l.active) {
          ctx.fillStyle = 'rgba(218, 92, 42, 0.36)';
          ctx.fillRect(l.x - 11, l.y + 4, 22, l.h - 8);
          ctx.fillStyle = 'rgba(236, 174, 86, 0.68)';
          ctx.fillRect(l.x - 5.5, l.y + 4, 11, l.h - 8);
          ctx.fillStyle = '#fdf3d8';
          ctx.fillRect(l.x - 2, l.y + 4, 4, l.h - 8);
        } else if (l.warning) {
          ctx.strokeStyle = 'rgba(218, 174, 88, 0.78)';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(l.x, l.y + 4);
          ctx.lineTo(l.x, l.y + l.h - 4);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // Boss Shutter Gates (full-height weathered iron & tarnished brass portcullis bulkhead)
      for (const g of stage.gates) {
        if (!g.closed) {
          ctx.fillStyle = 'rgba(196, 160, 96, 0.08)';
          ctx.fillRect(g.x, g.y, g.w, g.h);
          ctx.strokeStyle = 'rgba(196, 160, 96, 0.25)';
          ctx.setLineDash([12, 12]);
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(g.x + g.w * 0.5, g.y);
          ctx.lineTo(g.x + g.w * 0.5, g.y + g.h);
          ctx.stroke();
          ctx.setLineDash([]);
          continue;
        }
        ctx.save();
        ctx.fillStyle = Renderer.getPattern('iron', ctx) || '#2c2725';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        const gg = ctx.createLinearGradient(g.x, 0, g.x + g.w, 0);
        gg.addColorStop(0, 'rgba(14, 10, 8, 0.55)');
        gg.addColorStop(0.5, 'rgba(130, 114, 96, 0.22)');
        gg.addColorStop(1, 'rgba(14, 10, 8, 0.58)');
        ctx.fillStyle = gg;
        ctx.fillRect(g.x, g.y, g.w, g.h);
        // Tarnished brass side rails
        ctx.fillStyle = Renderer.getPattern('brass', ctx) || '#7c6238';
        ctx.fillRect(g.x + 1, g.y, 4, g.h);
        ctx.fillRect(g.x + g.w - 5, g.y, 4, g.h);
        // Riveted horizontal cross-beams & muted crimson/rust seal bands
        for (let y = g.y + 20; y < g.y + g.h; y += 34) {
          ctx.fillStyle = '#251f1c';
          ctx.fillRect(g.x + 1, y, g.w - 2, 12);
          ctx.fillStyle = y % 68 === 20 ? '#9e5a2c' : '#852e33';
          ctx.fillRect(g.x + 6, y + 3, g.w - 12, 6);
          ctx.fillStyle = '#b09155';
          ctx.fillRect(g.x + 6, y, g.w - 12, 1.8);
        }
        ctx.strokeStyle = '#140f0c';
        ctx.lineWidth = 2.6;
        ctx.strokeRect(g.x, g.y, g.w, g.h);
        ctx.restore();
      }

      // Collectible Bolts (tarnished antique gold clockwork relic gear)
      for (const b of bolts) {
        if (b.taken) continue;
        const bob = Math.sin(worldTime * 4 + b.id) * 6;
        ctx.save();
        ctx.translate(b.x, b.y + bob);
        ctx.rotate(worldTime * 1.4 + b.id);
        const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
        gl.addColorStop(0, 'rgba(222, 186, 98, 0.72)');
        gl.addColorStop(1, 'rgba(186, 144, 64, 0)');
        ctx.fillStyle = gl;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cfa24a';
        Renderer.drawStar(ctx, 0, 0, 6, 16, 10);
        ctx.strokeStyle = '#2e1e0d';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#473016';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Pickups (tarnished brass-framed glowing alchemy crystal phials)
      for (const pk of pickups) {
        if (pk.taken) continue;
        const bob = Math.sin(worldTime * 5 + pk.x) * 4;
        const isHp = pk.kind === 'hp' || pk.kind === 'hpBig';
        const big = pk.kind === 'hpBig' || pk.kind === 'energyBig';
        const r = big ? 15 : 11;
        ctx.save();
        ctx.translate(pk.x, pk.y + bob);
        const pg = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.75);
        pg.addColorStop(0, isHp ? 'rgba(92, 184, 132, 0.52)' : 'rgba(96, 182, 196, 0.52)');
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isHp ? '#469e72' : '#4a98ab';
        ctx.beginPath();
        ctx.roundRect(-r, -r, r * 2, r * 2, 4);
        ctx.fill();
        ctx.strokeStyle = '#a8894f';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.strokeStyle = '#1e1610';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-r - 1, -r - 1, r * 2 + 2, r * 2 + 2);
        ctx.fillStyle = '#e8e2ce';
        ctx.fillRect(-r * 0.5, -2.5, r, 5);
        if (isHp) ctx.fillRect(-2.5, -r * 0.5, 5, r);
        ctx.restore();
      }

      // Enemies
      for (const e of enemies) {
        if (!e.dead && e.x > camX - 100 && e.x < camX + GAME_W + 100) {
          Renderer.drawEnemy(ctx, e, worldTime);
        }
      }

      // Boss
      if (boss) Renderer.drawBoss(ctx, boss, worldTime);

      // Rear fiery smoke, shoulder pillars, cyan waist glow & core stream BEHIND Gundam
      if (absorbSeq) Renderer.drawWeaponAbsorbBack(ctx, absorbSeq, player, worldTime);

      const drawParticlesLayer = () => {
        for (const pt of particles) {
          const a = Math.max(0, 1 - pt.age / pt.life);
          ctx.globalAlpha = a;
          if (pt.streak) {
            const sp = Math.hypot(pt.vx, pt.vy) || 1;
            const dx = pt.vx / sp;
            const dy = pt.vy / sp;
            const segLen = (pt.len || 12) * (0.35 + a * 0.65);
            ctx.strokeStyle = pt.color;
            ctx.lineWidth = Math.max(1, pt.size * (0.45 + a * 0.55));
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(pt.x - dx * segLen, pt.y - dy * segLen);
            ctx.lineTo(pt.x + dx * segLen * 0.25, pt.y + dy * segLen * 0.25);
            ctx.stroke();
          } else {
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size * a + 1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      };

      // During Comet ability absorption, draw particles behind Gundam so nothing covers the pose
      if (absorbSeq) drawParticlesLayer();

      // Player (ACTUAL Gundam cutout / Burning Gundam power-up stance + dynamic VFX!)
      if (player) Renderer.drawPlayer(ctx, player, worldTime);

      // Projectiles
      for (const pr of projectiles) {
        if (pr && !pr.dead) Renderer.drawProjectile(ctx, pr, worldTime);
      }

      // Particles (circular sparks + velocity-aligned luminous streaks)
      if (!absorbSeq) drawParticlesLayer();

      // Multi-stage mecha explosions, shockwaves & bouncing armor debris
      Renderer.drawExplosions(ctx, blasts, shockwaves, debris);

      // Floating callout popups (clamped neatly inside viewport!)
      for (const pp of popups) {
        const a = Math.max(0, 1 - pp.age / pp.life);
        const clampedX = Math.max(camX + 124, Math.min(camX + GAME_W - 102, pp.x));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = `900 ${pp.size}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#0c1626';
        ctx.strokeText(pp.text, clampedX, pp.y);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, clampedX, pp.y);
        ctx.restore();
      }

      ctx.restore();

      // Screen flash (Override / Final Charge / Boss Phase 2)
      if (flashAlpha > 0) {
        ctx.fillStyle = flashColor;
        ctx.globalAlpha = flashAlpha;
        ctx.fillRect(0, 0, GAME_W, GAME_H);
        ctx.globalAlpha = 1;
      }

      // DBZ anime speed-lines & dramatic focus vignette during ability absorption closeup
      if (absorbSeq) Renderer.drawDbzSpeedLines(ctx, absorbSeq, worldTime);

      // SD Gundam G Generation Eternal EX Super Cut-In Transition!
      if (superCutIn) Renderer.drawSuperCutIn(ctx, superCutIn, worldTime);

      // Crisp HUD (hidden cleanly during DBZ closeup focus so Gundam stays centerpiece)
      if (!absorbSeq) drawHUD(ctx);

      // Tactical mouse-aim reticle OR mobile auto-aim lock-on reticle!
      if (mode === 'playing' && player) {
        if (mouse.moved) {
          Renderer.drawReticle(ctx, mouse.x, mouse.y, player, worldTime);
        } else if (touchControlsVisible()) {
          const lock = findAutoAimTarget(player.x, player.y - (player.sliding ? 26 : 38));
          if (lock) {
            Renderer.drawReticle(ctx, lock.x - camX, lock.y, player, worldTime);
          }
        }
      }
    }

    ctx.restore();
  }

  function drawSlantedSegmentedBar(ctx, x, y, w, h, frac, colTop, colBot, segs = 12, skew = -0.28, slant = -0.09, gap = 2.4) {
    const clamped = Math.max(0, Math.min(1, frac));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(slant);
    ctx.transform(1, 0, skew, 1, 0, 0);

    // Outer dark graphite housing
    ctx.fillStyle = 'rgba(20, 24, 34, 0.92)';
    ctx.fillRect(-3, -3, w + 6, h + 6);
    ctx.strokeStyle = 'rgba(110, 125, 148, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-2.5, -2.5, w + 5, h + 5);

    // Empty track
    ctx.fillStyle = 'rgba(10, 14, 22, 0.85)';
    ctx.fillRect(0, 0, w, h);

    if (segs <= 1) {
      const fw = w * clamped;
      if (fw > 0.5) {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, colTop);
        g.addColorStop(1, colBot);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, fw, h);
        // Gloss top highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.fillRect(0, 0, fw, Math.max(2, h * 0.24));
      }
      // Subtle tick dividers
      ctx.fillStyle = 'rgba(15, 20, 30, 0.42)';
      const tickCount = 12;
      for (let i = 1; i < tickCount; i++) {
        ctx.fillRect((w * i) / tickCount - 0.8, h * 0.45, 1.6, h * 0.55);
      }
    } else {
      const sw = (w - (segs - 1) * gap) / segs;
      const filled = Math.ceil(clamped * segs);
      for (let i = 0; i < segs; i++) {
        const sx = i * (sw + gap);
        if (i < filled) {
          const g = ctx.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, colTop);
          g.addColorStop(1, colBot);
          ctx.fillStyle = g;
          ctx.fillRect(sx, 0, sw, h);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
          ctx.fillRect(sx, 0, sw, Math.max(1.5, h * 0.25));
        } else {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.fillRect(sx, 0, sw, h);
        }
      }
    }
    ctx.restore();
  }

  function drawHUD(ctx) {
    const p = player;
    const wpn = WEAPONS[p.weaponIdx];
    const hpFrac = Math.max(0, Math.min(1, p.hp / p.maxHp));

    // TOP-LEFT: Angled Battle-Alliance Inspired Mecha HUD
    ctx.save();

    // 1. Dynamic diagonal dark-slate ribbon + electric accent wing slash
    ctx.save();
    ctx.fillStyle = 'rgba(16, 23, 36, 0.72)';
    ctx.beginPath();
    ctx.moveTo(40, 34);
    ctx.lineTo(346, 46);
    ctx.lineTo(362, 74);
    ctx.lineTo(74, 108);
    ctx.closePath();
    ctx.fill();

    // Subtle glowing accent diagonal streak underneath
    ctx.fillStyle = p.overrideActive
      ? 'rgba(255, 209, 102, 0.42)'
      : (p.awakened ? 'rgba(239, 68, 68, 0.44)' : 'rgba(56, 130, 246, 0.45)');
    ctx.beginPath();
    ctx.moveTo(96, 86);
    ctx.lineTo(392, 92);
    ctx.lineTo(372, 100);
    ctx.lineTo(94, 98);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Faceted hexagonal portrait card with bold white border
    const polyPts = [
      [22, 34],
      [64, 21],
      [94, 42],
      [88, 88],
      [51, 106],
      [16, 86]
    ];
    const traceHexPortrait = () => {
      ctx.beginPath();
      ctx.moveTo(polyPts[0][0], polyPts[0][1]);
      for (let i = 1; i < polyPts.length; i++) ctx.lineTo(polyPts[i][0], polyPts[i][1]);
      ctx.closePath();
    };

    ctx.save();
    // Drop shadow behind portrait frame
    ctx.translate(2, 3);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    traceHexPortrait();
    ctx.fill();
    ctx.restore();

    ctx.save();
    traceHexPortrait();
    const portBg = ctx.createLinearGradient(16, 20, 94, 106);
    portBg.addColorStop(0, p.awakened ? '#2b1620' : '#262f3f');
    portBg.addColorStop(1, '#121824');
    ctx.fillStyle = portBg;
    ctx.fill();

    const port = Renderer.getPortrait(p.awakened, hpFrac);
    if (port && port.complete) {
      ctx.save();
      traceHexPortrait();
      ctx.clip();
      ctx.drawImage(port, 12, 17, 84, 84);
      // Critical HP alert pulse only (battle damage is baked directly into the redrawn damaged portrait!)
      if (hpFrac <= 0.26) {
        ctx.fillStyle = `rgba(255, 48, 56, ${0.14 + 0.12 * Math.abs(Math.sin(worldTime * 14))})`;
        ctx.fillRect(12, 17, 84, 84);
      }
      ctx.restore();
    }

    traceHexPortrait();
    ctx.strokeStyle = p.overrideActive ? '#ffe066' : (p.awakened ? '#ffe4e8' : '#ffffff');
    ctx.lineWidth = p.overrideActive ? 3.2 : 2.6;
    ctx.stroke();
    ctx.restore();

    // Unit / Form Rank tag hovering above portrait top-left (like "Lv. 15")
    ctx.save();
    ctx.translate(46, 17);
    ctx.rotate(-0.1);
    ctx.font = 'italic 900 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#0b1220';
    ctx.lineWidth = 3.5;
    const rankTag = p.awakened ? 'AWAKENED' : `BOLT ${boltsFound}/6`;
    ctx.strokeText(rankTag, 0, 0);
    ctx.fillStyle = p.awakened ? '#ffd166' : '#f8fafc';
    ctx.fillText(rankTag, 0, 0);
    ctx.restore();

    // 3. Tilted Diamond Special Weapon Badge tucked onto bottom-right corner of portrait
    const dcx = 86;
    const dcy = 91;
    const dr = 16;
    ctx.save();
    ctx.translate(dcx, dcy);
    ctx.beginPath();
    ctx.moveTo(0, -dr);
    ctx.lineTo(dr, 0);
    ctx.lineTo(0, dr);
    ctx.lineTo(-dr, 0);
    ctx.closePath();
    const diaGrad = ctx.createLinearGradient(-dr, -dr, dr, dr);
    if (wpn.id === 'katana') {
      diaGrad.addColorStop(0, '#0f3d44');
      diaGrad.addColorStop(1, '#132a52');
    } else {
      diaGrad.addColorStop(0, '#6b1428');
      diaGrad.addColorStop(1, '#2a1230');
    }
    ctx.fillStyle = diaGrad;
    ctx.fill();
    ctx.strokeStyle = wpn.id === 'katana' ? '#93f5dc' : '#fda4af';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (wpn.id === 'katana') {
      const drawKatanaIcon = (cx, cy, ang) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = '#334155';
        ctx.fillRect(-10, -1.5, 5.5, 3);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-4.5, -3.8, 2, 7.6);
        ctx.fillStyle = p.awakened ? '#ff5964' : '#2be0a6';
        ctx.beginPath();
        ctx.moveTo(-2.5, -2.2);
        ctx.lineTo(10.5, -1.3);
        ctx.lineTo(13, 0.3);
        ctx.lineTo(-2.5, 1.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-2.5, -1.1);
        ctx.lineTo(11, -0.5);
        ctx.lineTo(12, 0.1);
        ctx.lineTo(-2.5, 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      if (p.awakened) {
        drawKatanaIcon(0, 0, -0.45);
        drawKatanaIcon(0, 0, 0.45 - Math.PI);
      } else {
        drawKatanaIcon(0, 0, -0.55);
      }
    } else {
      ctx.save();
      ctx.rotate(-0.48);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(-6, -3);
      ctx.lineTo(-13, 0);
      ctx.lineTo(-6, 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.roundRect(-7, -3.5, 11, 7, 2.5);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(4, -3.5);
      ctx.lineTo(11, 0);
      ctx.lineTo(4, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -1.6, 6, 1.5);
      ctx.restore();
    }
    ctx.restore();

    // Crisp weapon label tucked right under the portrait diamond
    ctx.save();
    ctx.font = 'italic 900 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#09111f';
    ctx.lineWidth = 3;
    ctx.strokeText(wpn.short, 68, 117);
    ctx.fillStyle = wpn.color;
    ctx.fillText(wpn.short, 68, 117);
    ctx.restore();

    // 4. Giant Stylized Italicized Numeric HP Readout above the slanted bars (like "642")
    const hpNumStr = String(Math.max(0, Math.ceil(p.hp)));
    ctx.save();
    ctx.translate(198, 55);
    ctx.rotate(-0.085);
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.textAlign = 'center';
    ctx.font = '900 38px "Segoe UI", Impact, system-ui, sans-serif';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = hpFrac <= 0.3 ? '#68121c' : '#5e3b12';
    ctx.lineWidth = 5.5;
    ctx.strokeText(hpNumStr, 0, 0);
    const numGrad = ctx.createLinearGradient(0, -30, 0, 2);
    numGrad.addColorStop(0, hpFrac <= 0.3 ? '#ffe4e6' : '#fffef5');
    numGrad.addColorStop(1, hpFrac <= 0.3 ? '#fda4af' : '#e8dec8');
    ctx.fillStyle = numGrad;
    ctx.fillText(hpNumStr, 0, 0);
    ctx.restore();

    // 5. Slanted Beveled HP Bar (top) + Segmented Katana/Comet Bar (bottom)
    const hpColTop = hpFrac <= 0.28 ? '#fb7185' : (hpFrac <= 0.52 ? '#fbbf24' : '#fbbf24');
    const hpColBot = hpFrac <= 0.28 ? '#dc2626' : (hpFrac <= 0.52 ? '#d97706' : '#ea580c');
    drawSlantedSegmentedBar(ctx, 108, 72, 188, 13, hpFrac, hpColTop, hpColBot, 1, -0.28, -0.09);

    const wpnFrac = p.weaponEnergy / p.maxWeaponEnergy;
    const wpnTop = wpn.id === 'katana' ? (p.awakened ? '#fda4af' : '#a5f3fc') : '#fde047';
    const wpnBot = wpn.id === 'katana' ? (p.awakened ? '#f43f5e' : '#38bdf8') : '#fb7185';
    drawSlantedSegmentedBar(ctx, 110, 90, 174, 8, wpnFrac, wpnTop, wpnBot, 12, -0.28, -0.09, 2.2);

    // 6. Right-Side Hexagonal OVR (Override) Reactor Pod (like "SPA 63")
    const ovReady = !p.overrideActive && p.burnoutTimer <= 0 && p.overrideGauge >= 30;
    const ovFull = !p.overrideActive && p.burnoutTimer <= 0 && p.overrideGauge >= 99;
    const ovFrac = Math.max(0, Math.min(1, p.overrideGauge / 100));
    const hcx = 336;
    const hcy = 56;
    const drawPodPath = (scale = 1) => {
      const pts = [
        [-11, -30], [11, -30],
        [30, 0], [34, 14], [24, 24],
        [16, 20], [11, 28], [-11, 28],
        [-16, 20], [-24, 24], [-34, 14], [-30, 0]
      ];
      ctx.beginPath();
      ctx.moveTo(hcx + pts[0][0] * scale, hcy + pts[0][1] * scale);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(hcx + pts[i][0] * scale, hcy + pts[i][1] * scale);
      }
      ctx.closePath();
    };

    ctx.save();
    // Outer pulse aura if ready / active
    if (p.overrideActive || ovFull) {
      ctx.save();
      drawPodPath(1.12);
      ctx.fillStyle = p.overrideActive
        ? `rgba(255, 77, 109, ${0.32 + 0.2 * Math.sin(worldTime * 18)})`
        : `rgba(250, 204, 21, ${0.28 + 0.16 * Math.sin(worldTime * 10)})`;
      ctx.fill();
      ctx.restore();
    }

    // Dark graphite base
    drawPodPath(1);
    ctx.fillStyle = '#262a33';
    ctx.fill();

    // Bottom-up glowing gold/crimson fill clipped inside hex pod
    ctx.save();
    drawPodPath(1);
    ctx.clip();
    const podTopY = hcy - 30;
    const podH = 58;
    const fillY = podTopY + podH * (1 - ovFrac);
    const podGrad = ctx.createLinearGradient(hcx, fillY, hcx, hcy + 28);
    if (p.overrideActive) {
      podGrad.addColorStop(0, '#fef08a');
      podGrad.addColorStop(0.5, '#f59e0b');
      podGrad.addColorStop(1, '#ef4444');
    } else if (p.burnoutTimer > 0) {
      podGrad.addColorStop(0, '#94a3b8');
      podGrad.addColorStop(1, '#475569');
    } else {
      podGrad.addColorStop(0, '#fef08a');
      podGrad.addColorStop(0.35, '#facc15');
      podGrad.addColorStop(1, '#ca8a04');
    }
    ctx.fillStyle = podGrad;
    ctx.fillRect(hcx - 38, fillY, 76, hcy + 32 - fillY);
    // Crisp horizon glow line across liquid level
    if (ovFrac > 0.02 && ovFrac < 0.98) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(hcx - 36, fillY, 72, 1.8);
    }
    ctx.restore();

    drawPodPath(1);
    ctx.strokeStyle = p.overrideActive ? '#ffe066' : (ovReady ? '#fde047' : 'rgba(148, 163, 184, 0.55)');
    ctx.lineWidth = (p.overrideActive || ovReady) ? 2.2 : 1.5;
    ctx.stroke();

    // "OVR" label + Gauge number inside hex pod (matches "SPA 63")
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.font = 'italic 900 12px "Segoe UI", system-ui, sans-serif';
    ctx.strokeStyle = '#141822';
    ctx.lineWidth = 3.5;
    ctx.strokeText('OVR', hcx, hcy - 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('OVR', hcx, hcy - 2);

    const ovValStr = p.overrideActive ? 'MAX' : (p.burnoutTimer > 0 ? 'COOL' : `${Math.floor(p.overrideGauge)}`);
    ctx.font = `italic 900 ${p.overrideActive || p.burnoutTimer > 0 ? 14 : 18}px "Segoe UI", Impact, system-ui, sans-serif`;
    ctx.strokeStyle = '#111622';
    ctx.lineWidth = 4;
    ctx.strokeText(ovValStr, hcx + 8, hcy + 18);
    ctx.fillStyle = p.overrideActive ? '#fff7cd' : '#ffffff';
    ctx.fillText(ovValStr, hcx + 8, hcy + 18);

    // Compact [E] READY / ACTIVE prompt neatly below or right of the pod
    if (p.overrideActive || ovReady) {
      ctx.font = 'italic 900 9.5px "Segoe UI", system-ui, sans-serif';
      const ovHint = p.overrideActive ? 'ACTIVE · HOLD LMB' : '[E] OVERRIDE';
      ctx.strokeStyle = '#09111f';
      ctx.lineWidth = 3;
      ctx.strokeText(ovHint, hcx, hcy + 40);
      ctx.fillStyle = p.overrideActive ? '#ffd166' : '#fde047';
      ctx.fillText(ovHint, hcx, hcy + 40);
    }
    ctx.restore();

    // 7. Utility badges tucked under the bars (white E-Tank medical case like ref + Barrier + Swap Q)
    let bx = 114;
    const by = 104;
    if (p.eTankReady) {
      // White medkit icon with dark cross + "E-TANK"
      ctx.save();
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      ctx.fillRect(bx, by - 2, 16, 12);
      ctx.strokeRect(bx, by - 2, 16, 12);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(bx + 5, by - 5, 6, 3);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx + 7, by + 1, 2, 6);
      ctx.fillRect(bx + 5, by + 3, 6, 2);
      ctx.font = 'italic 900 12px "Segoe UI", system-ui, sans-serif';
      ctx.strokeStyle = '#0b1220';
      ctx.lineWidth = 3;
      ctx.strokeText('1', bx + 24, by + 9);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('1', bx + 24, by + 9);
      ctx.restore();
      bx += 38;
    }

    if (CHIPS[selectedChipId].shieldCd > 0) {
      ctx.save();
      ctx.fillStyle = p.shieldActive ? 'rgba(43, 224, 166, 0.92)' : 'rgba(15, 29, 48, 0.86)';
      ctx.beginPath();
      ctx.roundRect(bx, by - 4, 74, 17, 4);
      ctx.fill();
      ctx.strokeStyle = p.shieldActive ? '#a7f3d0' : 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = p.shieldActive ? '#052e22' : '#cbd5e1';
      ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.shieldActive ? 'BARRIER OK' : `SHIELD ${Math.ceil(p.shieldTimer)}s`, bx + 37, by + 8);
      ctx.restore();
      bx += 80;
    }

    if (unlockedAstro) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 29, 48, 0.84)';
      ctx.beginPath();
      ctx.roundRect(bx, by - 4, 96, 17, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#93c5fd';
      ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('[Q / 1 / 2] SWAP', bx + 48, by + 8);
      ctx.restore();
    }
    ctx.textAlign = 'left';

    // TOP-RIGHT STATS (clear breathing room left of icon buttons)
    const rx = GAME_W - 142;
    ctx.textAlign = 'right';
    ctx.font = '900 19px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.strokeStyle = 'rgba(8, 16, 30, 0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(formatTime(runTime), rx, 32);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(formatTime(runTime), rx, 32);

    ctx.font = '800 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.strokeText(`SCORE ${Math.round(score).toLocaleString()}`, rx, 51);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`SCORE ${Math.round(score).toLocaleString()}`, rx, 51);

    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    const boltHudLabel = p.awakened ? 'BOLTS 6/6 · AWAKENED' : `BOLTS ${boltsFound}/6`;
    ctx.strokeText(`${boltHudLabel}   AREA ${currentAreaId}/3   ${fpsDisplay} FPS`, rx, 69);
    ctx.fillStyle = p.awakened ? '#ff758f' : (fpsDisplay >= 30 ? '#5eead4' : '#f87171');
    ctx.fillText(`${boltHudLabel}   AREA ${currentAreaId}/3   ${fpsDisplay} FPS`, rx, 69);

    if (combo >= 2) {
      ctx.font = '900 16px "Segoe UI", system-ui, sans-serif';
      ctx.strokeText(`${combo} HIT COMBO!`, rx, 92);
      ctx.fillStyle = '#58f5cb';
      ctx.fillText(`${combo} HIT COMBO!`, rx, 92);
    }

    // TOP-CENTER: Angled Battle-Alliance Boss HP Gauge & Faceted Portrait
    if (boss) {
      const bw = 440;
      const bx0 = (GAME_W - bw) * 0.5 + 16;
      const bForm = boss.form || 1;
      const bTitle = boss.overrideActive && bForm === 1
        ? `${boss.name} · OVERRIDE!`
        : (bForm === 3 && boss.phase === 2 ? `${boss.name} · ENRAGED!` : boss.name);

      // Sleek dark angled ribbon behind boss title & gauge
      ctx.save();
      ctx.fillStyle = 'rgba(14, 20, 34, 0.72)';
      ctx.beginPath();
      ctx.moveTo(bx0 - 30, 14);
      ctx.lineTo(bx0 + bw + 34, 14);
      ctx.lineTo(bx0 + bw + 18, 60);
      ctx.lineTo(bx0 - 44, 60);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.font = 'italic 900 14px "Segoe UI", system-ui, sans-serif';
      ctx.strokeStyle = '#091526';
      ctx.lineWidth = 4;
      ctx.strokeText(bTitle, bx0 + bw * 0.5, 29);
      ctx.fillStyle = (boss.overrideActive || bForm >= 2) ? '#ffd166' : '#f8fafc';
      ctx.fillText(bTitle, bx0 + bw * 0.5, 29);

      const bColTop = boss.kind === 'astro'
        ? (boss.overrideActive ? '#fda4af' : '#a5b4fc')
        : (bForm === 3 ? '#fb7185' : (bForm === 2 ? '#fde047' : '#fda4af'));
      const bColBot = boss.kind === 'astro'
        ? (boss.overrideActive ? '#e11d48' : '#6366f1')
        : (bForm === 3 ? '#e11d48' : (bForm === 2 ? '#d97706' : '#f43f5e'));

      drawSlantedSegmentedBar(
        ctx, bx0, 38, bw, 14,
        boss.hp / boss.maxHp,
        bColTop, bColBot,
        24, -0.28, 0, 2.2
      );

      // Phase / Enraged notch
      if (boss.kind === 'astro' || bForm === 1) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(bx0 + bw * 0.5 - 1.5, 34, 3, 22);
      } else if (bForm === 3) {
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(bx0 + bw * 0.42 - 1.5, 34, 3, 22);
      }

      // 3-Stage Evolution Pips (I, II, III) for Final Boss
      if (boss.kind === 'twinkle') {
        const labels = ['I', 'II', 'III'];
        const pipColors = ['#fb7185', '#f59e0b', '#ff3b5c'];
        const pipX0 = bx0 + bw + 14;
        for (let s = 1; s <= 3; s++) {
          const px = pipX0 + (s - 1) * 26;
          const active = bForm === s;
          const upcoming = s > bForm;
          ctx.save();
          ctx.transform(1, 0, -0.18, 1, 0, 0);
          ctx.fillStyle = active ? pipColors[s - 1] : (upcoming ? 'rgba(255, 224, 130, 0.25)' : 'rgba(15, 23, 42, 0.65)');
          ctx.strokeStyle = active ? '#fff4d4' : (upcoming ? '#ffd166' : '#475569');
          ctx.lineWidth = active ? 2 : 1.4;
          ctx.fillRect(px + 8, 34, 20, 20);
          ctx.strokeRect(px + 8, 34, 20, 20);
          ctx.fillStyle = active ? '#0b1320' : (upcoming ? '#ffd166' : '#64748b');
          ctx.font = '900 10px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(labels[s - 1], px + 18, 48);
          ctx.restore();
        }
      }

      // Faceted white-rimmed Boss Portrait badge (updates dynamically per evolution form!)
      const bPort = Renderer.getBossPortrait(boss.kind, bForm, boss.maxHp ? boss.hp / boss.maxHp : 1);
      if (bPort && bPort.complete) {
        const bPts = [
          [bx0 - 58, 18], [bx0 - 24, 12], [bx0 - 10, 26],
          [bx0 - 14, 56], [bx0 - 44, 64], [bx0 - 62, 46]
        ];
        const traceBPort = () => {
          ctx.beginPath();
          ctx.moveTo(bPts[0][0], bPts[0][1]);
          for (let i = 1; i < bPts.length; i++) ctx.lineTo(bPts[i][0], bPts[i][1]);
          ctx.closePath();
        };
        ctx.save();
        traceBPort();
        ctx.fillStyle = '#182030';
        ctx.fill();
        ctx.save();
        traceBPort();
        ctx.clip();
        ctx.drawImage(bPort, bx0 - 62, 12, 52, 52);
        ctx.restore();
        traceBPort();
        ctx.strokeStyle = bForm === 3 ? '#ff4d6d' : (bForm === 2 ? '#fbbf24' : (boss.overrideActive ? '#ffd166' : '#ffffff'));
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Subtle Area / Boss banner
    if (areaBanner) {
      const alpha = Math.min(1, areaBanner.timer * 1.6, (areaBanner.max - areaBanner.timer) * 4);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = 'rgba(8, 18, 36, 0.8)';
      ctx.fillRect(0, 140, GAME_W, 48);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(0, 140, GAME_W, 3);
      ctx.fillRect(0, 185, GAME_W, 3);
      ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(areaBanner.text, GAME_W * 0.5, 172);
      ctx.restore();
    }

    if (activeBossBanner) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '900 38px "Segoe UI", system-ui, sans-serif';
      ctx.strokeStyle = '#1f0b12';
      ctx.lineWidth = 7;
      ctx.strokeText(`WARNING · ${activeBossBanner.name}`, GAME_W * 0.5, 220);
      ctx.fillStyle = Math.floor(worldTime * 12) % 2 ? '#ffd166' : '#ff5964';
      ctx.fillText(`WARNING · ${activeBossBanner.name}`, GAME_W * 0.5, 220);
      ctx.restore();
    }

    // Bottom compact control hint pill (hidden when virtual touch controls are active)
    if (!touchControlsVisible()) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = 'rgba(8, 18, 34, 0.76)';
      ctx.beginPath();
      ctx.roundRect(14, GAME_H - 34, 695, 24, 5);
      ctx.fill();
      ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#d8e8fa';
      ctx.fillText('WASD Move/Jump  ·  SPACE Hold Hover  ·  SHIFT Slide  ·  LMB Shoot/Charge  ·  RMB Special  ·  E Override  ·  P Pause', 24, GAME_H - 18);
      ctx.restore();
    }
    syncTouchActionState();

    ctx.restore();
  }

  let lastTs = 0;
  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    fpsFrames++;
    fpsAccum += rawDt;
    if (fpsAccum >= 0.4) {
      fpsDisplay = Math.round(fpsFrames / fpsAccum);
      fpsFrames = 0;
      fpsAccum = 0;
    }
    update(rawDt);
    draw();
    requestAnimationFrame(loop);
  }

  return { init, startGame, selectChip };
})();

window.addEventListener('DOMContentLoaded', () => Game.init());
