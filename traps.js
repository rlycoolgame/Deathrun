// All 11 Deathrun trap types (8 slide-focused + 3 classic traps).
// Each trap provides 3D flat-shaded toy-block geometry, clear telegraph warnings,
// cooldown management, walkable surfaces, ceilings, knockback/lethal colliders,
// and raycastable click targets so the Trapper can tap traps directly in 3D.

export const TRAP_DEFS = {
  sweeping_bar: {
    type: 'sweeping_bar',
    name: 'Sweep Bar',
    shortHint: 'SLIDE UNDER',
    iconKey: 'trap_sweeping_bar',
    color: '#ffd84d',
    accent: '#23192d',
    cooldown: 5.5,
    telegraph: 0.45,
    activeDuration: 2.2,
    length: 14,
    width: 10,
    needsRunup: true,
    isSlideTrap: true,
  },
  closing_gate: {
    type: 'closing_gate',
    name: 'Close Gate',
    shortHint: 'SLIDE GAP',
    iconKey: 'trap_closing_gate',
    color: '#ff6b9d',
    accent: '#ffd84d',
    cooldown: 7.5,
    telegraph: 0.45,
    activeDuration: 3.4,
    length: 13,
    width: 10,
    needsRunup: true,
    isSlideTrap: true,
  },
  spike_ceiling: {
    type: 'spike_ceiling',
    name: 'Spike Roof',
    shortHint: 'STAY LOW',
    iconKey: 'trap_spike_ceiling',
    color: '#c4a1ff',
    accent: '#ff4d6d',
    cooldown: 7.0,
    telegraph: 0.5,
    activeDuration: 3.4,
    length: 15,
    width: 10,
    needsRunup: true,
    isSlideTrap: true,
  },
  ice_floor: {
    type: 'ice_floor',
    name: 'Ice Floor',
    shortHint: 'SLIPPERY',
    iconKey: 'trap_ice_floor',
    color: '#7be8ff',
    accent: '#ffffff',
    cooldown: 7.5,
    telegraph: 0.4,
    activeDuration: 5.0,
    length: 16,
    width: 10,
    needsRunup: false,
    isSlideTrap: true,
  },
  slippery_ramp: {
    type: 'slippery_ramp',
    name: 'Tilt Ramp',
    shortHint: 'JUMP OFF',
    iconKey: 'trap_slippery_ramp',
    color: '#ff9f43',
    accent: '#ff4d6d',
    cooldown: 7.5,
    telegraph: 0.45,
    activeDuration: 3.6,
    length: 15,
    width: 10,
    needsRunup: false,
    isSlideTrap: true,
  },
  boost_ramp: {
    type: 'boost_ramp',
    name: 'Boost Trap',
    shortHint: 'SLIDE BOOST',
    iconKey: 'trap_boost_ramp',
    color: '#4ce0a7',
    accent: '#ffd84d',
    cooldown: 6.5,
    telegraph: 0.4,
    activeDuration: 3.0,
    length: 18,
    width: 10,
    needsRunup: true,
    isSlideTrap: true,
  },
  conveyor_platform: {
    type: 'conveyor_platform',
    name: 'Rail Slide',
    shortHint: 'TIMED JUMP',
    iconKey: 'trap_conveyor_platform',
    color: '#5ecbff',
    accent: '#ffd84d',
    cooldown: 6.0,
    telegraph: 0.35,
    activeDuration: 4.0,
    length: 15,
    width: 12,
    needsRunup: false,
    isSlideTrap: true,
  },
  slide_tunnel: {
    type: 'slide_tunnel',
    name: 'Crush Tunnel',
    shortHint: 'LOW TUNNEL',
    iconKey: 'trap_slide_tunnel',
    color: '#c4a1ff',
    accent: '#ff4d6d',
    cooldown: 7.0,
    telegraph: 0.5,
    activeDuration: 2.8,
    length: 15,
    width: 9,
    needsRunup: true,
    isSlideTrap: true,
  },
  falling_floor: {
    type: 'falling_floor',
    name: 'Drop Tiles',
    shortHint: 'WATCH STEP',
    iconKey: 'trap_falling_floor',
    color: '#ff6b9d',
    accent: '#4ce0a7',
    cooldown: 7.0,
    telegraph: 0.55,
    activeDuration: 3.2,
    length: 14,
    width: 10,
    needsRunup: false,
    isSlideTrap: false,
  },
  swinging_hammer: {
    type: 'swinging_hammer',
    name: 'Toy Hammer',
    shortHint: 'DODGE SWING',
    iconKey: 'trap_swinging_hammer',
    color: '#ff6b9d',
    accent: '#ffd84d',
    cooldown: 5.5,
    telegraph: 0.4,
    activeDuration: 2.6,
    length: 13,
    width: 10,
    needsRunup: false,
    isSlideTrap: false,
  },
  pushing_wall: {
    type: 'pushing_wall',
    name: 'Push Wall',
    shortHint: 'STAY RIGHT',
    iconKey: 'trap_pushing_wall',
    color: '#ff9f43',
    accent: '#ffd84d',
    cooldown: 6.0,
    telegraph: 0.45,
    activeDuration: 2.2,
    length: 13,
    width: 9,
    needsRunup: false,
    isSlideTrap: false,
  },
};

export const ALL_TRAP_TYPES = Object.keys(TRAP_DEFS);
export const SLIDE_TRAP_TYPES = ALL_TRAP_TYPES.filter((k) => TRAP_DEFS[k].isSlideTrap);
export const CLASSIC_TRAP_TYPES = ALL_TRAP_TYPES.filter((k) => !TRAP_DEFS[k].isSlideTrap);

function makeMat(THREE, color, opts = {}) {
  return new THREE.MeshLambertMaterial({
    color,
    flatShading: true,
    ...opts,
  });
}

// Create a small crisp canvas-textured numbered badge for the Trapper view
function createBadgeMesh(THREE, number, bgColor, trapIndex) {
  let tex = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#23192d';
      ctx.fillRect(0, 0, 96, 96);
      ctx.fillStyle = bgColor;
      ctx.fillRect(8, 8, 80, 80);
      ctx.fillStyle = '#23192d';
      ctx.font = 'bold 54px "Comic Sans MS", "Chalkboard SE", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(number), 48, 52);
      tex = new THREE.CanvasTexture(c);
    }
  }
  const geo = new THREE.BoxGeometry(2.2, 2.2, 0.5);
  const mat = tex
    ? new THREE.MeshBasicMaterial({ map: tex })
    : new THREE.MeshBasicMaterial({ color: bgColor });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.trapIndex = trapIndex;
  return mesh;
}

/**
 * Create a live trap instance placed at [zMax (entry) .. zMin (exit)] at elevation yBase.
 * Returns a controller with update(dt, nowSec), trigger(nowSec), getCooldownRemaining(nowSec),
 * surfaces[], ceilings[], knockbacks[], lethals[], clickTargets[], and group.
 */
export function createTrapInstance(THREE, spec, palette) {
  const def = TRAP_DEFS[spec.type];
  const { index, zStart, zEnd, yBase, seedVal } = spec;
  // Note: Runners move toward -Z, so zStart > zEnd.
  const zMax = zStart;
  const zMin = zEnd;
  const zMid = (zMax + zMin) * 0.5;
  const length = zMax - zMin;
  const width = def.width;

  const group = new THREE.Group();
  const surfaces = [];
  const ceilings = [];
  const knockbacks = [];
  const lethals = [];
  const clickTargets = [];

  let state = 'idle'; // 'idle' | 'telegraph' | 'active' | 'cooldown'
  let triggerTime = -999;
  let elapsed = 0;

  const inkMat = makeMat(THREE, 0x23192d);
  const baseFloorMat = makeMat(THREE, palette.platform);
  const trimMat = makeMat(THREE, palette.trim);
  const warnMat = makeMat(THREE, 0xffd84d, { emissive: 0x000000 });
  const hazardMat = makeMat(THREE, 0xff4d6d, { emissive: 0x220008 });

  // Helper to register raycast clickable mesh for Trapper tap-in-world
  const registerClickable = (mesh) => {
    mesh.userData.trapIndex = index;
    clickTargets.push(mesh);
    return mesh;
  };

  // Warning beacon pillar on the right edge (Trapper side) + entry warning strip
  const beaconPole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.45), inkMat);
  beaconPole.position.set(width * 0.5 + 0.8, yBase + 2.1, zMid);
  group.add(beaconPole);

  const beaconLampMat = makeMat(THREE, def.color, { emissive: 0x111111 });
  const beaconLamp = registerClickable(new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), beaconLampMat));
  beaconLamp.position.set(width * 0.5 + 0.8, yBase + 4.6, zMid);
  group.add(beaconLamp);

  // Numbered 3D badge facing Trapper booth (+X side)
  const badge = registerClickable(createBadgeMesh(THREE, index + 1, def.color, index));
  badge.position.set(width * 0.5 + 0.8, yBase + 6.4, zMid);
  badge.rotation.y = Math.PI * 0.35;
  group.add(badge);

  // Entry warning stripe on the floor so Runners read the upcoming trap clearly
  const entryStripe = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.6, 0.14, 0.85),
    makeMat(THREE, def.color)
  );
  entryStripe.position.set(0, yBase + 0.04, zMax - 0.55);
  group.add(entryStripe);

  // Per-trap dynamic state references
  const dyn = {};

  // Helper to build standard platform deck
  const addStandardDeck = (deckWidth = width, deckLen = length, deckY = yBase, mat = baseFloorMat) => {
    const deck = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(deckWidth, 1.4, deckLen), mat));
    deck.position.set(0, deckY - 0.7, zMid);
    group.add(deck);
    const border = new THREE.Mesh(new THREE.BoxGeometry(deckWidth + 0.35, 0.42, deckLen + 0.35), trimMat);
    border.position.set(0, deckY - 1.2, zMid);
    group.add(border);
    return deck;
  };

  // Build specific trap geometry and physics hooks
  if (spec.type === 'sweeping_bar') {
    addStandardDeck();
    surfaces.push({
      id: `trap_${index}_deck`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMin,
      maxZ: zMax,
      yStart: yBase,
      yEnd: yBase,
      active: true,
      friction: 1,
    });

    // Side rails guiding the sweeping bar
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.6, length - 1), trimMat);
      rail.position.set(side * (width * 0.5 + 0.25), yBase + 1.3, zMid);
      group.add(rail);
    }

    // Sweeping horizontal bar at head height (yBase + 1.55, bottom at yBase + 1.18 -> slide hitbox 0.92 clears easily!)
    const barGroup = new THREE.Group();
    const barCore = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.72, 0.95), warnMat));
    barGroup.add(barCore);
    // Hazard stripes on the bar
    for (let sx = -3.6; sx <= 3.6; sx += 1.8) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.76, 1.0), inkMat);
      stripe.position.set(sx, 0, 0);
      barGroup.add(stripe);
    }
    barGroup.position.set(0, yBase + 1.54, zMin + 1.5);
    group.add(barGroup);
    dyn.barGroup = barGroup;

    const kb = {
      active: false,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minY: yBase + 1.15,
      maxY: yBase + 2.05,
      minZ: zMin + 1.0,
      maxZ: zMin + 2.0,
      kx: 0,
      ky: 5.5,
      kz: 15.0,
    };
    knockbacks.push(kb);
    dyn.kb = kb;
  } else if (spec.type === 'closing_gate') {
    addStandardDeck();
    surfaces.push({
      id: `trap_${index}_deck`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMin,
      maxZ: zMax,
      yStart: yBase,
      yEnd: yBase,
      active: true,
      friction: 1,
    });

    // Gate frame pillars + header
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.2, 1.8), inkMat);
      pillar.position.set(side * (width * 0.5 - 0.3), yBase + 3.1, zMid);
      group.add(pillar);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, 1.1, 2.0), trimMat);
    header.position.set(0, yBase + 6.0, zMid);
    group.add(header);

    // Sliding shutter door
    const gateMat = makeMat(THREE, 0xff6b9d);
    const shutter = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(width - 1.2, 4.4, 1.2), gateMat));
    // Bottom hazard edge on shutter
    const edge = new THREE.Mesh(new THREE.BoxGeometry(width - 1.1, 0.45, 1.3), warnMat);
    edge.position.set(0, -2.0, 0);
    shutter.add(edge);

    // Open position: bottom at yBase + 3.4 -> center at yBase + 5.6
    shutter.position.set(0, yBase + 5.6, zMid);
    group.add(shutter);
    dyn.shutter = shutter;

    const ceil = {
      active: false,
      lethal: false,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMid - 0.75,
      maxZ: zMid + 0.75,
      bottomY: yBase + 3.4,
      topY: yBase + 8.0,
    };
    ceilings.push(ceil);
    dyn.ceil = ceil;
  } else if (spec.type === 'spike_ceiling') {
    addStandardDeck();
    surfaces.push({
      id: `trap_${index}_deck`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMin,
      maxZ: zMax,
      yStart: yBase,
      yEnd: yBase,
      active: true,
      friction: 1,
    });

    // 4 Corner support columns
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.75, 5.8, 0.75), inkMat);
        post.position.set(sx * (width * 0.5 - 0.4), yBase + 2.9, zMid + sz * (length * 0.5 - 1.2));
        group.add(post);
      }
    }

    // Lowering canopy with downward chunky low-poly spikes
    const canopy = new THREE.Group();
    const slab = registerClickable(
      new THREE.Mesh(new THREE.BoxGeometry(width - 0.6, 0.9, length - 2.6), makeMat(THREE, 0xc4a1ff))
    );
    canopy.add(slab);

    const spikeGeo = new THREE.ConeGeometry(0.45, 1.05, 4);
    for (let sx = -3.4; sx <= 3.4; sx += 1.7) {
      for (let sz = -4.2; sz <= 4.2; sz += 2.1) {
        const sp = new THREE.Mesh(spikeGeo, hazardMat);
        sp.rotation.x = Math.PI;
        sp.position.set(sx, -0.92, sz);
        canopy.add(sp);
      }
    }
    canopy.position.set(0, yBase + 4.9, zMid);
    group.add(canopy);
    dyn.canopy = canopy;

    const ceil = {
      active: false,
      lethal: true,
      minX: -width * 0.5 + 0.3,
      maxX: width * 0.5 - 0.3,
      minZ: zMin + 1.3,
      maxZ: zMax - 1.3,
      bottomY: yBase + 3.6,
      topY: yBase + 6.0,
    };
    ceilings.push(ceil);
    dyn.ceil = ceil;
  } else if (spec.type === 'ice_floor') {
    const iceMat = makeMat(THREE, palette.platform);
    const deck = addStandardDeck(width, length, yBase, iceMat);
    dyn.iceMat = iceMat;
    dyn.baseColorHex = palette.platform;
    dyn.deck = deck;

    // Decorative frost crystals along edges
    const crystalGeo = new THREE.OctahedronGeometry(0.55, 0);
    const crystalMat = makeMat(THREE, 0x9cf3ff, { emissive: 0x0a3344 });
    const crystals = [];
    for (let sz = zMin + 2; sz <= zMax - 2; sz += 3.5) {
      for (const sx of [-1, 1]) {
        const cr = new THREE.Mesh(crystalGeo, crystalMat);
        cr.position.set(sx * (width * 0.5 - 0.3), yBase + 0.35, sz);
        cr.scale.set(0.8, 1.3, 0.8);
        group.add(cr);
        crystals.push(cr);
      }
    }
    dyn.crystals = crystals;

    // Glossy cyan ice overlay that pops up slightly when frozen
    const frostOverlay = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.4, 0.12, length - 0.6),
      makeMat(THREE, 0x8ef0ff, { emissive: 0x165577 })
    );
    frostOverlay.position.set(0, yBase - 0.08, zMid);
    frostOverlay.visible = false;
    group.add(frostOverlay);
    dyn.frostOverlay = frostOverlay;

    const surf = {
      id: `trap_${index}_ice`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMin,
      maxZ: zMax,
      yStart: yBase,
      yEnd: yBase,
      active: true,
      friction: 1.0,
      isIce: false,
    };
    surfaces.push(surf);
    dyn.surf = surf;
  } else if (spec.type === 'slippery_ramp') {
    // Tilting platform that tips sideways toward lava when activated!
    const tiltSide = seedVal > 0.5 ? 1 : -1;
    dyn.tiltSide = tiltSide;

    const pivot = new THREE.Group();
    pivot.position.set(0, yBase, zMid);
    const plank = registerClickable(
      new THREE.Mesh(new THREE.BoxGeometry(width, 1.2, length - 1.0), makeMat(THREE, 0xff9f43))
    );
    plank.position.set(0, -0.6, 0);
    pivot.add(plank);

    // Warning directional stripes showing which edge tilts down
    for (let i = -2; i <= 2; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(width - 1.4, 0.12, 0.7), warnMat);
      strip.position.set(0, 0.06, i * 2.4);
      pivot.add(strip);
    }
    group.add(pivot);
    dyn.pivot = pivot;

    // Small center axle bar underneath
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, length, 8), inkMat);
    axle.rotation.x = Math.PI * 0.5;
    axle.position.set(0, yBase - 1.2, zMid);
    group.add(axle);

    const surf = {
      id: `trap_${index}_ramp`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMin + 0.5,
      maxZ: zMax - 0.5,
      yStart: yBase,
      yEnd: yBase,
      tiltX: 0,
      active: true,
      friction: 0.7,
      isIce: false,
    };
    surfaces.push(surf);
    dyn.surf = surf;
  } else if (spec.type === 'boost_ramp') {
    // Downhill slide-boost ramp (drops elevation slightly or starts raised then swoops down)
    // To keep overall course y consistent, build a gentle raised entry ramp up 1.4 units, then long downhill boost slide back to yBase!
    const rampLen = length - 5.0; // boost section
    const upLen = 3.0;
    const trapdoorLen = 3.2; // sabotage gap/spikes right at the exit landing!
    const zPeak = zMax - upLen;
    const zBottom = zMin + trapdoorLen;

    // Short entry step up
    const upGeo = new THREE.BoxGeometry(width, 1.4, upLen);
    const upMesh = new THREE.Mesh(upGeo, baseFloorMat);
    upMesh.position.set(0, yBase + 0.2, zMax - upLen * 0.5);
    upMesh.rotation.x = Math.atan2(1.6, upLen);
    group.add(upMesh);

    surfaces.push({
      id: `trap_${index}_up`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zPeak,
      maxZ: zMax,
      yStart: yBase,
      yEnd: yBase + 1.6,
      active: true,
      friction: 1.0,
    });

    // Long downhill boost slide ramp from yBase + 1.6 down to yBase
    const downLen = zPeak - zBottom;
    const slopeAngle = Math.atan2(1.6, downLen);
    const hyp = Math.hypot(downLen, 1.6);
    const boostMesh = registerClickable(
      new THREE.Mesh(new THREE.BoxGeometry(width, 1.2, hyp), makeMat(THREE, 0x4ce0a7))
    );
    boostMesh.position.set(0, yBase + 0.8 - 0.6, (zPeak + zBottom) * 0.5);
    boostMesh.rotation.x = -slopeAngle;
    group.add(boostMesh);

    // Glowing yellow speed chevrons along boost ramp
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4;
      const cz = zPeak - downLen * t;
      const cy = yBase + 1.6 * (1 - t) + 0.1;
      const chev = new THREE.Mesh(new THREE.BoxGeometry(width - 2.8, 0.12, 0.65), warnMat);
      chev.position.set(0, cy, cz);
      chev.rotation.x = -slopeAngle;
      group.add(chev);
    }

    surfaces.push({
      id: `trap_${index}_boost`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zBottom,
      maxZ: zPeak,
      yStart: yBase + 1.6,
      yEnd: yBase,
      active: true,
      friction: 0.9,
      isBoost: true,
    });

    // Sabotage trapdoor + pop-up spike bar at bottom landing [zMin .. zBottom]
    const doorMesh = registerClickable(
      new THREE.Mesh(new THREE.BoxGeometry(width - 0.4, 1.0, trapdoorLen - 0.2), makeMat(THREE, 0xff6b9d))
    );
    doorMesh.position.set(0, yBase - 0.5, (zMin + zBottom) * 0.5);
    group.add(doorMesh);
    dyn.doorMesh = doorMesh;

    // Pop-up spike strip at the front edge of the landing
    const spikeBar = new THREE.Group();
    const spikeGeo = new THREE.ConeGeometry(0.42, 1.15, 4);
    for (let sx = -3.8; sx <= 3.8; sx += 1.52) {
      const sp = new THREE.Mesh(spikeGeo, hazardMat);
      sp.position.set(sx, 0.55, 0);
      spikeBar.add(sp);
    }
    spikeBar.position.set(0, yBase - 1.3, (zMin + zBottom) * 0.5);
    group.add(spikeBar);
    dyn.spikeBar = spikeBar;

    const landingSurf = {
      id: `trap_${index}_sabotage`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMin,
      maxZ: zBottom,
      yStart: yBase,
      yEnd: yBase,
      active: true,
      friction: 1.0,
    };
    surfaces.push(landingSurf);
    dyn.landingSurf = landingSurf;

    const lethal = {
      active: false,
      minX: -width * 0.5 + 0.4,
      maxX: width * 0.5 - 0.4,
      minY: yBase - 0.1,
      maxY: yBase + 1.1,
      minZ: zMin + 0.4,
      maxZ: zBottom - 0.4,
    };
    lethals.push(lethal);
    dyn.lethal = lethal;
  } else if (spec.type === 'conveyor_platform') {
    // Two sliding platforms moving sideways along toy rails over lava!
    const railCount = 2;
    const segLen = (length - 2.4) / railCount;
    dyn.platforms = [];
    dyn.phase = seedVal * Math.PI * 2;
    dyn.dir = 1;

    for (let i = 0; i < railCount; i++) {
      const cz = zMax - 1.2 - segLen * (i + 0.5);
      // Visible rail track
      const rail = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.35, 0.7), inkMat);
      rail.position.set(0, yBase - 1.1, cz);
      group.add(rail);

      const platW = 5.4;
      const platL = segLen - 0.8;
      const platMesh = registerClickable(
        new THREE.Mesh(new THREE.BoxGeometry(platW, 1.1, platL), makeMat(THREE, i === 0 ? 0x5ecbff : 0xffd84d))
      );
      platMesh.position.set(0, yBase - 0.55, cz);
      group.add(platMesh);

      const surf = {
        id: `trap_${index}_conv_${i}`,
        minX: -platW * 0.5,
        maxX: platW * 0.5,
        minZ: cz - platL * 0.5,
        maxZ: cz + platL * 0.5,
        yStart: yBase,
        yEnd: yBase,
        active: true,
        friction: 1.0,
        vx: 0,
        vz: 0,
      };
      surfaces.push(surf);
      dyn.platforms.push({
        mesh: platMesh,
        surf,
        platW,
        offsetPhase: i * Math.PI,
        amplitude: 4.1,
        x: 0,
      });
    }
  } else if (spec.type === 'slide_tunnel') {
    addStandardDeck();
    surfaces.push({
      id: `trap_${index}_deck`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMin,
      maxZ: zMax,
      yStart: yBase,
      yEnd: yBase,
      active: true,
      friction: 0.95,
    });

    const tunnelLen = length - 2.8;
    // Left & Right enclosed tunnel walls
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 2.2, tunnelLen),
        makeMat(THREE, 0xc4a1ff)
      );
      wall.position.set(side * (width * 0.5 - 0.55), yBase + 1.1, zMid);
      group.add(wall);
    }

    // Low roof at yBase + 1.38 (standing 1.95 cannot enter; sliding 0.92 zooms straight through!)
    const roof = registerClickable(
      new THREE.Mesh(new THREE.BoxGeometry(width, 0.9, tunnelLen), makeMat(THREE, 0x9b72e8))
    );
    roof.position.set(0, yBase + 1.83, zMid);
    group.add(roof);

    // Bright yellow low-clearance sign bar on entry face
    const signBar = new THREE.Mesh(new THREE.BoxGeometry(width - 0.6, 0.36, 0.3), warnMat);
    signBar.position.set(0, yBase + 1.55, zMid + tunnelLen * 0.5 + 0.1);
    group.add(signBar);

    ceilings.push({
      active: true,
      lethal: false,
      isTunnel: true,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMid - tunnelLen * 0.5,
      maxZ: zMid + tunnelLen * 0.5,
      bottomY: yBase + 1.38,
      topY: yBase + 2.6,
    });

    // Internal pinching crusher walls triggered by Trapper!
    const crusherL = registerClickable(
      new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 3.2), hazardMat)
    );
    const crusherR = registerClickable(
      new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 3.2), hazardMat)
    );
    crusherL.position.set(-width * 0.5 - 1.1, yBase + 0.68, zMid);
    crusherR.position.set(width * 0.5 + 1.1, yBase + 0.68, zMid);
    group.add(crusherL, crusherR);
    dyn.crusherL = crusherL;
    dyn.crusherR = crusherR;

    const lethal = {
      active: false,
      minX: -3.2,
      maxX: 3.2,
      minY: yBase,
      maxY: yBase + 1.35,
      minZ: zMid - 1.5,
      maxZ: zMid + 1.5,
    };
    lethals.push(lethal);
    dyn.lethal = lethal;
  } else if (spec.type === 'falling_floor') {
    // 2 columns x 3 rows of chunky tiles; checkerboard pattern drops when triggered (always leaving jumpable stepping stones!)
    const cols = 2;
    const rows = 3;
    const tileW = (width - 0.8) / cols;
    const tileL = (length - 0.8) / rows;
    dyn.tiles = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = -width * 0.5 + 0.4 + tileW * (c + 0.5);
        const cz = zMax - 0.4 - tileL * (r + 0.5);
        const willDrop = (r + c + (seedVal > 0.5 ? 1 : 0)) % 2 === 0;
        const mat = makeMat(THREE, willDrop ? 0xff8ab4 : palette.platform);
        const mesh = registerClickable(new THREE.Mesh(new THREE.BoxGeometry(tileW - 0.3, 1.1, tileL - 0.3), mat));
        mesh.position.set(cx, yBase - 0.55, cz);
        group.add(mesh);

        const surf = {
          id: `trap_${index}_tile_${r}_${c}`,
          minX: cx - tileW * 0.5 + 0.12,
          maxX: cx + tileW * 0.5 - 0.12,
          minZ: cz - tileL * 0.5 + 0.12,
          maxZ: cz + tileL * 0.5 - 0.12,
          yStart: yBase,
          yEnd: yBase,
          active: true,
          friction: 1.0,
        };
        surfaces.push(surf);
        dyn.tiles.push({ mesh, surf, willDrop, baseX: cx, baseY: yBase - 0.55, baseZ: cz });
      }
    }
  } else if (spec.type === 'swinging_hammer') {
    addStandardDeck();
    surfaces.push({
      id: `trap_${index}_deck`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMin,
      maxZ: zMax,
      yStart: yBase,
      yEnd: yBase,
      active: true,
      friction: 1.0,
    });

    // Arch holding the pendulum mallet
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8.0, 1.2), trimMat);
      leg.position.set(side * (width * 0.5 + 0.4), yBase + 4.0, zMid);
      group.add(leg);
    }
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(width + 2.0, 0.9, 1.4), inkMat);
    crossBar.position.set(0, yBase + 7.8, zMid);
    group.add(crossBar);

    const pivot = new THREE.Group();
    pivot.position.set(0, yBase + 7.6, zMid);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.45), inkMat);
    arm.position.set(0, -3.1, 0);
    pivot.add(arm);

    const head = registerClickable(
      new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.2, 8), makeMat(THREE, 0xff6b9d))
    );
    head.rotation.z = Math.PI * 0.5;
    head.position.set(0, -6.2, 0);
    pivot.add(head);

    // Start resting off to the side
    pivot.rotation.z = 1.05;
    group.add(pivot);
    dyn.pivot = pivot;

    const kb = {
      active: false,
      minX: -2,
      maxX: 2,
      minY: yBase + 0.2,
      maxY: yBase + 3.0,
      minZ: zMid - 1.3,
      maxZ: zMid + 1.3,
      kx: 18,
      ky: 6.5,
      kz: 2,
    };
    knockbacks.push(kb);
    dyn.kb = kb;
  } else if (spec.type === 'pushing_wall') {
    addStandardDeck();
    surfaces.push({
      id: `trap_${index}_deck`,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minZ: zMin,
      maxZ: zMax,
      yStart: yBase,
      yEnd: yBase,
      active: true,
      friction: 1.0,
    });

    const pushSide = seedVal > 0.5 ? -1 : 1; // which side the piston sits on
    dyn.pushSide = pushSide;

    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, length - 2.6), inkMat);
    housing.position.set(pushSide * (width * 0.5 + 0.7), yBase + 1.6, zMid);
    group.add(housing);

    const piston = registerClickable(
      new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.7, length - 3.6), makeMat(THREE, 0xff9f43))
    );
    piston.position.set(pushSide * (width * 0.5 - 0.1), yBase + 1.35, zMid);
    group.add(piston);
    dyn.piston = piston;

    const kb = {
      active: false,
      minX: -width * 0.5,
      maxX: width * 0.5,
      minY: yBase,
      maxY: yBase + 2.8,
      minZ: zMid - (length - 3.6) * 0.5,
      maxZ: zMid + (length - 3.6) * 0.5,
      kx: -pushSide * 20,
      ky: 5.5,
      kz: 0,
    };
    knockbacks.push(kb);
    dyn.kb = kb;
  }

  function trigger(nowSec) {
    if (nowSec - triggerTime < def.cooldown) return false;
    triggerTime = nowSec;
    state = 'telegraph';
    return true;
  }

  function getCooldownRemaining(nowSec) {
    const rem = def.cooldown - (nowSec - triggerTime);
    return rem > 0 ? rem : 0;
  }

  function update(dt, nowSec) {
    elapsed = nowSec - triggerTime;

    // Determine state from deterministic elapsed time
    if (elapsed < 0 || elapsed >= def.cooldown) {
      state = 'idle';
    } else if (elapsed < def.telegraph) {
      state = 'telegraph';
    } else if (elapsed < def.telegraph + def.activeDuration) {
      state = 'active';
    } else {
      state = 'cooldown';
    }

    // Beacon pulse for clear visual feedback
    beaconLamp.rotation.y += dt * (state === 'active' ? 6 : 1.8);
    if (state === 'telegraph') {
      const flash = Math.sin(nowSec * 36) > 0;
      beaconLampMat.emissive.setHex(flash ? 0xff4422 : 0x441100);
    } else if (state === 'active') {
      beaconLampMat.emissive.setHex(0xff2244);
    } else if (state === 'cooldown') {
      beaconLampMat.emissive.setHex(0x050505);
    } else {
      beaconLampMat.emissive.setHex(0x112211);
    }

    const activeT = Math.max(0, Math.min(1, (elapsed - def.telegraph) / def.activeDuration));

    // Per-trap update
    if (spec.type === 'sweeping_bar') {
      if (state === 'active') {
        // Sweep rapidly forward from zMin+1.2 to zMax-1.2 and back once
        const sweep = Math.sin(activeT * Math.PI);
        const bz = zMin + 1.5 + (length - 3.0) * sweep;
        dyn.barGroup.position.z = bz;
        dyn.kb.active = true;
        dyn.kb.minZ = bz - 0.65;
        dyn.kb.maxZ = bz + 0.65;
      } else if (state === 'telegraph') {
        dyn.barGroup.position.z = zMin + 1.5 + Math.sin(nowSec * 45) * 0.25;
        dyn.kb.active = false;
      } else {
        dyn.barGroup.position.z = zMin + 1.5;
        dyn.kb.active = false;
      }
    } else if (spec.type === 'closing_gate') {
      let bottomY = yBase + 3.4; // wide open
      if (state === 'telegraph') {
        bottomY = yBase + 3.1 + Math.sin(nowSec * 40) * 0.12;
      } else if (state === 'active') {
        // First 45% of active: holds at slide gap (yBase + 1.32) so fast runners can slide through!
        // Next 40%: slams completely shut (yBase - 0.1)
        // Last 15%: opens back up
        if (activeT < 0.12) {
          const p = activeT / 0.12;
          bottomY = yBase + 3.4 - p * (3.4 - 1.32);
        } else if (activeT < 0.48) {
          bottomY = yBase + 1.32;
        } else if (activeT < 0.56) {
          const p = (activeT - 0.48) / 0.08;
          bottomY = yBase + 1.32 * (1 - p);
        } else if (activeT < 0.85) {
          bottomY = yBase - 0.05;
        } else {
          const p = (activeT - 0.85) / 0.15;
          bottomY = yBase + 3.4 * p;
        }
      }
      dyn.shutter.position.y = bottomY + 2.2;
      dyn.ceil.bottomY = bottomY;
      dyn.ceil.active = bottomY < yBase + 3.0;
    } else if (spec.type === 'spike_ceiling') {
      let bottomY = yBase + 3.6;
      if (state === 'telegraph') {
        bottomY = yBase + 3.3 + Math.sin(nowSec * 38) * 0.1;
      } else if (state === 'active') {
        // Lowers down to yBase + 1.28 (sliding runner height 0.92 clears safely; standing 1.95 dies!)
        if (activeT < 0.14) {
          const p = activeT / 0.14;
          bottomY = yBase + 3.6 - p * (3.6 - 1.28);
        } else if (activeT < 0.84) {
          bottomY = yBase + 1.28;
        } else {
          const p = (activeT - 0.84) / 0.16;
          bottomY = yBase + 1.28 + p * (3.6 - 1.28);
        }
      }
      dyn.canopy.position.y = bottomY + 1.4;
      dyn.ceil.bottomY = bottomY;
      dyn.ceil.active = bottomY < yBase + 2.2;
    } else if (spec.type === 'ice_floor') {
      const frozen = state === 'active';
      dyn.surf.isIce = frozen;
      dyn.surf.friction = frozen ? 0.06 : 1.0;
      dyn.frostOverlay.visible = frozen || state === 'telegraph';
      dyn.frostOverlay.position.y = frozen ? yBase + 0.03 : yBase - 0.02 + Math.sin(nowSec * 35) * 0.03;
      for (const cr of dyn.crystals) {
        cr.rotation.y += dt * (frozen ? 3.5 : 0.7);
      }
    } else if (spec.type === 'slippery_ramp') {
      let angle = 0;
      if (state === 'telegraph') {
        angle = Math.sin(nowSec * 40) * 0.05;
      } else if (state === 'active') {
        const env = activeT < 0.15 ? activeT / 0.15 : activeT > 0.85 ? (1 - activeT) / 0.15 : 1;
        angle = dyn.tiltSide * 0.34 * env;
      }
      dyn.pivot.rotation.z = -angle;
      dyn.surf.tiltX = -Math.tan(angle);
      dyn.surf.isIce = state === 'active';
      dyn.surf.friction = state === 'active' ? 0.12 : 0.75;
    } else if (spec.type === 'boost_ramp') {
      if (state === 'telegraph') {
        dyn.doorMesh.position.y = yBase - 0.5 + Math.sin(nowSec * 42) * 0.08;
        dyn.landingSurf.active = true;
        dyn.lethal.active = false;
      } else if (state === 'active') {
        // Drop the trapdoor AND pop up the sabotage spike row!
        dyn.doorMesh.position.y = yBase - 2.6;
        dyn.spikeBar.position.y = yBase - 0.05;
        dyn.landingSurf.active = false;
        dyn.lethal.active = true;
      } else {
        dyn.doorMesh.position.y = yBase - 0.5;
        dyn.spikeBar.position.y = yBase - 1.3;
        dyn.landingSurf.active = true;
        dyn.lethal.active = false;
      }
    } else if (spec.type === 'conveyor_platform') {
      // Continuously moves smoothly; Trapper triggers Reverse + Turbo!
      const speedMult = state === 'active' ? -2.25 : 1.0;
      dyn.phase += dt * 1.45 * speedMult;
      for (const p of dyn.platforms) {
        const prevX = p.x;
        p.x = Math.sin(dyn.phase + p.offsetPhase) * p.amplitude;
        p.mesh.position.x = p.x;
        p.surf.minX = p.x - p.platW * 0.5;
        p.surf.maxX = p.x + p.platW * 0.5;
        p.surf.vx = dt > 0.0001 ? (p.x - prevX) / dt : 0;
      }
    } else if (spec.type === 'slide_tunnel') {
      let pinch = 0;
      if (state === 'telegraph') {
        pinch = 0.15 + Math.abs(Math.sin(nowSec * 36)) * 0.12;
      } else if (state === 'active') {
        if (activeT < 0.2) pinch = activeT / 0.2;
        else if (activeT < 0.75) pinch = 1.0;
        else pinch = (1 - activeT) / 0.25;
      }
      const openX = width * 0.5 + 1.1;
      const closedX = 1.75;
      const curX = openX + (closedX - openX) * pinch;
      dyn.crusherL.position.x = -curX;
      dyn.crusherR.position.x = curX;
      dyn.lethal.active = pinch > 0.65;
    } else if (spec.type === 'falling_floor') {
      for (const tile of dyn.tiles) {
        if (!tile.willDrop) continue;
        if (state === 'telegraph') {
          tile.mesh.position.x = tile.baseX + Math.sin(nowSec * 55) * 0.16;
          tile.mesh.position.y = tile.baseY;
          tile.surf.active = true;
        } else if (state === 'active') {
          tile.mesh.position.x = tile.baseX;
          tile.mesh.position.y = Math.max(tile.baseY - 12, tile.mesh.position.y - dt * 26);
          tile.surf.active = false;
        } else {
          tile.mesh.position.x = tile.baseX;
          tile.mesh.position.y = tile.baseY;
          tile.surf.active = true;
        }
      }
    } else if (spec.type === 'swinging_hammer') {
      if (state === 'telegraph') {
        dyn.pivot.rotation.z = 1.05 + Math.sin(nowSec * 40) * 0.08;
        dyn.kb.active = false;
      } else if (state === 'active') {
        // Two brisk full sweeps across the platform
        const angle = Math.cos(activeT * Math.PI * 2) * 1.15;
        dyn.pivot.rotation.z = angle;
        const headX = Math.sin(angle) * 6.2;
        const headY = yBase + 7.6 - Math.cos(angle) * 6.2;
        dyn.kb.active = true;
        dyn.kb.minX = headX - 1.6;
        dyn.kb.maxX = headX + 1.6;
        dyn.kb.minY = headY - 1.2;
        dyn.kb.maxY = headY + 1.2;
        dyn.kb.kx = Math.sin(activeT * Math.PI * 2) >= 0 ? -18 : 18;
      } else {
        dyn.pivot.rotation.z = 1.05;
        dyn.kb.active = false;
      }
    } else if (spec.type === 'pushing_wall') {
      let push = 0;
      if (state === 'telegraph') {
        push = 0.08 + Math.abs(Math.sin(nowSec * 38)) * 0.08;
      } else if (state === 'active') {
        if (activeT < 0.22) push = activeT / 0.22;
        else if (activeT < 0.65) push = 1.0;
        else push = (1 - activeT) / 0.35;
      }
      const restX = dyn.pushSide * (width * 0.5 - 0.1);
      const extendX = -dyn.pushSide * (width * 0.35);
      const curX = restX + (extendX - restX) * push;
      dyn.piston.position.x = curX;
      dyn.kb.active = push > 0.25 && state === 'active';
      dyn.kb.minX = Math.min(restX, curX) - 0.7;
      dyn.kb.maxX = Math.max(restX, curX) + 0.7;
    }
  }

  return {
    index,
    type: spec.type,
    def,
    zMid,
    yBase,
    group,
    surfaces,
    ceilings,
    knockbacks,
    lethals,
    clickTargets,
    trigger,
    update,
    getCooldownRemaining,
    getState: () => state,
  };
}
