/** Graybox measures. Colliders are authored here, separate from the meshes. */

import { CORAL_WALL } from '../config/economy.js';

export const CEILING_Y = 6;
export const RUBBLE_VISIBLE_HEIGHT = 2.2;
export const GATE_TRAVEL = 3.5;
export const IDOL_HEIGHT = 1.4;
export const WEDGED_OPENING = IDOL_HEIGHT;
export const COLONNADE_GAP = 4.25;
export const THRESHOLD_HEIGHT = 2.2;
export const SAPH_HEIGHT = 4.5;

/**
 * Under the portcullis. Soul drops still treat this volume as unsafe.
 * Korrath is no longer teleported just for standing here.
 */
export const GATE_PUSH_ZONE = {
  minX: -2.2,
  maxX: 2.2,
  minY: 0,
  maxY: 2.2,
  minZ: 80.2,
  maxZ: 82.4,
};

export const GATE_PUSH_SAFE = { x: 0, z: 78.4 };

/** The moving slab. Normal is ±Z. The room Korrath cranks from is −Z. */
export const GATE_SLAB = {
  x: 0,
  z: 81.2,
  halfX: 2.1,
  halfZ: 0.4,
};

export const TIDE_BLOCKERS = [
  { id: 'rubble', maxY: CEILING_Y, visibleHeight: RUBBLE_VISIBLE_HEIGHT },
  { id: 'portcullis', maxY: CEILING_Y, visibleHeight: GATE_TRAVEL },
  { id: 'gate_jamb', maxY: CEILING_Y, visibleHeight: 2.2 },
];

export function pushZoneEnabled(wedged) {
  return !wedged;
}

export function containsZone(zone, point) {
  return point.x >= zone.minX && point.x <= zone.maxX
    && point.y >= zone.minY && point.y <= zone.maxY
    && point.z >= zone.minZ && point.z <= zone.maxZ;
}

/**
 * Nudge Korrath out of the slab only while its bottom edge is below his head
 * and below stand height. The move is the shortest step along the gate normal
 * toward the side he came from. A raised gate never teleports him.
 */
export function resolveGatePush({
  wedged,
  position,
  bottom = 0,
  headY = null,
  standHeight = 1.8,
  radius = 0.35,
  fromZ = null,
  slab = GATE_SLAB,
}) {
  if (!position || !pushZoneEnabled(wedged)) return { shoved: false, position };
  if (bottom >= standHeight - 1e-3) return { shoved: false, position };
  const head = headY == null ? position.y + standHeight * 0.5 : headY;
  if (bottom >= head - 1e-3) return { shoved: false, position };
  const skin = radius + 0.04;
  const inX = Math.abs(position.x - slab.x) <= slab.halfX + skin;
  const inZ = Math.abs(position.z - slab.z) <= slab.halfZ + skin;
  if (!inX || !inZ) return { shoved: false, position };
  const originZ = fromZ == null ? position.z : fromZ;
  const side = originZ > slab.z + 0.02 ? 1 : -1;
  const face = slab.z + side * (slab.halfZ + skin);
  const alreadyOut = side > 0 ? position.z >= face - 1e-3 : position.z <= face + 1e-3;
  if (alreadyOut) return { shoved: false, position };
  return {
    shoved: true,
    position: { x: position.x, y: position.y, z: face },
  };
}

export function wedgedOpening(wedged) {
  return wedged ? WEDGED_OPENING : 0;
}

export function canCrawlOpening(capsuleHeight, wedged = true) {
  const opening = wedgedOpening(wedged);
  return opening >= 1.3 && capsuleHeight <= opening;
}

/**
 * Heavy breakables. Rubble clears at any charge tier. The coral wall in
 * front of Urn C stays until the configured tier (Charge III).
 */
export const BREAKABLES = [
  { id: 'rubble', x: -5, z: 76, minTier: 1, reach: 2.8 },
  { id: 'coral', x: CORAL_WALL.x, z: CORAL_WALL.z, minTier: 3, reach: 2.8 },
];

/**
 * First open room past the colonnade gap. Full extents match the graybox
 * solids. Soul and orb drops must not come to rest inside these.
 */
export const ARENA_BLOCKS = [
  { id: 'past-gap-west', x: -6, y: 0.5, z: 52, w: 4, h: 1, d: 4 },
  { id: 'past-gap-east', x: 4, y: 0.7, z: 56, w: 3, h: 1.4, d: 3 },
];

export const CRANK_AT = { x: 7.2, z: 73, reach: 2.2 };
export const GATE_SLOT = { x: 0, z: 80.2, reach: 2.2 };
/** East arena exit. Off the gate-camera rays. */
export const ARENA_EXIT = { x: 14, z: 53.2, reach: 2.2, gapZ: 1, gapX: 0.45 };

export const SPAWN = { x: 0, y: 1.05, z: 7.4 };

export const GAP = { minX: -4, maxX: 4, minZ: 32, maxZ: 32 + COLONNADE_GAP, killY: -2.5 };

export const LORE_POINT = { x: 8.2, y: 2.5, z: 79.2 };

/**
 * Tide Gate entry shot. Five clues: the gate, the crank and its chain,
 * the idol with its drag marks, the cracked rubble, and the Threshold
 * ledge (the idol's head and hands). Slack covers each prop's own collider.
 */
export const GATE_SUBJECTS = [
  { id: 'gate', clue: 'gate', x: 0, y: 1.75, z: 81.2, slack: 1.2 },
  { id: 'crank', clue: 'crank-chain', x: 7.2, y: 0.95, z: 73, slack: 0.9 },
  { id: 'chain', clue: 'crank-chain', x: 4.2, y: 1.35, z: 77.2, slack: 0.4 },
  { id: 'idol', clue: 'idol-drag', x: -5, y: 0.9, z: 70, slack: 1.6 },
  { id: 'drag', clue: 'idol-drag', x: -5, y: 0.2, z: 73, slack: 0.5 },
  { id: 'rubble', clue: 'rubble', x: -5, y: 1.2, z: 76, slack: 1.8 },
  { id: 'head', clue: 'threshold', x: LORE_POINT.x, y: LORE_POINT.y, z: LORE_POINT.z, slack: 0.8 },
  { id: 'hands', clue: 'threshold', x: LORE_POINT.x - 0.85, y: THRESHOLD_HEIGHT + 0.21, z: LORE_POINT.z, slack: 0.8 },
];

/**
 * Main-path steps the capsule has to climb. Anything taller than step-up
 * has to be an obvious jump no higher than a single jump.
 */
export const MAIN_SLABS = [
  { id: 'corridor-step', height: 0.25, kind: 'step' },
];

/**
 * Hint volumes. Copy lives in src/config/hints.js under the same `hint` id.
 * Crouch is the first low beam. Jump is the first gap that needs a double jump.
 * No volumes for the Tide Gate solution or for urns A and B.
 */
export const HINT_ZONES = [
  { id: 'first-crouch', hint: 'crouch', minX: -2.2, maxX: 2.2, minY: 0, maxY: 2.6, minZ: 16.2, maxZ: 18.3 },
  { id: 'first-gap', hint: 'jump', minX: -3.2, maxX: 3.2, minY: 0, maxY: 3, minZ: 29.2, maxZ: 31.8 },
  { id: 'brazier-b1', hint: 'brazier', minX: 8, maxX: 12.6, minY: 0, maxY: 3, minZ: 61.2, maxZ: 65.8 },
  { id: 'brazier-b2', hint: 'brazier', minX: -6.4, maxX: -1.6, minY: 0, maxY: 3, minZ: 82.2, maxZ: 84.6 },
  { id: 'tide-crank', hint: 'crank', minX: 5, maxX: 9.5, minY: 0, maxY: 3, minZ: 70.6, maxZ: 75.4 },
  { id: 'urn-c-coral', hint: 'coral', minX: -6.2, maxX: -1.6, minY: 0, maxY: 3, minZ: 84.8, maxZ: 87.4 },
];

/**
 * Static colliders and kill edges that had no mesh.
 * `solid` ones also get a collider (the open sea edges).
 * The others already had a collider and only needed a visible body.
 * The portcullis itself is not in this list: its mesh is scaled to the slab.
 */
export const BOUNDARY_DRESSING = [
  {
    id: 'rubble-crown',
    reason: 'Broken stone crown over the Tide Gate rubble, filling the ceiling-height blocker above the 2.2 m pile.',
    x: -5, y: (2.2 + CEILING_Y) / 2, z: 76, w: 2.4, h: CEILING_Y - 2.2, d: 2.4,
  },
  {
    id: 'arena-exit-lintel',
    reason: 'Stone lintel over the arena-exit door, from the top of the 2.5 m slab to the ceiling.',
    x: 14, y: (2.5 + CEILING_Y) / 2, z: 53.2, w: 0.6, h: CEILING_Y - 2.5, d: 2,
  },
  {
    id: 'tide-jamb-west',
    reason: 'Sea-wall pier west of the Tide Gate. The full-height collider had no mesh.',
    x: -4.6, y: CEILING_Y / 2, z: 81.2, w: 4.4, h: CEILING_Y, d: 1.2,
  },
  {
    id: 'tide-jamb-east',
    reason: 'Sea-wall pier east of the Tide Gate. The full-height collider had no mesh.',
    x: 4.6, y: CEILING_Y / 2, z: 81.2, w: 3.2, h: CEILING_Y, d: 1.2,
  },
  {
    id: 'colonnade-rail-west-near',
    reason: 'Broken balustrade on the west sea edge of the near colonnade, marking the drop.',
    x: -7.65, y: 0.4, z: 29, w: 0.28, h: 0.8, d: 5.4, solid: true,
  },
  {
    id: 'colonnade-rail-east-near',
    reason: 'Broken balustrade on the east sea edge of the near colonnade, marking the drop.',
    x: 7.65, y: 0.4, z: 29, w: 0.28, h: 0.8, d: 5.4, solid: true,
  },
  {
    id: 'colonnade-rail-west-far',
    reason: 'Broken balustrade on the west sea edge of the far colonnade, marking the drop.',
    x: -7.65, y: 0.4, z: 40.1, w: 0.28, h: 0.8, d: 7, solid: true,
  },
  {
    id: 'colonnade-rail-east-far',
    reason: 'Broken balustrade on the east sea edge of the far colonnade, marking the drop.',
    x: 7.65, y: 0.4, z: 40.1, w: 0.28, h: 0.8, d: 7, solid: true,
  },
  {
    id: 'gap-lip-near',
    reason: 'Stone lip on the near edge of the Drowned Colonnade gap. The kill plane is the missing floor.',
    x: 0, y: 0.08, z: 31.75, w: 6.4, h: 0.16, d: 0.28,
  },
  {
    id: 'gap-lip-far',
    reason: 'Stone lip on the far edge of the Drowned Colonnade gap, beside the ember mark.',
    x: 0, y: 0.08, z: 36.45, w: 6.4, h: 0.16, d: 0.28,
  },
  {
    id: 'gate-hall-west',
    reason: 'Cliff-edge lip along the west side of the gate hall, where the floor used to end in open air.',
    x: -13.8, y: 0.4, z: 74, w: 0.35, h: 0.8, d: 23.2, solid: true,
  },
  {
    id: 'gate-hall-east',
    reason: 'Cliff-edge lip along the east side of the gate hall, where the floor used to end in open air.',
    x: 13.8, y: 0.4, z: 74, w: 0.35, h: 0.8, d: 23.2, solid: true,
  },
  {
    id: 'antechamber-west',
    reason: 'Broken coral rail along the west side of the antechamber, marking the sea drop.',
    x: -13.8, y: 0.4, z: 96, w: 0.35, h: 0.8, d: 19.2, solid: true,
  },
  {
    id: 'antechamber-east',
    reason: 'Broken coral rail along the east side of the antechamber, marking the sea drop.',
    x: 13.8, y: 0.4, z: 96, w: 0.35, h: 0.8, d: 19.2, solid: true,
  },
  {
    id: 'antechamber-far',
    reason: 'Broken pillars and a rail across the far end of the antechamber, past Saph.',
    x: 0, y: 0.55, z: 105.6, w: 27.2, h: 1.1, d: 0.45, solid: true,
  },
];

/** Where Korrath stands when each shot is checked. Chest height is added by the sight test. */
export const ROUTE_POINTS = [
  { zone: 'cam_cell', x: 0, y: 1.05, z: 7.4 },
  { zone: 'cam_corridor', x: 0, y: 1.05, z: 15 },
  { zone: 'cam_colonnade', x: 0, y: 1.2, z: 30 },
  { zone: 'cam_arena', x: 0, y: 1.05, z: 52 },
  { zone: 'cam_gate', x: 0, y: 1.2, z: 70 },
  { zone: 'cam_threshold', x: 5.4, y: 1.2, z: 76 },
  { zone: 'cam_boss', x: 0, y: 1.05, z: 90 },
];
