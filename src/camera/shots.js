/** Turn a zone plus the player into a camera pose. Pure: no three.js, no physics. */

import { frameCombat, placeDolly } from './arena.js';
import { pullLookToDeadZone, clampLookDirection } from './deadzone.js';

export const BODY_CENTER = 0.36;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function shotPitch(position, lookAt) {
  const dx = lookAt.x - position.x;
  const dy = lookAt.y - position.y;
  const dz = lookAt.z - position.z;
  return Math.atan2(-dy, Math.hypot(dx, dz) || 1) * (180 / Math.PI);
}

export function offsetBack(position, lookAt, meters) {
  let dx = position.x - lookAt.x;
  let dy = position.y - lookAt.y;
  let dz = position.z - lookAt.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  dx /= len;
  dy /= len;
  dz /= len;
  return {
    x: position.x + dx * meters,
    y: position.y + dy * meters,
    z: position.z + dz * meters,
  };
}

function finish(position, lookAt, fov, extra = {}) {
  return {
    position,
    lookAt,
    fov,
    pitch: shotPitch(position, lookAt),
    markers: extra.markers ?? [],
    ...extra,
  };
}

function fixedPose(zone, ctx) {
  const position = { ...zone.position };
  let lookAt = { ...zone.lookAt };
  if (ctx.track && ctx.player) {
    const groundY = ctx.groundY ?? ctx.player.y;
    const point = { x: ctx.player.x, y: groundY + BODY_CENTER, z: ctx.player.z };
    const fovY = ((zone.fov ?? 50) * Math.PI) / 180;
    const pulled = pullLookToDeadZone(position, lookAt, point, fovY, ctx.aspect ?? 16 / 9);
    lookAt = clampLookDirection(position, zone.lookAt, pulled);
    lookAt.y = zone.lookAt.y;
  }
  return finish(position, lookAt, zone.fov ?? 50);
}

function railPose(zone, ctx) {
  const player = ctx.player;
  const groundY = ctx.groundY ?? player.y;
  const sample = player.z;
  const z = ctx.railLatch == null ? sample : ctx.railLatch;
  let camZ = z - (zone.behind ?? 0);
  if (zone.zClamp) camZ = clamp(camZ, zone.zClamp.min, zone.zClamp.max);
  const centerX = zone.centerX ?? 0;
  const camX = zone.side
    ? zone.side.x
    : centerX + (zone.lateral ?? 0) * (player.x - centerX);
  const position = {
    x: camX,
    y: zone.height,
    z: zone.side ? z : camZ,
  };
  const lookAt = {
    x: zone.side ? (zone.lookX ?? 0) : player.x * (zone.lookLateral ?? zone.lateral ?? 0.25),
    y: groundY + (zone.lookHeight ?? BODY_CENTER),
    z: z + (zone.lead ?? 0),
  };
  return finish(position, lookAt, zone.fov ?? 55, { railSample: sample });
}

function dollyPose(zone, ctx) {
  const player = ctx.player;
  const groundY = ctx.groundY ?? player.y;
  const lookY = groundY + (zone.lookHeight ?? BODY_CENTER);
  const look = { x: player.x, y: lookY, z: player.z };
  const anchor = {
    x: look.x + (zone.anchor?.x ?? 0),
    z: look.z + (zone.anchor?.z ?? -1),
  };
  const pose = placeDolly(look, anchor, zone.distance ?? 8, zone.pitch ?? 45, zone.fov ?? 50);
  return finish(pose.position, pose.lookAt, pose.fov, { distance: pose.distance });
}

function combatPose(zone, ctx) {
  const player = ctx.player;
  const groundY = ctx.groundY ?? player.y;
  const hero = { x: player.x, y: groundY + BODY_CENTER, z: player.z };
  const framed = frameCombat(hero, ctx.enemies ?? [], {
    aspect: ctx.aspect ?? 16 / 9,
    anchor: zone.anchor ?? { x: hero.x, z: hero.z - 1 },
    pitch: zone.pitch ?? 45,
    fov: zone.fov ?? 50,
    interior: zone.interior,
    distance: ctx.combatDistance,
  });
  return finish(framed.position, framed.lookAt, framed.fov, {
    distance: framed.distance,
    pitch: framed.pitch,
    framed: framed.framed,
    markers: framed.markers,
  });
}

export function evaluateShot(zone, ctx) {
  if (!zone) return null;
  if (zone.type === 'rail' && zone.position && zone.trigger === false) {
    return fixedPose(zone, ctx);
  }
  if (zone.type === 'rail') return railPose(zone, ctx);
  if (zone.type === 'arena' && zone.framing === 'combat') return combatPose(zone, ctx);
  if (zone.type === 'arena') return dollyPose(zone, ctx);
  return fixedPose(zone, ctx);
}
