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

/** Under the portcullis. Active only while the gate is not wedged. */
export const GATE_PUSH_ZONE = {
  minX: -2.2,
  maxX: 2.2,
  minY: 0,
  maxY: 2.2,
  minZ: 80.2,
  maxZ: 82.4,
};

export const GATE_PUSH_SAFE = { x: 0, z: 78.4 };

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

/** Shove Korrath back to the room side. No damage. The gate keeps falling. */
export function resolveGatePush({ wedged, position }) {
  if (!pushZoneEnabled(wedged)) return { shoved: false, position };
  if (!containsZone(GATE_PUSH_ZONE, position)) return { shoved: false, position };
  return {
    shoved: true,
    position: { x: GATE_PUSH_SAFE.x, y: position.y, z: GATE_PUSH_SAFE.z },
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
