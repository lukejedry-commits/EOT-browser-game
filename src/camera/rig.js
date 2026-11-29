/**
 * Live camera: zone hysteresis, story holds, 0.5 s blends, and springs.
 * Movement is never locked. The Tide Gate push-in and the angel hold only
 * change the shot.
 */

import { advanceRailLatch } from './deadzone.js';
import {
  GATE_PUSH_IN_M,
  GATE_PUSH_IN_S,
  angelHoldSeconds,
  saphEntranceHoldSeconds,
} from './holds.js';
import { evaluateShot, offsetBack } from './shots.js';
import {
  LOOK_OMEGA,
  POSITION_OMEGA,
  createSpring1,
  createSpring3,
  snapSpring3,
  stepDollyDistance,
  stepSpring3,
} from './spring.js';
import { stepGroundY } from './vertical.js';
import { blendShots, selectZone, smoothstep } from './zones.js';

function cloneShot(shot) {
  return {
    position: { ...shot.position },
    lookAt: { ...shot.lookAt },
    fov: shot.fov,
  };
}

export function createCameraRig(zones) {
  let aspect = 16 / 9;
  let zoneId = zones.find((zone) => zone.trigger !== false && zone.bounds)?.id ?? null;
  let shown = null;
  let blend = null;
  let groundY = 0;
  let railLatch = null;
  let angelLeft = angelHoldSeconds();
  let saphLeft = null;
  let gateIntroLeft = 0;
  let gateIntroPlayed = false;
  let puzzleHintsArmed = false;
  let markers = [];
  let aimShot = null;
  let propHold = null;
  let combat = null;
  let posSpring = null;
  let lookSpring = null;

  function currentZone() {
    return zones.find((zone) => zone.id === zoneId) ?? null;
  }

  function syncSprings(shot) {
    if (!posSpring) {
      posSpring = createSpring3(shot.position, POSITION_OMEGA);
      lookSpring = createSpring3(shot.lookAt, LOOK_OMEGA);
      return;
    }
    snapSpring3(posSpring, shot.position);
    snapSpring3(lookSpring, shot.lookAt);
  }

  function compose(player, enemies, track) {
    const zone = currentZone();
    let combatDistance;
    if (zone?.framing === 'combat') {
      const preview = evaluateShot(zone, {
        player,
        groundY,
        enemies,
        aspect,
        railLatch,
        track: false,
      });
      if (!combat) combat = createSpring1(preview.distance, 0);
      combatDistance = combat.value;
    }
    const shot = evaluateShot(zone, {
      player,
      groundY,
      enemies,
      aspect,
      railLatch,
      track,
      combatDistance,
    });
    return shot;
  }

  function applyIntro(shot) {
    if (!(gateIntroLeft > 0) || zoneId !== 'cam_gate') return shot;
    const t = smoothstep(1 - gateIntroLeft / GATE_PUSH_IN_S);
    const back = GATE_PUSH_IN_M * (1 - t);
    return {
      ...shot,
      position: offsetBack(shot.position, shot.lookAt, back),
    };
  }

  function presentTarget(player, enemies, track) {
    const shot = compose(player, enemies, track);
    markers = shot?.markers ?? [];
    aimShot = shot;
    const framed = applyIntro(shot);
    if (propHold) return propHold.shot;
    return framed;
  }

  return {
    get zoneId() { return zoneId; },
    get shown() { return shown; },
    get groundY() { return groundY; },
    get markers() { return markers; },
    get aimShot() { return aimShot ?? shown; },
    get cameraHoldActive() { return saphLeft != null && saphLeft > 0; },
    get puzzleHintsArmed() { return puzzleHintsArmed; },
    get gateIntroActive() { return gateIntroLeft > 0; },
    get propHoldActive() { return propHold != null && propHold.left > 0; },
    beginPropHold(shot, seconds) {
      if (!shot || !(seconds > 0) || propHold) return false;
      propHold = { left: seconds, shot: cloneShot(shot) };
      return true;
    },
    get locksMovement() { return false; },
    get angelHoldActive() { return angelLeft > 0 && zoneId === 'cam_cell'; },

    snap(player, grounded = true) {
      if (grounded || groundY === 0) groundY = player.y;
      const zone = selectZone(zones, player, null, 0) ?? currentZone();
      zoneId = zone?.id ?? zoneId;
      railLatch = player.z;
      const shot = presentTarget(player, [], false);
      if (zone?.type === 'rail') railLatch = player.z;
      if (shot?.distance != null) combat = createSpring1(shot.distance, 0);
      shown = cloneShot(shot);
      syncSprings(shown);
      blend = null;
      if (zoneId === 'cam_gate') {
        gateIntroPlayed = true;
        gateIntroLeft = 0;
        puzzleHintsArmed = true;
      }
      return shown;
    },

    step({ player, grounded = false, dt = 0, enemies = [], aspect: nextAspect }) {
      if (nextAspect) aspect = nextAspect;
      groundY = stepGroundY(groundY, player.y, grounded);
      if (angelLeft > 0) angelLeft = Math.max(0, angelLeft - dt);
      if (saphLeft != null && saphLeft > 0) saphLeft = Math.max(0, saphLeft - dt);
      if (gateIntroLeft > 0) {
        gateIntroLeft = Math.max(0, gateIntroLeft - dt);
        if (gateIntroLeft === 0) puzzleHintsArmed = true;
      }
      if (propHold) {
        propHold.left -= dt;
        if (propHold.left <= 0) propHold = null;
      }

      const zone = currentZone();
      if (zone?.type === 'rail') {
        railLatch = advanceRailLatch(railLatch, player.z, zone.deadZone ?? 1.5);
      }

      let next = selectZone(zones, player, zoneId);
      if (angelLeft > 0 && zoneId === 'cam_cell') next = currentZone();
      const cut = Boolean(next && next.id !== zoneId);
      if (cut) {
        const duration = (next.blendIn ?? 0.5) * 1000;
        blend = duration > 0 && shown
          ? { from: cloneShot(shown), elapsed: 0, duration }
          : null;
        zoneId = next.id;
        railLatch = player.z;
        combat = null;
        if (zoneId === 'cam_boss' && saphLeft == null) saphLeft = saphEntranceHoldSeconds();
        if (zoneId === 'cam_gate' && !gateIntroPlayed) {
          gateIntroPlayed = true;
          gateIntroLeft = GATE_PUSH_IN_S;
          puzzleHintsArmed = false;
        }
      } else if (blend) {
        blend.elapsed += dt * 1000;
      }

      if (currentZone()?.framing === 'combat') {
        const preview = evaluateShot(currentZone(), {
          player, groundY, enemies, aspect, railLatch, track: false,
        });
        if (!combat) combat = createSpring1(preview.distance, 0);
        else stepDollyDistance(combat, preview.distance, dt);
      }

      const target = presentTarget(player, enemies, true);
      if (!shown) {
        shown = cloneShot(target);
        syncSprings(shown);
      } else if (blend) {
        const mixed = blendShots(blend.from, target, blend.elapsed, blend.duration);
        shown = { position: mixed.position, lookAt: mixed.lookAt, fov: mixed.fov };
        syncSprings(shown);
        if (mixed.done) blend = null;
      } else {
        stepSpring3(posSpring, target.position, dt);
        stepSpring3(lookSpring, target.lookAt, dt);
        shown = {
          position: { ...posSpring.value },
          lookAt: { ...lookSpring.value },
          fov: target.fov,
        };
      }
      return { cut, zoneId, shown };
    },
  };
}
