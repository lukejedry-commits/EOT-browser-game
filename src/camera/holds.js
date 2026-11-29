/**
 * Story-shot holds. Times come from the subtitle sheet:
 * angel fade 0.3 + hold 4.0 + fade 0.6, then 1.0 s, then the reply holds 2.5 s,
 * then 0.5 s of tail = 8.9 s. Saph's two intro lines are 3.0 s with a 0.5 s gap,
 * plus 0.5 s of tail = 7.0 s.
 */

import { SUBTITLES, angelSpan } from '../config/subtitles.js';

export const HOLD_TAIL_S = 0.5;
export const SAPH_INTRO_LINE_S = 3;
export const SAPH_INTRO_GAP_S = 0.5;
export const SAPH_DEATH_HOLD_S = 10;
export const SAPH_DEATH_BLADE_S = 1.5;
export const ENDING_BLEND_S = 0.5;
export const GATE_PUSH_IN_S = 3;
export const GATE_PUSH_IN_M = 2;
/** Off-screen path doors. The Tide Gate does not use this. */
export const DOOR_HOLD_S = 1.5;

export function angelHoldSeconds(config = SUBTITLES) {
  const span = angelSpan(config);
  const replyEndMs = span.fadeOutEnd + config.replyDelayMs + config.replyHoldMs;
  return replyEndMs / 1000 + HOLD_TAIL_S;
}

export function saphEntranceHoldSeconds() {
  return SAPH_INTRO_LINE_S + SAPH_INTRO_GAP_S + SAPH_INTRO_LINE_S + HOLD_TAIL_S;
}

/** Close two-shot, then the blade, then the blend into the ending rail. */
export function saphDeathSchedule() {
  return [
    { t: 0, tag: 'story:saph-death', look: 'two-shot' },
    { t: SAPH_DEATH_HOLD_S, tag: 'story:saph-death', look: 'korrath-glaive' },
    { t: SAPH_DEATH_HOLD_S + SAPH_DEATH_BLADE_S, tag: 'story:ending', blend: ENDING_BLEND_S },
  ];
}
