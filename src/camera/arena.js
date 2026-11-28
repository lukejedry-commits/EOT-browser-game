/**
 * Combat framing. Mechanics' numbers: distance 7–16 m, pitch 40–55°,
 * FOV fixed at 50 (dolly, never zoom), up to 6 awake enemies within 12 m,
 * 15% fit margin, Korrath at least 10% from the frame edge.
 * Priority when they cannot fit: Korrath, then a winding-up enemy, then nearest.
 * Bosses (weight >= 3) are never dropped. Everyone else can take an edge arrow.
 */

import { offscreenEdges, projectNdc } from './framing.js';

export const COMBAT = {
  fov: 50,
  minDistance: 7,
  maxDistance: 16,
  minPitch: 40,
  maxPitch: 55,
  pitch: 45,
  range: 12,
  maxEnemies: 6,
  margin: 0.15,
  heroMargin: 0.1,
  pullBackS: 0.5,
  pushInS: 1.0,
  arrowColor: '#3fbf9a',
};

export function xzDistance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Lower rank is kept first. Bosses, then windups, then nearest. */
export function combatRank(enemy, hero) {
  const boss = (enemy.weight ?? 1) >= 3 ? 0 : 1;
  const wind = enemy.windingUp ? 0 : 1;
  return boss * 1000 + wind * 100 + xzDistance(enemy, hero);
}

function boundingRadius(hero, enemies) {
  let cx = hero.x;
  let cz = hero.z;
  const count = 1 + enemies.length;
  for (const enemy of enemies) {
    cx += enemy.x;
    cz += enemy.z;
  }
  cx /= count;
  cz /= count;
  let radius = Math.hypot(hero.x - cx, hero.z - cz);
  for (const enemy of enemies) {
    radius = Math.max(radius, Math.hypot(enemy.x - cx, enemy.z - cz));
  }
  return { cx, cz, radius: Math.max(radius, 0.75) };
}

/** Distance that fits the group's bounding sphere with the 15% margin. */
export function fitDistance(hero, enemies, cfg = COMBAT, aspect = 16 / 9) {
  const sphere = boundingRadius(hero, enemies);
  const padded = sphere.radius * (1 + cfg.margin);
  const vHalf = (cfg.fov * Math.PI) / 180 / 2;
  const hHalf = Math.atan(Math.tan(vHalf) * aspect);
  const limit = Math.min(Math.tan(vHalf), Math.tan(hHalf));
  const distance = padded / (limit || 1);
  return clamp(distance, cfg.minDistance, cfg.maxDistance);
}

export function placeDolly(look, anchor, distance, pitchDeg, fov) {
  const pitch = pitchDeg * Math.PI / 180;
  let dx = anchor.x - look.x;
  let dz = anchor.z - look.z;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len;
  dz /= len;
  const horiz = Math.cos(pitch) * distance;
  return {
    position: {
      x: look.x + dx * horiz,
      y: look.y + Math.sin(pitch) * distance,
      z: look.z + dz * horiz,
    },
    lookAt: { x: look.x, y: look.y, z: look.z },
    fov,
    pitch: pitchDeg,
    distance,
  };
}

function clampInterior(position, interior) {
  if (!interior) return position;
  return {
    x: clamp(position.x, interior.minX, interior.maxX),
    y: position.y,
    z: clamp(position.z, interior.minZ, interior.maxZ),
  };
}

function project(pose, point, aspect) {
  const fov = (pose.fov * Math.PI) / 180;
  return projectNdc(pose.position, pose.lookAt, fov, aspect, point);
}

function inside(projected, margin) {
  if (!projected || projected.behind) return false;
  const limit = 1 - margin * 2;
  return Math.abs(projected.ndcX) <= limit + 1e-4 && Math.abs(projected.ndcY) <= limit + 1e-4;
}

function poseFor(hero, chosen, anchor, cfg, aspect, distanceOverride) {
  const sphere = boundingRadius(hero, chosen);
  const distance = distanceOverride ?? fitDistance(hero, chosen, cfg, aspect);
  const pitch = clamp(cfg.pitch ?? COMBAT.pitch, cfg.minPitch, cfg.maxPitch);
  let look = { x: sphere.cx, y: hero.y, z: sphere.cz };
  let pose = placeDolly(look, anchor, distance, pitch, cfg.fov);
  pose.position = clampInterior(pose.position, cfg.interior);
  for (let i = 0; i < 6; i += 1) {
    const heroNdc = project(pose, hero, aspect);
    if (inside(heroNdc, cfg.heroMargin)) break;
    look = {
      x: look.x + (hero.x - look.x) * 0.45,
      y: hero.y,
      z: look.z + (hero.z - look.z) * 0.45,
    };
    pose = placeDolly(look, anchor, distance, pitch, cfg.fov);
    pose.position = clampInterior(pose.position, cfg.interior);
  }
  return pose;
}

function groupFits(pose, hero, chosen, cfg, aspect) {
  if (!inside(project(pose, hero, aspect), cfg.heroMargin)) return false;
  return chosen.every((enemy) => inside(project(pose, enemy, aspect), cfg.margin));
}

function droppableIndex(chosen) {
  for (let i = chosen.length - 1; i >= 0; i -= 1) {
    if ((chosen[i].weight ?? 1) < 3) return i;
  }
  return -1;
}

/**
 * Frame Korrath plus up to 6 enemies. `enemies` is a fake or real list of
 * `{ id, x, y, z, windingUp, weight, awake }`.
 * Returns the dolly pose, who fitted, and edge arrows (`#3fbf9a`) for the rest.
 */
export function frameCombat(hero, enemies = [], options = {}) {
  const cfg = { ...COMBAT, ...options };
  const aspect = options.aspect ?? 16 / 9;
  const anchor = options.anchor ?? { x: hero.x, z: hero.z - 1 };
  const awake = enemies.filter((enemy) => enemy.awake !== false && enemy.alive !== false);
  const inRange = awake.filter((enemy) => xzDistance(enemy, hero) <= cfg.range + 1e-6);
  inRange.sort((a, b) => combatRank(a, hero) - combatRank(b, hero));

  const kept = [];
  const overflow = awake.filter((enemy) => !inRange.includes(enemy));
  for (const enemy of inRange) {
    if (kept.length < cfg.maxEnemies) kept.push(enemy);
    else overflow.push(enemy);
  }

  let pose = poseFor(hero, kept, anchor, cfg, aspect, options.distance);
  while (kept.length && !groupFits(pose, hero, kept, cfg, aspect)) {
    const index = droppableIndex(kept);
    if (index < 0) break;
    overflow.push(kept.splice(index, 1)[0]);
    pose = poseFor(hero, kept, anchor, cfg, aspect, options.distance);
  }

  const fov = (pose.fov * Math.PI) / 180;
  const arrows = offscreenEdges(overflow, (subject) => projectNdc(
    pose.position,
    pose.lookAt,
    fov,
    aspect,
    subject,
  )).map((arrow) => {
    const enemy = overflow.find((item) => item.id === arrow.id);
    return {
      ...arrow,
      color: cfg.arrowColor,
      windingUp: Boolean(enemy?.windingUp),
    };
  });

  return {
    ...pose,
    framed: kept.map((enemy) => enemy.id),
    arrows,
    markers: arrows,
  };
}
