/**
 * Korrath's HP and MP. No stamina and no passive regen.
 * HP clamps to the current max (100, or 125 with Tempered Flesh).
 */

import { VITALS } from '../config/damage.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createVitals({
  maxHp = VITALS.baseHp,
  maxMp = VITALS.baseMp,
  god = false,
} = {}) {
  let hp = maxHp;
  let mp = maxMp;
  let maxH = maxHp;
  let maxM = maxMp;
  let iFrameMs = 0;
  let hitStunMs = 0;
  let dead = false;
  let godMode = Boolean(god);
  let lowBarkArmed = true;

  function snapshot() {
    return { hp, mp, maxHp: maxH, maxMp: maxM };
  }

  return {
    hp: () => hp,
    mp: () => mp,
    maxHp: () => maxH,
    maxMp: () => maxM,
    dead: () => dead,
    god: () => godMode,
    iFrame: () => iFrameMs > 0,
    iFrameMs: () => iFrameMs,
    hitStunMs: () => hitStunMs,
    lowHp: () => maxH > 0 && hp / maxH <= VITALS.lowHpRatio,
    setGod(next) { godMode = Boolean(next); },
    /**
     * Raise or lower the max. `grant` is added to current HP (Tempered Flesh
     * passes the +25 so a full bar stays full).
     */
    setMaxHp(next, { grant = 0 } = {}) {
      maxH = Math.max(1, next);
      hp = clamp(hp + grant, 0, maxH);
      if (hp > VITALS.lowHpRatio * maxH) lowBarkArmed = true;
      return hp;
    },
    /**
     * `source: 'hit'` respects i-frames and hit-stun.
     * `source: 'fall'` always applies (unless god) and does not grant i-frames.
     * God mode reports no damage and never dies from it.
     */
    apply(amount, { source = 'hit' } = {}) {
      if (dead) return { hp: 0, applied: 0, died: true, ignored: true };
      if (godMode) return { hp, applied: 0, died: false, ignored: true };
      if (source === 'hit' && iFrameMs > 0) {
        return { hp, applied: 0, died: false, ignored: true };
      }
      const applied = Math.max(0, amount);
      hp = clamp(hp - applied, 0, maxH);
      const died = hp <= 0;
      if (died) {
        hp = 0;
        dead = true;
        iFrameMs = 0;
        hitStunMs = 0;
      } else if (source === 'hit' && applied > 0) {
        hitStunMs = VITALS.hitStunMs;
        iFrameMs = VITALS.hitIFrameMs;
      }
      return { hp, applied, died, ignored: false };
    },
    heal(amount) {
      if (dead) return hp;
      const before = hp;
      hp = clamp(hp + Math.max(0, amount), 0, maxH);
      if (hp > VITALS.lowHpRatio * maxH) lowBarkArmed = true;
      return hp - before;
    },
    gainMp(amount) {
      const before = mp;
      mp = clamp(mp + amount, 0, maxM);
      return mp - before;
    },
    /** True the first time HP is at the low-bark line until it rises again. */
    takeLowBark() {
      if (!this.lowHp() || !lowBarkArmed) return false;
      lowBarkArmed = false;
      return true;
    },
    /** No passive regen. Only i-frames and hit-stun tick down. */
    step(dtMs) {
      if (iFrameMs > 0) iFrameMs = Math.max(0, iFrameMs - dtMs);
      if (hitStunMs > 0) hitStunMs = Math.max(0, hitStunMs - dtMs);
    },
    refill() {
      dead = false;
      hp = maxH;
      mp = maxM;
      iFrameMs = 0;
      hitStunMs = 0;
      lowBarkArmed = true;
    },
    snapshot,
    restore(saved) {
      maxH = Math.max(1, saved?.maxHp ?? maxH);
      maxM = Math.max(1, saved?.maxMp ?? maxM);
      hp = clamp(saved?.hp ?? maxH, 0, maxH);
      mp = clamp(saved?.mp ?? maxM, 0, maxM);
      dead = hp <= 0;
      iFrameMs = 0;
      hitStunMs = 0;
      lowBarkArmed = !this.lowHp();
    },
  };
}
