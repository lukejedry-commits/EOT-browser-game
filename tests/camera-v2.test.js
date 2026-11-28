import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { aimSnap } from '../src/camera/aim.js';
import { frameCombat } from '../src/camera/arena.js';
import { projectNdc } from '../src/camera/framing.js';
import {
  angelHoldSeconds,
  saphDeathSchedule,
  saphEntranceHoldSeconds,
} from '../src/camera/holds.js';
import { createCameraRig } from '../src/camera/rig.js';
import {
  LOOK_SETTLE_S,
  POSITION_SETTLE_S,
  createSpring1,
  createSpring3,
  settleOmega,
  stepDollyDistance,
  stepSpring3,
} from '../src/camera/spring.js';
import { stepGroundY } from '../src/camera/vertical.js';
import { ZONE_EXIT_MARGIN, selectZone } from '../src/camera/zones.js';
import { BRAZIERS, CORAL_WALL, MAIN_URNS, OPTIONAL_URNS } from '../src/config/economy.js';
import { CAMERA_ZONES } from '../src/camera/zone-data.js';
import { loadRapier } from '../src/physics/world.js';
import { GATE_SUBJECTS, ROUTE_POINTS } from '../src/scenes/level-data.js';
import { createRoute } from '../src/scenes/route.js';

function stepFor(spring, target, seconds, fps) {
  const dt = 1 / fps;
  let t = 0;
  while (t < seconds - 1e-8) {
    const slice = Math.min(dt, seconds - t);
    stepSpring3(spring, target, slice);
    t += slice;
  }
  return spring.value;
}

describe('camera springs and vertical target', () => {
  it('settles position in 0.3 s and look-at in 0.2 s without overshooting', () => {
    const target = { x: 1, y: 2, z: -1 };
    const position = createSpring3({ x: 0, y: 0, z: 0 }, settleOmega(POSITION_SETTLE_S));
    const early = createSpring3({ x: 0, y: 0, z: 0 }, settleOmega(POSITION_SETTLE_S));
    stepFor(early, target, POSITION_SETTLE_S * 0.35, 60);
    expect(early.value.x).toBeLessThan(0.85);
    stepFor(position, target, POSITION_SETTLE_S, 60);
    expect(position.value.x).toBeGreaterThan(0.94);
    expect(position.value.x).toBeLessThanOrEqual(1);
    expect(position.value.y).toBeCloseTo(2 * position.value.x, 5);

    const look = createSpring3({ x: 0, y: 0, z: 0 }, settleOmega(LOOK_SETTLE_S));
    stepFor(look, target, LOOK_SETTLE_S, 60);
    expect(look.value.x).toBeGreaterThan(0.94);
    expect(look.value.z).toBeGreaterThan(-1);
    expect(look.value.z).toBeLessThanOrEqual(-0.94);
  });

  it('matches at 30 fps and 60 fps', () => {
    const target = { x: 4, y: -2, z: 1 };
    const slow = createSpring3({ x: 0, y: 0, z: 0 }, settleOmega(POSITION_SETTLE_S));
    const fast = createSpring3({ x: 0, y: 0, z: 0 }, settleOmega(POSITION_SETTLE_S));
    stepFor(slow, target, 0.3, 30);
    stepFor(fast, target, 0.3, 60);
    expect(fast.value.x).toBeCloseTo(slow.value.x, 6);
    expect(fast.value.y).toBeCloseTo(slow.value.y, 6);
    expect(fast.value.z).toBeCloseTo(slow.value.z, 6);
  });

  it('does not move the camera while Korrath jumps', () => {
    const rig = createCameraRig(CAMERA_ZONES);
    const grounded = { x: 0, y: 1.05, z: 7.4 };
    rig.snap(grounded, true);
    const before = {
      x: rig.shown.position.x,
      y: rig.shown.position.y,
      z: rig.shown.position.z,
      ly: rig.shown.lookAt.y,
    };
    const groundY = rig.groundY;
    for (let i = 0; i < 36; i += 1) {
      const y = 1.05 + Math.sin(((i + 1) / 36) * Math.PI) * 1.4;
      rig.step({
        player: { x: 0, y, z: 7.4 },
        grounded: false,
        dt: 1 / 60,
        enemies: [],
      });
    }
    expect(rig.groundY).toBeCloseTo(groundY, 5);
    expect(rig.shown.position.x).toBeCloseTo(before.x, 4);
    expect(rig.shown.position.y).toBeCloseTo(before.y, 4);
    expect(rig.shown.position.z).toBeCloseTo(before.z, 4);
    expect(rig.shown.lookAt.y).toBeCloseTo(before.ly, 4);
    expect(stepGroundY(1.05, 2.4, false)).toBeCloseTo(1.05, 5);
    expect(stepGroundY(1.05, 2.4, true)).toBeCloseTo(2.4, 5);
    expect(stepGroundY(1.05, 1.05 - 1.6, false)).toBeLessThan(1.05 - 1.5);
  });
});

describe('zone hysteresis', () => {
  const a = {
    id: 'a',
    priority: 0,
    bounds: { minX: 0, maxX: 10, minY: 0, maxY: 4, minZ: 0, maxZ: 10 },
  };
  const b = {
    id: 'b',
    priority: 0,
    bounds: { minX: 10, maxX: 20, minY: 0, maxY: 4, minZ: 0, maxZ: 10 },
  };

  it('does not flip-flop when he stands on the boundary', () => {
    expect(ZONE_EXIT_MARGIN).toBe(1);
    let id = selectZone([a, b], { x: 11.1, y: 1, z: 5 }, 'a').id;
    expect(id).toBe('b');
    for (const x of [10.2, 9.9, 10.1, 9.8, 10.4, 9.7]) {
      id = selectZone([a, b], { x, y: 1, z: 5 }, id).id;
      expect(id, `x=${x}`).toBe('b');
    }
    id = selectZone([a, b], { x: 8.9, y: 1, z: 5 }, id).id;
    expect(id).toBe('a');
    for (const x of [9.2, 10.0, 9.4, 10.2]) {
      id = selectZone([a, b], { x, y: 1, z: 5 }, id).id;
      expect(id, `back x=${x}`).toBe('a');
    }
  });
});

describe('arena framing', () => {
  const hero = { x: 0, y: 1, z: 0 };
  const aspect = 16 / 9;

  function ndc(shot, point) {
    return projectNdc(shot.position, shot.lookAt, (shot.fov * Math.PI) / 180, aspect, point);
  }

  it('keeps Korrath 10% inside the frame and fits 6 enemies within 16 m', () => {
    const enemies = [0, 1, 2, 3, 4, 5].map((i) => ({
      id: `e${i}`,
      x: Math.cos(i * 1.1) * 3,
      y: 1,
      z: Math.sin(i * 1.1) * 2.4,
      windingUp: i === 2,
      weight: 1,
      awake: true,
    }));
    const shot = frameCombat(hero, enemies, { anchor: { x: 0, z: -8 }, aspect });
    expect(shot.fov).toBe(50);
    expect(shot.distance).toBeGreaterThanOrEqual(7);
    expect(shot.distance).toBeLessThanOrEqual(16);
    expect(shot.pitch).toBeGreaterThanOrEqual(40);
    expect(shot.pitch).toBeLessThanOrEqual(55);
    expect(shot.framed).toHaveLength(6);
    const heroNdc = ndc(shot, hero);
    expect(Math.abs(heroNdc.ndcX)).toBeLessThanOrEqual(0.8);
    expect(Math.abs(heroNdc.ndcY)).toBeLessThanOrEqual(0.8);
    expect(heroNdc.behind).toBe(false);
    for (const enemy of enemies) {
      const projected = ndc(shot, enemy);
      expect(Math.abs(projected.ndcX), enemy.id).toBeLessThan(1);
      expect(Math.abs(projected.ndcY), enemy.id).toBeLessThan(1);
      expect(projected.behind, enemy.id).toBe(false);
    }
  });

  it('prefers a winding-up enemy and arrows the one that does not fit', () => {
    const wind = { id: 'wind', x: -3, y: 1, z: 1, windingUp: true, weight: 1 };
    // High and close in XZ, so the 16 m dolly cannot keep him inside the margin.
    const far = { id: 'far', x: 2, y: 10, z: 1, windingUp: false, weight: 1 };
    const boss = { id: 'saph', x: 1, y: 1, z: -2, weight: 3, windingUp: false };
    const shot = frameCombat(hero, [far, wind, boss], { anchor: { x: 0, z: -8 }, aspect });
    expect(shot.distance).toBeLessThanOrEqual(16);
    expect(shot.framed).toContain('wind');
    expect(shot.framed).toContain('saph');
    expect(shot.framed).not.toContain('far');
    expect(shot.arrows.some((arrow) => arrow.id === 'far' && arrow.color === '#3fbf9a')).toBe(true);
    const heroNdc = ndc(shot, hero);
    expect(Math.abs(heroNdc.ndcX)).toBeLessThanOrEqual(0.8);
    expect(Math.abs(heroNdc.ndcY)).toBeLessThanOrEqual(0.8);
  });

  it('pulls back faster than it pushes in', () => {
    const pull = createSpring1(7, 1);
    stepDollyDistance(pull, 16, 0.5);
    const push = createSpring1(16, 1);
    stepDollyDistance(push, 7, 0.5);
    const pullTravel = (pull.value - 7) / 9;
    const pushTravel = (16 - push.value) / 9;
    expect(pullTravel).toBeGreaterThan(0.9);
    expect(pushTravel).toBeLessThan(0.8);
    expect(pushTravel).toBeLessThan(pullTravel);
  });
});

describe('story holds and the gate push-in', () => {
  it('holds the angel shot for 8.9 s and the Saph entrance for 7 s', () => {
    expect(angelHoldSeconds()).toBeCloseTo(8.9, 5);
    expect(saphEntranceHoldSeconds()).toBeCloseTo(7, 5);
    const death = saphDeathSchedule();
    expect(death[0]).toMatchObject({ t: 0, tag: 'story:saph-death', look: 'two-shot' });
    expect(death[1].t).toBeCloseTo(10, 5);
    expect(death[1].look).toBe('korrath-glaive');
    expect(death[2].t).toBeCloseTo(11.5, 5);
    expect(death[2].tag).toBe('story:ending');

    const rig = createCameraRig(CAMERA_ZONES);
    rig.snap({ x: 0, y: 1.05, z: 7.4 }, true);
    rig.step({ player: { x: 0, y: 1.05, z: 14 }, grounded: true, dt: 1, enemies: [] });
    expect(rig.zoneId).toBe('cam_cell');
    expect(rig.angelHoldActive).toBe(true);
    rig.step({ player: { x: 0, y: 1.05, z: 14 }, grounded: true, dt: 8, enemies: [] });
    expect(rig.zoneId).toBe('cam_corridor');
    expect(rig.angelHoldActive).toBe(false);

    const boss = createCameraRig(CAMERA_ZONES);
    boss.snap({ x: 0, y: 1.05, z: 70 }, true);
    expect(boss.cameraHoldActive).toBe(false);
    boss.step({ player: { x: 0, y: 1.05, z: 92 }, grounded: true, dt: 0.016, enemies: [] });
    expect(boss.zoneId).toBe('cam_boss');
    expect(boss.cameraHoldActive).toBe(true);
    expect(boss.locksMovement).toBe(false);
    boss.step({ player: { x: 0, y: 1.05, z: 92 }, grounded: true, dt: 7, enemies: [] });
    expect(boss.cameraHoldActive).toBe(false);
  });

  it('arms puzzle hints only after the 3 s Tide Gate push-in', () => {
    const rig = createCameraRig(CAMERA_ZONES);
    rig.snap({ x: 0, y: 1.05, z: 52 }, true);
    expect(rig.puzzleHintsArmed).toBe(false);
    expect(rig.locksMovement).toBe(false);
    rig.step({ player: { x: 0, y: 1.05, z: 70 }, grounded: true, dt: 0.05, enemies: [] });
    expect(rig.zoneId).toBe('cam_gate');
    expect(rig.gateIntroActive).toBe(true);
    expect(rig.puzzleHintsArmed).toBe(false);
    const backed = rig.shown.position.z;
    rig.step({ player: { x: 0, y: 1.05, z: 72 }, grounded: true, dt: 3, enemies: [] });
    expect(rig.gateIntroActive).toBe(false);
    expect(rig.puzzleHintsArmed).toBe(true);
    expect(rig.shown.position.z).not.toBeCloseTo(backed, 1);
  });
});

describe('aim snap', () => {
  it('ignores an enemy that is off the screen', () => {
    const facing = aimSnap(0, { x: 0, z: 0 }, [{ x: 0.5, z: 3, onscreen: false }], null);
    expect(facing).toBe(0);
    const onScreen = aimSnap(0, { x: 0, z: 0 }, [{ x: 0.5, z: 3, onscreen: true }], null);
    expect(onScreen).toBeCloseTo(Math.atan2(0.5, 3), 5);
  });
});

function rayHitsBefore(R, world, player, origin, target, slack) {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dz = target.z - origin.z;
  const dist = Math.hypot(dx, dy, dz);
  const ray = new R.Ray(
    { x: origin.x, y: origin.y, z: origin.z },
    { x: dx / dist, y: dy / dist, z: dz / dist },
  );
  const hit = world.castRay(
    ray,
    dist,
    false,
    undefined,
    undefined,
    undefined,
    player,
    (collider) => !collider.isSensor(),
  );
  if (!hit) return false;
  return dist - hit.timeOfImpact > slack;
}

describe('puzzle:clues-all', () => {
  it('Tide Gate entry shot sees all five clues', async () => {
    const R = await loadRapier();
    const route = createRoute(R);
    let player = null;
    route.world.forEachRigidBody((body) => {
      if (body.isKinematic()) player = body;
    });
    const gate = ROUTE_POINTS.find((point) => point.zone === 'cam_gate');
    route.place(gate);
    route.camera.aspect = 16 / 9;
    route.present(1, 16, false);
    route.camera.updateMatrixWorld(true);
    expect(route.cameraName).toBe('cam_gate');
    const clues = new Set(GATE_SUBJECTS.map((subject) => subject.clue));
    expect(clues).toEqual(new Set(['gate', 'crank-chain', 'idol-drag', 'rubble', 'threshold']));
    for (const subject of GATE_SUBJECTS) {
      const ndc = new THREE.Vector3(subject.x, subject.y, subject.z).project(route.camera);
      expect(Math.abs(ndc.x), `${subject.id} x`).toBeLessThan(1);
      expect(Math.abs(ndc.y), `${subject.id} y`).toBeLessThan(1);
      expect(ndc.z, `${subject.id} depth`).toBeLessThan(1);
      const hidden = rayHitsBefore(R, route.world, player, route.camera.position, subject, subject.slack);
      expect(hidden, `${subject.id} hidden`).toBe(false);
    }
    route.dispose();
  }, 20000);

  it('frames M1 (lip) from the colonnade and urn B from the corridor crawl', async () => {
    const R = await loadRapier();
    const route = createRoute(R);
    let player = null;
    route.world.forEachRigidBody((body) => {
      if (body.isKinematic()) player = body;
    });
    const lip = MAIN_URNS.find((urn) => urn.id === 'lip');
    const urnB = OPTIONAL_URNS.find((urn) => urn.id === 'B');
    const see = (subject, slack) => {
      route.camera.aspect = 16 / 9;
      route.present(1, 16, false);
      route.camera.updateMatrixWorld(true);
      const ndc = new THREE.Vector3(subject.x, subject.y, subject.z).project(route.camera);
      expect(Math.abs(ndc.x), subject.id).toBeLessThan(1);
      expect(Math.abs(ndc.y), subject.id).toBeLessThan(1);
      expect(ndc.z, subject.id).toBeLessThan(1);
      const mesh = route.scene.getObjectByName(`urn-${subject.id}`);
      expect(mesh, subject.id).toBeTruthy();
      expect(rayHitsBefore(R, route.world, player, route.camera.position, subject, slack), subject.id).toBe(false);
    };

    const colonnade = ROUTE_POINTS.find((point) => point.zone === 'cam_colonnade');
    route.place(colonnade);
    expect(route.cameraName).toBe('cam_colonnade');
    see(lip, 0.5);

    // Main put optional urn B under the corridor crawl (z 20.5), not in the
    // colonnade. The side rail looking at the gap cannot hold both.
    route.place({ x: urnB.x, y: 1.05, z: urnB.z });
    expect(route.cameraName).toBe('cam_corridor');
    see(urnB, 0.5);
    route.dispose();
  }, 20000);

  it('antechamber shot sees Brazier 2, the coral wall, and urn C', async () => {
    const R = await loadRapier();
    const route = createRoute(R);
    let player = null;
    route.world.forEachRigidBody((body) => {
      if (body.isKinematic()) player = body;
    });
    const brazier = BRAZIERS.find((item) => item.id === 'B2');
    const urn = OPTIONAL_URNS.find((item) => item.id === 'C');
    expect(Math.hypot(urn.x - brazier.x, urn.z - brazier.z)).toBeCloseTo(3, 5);
    route.place({ x: brazier.x, y: 1.05, z: brazier.z });
    route.camera.aspect = 16 / 9;
    route.present(1, 16, false);
    route.camera.updateMatrixWorld(true);
    expect(route.cameraName).toBe('cam_antechamber');
    const subjects = [
      brazier,
      urn,
      { id: 'coral-wall', x: CORAL_WALL.x, y: CORAL_WALL.y, z: CORAL_WALL.z },
    ];
    for (const subject of subjects) {
      const ndc = new THREE.Vector3(subject.x, subject.y, subject.z).project(route.camera);
      expect(Math.abs(ndc.x), subject.id).toBeLessThan(1);
      expect(Math.abs(ndc.y), subject.id).toBeLessThan(1);
      expect(ndc.z, subject.id).toBeLessThan(1);
      expect(
        rayHitsBefore(R, route.world, player, route.camera.position, subject, 0.8),
        subject.id,
      ).toBe(false);
    }
    expect(route.scene.getObjectByName('urn-C')).toBeTruthy();
    expect(route.scene.getObjectByName('coral-wall')).toBeTruthy();
    route.dispose();
  }, 20000);
});

describe('Tide Gate intro does not freeze Korrath', () => {
  it('keeps him moving through the first-entry push-in', async () => {
    const R = await loadRapier();
    const route = createRoute(R);
    const settings = { quality: 'high', inputDevice: 'keyboard' };
    const start = { x: 0, y: 1.05, z: 50 };
    route.place(start);
    const sample = (code) => {
      route.place(start);
      const input = { isDown: (pressed) => pressed === code };
      for (let i = 0; i < 20; i += 1) route.step(16, { input, settings, events: [] });
      return route.captureState().player.z - start.z;
    };
    const code = sample('KeyW') > sample('KeyS') ? 'KeyW' : 'KeyS';
    route.place(start);
    const input = { isDown: (pressed) => pressed === code };
    let entered = false;
    let zAtEntry = 0;
    for (let i = 0; i < 400 && !entered; i += 1) {
      route.step(16, { input, settings, events: [] });
      if (route.cameraName === 'cam_gate' && route.gateIntroActive) {
        entered = true;
        zAtEntry = route.captureState().player.z;
      }
    }
    expect(entered).toBe(true);
    expect(route.puzzleHintsArmed).toBe(false);
    expect(route.locksMovement).toBe(false);
    for (let i = 0; i < 30; i += 1) {
      route.step(16, { input, settings, events: [] });
    }
    expect(route.captureState().player.z).toBeGreaterThan(zAtEntry + 0.4);
    expect(route.gateIntroActive).toBe(true);
    route.dispose();
  }, 20000);
});
