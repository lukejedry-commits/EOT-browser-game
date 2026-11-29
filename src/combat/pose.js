/**
 * Pure swing poses. No three.js. The scene copies these onto the arm pivot.
 * Damage stays on the combat clock's Active phase; the pose is in the
 * strike arc for that same window so the hit and the mesh agree.
 */

import { phaseAt } from '../config/combat.js';
import { ANIM, tierIndex } from '../config/anim.js';

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function smooth(value) {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function lightSide(moveId) {
  if (moveId === 'light2' || moveId === 'light5') return -1;
  if (moveId === 'light4') return 1;
  return 1;
}

function arcFor(moveId, tier) {
  if (moveId === 'heavy') return ANIM.player.heavyArc[tierIndex(tier)];
  if (moveId === 'light4') return ANIM.player.light4Arc;
  return ANIM.player.lightArc;
}

/**
 * @param {string | null} moveId
 * @param {number} elapsed
 * @param {{ startup: number, active: number, recovery?: number } | null} move
 * @param {{ tier?: number }} [options]
 */
export function swingPose(moveId, elapsed, move, options = {}) {
  const tier = options.tier ?? 1;
  const phase = phaseAt(move, elapsed);
  const rest = {
    phase,
    armPitch: ANIM.player.restPitch,
    armRoll: ANIM.player.restRoll,
    lean: 0,
    lunge: 0,
    trail: 0,
    side: 1,
  };
  if (!move || phase === 'idle' || phase === 'done') return rest;

  const arc = arcFor(moveId, tier);
  const heavy = moveId === 'heavy';
  const side = heavy ? 1 : lightSide(moveId);
  const leanAmp = heavy ? ANIM.player.heavyLean[tierIndex(tier)] : ANIM.player.lightLean;
  const lungeAmp = heavy ? ANIM.player.heavyLunge[tierIndex(tier)] : ANIM.player.lightLunge;
  const back = arc * ANIM.player.anticipation;

  let t = 0;
  if (phase === 'startup') t = move.startup > 0 ? clamp01(elapsed / move.startup) : 1;
  else if (phase === 'active') {
    t = move.active > 0 ? clamp01((elapsed - move.startup) / move.active) : 1;
  } else {
    const start = move.startup + move.active;
    const rec = move.recovery ?? 0;
    t = rec > 0 ? clamp01((elapsed - start) / rec) : 1;
  }
  const s = smooth(t);

  let swing;
  let lean;
  let lunge;
  if (phase === 'startup') {
    swing = -back * s;
    lean = -leanAmp * s;
    lunge = 0;
  } else if (phase === 'active') {
    swing = -back + (arc + back) * s;
    lean = -leanAmp + leanAmp * 1.6 * s;
    lunge = lungeAmp * Math.sin(s * Math.PI);
  } else {
    swing = arc * (1 - s);
    lean = leanAmp * 0.6 * (1 - s);
    lunge = lungeAmp * 0.25 * (1 - s);
  }

  if (heavy) {
    return {
      phase,
      armPitch: ANIM.player.restPitch + swing,
      armRoll: 0.05,
      lean,
      lunge,
      trail: phase === 'active' ? 1 : 0,
      side: 1,
    };
  }
  return {
    phase,
    armPitch: ANIM.player.restPitch + Math.abs(swing) * 0.15,
    armRoll: ANIM.player.restRoll + swing * side,
    lean: lean * side,
    lunge,
    trail: phase === 'active' ? 1 : 0,
    side,
  };
}

/** Weapon tip in world metres, relative to the actor origin. */
export function weaponTip(origin, facing, pose) {
  const shoulder = { x: 0.22, y: 1.05, z: 0.08 };
  const reach = 0.95;
  const pitch = pose?.armPitch ?? 0;
  const roll = pose?.armRoll ?? 0;
  const localX = shoulder.x + Math.sin(roll) * reach;
  const localY = shoulder.y + Math.cos(pitch) * 0.15 - Math.abs(roll) * 0.05;
  const localZ = shoulder.z + Math.cos(roll) * Math.sin(pitch) * reach * 0.25
    + Math.cos(pitch) * reach * 0.85;
  const sin = Math.sin(facing);
  const cos = Math.cos(facing);
  return {
    x: origin.x + localX * cos + localZ * sin,
    y: origin.y + localY,
    z: origin.z - localX * sin + localZ * cos,
  };
}

/**
 * Priest graybox pose from the mind state. Windup (including the gap before
 * hit 2, and the longer every-third swing) holds the raised arm the whole time.
 */
export function priestPose(priest, config) {
  const idle = {
    armPitch: 0.35,
    lean: 0,
    trail: 0,
    glow: 0,
    flinch: 0,
    collapse: 0,
  };
  if (!priest) return idle;
  if (priest.state === 'death') {
    const t = Math.min(1, priest.timer / Math.max(1, config.deathMs));
    return {
      armPitch: 0.9,
      lean: ANIM.priest.deathPitch * t,
      trail: 0,
      glow: 0,
      flinch: 0,
      collapse: t,
    };
  }
  if (priest.state === 'hit' || priest.state === 'stagger') {
    return {
      armPitch: 0.5,
      lean: ANIM.priest.flinchLean,
      trail: 0,
      glow: 0,
      flinch: 1,
      collapse: 0,
    };
  }
  const telling = priest.state === 'windup' || (priest.state === 'swing' && priest.phase === 'gap');
  if (telling) {
    const raise = Math.min(1, priest.timer / 160);
    const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(priest.timer * ANIM.priest.glowPulse));
    return {
      armPitch: ANIM.priest.windupPitch * raise,
      lean: ANIM.priest.windupLean * raise,
      trail: 0,
      glow: pulse,
      flinch: 0,
      collapse: 0,
    };
  }
  if (priest.state === 'swing' && priest.phase === 'active') {
    const t = config.hitActiveMs > 0 ? Math.min(1, priest.timer / config.hitActiveMs) : 1;
    const s = smooth(t);
    return {
      armPitch: ANIM.priest.windupPitch + (ANIM.priest.strikePitch - ANIM.priest.windupPitch) * s,
      lean: ANIM.priest.windupLean * (1 - s) + 0.25 * s,
      trail: 1,
      glow: 0.25,
      flinch: 0,
      collapse: 0,
    };
  }
  if (priest.state === 'recover') {
    const t = config.recoverMs > 0 ? Math.min(1, priest.timer / config.recoverMs) : 1;
    return {
      armPitch: 0.85,
      lean: ANIM.priest.recoverLean * smooth(t),
      trail: 0,
      glow: 0,
      flinch: 0,
      collapse: 0,
      slump: smooth(t),
    };
  }
  return idle;
}
