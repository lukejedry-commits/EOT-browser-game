/** Vertical follow target. Jumps do not move it. */

export const FALL_RETARGET_M = 1.5;

/**
 * Last grounded height. While airborne, hold it unless he has dropped more
 * than `fall` meters below it. Landing (grounded) copies the new height.
 */
export function stepGroundY(groundY, y, grounded, fall = FALL_RETARGET_M) {
  if (grounded) return y;
  if (y < groundY - fall) return y;
  return groundY;
}
