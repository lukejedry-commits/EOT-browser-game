/**
 * HP, MP, fall, and Drowned Priest numbers.
 *
 * Values marked SPEC are from mechanics-section.md (frame table, resources,
 * falling, enemy list, orb drops). Values marked DEFAULT are not given a
 * number in the spec; they are the graybox tunables for this milestone.
 * Launch and grab stay stubs (see tryLaunch / tryGrab).
 */

import { COMBAT } from './combat.js';

export const VITALS = {
  /** SPEC. Tempered Flesh adds HP_BONUS on top (economy.js). */
  baseHp: 100,
  /** SPEC. */
  baseMp: 100,
  /** SPEC. Health orb. */
  healthOrb: 15,
  /** SPEC. MP orb. */
  mpOrb: 20,
  /** SPEC. */
  lightMp: 2,
  heavyMp: 4,
  parryMp: 10,
  /**
   * DEFAULT. Brief hit-stun. Shorter than the priest's gap between hits so
   * the second hit of a 2-hit swing still lands if the dodge missed.
   */
  hitStunMs: 160,
  /** DEFAULT. Brief i-frames after a connected hit. Shorter than hitGapMs. */
  hitIFrameMs: 90,
  /** DEFAULT. bark_low_hp once HP falls to this fraction of max. */
  lowHpRatio: 0.3,
  /**
   * DEFAULT. Holding block negates a priest swing from the front.
   * The spec names block but does not give chip damage.
   */
  blockDot: 0.35,
  /** DEFAULT. Forward attacks use a cone. Light 4 is a ring and ignores this. */
  attackDot: 0.2,
};

/** SPEC frame-table damage. Heavy tiers come from COMBAT (22 / 33 / 45). */
export const PLAYER_DAMAGE = {
  light1: 8,
  light2: 8,
  light3: 8,
  light4: 12,
  /** DEFAULT. The frame table has no separate fifth hit; it matches lights 1–3. */
  light5: 8,
};

/**
 * Reach in metres.
 * SPEC: light 4 ring 3.5 m, heavy 2.5 m forward.
 * DEFAULT: lights 1–3 and 5 use 2.4 m, the middle of the 1.0–3.5 m swept arc.
 */
export const PLAYER_REACH = {
  light: 2.4,
  light4: 3.5,
  heavy: 2.5,
};

/** SPEC knockback from the frame table. Charged heavies use COMBAT.tiers. */
export const KNOCKBACK = {
  light: 1.5,
  light4: 3,
  /** SPEC. Decays over this long, capped at 8 m/s. */
  decayMs: 250,
  cap: 8,
  /** DEFAULT. Priest swing shove on Korrath. The spec numbers player hits, not this. */
  priest: 2,
};

export const FALL = {
  /** SPEC. */
  penalty: 10,
  /** SPEC. Fade before the near-edge respawn. */
  fadeMs: 500,
  /** DEFAULT. Fade back in after the respawn or the checkpoint restart. */
  fadeInMs: 250,
  /** SPEC. Arena (and any non-gap void) is a death, not a −10. */
  arenaKills: true,
};

export const PRIEST = {
  /** SPEC. */
  maxHp: 40,
  /** SPEC. */
  swingDamage: 12,
  /** SPEC. */
  windupMs: 500,
  /** SPEC. Every 3rd swing. */
  delayEvery: 3,
  /** SPEC. Added on top of windupMs. */
  delayExtraMs: 250,
  /** SPEC. Red souls. Health and MP orbs are also dropped (see otherDropsFor). */
  redSouls: 25,
  weight: 1,
  /** DEFAULT. How the 2-hit swing is timed. */
  aggroRange: 12,
  meleeRange: 1.7,
  swingReach: 1.9,
  /** DEFAULT. Priest only connects in front of himself. */
  swingDot: 0.15,
  approachSpeed: 2.4,
  /** Active window of each swing. The arm is in the strike arc for this long. */
  hitActiveMs: 150,
  /**
   * Windup into hit 2. Longer than VITALS.hitIFrameMs so the second hit is
   * not i-framed. The priest holds the raised-arm tell for this whole gap.
   */
  hitGapMs: 300,
  /** Punish window. The priest stays slumped for this long. */
  recoverMs: 600,
  idleMs: 180,
  /** DEFAULT. Flinch. Does not cancel an active swing window. */
  hitStunMs: 200,
  /** DEFAULT. Parry stagger. Spec: parry staggers non-boss enemies. */
  staggerMs: 800,
  /** DEFAULT. Death clip length. Dissolve after it is the spec's 0.4 s. */
  deathMs: 700,
  /** SPEC. Sea-green dissolve. Graphics. */
  dissolveMs: 400,
  /** SPEC. Hit flash. */
  flashMs: 60,
  dropKind: 'priest',
};

/** SPEC. Wave 1 only. Later waves are not spawned. */
export const ARENA_WAVE_PRIESTS = 3;

/** SPEC hit-stop. Motion freeze; the world step still runs. */
export const HIT_STOP = {
  light: 60,
  heavy: 110,
};

export function playerHitDamage(moveId, heavyTier = 1) {
  if (moveId === 'heavy') {
    const tier = heavyTier === 3 ? 3 : heavyTier === 2 ? 2 : 1;
    return COMBAT.tiers[tier].damage;
  }
  if (moveId === 'light4') return PLAYER_DAMAGE.light4;
  if (moveId === 'light5') return PLAYER_DAMAGE.light5;
  if (moveId === 'light1' || moveId === 'light2' || moveId === 'light3') {
    return PLAYER_DAMAGE[moveId];
  }
  return 0;
}

export function playerHitReach(moveId) {
  if (moveId === 'heavy') return PLAYER_REACH.heavy;
  if (moveId === 'light4') return PLAYER_REACH.light4;
  if (typeof moveId === 'string' && moveId.startsWith('light')) return PLAYER_REACH.light;
  return 0;
}

export function playerKnockback(moveId, heavyTier = 1) {
  if (moveId === 'heavy') {
    const tier = heavyTier === 3 ? 3 : heavyTier === 2 ? 2 : 1;
    return Math.min(KNOCKBACK.cap, COMBAT.tiers[tier].knockback);
  }
  if (moveId === 'light4') return KNOCKBACK.light4;
  if (typeof moveId === 'string' && moveId.startsWith('light')) return KNOCKBACK.light;
  return 0;
}

export function hitStopFor(moveId) {
  return moveId === 'heavy' ? HIT_STOP.heavy : HIT_STOP.light;
}

/** 1-based swing index. Swings 3, 6, 9… add the extra delay. */
export function windupForSwing(swingNumber, config = PRIEST) {
  const n = Math.max(1, swingNumber | 0);
  const delayed = n % config.delayEvery === 0;
  return config.windupMs + (delayed ? config.delayExtraMs : 0);
}

/** `?priests=`. Missing or non-numeric keeps the wave-1 count. */
export function priestCountFromQuery(raw, fallback = ARENA_WAVE_PRIESTS) {
  if (raw == null || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(12, Math.floor(value)));
}

/** `?god=1` ignores HP loss. */
export function godFromQuery(raw) {
  return raw === '1';
}

/**
 * How many hits of `damage` it takes to finish a priest.
 * Returns the hit that crosses 0.
 */
export function hitsToKill(damage, hp = PRIEST.maxHp) {
  const hit = Math.max(0, damage);
  if (hit <= 0) return Infinity;
  return Math.ceil(hp / hit);
}
