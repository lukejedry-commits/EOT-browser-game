/**
 * Soul, health, and MP drops.
 *
 * Spawn at chest height, push out of static colliders and the Tide Gate
 * sink zone, then settle with a shape-cast so the rest pose is never inside
 * a block. Within 4 m a soul flies to Korrath over 0.6 s, ignoring geometry,
 * and is collected at the end of that flight. Health and MP use the walk-up
 * radius, including when the orb sits flush against a wall.
 */

import { containsZone } from '../scenes/level-data.js';

export const LOOT = {
  chest: 1.1,
  radius: 0.14,
  skin: 0.05,
  scatter: 0.85,
  hop: 0.35,
  gravity: 9.81,
  safetyMs: 500,
  magnetRange: 4,
  magnetMs: 600,
  pickupRadius: 1.15,
  /** Props shorter than a ledge. Orbs must not rest on these. */
  lowBlockMin: 0.35,
  lowBlockMax: 1.85,
};

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
// ONLY_FIXED (kinematic | dynamic) plus EXCLUDE_SENSORS. Fixed solids only.
const STATIC = 6 | 8;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function hypot2(dx, dz) {
  return Math.hypot(dx, dz);
}

export function createLoot(R, world, { gateZone, gateSafe } = {}) {
  const shape = new R.Ball(LOOT.radius);
  const items = [];
  let seq = 0;

  function overlaps(point) {
    if (!point) return false;
    const hit = world.intersectionWithShape(
      { x: point.x, y: point.y, z: point.z },
      IDENTITY,
      shape,
      STATIC,
    );
    return Boolean(hit);
  }

  function inGate(point) {
    if (!gateZone || !point) return false;
    return containsZone(gateZone, point);
  }

  function blocked(point) {
    return inGate(point) || overlaps(point);
  }

  function supportY(point) {
    const startY = point.y + 0.08;
    const ray = new R.Ray({ x: point.x, y: startY, z: point.z }, { x: 0, y: -1, z: 0 });
    const hit = world.castRay(ray, 8, true, STATIC);
    if (!hit || hit.timeOfImpact <= 0.02) return null;
    return startY - hit.timeOfImpact;
  }

  function onLowBlock(point) {
    const y = supportY(point);
    if (y == null) return false;
    if (y <= LOOT.lowBlockMin || y >= LOOT.lowBlockMax) return false;
    return point.y - y < 1.6;
  }

  function roomFloorY(x, z) {
    let best = null;
    for (const startY of [0.45, 1.15, 2.05, 3.3]) {
      if (overlaps({ x, y: startY, z })) continue;
      const ray = new R.Ray({ x, y: startY, z }, { x: 0, y: -1, z: 0 });
      const hit = world.castRay(ray, startY + 1.4, true, STATIC);
      if (!hit || hit.timeOfImpact < 0.02) continue;
      const y = startY - hit.timeOfImpact;
      if (best == null || y < best) best = y;
    }
    return best;
  }

  function gateDir(point) {
    if (!gateZone) return null;
    const mid = (gateZone.minZ + gateZone.maxZ) * 0.5;
    if (point.z >= mid) return { x: 0, y: 0, z: 1 };
    const dx = (gateSafe?.x ?? 0) - point.x;
    const dz = (gateSafe?.z ?? gateZone.minZ - 1) - point.z;
    const len = hypot2(dx, dz) || 1;
    return { x: dx / len, y: 0, z: dz / len };
  }

  function hintDir(point, hint) {
    if (!hint) return null;
    const dx = hint.x - point.x;
    const dz = hint.z - point.z;
    const len = hypot2(dx, dz);
    if (len < 0.25) return null;
    return { x: dx / len, y: 0, z: dz / len };
  }

  function directions(point, hint) {
    const dirs = [];
    if (inGate(point)) {
      const escape = gateDir(point);
      if (escape) dirs.push({ ...escape, bias: -0.05 });
    }
    const toward = hintDir(point, hint);
    if (toward) dirs.push({ ...toward, bias: 0 });
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      dirs.push({ x: Math.cos(angle), y: 0, z: Math.sin(angle), bias: 0.15 });
    }
    dirs.push({ x: 0, y: -1, z: 0, bias: 0.04 });
    dirs.push({ x: 0, y: 1, z: 0, bias: 0.22 });
    return dirs;
  }

  function nearestFree(point, hint) {
    const dirs = directions(point, hint);
    let best = null;
    let bestScore = Infinity;
    for (const dir of dirs) {
      for (let dist = 0; dist <= 4.6; dist += LOOT.radius) {
        const sample = {
          x: point.x + dir.x * dist,
          y: clamp(point.y + dir.y * dist, 0.22, 5.4),
          z: point.z + dir.z * dist,
        };
        if (blocked(sample) || onLowBlock(sample)) continue;
        const score = dist + dir.bias;
        if (score < bestScore) {
          bestScore = score;
          best = sample;
        }
        break;
      }
    }
    return best;
  }

  function nearestRoomFloor(origin, hint) {
    const dirs = directions(origin, hint);
    let best = null;
    let bestScore = Infinity;
    for (const dir of dirs) {
      if (dir.y !== 0) continue;
      for (let dist = 0; dist <= 4.6; dist += 0.25) {
        const x = origin.x + dir.x * dist;
        const z = origin.z + dir.z * dist;
        const y = roomFloorY(x, z);
        if (y == null || y > LOOT.lowBlockMin) continue;
        const sample = { x, y: y + LOOT.radius + LOOT.skin, z };
        if (blocked(sample) || onLowBlock(sample)) continue;
        const score = dist + dir.bias;
        if (score < bestScore) {
          bestScore = score;
          best = sample;
        }
        break;
      }
    }
    return best;
  }

  function resolveSpawn(origin, hint) {
    const chest = {
      x: origin.x,
      y: origin.y + LOOT.chest,
      z: origin.z,
    };
    return nearestFree(chest, hint)
      ?? nearestRoomFloor(origin, hint)
      ?? nearestFree(origin, hint)
      ?? chest;
  }

  function scatterDir(from, to, hint) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const len = hypot2(dx, dz);
    if (len > 0.08) return { x: dx / len, z: dz / len };
    return hintDir(to, hint) ?? gateDir(to) ?? { x: 1, z: 0 };
  }

  function moveCast(item, dt) {
    item.vy -= LOOT.gravity * dt;
    const dx = item.vx * dt;
    const dy = item.vy * dt;
    const dz = item.vz * dt;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1e-5) {
      item.phase = 'rest';
      return;
    }
    const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
    const hit = world.castShape(
      { x: item.x, y: item.y, z: item.z },
      IDENTITY,
      dir,
      shape,
      0,
      dist,
      true,
      STATIC,
    );
    let travel = dist;
    if (hit) {
      const toi = Number.isFinite(hit.time_of_impact) ? hit.time_of_impact : dist;
      travel = Math.max(0, Math.min(dist, toi - LOOT.skin));
      item.vx = 0;
      item.vy = 0;
      item.vz = 0;
      item.phase = 'rest';
    }
    const slices = Math.max(1, Math.ceil(travel / 0.08));
    let x = item.x;
    let y = item.y;
    let z = item.z;
    for (let i = 1; i <= slices; i += 1) {
      const next = {
        x: item.x + dir.x * (travel * i) / slices,
        y: item.y + dir.y * (travel * i) / slices,
        z: item.z + dir.z * (travel * i) / slices,
      };
      if (blocked(next)) {
        item.vx = 0;
        item.vy = 0;
        item.vz = 0;
        item.phase = 'rest';
        break;
      }
      x = next.x;
      y = next.y;
      z = next.z;
    }
    item.x = x;
    item.y = y;
    item.z = z;
  }

  function relocate(item) {
    const floor = nearestRoomFloor(item.origin, item.hint) ?? nearestFree(item, item.hint);
    if (!floor) return;
    item.x = floor.x;
    item.y = floor.y;
    item.z = floor.z;
    item.vx = 0;
    item.vy = 0;
    item.vz = 0;
    item.phase = 'rest';
    item.home = { x: floor.x, y: floor.y, z: floor.z };
  }

  function badRest(item) {
    return blocked(item) || onLowBlock(item);
  }

  function magnetTo(item, player, dtMs) {
    if (!item.from) item.from = { x: item.x, y: item.y, z: item.z };
    item.magnet += dtMs;
    const s = Math.min(1, item.magnet / LOOT.magnetMs);
    const eased = s * s * (3 - 2 * s);
    const arc = Math.sin(s * Math.PI) * 0.35;
    item.x = item.from.x + (player.x - item.from.x) * eased;
    item.y = item.from.y + (player.y + 0.15 - item.from.y) * eased + arc;
    item.z = item.from.z + (player.z - item.from.z) * eased;
    return s >= 1;
  }

  return {
    blocked,
    inGate,
    spawn(origin, spec, hint) {
      const from = {
        x: origin?.x ?? 0,
        y: origin?.y ?? 0,
        z: origin?.z ?? 0,
      };
      const id = spec?.id ?? `${spec?.kind ?? 'soul'}-${seq}`;
      seq += 1;
      const chest = { x: from.x, y: from.y + LOOT.chest, z: from.z };
      const item = {
        id,
        kind: spec?.kind ?? 'soul',
        value: spec?.value ?? 0,
        x: chest.x,
        y: chest.y,
        z: chest.z,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        phase: 'scatter',
        magnet: 0,
        from: null,
        settled: false,
        pending: true,
        bob: (seq % 7) * 0.8,
        origin: from,
        hint: hint ? { x: hint.x, y: hint.y, z: hint.z } : null,
        home: chest,
      };
      items.push(item);
      return item;
    },
    step(dtMs, player, opts = {}) {
      const alive = opts.alive !== false && player;
      const ticks = Math.max(1, Math.min(8, Math.round(dtMs / (1000 / 60)) || 1));
      const sub = dtMs / ticks;
      const gained = [];
      for (let tick = 0; tick < ticks; tick += 1) {
        for (let i = items.length - 1; i >= 0; i -= 1) {
          const item = items[i];
          if (item.pending) {
            item.pending = false;
            const resolved = resolveSpawn(item.origin, item.hint);
            const dir = scatterDir(item.origin, resolved, item.hint);
            item.x = resolved.x;
            item.y = resolved.y;
            item.z = resolved.z;
            item.vx = dir.x * LOOT.scatter;
            item.vy = LOOT.hop;
            item.vz = dir.z * LOOT.scatter;
            item.home = { x: resolved.x, y: resolved.y, z: resolved.z };
          }
          item.age += sub;
          const planar = player ? hypot2(item.x - player.x, item.z - player.z) : Infinity;
          const originPlanar = player ? hypot2(item.origin.x - player.x, item.origin.z - player.z) : Infinity;
          // The whole configured value rides on this one pickup. If Korrath is
          // near the corpse, fly it in even when the rest pose was pushed aside.
          if (item.kind === 'soul' && alive && item.phase !== 'magnet'
            && (planar <= LOOT.magnetRange || originPlanar <= LOOT.magnetRange)) {
            item.phase = 'magnet';
            item.from = { x: item.x, y: item.y, z: item.z };
            item.vx = 0;
            item.vy = 0;
            item.vz = 0;
          }
          if (item.phase === 'magnet') {
            if (magnetTo(item, player, sub)) gained.push(items.splice(i, 1)[0]);
            continue;
          }
          if (item.phase === 'scatter') moveCast(item, sub / 1000);
          if (!item.settled && item.age >= LOOT.safetyMs) {
            item.settled = true;
            if (badRest(item) || item.y < 0) relocate(item);
          }
          if (item.kind !== 'soul' && alive && item.phase !== 'scatter') {
            const dy = Math.abs(item.y - player.y);
            if (planar <= LOOT.pickupRadius && dy < 1.3 && !blocked(item)) {
              gained.push(items.splice(i, 1)[0]);
            }
          }
        }
      }
      return gained;
    },
    list() {
      return items;
    },
  };
}
