/**
 * Procedural attack poses. Frame lengths live in combat.js (FRAMES).
 * These numbers only shape the graybox swing. Mechanics can tune them
 * without touching the hit windows.
 *
 * Windup plays over Startup, the arc over Active, the return over Recovery.
 * The trail is on only during Active.
 */

export const ANIM = {
  player: {
    /** Side-to-side light arc, radians. Lights alternate sign. */
    lightArc: 1.45,
    /** Light 4 spins wider than the earlier cuts. */
    light4Arc: 2.4,
    lightLean: 0.22,
    lightLunge: 0.16,
    /** Overhead slam, radians, indexed by charge tier 1..3. */
    heavyArc: [1.85, 2.2, 2.6],
    heavyLean: [0.28, 0.38, 0.5],
    heavyLunge: [0.12, 0.2, 0.28],
    /** How far the weapon cocks back during Startup, as a fraction of the arc. */
    anticipation: 0.72,
    restPitch: 0.2,
    restRoll: 0.08,
  },
  trail: {
    ghosts: 3,
    /** Metres the older ghosts sit behind the blade along the swing. */
    spacing: 0.22,
  },
  priest: {
    windupPitch: -1.2,
    windupLean: -0.4,
    strikePitch: 1.05,
    recoverLean: 0.7,
    flinchLean: -0.48,
    deathPitch: 1.4,
    /** Radians per millisecond of the windup glow pulse. */
    glowPulse: 0.018,
  },
  sparks: {
    count: 12,
    lifeMs: 200,
  },
  /** Ember trail and priest trail. */
  colors: {
    glaive: 0xff7a1a,
    priest: 0x3fbf9a,
    spark: 0xffb060,
  },
};

export function tierIndex(tier) {
  if (tier >= 3) return 2;
  if (tier === 2) return 1;
  return 0;
}
