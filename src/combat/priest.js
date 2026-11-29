/**
 * Drowned Priest mind. Times are milliseconds of step() time.
 *
 * idle → approach → windup (0.5 s, +0.25 s every 3rd swing) → 2-hit swing → recover.
 * Death is an animation. Launch and grab are stubs.
 */

import { PRIEST, windupForSwing } from '../config/damage.js';

/**
 * Slots sit off the center lane (x = 0) so a sprint from the colonnade
 * into the Tide Gate is not body-blocked. Extra slots fill `?priests=N`.
 */
/** Capsule used for static collision. Center sits on `priest.y`. */
export const PRIEST_BODY = {
  radius: 0.34,
  halfHeight: 0.46,
};

export const PRIEST_SLOTS = [
  { x: -8, y: 0.9, z: 56 },
  { x: 8, y: 0.9, z: 56 },
  { x: 0, y: 0.9, z: 46.2 },
  { x: -8, y: 0.9, z: 49 },
  { x: 8, y: 0.9, z: 49 },
  { x: -5, y: 0.9, z: 59 },
  { x: 5, y: 0.9, z: 59 },
  { x: -11, y: 0.9, z: 52 },
  { x: 11, y: 0.9, z: 52 },
  { x: 0, y: 0.9, z: 59 },
  { x: -11, y: 0.9, z: 46 },
  { x: 11, y: 0.9, z: 46 },
];

export function createPriest(id, origin, config = PRIEST) {
  return {
    id,
    x: origin.x,
    y: origin.y ?? 0.9,
    z: origin.z,
    facing: origin.facing ?? 0,
    hp: config.maxHp,
    maxHp: config.maxHp,
    state: 'idle',
    timer: 0,
    /** Completed swings. The windup in progress is swing + 1. */
    swing: 0,
    hit: 0,
    phase: 'idle',
    alive: true,
    awake: true,
    windingUp: false,
    weight: config.weight,
    struck: false,
    flashMs: 0,
    dropped: false,
    knockMs: 0,
    kx: 0,
    kz: 0,
    /** TODO: launcher (L-L-H) is not wired. */
    launched: false,
    /** TODO: finisher grab is not wired. */
    grabbed: false,
  };
}

export function spawnPriests(count, slots = PRIEST_SLOTS) {
  const n = Math.max(0, Math.min(slots.length, count | 0));
  const priests = [];
  for (let i = 0; i < n; i += 1) {
    priests.push(createPriest(`priest-${i}`, slots[i]));
  }
  return priests;
}

function face(priest, player) {
  const dx = player.x - priest.x;
  const dz = player.z - priest.z;
  if (dx * dx + dz * dz > 1e-6) priest.facing = Math.atan2(dx, dz);
}

function enter(priest, state) {
  priest.state = state;
  priest.timer = 0;
  priest.windingUp = state === 'windup';
  if (state === 'windup') {
    priest.phase = 'windup';
    priest.hit = 0;
    priest.struck = false;
  }
  if (state === 'swing') {
    priest.phase = 'active';
    priest.hit = 1;
    priest.struck = false;
    priest.windingUp = false;
  }
}

/** TODO stub. Mechanics: L-L-H launches a Drowned Priest. Not simulated. */
export function tryLaunch(priest) {
  if (!priest?.alive) return { ok: false, todo: 'launch' };
  return { ok: false, todo: 'launch' };
}

/** TODO stub. F on a stunned priest or one at ≤30% HP. No fail state. Not simulated. */
export function tryGrab(priest) {
  if (!priest?.alive) return { ok: false, todo: 'grab' };
  const ready = priest.state === 'stagger' || priest.state === 'hit' || priest.hp <= priest.maxHp * 0.3;
  return { ok: false, todo: 'grab', ready };
}

export function hurtPriest(priest, amount, config = PRIEST) {
  if (!priest.alive || priest.state === 'death') {
    return { killed: false, hp: 0, ignored: true };
  }
  const applied = Math.max(0, amount);
  priest.hp = Math.max(0, priest.hp - applied);
  priest.flashMs = config.flashMs;
  if (priest.hp <= 0) {
    priest.hp = 0;
    priest.alive = false;
    priest.windingUp = false;
    priest.state = 'death';
    priest.phase = 'death';
    priest.timer = 0;
    priest.struck = true;
    return { killed: true, hp: 0, ignored: false };
  }
  // Active frames keep their poise so a light cannot erase the 2-hit tell.
  if (priest.state !== 'swing') {
    priest.state = 'hit';
    priest.phase = 'hit';
    priest.timer = 0;
    priest.windingUp = false;
  }
  return { killed: false, hp: priest.hp, ignored: false };
}

export function staggerPriest(priest) {
  if (!priest.alive) return;
  priest.state = 'stagger';
  priest.phase = 'stagger';
  priest.timer = 0;
  priest.windingUp = false;
  priest.struck = true;
}

export function shovePriest(priest, dirX, dirZ, speed) {
  const len = Math.hypot(dirX, dirZ) || 1;
  priest.kx = (dirX / len) * speed;
  priest.kz = (dirZ / len) * speed;
  priest.knockMs = 250;
}

function applyKnock(priest, dtMs) {
  if (priest.knockMs <= 0) return;
  const dt = dtMs / 1000;
  const scale = priest.knockMs / 250;
  priest.x += priest.kx * scale * dt;
  priest.z += priest.kz * scale * dt;
  priest.knockMs = Math.max(0, priest.knockMs - dtMs);
}

/**
 * Advance one priest. `player` is `{ x, z }`.
 * A strike event fires once when the active window opens; the scene decides
 * whether it connects and then sets `priest.struck`.
 */
export function stepPriest(priest, dtMs, player, config = PRIEST) {
  const events = [];
  if (priest.flashMs > 0) priest.flashMs = Math.max(0, priest.flashMs - dtMs);
  if (priest.dropped) return events;

  if (priest.state === 'death') {
    priest.timer += dtMs;
    priest.windingUp = false;
    applyKnock(priest, dtMs);
    if (!priest.lootSent) {
      priest.lootSent = true;
      events.push({ type: 'drop', id: priest.id, kind: config.dropKind });
    }
    if (!priest.dropped && priest.timer >= config.deathMs + config.dissolveMs) {
      priest.dropped = true;
    }
    return events;
  }

  if (!priest.alive) return events;
  applyKnock(priest, dtMs);

  if (priest.state === 'hit' || priest.state === 'stagger') {
    priest.timer += dtMs;
    priest.windingUp = false;
    const limit = priest.state === 'stagger' ? config.staggerMs : config.hitStunMs;
    if (priest.timer >= limit) enter(priest, 'idle');
    return events;
  }

  const target = player ?? { x: priest.x, z: priest.z + 99 };
  const dist = Math.hypot(target.x - priest.x, target.z - priest.z);
  face(priest, target);

  if (priest.state === 'idle') {
    priest.timer += dtMs;
    priest.windingUp = false;
    if (dist <= config.aggroRange && priest.timer >= config.idleMs) {
      enter(priest, dist <= config.meleeRange ? 'windup' : 'approach');
    }
    return events;
  }

  if (priest.state === 'approach') {
    priest.windingUp = false;
    if (dist > config.aggroRange * 1.4) {
      enter(priest, 'idle');
      return events;
    }
    if (dist <= config.meleeRange) {
      enter(priest, 'windup');
      return events;
    }
    const step = config.approachSpeed * (dtMs / 1000);
    const dx = target.x - priest.x;
    const dz = target.z - priest.z;
    const len = dist || 1;
    priest.x += (dx / len) * Math.min(step, dist - config.meleeRange * 0.85);
    priest.z += (dz / len) * Math.min(step, dist - config.meleeRange * 0.85);
    return events;
  }

  if (priest.state === 'windup') {
    priest.timer += dtMs;
    priest.windingUp = true;
    const need = windupForSwing(priest.swing + 1, config);
    if (priest.timer >= need) {
      priest.swing += 1;
      enter(priest, 'swing');
      events.push({ type: 'active', id: priest.id, hit: 1, swing: priest.swing });
    }
    return events;
  }

  if (priest.state === 'swing') {
    priest.timer += dtMs;
    priest.windingUp = priest.phase === 'gap';
    if (priest.phase === 'active') {
      if (!priest.struck && priest.timer <= dtMs) {
        events.push({
          type: 'strike',
          id: priest.id,
          hit: priest.hit,
          swing: priest.swing,
          damage: config.swingDamage,
        });
      }
      if (priest.timer >= config.hitActiveMs) {
        if (priest.hit >= 2) enter(priest, 'recover');
        else {
          priest.phase = 'gap';
          priest.timer = 0;
          priest.windingUp = true;
        }
      }
    } else if (priest.timer >= config.hitGapMs) {
      priest.hit = 2;
      priest.phase = 'active';
      priest.timer = 0;
      priest.struck = false;
      events.push({ type: 'active', id: priest.id, hit: 2, swing: priest.swing });
    }
    return events;
  }

  if (priest.state === 'recover') {
    priest.timer += dtMs;
    if (priest.timer >= config.recoverMs) enter(priest, 'idle');
  }
  return events;
}

/** Soft separation so priests do not stack. Does not move the player. */
export function separatePriests(priests, radius = 0.55) {
  const live = priests.filter((priest) => priest.alive);
  for (let i = 0; i < live.length; i += 1) {
    for (let j = i + 1; j < live.length; j += 1) {
      const a = live[i];
      const b = live[j];
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      let dist = Math.hypot(dx, dz);
      const need = radius * 2;
      if (dist >= need) continue;
      if (dist < 1e-4) {
        dx = 1;
        dz = 0;
        dist = 1;
      }
      const push = (need - dist) * 0.5;
      a.x -= (dx / dist) * push;
      a.z -= (dz / dist) * push;
      b.x += (dx / dist) * push;
      b.z += (dz / dist) * push;
    }
  }
}

/** Camera list. Windup is priority. Dead priests drop out. */
export function priestAttackers(priests) {
  const out = [];
  for (const priest of priests) {
    if (!priest.alive || priest.dropped) continue;
    out.push({
      id: priest.id,
      x: priest.x,
      y: priest.y + 0.7,
      z: priest.z,
      windingUp: priest.windingUp === true,
      weight: priest.weight ?? 1,
      awake: priest.awake !== false,
      alive: true,
    });
  }
  return out;
}
