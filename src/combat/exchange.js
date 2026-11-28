/**
 * Graybox hit tests. One connection per target per active window.
 * Sweep casts arrive with the physics milestone; this is a reach-and-cone test
 * using the spec's reach numbers.
 */

import {
  playerHitDamage,
  playerHitReach,
  playerKnockback,
  PRIEST,
  VITALS,
} from '../config/damage.js';

export function planarDistance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** 1 when `facing` (0 = +Z) looks at `to`. */
export function facingDot(facing, from, to) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-5) return 1;
  return (Math.sin(facing) * dx + Math.cos(facing) * dz) / dist;
}

export function inReach(from, to, reach, facing, { ring = false, minDot = 0.2 } = {}) {
  if (planarDistance(from, to) > reach) return false;
  if (ring) return true;
  return facingDot(facing, from, to) >= minDot;
}

/**
 * Priest active window vs Korrath.
 * Misses do not consume the window, so walking into it still hurts.
 * A connect (hit, block, parry, i-frame, god) consumes it.
 */
export function judgePriestStrike(priest, player, defense, config = PRIEST) {
  if (!priest.alive || priest.state !== 'swing' || priest.phase !== 'active' || priest.struck) {
    return 'miss';
  }
  if (!inReach(priest, player, config.swingReach, priest.facing, { minDot: config.swingDot })) {
    return 'miss';
  }
  if (defense.god) return 'god';
  if (defense.iFrame) return 'iframe';
  if (defense.parrying) return 'parry';
  if (defense.blocking && facingDot(defense.facing, player, priest) >= VITALS.blockDot) {
    return 'block';
  }
  return 'hit';
}

export function playerStrikeHits(player, facing, moveId, priests, already, heavyTier = 1) {
  const reach = playerHitReach(moveId);
  const damage = playerHitDamage(moveId, heavyTier);
  const hits = [];
  if (reach <= 0 || damage <= 0) return hits;
  const ring = moveId === 'light4';
  for (const priest of priests) {
    if (!priest.alive || already.has(priest.id)) continue;
    if (!inReach(player, priest, reach, facing, { ring, minDot: VITALS.attackDot })) continue;
    already.add(priest.id);
    hits.push({
      id: priest.id,
      damage,
      knockback: playerKnockback(moveId, heavyTier),
      moveId,
    });
  }
  return hits;
}
