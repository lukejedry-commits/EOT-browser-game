import * as THREE from 'three';
import { basisFromLook, updateMoveLatch, velocityFromBasis } from '../camera/basis.js';
import { aimSnap } from '../camera/aim.js';
import { projectNdc } from '../camera/framing.js';
import { createCameraRig } from '../camera/rig.js';
import { CAMERA_ZONES, triggerZones } from '../camera/zone-data.js';
import { KEYMAP, createActionResolver, axisFromKeys } from '../config/keymap.js';
import { actionReadout } from '../ui/hud.js';
import { createHintDirector } from '../config/hints.js';
import { createSubtitleState, hushBark, requestBark, stepHint, stepSubtitles } from '../config/subtitles.js';
import { FRAMES, chargeGlow, createCombatClock, rollHasIFrame } from '../config/combat.js';
import { ANIM } from '../config/anim.js';
import { tryBreak } from '../combat/breakables.js';
import { priestPose, swingPose, weaponTip } from '../combat/pose.js';
import {
  KNOCKBACK,
  PRIEST,
  VITALS,
  hitStopFor,
} from '../config/damage.js';
import {
  BRAZIERS,
  CORAL_WALL,
  GATE_SOLVED_BURST,
  MAIN_URNS,
  OPTIONAL_URNS,
  createWallet,
  otherDropsFor,
  redOrbsForDrop,
} from '../config/economy.js';
import { LIGHTING } from '../config/lighting.js';
import { MOVEMENT } from '../config/movement.js';
import { checkpoint } from '../core/checkpoint.js';
import { t } from '../core/dialogue.js';
import { applyPourStep } from '../core/pour.js';
import { sampleGamepadStick } from '../core/input.js';
import { createAirPuff } from '../fx/puff.js';
import { createEmberCloud } from '../fx/embers.js';
import { createOrbPool } from '../fx/orbs.js';
import { createSparks } from '../fx/sparks.js';
import { createTrails } from '../fx/trails.js';
import { createGateFx } from '../fx/gate-fx.js';
import { createTone } from '../fx/tone.js';
import {
  createCharacter,
  createFixedCuboid,
  createWorld,
  readTranslation,
  stepCharacter,
  teleportBody,
} from '../physics/world.js';
import {
  ARENA_BLOCKS,
  ARENA_EXIT,
  BOUNDARY_DRESSING,
  BREAKABLES,
  CEILING_Y,
  COLONNADE_GAP,
  CRANK_AT,
  GAP,
  GATE_PUSH_SAFE,
  GATE_PUSH_ZONE,
  GATE_SLOT,
  GATE_TRAVEL,
  GATE_WALL,
  HINT_ZONES,
  IDOL_HEIGHT,
  LORE_POINT,
  RUBBLE_VISIBLE_HEIGHT,
  SAPH_HEIGHT,
  SPAWN,
  THRESHOLD_HEIGHT,
  WEDGED_OPENING,
  containsZone,
  resolveGatePush,
} from './level-data.js';
import { DOOR_HOLD_S } from '../camera/holds.js';
import {
  PATH_DOOR,
  TIDE_GATE,
  createPathDoor,
  createTideGate,
  doorPassable,
  shouldHoldDoor,
  stepPathDoor,
  stepTideGate,
} from '../puzzle/mechanisms.js';
import {
  createMotorState,
  hurtboxHeight,
  stepBodyPose,
  stepFacing,
  stepHorizontal,
  stepJump,
} from '../player/motor.js';
import { createVentState, startVent, stepVent, ventAllowsRoll, ventBlocksCombat, ventSpeedScale } from '../player/vent.js';
import { createVitals } from '../player/vitals.js';
import { createFallState, gapRespawn } from '../player/fall.js';
import { createLoot } from '../combat/loot.js';
import { judgePriestStrike, playerStrikeHits } from '../combat/exchange.js';
import {
  PRIEST_BODY,
  hurtPriest,
  priestAttackers,
  separatePriests,
  shovePriest,
  spawnPriests,
  staggerPriest,
  stepPriest,
  tryGrab,
} from '../combat/priest.js';
import { createLights, createTracker, disposeResources } from './track.js';
import { createBackdrop } from './backdrop.js';
import { createStaticBatch } from './static-batch.js';
import { createPickupView, createPriestView } from './priest-view.js';

const RADIUS = 0.35;
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

function quatX(angle) {
  return { x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) };
}

export function createRoute(R, {
  camDebug = false,
  unlockedChargeTier = 1,
  enemyCount = 0,
  startingOrbs = 0,
  godMode = false,
  priestCount = 3,
  keymap = KEYMAP,
  hints: hintsEnabled = true,
  soulsLog = false,
} = {}) {
  const world = createWorld(R);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(LIGHTING.background);
  scene.fog = new THREE.Fog(LIGHTING.background, LIGHTING.fogNear, LIGHTING.fogFar);
  const geometries = new Set();
  const materials = new Set();
  const lights = createLights(scene);
  const tracker = createTracker();
  const mats = new Map();
  const batch = createStaticBatch(scene);

  function material(color, standard = false) {
    const key = `${color}:${standard}`;
    if (mats.has(key)) return mats.get(key);
    const mat = standard
      ? new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, flatShading: true, roughness: 1 })
      : new THREE.MeshLambertMaterial({ color, flatShading: true });
    mats.set(key, mat);
    materials.add(mat);
    return mat;
  }

  function visual(w, h, d, x, y, z, color, rotX = 0) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, material(color));
    mesh.position.set(x, y, z);
    mesh.rotation.x = rotX;
    scene.add(mesh);
    geometries.add(geo);
    return mesh;
  }

  function solid(w, h, d, x, y, z, color) {
    batch.add(w, h, d, x, y, z, color);
    createFixedCuboid(R, world, { x, y, z }, { x: w / 2, y: h / 2, z: d / 2 });
  }

  function sensor(bounds, id) {
    const hx = (bounds.maxX - bounds.minX) / 2;
    const hy = (bounds.maxY - bounds.minY) / 2;
    const hz = (bounds.maxZ - bounds.minZ) / 2;
    const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(
      (bounds.minX + bounds.maxX) / 2,
      (bounds.minY + bounds.maxY) / 2,
      (bounds.minZ + bounds.maxZ) / 2,
    ));
    world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setSensor(true), body);
    return id;
  }

  // Floors and rooms. Gameplay colliders are created beside the meshes.
  solid(8, 0.4, 10, 0, -0.2, 4, 0x4e565f);
  solid(0.4, 3.2, 10, -4, 1.6, 4, 0x3c434c);
  solid(0.4, 3.2, 10, 4, 1.6, 4, 0x3c434c);
  solid(8, 3.2, 0.4, 0, 1.6, -1, 0x3c434c);
  solid(6, 0.4, 18, 0, -0.2, 17, 0x4a525b);
  solid(0.4, 3, 18, -3, 1.5, 17, 0x3c434c);
  solid(0.4, 3, 18, 3, 1.5, 17, 0x3c434c);
  solid(4, 0.25, 1.2, 0, 0.125, 14, 0x5c656e);
  // Shallow visual wedge. The old tilted box faced the player as a wall and
  // stopped him on the 0.25 m step, which is under the 0.35 m step-up.
  const rampAngle = -0.1;
  visual(3.2, 0.16, 2.2, 0, 0.12, 15.5, 0x6a737c, rampAngle);
  solid(5, 1.6, 3.2, 0, 2.1, 19.6, 0x2a3038);
  solid(16, 0.4, 6, 0, -0.2, 29, 0x465058);
  solid(16, 0.4, 7.6, 0, -0.2, 40.1, 0x465058);
  solid(28, 0.4, 18, 0, -0.2, 53, 0x4e565f);
  solid(0.6, 3, 18, -14, 1.5, 53, 0x3c434c);
  // East wall split so the arena-exit door can open a real gap.
  solid(0.6, 3, 8.2, 14, 1.5, 48.1, 0x3c434c);
  solid(0.6, 3, 7.8, 14, 1.5, 58.1, 0x3c434c);
  const ARENA_BLOCK_COLOR = {
    'past-gap-west': 0x6a737c,
    'past-gap-east': 0x5c656e,
  };
  for (const block of ARENA_BLOCKS) {
    solid(
      block.w,
      block.h,
      block.d,
      block.x,
      block.y,
      block.z,
      ARENA_BLOCK_COLOR[block.id] ?? 0x6a737c,
    );
  }
  solid(28, 0.4, 24, 0, -0.2, 74, 0x465058);
  solid(28, 0.4, 20, 0, -0.2, 96, 0x3e464e);

  // Rubble: short visual, ceiling collider so a jump cannot clear it.
  const rubbleMesh = visual(2.2, RUBBLE_VISIBLE_HEIGHT, 2.2, -5, RUBBLE_VISIBLE_HEIGHT / 2, 76, 0x5c5348);
  const rubbleGlow = visual(0.4, 0.15, 1.4, -5, RUBBLE_VISIBLE_HEIGHT + 0.05, 76, 0xff7a1a);
  const rubbleBody = createFixedCuboid(R, world, { x: -5, y: CEILING_Y / 2, z: 76 }, { x: 1.2, y: CEILING_Y / 2, z: 1.2 });
  visual(0.8, 0.05, 6, -5, 0.03, 73, 0x2a3036);

  // Idol: sloped top, not a perch. Visual and collider are separate objects.
  const idolAngle = 0.96;
  const idolMesh = visual(1.2, IDOL_HEIGHT, 2.4, -5, 0.7, 70, 0x6d675e, idolAngle);
  const idolBody = world.createRigidBody(
    R.RigidBodyDesc.fixed().setTranslation(-5, 0.7, 70).setRotation(quatX(idolAngle)),
  );
  world.createCollider(R.ColliderDesc.cuboid(0.6, IDOL_HEIGHT / 2, 1.2), idolBody);

  visual(0.4, 1.2, 0.4, 7.2, 0.6, 73, 0x8a8175);
  visual(1.1, 0.15, 1.1, 7.2, 1.25, 73, 0x8a8175);

  // Portcullis. The slab rides a fixed body whose bottom follows the crank.
  const gateMesh = visual(4.2, GATE_TRAVEL, 0.5, 0, GATE_TRAVEL / 2, 81.2, 0x2c343c);
  const gateState = createTideGate();
  let gateBody = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, CEILING_Y / 2, 81.2));
  let gateCollider = null;
  let gateBottom = -1;
  let wedged = false;

  function placeGate(bottom) {
    const minY = Math.max(0, Math.min(CEILING_Y - 0.4, bottom));
    if (gateCollider && Math.abs(minY - gateBottom) < 0.015) return;
    if (gateCollider) world.removeCollider(gateCollider, true);
    const height = Math.max(0.3, CEILING_Y - minY);
    gateBody.setTranslation({ x: 0, y: minY + height / 2, z: 81.2 }, true);
    gateCollider = world.createCollider(R.ColliderDesc.cuboid(2.1, height / 2, 0.4), gateBody);
    gateBottom = minY;
    gateMesh.scale.y = height / GATE_TRAVEL;
    gateMesh.position.y = minY + height / 2;
  }
  function syncGate() {
    const bottom = wedged ? WEDGED_OPENING : gateState.height;
    placeGate(bottom);
  }
  syncGate();

  const doorState = createPathDoor();
  const doorMesh = visual(0.5, PATH_DOOR.travelM, 2, ARENA_EXIT.x, PATH_DOOR.travelM / 2, ARENA_EXIT.z, 0x3a424c);
  const leverMesh = visual(0.12, 0.55, 0.12, ARENA_EXIT.x - 1.4, 1.1, ARENA_EXIT.z, 0xc4b8a4);
  leverMesh.name = 'arena-exit-lever';
  doorMesh.name = 'arena-exit';
  let doorBody = world.createRigidBody(
    R.RigidBodyDesc.fixed().setTranslation(ARENA_EXIT.x, PATH_DOOR.travelM / 2, ARENA_EXIT.z),
  );
  let doorCollider = world.createCollider(R.ColliderDesc.cuboid(0.25, PATH_DOOR.travelM / 2, 1), doorBody);
  createFixedCuboid(
    R,
    world,
    { x: ARENA_EXIT.x, y: (PATH_DOOR.travelM + CEILING_Y) / 2, z: ARENA_EXIT.z },
    { x: 0.3, y: (CEILING_Y - PATH_DOOR.travelM) / 2, z: 1 },
  );
  solid(3.6, 0.4, 3.2, ARENA_EXIT.x + 1.5, -0.2, ARENA_EXIT.z, 0x465058);
  for (const piece of GATE_WALL) {
    batch.add(piece.w, piece.h, piece.d, piece.x, piece.y, piece.z, piece.color);
    createFixedCuboid(
      R,
      world,
      { x: piece.x, y: piece.y, z: piece.z },
      { x: piece.w / 2, y: piece.h / 2, z: piece.d / 2 },
    );
  }
  solid(3.2, THRESHOLD_HEIGHT, 2.4, 8.2, THRESHOLD_HEIGHT / 2, 79.2, 0x5a534c);
  visual(0.35, 0.35, 0.35, LORE_POINT.x, LORE_POINT.y, LORE_POINT.z, 0xff7a1a);
  visual(0.55, 0.42, 0.48, LORE_POINT.x - 0.85, THRESHOLD_HEIGHT + 0.21, LORE_POINT.z, 0x6d675e);

  const wallet = createWallet(startingOrbs);
  const soulLines = [];
  function noteSouls(source, amount, expected) {
    const line = `${source} +${amount} expected ${expected} total ${wallet.orbs()}`;
    if (!soulsLog) return;
    console.log(`[souls] ${line}`);
    soulLines.push(line);
    if (soulLines.length > 14) soulLines.shift();
  }
  function expectedSouls(item) {
    if (item?.id === 'gate-solved') return GATE_SOLVED_BURST;
    if (typeof item?.id === 'string' && item.id.startsWith('urn-')) {
      const id = item.id.slice(4);
      const urn = [...MAIN_URNS, ...OPTIONAL_URNS].find((entry) => entry.id === id);
      return urn ? urn.value : item.value;
    }
    if (typeof item?.id === 'string' && item.id.startsWith('soul-')) return redOrbsForDrop('priest');
    return item?.value ?? 0;
  }
  const vitals = createVitals({ maxHp: wallet.maxHp(), god: godMode });
  const fall = createFallState();
  const urns = [...MAIN_URNS, ...OPTIONAL_URNS].map((urn) => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x4c433c,
      emissive: 0xff4a1a,
      emissiveIntensity: urn.id === 'C' ? 0.12 : 0.35,
      roughness: 1,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.36), mat);
    mesh.position.set(urn.x, urn.y, urn.z);
    mesh.name = `urn-${urn.id}`;
    scene.add(mesh);
    geometries.add(mesh.geometry);
    materials.add(mat);
    return { ...urn, mesh, mat, broken: false };
  });
  const braziers = BRAZIERS.map((brazier) => {
    const bowl = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 0.9), material(0x3c3834));
    const fireMat = new THREE.MeshStandardMaterial({
      color: 0xff7a1a,
      emissive: 0xff7a1a,
      emissiveIntensity: 0.9,
      roughness: 1,
      flatShading: true,
    });
    const fire = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.28), fireMat);
    bowl.position.set(brazier.x, brazier.y, brazier.z);
    fire.position.set(brazier.x, brazier.y + 0.42, brazier.z);
    bowl.name = `brazier-${brazier.id}`;
    scene.add(bowl, fire);
    geometries.add(bowl.geometry);
    geometries.add(fire.geometry);
    materials.add(fireMat);
    return { ...brazier, fire };
  });
  const coralMat = new THREE.MeshLambertMaterial({ color: 0x6e4a3a, flatShading: true });
  const coralMesh = new THREE.Mesh(new THREE.BoxGeometry(CORAL_WALL.w, CORAL_WALL.h, CORAL_WALL.d), coralMat);
  coralMesh.position.set(CORAL_WALL.x, CORAL_WALL.y, CORAL_WALL.z);
  coralMesh.name = 'coral-wall';
  scene.add(coralMesh);
  geometries.add(coralMesh.geometry);
  materials.add(coralMat);
  const coralBody = createFixedCuboid(
    R,
    world,
    { x: CORAL_WALL.x, y: CORAL_WALL.y, z: CORAL_WALL.z },
    { x: CORAL_WALL.w / 2, y: CORAL_WALL.h / 2, z: CORAL_WALL.d / 2 },
  );
  let coralBroken = false;
  let gateRewarded = false;
  const breakables = BREAKABLES.map((block) => ({ ...block, broken: false }));
  let idolSeated = false;
  let idolSlide = null;
  let crankLatch = false;
  let crankBarkArmed = true;
  let grindUntil = 0;
  let doorHoldUsed = false;
  let swingArmed = false;
  let visualPose = swingPose(null, 0, null);
  let lastNote = '';
  const trailSamples = [];

  solid(1.4, 6, 1.4, -5, 3, 94, 0x3c434c);
  solid(1.4, 6, 1.4, 5, 3, 94, 0x3c434c);
  const saph = visual(2.4, SAPH_HEIGHT, 2.2, 0, SAPH_HEIGHT / 2, 98, 0x3fbf9a);
  createFixedCuboid(R, world, { x: 0, y: SAPH_HEIGHT / 2, z: 98 }, { x: 1.2, y: SAPH_HEIGHT / 2, z: 1.1 });

  // Surf under the colonnade gap. The lips are the floors already placed;
  // the gap itself has no floor.
  const nearLip = 32;
  const farLip = 32 + COLONNADE_GAP;
  visual(1.2, 0.2, 0.8, 0, 0.2, farLip + 0.3, 0xff7a1a);
  visual(0.3, 0.3, 1.4, 0, 0.4, (nearLip + farLip) / 2, 0x6a6258);

  // Boundary stones share the static batch, so a rail is not its own draw.
  for (const piece of BOUNDARY_DRESSING) {
    batch.add(piece.w, piece.h, piece.d, piece.x, piece.y, piece.z, piece.color ?? 0x5c5348);
    if (piece.solid) {
      createFixedCuboid(
        R,
        world,
        { x: piece.x, y: piece.y, z: piece.z },
        { x: piece.w / 2, y: piece.h / 2, z: piece.d / 2 },
      );
    }
  }
  const backdrop = createBackdrop(scene, batch);
  for (const geo of backdrop.geometries) geometries.add(geo);
  for (const mat of backdrop.materials) materials.add(mat);
  const builtBatch = batch.build();
  if (builtBatch) {
    geometries.add(builtBatch.geo);
    materials.add(builtBatch.mat);
  }

  const zones = triggerZones();
  for (const zone of zones) sensor(zone.bounds, zone.id);
  sensor(GATE_PUSH_ZONE, 'gate_push');

  const dummies = [];
  const dummyCount = Number.isFinite(enemyCount) && enemyCount > 0
    ? Math.min(12, Math.floor(enemyCount))
    : 0;
  for (let i = 0; i < dummyCount; i += 1) {
    const angle = (i / dummyCount) * Math.PI * 2;
    const radius = 2.4 + (i % 3) * 1.1;
    const x = Math.cos(angle) * radius;
    const z = 52 + Math.sin(angle) * radius;
    const mesh = visual(0.6, 1.6, 0.6, x, 0.8, z, 0x3fbf9a);
    mesh.name = `dummy-${i}`;
    dummies.push({
      id: `dummy-${i}`,
      x,
      y: 0.8,
      z,
      windingUp: i === 0,
      weight: 1,
      awake: true,
    });
  }

  const priests = spawnPriests(priestCount);
  const priestActors = new Map();
  const priestLook = new R.Ball(0.32);
  const priestBodyShape = new R.Capsule(PRIEST_BODY.halfHeight, PRIEST_BODY.radius);
  const STATIC_FILTER = 6 | 8;
  for (const priest of priests) {
    priestActors.set(priest.id, createCharacter(R, world, {
      x: priest.x,
      y: priest.y,
      z: priest.z,
    }, {
      radius: PRIEST_BODY.radius,
      halfHeight: PRIEST_BODY.halfHeight,
    }));
  }
  function castClearance(origin, dir, dist) {
    const hit = world.castShape(
      { x: origin.x, y: origin.y, z: origin.z },
      IDENTITY,
      dir,
      priestLook,
      0.02,
      Math.max(0.05, dist),
      true,
      STATIC_FILTER,
    );
    if (!hit) return null;
    if (Number.isFinite(hit.time_of_impact)) return hit.time_of_impact;
    if (Number.isFinite(hit.toi)) return hit.toi;
    return null;
  }
  function slidePriest(priest, prev, dx, dz) {
    const actor = priestActors.get(priest.id);
    if (!actor) return { x: prev.x + dx, y: prev.y, z: prev.z + dz };
    actor.body.setTranslation({ x: prev.x, y: prev.y, z: prev.z }, true);
    let mx = dx;
    let mz = dz;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.03) {
      const dir = { x: dx / dist, y: 0, z: dz / dist };
      const toi = castClearance(prev, dir, dist + 0.55);
      if (toi != null && toi < dist + 0.28) {
        const left = { x: -dir.z, z: dir.x };
        const right = { x: dir.z, z: -dir.x };
        const leftToi = castClearance(prev, left, 1.6);
        const rightToi = castClearance(prev, right, 1.6);
        const leftClear = leftToi == null ? 1.6 : leftToi;
        const rightClear = rightToi == null ? 1.6 : rightToi;
        const side = leftClear >= rightClear ? left : right;
        const blend = 0.82;
        const sx = dir.x * (1 - blend) + side.x * blend;
        const sz = dir.z * (1 - blend) + side.z * blend;
        const sl = Math.hypot(sx, sz) || 1;
        mx = (sx / sl) * dist;
        mz = (sz / sl) * dist;
      }
    }
    actor.controller.computeColliderMovement(
      actor.collider,
      { x: mx, y: -0.12, z: mz },
      STATIC_FILTER,
    );
    const movement = actor.controller.computedMovement();
    let next = {
      x: prev.x + movement.x,
      y: prev.y + movement.y,
      z: prev.z + movement.z,
    };
    const hitsSolid = (point) => {
      let solid = false;
      world.intersectionsWithShape(
        point,
        IDENTITY,
        priestBodyShape,
        () => {
          solid = true;
          return false;
        },
        STATIC_FILTER,
        undefined,
        undefined,
        undefined,
        (collider) => (collider.parent()?.translation()?.y ?? 0) >= 0.15,
      );
      return solid;
    };
    for (let n = 0; n < 3 && hitsSolid(next); n += 1) {
      let best = null;
      let bestD = Infinity;
      for (let a = 0; a < 8; a += 1) {
        const ang = (a / 8) * Math.PI * 2;
        for (const dist of [0.1, 0.22, 0.38, 0.55]) {
          const sample = { x: next.x + Math.cos(ang) * dist, y: next.y, z: next.z + Math.sin(ang) * dist };
          if (hitsSolid(sample)) continue;
          if (dist < bestD) {
            bestD = dist;
            best = sample;
          }
        }
      }
      if (!best) break;
      next = best;
    }
    actor.body.setTranslation(next, true);
    actor.body.setNextKinematicTranslation?.(next);
    return next;
  }
  const priestView = priestCount > 0 ? createPriestView(scene, Math.max(priestCount, 1)) : null;
  const loot = createLoot(R, world, { gateZone: GATE_PUSH_ZONE, gateSafe: GATE_PUSH_SAFE });
  const pickupView = createPickupView(scene);
  if (priestView) {
    for (const geo of priestView.geometries) geometries.add(geo);
    for (const mat of priestView.materials) materials.add(mat);
  }
  if (pickupView) {
    for (const geo of pickupView.geometries) geometries.add(geo);
    for (const mat of pickupView.materials) materials.add(mat);
  }

  if (camDebug) {
    for (const zone of zones) {
      const box = zone.bounds;
      const geo = new THREE.BoxGeometry(box.maxX - box.minX, box.maxY - box.minY, box.maxZ - box.minZ);
      const edges = new THREE.EdgesGeometry(geo);
      const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xff7a1a }));
      line.position.set((box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2, (box.minZ + box.maxZ) / 2);
      scene.add(line);
      geometries.add(geo);
      geometries.add(edges);
    }
  }

  const actor = createCharacter(R, world, SPAWN, { radius: RADIUS, halfHeight: 0.55 });
  actor.grounded = false;
  const figure = new THREE.Group();
  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.05, 0.4), material(0xc47a4a));
  bodyMesh.position.y = 0.15;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), material(0xd8b090));
  head.position.y = 0.85;
  const glaive = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), material(0xff7a1a, true));
  const arm = new THREE.Group();
  arm.position.set(0.28, 0.42, 0.02);
  glaive.position.set(0.06, 0.22, 0.08);
  arm.add(glaive);
  figure.add(bodyMesh, head, arm);
  geometries.add(bodyMesh.geometry);
  geometries.add(head.geometry);
  geometries.add(glaive.geometry);
  figure.name = 'korrath';
  figure.frustumCulled = false;
  figure.traverse((child) => {
    child.frustumCulled = false;
  });
  scene.add(figure);
  const playerTrack = tracker.add(figure, actor.body);
  const puff = createAirPuff();
  const cloud = createEmberCloud();
  const orbs = createOrbPool();
  const sparks = createSparks();
  const trails = createTrails();
  const gateFx = createGateFx();
  const tone = createTone();
  scene.add(puff.points, cloud.points, orbs.points, sparks.points, trails.mesh, gateFx.points);
  geometries.add(puff.points.geometry);
  geometries.add(cloud.points.geometry);
  geometries.add(orbs.points.geometry);
  geometries.add(sparks.points.geometry);
  geometries.add(gateFx.points.geometry);
  for (const geo of trails.geometries) geometries.add(geo);
  materials.add(puff.points.material);
  materials.add(cloud.points.material);
  materials.add(orbs.points.material);
  materials.add(sparks.points.material);
  materials.add(gateFx.points.material);
  for (const mat of trails.materials) materials.add(mat);

  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 280);
  let cameraHold = null;
  const motor = createMotorState();
  motor.unlockedChargeTier = unlockedChargeTier === 2 || unlockedChargeTier === 3
    ? unlockedChargeTier
    : 1;
  const actions = createActionResolver(keymap, () => motor.unlockedChargeTier);
  const combat = createCombatClock(undefined, { lightCount: () => wallet.lightCount() });
  const vent = createVentState();
  let blocking = false;
  let heavyTier = 1;
  let hitStopMs = 0;
  let hitStopId = null;
  let knockMs = 0;
  let knockX = 0;
  let knockZ = 0;
  let brazierMarked = false;
  const struckPriests = new Set();
  const subtitles = createSubtitleState();
  let subtitle = { id: null, opacity: 0, light: 0 };
  let hintMoveMs = 0;
  let hintOpacity = 1;
  const hintDirector = createHintDirector({ enabled: hintsEnabled !== false });
  let hintView = { text: '', opacity: 0 };
  let hintAggroIds = [];
  let hintDamaged = false;
  let hintVented = false;
  let gateFromZ = null;
  const debugLines = [];
  const rig = createCameraRig(CAMERA_ZONES);
  rig.snap(SPAWN, true);
  let shopId = null;

  function nearestBrazier(pos) {
    let best = null;
    let bestDist = 2.2;
    for (const brazier of braziers) {
      const dist = Math.hypot(pos.x - brazier.x, pos.z - brazier.z);
      if (dist < bestDist && Math.abs(pos.y - brazier.y) < 2.4) {
        best = brazier;
        bestDist = dist;
      }
    }
    return best;
  }

  let urnLinePlayed = false;
  function shatterUrns(pos, tier) {
    for (const urn of urns) {
      if (urn.broken) continue;
      if (urn.id === 'C' && !coralBroken) continue;
      const dist = Math.hypot(pos.x - urn.x, pos.z - urn.z);
      if (dist > 1.8 || Math.abs(pos.y - urn.y) > 2.4) continue;
      urn.broken = true;
      urn.mat.emissiveIntensity = 0.05;
      urn.mesh.scale.y = 0.3;
      loot.spawn(
        { x: urn.x, y: urn.y, z: urn.z },
        { kind: 'soul', value: urn.value, id: `urn-${urn.id}` },
        pos,
      );
      orbs.burst({ x: urn.x, y: urn.y + 0.4, z: urn.z }, 'soul', 8);
      if (!urnLinePlayed) {
        urnLinePlayed = true;
        requestBark(subtitles, 'urn_break');
      }
    }
  }
  lights.setZone('cam_cell');
  let latch = null;
  let basis = basisFromLook(rig.aimShot.position, rig.aimShot.lookAt);
  let safe = { ...SPAWN };
  let simMs = 0;
  let flareMs = Infinity;
  let actionText = '';
  let disposed = false;
  const standShape = new R.Capsule(0.55, RADIUS);

  function resizeCapsule(height) {
    const half = height / 2 - RADIUS;
    if (Math.abs(half - actor.halfHeight) < 0.02) return;
    world.removeCollider(actor.collider, true);
    actor.halfHeight = half;
    actor.collider = world.createCollider(R.ColliderDesc.capsule(Math.max(0.05, half), RADIUS), actor.body);
  }

  const HEADROOM_FILTER = 8; // Rapier QueryFilterFlags.EXCLUDE_SENSORS

  function headroom(position) {
    const centerY = position.y - (actor.halfHeight + RADIUS) + 0.08 + 0.55 + RADIUS;
    const hit = world.intersectionWithShape(
      { x: position.x, y: centerY, z: position.z },
      IDENTITY,
      standShape,
      // Exclude sensors: the camera-zone volumes always overlap the player and
      // made every headroom check fail, so crouch could never stand back up.
      HEADROOM_FILTER,
      undefined,
      actor.collider,
      actor.body,
    );
    return !hit;
  }

  function applyHeight() {
    const height = hurtboxHeight(motor, MOVEMENT);
    resizeCapsule(height);
    figure.scale.y = height / MOVEMENT.standHeight;
  }

  function syncMaxHp() {
    const next = wallet.maxHp();
    const prev = vitals.maxHp();
    if (next === prev) return;
    vitals.setMaxHp(next, { grant: Math.max(0, next - prev) });
  }

  function liveAttackers() {
    return [...dummies, ...priestAttackers(priests)];
  }

  function rollInvulnerable() {
    if (motor.dodgeMs <= 0) return false;
    return rollHasIFrame(MOVEMENT.dodgeMs - motor.dodgeMs);
  }

  function placePlayer(position, facing) {
    teleportBody(actor.body, position);
    actor.vy = 0;
    actor.grounded = true;
    motor.vx = 0;
    motor.vz = 0;
    motor.vy = 0;
    motor.recoverMs = 0;
    motor.dodgeMs = 0;
    if (facing != null) motor.facing = facing;
    motor.crouching = false;
    blocking = false;
    knockMs = 0;
    applyHeight();
    tracker.snap(playerTrack);
    rig.snap(position, true);
    const zone = CAMERA_ZONES.find((item) => item.id === rig.zoneId);
    lights.setZone(zone?.light ?? rig.zoneId);
    latch = null;
    basis = basisFromLook(rig.aimShot.position, rig.aimShot.lookAt);
  }

  function applySnapshot(state) {
    const position = state?.player ?? SPAWN;
    placePlayer(position, state?.facing ?? 0);
    const savedTier = state?.player?.unlockedChargeTier;
    if (savedTier === 1 || savedTier === 2 || savedTier === 3) motor.unlockedChargeTier = savedTier;
    wedged = Boolean(state?.wedged);
    syncGate();
    if (state?.vitals) vitals.restore(state.vitals);
    else if (vitals.dead()) vitals.refill();
    syncMaxHp();
    safe = { ...position, y: position.y ?? SPAWN.y };
  }

  function capture() {
    return {
      scene: 'route',
      player: {
        ...readTranslation(actor.body),
        unlockedChargeTier: motor.unlockedChargeTier,
      },
      facing: motor.facing,
      crouching: motor.crouching,
      wedged,
      vitals: vitals.snapshot(),
    };
  }

  function restartAtCheckpoint() {
    applySnapshot(checkpoint.restore());
    requestBark(subtitles, 'bark_low_hp');
  }

  function rememberSafe(position) {
    const overGap = position.z > GAP.minZ && position.z < GAP.maxZ && Math.abs(position.x) < 4;
    if (actor.grounded && !overGap && position.y >= GAP.killY) safe = { ...position };
  }

  function finishFall(result) {
    if (result.event === 'death') {
      restartAtCheckpoint();
      return;
    }
    if (result.event === 'gap') {
      if (result.damage > 0) hintDamaged = true;
      const outcome = vitals.apply(result.damage, { source: 'fall' });
      if (outcome.died) {
        restartAtCheckpoint();
        return;
      }
      placePlayer(gapRespawn(safe));
    }
  }

  function dropPriestLoot(priest, playerPos) {
    const red = redOrbsForDrop(PRIEST.dropKind);
    const extra = otherDropsFor(PRIEST.dropKind);
    const origin = { x: priest.x, y: priest.y + 0.9, z: priest.z };
    if (red > 0) {
      loot.spawn(priest, { kind: 'soul', value: red, id: `soul-${priest.id}` }, playerPos);
      orbs.burst(origin, 'soul', 8);
    }
    if (extra.health) {
      loot.spawn(priest, { kind: 'health', value: VITALS.healthOrb, id: `hp-${priest.id}` }, playerPos);
      orbs.burst(origin, 'health', 4);
    }
    if (extra.mp) {
      loot.spawn(priest, { kind: 'mp', value: VITALS.mpOrb, id: `mp-${priest.id}` }, playerPos);
      orbs.burst(origin, 'mp', 4);
    }
  }

  function engaged(state) {
    return state === 'approach' || state === 'windup' || state === 'swing';
  }

  function stepPriests(position, dtMs, frozen) {
    const player = { x: position.x, z: position.z };
    const before = new Map();
    for (const priest of priests) {
      before.set(priest.id, { x: priest.x, y: priest.y, z: priest.z, state: priest.state });
      if (frozen && priest.id === hitStopId) continue;
      const events = stepPriest(priest, dtMs, player);
      for (const event of events) {
        if (event.type === 'drop') dropPriestLoot(priest, position);
      }
    }
    separatePriests(priests);
    for (const priest of priests) {
      const prev = before.get(priest.id);
      if (!prev) continue;
      if (frozen && priest.id === hitStopId) {
        priest.x = prev.x;
        priest.y = prev.y;
        priest.z = prev.z;
      } else {
        const next = slidePriest(priest, prev, priest.x - prev.x, priest.z - prev.z);
        priest.x = next.x;
        priest.y = next.y;
        priest.z = next.z;
      }
      if (priest.alive && engaged(priest.state) && !engaged(prev.state)) {
        hintAggroIds.push(priest.id);
      }
    }
  }

  function publishHints(position, dtMs) {
    hintView = hintDirector.step(dtMs, {
      aggroIds: hintAggroIds,
      damaged: hintDamaged,
      vented: hintVented,
      zone: HINT_ZONES.find((zone) => containsZone(zone, position)) ?? null,
      chargeTier: motor.unlockedChargeTier,
      blocked: shopId != null
        || subtitles.qte === true
        || rig.angelHoldActive
        || rig.cameraHoldActive
        || rig.gateIntroActive
        || Boolean(subtitle.id && subtitle.opacity > 0.02),
    });
    hintAggroIds = [];
    hintDamaged = false;
    hintVented = false;
  }

  function strikeOrigin(position) {
    const lunge = visualPose.lunge || 0;
    return {
      x: position.x + Math.sin(motor.facing) * lunge,
      y: position.y + 1.05,
      z: position.z + Math.cos(motor.facing) * lunge,
    };
  }

  function applyBreaks(origin) {
    if (combat.moveId() !== 'heavy' || !combat.hitActive()) return;
    const hit = {
      moveId: 'heavy',
      tier: heavyTier,
      active: true,
      x: origin.x,
      z: origin.z,
      facing: motor.facing,
    };
    for (const block of breakables) {
      if (!tryBreak(block, hit)) continue;
      sparks.play({ x: block.x, y: 1.1, z: block.z });
      puff.play({ x: block.x, y: 0.5, z: block.z });
      if (block.id === 'rubble') {
        rubbleMesh.visible = false;
        rubbleGlow.visible = false;
        world.removeRigidBody(rubbleBody);
      } else if (block.id === 'coral') {
        coralBroken = true;
        coralMesh.visible = false;
        world.removeRigidBody(coralBody);
      }
    }
  }

  function resolvePlayerHits(position) {
    if (!combat.hitActive() || vitals.dead()) return;
    const origin = strikeOrigin(position);
    applyBreaks(origin);
    const hits = playerStrikeHits(origin, motor.facing, combat.moveId(), priests, struckPriests, heavyTier);
    for (const hit of hits) {
      const priest = priests.find((item) => item.id === hit.id);
      if (!priest) continue;
      const result = hurtPriest(priest, hit.damage);
      vitals.gainMp(hit.moveId === 'heavy' ? VITALS.heavyMp : VITALS.lightMp);
      shovePriest(priest, priest.x - position.x, priest.z - position.z, hit.knockback);
      sparks.play({
        x: (origin.x + priest.x) * 0.5,
        y: 1.15,
        z: (origin.z + priest.z) * 0.5,
      });
      hitStopMs = hitStopFor(hit.moveId);
      hitStopId = priest.id;
      if (result.killed && hit.moveId === 'heavy') requestBark(subtitles, 'bark_heavy_kill');
    }
  }

  function resolvePriestHits(position) {
    if (vitals.dead() || fall.busy()) return;
    for (const priest of priests) {
      const verdict = judgePriestStrike(priest, position, {
        god: godMode,
        iFrame: vitals.iFrame() || rollInvulnerable(),
        parrying: combat.moveId() === 'parry' && combat.phase() === 'active',
        blocking,
        facing: motor.facing,
      });
      if (verdict === 'miss') continue;
      priest.struck = true;
      if (verdict === 'parry') {
        staggerPriest(priest);
        vitals.gainMp(VITALS.parryMp);
        hitStopMs = hitStopFor('light');
        hitStopId = priest.id;
        continue;
      }
      if (verdict !== 'hit') continue;
      hintDamaged = true;
      const outcome = vitals.apply(PRIEST.swingDamage, { source: 'hit' });
      crankLatch = true;
      sparks.play({
        x: (position.x + priest.x) * 0.5,
        y: position.y + 0.4,
        z: (position.z + priest.z) * 0.5,
      });
      const dx = position.x - priest.x;
      const dz = position.z - priest.z;
      const len = Math.hypot(dx, dz) || 1;
      knockX = (dx / len) * KNOCKBACK.priest;
      knockZ = (dz / len) * KNOCKBACK.priest;
      knockMs = KNOCKBACK.decayMs;
      motor.recoverMs = Math.max(motor.recoverMs, VITALS.hitStunMs);
      actions.cancelFromHit();
      hitStopMs = hitStopFor('light');
      hitStopId = priest.id;
      requestBark(subtitles, 'bark_hurt');
      if (vitals.takeLowBark() || outcome.died) requestBark(subtitles, 'bark_low_hp');
      if (outcome.died) fall.forceDeath();
    }
  }

  function lootSnapshot(item) {
    return {
      id: item.id,
      kind: item.kind,
      value: item.value,
      x: item.x,
      y: item.y,
      z: item.z,
      phase: item.phase,
      home: { x: item.home.x, y: item.home.y, z: item.home.z },
      blocked: loot.blocked(item),
      gate: loot.inGate(item),
    };
  }

  let shownGround = 0;
  function stepLoot(position, dtMs, canCollect) {
    const gained = loot.step(dtMs, position, { alive: canCollect });
    for (const item of gained) {
      if (item.kind === 'soul') {
        wallet.grant(item.value);
        noteSouls(item.id || 'soul', item.value, expectedSouls(item));
        flareMs = 0;
      } else if (item.kind === 'health') {
        vitals.heal(item.value);
      } else {
        vitals.gainMp(item.value);
      }
    }
    const souls = [];
    const ground = [];
    for (const item of loot.list()) {
      if (item.kind === 'soul') {
        const bob = item.phase === 'magnet' ? 0 : Math.sin(simMs * 0.006 + item.bob) * 0.05;
        souls.push({ x: item.x, y: item.y + bob, z: item.z });
      } else {
        ground.push(item);
      }
    }
    shownGround = ground.length;
    orbs.follow(souls);
    orbs.step(dtMs);
    priestView?.sync(priests);
    pickupView?.sync(ground, simMs);
  }

  checkpoint.save(capture());

  return {
    name: 'route',
    scene,
    camera,
    world,
    get actionText() { return actionText; },
    chargeLevel() { return actions.charge01(); },
    get cameraName() { return rig.zoneId; },
    get cameraHoldActive() { return rig.cameraHoldActive; },
    get puzzleHintsArmed() { return rig.puzzleHintsArmed; },
    get gateIntroActive() { return rig.gateIntroActive; },
    get locksMovement() { return false; },
    get unlockedChargeTier() { return motor.unlockedChargeTier; },
    get wedged() { return wedged; },
    get prompt() {
      if (subtitle.id) return t(subtitle.id);
      const pos = readTranslation(actor.body);
      if (!shopId && nearestBrazier(pos)) return t('brazier_prompt');
      if (wedged && pos.z > 79 && pos.z < 83 && Math.abs(pos.x) < 2.4) return 'Crouch';
      if (!wedged && Math.hypot(pos.x - CRANK_AT.x, pos.z - CRANK_AT.z) < CRANK_AT.reach) return 'Hold F';
      const lore = Math.hypot(pos.x - LORE_POINT.x, pos.z - LORE_POINT.z);
      if (lore < 1.6 && pos.y > 1.6) return t('lore_dagon_hands');
      return '';
    },
    get subtitleOpacity() { return subtitle.opacity; },
    get hintOpacity() { return hintOpacity; },
    get contextHint() { return hintView; },
    get debugLines() { return debugLines; },
    attackers() { return liveAttackers(); },
    hudState() {
      return {
        visible: true,
        hp: vitals.hp(),
        maxHp: vitals.maxHp(),
        mp: vitals.mp(),
        maxMp: vitals.maxMp(),
        souls: wallet.orbs(),
        soulLabel: t('orb_hud_label'),
        fade: fall.fade(),
        low: vitals.lowHp(),
      };
    },
    vitals() {
      return { hp: vitals.hp(), maxHp: vitals.maxHp(), mp: vitals.mp(), dead: vitals.dead() };
    },
    get shopId() { return shopId; },
    orbs() { return wallet.orbs(); },
    shopState() {
      const snap = wallet.snapshot();
      return {
        id: shopId,
        orbs: snap.orbs,
        owned: snap.owned,
        poured: snap.poured,
        tier: wallet.chargeTier(),
        hp: wallet.maxHp(),
        wrath: wallet.wrathCost(),
      };
    },
    openShop(id = 'B1') { shopId = id || 'B1'; },
    closeShop() { shopId = null; },
    /**
     * One frame of the Soul pour. Partial amounts stay on the wallet, so
     * closing the menu or dying does not give them back.
     */
    pour(id, progress, direction, dtMs) {
      const result = applyPourStep(wallet, id, progress, direction, dtMs);
      if (result.done) {
        syncMaxHp();
        motor.unlockedChargeTier = Math.max(motor.unlockedChargeTier, wallet.chargeTier());
        const brazier = braziers.find((item) => item.id === shopId);
        if (brazier) lights.flareBrazier(brazier.light);
        if (Math.random() < 0.4) {
          requestBark(subtitles, 'brazier_bought');
          result.bark = 'brazier_bought';
        }
      }
      return result;
    },
    tickShop(dtMs) { lights.step(dtMs, 0); },
    purchase(id) {
      const bought = wallet.buy(id);
      if (!bought) return false;
      syncMaxHp();
      motor.unlockedChargeTier = Math.max(motor.unlockedChargeTier, wallet.chargeTier());
      const brazier = braziers.find((item) => item.id === shopId);
      if (brazier) lights.flareBrazier(brazier.light);
      return true;
    },
    grantDrop(kind) {
      const red = redOrbsForDrop(kind);
      if (red > 0) {
        wallet.grant(red);
        orbs.burst(readTranslation(actor.body), 'soul', 4);
      } else if (kind === 'priest-respawn' || kind === 'priest-summon') {
        orbs.burst(readTranslation(actor.body), 'health', 3);
        orbs.burst(readTranslation(actor.body), 'mp', 3);
      }
      return red;
    },
    step(dtMs, ctx) {
      simMs += dtMs;
      subtitle = stepSubtitles(subtitles, dtMs);
      if (fall.mode() !== 'play') {
        const result = fall.step(dtMs, vitals.hp(), godMode);
        if (result.event) finishFall(result);
        if (fall.busy()) {
          const fallen = readTranslation(actor.body);
          stepLoot(fallen, dtMs, false);
          publishHints(fallen, dtMs);
          return 0;
        }
      }
      syncMaxHp();
      const frozen = hitStopMs > 0;
      if (frozen) hitStopMs = Math.max(0, hitStopMs - dtMs);
      stepVent(vent, dtMs);
      const moving = Math.hypot(motor.vx, motor.vz) > 0.45;
      const hintState = stepHint(hintMoveMs, moving, dtMs);
      hintMoveMs = hintState.moveMs;
      hintOpacity = hintState.opacity;
      puff.setQuality(ctx.settings.quality);
      const resolved = actions.push(ctx.events ?? [], simMs);
      const ventEvent = resolved.find((item) => item.type === 'emberVent');
      if (ventEvent && startVent(vent, ventEvent.tier)) {
        hintVented = true;
        debugLines.push(`emberVent tier=${ventEvent.tier} duration=${ventEvent.duration}`);
        if (debugLines.length > 6) debugLines.shift();
        if (ventEvent.tier >= 2) requestBark(subtitles, 'bark_ember_vent');
        cloud.playVent(readTranslation(actor.body));
      }
      const locked = ventBlocksCombat(vent);
      const jumpEdge = resolved.some((item) => item.action === 'jump');
      const dodge = resolved.some((item) => item.action === 'dodge') && ventAllowsRoll(vent);
      const heavy = resolved.find((item) => item.action === 'heavy');
      const attack = !locked && resolved.some((item) => item.action === 'light' || item.action === 'heavy' || item.action === 'wrath');
      const block = !locked && resolved.some((item) => item.action === 'block' || item.action === 'parry');
      if (resolved.some((item) => item.action === 'block')) blocking = true;
      if (resolved.some((item) => item.action === 'blockEnd' || item.action === 'parry')) blocking = false;
      if (!locked && resolved.some((item) => item.action === 'light')) {
        struckPriests.clear();
        combat.startLight();
        shatterUrns(readTranslation(actor.body), 1);
      }
      if (heavy && (locked || vitals.dead())) {
        lastNote = vitals.dead() ? 'heavy rejected: dead' : 'heavy rejected: vent';
        debugLines.push(lastNote);
        if (debugLines.length > 6) debugLines.shift();
      } else if (heavy) {
        lastNote = `heavy ok tier=${heavy.tier} charge=${Math.round(heavy.chargeMs)} via=${heavy.via || 'mouse'}`;
        debugLines.push(lastNote);
        if (debugLines.length > 6) debugLines.shift();
        struckPriests.clear();
        heavyTier = heavy.tier ?? 1;
        combat.startHeavy((heavy.chargeMs ?? 0) > 0);
        swingArmed = true;
        shatterUrns(readTranslation(actor.body), heavy.tier ?? 1);
      }
      if (!locked && resolved.some((item) => item.action === 'parry')) combat.startParry();
      if (!locked && resolved.some((item) => item.action === 'interact')) combat.startGrab();
      const label = actionReadout(resolved, { moveId: combat.moveId() });
      if (label) actionText = label;
      if (!frozen) combat.step(dtMs);
      if (swingArmed && combat.phase() === 'active') {
        swingArmed = false;
        flareMs = 0;
        tone.whoosh();
      }
      const moveId = combat.moveId();
      const frames = moveId === 'heavy'
        ? FRAMES.heavy
        : FRAMES.light.find((item) => item.id === moveId) ?? null;
      visualPose = swingPose(moveId, combat.elapsed(), frames, { tier: heavyTier });
      const toggle = resolved.some((item) => item.action === 'crouch');
      const interact = resolved.some((item) => item.action === 'interact');

      let axes = axisFromKeys(ctx.input);
      if (ctx.settings.inputDevice === 'gamepad') {
        const stick = sampleGamepadStick();
        if (stick) {
          axes = { fwd: -stick.y, strafe: stick.x };
        }
      }

      const position = readTranslation(actor.body);
      const stepped = rig.step({
        player: position,
        grounded: Boolean(actor.grounded),
        dt: dtMs / 1000,
        enemies: liveAttackers(),
        aspect: camera.aspect || 16 / 9,
      });
      if (stepped.cut) {
        const zone = CAMERA_ZONES.find((item) => item.id === rig.zoneId);
        lights.setZone(zone?.light ?? rig.zoneId);
      }
      const pose = rig.shown;

      const previousBasis = basis;
      const nextBasis = basisFromLook(rig.aimShot.position, rig.aimShot.lookAt);
      const latched = updateMoveLatch(latch, previousBasis, nextBasis, axes, stepped.cut);
      latch = latched.latch;
      basis = latched.basis;

      const room = headroom(position);
      const poseIntent = stepBodyPose(motor, {
        toggle, attack, block, dodge: dodge && motor.grounded, jump: jumpEdge, headroom: room,
      }, dtMs);
      applyHeight();
      if ((attack) && motor.grounded) {
        const wish = { x: Math.sin(motor.facing), z: Math.cos(motor.facing) };
        const fov = ((pose.fov ?? 50) * Math.PI) / 180;
        const visible = liveAttackers().map((enemy) => {
          const projected = projectNdc(pose.position, pose.lookAt, fov, camera.aspect || 16 / 9, enemy);
          const onscreen = !projected.behind
            && Math.abs(projected.ndcX) <= 1
            && Math.abs(projected.ndcY) <= 1;
          return { ...enemy, onscreen };
        });
        motor.facing = aimSnap(motor.facing, position, visible, wish);
      }

      const speedBasis = ctx.wish
        ? { x: ctx.wish.x, z: ctx.wish.z }
        : velocityFromBasis(basis, axes, 1);
      const dodgeBefore = motor.dodgeMs;
      const recoverBefore = motor.recoverMs;
      stepHorizontal(motor, speedBasis.x, speedBasis.z, dtMs, MOVEMENT, actions.speedScale() * ventSpeedScale(vent));
      if (!frozen && knockMs > 0) {
        const scale = knockMs / KNOCKBACK.decayMs;
        motor.vx += knockX * scale;
        motor.vz += knockZ * scale;
        knockMs = Math.max(0, knockMs - dtMs);
      }
      const glow = chargeGlow(actions.charge01());
      glaive.material.color.setHex(glow);
      glaive.material.emissive.setHex(glow);
      stepFacing(motor, speedBasis.x, speedBasis.z, dtMs);
      const jumpEvents = stepJump(motor, {
        grounded: actor.grounded,
        jumpEdge: poseIntent.jump,
        posY: position.y,
        position,
        timeMs: simMs,
      }, dtMs);
      for (const jumpEvent of jumpEvents) {
        if (jumpEvent.type === 'airJump') {
          puff.play(position);
          combat.startAirKick();
          flareMs = 0;
        }
      }

      if (frozen) {
        if (!dodge) motor.dodgeMs = dodgeBefore;
        motor.recoverMs = recoverBefore;
        motor.vx = 0;
        motor.vz = 0;
        motor.vy = 0;
      }

      if (motor.vy > 0) actor.controller.disableSnapToGround();
      else actor.controller.enableSnapToGround(0.28);
      if (actor.grounded && motor.vy <= 0) actor.controller.enableAutostep(MOVEMENT.stepUp, 0.2, true);
      else actor.controller.disableAutostep();

      const t0 = performance.now();
      // The motor owns vertical speed (jump, double jump, gravity). Hand it to the
      // capsule every step, then read back what the controller allowed.
      actor.vy = motor.vy;
      stepCharacter(actor, motor.vx, motor.vz, dtMs / 1000, { integrateGravity: false });
      motor.vy = actor.vy;
      world.step();
      const stepMs = performance.now() - t0;
      tracker.snapshot();

      const landed = readTranslation(actor.body);
      const pushed = resolveGatePush({
        wedged,
        position: landed,
        bottom: wedged ? WEDGED_OPENING : gateState.height,
        headY: landed.y + actor.halfHeight + actor.radius,
        standHeight: MOVEMENT.standHeight,
        radius: actor.radius,
        fromZ: gateFromZ ?? landed.z,
      });
      if (pushed.shoved) {
        teleportBody(actor.body, pushed.position);
        tracker.snap(playerTrack);
        landed.x = pushed.position.x;
        landed.y = pushed.position.y;
        landed.z = pushed.position.z;
      } else {
        gateFromZ = landed.z;
      }
      rememberSafe(landed);
      stepPriests(landed, dtMs, frozen);
      resolvePlayerHits(landed);
      resolvePriestHits(landed);
      fall.note(landed);
      const b1 = braziers.find((item) => item.id === 'B1');
      if (!brazierMarked && b1 && actor.grounded && !vitals.dead() && !fall.busy()) {
        if (Math.hypot(landed.x - b1.x, landed.z - b1.z) < 2.4) {
          brazierMarked = true;
          checkpoint.save(capture());
        }
      }
      if (interact) {
        const grabbed = priests.find((priest) => priest.alive
          && Math.hypot(priest.x - landed.x, priest.z - landed.z) < 1.6);
        if (grabbed) tryGrab(grabbed);
        const brazier = nearestBrazier(landed);
        if (brazier) shopId = brazier.id;
        const nearSlot = Math.hypot(landed.x - GATE_SLOT.x, landed.z - GATE_SLOT.z) < GATE_SLOT.reach;
        if (!idolSeated && nearSlot && gateState.height >= TIDE_GATE.idolHeightM) {
          idolSeated = true;
          idolSlide = 0;
        }
      }
      const heldF = Boolean(ctx.input?.isDown?.('KeyF'));
      if (!heldF) crankLatch = false;
      const nearCrank = Math.hypot(landed.x - CRANK_AT.x, landed.z - CRANK_AT.z) < CRANK_AT.reach;
      const underGate = Math.abs(landed.x) < 2.2 && Math.abs(landed.z - 81.2) < 0.75;
      const obstructY = underGate && !gateState.wedged
        ? landed.y + actor.halfHeight + actor.radius + 0.08
        : null;
      const gateEvents = stepTideGate(gateState, dtMs / 1000, {
        cranking: heldF && nearCrank && !crankLatch && !vitals.dead() && !gateState.wedged,
        seat: idolSeated,
        obstructY,
      });
      wedged = gateState.wedged;
      for (const event of gateEvents) {
        const at = { x: 0, y: Math.max(0.4, gateState.height), z: 81.2 };
        if (event.type === 'click') {
          gateFx.grit(at);
          tone.click();
          if (event.turn === 1 && crankBarkArmed) {
            crankBarkArmed = false;
            requestBark(subtitles, 'bark_gate_crank');
          }
        } else if (event.type === 'clunk') {
          gateFx.dust(at);
          puff.play(at);
          tone.clunk();
        } else if (event.type === 'release') {
          tone.clatter();
        } else if (event.type === 'wedge') {
          gateFx.dust({ x: 0, y: WEDGED_OPENING, z: 81.2 });
          puff.play({ x: 0, y: 0.4, z: 81.2 });
          tone.grind();
          grindUntil = simMs + 450;
          hushBark(subtitles, PATH_DOOR.wedgeSilenceMs);
          if (!gateRewarded) {
            gateRewarded = true;
            wallet.grant(GATE_SOLVED_BURST);
            noteSouls('gate-solved', GATE_SOLVED_BURST, GATE_SOLVED_BURST);
            orbs.burst(landed, 'soul', 8);
          }
        }
      }
      if (gateState.height <= 0.02) crankBarkArmed = true;
      gateFx.setSheeting(gateState.mode === 'raising' && gateState.height > 0.12, {
        x: 0,
        y: gateState.height,
        z: 81.2,
      });
      syncGate();
      if (idolSlide != null) {
        idolSlide = Math.min(1, idolSlide + dtMs / 400);
        const x = -5 + (GATE_SLOT.x + 5) * idolSlide;
        const z = 70 + (GATE_SLOT.z - 70) * idolSlide;
        idolMesh.position.set(x, 0.7, z);
        idolBody.setTranslation({ x, y: 0.7, z }, true);
        if (idolSlide >= 1) idolSlide = null;
      }
      const nearLever = Math.hypot(landed.x - (ARENA_EXIT.x - 1.4), landed.z - ARENA_EXIT.z) < ARENA_EXIT.reach;
      const doorEvents = stepPathDoor(doorState, dtMs / 1000, {
        pull: interact && nearLever,
        playerInside: Math.abs(landed.x - ARENA_EXIT.x) < 0.9 && Math.abs(landed.z - ARENA_EXIT.z) < 1.15,
      });
      const doorLift = doorState.open * PATH_DOOR.travelM;
      doorMesh.position.y = PATH_DOOR.travelM / 2 + doorLift;
      doorBody.setTranslation({ x: ARENA_EXIT.x, y: PATH_DOOR.travelM / 2 + doorLift, z: ARENA_EXIT.z }, true);
      leverMesh.rotation.z = -Math.min(1, doorState.leverU) * 1.15;
      for (const event of doorEvents) {
        if (event.type === 'clunk' || event.type === 'open') {
          tone.clunk();
          gateFx.dust({ x: ARENA_EXIT.x, y: 1.6, z: ARENA_EXIT.z });
          puff.play({ x: ARENA_EXIT.x, y: 0.4, z: ARENA_EXIT.z });
        } else if (event.type === 'lever' && !doorHoldUsed) {
          const engaged = priests.some((priest) => priest.alive
            && priest.state !== 'idle' && priest.state !== 'death' && priest.state !== 'hit');
          const shot = rig.shown;
          let offscreen = true;
          if (shot) {
            const fov = ((shot.fov ?? 50) * Math.PI) / 180;
            const projected = projectNdc(
              shot.position,
              shot.lookAt,
              fov,
              camera.aspect || 16 / 9,
              { x: ARENA_EXIT.x, y: 1.4, z: ARENA_EXIT.z },
            );
            offscreen = projected.behind || Math.abs(projected.ndcX) > 1 || Math.abs(projected.ndcY) > 1;
          }
          if (shouldHoldDoor({ offscreen, enemiesEngaged: engaged })) {
            doorHoldUsed = true;
            const mid = {
              x: (landed.x + ARENA_EXIT.x) / 2,
              y: 1.3,
              z: (landed.z + ARENA_EXIT.z) / 2,
            };
            rig.beginPropHold({
              position: { x: mid.x - 3.5, y: mid.y + 3, z: mid.z - 3.5 },
              lookAt: mid,
              fov: 48,
            }, DOOR_HOLD_S);
          }
        }
      }
      if (doorState.phase === 'opening') {
        const tick = Math.floor(simMs / 200);
        const prev = Math.floor((simMs - dtMs) / 200);
        if (tick !== prev) gateFx.dust({ x: ARENA_EXIT.x, y: 2.1, z: ARENA_EXIT.z });
        tone.grind();
        grindUntil = simMs + 90;
      }
      if (grindUntil > 0 && simMs >= grindUntil) {
        tone.silence();
        grindUntil = 0;
      }
      const urnC = urns.find((urn) => urn.id === 'C');
      if (urnC && !urnC.broken) {
        const near = Math.hypot(landed.x - urnC.x, landed.z - urnC.z) < 3.5;
        const held = near ? actions.chargeTier() : 0;
        const stepLight = held <= 1 ? 0.18 : held === 2 ? 0.55 : 1;
        const pulse = held >= 3 ? 0.75 + 0.25 * Math.sin(simMs * 0.012) : 1;
        urnC.mat.emissiveIntensity = stepLight * pulse;
      }
      stepLoot(landed, dtMs, !vitals.dead());
      if (flareMs <= 500) flareMs += dtMs;
      const flare = flareMs < 150 ? 2 : flareMs < 350 ? 2 - (flareMs - 150) / 200 : 1;
      glaive.material.emissiveIntensity = 0.55 * flare * (vent.active ? 0.5 : 1);
      lights.step(dtMs, subtitle.light);
      backdrop.step(dtMs, ctx.settings?.quality);
      lights.setStorm(backdrop.flash);
      puff.step(dtMs);
      cloud.setOrigin(position);
      cloud.setMotes(actions.charging() ? Math.max(actions.charge01(), 0.15) : 0);
      cloud.step(dtMs);
      trailSamples.length = 0;
      if (visualPose.trail) {
        const tip = weaponTip(landed, motor.facing, visualPose);
        for (let i = 0; i < ANIM.trail.ghosts; i += 1) {
          const back = i * ANIM.trail.spacing;
          trailSamples.push({
            x: tip.x - Math.sin(motor.facing) * back,
            y: tip.y,
            z: tip.z - Math.cos(motor.facing) * back,
            facing: motor.facing,
            color: ANIM.colors.glaive,
            scale: 1 - i * 0.22,
          });
        }
      }
      for (const priest of priests) {
        if (trailSamples.length >= 16) break;
        const pose = priestPose(priest, PRIEST);
        if (!pose.trail) continue;
        const reach = 0.35 + Math.max(0, Math.sin(pose.armPitch)) * 0.45;
        trailSamples.push({
          x: priest.x + Math.sin(priest.facing) * reach,
          y: 1.2,
          z: priest.z + Math.cos(priest.facing) * reach,
          facing: priest.facing,
          color: ANIM.colors.priest,
          scale: 0.75,
        });
      }
      trails.sync(trailSamples);
      arm.rotation.x = visualPose.armPitch;
      arm.rotation.z = visualPose.armRoll;
      bodyMesh.rotation.x = visualPose.lean;
      head.rotation.x = -visualPose.lean * 0.4;
      figure.rotation.y = motor.facing;
      sparks.step(dtMs);
      gateFx.step(dtMs);
      publishHints(landed, dtMs);
      return stepMs;
    },
    present(alpha, frameDtMs, paused) {
      if (paused) return;
      tracker.apply(alpha);
      const face = figure.rotation.y;
      figure.position.x += Math.sin(face) * visualPose.lunge;
      figure.position.z += Math.cos(face) * visualPose.lunge;
      const shot = cameraHold || rig.shown;
      if (!shot) return;
      camera.position.set(shot.position.x, shot.position.y, shot.position.z);
      camera.lookAt(shot.lookAt.x, shot.lookAt.y, shot.lookAt.z);
      camera.fov = shot.fov ?? 50;
      camera.updateProjectionMatrix();
      lights.aim(camera.position, figure.position);
    },
    edgeMarkers() {
      return rig.markers;
    },
    captureState() {
      return capture();
    },
    restoreState(state) {
      applySnapshot(state);
    },
    debugSpawnDrop(origin, spec = {}) {
      const hint = readTranslation(actor.body);
      const id = spec.id ?? 'drop';
      const spawned = [];
      if (spec.soul) {
        spawned.push(loot.spawn(origin, { kind: 'soul', value: spec.soul, id: `${id}-soul` }, hint));
      }
      if (spec.health) {
        spawned.push(loot.spawn(origin, { kind: 'health', value: VITALS.healthOrb, id: `${id}-health` }, hint));
      }
      if (spec.mp) {
        spawned.push(loot.spawn(origin, { kind: 'mp', value: VITALS.mpOrb, id: `${id}-mp` }, hint));
      }
      return spawned.map(lootSnapshot);
    },
    debugLoot() {
      return loot.list().map(lootSnapshot);
    },
    debugMovePriest(index, position) {
      const priest = priests[index];
      if (!priest || !position) return false;
      priest.x = position.x;
      priest.y = position.y ?? priest.y;
      priest.z = position.z;
      priest.kx = 0;
      priest.kz = 0;
      priest.knockMs = 0;
      const actor = priestActors.get(priest.id);
      actor?.body.setTranslation({ x: priest.x, y: priest.y, z: priest.z }, true);
      return true;
    },
    debugPriests() {
      return priests.map((priest) => ({
        id: priest.id,
        x: priest.x,
        y: priest.y,
        z: priest.z,
        hp: priest.hp,
        alive: priest.alive,
        state: priest.state,
        dropped: priest.dropped,
      }));
    },
    debugKillPriest(index) {
      const priest = priests[index];
      if (!priest?.alive) return false;
      return hurtPriest(priest, priest.hp).killed;
    },
    debugResetPriest(index, position) {
      const priest = priests[index];
      if (!priest || !position) return false;
      priest.x = position.x;
      priest.y = position.y ?? 0.9;
      priest.z = position.z;
      priest.hp = priest.maxHp;
      priest.alive = true;
      priest.state = 'idle';
      priest.phase = 'idle';
      priest.timer = 0;
      priest.dropped = false;
      priest.lootSent = false;
      priest.windingUp = false;
      priest.knockMs = 0;
      priest.kx = 0;
      priest.kz = 0;
      const actor = priestActors.get(priest.id);
      actor?.body.setTranslation({ x: priest.x, y: priest.y, z: priest.z }, true);
      return true;
    },
    debugHint() {
      return { ...hintView };
    },
    debugUrns() {
      return urns.map((urn) => ({
        id: urn.id,
        broken: urn.broken,
        value: urn.value,
        x: urn.x,
        y: urn.y,
        z: urn.z,
        mesh: Boolean(urn.mesh),
      }));
    },
    soulLog() {
      return soulLines.slice();
    },
    debugDrops() {
      const list = loot.list();
      return {
        souls: list.filter((item) => item.kind === 'soul').length,
        health: list.filter((item) => item.kind === 'health').length,
        mp: list.filter((item) => item.kind === 'mp').length,
        shards: orbs.liveCount('soul'),
        healthSprites: orbs.liveCount('health'),
        mpSprites: orbs.liveCount('mp'),
        ground: shownGround,
      };
    },
    debugDressing() {
      let draws = 0;
      scene.traverse((obj) => {
        if (obj.isMesh || obj.isPoints || obj.isLineSegments) draws += 1;
      });
      const skyline = scene.getObjectByName('ashdod-skyline');
      const smoke = scene.getObjectByName('ashdod-smoke');
      return {
        draws,
        backdropDraws: backdrop.draws,
        staticBatch: builtBatch?.count ?? 0,
        skyline: Boolean(skyline?.visible),
        smoke: Boolean(smoke?.visible),
      };
    },
    holdCamera(position, lookAt, fov = 50) {
      cameraHold = position && lookAt ? { position, lookAt, fov } : null;
    },
    place(position, facing) {
      teleportBody(actor.body, position);
      actor.vy = 0;
      motor.vy = 0;
      motor.vx = 0;
      motor.vz = 0;
      actor.grounded = true;
      motor.crouching = false;
      motor.dodgeMs = 0;
      if (facing != null) motor.facing = facing;
      applyHeight();
      tracker.snap(playerTrack);
      rig.snap(position, true);
      const zone = CAMERA_ZONES.find((item) => item.id === rig.zoneId);
      lights.setZone(zone?.light ?? rig.zoneId);
      latch = null;
      basis = basisFromLook(rig.aimShot.position, rig.aimShot.lookAt);
    },
    debugFight() {
      return {
        moveId: combat.moveId(),
        phase: combat.phase(),
        elapsed: combat.elapsed(),
        charging: actions.charging(),
        charge01: actions.charge01(),
        action: actionText,
        lastNote,
        gate: gateState.height,
        wedged: gateState.wedged,
        gateMode: gateState.mode,
        doorOpen: doorState.open,
        doorPhase: doorState.phase,
        doorPassable: doorPassable(doorState),
        propHold: rig.propHoldActive,
        rubble: breakables.some((block) => block.id === 'rubble' && block.broken),
        coral: breakables.some((block) => block.id === 'coral' && block.broken),
        priests: priests.map((priest) => ({
          id: priest.id,
          hp: priest.hp,
          state: priest.state,
          phase: priest.phase,
          windingUp: priest.windingUp,
        })),
        bark: subtitles.barkId,
        hush: subtitles.hushMs,
        swingFlash: flareMs < 500,
      };
    },
    setDimmed: lights.setDimmed,
    dispose() {
      if (disposed) return;
      disposed = true;
      disposeResources(geometries, materials);
      world.free();
    },
  };
}
