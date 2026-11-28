/**
 * Traversal-gap penalty and arena-edge death.
 * Gap: 0.5 s fade, respawn on the near lip, −10 HP. That HP hitting 0 is a death.
 * Anywhere else below killY (arena edges included) is a death.
 */

import { FALL } from '../config/damage.js';
import { GAP, SPAWN } from '../scenes/level-data.js';

export function inTraversalGap(position, gap = GAP) {
  return position.z > gap.minZ
    && position.z < gap.maxZ
    && position.x > gap.minX
    && position.x < gap.maxX;
}

/** 'none' | 'gap' | 'arena' */
export function classifyFall(position, gap = GAP) {
  if (position.y >= gap.killY) return 'none';
  return inTraversalGap(position, gap) ? 'gap' : 'arena';
}

/** Last safe ground, clamped to the near lip so the respawn is not in the hole. */
export function gapRespawn(safe, gap = GAP) {
  const nearZ = gap.minZ - 0.6;
  return {
    x: safe?.x ?? 0,
    y: SPAWN.y,
    z: Math.min(safe?.z ?? nearZ, nearZ),
  };
}

/**
 * Fade state. `note` starts a fall. `step` finishes it after FALL.fadeMs.
 * God mode still plays the gap fade but the damage is 0 and it cannot kill.
 * An arena fall is always a death, god included: it is not HP damage.
 */
export function createFallState() {
  let mode = 'play';
  let elapsed = 0;

  return {
    mode: () => mode,
    busy: () => mode === 'gap' || mode === 'death',
    fade() {
      if (mode === 'gap' || mode === 'death') return Math.min(1, elapsed / FALL.fadeMs);
      if (mode === 'fadeIn') return Math.max(0, 1 - elapsed / FALL.fadeInMs);
      return 0;
    },
    note(position) {
      if (mode !== 'play') return null;
      const kind = classifyFall(position);
      if (kind === 'none') return null;
      mode = kind === 'gap' ? 'gap' : 'death';
      elapsed = 0;
      return mode;
    },
    /** Combat death uses the same fade as an arena fall, then the checkpoint. */
    forceDeath() {
      if (mode === 'death') return;
      mode = 'death';
      elapsed = 0;
    },
    /**
     * @param {number} dtMs
     * @param {number} hp current HP, read before the penalty
     * @param {boolean} god
     * @returns {{ event: null | 'gap' | 'death', damage: number }}
     */
    step(dtMs, hp, god = false) {
      if (mode === 'play') return { event: null, damage: 0 };
      elapsed += dtMs;
      if ((mode === 'gap' || mode === 'death') && elapsed + 1e-6 >= FALL.fadeMs) {
        const wasGap = mode === 'gap';
        mode = 'fadeIn';
        elapsed = 0;
        if (!wasGap) return { event: 'death', damage: 0 };
        const damage = god ? 0 : FALL.penalty;
        const died = !god && hp - damage <= 0;
        if (died) return { event: 'death', damage };
        return { event: 'gap', damage };
      }
      if (mode === 'fadeIn' && elapsed >= FALL.fadeInMs) {
        mode = 'play';
        elapsed = 0;
      }
      return { event: null, damage: 0 };
    },
  };
}
