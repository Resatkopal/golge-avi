(function () {
  'use strict';

  // =========================================================================
  // Utils
  // =========================================================================

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const randPick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const TAU = Math.PI * 2;

  // =========================================================================
  // AudioSys — all sounds synthesized, no external assets
  // =========================================================================

  class AudioSys {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.enabled = true;
    }
    unlock() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
    }
    get on() { return this.enabled && this.ctx; }

    tone(freq, dur, type, vol, freqEnd, delay) {
      if (!this.on) return;
      const t0 = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
      g.gain.setValueAtTime(vol || 0.2, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(this.master);
      osc.start(t0); osc.stop(t0 + dur + 0.03);
    }
    noise(dur, vol, filterFreq, filterEnd, delay) {
      if (!this.on) return;
      const t0 = this.ctx.currentTime + (delay || 0);
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.9;
      filter.frequency.setValueAtTime(filterFreq, t0);
      if (filterEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter); filter.connect(g); g.connect(this.master);
      src.start(t0); src.stop(t0 + dur + 0.03);
    }

    launch() { this.noise(0.5, 0.22, 500, 2200); }
    darkness() { this.noise(0.7, 0.16, 1800, 200); this.tone(220, 0.5, 'sine', 0.07, 90); }
    heartbeat() { this.tone(58, 0.14, 'sine', 0.22, 42); }
    shoot() {
      this.noise(0.14, 0.5, 3200, 700);
      this.tone(180, 0.09, 'square', 0.14, 60);
    }
    hit(combo) {
      const p = clamp(combo, 1, 8);
      this.noise(0.25, 0.4, 2400, 400);
      this.tone(90, 0.22, 'sine', 0.35, 45);
      this.tone(520 + p * 60, 0.16, 'triangle', 0.22, 0, 0.02);
      this.tone(780 + p * 90, 0.24, 'triangle', 0.2, 0, 0.09);
    }
    perfect(combo) {
      this.hit(combo);
      this.tone(1180 + clamp(combo, 1, 8) * 60, 0.3, 'sine', 0.16, 0, 0.16);
    }
    miss() { this.tone(300, 0.35, 'sawtooth', 0.1, 110); }
    ui() { this.tone(640, 0.08, 'triangle', 0.12); }
  }

  // =========================================================================
  // Object type definitions — physics character + vector draw function
  // Each type: gravityScale, drag, restitution, spin range, behavior, draw
  // =========================================================================

  function drawApple(ctx, r) {
    ctx.fillStyle = '#ff5a5f';
    ctx.beginPath();
    ctx.arc(-r * 0.28, 0, r * 0.78, 0, TAU);
    ctx.arc(r * 0.28, 0, r * 0.78, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#7a4a2b';
    ctx.lineWidth = r * 0.13;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.55);
    ctx.quadraticCurveTo(r * 0.15, -r * 0.95, r * 0.1, -r * 1.15);
    ctx.stroke();
    ctx.fillStyle = '#59e08a';
    ctx.beginPath();
    ctx.ellipse(r * 0.4, -r * 0.85, r * 0.36, r * 0.16, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, -r * 0.3, r * 0.2, r * 0.32, 0.5, 0, TAU);
    ctx.fill();
  }

  function drawOrange(ctx, r) {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,110,0,0.5)';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.06, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#59e08a';
    ctx.beginPath();
    ctx.ellipse(r * 0.15, -r * 0.92, r * 0.3, r * 0.13, -0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.35, r * 0.22, r * 0.3, 0.6, 0, TAU);
    ctx.fill();
  }

  function drawBanana(ctx, r) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = r * 0.62;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, r * 0.55, r * 1.15, -Math.PI * 0.82, -Math.PI * 0.18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(180,120,20,0.65)';
    ctx.lineWidth = r * 0.1;
    ctx.beginPath();
    ctx.arc(0, r * 0.55, r * 1.3, -Math.PI * 0.75, -Math.PI * 0.25);
    ctx.stroke();
    ctx.fillStyle = '#6e4a1f';
    ctx.beginPath();
    ctx.arc(-r * 1.02, r * 0.02, r * 0.14, 0, TAU);
    ctx.arc(r * 1.02, r * 0.02, r * 0.14, 0, TAU);
    ctx.fill();
  }

  function drawBird(ctx, r, t) {
    const flap = Math.sin(t * 14);
    ctx.fillStyle = '#6fb7ff';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.05, r * 0.68, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(r * 0.85, -r * 0.35, r * 0.45, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(r * 1.25, -r * 0.38);
    ctx.lineTo(r * 1.65, -r * 0.25);
    ctx.lineTo(r * 1.25, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b1020';
    ctx.beginPath();
    ctx.arc(r * 0.95, -r * 0.45, r * 0.09, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4a90d9';
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, -r * 0.1);
    ctx.quadraticCurveTo(-r * 0.5, -r * 0.1 - flap * r * 1.1, -r * 1.0, -r * 0.15 - flap * r * 1.3);
    ctx.quadraticCurveTo(-r * 0.45, r * 0.15 - flap * r * 0.3, -r * 0.05, r * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a90d9';
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, -r * 0.1);
    ctx.lineTo(-r * 1.45, -r * 0.3);
    ctx.lineTo(-r * 1.35, r * 0.15);
    ctx.closePath();
    ctx.fill();
  }

  function drawBottle(ctx, r) {
    ctx.fillStyle = 'rgba(70,212,160,0.85)';
    const w = r * 0.85, h = r * 1.85;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-w / 2, -h * 0.28, w, h * 0.78, r * 0.28);
    else ctx.rect(-w / 2, -h * 0.28, w, h * 0.78);
    ctx.fill();
    ctx.fillRect(-w * 0.22, -h * 0.55, w * 0.44, h * 0.3);
    ctx.fillStyle = '#2a9d76';
    ctx.fillRect(-w * 0.26, -h * 0.62, w * 0.52, h * 0.1);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-w * 0.32, -h * 0.2, w * 0.14, h * 0.58);
  }

  function drawBall(ctx, r) {
    ctx.fillStyle = '#f5f7ff';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff5a7a';
    ctx.beginPath();
    ctx.arc(0, -r * 1.45, r * 1.9, Math.PI * 0.32, Math.PI * 0.68);
    ctx.arc(0, r * 1.45, r * 1.9, -Math.PI * 0.68, -Math.PI * 0.32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(11,16,32,0.25)';
    ctx.lineWidth = r * 0.08;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, TAU);
    ctx.stroke();
  }

  function drawPlane(ctx, r) {
    ctx.fillStyle = '#eef2ff';
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0);
    ctx.lineTo(-r * 1.0, -r * 0.85);
    ctx.lineTo(-r * 0.55, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b9c4e8';
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0);
    ctx.lineTo(-r * 1.0, r * 0.6);
    ctx.lineTo(-r * 0.55, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(11,16,32,0.3)';
    ctx.lineWidth = r * 0.06;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0);
    ctx.lineTo(-r * 0.55, 0);
    ctx.stroke();
  }

  function drawStone(ctx, r) {
    ctx.fillStyle = '#9aa3b2';
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.3);
    ctx.lineTo(-r * 0.35, -r * 0.95);
    ctx.lineTo(r * 0.6, -r * 0.75);
    ctx.lineTo(r, r * 0.1);
    ctx.lineTo(r * 0.45, r * 0.9);
    ctx.lineTo(-r * 0.55, r * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,66,80,0.6)';
    ctx.lineWidth = r * 0.07;
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, -r * 0.95);
    ctx.lineTo(-r * 0.1, 0);
    ctx.lineTo(r * 0.45, r * 0.9);
    ctx.moveTo(-r * 0.1, 0);
    ctx.lineTo(r, r * 0.1);
    ctx.stroke();
  }

  function drawBalloon(ctx, r, t) {
    ctx.strokeStyle = 'rgba(240,240,255,0.6)';
    ctx.lineWidth = r * 0.06;
    ctx.beginPath();
    ctx.moveTo(0, r * 1.05);
    ctx.quadraticCurveTo(Math.sin(t * 3) * r * 0.4, r * 1.8, Math.sin(t * 2) * r * 0.3, r * 2.5);
    ctx.stroke();
    ctx.fillStyle = '#ff6b8b';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.85, r, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.14, r * 0.95);
    ctx.lineTo(r * 0.14, r * 0.95);
    ctx.lineTo(0, r * 1.15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.35, r * 0.18, r * 0.3, 0.4, 0, TAU);
    ctx.fill();
  }

  function drawLeaf(ctx, r) {
    ctx.fillStyle = '#7bd88f';
    ctx.beginPath();
    ctx.moveTo(-r * 1.1, 0);
    ctx.quadraticCurveTo(0, -r * 1.0, r * 1.1, 0);
    ctx.quadraticCurveTo(0, r * 1.0, -r * 1.1, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,110,60,0.7)';
    ctx.lineWidth = r * 0.08;
    ctx.beginPath();
    ctx.moveTo(-r * 1.1, 0);
    ctx.lineTo(r * 1.1, 0);
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      ctx.moveTo(i * r * 0.35, 0);
      ctx.lineTo(i * r * 0.35 + r * 0.3, -Math.sign(i) * 0 - r * 0.35);
    }
    ctx.stroke();
  }

  const OBJECT_TYPES = [
    { id: 'apple',   name: 'Apple',       baseR: 30, gravityScale: 1.0,  drag: 0.08, restitution: 0.35, spin: [1, 3],   behavior: null,      launch: 'arc',   speedMult: 1.0,  color: '#ff5a5f', draw: drawApple },
    { id: 'orange',  name: 'Orange',      baseR: 30, gravityScale: 1.0,  drag: 0.08, restitution: 0.55, spin: [2, 4],   behavior: null,      launch: 'arc',   speedMult: 1.0,  color: '#ff9f1c', draw: drawOrange },
    { id: 'banana',  name: 'Banana',      baseR: 27, gravityScale: 0.95, drag: 0.22, restitution: 0.3,  spin: [5, 9],   behavior: null,      launch: 'arc',   speedMult: 0.95, color: '#ffd23f', draw: drawBanana },
    { id: 'bird',    name: 'Bird',        baseR: 26, gravityScale: 0.55, drag: 0.35, restitution: 0.2,  spin: [0, 0],   behavior: 'flap',    launch: 'level', speedMult: 0.8,  color: '#6fb7ff', draw: drawBird },
    { id: 'bottle',  name: 'Bottle',      baseR: 28, gravityScale: 1.05, drag: 0.15, restitution: 0.25, spin: [6, 10],  behavior: null,      launch: 'arc',   speedMult: 1.0,  color: '#46d4a0', draw: drawBottle },
    { id: 'ball',    name: 'Ball',        baseR: 30, gravityScale: 1.0,  drag: 0.05, restitution: 0.78, spin: [3, 6],   behavior: null,      launch: 'arc',   speedMult: 1.1,  color: '#ff5a7a', draw: drawBall },
    { id: 'plane',   name: 'Paper Plane', baseR: 27, gravityScale: 0.4,  drag: 0.5,  restitution: 0.1,  spin: [0, 0],   behavior: 'glide',   launch: 'level', speedMult: 0.85, color: '#eef2ff', draw: drawPlane },
    { id: 'stone',   name: 'Stone',       baseR: 26, gravityScale: 1.15, drag: 0.02, restitution: 0.3,  spin: [1, 2.5], behavior: null,      launch: 'arc',   speedMult: 1.3,  color: '#9aa3b2', draw: drawStone },
    { id: 'balloon', name: 'Balloon',     baseR: 30, gravityScale: -0.1, drag: 1.6,  restitution: 0.4,  spin: [0, 0],   behavior: 'float',   launch: 'drift', speedMult: 0.5,  color: '#ff6b8b', draw: drawBalloon },
    { id: 'leaf',    name: 'Leaf',        baseR: 26, gravityScale: 0.22, drag: 1.3,  restitution: 0.15, spin: [0, 0],   behavior: 'flutter', launch: 'drift', speedMult: 0.55, color: '#7bd88f', draw: drawLeaf }
  ];

  // =========================================================================
  // DifficultyManager
  // =========================================================================

  const Difficulty = {
    params(round) {
      const p = clamp((round - 1) / 20, 0, 1);
      return {
        visibleTime: lerp(1.05, 0.42, p),
        speedScale: lerp(1, 1.75, p),
        sizeScale: lerp(1, 0.68, p),
        spinScale: lerp(1, 2, p),
        wallsOn: round >= 6,
        // Early rounds use the easier-to-read objects; the tricky flyers unlock later.
        pool: round < 3 ? OBJECT_TYPES.filter(t => t.launch === 'arc')
             : round < 6 ? OBJECT_TYPES.filter(t => t.behavior !== 'flutter')
             : OBJECT_TYPES
      };
    }
  };

  // =========================================================================
  // Game
  // =========================================================================

  const G_BASE = 1350;
  const DARK_MAX = 3.4;
  const LIVES_START = 3;
  const STORAGE_KEY = 'blackout-best';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const audio = new AudioSys();

  const dom = {
    hud: document.getElementById('hud'),
    score: document.getElementById('hud-score'),
    combo: document.getElementById('hud-combo'),
    round: document.getElementById('hud-round'),
    lives: document.getElementById('hud-lives'),
    sound: document.getElementById('btn-sound'),
    menu: document.getElementById('screen-menu'),
    menuBest: document.getElementById('menu-best'),
    btnStart: document.getElementById('btn-start'),
    over: document.getElementById('screen-over'),
    overScore: document.getElementById('over-score'),
    overRound: document.getElementById('over-round'),
    overCombo: document.getElementById('over-combo'),
    overAcc: document.getElementById('over-acc'),
    overBadge: document.getElementById('over-best-badge'),
    btnRetry: document.getElementById('btn-retry'),
    btnMenu: document.getElementById('btn-menu')
  };

  let W = 0, H = 0, unit = 1, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    unit = clamp(Math.min(W, H) / 700, 0.65, 1.5);
  }
  window.addEventListener('resize', resize);
  resize();

  // Static background stars (generated once, redrawn each frame)
  const stars = [];
  for (let i = 0; i < 60; i++) {
    stars.push({ x: Math.random(), y: Math.random(), s: rand(0.6, 1.8), a: rand(0.08, 0.3) });
  }

  const game = {
    state: 'menu', // menu | preview | dark | reveal | over
    round: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    lives: LIVES_START,
    shots: 0,
    hits: 0,
    obj: null,
    roundT: 0,
    darkT: 0,
    darkFade: 0,       // 0 = fully lit, 1 = fully dark
    reveal: null,      // { kind, tap, snap, dist, tier, gained, along, perp, timer, dur }
    shake: 0,
    flashes: [],       // transient center texts
    popups: [],        // floating score texts
    particles: [],
    tracers: [],
    aim: null,          // last pointer position
    lastHeartbeat: 0,
    paused: false
  };
  window.GA = game; // debug handle
  window.GA_STEP = null; // assigned below once update/shootAt exist (test hook)

  // ---------- Spawner ----------

  function spawnObject() {
    const d = Difficulty.params(game.round);
    const type = randPick(d.pool);
    const r = type.baseR * d.sizeScale * unit;
    const fromLeft = Math.random() < 0.5;
    const dir = fromLeft ? 1 : -1;
    const x0 = fromLeft ? -r - 12 : W + r + 12;
    const g = G_BASE * unit;

    const o = {
      type, r, g,
      x: x0,
      vx: 0, vy: 0,
      rot: 0,
      spinV: dir * rand(type.spin[0], type.spin[1]) * d.spinScale,
      t: 0,
      phase: rand(0, TAU),
      flapFreq: rand(1.9, 2.4),
      entered: false,
      alive: true,
      trail: [],
      wallsOn: d.wallsOn
    };

    if (type.launch === 'arc') {
      // Ballistic aim: pick a mid-screen target, solve initial velocity for a chosen flight time.
      o.y = H * rand(0.45, 0.78);
      const tx = W * rand(0.38, 0.62);
      const ty = H * rand(0.2, 0.45);
      const T = rand(1.15, 1.55) / d.speedScale / type.speedMult;
      const gEff = g * type.gravityScale;
      o.vx = (tx - o.x) / T;
      o.vy = (ty - o.y) / T - 0.5 * gEff * T;
      // Compensate roughly for drag so the arc still crosses the screen.
      o.vx *= 1 + type.drag * 0.35;
    } else if (type.launch === 'level') {
      o.y = H * rand(0.2, 0.55);
      o.vx = dir * rand(260, 340) * unit * d.speedScale * type.speedMult / 0.8;
      o.vy = rand(-70, 50) * unit;
    } else { // drift (balloon, leaf)
      o.y = type.id === 'balloon' ? H * rand(0.45, 0.8) : H * rand(0.12, 0.4);
      o.vx = dir * rand(240, 330) * unit * d.speedScale * type.speedMult / 0.5;
      o.vy = rand(-30, 30) * unit;
    }

    game.obj = o;
    game.roundT = 0;
    game.darkT = 0;
    game.darkFade = 0;
    game.state = 'preview';
    audio.launch();

    if (game.round === 1) addFlash('WATCH...', 0.9, '#8a92b5');
    if (game.round === 6 && d.wallsOn) addFlash('WALLS ACTIVE — WATCH FOR BOUNCES!', 1.6, '#ffcf5c');
  }

  // ---------- PhysicsController ----------

  function updateObject(o, dt) {
    const type = o.type;
    let ax = 0, ay = o.g * type.gravityScale;

    if (type.behavior === 'flap') {
      const s = Math.sin(o.t * TAU * o.flapFreq + o.phase);
      if (s > 0.3) ay -= o.g * 1.35 * s * s;
    } else if (type.behavior === 'glide') {
      const sp2 = o.vx * o.vx + o.vy * o.vy;
      ay -= clamp(0.0032 * sp2, 0, o.g * 0.55);
      ay += Math.sin(o.t * 1.8 + o.phase) * 55 * unit;
    } else if (type.behavior === 'flutter') {
      ax += Math.sin(o.t * 2.3 + o.phase) * 850 * unit;
      ay += Math.cos(o.t * 4.1 + o.phase) * 140 * unit;
    } else if (type.behavior === 'float') {
      ax += Math.sin(o.t * 1.4 + o.phase) * 120 * unit;
    }

    o.vx += ax * dt;
    o.vy += ay * dt;
    o.vx -= o.vx * type.drag * dt;
    o.vy -= o.vy * type.drag * dt;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.t += dt;

    // Rotation character
    if (type.behavior === 'flap') o.rot = clamp(o.vy / 900, -0.35, 0.5);
    else if (type.behavior === 'glide') o.rot = Math.atan2(o.vy, o.vx);
    else if (type.behavior === 'flutter') o.rot = Math.sin(o.t * 2.3 + o.phase) * 0.7;
    else if (type.behavior === 'float') o.rot = Math.sin(o.t * 1.4 + o.phase) * 0.12;
    else o.rot += o.spinV * dt;

    if (!o.entered && o.x > o.r && o.x < W - o.r) o.entered = true;

    // Floor bounce (always physical, restitution-dependent)
    if (o.vy > 0 && o.y + o.r > H) {
      o.y = H - o.r;
      o.vy *= -type.restitution;
      o.vx *= 0.96;
      o.spinV *= 0.85;
      if (Math.abs(o.vy) > 120) audio.noise(0.08, 0.06, 900, 300);
    }
    // Ceiling (balloon)
    if (o.vy < 0 && o.y - o.r < 0) {
      o.y = o.r;
      o.vy *= -0.3;
    }
    // Side walls at higher rounds
    if (o.wallsOn && o.entered) {
      if (o.x - o.r < 0 && o.vx < 0) { o.x = o.r; o.vx *= -Math.max(type.restitution, 0.5); }
      if (o.x + o.r > W && o.vx > 0) { o.x = W - o.r; o.vx *= -Math.max(type.restitution, 0.5); }
    }

    o.trail.push({ x: o.x, y: o.y, rot: o.rot });
    if (o.trail.length > 700) o.trail.shift();
  }

  function objectEscaped(o) {
    const m = 60;
    return o.entered && (o.x < -m || o.x > W + m || o.y < -m * 3 || o.y > H + m);
  }

  // ---------- ShootingController & HitDetection ----------

  function shootAt(px, py) {
    if (game.state !== 'dark' || !game.obj) return;
    const o = game.obj;
    game.shots++;
    audio.shoot();
    game.tracers.push({ x1: W / 2, y1: H + 20, x2: px, y2: py, life: 0.22, max: 0.22 });
    game.shake = Math.max(game.shake, 5);

    const dx = px - o.x, dy = py - o.y;
    const dist = Math.hypot(dx, dy);
    const ratio = dist / o.r;

    // Tiers: full hit / close / grazed / miss — thresholds relative to object size
    let tier, base;
    if (ratio <= 1.05) { tier = 'perfect'; base = 100; }
    else if (ratio <= 1.9) { tier = 'good'; base = 80; }
    else if (ratio <= 3.1) { tier = 'ok'; base = 50; }
    else { tier = 'miss'; base = 0; }

    // Early/late analysis: project the miss vector onto the velocity direction
    const sp = Math.hypot(o.vx, o.vy) || 1;
    const along = (dx * o.vx + dy * o.vy) / sp;
    const perp = Math.sqrt(Math.max(0, dist * dist - along * along));

    const snap = { x: o.x, y: o.y, rot: o.rot, t: o.t, trailIdx: o.trail.length };
    let gained = 0;

    if (base > 0) {
      game.hits++;
      game.combo++;
      game.maxCombo = Math.max(game.maxCombo, game.combo);
      const mult = Math.min(1 + (game.combo - 1) * 0.5, 4);
      gained = Math.round(base * mult);
      game.score += gained;
      spawnHitParticles(o, tier);
      game.shake = tier === 'perfect' ? 16 : 11;
      if (tier === 'perfect') audio.perfect(game.combo); else audio.hit(game.combo);
      addPopup(px, py, '+' + gained, o.type.color);
      if (game.combo >= 2) addPopup(px, py - 34 * unit, 'COMBO ×' + mult.toFixed(1).replace('.0', ''), '#ffcf5c');
      o.alive = false;
    } else {
      game.combo = 0;
      game.lives--;
      audio.miss();
    }

    game.reveal = {
      kind: base > 0 ? 'hit' : 'miss',
      tier, tap: { x: px, y: py }, snap, dist, along, perp, gained, base,
      mult: Math.min(1 + Math.max(game.combo - 1, 0) * 0.5, 4),
      timer: 0,
      dur: base > 0 ? 1.15 : 2.1
    };
    game.state = 'reveal';
    updateHUD();
  }

  function endRoundNoShot(kind) {
    // kind: 'timeout' (still on screen, never fired) | 'escape' (left the screen)
    const o = game.obj;
    game.combo = 0;
    game.lives--;
    audio.miss();
    game.reveal = {
      kind, tap: null,
      snap: { x: clamp(o.x, o.r, W - o.r), y: clamp(o.y, o.r, H - o.r), rot: o.rot, trailIdx: o.trail.length },
      dist: 0, along: 0, perp: 0, gained: 0, base: 0, mult: 1,
      timer: 0, dur: 1.7
    };
    game.state = 'reveal';
    updateHUD();
  }

  // ---------- Effects ----------

  function spawnHitParticles(o, tier) {
    const n = tier === 'perfect' ? 34 : 24;
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), sp = rand(120, 620) * unit;
      game.particles.push({
        x: o.x, y: o.y,
        vx: Math.cos(a) * sp + o.vx * 0.3,
        vy: Math.sin(a) * sp + o.vy * 0.3,
        life: rand(0.35, 0.8), max: 0.8,
        size: rand(2.5, 6.5) * unit,
        color: Math.random() < 0.7 ? o.type.color : '#ffffff'
      });
    }
    game.particles.push({ ring: true, x: o.x, y: o.y, life: 0.4, max: 0.4, size: o.r, color: '#ffffff' });
  }

  function addPopup(x, y, text, color) {
    game.popups.push({ x, y, text, color, life: 1.0, max: 1.0 });
  }
  function addFlash(text, dur, color) {
    game.flashes.push({ text, life: dur, max: dur, color: color || '#f3f5fd' });
  }

  // ---------- ScoreManager / HUD ----------

  function updateHUD() {
    dom.score.textContent = String(game.score);
    dom.round.textContent = 'ROUND ' + game.round;
    if (game.combo >= 2) {
      const mult = Math.min(1 + (game.combo - 1) * 0.5, 4);
      dom.combo.textContent = 'COMBO ×' + mult.toFixed(1).replace('.0', '');
    } else {
      dom.combo.textContent = '';
    }
    dom.lives.innerHTML = '';
    for (let i = 0; i < LIVES_START; i++) {
      const pip = document.createElement('span');
      pip.className = 'life-pip' + (i < game.lives ? '' : ' lost');
      dom.lives.appendChild(pip);
    }
  }

  function getBest() { return parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10); }

  // ---------- Platform SDK hooks (wired per portal at publish time) ----------

  function notifyGameplayStart() { /* TODO: Poki/CrazyGames/Yandex SDK gameplayStart */ }
  function notifyGameplayStop() { /* TODO: Poki/CrazyGames/Yandex SDK gameplayStop */ }

  // ---------- GameManager: state flow ----------

  function startGame() {
    audio.unlock();
    game.round = 0;
    game.score = 0;
    game.combo = 0;
    game.maxCombo = 0;
    game.lives = LIVES_START;
    game.shots = 0;
    game.hits = 0;
    game.particles.length = 0;
    game.popups.length = 0;
    game.tracers.length = 0;
    game.flashes.length = 0;
    dom.menu.classList.add('hidden');
    dom.over.classList.add('hidden');
    dom.hud.classList.remove('hidden');
    notifyGameplayStart();
    nextRound();
  }

  function nextRound() {
    if (game.lives <= 0) { gameOver(); return; }
    game.round++;
    game.reveal = null;
    updateHUD();
    spawnObject();
  }

  function gameOver() {
    game.state = 'over';
    notifyGameplayStop();
    dom.overScore.textContent = String(game.score);
    dom.overRound.textContent = String(game.round);
    dom.overCombo.textContent = String(game.maxCombo);
    dom.overAcc.textContent = game.shots ? Math.round((game.hits / game.shots) * 100) + '%' : '—';
    const best = getBest();
    const isNew = game.score > best;
    if (isNew) localStorage.setItem(STORAGE_KEY, String(game.score));
    dom.overBadge.classList.toggle('hidden', !isNew);
    dom.over.classList.remove('hidden');
    dom.hud.classList.add('hidden');
  }

  function showMenu() {
    game.state = 'menu';
    dom.over.classList.add('hidden');
    dom.hud.classList.add('hidden');
    const best = getBest();
    dom.menuBest.innerHTML = best > 0 ? 'Your best: <strong>' + best + '</strong>' : '';
    dom.menu.classList.remove('hidden');
  }

  // ---------- Update ----------

  function update(dt) {
    // Effects always tick
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.life -= dt;
      if (p.life <= 0) { game.particles.splice(i, 1); continue; }
      if (!p.ring) {
        p.vy += 900 * unit * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
    for (let i = game.popups.length - 1; i >= 0; i--) {
      const p = game.popups[i];
      p.life -= dt;
      p.y -= 55 * unit * dt;
      if (p.life <= 0) game.popups.splice(i, 1);
    }
    for (let i = game.tracers.length - 1; i >= 0; i--) {
      game.tracers[i].life -= dt;
      if (game.tracers[i].life <= 0) game.tracers.splice(i, 1);
    }
    for (let i = game.flashes.length - 1; i >= 0; i--) {
      game.flashes[i].life -= dt;
      if (game.flashes[i].life <= 0) game.flashes.splice(i, 1);
    }
    game.shake = Math.max(0, game.shake - game.shake * 8 * dt - 2 * dt);

    const o = game.obj;

    if (game.state === 'preview') {
      game.roundT += dt;
      updateObject(o, dt);
      const d = Difficulty.params(game.round);
      const vt = d.visibleTime * (o.type.launch === 'drift' ? 0.85 : 1);
      if (game.roundT >= vt) {
        game.state = 'dark';
        game.darkT = 0;
        game.lastHeartbeat = 0;
        audio.darkness();
        if (game.round <= 2) addFlash('NOW! FEEL WHERE IT IS AND SHOOT!', 1.2, '#ffcf5c');
      }
    } else if (game.state === 'dark') {
      game.darkT += dt;
      game.darkFade = clamp(game.darkFade + dt * 7, 0, 1);
      updateObject(o, dt);
      if (game.darkT - game.lastHeartbeat > 0.62) {
        game.lastHeartbeat = game.darkT;
        audio.heartbeat();
      }
      if (objectEscaped(o)) endRoundNoShot('escape');
      else if (game.darkT > DARK_MAX) endRoundNoShot('timeout');
    } else if (game.state === 'reveal') {
      const r = game.reveal;
      r.timer += dt;
      game.darkFade = Math.max(0, game.darkFade - dt * 3);
      // Missed object keeps flying in slow motion so the player sees where it went
      if (o && o.alive) updateObject(o, dt * 0.28);
      if (r.timer >= r.dur) nextRound();
    }
  }

  // ---------- Render ----------

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0e1428');
    grad.addColorStop(1, '#0a0e1c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.fillRect(s.x * W, s.y * H, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    // Ground hint
    ctx.fillStyle = 'rgba(50,59,99,0.35)';
    ctx.fillRect(0, H - 3, W, 3);
  }

  function drawObject(o, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(o.x, o.y);
    ctx.rotate(o.rot);
    o.type.draw(ctx, o.r, o.t);
    ctx.restore();
  }

  function drawGhost(o, snap) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(snap.x, snap.y);
    ctx.rotate(snap.rot);
    o.type.draw(ctx, o.r, snap.t || 0);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = '#ffcf5c';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(snap.x, snap.y, o.r + 6, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function drawTrail(o, uptoIdx, alpha) {
    const trail = o.trail;
    const n = Math.min(uptoIdx, trail.length);
    ctx.save();
    ctx.fillStyle = o.type.color;
    for (let i = 0; i < n; i += 4) {
      const a = (i / n) * alpha;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(trail[i].x, trail[i].y, 2.5 * unit, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCrosshair(x, y, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#f3f5fd';
    ctx.lineWidth = 1.6;
    const s = 14 * unit;
    ctx.beginPath();
    ctx.moveTo(x - s, y); ctx.lineTo(x - s * 0.35, y);
    ctx.moveTo(x + s * 0.35, y); ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s); ctx.lineTo(x, y - s * 0.35);
    ctx.moveTo(x, y + s * 0.35); ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, s * 0.7, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (game.shake > 0.3) {
      ctx.translate(rand(-game.shake, game.shake), rand(-game.shake, game.shake));
    }

    drawBackground();

    const o = game.obj;
    const st = game.state;

    if (o && (st === 'preview' || st === 'dark' || st === 'reveal')) {
      if (st === 'preview') {
        drawObject(o, 1);
      } else if (st === 'dark') {
        // Darkness veil
        ctx.fillStyle = 'rgba(4,6,14,' + (0.93 * game.darkFade) + ')';
        ctx.fillRect(-20, -20, W + 40, H + 40);
        // Afterglow: the last few trail points fade out during the first moments
        const glow = clamp(1 - game.darkT * 2.4, 0, 1);
        if (glow > 0) {
          const tr = o.trail;
          ctx.save();
          ctx.fillStyle = o.type.color;
          for (let i = Math.max(0, tr.length - 16); i < tr.length; i += 2) {
            ctx.globalAlpha = glow * 0.4 * ((i - (tr.length - 16)) / 16);
            ctx.beginPath();
            ctx.arc(tr[i].x, tr[i].y, 3 * unit, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }
        // Bouncy wall indicator
        if (o.wallsOn) {
          ctx.fillStyle = 'rgba(255,207,92,0.16)';
          ctx.fillRect(0, 0, 3, H);
          ctx.fillRect(W - 3, 0, 3, H);
        }
        if (game.aim) drawCrosshair(game.aim.x, game.aim.y, 0.8);
      } else if (st === 'reveal') {
        const r = game.reveal;
        // Residual darkness lifts
        ctx.fillStyle = 'rgba(4,6,14,' + (0.5 * game.darkFade) + ')';
        ctx.fillRect(-20, -20, W + 40, H + 40);

        drawTrail(o, r.snap.trailIdx, 0.7);
        if (o.alive) {
          drawObject(o, 1);
          drawGhost(o, r.snap);
        }

        if (r.tap) {
          // Shot marker + connector + distance label
          drawCrosshair(r.tap.x, r.tap.y, 1);
          if (r.kind === 'miss') {
            ctx.save();
            ctx.strokeStyle = '#ff5a7a';
            ctx.setLineDash([6, 6]);
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(r.tap.x, r.tap.y);
            ctx.lineTo(r.snap.x, r.snap.y);
            ctx.stroke();
            ctx.restore();
            const mx = (r.tap.x + r.snap.x) / 2, my = (r.tap.y + r.snap.y) / 2;
            const cm = (r.dist * 0.1 / unit).toFixed(1);
            drawLabel(mx, my - 16 * unit, cm + ' cm', '#ff5a7a');
          }
        }
      }
    }

    // Tracers
    for (const t of game.tracers) {
      const a = t.life / t.max;
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      const grad = ctx.createLinearGradient(t.x1, t.y1, t.x2, t.y2);
      grad.addColorStop(0, 'rgba(255,207,92,0)');
      grad.addColorStop(1, '#ffcf5c');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.stroke();
      ctx.globalAlpha = a;
      ctx.fillStyle = '#fff2cf';
      ctx.beginPath();
      ctx.arc(t.x2, t.y2, 4 * unit * a, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of game.particles) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a;
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + (1 - a) * 90 * unit, 0, TAU);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Score popups
    for (const p of game.popups) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.font = '800 ' + Math.round(26 * unit) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 8;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }

    // Reveal headline & breakdown
    if (st === 'reveal' && game.reveal) drawRevealText(game.reveal);

    // Center flashes
    for (const f of game.flashes) {
      const a = clamp(f.life / f.max, 0, 1) * clamp((f.max - f.life) * 8, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.font = '800 ' + Math.round(20 * unit) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 10;
      ctx.fillText(f.text, W / 2, H * 0.32);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawLabel(x, y, text, color) {
    ctx.save();
    ctx.font = '800 ' + Math.round(15 * unit) + 'px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 18;
    const h = 24 * unit;
    x = clamp(x, w / 2 + 4, W - w / 2 - 4);
    y = clamp(y, h, H - h);
    ctx.fillStyle = 'rgba(11,16,32,0.88)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, 7);
    else ctx.rect(x - w / 2, y - h / 2, w, h);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 1);
    ctx.restore();
  }

  function drawRevealText(r) {
    let head = '', sub = '', color = '#f3f5fd';
    if (r.kind === 'hit') {
      if (r.tier === 'perfect') { head = 'PERFECT HIT!'; color = '#ffcf5c'; }
      else if (r.tier === 'good') { head = 'NICE SHOT!'; color = '#59e0a8'; }
      else { head = 'GRAZED IT!'; color = '#59e0a8'; }
      sub = r.base + ' pts × ' + r.mult.toFixed(1).replace('.0', '') + ' combo = +' + r.gained;
    } else if (r.kind === 'miss') {
      const cm = (r.dist * 0.1 / unit).toFixed(1);
      color = '#ff5a7a';
      if (Math.abs(r.along) > r.perp * 1.3) {
        head = r.along > 0 ? 'TOO EARLY!' : 'TOO LATE!';
        sub = r.along > 0
          ? "It hadn't reached that spot yet — you fired " + cm + ' cm ahead.'
          : 'It had already passed — you were ' + cm + ' cm behind.';
      } else {
        head = 'MISSED BY ' + cm + ' CM!';
        sub = "Study the trail — you'll feel it next time.";
      }
    } else if (r.kind === 'timeout') {
      head = "TIME'S UP!";
      color = '#ff5a7a';
      sub = "You never fired — don't wait too long in the dark.";
    } else {
      head = 'IT ESCAPED!';
      color = '#ff5a7a';
      sub = 'It left the screen. Shoot sooner next time.';
    }

    const a = clamp(r.timer * 5, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 14;
    ctx.font = '800 ' + Math.round(34 * unit) + 'px system-ui, sans-serif';
    ctx.fillText(head, W / 2, H * 0.2);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#c7cde6';
    ctx.font = '600 ' + Math.round(15 * unit) + 'px system-ui, sans-serif';
    ctx.fillText(sub, W / 2, H * 0.2 + 32 * unit);
    ctx.restore();
  }

  // ---------- Main loop ----------

  let lastTs = null;
  function loop(ts) {
    requestAnimationFrame(loop);
    if (game.paused) { lastTs = null; return; }
    if (lastTs === null) { lastTs = ts; return; }
    const dt = clamp((ts - lastTs) / 1000, 0, 0.033);
    lastTs = ts;
    if (game.state !== 'menu' && game.state !== 'over') update(dt);
    render();
  }
  requestAnimationFrame(loop);

  // ---------- Input ----------

  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    const p = pointerPos(e);
    game.aim = p;
    if (game.state === 'dark') {
      shootAt(p.x, p.y);
    } else if (game.state === 'preview') {
      addFlash('WAIT FOR THE BLACKOUT!', 0.7, '#8a92b5');
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    game.aim = pointerPos(e);
  });

  document.addEventListener('visibilitychange', () => {
    game.paused = document.hidden;
    if (audio.ctx) {
      if (document.hidden) audio.ctx.suspend();
      else if (audio.enabled) audio.ctx.resume();
    }
  });

  dom.btnStart.addEventListener('click', () => { audio.unlock(); audio.ui(); startGame(); });
  dom.btnRetry.addEventListener('click', () => { audio.ui(); startGame(); });
  dom.btnMenu.addEventListener('click', () => { audio.ui(); showMenu(); });
  dom.sound.addEventListener('click', () => {
    audio.unlock();
    audio.enabled = !audio.enabled;
    dom.sound.textContent = audio.enabled ? 'SOUND ON' : 'SOUND OFF';
    if (audio.ctx) {
      if (audio.enabled) audio.ctx.resume(); else audio.ctx.suspend();
    }
  });

  // Test hook: advance the simulation manually and shoot programmatically.
  window.GA_STEP = function (dt, steps) {
    for (let i = 0; i < (steps || 1); i++) update(dt || 0.016);
    render();
  };
  window.GA_SHOOT = function (x, y) { shootAt(x, y); render(); };

  showMenu();
})();
