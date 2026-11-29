/**
 * Heavy-only breakables. A hit counts during the Active window, the same
 * moment the glaive pose is in the strike arc. Tide Gate rubble breaks at
 * any charge tier. The coral wall uses its own minTier from level data.
 */

import { facingDot, planarDistance } from './exchange.js';

export function heavyMeetsTier(tier, minTier = 1) {
  const need = minTier >= 3 ? 3 : minTier === 2 ? 2 : 1;
  const have = tier >= 3 ? 3 : tier === 2 ? 2 : 1;
  return have >= need;
}

/**
 * @param {{ id: string, x: number, z: number, broken?: boolean, minTier?: number, reach?: number }} block
 * @param {{ moveId: string, tier?: number, active?: boolean, x: number, z: number, facing?: number }} hit
 */
export function tryBreak(block, hit) {
  if (!block || block.broken) return false;
  if (hit?.moveId !== 'heavy' || !hit.active) return false;
  if (!heavyMeetsTier(hit.tier ?? 1, block.minTier ?? 1)) return false;
  const reach = block.reach ?? 2.5;
  if (planarDistance(hit, block) > reach) return false;
  if (hit.facing != null && facingDot(hit.facing, hit, block) < 0.15) return false;
  block.broken = true;
  return true;
}
