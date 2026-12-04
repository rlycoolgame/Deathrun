// Deathrun - Main Game Engine, 3D Renderer, Character Rig, Physics, Match State & UI.
// Deployable as pure static files on GitHub Pages with Three.js + Supabase Realtime.

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
import { ICONS, sanitizeName, sanitizeRoomName, sanitizeRoomCode, escapeHtml } from './icons.js';
import { sound } from './audio.js';
import { MAPS, MAP_LIST, generateCoursePlan, buildCourse3D } from './maps.js';
import { TRAP_DEFS } from './traps.js';
import { InputController } from './controls.js';
import { NetworkManager } from './network.js';
import { getSupabaseConfig, saveSupabaseConfig } from './config.js';

// ==================== CONSTANTS & STORAGE ====================

const CANDY_SWATCHES = [
  '#ff6b9d', // Bubblegum Pink
  '#4ce0a7', // Mint Pop
  '#ffd84d', // Lemon Drop
  '#5ecbff', // Sky Fizz
  '#c4a1ff', // Grape Candy
  '#ff9f43', // Peach Sherbet
  '#ff4d6d', // Cherry Pop
  '#7bf1a8', // Lime Zest
  '#70d6ff', // Cotton Blue
  '#f15bb5', // Berry Blast
  '#fee440', // Banana Toy
  '#fff1e6', // Marshmallow
];

const PROFILE_KEY = 'deathrun_profile_v1';
const SETTINGS_KEY = 'deathrun_settings_v1';
const ROUND_DURATION = 90;
const COUNTDOWN_SEC = 3.2;

const DEFAULT_SETTINGS = {
  soundOn: true,
  quality: 'auto', // 'auto' | 'high' | 'low'
  touchSize: 'medium', // 'small' | 'medium' | 'large'
  joystickSide: 'left', // 'left' | 'right'
  cameraSensitivity: 1.0,
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
  } catch (_) {
    return { ...fallback };
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {}
}

// ==================== BLOCKY CHARACTER RIG ====================

function makeNameSprite(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(42, 24, 58, 0.86)';
    ctx.strokeStyle = '#150b1f';
    ctx.lineWidth = 6;
    const w = 240;
    const h = 48;
    const x = 8;
    const y = 8;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, 14);
    } else {
      const r = 14;
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 26px "Comic Sans MS", "Chalkboard SE", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sanitizeName(text, 'Player', 16), 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.8, 0.7, 1);
  sp.position.set(0, 2.55, 0);
  return sp;
}

function createCharacterRig(colorHex = '#ff6b9d', labelName = null) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xffe4c4, flatShading: true });
  const pantsMat = new THREE.MeshLambertMaterial({ color: 0x2a183a, flatShading: true });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a0f24 });
  const stripeMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.44), bodyMat);
  torso.position.set(0, 1.05, 0);
  bodyPivot.add(torso);

  // Cute toy chest stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.16, 0.46), stripeMat);
  stripe.position.set(0, 1.12, 0);
  bodyPivot.add(stripe);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), skinMat);
  head.position.set(0, 1.78, 0);
  bodyPivot.add(head);

  // Colored cap/headband matching body color
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.68), bodyMat);
  cap.position.set(0, 2.02, 0);
  bodyPivot.add(cap);

  // Eyes facing -Z (forward)
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.05), eyeMat);
  eyeL.position.set(-0.14, 1.78, -0.31);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.14;
  bodyPivot.add(eyeL, eyeR);

  // Arms (pivoted at shoulder)
  const armL = new THREE.Group();
  armL.position.set(-0.5, 1.38, 0);
  const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), bodyMat);
  armLMesh.position.set(0, -0.3, 0);
  armL.add(armLMesh);

  const armR = new THREE.Group();
  armR.position.set(0.5, 1.38, 0);
  const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), bodyMat);
  armRMesh.position.set(0, -0.3, 0);
  armR.add(armRMesh);
  bodyPivot.add(armL, armR);

  // Legs (pivoted at hip)
  const legL = new THREE.Group();
  legL.position.set(-0.2, 0.66, 0);
  const legLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.66, 0.28), pantsMat);
  legLMesh.position.set(0, -0.33, 0);
  legL.add(legLMesh);

  const legR = new THREE.Group();
  legR.position.set(0.2, 0.66, 0);
  const legRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.66, 0.28), pantsMat);
  legRMesh.position.set(0, -0.33, 0);
  legR.add(legRMesh);
  bodyPivot.add(legL, legR);

  // Fake blob shadow (lightweight, crisp depth cue on iPad)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 12),
    new THREE.MeshBasicMaterial({ color: 0x1a0f24, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.position.set(0, 0.04, 0);
  root.add(shadow);

  let nameSprite = null;
  if (labelName) {
    nameSprite = makeNameSprite(labelName);
    root.add(nameSprite);
  }

  return {
    root,
    bodyPivot,
    bodyMat,
    armL,
    armR,
    legL,
    legR,
    shadow,
    nameSprite,
    setColor(hex) {
      bodyMat.color.set(hex);
    },
    animate(anim, t) {
      // Reset pivot baseline
      bodyPivot.position.set(0, 0, 0);
      bodyPivot.rotation.set(0, 0, 0);
      bodyPivot.scale.set(1, 1, 1);

      if (anim === 'slide') {
        // Exaggerated lean-back slide pose with legs forward and arms flung out
        bodyPivot.position.y = -0.35;
        bodyPivot.position.z = 0.22;
        bodyPivot.rotation.x = 0.96; // lean back!
        armL.rotation.set(-0.4, 0, 1.15);
        armR.rotation.set(-0.4, 0, -1.15);
        legL.rotation.set(0.25, 0, 0.08);
        legR.rotation.set(-0.1, 0, -0.08);
      } else if (anim === 'run') {
        const s = Math.sin(t * 14);
        bodyPivot.position.y = Math.abs(Math.cos(t * 14)) * 0.12;
        bodyPivot.rotation.x = -0.18;
        armL.rotation.set(s * 0.95, 0, 0.14);
        armR.rotation.set(-s * 0.95, 0, -0.14);
        legL.rotation.set(-s * 1.05, 0, 0);
        legR.rotation.set(s * 1.05, 0, 0);
      } else if (anim === 'jump') {
        bodyPivot.rotation.x = -0.1;
        armL.rotation.set(-2.3, 0, 0.35);
        armR.rotation.set(-2.3, 0, -0.35);
        legL.rotation.set(0.55, 0, 0);
        legR.rotation.set(-0.35, 0, 0);
      } else if (anim === 'fall') {
        const s = Math.sin(t * 22);
        bodyPivot.rotation.z = s * 0.25;
        armL.rotation.set(-2.6 + s * 0.4, 0, 0.5);
        armR.rotation.set(-2.6 - s * 0.4, 0, -0.5);
        legL.rotation.set(s * 0.9, 0, 0);
        legR.rotation.set(-s * 0.9, 0, 0);
      } else if (anim === 'celebrate') {
        const hop = Math.abs(Math.sin(t * 9));
        bodyPivot.position.y = hop * 0.65;
        bodyPivot.rotation.y = Math.sin(t * 4.5) * 0.5;
        armL.rotation.set(-2.8, 0, 0.3 + Math.sin(t * 12) * 0.2);
        armR.rotation.set(-2.8, 0, -0.3 - Math.sin(t * 12) * 0.2);
        legL.rotation.set(hop * 0.3, 0, 0);
        legR.rotation.set(-hop * 0.3, 0, 0);
      } else if (anim === 'eliminated') {
        bodyPivot.position.y = -0.5;
        bodyPivot.rotation.x = -Math.PI * 0.5;
        bodyPivot.scale.set(0.85, 0.85, 0.85);
        armL.rotation.set(0, 0, 1.3);
        armR.rotation.set(0, 0, -1.3);
        legL.rotation.set(0, 0, 0.2);
        legR.rotation.set(0, 0, -0.2);
      } else {
        // idle
        const bob = Math.sin(t * 3.2);
        bodyPivot.position.y = bob * 0.05;
        armL.rotation.set(bob * 0.1, 0, 0.12);
        armR.rotation.set(-bob * 0.1, 0, -0.12);
        legL.rotation.set(0, 0, 0);
        legR.rotation.set(0, 0, 0);
      }
    },
  };
}

// ==================== PARTICLE BURST / SLIDE SPARKLE TRAIL ====================

class ToyParticleSystem {
  constructor(scene, maxCount = 80) {
    this.maxCount = maxCount;
    this.pool = [];
    this.cursor = 0;

    const geo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dummy = new THREE.Object3D();
    this.tmpColor = new THREE.Color();

    for (let i = 0; i < maxCount; i++) {
      this.pool.push({
        alive: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        scale: 1,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);
  }

  emit(x, y, z, colorHex = 0xfffdf9, count = 3, speed = 2.5) {
    for (let k = 0; k < count; k++) {
      const p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % this.maxCount;
      p.alive = true;
      p.x = x + (Math.random() - 0.5) * 0.4;
      p.y = y + Math.random() * 0.3;
      p.z = z + (Math.random() - 0.5) * 0.4;
      p.vx = (Math.random() - 0.5) * speed;
      p.vy = 1.2 + Math.random() * speed;
      p.vz = (Math.random() - 0.5) * speed;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.26;
      p.scale = 0.7 + Math.random() * 0.8;
      this.mesh.setColorAt(this.cursor === 0 ? this.maxCount - 1 : this.cursor - 1, this.tmpColor.setHex(colorHex));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.maxCount; i++) {
      const p = this.pool[i];
      if (!p.alive) continue;
      any = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.alive = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.set(0.001, 0.001, 0.001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vy -= 9 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (1 - p.life / p.maxLife);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.life * 6, p.life * 8, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ==================== SURFACE HELPER ====================

function surfaceTopY(s, x, z) {
  const span = Math.max(0.001, s.maxZ - s.minZ);
  const t = Math.max(0, Math.min(1, (s.maxZ - z) / span));
  let y = s.yStart + (s.yEnd - s.yStart) * t;
  if (s.tiltX) {
    const cx = (s.minX + s.maxX) * 0.5;
    y += (x - cx) * s.tiltX;
  }
  return y;
}

// ==================== MAIN APPLICATION CLASS ====================

class DeathrunApp {
  constructor() {
    this.profile = loadJSON(PROFILE_KEY, {
      name: `Runner${Math.floor(10 + Math.random() * 89)}`,
      color: CANDY_SWATCHES[0],
    });
    this.profile.name = sanitizeName(this.profile.name, 'Runner', 16);

    this.settings = loadJSON(SETTINGS_KEY, DEFAULT_SETTINGS);
    sound.setMuted(!this.settings.soundOn);

    // UI state
    this.currentScreen = 'menu';
    this.inGameplay = false;
    this.rotateDismissed = false;
    this.appPaused = false;

    // 3D core
    this.canvas = document.getElementById('game-canvas');
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 420);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.settings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.activeLowQuality = this.settings.quality === 'low';
    this._applyPixelRatio();

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0xffaa66, 1.15);
    this.scene.add(this.hemiLight);
    this.dirLight = new THREE.DirectionalLight(0xfff7e6, 0.95);
    this.dirLight.position.set(28, 52, 24);
    this.scene.add(this.dirLight);

    this.particles = new ToyParticleSystem(this.scene, this.activeLowQuality ? 40 : 90);
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();

    // Course & Actors
    this.course = null;
    this.localRig = null;
    this.remotePlayers = new Map(); // id -> { rig, state, target, lastUpdate }
    this.trapperRig = null;

    // Match & Round state
    this.match = {
      active: false,
      phase: 'lobby', // 'lobby' | 'countdown' | 'playing' | 'round_end' | 'match_end'
      roundNum: 0,
      totalRounds: 5,
      mapId: 'candy_cloud',
      seed: 12345,
      trapperId: null,
      roundStartTime: 0, // local performance.now()/1000 aligned
      roundDuration: ROUND_DURATION,
      scores: {}, // playerId -> points
      eliminated: new Set(),
      finished: new Set(),
      roundEndTimer: null,
      countdownTimer: null,
      lastTickSec: -1,
    };

    // Local Runner physics state
    this.runner = {
      x: 0,
      y: 4.2,
      z: 2,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0, // 0 faces -Z
      camYaw: 0,
      camPitch: 0.36,
      grounded: false,
      coyoteTimer: 0,
      jumpBufTimer: 0,
      isSliding: false,
      slideTimer: 0,
      slideCooldown: 0,
      slideDirX: 0,
      slideDirZ: -1,
      slideSpeed: 0,
      forcedDuck: false,
      alive: true,
      hasFinished: false,
      anim: 'idle',
      sparkleAcc: 0,
      knockbackLock: 0,
    };

    // Trapper camera state
    this.trapperCamZ = -50;
    this.trapperAutoFollow = true;
    this.trapperPanHold = 0; // -1 | 0 | 1

    // Solo practice / movement test state
    this.solo = {
      active: false,
      mapIndex: 0,
      autoTraps: true,
      startSec: 0,
      respawnTimer: null,
      nextCourseTimer: null,
    };

    // Net sync throttling
    this.lastNetSend = 0;

    // FPS auto-quality monitor
    this.fpsSamples = [];
    this.lowFpsDuration = 0;

    // Preview 3D renderer (Customize screen)
    this.preview = null;

    // Input & Networking
    this.input = new InputController(this.canvas, {
      onTrapperKey: (idx) => this.tryActivateTrap(idx),
      onWorldTap: (cx, cy) => this.handleTrapperWorldTap(cx, cy),
    });
    this.input.applySettings(this.settings);

    this.net = new NetworkManager({
      onBackendMode: (mode) => this._updateBackendBadge(mode),
      onRosterChange: (list, hostId) => this._handleRosterChange(list, hostId),
      onHostChanged: (hostId, hostName) => this._handleHostChanged(hostId, hostName),
      onPlayerLeft: (pid) => this._handlePlayerLeft(pid),
      onRoomMeta: (room) => this._renderLobbyMeta(room),
      onMessage: (type, data, from) => this._handleNetMessage(type, data, from),
      onAppHidden: () => this._handleAppHidden(),
      onAppVisible: () => this._handleAppVisible(),
      onAwayDisconnect: (msg) => this._handleAwayDisconnect(msg),
      onReconnected: () => this.showBanner('RECONNECTED', 'Welcome back to the room!', 2000),
    });
    this.net.setProfile(this.profile.name, this.profile.color);

    // Initialize UI, icons, background diorama, and main loop
    this._injectIcons();
    this._bindUI();
    this._setupViewportHandlers();
    this._loadBackgroundDiorama();
    this._refreshProfileUI();
    this._applySettingsToUI();
    this._checkIPadA2HS();

    this.prevTime = performance.now();
    this.animFrame = requestAnimationFrame((t) => this._loop(t));
  }

  // ==================== ICON INJECTION & UI BINDING ====================

  _injectIcons() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      const key = el.getAttribute('data-icon');
      if (ICONS[key]) el.innerHTML = ICONS[key];
    });
    this._updateMuteIcons();
    const gSet = document.getElementById('btn-settings-global');
    const hSet = document.getElementById('btn-hud-settings');
    if (gSet) gSet.innerHTML = ICONS.settings;
    if (hSet) hSet.innerHTML = ICONS.settings;
  }

  _updateMuteIcons() {
    const icon = this.settings.soundOn ? ICONS.soundOn : ICONS.soundOff;
    const b1 = document.getElementById('btn-mute-global');
    const b2 = document.getElementById('btn-hud-mute');
    if (b1) b1.innerHTML = icon;
    if (b2) b2.innerHTML = icon;
    const sBtn = document.getElementById('btn-setting-sound');
    if (sBtn) {
      sBtn.textContent = this.settings.soundOn ? 'ON' : 'OFF';
      sBtn.className = `toy-btn btn-sm ${this.settings.soundOn ? 'btn-mint' : 'btn-pink'}`;
    }
  }

  _updateBackendBadge(mode) {
    const pill = document.getElementById('backend-pill');
    if (!pill) return;
    if (mode === 'supabase') {
      pill.textContent = 'Supabase Online';
      pill.classList.add('online');
    } else {
      pill.textContent = 'Local Tab Mode';
      pill.classList.remove('online');
    }
  }

  _checkIPadA2HS() {
    const ua = navigator.userAgent || '';
    const isIPadOrIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    const tip = document.getElementById('a2hs-tip');
    if (tip && isIPadOrIOS && !isStandalone) {
      tip.classList.remove('hidden');
    }
  }

  _refreshProfileUI() {
    const nameEl = document.getElementById('menu-player-name');
    const dotEl = document.getElementById('menu-avatar-dot');
    if (nameEl) nameEl.textContent = this.profile.name;
    if (dotEl) dotEl.style.background = this.profile.color;
  }

  _bindUI() {
    const click = (id, fn) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', () => {
          sound.playClick();
          fn();
        });
      }
    };

    // Main Menu navigation
    click('btn-nav-play', () => {
      this.showScreen('servers');
      this.refreshServerList();
    });
    click('btn-nav-host', () => {
      document.getElementById('host-error').classList.add('hidden');
      const nameIn = document.getElementById('input-room-name');
      if (nameIn && !nameIn.value) nameIn.value = `${this.profile.name}'s Run`;
      this.showScreen('host');
    });
    click('btn-nav-code', () => {
      document.getElementById('code-error').classList.add('hidden');
      document.getElementById('input-join-code').value = '';
      this.showScreen('code');
    });
    click('btn-nav-customize', () => {
      this.showScreen('customize');
      this._initCustomizeScreen();
    });
    click('btn-nav-solo', () => {
      this.startSoloPractice(0);
    });

    // Solo practice HUD buttons
    click('btn-solo-respawn', () => {
      if (this.solo.active) this._respawnSoloRunner();
    });
    click('btn-solo-nextmap', () => {
      if (this.solo.active) this.startSoloPractice(this.solo.mapIndex + 1);
    });
    click('btn-solo-autotraps', () => {
      if (!this.solo.active) return;
      this.solo.autoTraps = !this.solo.autoTraps;
      const b = document.getElementById('btn-solo-autotraps');
      if (b) {
        b.textContent = `Auto-Traps: ${this.solo.autoTraps ? 'ON' : 'OFF'}`;
        b.classList.toggle('hud-btn-mint', this.solo.autoTraps);
      }
    });

    // Back buttons
    document.querySelectorAll('.btn-back-menu').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playClick();
        this.showScreen('menu');
      });
    });

    // Server browser buttons
    click('btn-refresh-servers', () => this.refreshServerList());
    click('btn-servers-to-host', () => this.showScreen('host'));
    click('btn-servers-to-code', () => this.showScreen('code'));

    // Host form
    let hostPublic = true;
    const btnPub = document.getElementById('btn-vis-public');
    const btnPriv = document.getElementById('btn-vis-private');
    btnPub.addEventListener('click', () => {
      sound.playClick();
      hostPublic = true;
      btnPub.className = 'toy-btn btn-mint active-choice';
      btnPriv.className = 'toy-btn btn-white';
    });
    btnPriv.addEventListener('click', () => {
      sound.playClick();
      hostPublic = false;
      btnPriv.className = 'toy-btn btn-yellow active-choice';
      btnPub.className = 'toy-btn btn-white';
    });

    const roomNameInput = document.getElementById('input-room-name');
    roomNameInput.addEventListener('input', () => {
      const cleaned = roomNameInput.value.replace(/[^\x20-\x7E\u00A0-\u024F]/g, '');
      if (cleaned !== roomNameInput.value) roomNameInput.value = cleaned;
    });

    document.getElementById('form-host').addEventListener('submit', async (e) => {
      e.preventDefault();
      sound.playClick();
      const errEl = document.getElementById('host-error');
      errEl.classList.add('hidden');
      const btn = document.getElementById('btn-create-room');
      btn.disabled = true;
      btn.textContent = 'Creating...';

      try {
        const roomName = sanitizeRoomName(roomNameInput.value, `${this.profile.name}'s Run`, 28);
        const maxPlayers = Number(document.getElementById('input-max-players').value) || 8;
        const roundsTotal = Number(document.getElementById('input-rounds').value) || 5;
        const mapId = document.getElementById('input-map').value || 'random';

        await this.net.createRoom({
          name: roomName,
          maxPlayers,
          isPublic: hostPublic,
          mapId,
          roundsTotal,
        });
        this._enterLobbyUI();
      } catch (err) {
        errEl.textContent = err.message || 'Could not create room.';
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Create Room';
      }
    });

    // Join by Code form
    const codeIn = document.getElementById('input-join-code');
    codeIn.addEventListener('input', () => {
      codeIn.value = sanitizeRoomCode(codeIn.value);
    });
    document.getElementById('form-code').addEventListener('submit', async (e) => {
      e.preventDefault();
      sound.playClick();
      const errEl = document.getElementById('code-error');
      errEl.classList.add('hidden');
      const btn = document.getElementById('btn-submit-code');
      btn.disabled = true;
      btn.textContent = 'Joining...';

      try {
        const room = await this.net.findRoomByCode(codeIn.value);
        await this.net.joinRoom(room);
        this._enterLobbyUI();
      } catch (err) {
        errEl.textContent = err.message || 'Room not found.';
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Join Room';
      }
    });

    // Lobby buttons
    click('btn-leave-lobby', async () => {
      await this.net.leaveRoom();
      this.inGameplay = false;
      this.input.setRole('none');
      this.showScreen('menu');
    });

    click('btn-copy-code', async () => {
      if (!this.net.room) return;
      const code = this.net.room.code;
      try {
        await navigator.clipboard.writeText(code);
        const b = document.getElementById('btn-copy-code');
        b.textContent = 'Copied!';
        setTimeout(() => (b.textContent = 'Copy Code'), 1400);
      } catch (_) {
        this.showNotice('Room Code', `Share this code with friends: ${code}`);
      }
    });

    click('btn-start-match', () => {
      if (!this.net.isHost()) return;
      if (this.net.players.size < 2) return;
      this.hostStartMatch();
    });

    // HUD buttons
    click('btn-hud-leave', async () => {
      await this.net.leaveRoom();
      this._exitGameplayToMenu();
    });

    // Mute toggles
    const toggleMute = () => {
      this.settings.soundOn = !this.settings.soundOn;
      sound.setMuted(!this.settings.soundOn);
      saveJSON(SETTINGS_KEY, this.settings);
      this._updateMuteIcons();
    };
    click('btn-mute-global', toggleMute);
    click('btn-hud-mute', toggleMute);
    click('btn-setting-sound', toggleMute);

    // Settings modal
    const openSettings = () => {
      this._applySettingsToUI();
      document.getElementById('modal-settings').classList.remove('hidden');
    };
    click('btn-settings-global', openSettings);
    click('btn-hud-settings', openSettings);
    click('btn-close-settings', () => {
      document.getElementById('modal-settings').classList.add('hidden');
    });

    // Settings inputs
    document.getElementById('setting-quality').addEventListener('change', (e) => {
      this.settings.quality = e.target.value;
      saveJSON(SETTINGS_KEY, this.settings);
      this.activeLowQuality = this.settings.quality === 'low';
      this._applyPixelRatio();
    });

    document.getElementById('setting-touch-size').addEventListener('change', (e) => {
      this.settings.touchSize = e.target.value;
      saveJSON(SETTINGS_KEY, this.settings);
      this.input.applySettings(this.settings);
    });

    document.getElementById('setting-joy-side').addEventListener('change', (e) => {
      this.settings.joystickSide = e.target.value;
      saveJSON(SETTINGS_KEY, this.settings);
      this.input.applySettings(this.settings);
    });

    const sensRange = document.getElementById('setting-sens');
    sensRange.addEventListener('input', () => {
      this.settings.cameraSensitivity = Number(sensRange.value);
      document.getElementById('setting-sens-val').textContent = `${this.settings.cameraSensitivity.toFixed(1)}x`;
      saveJSON(SETTINGS_KEY, this.settings);
      this.input.applySettings(this.settings);
    });

    click('btn-save-supabase', () => {
      const url = document.getElementById('setting-sb-url').value.trim();
      const key = document.getElementById('setting-sb-key').value.trim();
      saveSupabaseConfig(url, key);
      this.net.initBackend();
      this.showNotice(
        'Server Settings Saved',
        this.net.mode === 'supabase'
          ? 'Connected to Supabase Realtime! You can now host and join online rooms across devices.'
          : 'Cleared Supabase keys. Running in Local Multi-Tab Mode inside this browser.'
      );
    });

    // Scoreboard buttons
    click('btn-play-again', () => {
      if (this.net.isHost() && this.net.players.size >= 2) {
        document.getElementById('modal-scoreboard').classList.add('hidden');
        this.hostStartMatch();
      }
    });
    click('btn-back-lobby', () => {
      document.getElementById('modal-scoreboard').classList.add('hidden');
      if (this.net.isHost()) {
        this.net.broadcast('return_lobby', { reason: '' });
      }
      this._returnToLobby();
    });

    // Notice modal OK
    click('btn-notice-ok', () => {
      document.getElementById('modal-notice').classList.add('hidden');
    });

    // Portrait overlay dismiss
    click('btn-dismiss-rotate', () => {
      this.rotateDismissed = true;
      document.getElementById('rotate-overlay').classList.add('hidden');
    });

    // Trapper camera buttons
    const bindHold = (id, dir) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.trapperAutoFollow = false;
        this._updateFollowBtn();
        this.trapperPanHold = dir;
      });
      const stop = () => {
        if (this.trapperPanHold === dir) this.trapperPanHold = 0;
      };
      el.addEventListener('pointerup', stop);
      el.addEventListener('pointercancel', stop);
      el.addEventListener('pointerleave', stop);
    };
    bindHold('btn-trap-pan-left', -1);
    bindHold('btn-trap-pan-right', 1);

    click('btn-trap-follow', () => {
      this.trapperAutoFollow = !this.trapperAutoFollow;
      this._updateFollowBtn();
    });

    // Bind Runner touch DOM into InputController
    this.input.bindTouchDOM({
      root: document.getElementById('touch-controls'),
      joyZone: document.getElementById('joy-zone'),
      joyBase: document.getElementById('joy-base'),
      joyKnob: document.getElementById('joy-knob'),
      btnJump: document.getElementById('btn-touch-jump'),
      btnSlide: document.getElementById('btn-touch-slide'),
      btnSprint: document.getElementById('btn-touch-sprint'),
      slideCdFill: document.getElementById('touch-slide-cd'),
      slideCdText: document.getElementById('touch-slide-cd-text'),
    });
    this.input.applySettings(this.settings);

    // Keep inputs visible when iPad on-screen keyboard opens
    document.querySelectorAll('input, select').forEach((inp) => {
      inp.addEventListener('focus', () => {
        setTimeout(() => {
          try {
            inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } catch (_) {}
        }, 260);
      });
    });
  }

  _updateFollowBtn() {
    const b = document.getElementById('btn-trap-follow');
    if (!b) return;
    b.textContent = `Auto-Follow Leader: ${this.trapperAutoFollow ? 'ON' : 'OFF'}`;
    b.classList.toggle('active-choice', this.trapperAutoFollow);
    b.classList.toggle('btn-yellow', this.trapperAutoFollow);
    b.classList.toggle('btn-white', !this.trapperAutoFollow);
  }

  _applySettingsToUI() {
    document.getElementById('setting-quality').value = this.settings.quality;
    document.getElementById('setting-touch-size').value = this.settings.touchSize;
    document.getElementById('setting-joy-side').value = this.settings.joystickSide;
    document.getElementById('setting-sens').value = String(this.settings.cameraSensitivity);
    document.getElementById('setting-sens-val').textContent = `${this.settings.cameraSensitivity.toFixed(1)}x`;
    const sb = getSupabaseConfig();
    document.getElementById('setting-sb-url').value = sb.url;
    document.getElementById('setting-sb-key').value = sb.anonKey;
    this._updateMuteIcons();
  }

  showScreen(name) {
    this.currentScreen = name;
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    const target = document.getElementById(`screen-${name}`);
    if (target) target.classList.add('active');

    const gBar = document.getElementById('global-bar');
    if (gBar) gBar.classList.toggle('hidden', this.inGameplay);
    this._checkOrientationOverlay();
  }

  showNotice(title, body) {
    document.getElementById('notice-title').textContent = sanitizeName(title, 'Notice', 40);
    document.getElementById('notice-body').textContent = body;
    document.getElementById('modal-notice').classList.remove('hidden');
  }

  showBanner(title, sub = '', durationMs = 2400) {
    const el = document.getElementById('hud-banner');
    document.getElementById('hud-banner-title').textContent = title;
    document.getElementById('hud-banner-sub').textContent = sub;
    el.classList.remove('hidden');
    clearTimeout(this._bannerTimeout);
    if (durationMs > 0) {
      this._bannerTimeout = setTimeout(() => el.classList.add('hidden'), durationMs);
    }
  }

  // ==================== VIEWPORT, RESIZE & ORIENTATION ====================

  _setupViewportHandlers() {
    const syncSize = () => {
      const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const w = window.visualViewport ? window.visualViewport.width : window.innerWidth;
      document.documentElement.style.setProperty('--app-height', `${Math.round(h)}px`);
      this.camera.aspect = Math.max(0.2, w / Math.max(1, h));
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
      this._applyPixelRatio();
      this._checkOrientationOverlay();
    };

    window.addEventListener('resize', syncSize);
    window.addEventListener('orientationchange', () => setTimeout(syncSize, 150));
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncSize);
    }
    syncSize();
  }

  _applyPixelRatio() {
    const raw = window.devicePixelRatio || 1;
    const cap = this.activeLowQuality ? 1.0 : 2.0;
    this.renderer.setPixelRatio(Math.min(raw, cap));
  }

  _checkOrientationOverlay() {
    const overlay = document.getElementById('rotate-overlay');
    if (!overlay) return;
    const isPortrait = window.innerHeight > window.innerWidth;
    const shouldShow = this.inGameplay && this.input.isTouchDevice && isPortrait && !this.rotateDismissed;
    overlay.classList.toggle('hidden', !shouldShow);
    if (!isPortrait) {
      this.rotateDismissed = false;
    }
  }

  // ==================== CUSTOMIZE SCREEN + LIVE 3D PREVIEW ====================

  _initCustomizeScreen() {
    const nameIn = document.getElementById('input-player-name');
    const customCol = document.getElementById('input-custom-color');
    const grid = document.getElementById('swatch-grid');

    nameIn.value = this.profile.name;
    customCol.value = this.profile.color;

    let draftColor = this.profile.color;
    let draftPose = 'idle';

    // Build candy swatches once
    grid.innerHTML = '';
    for (const hex of CANDY_SWATCHES) {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = `color-swatch${hex.toLowerCase() === draftColor.toLowerCase() ? ' selected' : ''}`;
      sw.style.background = hex;
      sw.setAttribute('aria-label', `Color ${hex}`);
      sw.addEventListener('click', () => {
        sound.playClick();
        draftColor = hex;
        customCol.value = hex;
        grid.querySelectorAll('.color-swatch').forEach((b) => b.classList.remove('selected'));
        sw.classList.add('selected');
        if (this.preview) this.preview.rig.setColor(hex);
      });
      grid.appendChild(sw);
    }

    customCol.oninput = () => {
      draftColor = customCol.value;
      grid.querySelectorAll('.color-swatch').forEach((b) => b.classList.remove('selected'));
      if (this.preview) this.preview.rig.setColor(draftColor);
    };

    document.querySelectorAll('.pose-btn').forEach((btn) => {
      btn.onclick = () => {
        sound.playClick();
        draftPose = btn.getAttribute('data-pose') || 'idle';
        document.querySelectorAll('.pose-btn').forEach((b) => b.classList.remove('active-choice'));
        btn.classList.add('active-choice');
        if (this.preview) this.preview.pose = draftPose;
      };
    });

    document.getElementById('btn-save-customize').onclick = () => {
      sound.playClick();
      this.profile.name = sanitizeName(nameIn.value, 'Runner', 16);
      this.profile.color = draftColor;
      saveJSON(PROFILE_KEY, this.profile);
      this.net.setProfile(this.profile.name, this.profile.color);
      this._refreshProfileUI();
      this.showScreen('menu');
    };

    // Init Three.js rotating preview if not yet built
    if (!this.preview) {
      const pCanvas = document.getElementById('preview-canvas');
      const pScene = new THREE.Scene();
      const pCam = new THREE.PerspectiveCamera(42, 1, 0.1, 40);
      pCam.position.set(0, 1.9, 4.3);
      pCam.lookAt(0, 1.15, 0);

      const pRend = new THREE.WebGLRenderer({ canvas: pCanvas, alpha: true, antialias: true });
      pRend.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      pRend.setSize(220, 220, false);

      pScene.add(new THREE.HemisphereLight(0xffffff, 0xffcce0, 1.25));
      const dl = new THREE.DirectionalLight(0xffffff, 0.85);
      dl.position.set(3, 6, 4);
      pScene.add(dl);

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.3, 0.35, 8),
        new THREE.MeshLambertMaterial({ color: 0xffd84d, flatShading: true })
      );
      ped.position.y = -0.18;
      pScene.add(ped);

      const rig = createCharacterRig(draftColor);
      pScene.add(rig.root);

      this.preview = { scene: pScene, camera: pCam, renderer: pRend, rig, pose: 'idle' };
    } else {
      this.preview.rig.setColor(draftColor);
      this.preview.pose = 'idle';
    }
  }

  // ==================== SERVER BROWSER & LOBBY ====================

  async refreshServerList() {
    const listEl = document.getElementById('server-list');
    const msgEl = document.getElementById('server-status-msg');
    listEl.innerHTML = '';
    msgEl.textContent =
      this.net.mode === 'supabase'
        ? 'Refreshing live public servers...'
        : 'Local Tab Mode: showing rooms hosted in other tabs of this browser.';

    try {
      const rooms = await this.net.listPublicRooms();
      if (!rooms.length) {
        msgEl.textContent =
          this.net.mode === 'supabase'
            ? 'No public rooms open right now. Host a new room or enter a private code!'
            : 'No local rooms open yet. Open a second browser tab, click Host Game, and refresh here!';
        return;
      }

      msgEl.textContent = `${rooms.length} public room${rooms.length === 1 ? '' : 's'} online.`;

      for (const room of rooms) {
        const mapLabel = room.map_id === 'random' ? 'Random Maps' : (MAPS[room.map_id]?.name || room.map_id);
        const full = room.player_count >= room.max_players;

        const row = document.createElement('div');
        row.className = 'server-item';
        row.innerHTML = `
          <div class="server-info">
            <div class="server-title">
              ${escapeHtml(room.name)}
              <span class="status-tag ${room.status === 'playing' ? 'playing' : 'waiting'}">
                ${room.status === 'playing' ? 'IN GAME' : 'WAITING'}
              </span>
            </div>
            <div class="server-meta">
              Host: ${escapeHtml(room.host_name)} | Map: ${escapeHtml(mapLabel)} | ${room.player_count} / ${room.max_players} Players
            </div>
          </div>
          <button class="toy-btn btn-sm ${full ? 'btn-white' : 'btn-mint'}" type="button" ${full ? 'disabled' : ''}>
            ${full ? 'Full' : 'Join'}
          </button>
        `;
        const joinBtn = row.querySelector('button');
        if (!full) {
          joinBtn.addEventListener('click', async () => {
            sound.playClick();
            joinBtn.disabled = true;
            joinBtn.textContent = '...';
            try {
              await this.net.joinRoom(room);
              this._enterLobbyUI();
            } catch (err) {
              this.showNotice('Could Not Join', err.message || 'Room unavailable.');
              this.refreshServerList();
            }
          });
        }
        listEl.appendChild(row);
      }
    } catch (err) {
      msgEl.textContent = `Could not load server list: ${err.message}`;
    }
  }

  _enterLobbyUI() {
    this.inGameplay = false;
    this.input.setRole('none');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('modal-scoreboard').classList.add('hidden');
    this._renderLobbyMeta(this.net.room);
    this._renderLobbyRoster(this.net.getSortedPlayers(), this.net.hostId);
    this.showScreen('lobby');
  }

  _renderLobbyMeta(room) {
    if (!room) return;
    document.getElementById('lobby-room-name').textContent = room.name;
    document.getElementById('lobby-code-badge').textContent = room.code;
    const mapLabel = room.map_id === 'random' ? 'Random (5 Maps)' : (MAPS[room.map_id]?.name || room.map_id);
    document.getElementById('lobby-map-label').textContent = mapLabel;
    document.getElementById('lobby-rounds-label').textContent = String(room.rounds_total || 5);
    document.getElementById('lobby-count-label').textContent = `${this.net.players.size} / ${room.max_players}`;
  }

  _renderLobbyRoster(sortedPlayers, hostId) {
    const listEl = document.getElementById('lobby-player-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    for (const p of sortedPlayers) {
      const row = document.createElement('div');
      row.className = 'roster-row';
      row.innerHTML = `
        <div class="roster-left">
          <span class="avatar-dot" style="background:${escapeHtml(p.color)}"></span>
          <span>${escapeHtml(p.name)}${p.id === this.net.playerId ? ' (You)' : ''}</span>
        </div>
        <div>
          ${p.id === hostId ? '<span class="host-badge">HOST</span>' : ''}
        </div>
      `;
      listEl.appendChild(row);
    }

    if (this.net.room) {
      document.getElementById('lobby-count-label').textContent =
        `${sortedPlayers.length} / ${this.net.room.max_players}`;
    }

    const startBtn = document.getElementById('btn-start-match');
    const waitEl = document.getElementById('lobby-wait-text');
    const noticeEl = document.getElementById('lobby-notice');

    if (this.net.isHost()) {
      startBtn.classList.remove('hidden');
      waitEl.classList.add('hidden');
      const canStart = sortedPlayers.length >= 2;
      startBtn.disabled = !canStart;
      startBtn.textContent = canStart ? 'Start Match!' : 'Start Match (Need 2+ Players)';
      noticeEl.textContent = canStart
        ? 'Everyone is ready! Press Start Match to launch Round 1.'
        : 'Need at least 2 players to start. Share the room code or open another tab!';
    } else {
      startBtn.classList.add('hidden');
      waitEl.classList.remove('hidden');
      noticeEl.textContent =
        sortedPlayers.length >= 2
          ? 'Waiting for the Host to start the match...'
          : 'Waiting for more players to join...';
    }
  }

  // ==================== NETWORK EVENT HANDLERS ====================

  _handleRosterChange(sortedPlayers, hostId) {
    if (this.currentScreen === 'lobby') {
      this._renderLobbyRoster(sortedPlayers, hostId);
    }
    this._updateAliveHUD();
  }

  _handleHostChanged(newHostId, hostName) {
    if (this.currentScreen === 'lobby') {
      this._renderLobbyRoster(this.net.getSortedPlayers(), newHostId);
    }
    if (this.inGameplay) {
      const msg = newHostId === this.net.playerId ? 'You are now the Room Host!' : `${hostName} is now the Host.`;
      this.showBanner('HOST MIGRATED', msg, 2400);
      if (newHostId === this.net.playerId && this.match.phase === 'playing') {
        this._hostCheckRoundWin();
      }
    }
  }

  _handlePlayerLeft(pid) {
    // Remove remote rig if present
    const rem = this.remotePlayers.get(pid);
    if (rem) {
      this.scene.remove(rem.rig.root);
      this.remotePlayers.delete(pid);
    }
    if (!this.match.active) return;

    // If too few players remain, return cleanly to lobby
    if (this.net.players.size < 2 && this.net.isHost()) {
      this.net.broadcast('return_lobby', { reason: 'Not enough players to continue.' });
      this._returnToLobby('Not enough players left. Returned to lobby.');
      return;
    }

    // If Trapper left mid-round, Host gracefully ends round in favor of Runners
    if (this.net.isHost() && (this.match.phase === 'playing' || this.match.phase === 'countdown')) {
      if (pid === this.match.trapperId) {
        this._hostFinishRound('runners', null, 'The Trapper disconnected - Runners advance!');
      } else {
        this.match.eliminated.add(pid);
        this._hostCheckRoundWin();
      }
    }
    this._updateAliveHUD();
  }

  _handleNetMessage(type, data, from) {
    if (type === 'sync_request' && this.net.isHost()) {
      // Send current match snapshot to late joiner / reconnected player
      if (this.match.active && (this.match.phase === 'playing' || this.match.phase === 'countdown')) {
        this.net.broadcast('sync_state', {
          target: from,
          roundNum: this.match.roundNum,
          totalRounds: this.match.totalRounds,
          mapId: this.match.mapId,
          seed: this.match.seed,
          trapperId: this.match.trapperId,
          elapsedSec: Math.max(0, performance.now() / 1000 - this.match.roundStartTime),
          scores: this.match.scores,
          eliminated: Array.from(this.match.eliminated),
        });
      }
      return;
    }

    if (type === 'sync_state' && data.target === this.net.playerId) {
      this._startRoundLocal({
        roundNum: data.roundNum,
        totalRounds: data.totalRounds,
        mapId: data.mapId,
        seed: data.seed,
        trapperId: data.trapperId,
        scores: data.scores || {},
        lateSpectator: true,
        elapsedSec: data.elapsedSec || 0,
      });
      return;
    }

    if (type === 'round_start') {
      this._startRoundLocal(data);
      return;
    }

    if (type === 'player_state') {
      this._applyRemotePlayerState(from, data);
      return;
    }

    if (type === 'trap_trigger') {
      if (this.course && this.course.traps[data.trapIndex]) {
        const nowSec = performance.now() / 1000;
        if (this.course.traps[data.trapIndex].trigger(nowSec)) {
          sound.playTrapWarn();
        }
      }
      return;
    }

    if (type === 'player_eliminated') {
      this.match.eliminated.add(data.id);
      const rem = this.remotePlayers.get(data.id);
      if (rem) {
        rem.state.alive = false;
        rem.state.anim = 'eliminated';
        this.particles.emit(rem.state.x, rem.state.y + 0.8, rem.state.z, 0xff6b9d, 10, 5);
      }
      if (this.net.isHost() && this.match.phase === 'playing') {
        // Award Trapper points per elimination
        if (this.match.trapperId) {
          this.match.scores[this.match.trapperId] = (this.match.scores[this.match.trapperId] || 0) + 15;
        }
        this._hostCheckRoundWin();
      }
      this._updateAliveHUD();
      return;
    }

    if (type === 'player_finished') {
      this.match.finished.add(data.id);
      if (this.net.isHost() && this.match.phase === 'playing') {
        this.match.scores[data.id] = (this.match.scores[data.id] || 0) + 50;
        // Bonus points for other surviving runners
        for (const p of this.net.getSortedPlayers()) {
          if (p.id !== this.match.trapperId && p.id !== data.id && !this.match.eliminated.has(p.id)) {
            this.match.scores[p.id] = (this.match.scores[p.id] || 0) + 20;
          }
        }
        const winnerName = this.net.players.get(data.id)?.name || 'A Runner';
        this._hostFinishRound('runners', data.id, `${winnerName} reached the finish!`);
      }
      return;
    }

    if (type === 'round_end') {
      this._showScoreboard(data, false);
      return;
    }

    if (type === 'match_end') {
      this._showScoreboard(data, true);
      return;
    }

    if (type === 'return_lobby') {
      this._returnToLobby(data.reason);
    }
  }

  _handleAppHidden() {
    this.appPaused = true;
    sound.suspend();
    this.input.resetTransient();
  }

  _handleAppVisible() {
    this.appPaused = false;
    this.prevTime = performance.now();
    sound.resume();
  }

  _handleAwayDisconnect(msg) {
    this._exitGameplayToMenu();
    this.showNotice('Disconnected', msg);
  }

  // ==================== MATCH & ROUND LIFECYCLE ====================

  hostStartMatch() {
    if (!this.net.isHost()) return;
    const sorted = this.net.getSortedPlayers();
    if (sorted.length < 2) return;

    this.match.scores = {};
    for (const p of sorted) this.match.scores[p.id] = 0;
    this.match.totalRounds = this.net.room?.rounds_total || 5;
    this.match.roundNum = 0;

    this.net.updateRoomMeta({ status: 'playing' });
    this._hostLaunchNextRound();
  }

  _hostLaunchNextRound() {
    if (!this.net.isHost()) return;
    const sorted = this.net.getSortedPlayers();
    if (sorted.length < 2) {
      this.net.broadcast('return_lobby', { reason: 'Need at least 2 players.' });
      this._returnToLobby('Need at least 2 players.');
      return;
    }

    this.match.roundNum += 1;
    // Rotate Trapper role deterministically each round
    const trapper = sorted[(this.match.roundNum - 1) % sorted.length];
    const roomMap = this.net.room?.map_id || 'random';
    const mapId =
      roomMap === 'random'
        ? MAP_LIST[(this.match.roundNum - 1 + Math.floor(Math.random() * MAP_LIST.length)) % MAP_LIST.length].id
        : roomMap;
    const seed = Math.floor(Math.random() * 2147483640) + 1;

    const payload = {
      roundNum: this.match.roundNum,
      totalRounds: this.match.totalRounds,
      mapId,
      seed,
      trapperId: trapper.id,
      scores: this.match.scores,
    };

    this.net.broadcast('round_start', payload);
    this._startRoundLocal(payload);
  }

  _startRoundLocal(payload) {
    clearTimeout(this.match.roundEndTimer);
    clearTimeout(this.solo.respawnTimer);
    clearTimeout(this.solo.nextCourseTimer);
    this.solo.active = false;
    document.getElementById('hud-solo-actions').classList.add('hidden');
    document.getElementById('modal-scoreboard').classList.add('hidden');

    this.inGameplay = true;
    this.match.active = true;
    this.match.roundNum = payload.roundNum;
    this.match.totalRounds = payload.totalRounds;
    this.match.mapId = payload.mapId;
    this.match.seed = payload.seed;
    this.match.trapperId = payload.trapperId;
    this.match.scores = { ...(payload.scores || {}) };
    this.match.eliminated = new Set();
    this.match.finished = new Set();
    this.match.lastTickSec = -1;

    const elapsedOffset = payload.elapsedSec || 0;
    this.match.roundStartTime = performance.now() / 1000 - elapsedOffset;
    this.match.phase = elapsedOffset >= COUNTDOWN_SEC ? 'playing' : 'countdown';

    // Hide menus, show HUD
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    document.getElementById('global-bar').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    // Rebuild seeded 3D course
    this._buildCourseScene(payload.mapId, payload.seed);

    // Determine local role
    const isTrapper = payload.trapperId === this.net.playerId;
    const isSpectator = Boolean(payload.lateSpectator) && !isTrapper;
    const role = isTrapper ? 'trapper' : isSpectator ? 'spectator' : 'runner';
    this.input.setRole(role);

    // Spawn local & remote rigs
    this._setupRoundActors(role);

    // Update HUD labels & Trapper controls
    const mapObj = MAPS[payload.mapId] || MAPS.candy_cloud;
    document.getElementById('hud-round-text').textContent = `ROUND ${payload.roundNum} / ${payload.totalRounds}`;
    document.getElementById('hud-map-text').textContent = mapObj.name;
    document.getElementById('hud-role-text').textContent =
      role === 'trapper' ? 'TRAPPER' : role === 'spectator' ? 'SPECTATOR' : 'RUNNER';

    document.getElementById('hud-runner-bar').classList.toggle('hidden', role !== 'runner');
    document.getElementById('trapper-panel').classList.toggle('hidden', role !== 'trapper');

    if (role === 'trapper') {
      this._buildTrapperButtons();
      this.trapperCamZ = -16;
      this.trapperAutoFollow = true;
      this._updateFollowBtn();
      this.showBanner('YOU ARE THE TRAPPER!', 'Trigger traps to stop the Runners!', 2800);
    } else if (role === 'spectator') {
      this.showBanner('SPECTATING ROUND', 'You will join in on the next round!', 3000);
    } else {
      this.showBanner('GET READY!', 'Jump, Sprint, and Slide to the finish!', 2600);
    }

    this._updateAliveHUD();
    this._checkOrientationOverlay();
  }

  _buildCourseScene(mapId, seed) {
    if (this.course) {
      this.scene.remove(this.course.root);
    }
    const plan = generateCoursePlan(mapId, seed);
    this.course = buildCourse3D(THREE, plan, this.activeLowQuality);
    this.scene.add(this.course.root);

    this.scene.background = new THREE.Color(plan.map.sky);
    this.scene.fog = new THREE.Fog(plan.map.fog, 95, 290);
  }

  _loadBackgroundDiorama() {
    this._buildCourseScene('candy_cloud', 4242);
  }

  _setupRoundActors(localRole) {
    // Clean old rigs
    if (this.localRig) {
      this.scene.remove(this.localRig.root);
      this.localRig = null;
    }
    if (this.trapperRig) {
      this.scene.remove(this.trapperRig.root);
      this.trapperRig = null;
    }
    for (const rem of this.remotePlayers.values()) {
      this.scene.remove(rem.rig.root);
    }
    this.remotePlayers.clear();

    const sorted = this.net.getSortedPlayers();
    const runners = sorted.filter((p) => p.id !== this.match.trapperId);

    // Spawn Trapper figure in the elevated booth
    const trapperInfo = this.net.players.get(this.match.trapperId);
    if (trapperInfo && this.course) {
      this.trapperRig = createCharacterRig(trapperInfo.color, `${trapperInfo.name} (Trapper)`);
      this.trapperRig.root.position.set(
        this.course.boothPos.x - 1.5,
        this.course.boothPos.y,
        this.course.boothPos.z
      );
      this.trapperRig.root.rotation.y = Math.PI * 0.5;
      this.scene.add(this.trapperRig.root);
    }

    // Spread Runners cleanly across start pad
    runners.forEach((p, idx) => {
      const col = (idx % 4) - 1.5;
      const row = Math.floor(idx / 4);
      const sx = col * 2.4;
      const sy = this.course.spawnOrigin.y;
      const sz = this.course.spawnOrigin.z + row * 2.2;

      if (p.id === this.net.playerId && localRole === 'runner') {
        this.localRig = createCharacterRig(this.profile.color);
        this.localRig.root.position.set(sx, sy, sz);
        this.scene.add(this.localRig.root);

        Object.assign(this.runner, {
          x: sx,
          y: sy,
          z: sz,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: 0,
          camYaw: 0,
          camPitch: 0.36,
          grounded: true,
          coyoteTimer: 0,
          jumpBufTimer: 0,
          isSliding: false,
          slideTimer: 0,
          slideCooldown: 0,
          forcedDuck: false,
          alive: true,
          hasFinished: false,
          anim: 'idle',
          knockbackLock: 0,
        });
      } else if (p.id !== this.net.playerId) {
        const rig = createCharacterRig(p.color, p.name);
        rig.root.position.set(sx, sy, sz);
        this.scene.add(rig.root);
        this.remotePlayers.set(p.id, {
          rig,
          state: { x: sx, y: sy, z: sz, yaw: 0, anim: 'idle', alive: true, sliding: false },
          target: { x: sx, y: sy, z: sz, yaw: 0, vx: 0, vy: 0, vz: 0 },
        });
      }
    });
  }

  _buildTrapperButtons() {
    const row = document.getElementById('trap-button-row');
    row.innerHTML = '';
    if (!this.course) return;

    this.course.traps.forEach((trap, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'trap-btn';
      btn.id = `trap-btn-${idx}`;
      btn.style.borderColor = '#23192d';
      btn.innerHTML = `
        <span class="trap-btn-num">${idx + 1}</span>
        ${ICONS[trap.def.iconKey] || ''}
        <span class="trap-btn-name">${escapeHtml(trap.def.name)}</span>
        <div class="trap-cd-overlay" id="trap-cd-fill-${idx}"></div>
        <div class="trap-cd-label" id="trap-cd-txt-${idx}"></div>
      `;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.tryActivateTrap(idx);
      });
      row.appendChild(btn);
    });
  }

  tryActivateTrap(trapIndex) {
    if (!this.course || !this.match.active || this.match.phase !== 'playing') return;
    if (this.match.trapperId !== this.net.playerId) return;
    const trap = this.course.traps[trapIndex];
    if (!trap) return;

    const nowSec = performance.now() / 1000;
    if (trap.trigger(nowSec)) {
      sound.playTrapActivate();
      this.net.broadcast('trap_trigger', { trapIndex, by: this.net.playerId });
    }
  }

  handleTrapperWorldTap(clientX, clientY) {
    if (!this.course || this.match.phase !== 'playing') return;
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);

    const targets = [];
    for (const trap of this.course.traps) {
      targets.push(...trap.clickTargets);
    }
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.trapIndex;
      if (typeof idx === 'number') {
        this.tryActivateTrap(idx);
      }
    }
  }

  _hostCheckRoundWin() {
    if (!this.net.isHost() || this.match.phase !== 'playing') return;
    const runners = this.net.getSortedPlayers().filter((p) => p.id !== this.match.trapperId);
    const alive = runners.filter((p) => !this.match.eliminated.has(p.id));
    if (runners.length > 0 && alive.length === 0) {
      if (this.match.trapperId) {
        this.match.scores[this.match.trapperId] = (this.match.scores[this.match.trapperId] || 0) + 40;
      }
      this._hostFinishRound('trapper', this.match.trapperId, 'All Runners were eliminated!');
    }
  }

  _hostFinishRound(winnerRole, winnerId, reason) {
    if (!this.net.isHost() || this.match.phase === 'round_end' || this.match.phase === 'match_end') return;
    this.match.phase = 'round_end';

    const isFinal = this.match.roundNum >= this.match.totalRounds;
    const payload = {
      winnerRole,
      winnerId,
      reason,
      scores: { ...this.match.scores },
      roundNum: this.match.roundNum,
      totalRounds: this.match.totalRounds,
    };

    if (isFinal) {
      this.match.phase = 'match_end';
      this.net.updateRoomMeta({ status: 'waiting' });
      this.net.broadcast('match_end', payload);
      this._showScoreboard(payload, true);
    } else {
      this.net.broadcast('round_end', payload);
      this._showScoreboard(payload, false);
      clearTimeout(this.match.roundEndTimer);
      this.match.roundEndTimer = setTimeout(() => {
        if (this.net.isHost() && this.match.active) {
          this._hostLaunchNextRound();
        }
      }, 5500);
    }
  }

  _showScoreboard(payload, isMatchEnd) {
    this.match.phase = isMatchEnd ? 'match_end' : 'round_end';
    this.match.scores = { ...(payload.scores || this.match.scores) };
    sound.playWin();

    const modal = document.getElementById('modal-scoreboard');
    const title = document.getElementById('score-title');
    const sub = document.getElementById('score-subtitle');
    const list = document.getElementById('score-list');
    const cd = document.getElementById('score-countdown');
    const btnAgain = document.getElementById('btn-play-again');
    const btnLobby = document.getElementById('btn-back-lobby');

    const sorted = this.net
      .getSortedPlayers()
      .map((p) => ({ ...p, score: this.match.scores[p.id] || 0 }))
      .sort((a, b) => b.score - a.score);

    if (isMatchEnd) {
      const champ = sorted[0];
      title.textContent = champ ? `Match Winner: ${champ.name}!` : 'Match Complete!';
      sub.textContent = payload.reason || 'Final Match Standings';
      cd.classList.add('hidden');
      btnAgain.classList.toggle('hidden', !this.net.isHost());
      btnLobby.classList.remove('hidden');
    } else {
      title.textContent = payload.winnerRole === 'runners' ? 'Runners Win the Round!' : 'Trapper Wins the Round!';
      sub.textContent = payload.reason || '';
      cd.classList.remove('hidden');
      btnAgain.classList.add('hidden');
      btnLobby.classList.add('hidden');

      let sec = 5;
      cd.textContent = `Next round starting in ${sec}s...`;
      clearInterval(this._scoreInterval);
      this._scoreInterval = setInterval(() => {
        sec -= 1;
        if (sec <= 0) {
          clearInterval(this._scoreInterval);
          cd.textContent = 'Starting next round...';
        } else {
          cd.textContent = `Next round starting in ${sec}s...`;
        }
      }, 1000);
    }

    list.innerHTML = '';
    sorted.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = `score-row${i === 0 ? ' top-rank' : ''}`;
      row.innerHTML = `
        <div class="roster-left">
          <span>#${i + 1}</span>
          <span class="avatar-dot" style="background:${escapeHtml(p.color)}"></span>
          <span>${escapeHtml(p.name)}${p.id === this.net.playerId ? ' (You)' : ''}</span>
        </div>
        <span class="score-pts">${p.score} pts</span>
      `;
      list.appendChild(row);
    });

    modal.classList.remove('hidden');
  }

  _returnToLobby(reason = '') {
    clearTimeout(this.match.roundEndTimer);
    clearInterval(this._scoreInterval);
    this.match.active = false;
    this.match.phase = 'lobby';
    if (this.net.isHost()) {
      this.net.updateRoomMeta({ status: 'waiting' });
    }
    this._enterLobbyUI();
    if (reason) this.showNotice('Back in Lobby', reason);
  }

  startSoloPractice(mapIndex = 0) {
    clearTimeout(this.match.roundEndTimer);
    clearTimeout(this.solo.respawnTimer);
    clearTimeout(this.solo.nextCourseTimer);
    document.getElementById('modal-scoreboard').classList.add('hidden');

    this.solo.active = true;
    this.solo.mapIndex = ((mapIndex % MAP_LIST.length) + MAP_LIST.length) % MAP_LIST.length;
    const mapObj = MAP_LIST[this.solo.mapIndex];
    const seed = Math.floor(Math.random() * 2147483640) + 1;

    this.inGameplay = true;
    this.match.active = true;
    this.match.phase = 'playing';
    this.match.trapperId = null;
    this.match.mapId = mapObj.id;
    this.match.seed = seed;
    this.solo.startSec = performance.now() / 1000;

    // Hide menus, show HUD + Solo controls
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    document.getElementById('global-bar').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('hud-runner-bar').classList.remove('hidden');
    document.getElementById('trapper-panel').classList.add('hidden');
    document.getElementById('hud-solo-actions').classList.remove('hidden');

    const autoBtn = document.getElementById('btn-solo-autotraps');
    if (autoBtn) {
      autoBtn.textContent = `Auto-Traps: ${this.solo.autoTraps ? 'ON' : 'OFF'}`;
      autoBtn.classList.toggle('hud-btn-mint', this.solo.autoTraps);
    }

    // Build course and spawn only local Runner
    this._buildCourseScene(mapObj.id, seed);
    if (this.localRig) {
      this.scene.remove(this.localRig.root);
      this.localRig = null;
    }
    if (this.trapperRig) {
      this.scene.remove(this.trapperRig.root);
      this.trapperRig = null;
    }
    for (const rem of this.remotePlayers.values()) {
      this.scene.remove(rem.rig.root);
    }
    this.remotePlayers.clear();

    this.localRig = createCharacterRig(this.profile.color);
    this.scene.add(this.localRig.root);
    this._respawnSoloRunner();

    document.getElementById('hud-role-text').textContent = 'SOLO';
    document.getElementById('hud-round-text').textContent = 'PRACTICE RUN';
    document.getElementById('hud-map-text').textContent = mapObj.name;
    document.getElementById('hud-alive-text').textContent = '1 / 1';
    const timerEl = document.getElementById('hud-timer-text');
    timerEl.classList.remove('urgent');
    timerEl.textContent = '0.0s';

    this.input.setRole('runner');
    this.showBanner('SOLO PRACTICE', `${mapObj.name} - Try jumping, sprinting, and sliding!`, 2600);
    this._checkOrientationOverlay();
  }

  _respawnSoloRunner() {
    if (!this.course || !this.localRig) return;
    clearTimeout(this.solo.respawnTimer);
    const sx = 0;
    const sy = this.course.spawnOrigin.y;
    const sz = this.course.spawnOrigin.z;
    this.solo.startSec = performance.now() / 1000;

    Object.assign(this.runner, {
      x: sx,
      y: sy,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      camYaw: 0,
      camPitch: 0.36,
      grounded: true,
      coyoteTimer: 0,
      jumpBufTimer: 0,
      isSliding: false,
      slideTimer: 0,
      slideCooldown: 0,
      forcedDuck: false,
      alive: true,
      hasFinished: false,
      anim: 'idle',
      knockbackLock: 0,
    });
    this.localRig.root.position.set(sx, sy, sz);
    this.input.setRole('runner');
    document.getElementById('hud-runner-bar').classList.remove('hidden');
  }

  _exitGameplayToMenu() {
    clearTimeout(this.match.roundEndTimer);
    clearTimeout(this.solo.respawnTimer);
    clearTimeout(this.solo.nextCourseTimer);
    clearInterval(this._scoreInterval);
    this.solo.active = false;
    this.match.active = false;
    this.inGameplay = false;
    this.input.setRole('none');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('hud-solo-actions').classList.add('hidden');
    document.getElementById('modal-scoreboard').classList.add('hidden');
    this._loadBackgroundDiorama();
    this.showScreen('menu');
  }

  _updateAliveHUD() {
    if (!this.inGameplay) return;
    const runners = this.net.getSortedPlayers().filter((p) => p.id !== this.match.trapperId);
    const alive = runners.filter((p) => !this.match.eliminated.has(p.id)).length;
    document.getElementById('hud-alive-text').textContent = `${alive} / ${runners.length}`;
  }

  // ==================== RUNNER PHYSICS & SLIDE MECHANICS ====================

  _updateRunnerPhysics(dt, nowSec) {
    const r = this.runner;
    if (!r.alive || r.hasFinished || !this.course) return;

    const inp = this.input.pollRunnerInput();

    // Unrestricted 360-degree camera yaw + smooth vertical pitch
    r.camYaw += inp.yawDelta;
    r.camPitch = Math.max(-0.22, Math.min(1.18, r.camPitch + inp.pitchDelta));

    // During countdown, lock position at spawn
    if (this.match.phase === 'countdown') {
      r.anim = 'idle';
      this._syncLocalRig(nowSec);
      return;
    }

    // Gather all active walkable surfaces, ceilings, knockbacks, lethals
    const allSurfaces = [...this.course.staticSurfaces];
    const allCeilings = [];
    const allKnockbacks = [];
    const allLethals = [];
    for (const trap of this.course.traps) {
      allSurfaces.push(...trap.surfaces);
      allCeilings.push(...trap.ceilings);
      allKnockbacks.push(...trap.knockbacks);
      allLethals.push(...trap.lethals);
    }

    // Check current surface underneath Runner for friction/ice/slope/conveyor
    let groundSurf = null;
    for (const s of allSurfaces) {
      if (!s.active) continue;
      if (r.x >= s.minX - 0.35 && r.x <= s.maxX + 0.35 && r.z >= s.minZ - 0.35 && r.z <= s.maxZ + 0.35) {
        const sy = surfaceTopY(s, r.x, r.z);
        if (Math.abs(r.y - sy) < 0.55) {
          groundSurf = s;
          break;
        }
      }
    }

    // Timers
    if (r.slideCooldown > 0) r.slideCooldown = Math.max(0, r.slideCooldown - dt);
    if (r.knockbackLock > 0) r.knockbackLock = Math.max(0, r.knockbackLock - dt);
    if (r.grounded) r.coyoteTimer = 0.13;
    else r.coyoteTimer = Math.max(0, r.coyoteTimer - dt);

    if (inp.jump) r.jumpBufTimer = 0.13;
    else r.jumpBufTimer = Math.max(0, r.jumpBufTimer - dt);

    // Compute desired world movement vector relative to camYaw
    const sinY = Math.sin(r.camYaw);
    const cosY = Math.cos(r.camYaw);
    // Input moveY = -1 is forward (-Z), moveX = +1 is right (+X)
    const wishX = inp.moveX * cosY + inp.moveY * sinY;
    const wishZ = -inp.moveX * sinY + inp.moveY * cosY;
    const wishMag = Math.hypot(wishX, wishZ);
    const dirX = wishMag > 0.05 ? wishX / wishMag : 0;
    const dirZ = wishMag > 0.05 ? wishZ / wishMag : 0;

    // Trigger Slide (C / Left Ctrl / Touch Slide while sprinting or moving briskly)
    const curHorizSpeed = Math.hypot(r.vx, r.vz);
    const canSlide =
      !r.isSliding &&
      r.slideCooldown <= 0 &&
      r.coyoteTimer > 0 &&
      (inp.sprint || curHorizSpeed > 5.0 || this.input.isTouchDevice) &&
      (wishMag > 0.15 || curHorizSpeed > 2.5);

    if (inp.slide && canSlide) {
      r.isSliding = true;
      r.slideTimer = 0.85;
      r.slideSpeed = 16.8;
      if (wishMag > 0.15) {
        r.slideDirX = dirX;
        r.slideDirZ = dirZ;
      } else {
        r.slideDirX = -Math.sin(r.yaw);
        r.slideDirZ = -Math.cos(r.yaw);
      }
      sound.playSlide();
      this.particles.emit(r.x, r.y + 0.25, r.z, 0xfffdf9, 6, 3.2);
    }

    // Check if Runner is currently underneath a low ceiling (prevents standing up inside a tunnel!)
    let underLowCeiling = false;
    for (const c of allCeilings) {
      if (!c.active || c.lethal) continue;
      if (r.x >= c.minX - 0.3 && r.x <= c.maxX + 0.3 && r.z >= c.minZ - 0.3 && r.z <= c.maxZ + 0.3) {
        if (r.y + 1.95 > c.bottomY && r.y + 0.92 <= c.bottomY + 0.1) {
          underLowCeiling = true;
          break;
        }
      }
    }

    // Horizontal motion update
    if (r.isSliding) {
      // Check slope extension & boost ramp!
      const isDownhill = groundSurf && groundSurf.yEnd < groundSurf.yStart - 0.1 && r.slideDirZ < -0.25;
      if (isDownhill || (groundSurf && groundSurf.isBoost)) {
        r.slideSpeed = Math.min(21.5, r.slideSpeed + 18 * dt);
        r.slideTimer = Math.min(0.95, r.slideTimer + dt * 0.85);
        if (groundSurf && groundSurf.isBoost && Math.random() < 0.12) {
          sound.playBoost();
        }
      } else {
        r.slideSpeed = Math.max(8.6, r.slideSpeed - 9.4 * dt);
        r.slideTimer -= dt;
      }

      // Slight left/right steering during slide (~32%)
      if (wishMag > 0.15) {
        const steer = 1.9 * dt;
        r.slideDirX += dirX * steer;
        r.slideDirZ += dirZ * steer;
        const sl = Math.hypot(r.slideDirX, r.slideDirZ) || 1;
        r.slideDirX /= sl;
        r.slideDirZ /= sl;
      }

      r.vx = r.slideDirX * r.slideSpeed;
      r.vz = r.slideDirZ * r.slideSpeed;
      r.yaw = Math.atan2(-r.slideDirX, -r.slideDirZ);

      // Trail dust puff & candy sparkles!
      r.sparkleAcc += dt;
      if (r.sparkleAcc > 0.045) {
        r.sparkleAcc = 0;
        const col = groundSurf && groundSurf.isBoost ? 0xffd84d : 0xfffdf9;
        this.particles.emit(r.x, r.y + 0.15, r.z, col, 2, 1.8);
      }

      // End slide when timer finishes (unless trapped under a low tunnel ceiling)
      if (r.slideTimer <= 0) {
        if (underLowCeiling) {
          r.slideSpeed = 6.2;
          r.forcedDuck = true;
        } else {
          r.isSliding = false;
          r.forcedDuck = false;
          r.slideCooldown = 1.0;
        }
      }
    } else if (r.knockbackLock <= 0) {
      const targetSpeed = inp.sprint ? 10.8 : 7.4;
      const isIce = groundSurf && groundSurf.isIce;
      const accel = isIce ? 1.2 : r.grounded ? 16.0 : 8.5;

      if (wishMag > 0.05) {
        const tx = dirX * targetSpeed * wishMag;
        const tz = dirZ * targetSpeed * wishMag;
        const blend = Math.min(1, accel * dt);
        r.vx += (tx - r.vx) * blend;
        r.vz += (tz - r.vz) * blend;
        r.yaw = Math.atan2(-dirX, -dirZ);
      } else {
        const drag = isIce ? 0.35 : r.grounded ? 13.0 : 2.2;
        const factor = Math.max(0, 1 - drag * dt);
        r.vx *= factor;
        r.vz *= factor;
      }
    }

    // Tilted slippery ramp gravity pull sideways toward lava!
    if (groundSurf && groundSurf.tiltX) {
      r.vx += groundSurf.tiltX * 36 * dt;
    }

    // Jump & Slide-Jump!
    if (r.jumpBufTimer > 0 && r.coyoteTimer > 0 && !underLowCeiling) {
      r.vy = 12.6;
      r.grounded = false;
      r.coyoteTimer = 0;
      r.jumpBufTimer = 0;
      if (r.isSliding) {
        // Slide-jump preserves extra forward momentum!
        const boost = Math.max(12.8, Math.min(16.2, r.slideSpeed * 0.92));
        r.vx = r.slideDirX * boost;
        r.vz = r.slideDirZ * boost;
        r.isSliding = false;
        r.forcedDuck = false;
        r.slideCooldown = 1.0;
      }
      sound.playJump();
      this.particles.emit(r.x, r.y + 0.1, r.z, 0xffd84d, 5, 2.8);
    }

    // Apply gravity
    r.vy -= 28.5 * dt;

    // Move horizontally + ride moving conveyor platforms
    const prevX = r.x;
    const prevY = r.y;
    const prevZ = r.z;

    let nextX = r.x + r.vx * dt;
    let nextZ = r.z + r.vz * dt;
    if (groundSurf && groundSurf.vx) {
      nextX += groundSurf.vx * dt;
    }

    // Check solid ceiling / gate blocking for standing runners
    const curHeight = r.isSliding ? 0.92 : 1.95;
    for (const c of allCeilings) {
      if (!c.active) continue;
      const inX = nextX >= c.minX - 0.32 && nextX <= c.maxX + 0.32;
      const inZ = nextZ >= c.minZ - 0.32 && nextZ <= c.maxZ + 0.32;
      if (inX && inZ) {
        const headY = r.y + curHeight;
        if (headY > c.bottomY && r.y < c.topY) {
          if (c.lethal) {
            this._eliminateLocalRunner('Spike Ceiling');
            return;
          }
          // Solid gate/tunnel roof: block forward entry if standing!
          if (prevZ >= c.maxZ - 0.1) {
            nextZ = Math.max(nextZ, c.maxZ + 0.35);
            r.vz = Math.max(0, r.vz);
          } else if (prevZ <= c.minZ + 0.1) {
            nextZ = Math.min(nextZ, c.minZ - 0.35);
            r.vz = Math.min(0, r.vz);
          } else if (c.bottomY < r.y + 0.4) {
            // Crushed by closing gate slamming completely shut
            this._eliminateLocalRunner('Closing Gate');
            return;
          }
        }
      }
    }

    r.x = nextX;
    r.z = nextZ;
    r.y += r.vy * dt;

    // Resolve ground collision against all active surfaces
    r.grounded = false;
    let landedSurf = null;
    for (const s of allSurfaces) {
      if (!s.active) continue;
      if (r.x >= s.minX - 0.38 && r.x <= s.maxX + 0.38 && r.z >= s.minZ - 0.38 && r.z <= s.maxZ + 0.38) {
        const sy = surfaceTopY(s, r.x, r.z);
        if (r.vy <= 0.5 && prevY >= sy - 0.55 && r.y <= sy + 0.18) {
          r.y = sy;
          r.vy = 0;
          r.grounded = true;
          landedSurf = s;
          break;
        }
      }
    }

    // Check Knockback traps (sweeping bar, hammer, pushing wall)
    for (const kb of allKnockbacks) {
      if (!kb.active) continue;
      const hitX = r.x + 0.42 > kb.minX && r.x - 0.42 < kb.maxX;
      const hitZ = r.z + 0.42 > kb.minZ && r.z - 0.42 < kb.maxZ;
      const hitY = r.y + curHeight > kb.minY && r.y < kb.maxY;
      if (hitX && hitZ && hitY) {
        r.vx = kb.kx || r.vx;
        r.vy = Math.max(r.vy, kb.ky || 5.5);
        r.vz = kb.kz || r.vz;
        r.grounded = false;
        r.isSliding = false;
        r.knockbackLock = 0.35;
        sound.playTrapActivate();
        this.particles.emit(r.x, r.y + 1.0, r.z, 0xffd84d, 8, 5);
        break;
      }
    }

    // Check Lethal trap hitboxes (sabotage spikes, tunnel crushers)
    for (const lt of allLethals) {
      if (!lt.active) continue;
      const hitX = r.x + 0.38 > lt.minX && r.x - 0.38 < lt.maxX;
      const hitZ = r.z + 0.38 > lt.minZ && r.z - 0.38 < lt.maxZ;
      const hitY = r.y + curHeight > lt.minY && r.y < lt.maxY;
      if (hitX && hitZ && hitY) {
        this._eliminateLocalRunner('Trap');
        return;
      }
    }

    // Check Lava instant elimination
    if (r.y < this.course.lavaKillY) {
      this._eliminateLocalRunner('Lava');
      return;
    }

    // Check Finish Line!
    if (landedSurf && landedSurf.isFinish && r.z <= this.course.finishZ) {
      r.hasFinished = true;
      r.anim = 'celebrate';
      sound.playWin();
      this.particles.emit(r.x, r.y + 1.4, r.z, 0xffd84d, 18, 7);

      if (this.solo.active) {
        const elapsedSec = (performance.now() / 1000 - this.solo.startSec).toFixed(1);
        this.showBanner('COURSE CLEAR!', `Time: ${elapsedSec}s - Loading next map...`, 2200);
        clearTimeout(this.solo.nextCourseTimer);
        this.solo.nextCourseTimer = setTimeout(() => {
          if (this.solo.active) this.startSoloPractice(this.solo.mapIndex + 1);
        }, 2200);
        return;
      }

      this.showBanner('YOU FINISHED!', 'Runners win the round!', 3000);
      this.net.broadcast('player_finished', {
        id: this.net.playerId,
        time: performance.now() / 1000 - this.match.roundStartTime,
      });
      if (this.net.isHost()) {
        this._handleNetMessage('player_finished', { id: this.net.playerId }, this.net.playerId);
      }
      return;
    }

    // Choose character animation
    if (r.isSliding) r.anim = 'slide';
    else if (!r.grounded) r.anim = r.vy < -8 ? 'fall' : 'jump';
    else if (Math.hypot(r.vx, r.vz) > 1.2) r.anim = 'run';
    else r.anim = 'idle';

    // Update Slide HUD & Touch button cooldown ring
    const cdRatio = r.slideCooldown / 1.0;
    const fillEl = document.getElementById('hud-slide-fill');
    const stateEl = document.getElementById('hud-slide-state');
    if (fillEl) {
      fillEl.style.width = `${(1 - cdRatio) * 100}%`;
      fillEl.style.background = r.isSliding ? '#5ecbff' : cdRatio > 0 ? '#ff6b9d' : '#4ce0a7';
    }
    if (stateEl) {
      stateEl.textContent = r.isSliding ? 'SLIDING!' : cdRatio > 0 ? `${r.slideCooldown.toFixed(1)}s` : 'READY';
    }
    this.input.setSlideCooldown(cdRatio, r.slideCooldown);

    this._syncLocalRig(nowSec, landedSurf);
  }

  _eliminateLocalRunner(cause) {
    if (!this.runner.alive) return;
    this.runner.alive = false;
    this.runner.anim = 'eliminated';
    sound.playEliminated();
    this.particles.emit(this.runner.x, Math.max(-9, this.runner.y + 0.6), this.runner.z, 0xff6b9d, 16, 6);

    if (this.solo.active) {
      this.showBanner('RESPAWNING...', `Caught by: ${cause}`, 900);
      clearTimeout(this.solo.respawnTimer);
      this.solo.respawnTimer = setTimeout(() => {
        if (this.solo.active) this._respawnSoloRunner();
      }, 850);
      return;
    }

    this.match.eliminated.add(this.net.playerId);
    this.showBanner('ELIMINATED!', `Caught by: ${cause}. Watching remaining runners...`, 3200);
    this.input.setRole('spectator');
    document.getElementById('hud-runner-bar').classList.add('hidden');

    this.net.broadcast('player_eliminated', { id: this.net.playerId, cause });
    if (this.net.isHost()) {
      this._handleNetMessage('player_eliminated', { id: this.net.playerId, cause }, this.net.playerId);
    }
    this._updateAliveHUD();
  }

  _syncLocalRig(nowSec, landedSurf = null) {
    if (!this.localRig) return;
    const r = this.runner;
    this.localRig.root.position.set(r.x, r.y, r.z);
    this.localRig.root.rotation.y = r.yaw;
    this.localRig.animate(r.anim, nowSec);
    // Position fake blob shadow right on floor beneath runner
    this.localRig.shadow.visible = r.grounded;
    if (landedSurf) {
      this.localRig.shadow.position.y = 0.04;
    }
  }

  // ==================== REMOTE PLAYER SYNC & INTERPOLATION ====================

  _broadcastLocalState(nowMs) {
    if (this.solo.active) return;
    if (!this.inGameplay || this.match.trapperId === this.net.playerId) return;
    if (!this.localRig) return;
    if (nowMs - this.lastNetSend < 50) return; // ~20 Hz throttled updates for smooth Wi-Fi play
    this.lastNetSend = nowMs;

    const r = this.runner;
    this.net.broadcast('player_state', {
      x: Math.round(r.x * 100) / 100,
      y: Math.round(r.y * 100) / 100,
      z: Math.round(r.z * 100) / 100,
      vx: Math.round(r.vx * 10) / 10,
      vy: Math.round(r.vy * 10) / 10,
      vz: Math.round(r.vz * 10) / 10,
      yaw: Math.round(r.yaw * 100) / 100,
      anim: r.anim,
      sliding: r.isSliding,
      grounded: r.grounded,
      alive: r.alive,
    });
  }

  _applyRemotePlayerState(pid, data) {
    const rem = this.remotePlayers.get(pid);
    if (!rem) return;
    rem.target.x = data.x;
    rem.target.y = data.y;
    rem.target.z = data.z;
    rem.target.yaw = data.yaw || 0;
    rem.target.vx = data.vx || 0;
    rem.target.vy = data.vy || 0;
    rem.target.vz = data.vz || 0;
    rem.state.anim = data.anim || 'idle';
    rem.state.alive = data.alive !== false;
    rem.state.sliding = Boolean(data.sliding);
    rem.state.grounded = Boolean(data.grounded);
  }

  _updateRemotePlayers(dt, nowSec) {
    const lerpFactor = Math.min(1, dt * 13);
    for (const rem of this.remotePlayers.values()) {
      const s = rem.state;
      const t = rem.target;
      // Smooth interpolation + slight velocity blend
      s.x += (t.x - s.x) * lerpFactor;
      s.y += (t.y - s.y) * lerpFactor;
      s.z += (t.z - s.z) * lerpFactor;

      // Shortest angular interpolation for yaw
      let dy = t.yaw - s.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      s.yaw += dy * lerpFactor;

      rem.rig.root.position.set(s.x, s.y, s.z);
      rem.rig.root.rotation.y = s.yaw;
      rem.rig.shadow.visible = Boolean(s.grounded);
      rem.rig.animate(s.anim, nowSec);

      if (s.sliding && s.alive && Math.random() < 0.25) {
        this.particles.emit(s.x, s.y + 0.15, s.z, 0xfffdf9, 1, 1.4);
      }
    }
  }

  // ==================== CAMERA UPDATE ====================

  _updateCamera(dt, nowSec) {
    if (!this.inGameplay && this.course) {
      // Gentle scenic orbit around the toy-box diorama on menus
      const zMid = this.course.plan.courseMidZ * 0.45;
      const angle = nowSec * 0.14;
      this.camera.position.set(Math.sin(angle) * 34, 24, zMid + Math.cos(angle) * 34);
      this.camera.lookAt(0, 6, zMid - 12);
      return;
    }

    if (!this.course) return;

    const isTrapper = this.match.trapperId === this.net.playerId;

    if (isTrapper) {
      const inp = this.input.pollTrapperInput();
      const panInput = inp.pan + this.trapperPanHold;
      if (Math.abs(panInput) > 0.05 || Math.abs(inp.dragX) > 0.5) {
        this.trapperAutoFollow = false;
        this._updateFollowBtn();
        this.trapperCamZ -= panInput * 36 * dt;
        this.trapperCamZ += inp.dragX * 0.11;
      } else if (this.trapperAutoFollow) {
        // Track the lead alive runner smoothly!
        let leadZ = null;
        for (const rem of this.remotePlayers.values()) {
          if (rem.state.alive) {
            if (leadZ === null || rem.state.z < leadZ) leadZ = rem.state.z;
          }
        }
        if (leadZ !== null) {
          this.trapperCamZ += (leadZ - 4 - this.trapperCamZ) * Math.min(1, dt * 3.5);
        }
      }

      const minZ = this.course.plan.finishPad.minZ + 6;
      const maxZ = 4;
      this.trapperCamZ = Math.max(minZ, Math.min(maxZ, this.trapperCamZ));

      // Elevated side-angle booth perspective overlooking traps and runners clearly
      this.camera.position.set(27, 23, this.trapperCamZ + 12);
      this.camera.lookAt(0, 4.5, this.trapperCamZ - 6);
      return;
    }

    // Runner or Spectator 360-degree third-person orbit camera
    let targetX = this.runner.x;
    let targetY = this.runner.y;
    let targetZ = this.runner.z;
    let yaw = this.runner.camYaw;
    let pitch = this.runner.camPitch;

    if (!this.runner.alive || !this.localRig) {
      // Spectate lead surviving runner
      let lead = null;
      for (const rem of this.remotePlayers.values()) {
        if (rem.state.alive && (!lead || rem.state.z < lead.state.z)) {
          lead = rem;
        }
      }
      if (lead) {
        targetX = lead.state.x;
        targetY = lead.state.y;
        targetZ = lead.state.z;
        yaw = 0;
        pitch = 0.38;
      } else {
        targetX = 0;
        targetY = 6;
        targetZ = this.course.plan.courseMidZ;
        yaw = 0;
        pitch = 0.42;
      }
    }

    const camDist = 9.4;
    const horizDist = Math.cos(pitch) * camDist;
    const vertDist = Math.sin(pitch) * camDist;
    const lookYOffset = this.runner.isSliding ? 1.05 : 1.55;
    const desiredX = targetX + Math.sin(yaw) * horizDist;
    const desiredY = Math.max(-7, targetY + lookYOffset + vertDist);
    const desiredZ = targetZ + Math.cos(yaw) * horizDist;

    const smooth = Math.min(1, dt * 14);
    this.camera.position.x += (desiredX - this.camera.position.x) * smooth;
    this.camera.position.y += (desiredY - this.camera.position.y) * smooth;
    this.camera.position.z += (desiredZ - this.camera.position.z) * smooth;
    this.camera.lookAt(
      targetX - Math.sin(yaw) * 1.2,
      targetY + lookYOffset,
      targetZ - Math.cos(yaw) * 1.2
    );
  }

  // ==================== TRAPPER COOLDOWN UI & ROUND TIMER ====================

  _updateMatchClock(nowSec) {
    if (!this.inGameplay || !this.match.active) return;

    if (this.solo.active) {
      if (!this.runner.hasFinished) {
        const el = Math.max(0, nowSec - this.solo.startSec);
        document.getElementById('hud-timer-text').textContent = `${el.toFixed(1)}s`;
      }
      // Optionally auto-trigger nearby traps ahead of the player so they can practice dodging & sliding solo!
      if (this.solo.autoTraps && this.course && this.runner.alive && !this.runner.hasFinished) {
        for (const trap of this.course.traps) {
          const distAhead = this.runner.z - trap.zMid;
          if (distAhead > -2 && distAhead < 18 && trap.getCooldownRemaining(nowSec) <= 0) {
            if (trap.trigger(nowSec)) {
              sound.playTrapWarn();
            }
          }
        }
      }
      return;
    }

    const elapsed = nowSec - this.match.roundStartTime;

    if (this.match.phase === 'countdown') {
      const left = Math.ceil(COUNTDOWN_SEC - elapsed);
      document.getElementById('hud-timer-text').textContent = `${Math.max(1, left)}`;
      if (left !== this.match.lastTickSec && left > 0) {
        this.match.lastTickSec = left;
        sound.playTick(false);
        this.showBanner(`STARTING IN ${left}`, 'Get ready to sprint and slide!', 900);
      }
      if (elapsed >= COUNTDOWN_SEC) {
        this.match.phase = 'playing';
        sound.playBoost();
        this.showBanner('GO!', 'Race to the finish!', 1100);
      }
      return;
    }

    if (this.match.phase === 'playing') {
      const playElapsed = elapsed - COUNTDOWN_SEC;
      const remaining = Math.max(0, Math.ceil(this.match.roundDuration - playElapsed));
      const timerEl = document.getElementById('hud-timer-text');
      timerEl.textContent = String(remaining);
      timerEl.classList.toggle('urgent', remaining <= 10);

      if (remaining <= 10 && remaining > 0 && remaining !== this.match.lastTickSec) {
        this.match.lastTickSec = remaining;
        sound.playTick(true);
      }

      if (remaining <= 0 && this.net.isHost()) {
        if (this.match.trapperId) {
          this.match.scores[this.match.trapperId] = (this.match.scores[this.match.trapperId] || 0) + 40;
        }
        this._hostFinishRound('trapper', this.match.trapperId, 'Time ran out!');
      }
    }

    // Update Trapper trap cooldown overlays
    if (this.match.trapperId === this.net.playerId && this.course) {
      this.course.traps.forEach((trap, idx) => {
        const rem = trap.getCooldownRemaining(nowSec);
        const ratio = rem / trap.def.cooldown;
        const fill = document.getElementById(`trap-cd-fill-${idx}`);
        const txt = document.getElementById(`trap-cd-txt-${idx}`);
        const btn = document.getElementById(`trap-btn-${idx}`);
        if (fill) fill.style.height = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
        if (txt) txt.textContent = rem > 0.05 ? `${rem.toFixed(1)}s` : '';
        if (btn) btn.classList.toggle('on-cooldown', rem > 0.05);
      });
    }
  }

  // ==================== AUTO QUALITY FPS MONITOR ====================

  _monitorFPS(dt) {
    if (this.settings.quality !== 'auto' || this.activeLowQuality) return;
    if (dt <= 0 || dt > 0.25) return;
    const fps = 1 / dt;
    if (fps < 34) {
      this.lowFpsDuration += dt;
      if (this.lowFpsDuration > 2.5) {
        this.activeLowQuality = true;
        this._applyPixelRatio();
      }
    } else {
      this.lowFpsDuration = Math.max(0, this.lowFpsDuration - dt * 0.5);
    }
  }

  // ==================== MAIN ANIMATION LOOP ====================

  _loop(nowMs) {
    this.animFrame = requestAnimationFrame((t) => this._loop(t));
    if (this.appPaused) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.prevTime) / 1000));
    this.prevTime = nowMs;
    const nowSec = nowMs / 1000;

    this._monitorFPS(dt);

    // Update traps & animated decorations
    if (this.course) {
      for (const trap of this.course.traps) {
        trap.update(dt, nowSec);
      }
      if (!this.activeLowQuality) {
        for (const dec of this.course.animatedDecor) {
          if (dec.kind === 'spin') {
            dec.mesh.rotation.y += dt * dec.speed;
            dec.mesh.position.y = dec.baseY + Math.sin(nowSec * 2.5) * 0.35;
          }
        }
      }
    }

    if (this.inGameplay && this.match.active) {
      this._updateMatchClock(nowSec);
      if (this.match.trapperId !== this.net.playerId && this.localRig) {
        this._updateRunnerPhysics(dt, nowSec);
        this._broadcastLocalState(nowMs);
      }
      this._updateRemotePlayers(dt, nowSec);
      if (this.trapperRig) {
        this.trapperRig.animate('idle', nowSec);
      }
    }

    this.particles.update(dt);
    this._updateCamera(dt, nowSec);
    this.renderer.render(this.scene, this.camera);

    // Render live rotating character preview when Customize screen is open
    if (this.currentScreen === 'customize' && this.preview) {
      this.preview.rig.root.rotation.y = nowSec * 1.15;
      this.preview.rig.animate(this.preview.pose, nowSec);
      this.preview.renderer.render(this.preview.scene, this.preview.camera);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__deathrun = new DeathrunApp();
});
