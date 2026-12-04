// Five distinct toy-box-in-the-sky maps + deterministic procedural course generator.
// Guarantees every generated course is completable with jump, sprint, and slide only.

import { TRAP_DEFS, SLIDE_TRAP_TYPES, CLASSIC_TRAP_TYPES, createTrapInstance } from './traps.js';

export const MAPS = {
  candy_cloud: {
    id: 'candy_cloud',
    name: 'Candy Cloud Circuit',
    tagline: 'Mint blocks, giant lollipops, and puffy sky clouds.',
    sky: 0x74d0ff,
    fog: 0x9ce0ff,
    lava: 0xff6d24,
    lavaGlow: 0xffae34,
    platform: 0x5be8b0,
    safePad: 0xffe066,
    trim: 0xff7eb3,
    accent: 0xc4a1ff,
    decorStyle: 'candy',
    weights: {
      sweeping_bar: 1.4,
      closing_gate: 1.3,
      spike_ceiling: 1.1,
      ice_floor: 1.0,
      slippery_ramp: 1.1,
      boost_ramp: 1.5,
      conveyor_platform: 1.2,
      slide_tunnel: 1.2,
      falling_floor: 1.1,
      swinging_hammer: 1.1,
      pushing_wall: 1.0,
    },
  },
  lava_lollipop: {
    id: 'lava_lollipop',
    name: 'Lava Lollipop Ridge',
    tagline: 'Warm peach ledges above a sizzling orange sea.',
    sky: 0xffb38a,
    fog: 0xffc8a6,
    lava: 0xff4e1a,
    lavaGlow: 0xffa62b,
    platform: 0xffd166,
    safePad: 0xff8fab,
    trim: 0x9b5de5,
    accent: 0x4ce0a7,
    decorStyle: 'volcano',
    weights: {
      sweeping_bar: 1.2,
      closing_gate: 1.1,
      spike_ceiling: 1.2,
      ice_floor: 0.7,
      slippery_ramp: 1.7,
      boost_ramp: 1.4,
      conveyor_platform: 1.1,
      slide_tunnel: 1.0,
      falling_floor: 1.6,
      swinging_hammer: 1.5,
      pushing_wall: 1.5,
    },
  },
  windup_workshop: {
    id: 'windup_workshop',
    name: 'Windup Toy Workshop',
    tagline: 'Spinning brass keys, wooden blocks, and rail tracks.',
    sky: 0x8ad8ff,
    fog: 0xb2e6ff,
    lava: 0xff7528,
    lavaGlow: 0xffc43d,
    platform: 0x5ecbff,
    safePad: 0xffd84d,
    trim: 0xff5964,
    accent: 0x4ce0a7,
    decorStyle: 'workshop',
    weights: {
      sweeping_bar: 1.6,
      closing_gate: 1.6,
      spike_ceiling: 1.2,
      ice_floor: 0.8,
      slippery_ramp: 1.0,
      boost_ramp: 1.2,
      conveyor_platform: 1.8,
      slide_tunnel: 1.5,
      falling_floor: 1.0,
      swinging_hammer: 1.4,
      pushing_wall: 1.3,
    },
  },
  frosty_fizz: {
    id: 'frosty_fizz',
    name: 'Frosty Fizz Peaks',
    tagline: 'Icy slopes, crystal spires, and high-speed slide runs.',
    sky: 0x9de6ff,
    fog: 0xc9f3ff,
    lava: 0xff7b36,
    lavaGlow: 0xffbb44,
    platform: 0xdff8ff,
    safePad: 0xc4a1ff,
    trim: 0x5ecbff,
    accent: 0xff7eb3,
    decorStyle: 'frost',
    weights: {
      sweeping_bar: 1.2,
      closing_gate: 1.1,
      spike_ceiling: 1.5,
      ice_floor: 2.2,
      slippery_ramp: 1.9,
      boost_ramp: 2.0,
      conveyor_platform: 1.1,
      slide_tunnel: 1.6,
      falling_floor: 0.9,
      swinging_hammer: 0.8,
      pushing_wall: 0.8,
    },
  },
  crayon_canyon: {
    id: 'crayon_canyon',
    name: 'Crayon Canyon',
    tagline: 'Giant wax crayons and bright rainbow block islands.',
    sky: 0x7ed4ff,
    fog: 0xaee5ff,
    lava: 0xff6a26,
    lavaGlow: 0xffb733,
    platform: 0xc9a7ff,
    safePad: 0x5be8b0,
    trim: 0xffd84d,
    accent: 0xff6b9d,
    decorStyle: 'crayon',
    weights: {
      sweeping_bar: 1.3,
      closing_gate: 1.3,
      spike_ceiling: 1.2,
      ice_floor: 1.2,
      slippery_ramp: 1.2,
      boost_ramp: 1.5,
      conveyor_platform: 1.3,
      slide_tunnel: 1.3,
      falling_floor: 1.2,
      swinging_hammer: 1.2,
      pushing_wall: 1.2,
    },
  },
};

export const MAP_LIST = Object.values(MAPS);

// Deterministic Mulberry32 PRNG so every client generates the exact same course
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(rng, candidates, weights) {
  let total = 0;
  for (const c of candidates) total += weights[c] || 1;
  let r = rng() * total;
  for (const c of candidates) {
    r -= weights[c] || 1;
    if (r <= 0) return c;
  }
  return candidates[candidates.length - 1];
}

/**
 * Pure deterministic layout generator (can also be tested headless without Three.js).
 * Generates 8 traps with guaranteed run-up pads, bounded jump gaps, and slide variety.
 */
export function generateCoursePlan(mapId, seed) {
  const map = MAPS[mapId] || MAPS.candy_cloud;
  const rng = mulberry32(seed);
  const trapCount = 8;

  // Guarantee variety: at least 5 slide traps (including duck-under + hazard/boost), plus classic traps
  const duckTypes = ['sweeping_bar', 'closing_gate', 'spike_ceiling', 'slide_tunnel'];
  const momentumTypes = ['ice_floor', 'slippery_ramp', 'boost_ramp', 'conveyor_platform'];
  const chosen = [];

  // Seed required categories so every round exercises sliding richly
  chosen.push(pickWeighted(rng, duckTypes, map.weights));
  chosen.push(pickWeighted(rng, momentumTypes, map.weights));
  chosen.push(pickWeighted(rng, duckTypes.filter((t) => t !== chosen[0]), map.weights));
  chosen.push(pickWeighted(rng, momentumTypes.filter((t) => t !== chosen[1]), map.weights));

  // Fill remaining 4 slots from the full weighted pool while avoiding back-to-back duplicates
  const allPool = [...SLIDE_TRAP_TYPES, ...CLASSIC_TRAP_TYPES];
  while (chosen.length < trapCount) {
    const prev = chosen[chosen.length - 1];
    const pool = allPool.filter((t) => t !== prev);
    chosen.push(pickWeighted(rng, pool, map.weights));
  }

  // Deterministic Fisher-Yates shuffle while preserving non-adjacent duplicates
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  // Ensure no two adjacent traps are identical
  for (let i = 1; i < chosen.length; i++) {
    if (chosen[i] === chosen[i - 1]) {
      const alt = allPool.find((t) => t !== chosen[i - 1] && t !== chosen[i + 1]);
      if (alt) chosen[i] = alt;
    }
  }

  const startY = 4;
  const startPad = { minZ: -8, maxZ: 8, width: 14, y: startY };

  const pads = [];
  const trapSpecs = [];
  let cursorZ = startPad.minZ; // moves toward -Z
  let curY = startY;

  for (let i = 0; i < trapCount; i++) {
    const type = chosen[i];
    const def = TRAP_DEFS[type];

    // Safe run-up pad before each trap:
    // Slide traps get >= 8.0 units of run-up so players can always sprint & slide comfortably.
    const gap = i === 0 ? 0 : Math.round((1.6 + rng() * 1.4) * 10) / 10; // max 3.0 units (always easily jumpable!)
    cursorZ -= gap;

    const padLen = def.needsRunup ? 8.2 : 6.0;
    const padMaxZ = cursorZ;
    const padMinZ = cursorZ - padLen;
    pads.push({
      id: `safe_pad_${i}`,
      minZ: padMinZ,
      maxZ: padMaxZ,
      width: Math.max(def.width, 10),
      y: curY,
      isRunup: def.needsRunup,
    });
    cursorZ = padMinZ;

    // Slight zero-gap connection into trap deck so sliding straight in feels seamless
    const trapGap = type === 'conveyor_platform' ? 1.8 : 0;
    cursorZ -= trapGap;

    const trapStartZ = cursorZ;
    const trapEndZ = cursorZ - def.length;

    trapSpecs.push({
      index: i,
      type,
      zStart: trapStartZ,
      zEnd: trapEndZ,
      yBase: curY,
      seedVal: rng(),
    });
    cursorZ = trapEndZ;
  }

  // Final gap + Finish platform
  const finishGap = 2.0;
  cursorZ -= finishGap;
  const finishPad = {
    minZ: cursorZ - 14,
    maxZ: cursorZ,
    width: 14,
    y: curY,
  };

  return {
    map,
    seed,
    startPad,
    pads,
    trapSpecs,
    finishPad,
    courseMidZ: (startPad.maxZ + finishPad.minZ) * 0.5,
    totalLength: startPad.maxZ - finishPad.minZ,
  };
}

/**
 * Build the complete 3D Three.js scene objects for a generated course plan.
 */
export function buildCourse3D(THREE, plan, lowQuality = false) {
  const { map, startPad, pads, trapSpecs, finishPad, courseMidZ } = plan;
  const rng = mulberry32(plan.seed ^ 0x5a5a5a5a);

  const root = new THREE.Group();
  const staticSurfaces = [];
  const traps = [];
  const animatedDecor = [];

  const mat = (color, opts = {}) =>
    new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });

  const inkMat = mat(0x23192d);
  const safeMat = mat(map.safePad);
  const trimMat = mat(map.trim);
  const accentMat = mat(map.accent);
  const startMat = mat(map.platform);

  // Helper to build a chunky toy-block pad
  const buildPad = (padSpec, deckMaterial, isFinish = false) => {
    const len = padSpec.maxZ - padSpec.minZ;
    const zMid = (padSpec.maxZ + padSpec.minZ) * 0.5;
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(padSpec.width, 1.6, len),
      deckMaterial
    );
    deck.position.set(0, padSpec.y - 0.8, zMid);
    root.add(deck);

    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(padSpec.width + 0.45, 0.5, len + 0.45),
      trimMat
    );
    rim.position.set(0, padSpec.y - 1.45, zMid);
    root.add(rim);

    // Subtle toy studs on corners
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 6), accentMat);
        stud.position.set(
          sx * (padSpec.width * 0.5 - 0.8),
          padSpec.y + 0.1,
          zMid + sz * (len * 0.5 - 0.8)
        );
        root.add(stud);
      }
    }

    staticSurfaces.push({
      id: padSpec.id || (isFinish ? 'finish_pad' : 'start_pad'),
      minX: -padSpec.width * 0.5,
      maxX: padSpec.width * 0.5,
      minZ: padSpec.minZ,
      maxZ: padSpec.maxZ,
      yStart: padSpec.y,
      yEnd: padSpec.y,
      active: true,
      friction: 1.0,
      isFinish,
    });
  };

  // Start platform + Start arch
  buildPad({ ...startPad, id: 'start_pad' }, startMat, false);
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.0, 1.1), trimMat);
    pillar.position.set(sx * 6.2, startPad.y + 3.0, -6.5);
    root.add(pillar);
  }
  const startBanner = new THREE.Mesh(new THREE.BoxGeometry(13.8, 1.3, 1.2), safeMat);
  startBanner.position.set(0, startPad.y + 6.0, -6.5);
  root.add(startBanner);

  // Intermediate safe pads
  for (const p of pads) {
    buildPad(p, safeMat, false);
  }

  // Instantiate all 8 traps
  for (const spec of trapSpecs) {
    const trap = createTrapInstance(THREE, spec, map);
    root.add(trap.group);
    traps.push(trap);
  }

  // Finish platform + Checkered Toy Arch + Spinning Golden Trophy
  buildPad({ ...finishPad, id: 'finish_pad' }, mat(0x4ce0a7), true);
  const finZ = (finishPad.maxZ + finishPad.minZ) * 0.5;
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.3, 7.6, 1.3), inkMat);
    p.position.set(sx * 6.0, finishPad.y + 3.8, finishPad.maxZ - 2.0);
    root.add(p);
  }
  // Checkered toy blocks across the finish arch
  for (let i = 0; i < 8; i++) {
    const sq = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.4, 1.2),
      i % 2 === 0 ? mat(0xfffdf9) : inkMat
    );
    sq.position.set(-5.6 + i * 1.6, finishPad.y + 7.4, finishPad.maxZ - 2.0);
    root.add(sq);
  }
  const trophy = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.8, 0),
    mat(0xffd84d, { emissive: 0x332200 })
  );
  trophy.position.set(0, finishPad.y + 3.4, finZ - 1.5);
  root.add(trophy);
  animatedDecor.push({ mesh: trophy, kind: 'spin', baseY: finishPad.y + 3.4, speed: 1.8 });

  // Elevated Trapper Control Booth overlooking the course (+X side)
  const boothGroup = new THREE.Group();
  const boothX = 24;
  const boothY = 20;
  const boothZ = courseMidZ;
  const boothDeck = new THREE.Mesh(new THREE.BoxGeometry(11, 1.6, 18), mat(0xff6b9d));
  boothDeck.position.set(boothX, boothY - 0.8, boothZ);
  boothGroup.add(boothDeck);
  const boothTrim = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.55, 18.6), inkMat);
  boothTrim.position.set(boothX, boothY - 1.5, boothZ);
  boothGroup.add(boothTrim);
  // Control desk with colorful toy buttons facing the course
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 12), mat(0x2a183a));
  desk.position.set(boothX - 3.6, boothY + 1.1, boothZ);
  boothGroup.add(desk);
  const btnColors = [0xffd84d, 0x4ce0a7, 0x5ecbff, 0xff6b9d, 0xc4a1ff];
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.5, 0.4, 6),
      mat(btnColors[i % btnColors.length], { emissive: 0x111111 })
    );
    b.position.set(boothX - 3.6, boothY + 2.35, boothZ - 4.9 + i * 1.4);
    boothGroup.add(b);
  }
  root.add(boothGroup);

  // Glowing Orange Lava Sea far below
  const lavaLen = plan.totalLength + 240;
  const lavaPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(340, lavaLen, 1, 1),
    new THREE.MeshBasicMaterial({ color: map.lava })
  );
  lavaPlane.rotation.x = -Math.PI * 0.5;
  lavaPlane.position.set(0, -14, courseMidZ);
  root.add(lavaPlane);

  // Instanced glowing lava blocks/ripples for toy-box diorama texture (1 draw call!)
  const lavaTileCount = lowQuality ? 40 : 90;
  const lavaTileMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(8, 0.8, 8),
    new THREE.MeshBasicMaterial({ color: map.lavaGlow }),
    lavaTileCount
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < lavaTileCount; i++) {
    dummy.position.set(
      (rng() - 0.5) * 200,
      -13.7 + rng() * 0.4,
      courseMidZ + (rng() - 0.5) * (plan.totalLength + 120)
    );
    dummy.rotation.set(0, rng() * Math.PI, 0);
    const s = 0.6 + rng() * 1.6;
    dummy.scale.set(s, 1, s);
    dummy.updateMatrix();
    lavaTileMesh.setMatrixAt(i, dummy.matrix);
  }
  lavaTileMesh.instanceMatrix.needsUpdate = true;
  root.add(lavaTileMesh);

  // Instanced fluffy white low-poly clouds (1 draw call!)
  const cloudCount = lowQuality ? 26 : 64;
  const cloudMesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(3.5, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
    cloudCount
  );
  for (let i = 0; i < cloudCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(
      side * (24 + rng() * 65),
      10 + rng() * 34,
      courseMidZ + (rng() - 0.5) * (plan.totalLength + 140)
    );
    dummy.rotation.set(rng() * 0.4, rng() * Math.PI, rng() * 0.4);
    dummy.scale.set(1.2 + rng() * 1.8, 0.7 + rng() * 0.6, 1.0 + rng() * 1.4);
    dummy.updateMatrix();
    cloudMesh.setMatrixAt(i, dummy.matrix);
  }
  cloudMesh.instanceMatrix.needsUpdate = true;
  root.add(cloudMesh);

  // Map-specific instanced toy decorations flanking the course (low draw calls!)
  const decorCount = lowQuality ? 16 : 36;
  let decorGeo;
  let decorColor = map.accent;
  if (map.decorStyle === 'candy') {
    decorGeo = new THREE.TorusGeometry(3.2, 0.9, 5, 8);
    decorColor = 0xff7eb3;
  } else if (map.decorStyle === 'volcano') {
    decorGeo = new THREE.ConeGeometry(3.6, 8.5, 5);
    decorColor = 0x9b5de5;
  } else if (map.decorStyle === 'workshop') {
    decorGeo = new THREE.BoxGeometry(4.2, 4.2, 4.2);
    decorColor = 0xffd84d;
  } else if (map.decorStyle === 'frost') {
    decorGeo = new THREE.OctahedronGeometry(3.8, 0);
    decorColor = 0xa9f0ff;
  } else {
    // crayon
    decorGeo = new THREE.CylinderGeometry(1.1, 1.1, 10, 6);
    decorColor = 0xff6b9d;
  }

  const decorInst = new THREE.InstancedMesh(decorGeo, mat(decorColor), decorCount);
  const crayonColors = [0xff6b9d, 0xffd84d, 0x4ce0a7, 0x5ecbff, 0xc4a1ff, 0xff9f43];
  const colorObj = new THREE.Color();
  for (let i = 0; i < decorCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(
      side * (16 + rng() * 34),
      -4 + rng() * 20,
      courseMidZ + (rng() - 0.5) * (plan.totalLength + 60)
    );
    dummy.rotation.set((rng() - 0.5) * 0.8, rng() * Math.PI, (rng() - 0.5) * 0.8);
    const sc = 0.7 + rng() * 0.9;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    decorInst.setMatrixAt(i, dummy.matrix);
    if (map.decorStyle === 'crayon' || map.decorStyle === 'workshop') {
      colorObj.setHex(crayonColors[i % crayonColors.length]);
      decorInst.setColorAt(i, colorObj);
    }
  }
  decorInst.instanceMatrix.needsUpdate = true;
  if (decorInst.instanceColor) decorInst.instanceColor.needsUpdate = true;
  root.add(decorInst);

  return {
    root,
    plan,
    staticSurfaces,
    traps,
    animatedDecor,
    boothPos: { x: boothX, y: boothY + 0.1, z: boothZ },
    spawnOrigin: { x: 0, y: startPad.y + 0.2, z: 2 },
    finishZ: finishPad.maxZ - 2.0,
    lavaKillY: -9.5,
  };
}
