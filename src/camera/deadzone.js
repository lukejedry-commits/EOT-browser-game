/** Screen dead zone and the rail's 1.5 m follow dead zone. */

import { projectNdc } from './framing.js';
import { wrapAngle } from './aim.js';

/** Central 30% of frame width and 20% of frame height, in NDC half-extents. */
export const SCREEN_DEAD_ZONE = { x: 0.3, y: 0.2 };
export const RAIL_DEAD_ZONE_M = 1.5;
export const FIXED_LOOK_CLAMP_DEG = 25;

export function inScreenDeadZone(projected, dead = SCREEN_DEAD_ZONE) {
  if (!projected || projected.behind) return false;
  return Math.abs(projected.ndcX) <= dead.x && Math.abs(projected.ndcY) <= dead.y;
}

/**
 * Keep `lookAt` while `point` sits in the dead zone. Outside it, shift the
 * look target in XZ just enough to put the point back on the zone edge.
 * Look height is left alone (the grounded-height target owns it).
 */
export function pullLookToDeadZone(cameraPos, lookAt, point, fovY, aspect, dead = SCREEN_DEAD_ZONE) {
  const projected = projectNdc(cameraPos, lookAt, fovY, aspect, point);
  if (inScreenDeadZone(projected, dead)) return { ...lookAt };
  let lo = 0;
  let hi = 1;
  let best = { x: point.x, y: lookAt.y, z: point.z };
  for (let i = 0; i < 10; i += 1) {
    const t = (lo + hi) / 2;
    const look = {
      x: lookAt.x + (point.x - lookAt.x) * t,
      y: lookAt.y,
      z: lookAt.z + (point.z - lookAt.z) * t,
    };
    const sample = projectNdc(cameraPos, look, fovY, aspect, point);
    if (inScreenDeadZone(sample, dead)) {
      best = look;
      hi = t;
    } else {
      lo = t;
    }
  }
  return best;
}

/** Clamp a fixed shot's look direction to ±25° of yaw and pitch from the base. */
export function clampLookDirection(cameraPos, baseLook, desiredLook, maxDeg = FIXED_LOOK_CLAMP_DEG) {
  const baseYaw = Math.atan2(baseLook.x - cameraPos.x, baseLook.z - cameraPos.z);
  const wantYaw = Math.atan2(desiredLook.x - cameraPos.x, desiredLook.z - cameraPos.z);
  const baseHoriz = Math.hypot(baseLook.x - cameraPos.x, baseLook.z - cameraPos.z);
  const basePitch = Math.atan2(cameraPos.y - baseLook.y, baseHoriz || 1);
  const wantHoriz = Math.hypot(desiredLook.x - cameraPos.x, desiredLook.z - cameraPos.z) || baseHoriz || 1;
  const wantPitch = Math.atan2(cameraPos.y - desiredLook.y, wantHoriz);
  const max = maxDeg * Math.PI / 180;
  const yaw = baseYaw + clamp(wrapAngle(wantYaw - baseYaw), -max, max);
  const pitch = clamp(wantPitch, basePitch - max, basePitch + max);
  const dist = Math.hypot(
    baseLook.x - cameraPos.x,
    baseLook.y - cameraPos.y,
    baseLook.z - cameraPos.z,
  ) || 1;
  const planar = Math.cos(pitch) * dist;
  return {
    x: cameraPos.x + Math.sin(yaw) * planar,
    y: cameraPos.y - Math.sin(pitch) * dist,
    z: cameraPos.z + Math.cos(yaw) * planar,
  };
}

/** Rail follow latch. The sample can wander `dead` meters before the rail moves. */
export function advanceRailLatch(latch, sample, dead = RAIL_DEAD_ZONE_M) {
  if (latch == null || Number.isNaN(latch)) return sample;
  const delta = sample - latch;
  if (Math.abs(delta) <= dead) return latch;
  return sample - Math.sign(delta) * dead;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
