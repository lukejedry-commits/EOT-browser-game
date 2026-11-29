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

/** Walkable footprint. A capsule center outside every rect has left the level. */
export const PLAYABLE = [
  { minX: -4.5, maxX: 4.5, minZ: -1.5, maxZ: 9.5 },
  { minX: -3.5, maxX: 3.5, minZ: 8, maxZ: 26.6 },
  { minX: -8.5, maxX: 8.5, minZ: 25.8, maxZ: 44.5 },
  { minX: -14.7, maxX: 17.8, minZ: 43.7, maxZ: 106.6 },
];

export function insidePlayable(point) {
  if (!point) return false;
  return PLAYABLE.some((box) => point.x >= box.minX && point.x <= box.maxX
    && point.z >= box.minZ && point.z <= box.maxZ);
}

/**
 * Full-height cold stone across the Tide Gate. Segments overlap each other
 * and the portcullis slab so no joint is wider than 0.3 m. The slab opening
 * is the only way through, and only after the idol wedges it.
 */
export const GATE_WALL = [
  { id: 'gate-west-run', x: -10.6, y: 3, z: 81.2, w: 7.6, h: 6, d: 1.15, color: 0x343b44 },
  { id: 'gate-west-pier', x: -6.5, y: 3, z: 81.2, w: 1.8, h: 6, d: 1.65, color: 0x2a3138 },
  { id: 'gate-west-joint', x: -4, y: 3, z: 81.2, w: 4.2, h: 6, d: 1.3, color: 0x3c444c },
  { id: 'gate-east-joint', x: 4, y: 3, z: 81.2, w: 4, h: 6, d: 1.3, color: 0x3c444c },
  { id: 'gate-east-pier', x: 6.6, y: 3, z: 81.2, w: 1.8, h: 6, d: 1.65, color: 0x2a3138 },
  { id: 'gate-east-run', x: 10.7, y: 3, z: 81.2, w: 7.6, h: 6, d: 1.15, color: 0x343b44 },
];

/** Where the drive-through test pushes Korrath at the closed gate. */
export const GATE_PROBE_X = [-12.4, -8.2, -6.5, -3.6, -2.05, 0, 2.05, 4.4, 6.6, 11.2, 13.1];
export const GATE_PROBE_Z = 79.35;

export function spanOf(piece) {
  return [piece.x - piece.w / 2, piece.x + piece.w / 2];
}

/** Merge X intervals. Pieces shorter than `minHeight` do not seal a wall. */
export function mergedSpans(pieces, minHeight = 5) {
  const spans = pieces
    .filter((piece) => piece.h >= minHeight)
    .map(spanOf)
    .sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (!last || span[0] > last[1] + 1e-3) merged.push([span[0], span[1]]);
    else last[1] = Math.max(last[1], span[1]);
  }
  return merged;
}

/**
 * Widest hole along X in `range` after full-height segments and extra sealed
 * spans (the closed portcullis) are subtracted.
 */
export function widestUnsealedGap(pieces, range, sealed = [], minHeight = 5) {
  const extras = sealed.map((span) => ({
    x: (span[0] + span[1]) / 2,
    w: span[1] - span[0],
    h: minHeight,
  }));
  const covered = mergedSpans([...pieces, ...extras], minHeight);
  let cursor = range[0];
  let widest = 0;
  for (const [start, end] of covered) {
    if (start > cursor) widest = Math.max(widest, start - cursor);
    cursor = Math.max(cursor, end);
  }
  if (cursor < range[1]) widest = Math.max(widest, range[1] - cursor);
  return widest;
}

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
 * Blockers for edges that are not already a room wall.
 * `solid` ones get a collider the same size as the mesh.
 * Interior edges are cold stone at least 3 m. Sea edges are a low cracked
 * balustrade at least 1 m, with no opening a 0.4 m capsule can walk.
 * The portcullis is not in this list: its mesh is scaled to the slab.
 * The Tide Gate wall itself is `GATE_WALL`.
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
    id: 'colonnade-rail-west-near',
    reason: 'Low cracked balustrade on the west sea edge of the near colonnade.',
    x: -7.65, y: 0.55, z: 29, w: 0.36, h: 1.1, d: 6.6, solid: true, color: 0x5a5348,
  },
  {
    id: 'colonnade-rail-east-near',
    reason: 'Low cracked balustrade on the east sea edge of the near colonnade.',
    x: 7.65, y: 0.55, z: 29, w: 0.36, h: 1.1, d: 6.6, solid: true, color: 0x554e44,
  },
  {
    id: 'colonnade-rail-west-far',
    reason: 'Low cracked balustrade on the west sea edge of the far colonnade.',
    x: -7.65, y: 0.55, z: 40.1, w: 0.36, h: 1.1, d: 8.6, solid: true, color: 0x5a5348,
  },
  {
    id: 'colonnade-rail-east-far',
    reason: 'Low cracked balustrade on the east sea edge of the far colonnade.',
    x: 7.65, y: 0.55, z: 40.1, w: 0.36, h: 1.1, d: 8.6, solid: true, color: 0x554e44,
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
    reason: 'Low cracked balustrade along the west sea edge of the gate hall.',
    x: -13.8, y: 0.55, z: 74, w: 0.42, h: 1.1, d: 24.8, solid: true, color: 0x5a5348,
  },
  {
    id: 'gate-hall-east',
    reason: 'Low cracked balustrade along the east sea edge of the gate hall.',
    x: 13.8, y: 0.55, z: 74, w: 0.42, h: 1.1, d: 24.8, solid: true, color: 0x554e44,
  },
  {
    id: 'arena-north-west',
    reason: 'Cold stone wall on the arena north wing, beside the colonnade mouth.',
    x: -11.05, y: 1.5, z: 44.2, w: 6.3, h: 3, d: 0.55, solid: true, color: 0x3c434c,
  },
  {
    id: 'arena-north-east',
    reason: 'Cold stone wall on the arena north wing, beside the colonnade mouth.',
    x: 11.05, y: 1.5, z: 44.2, w: 6.3, h: 3, d: 0.55, solid: true, color: 0x3c434c,
  },
  {
    id: 'exit-pad-east',
    reason: 'Low balustrade on the outer edge of the arena-exit pad.',
    x: 17.15, y: 0.55, z: 53.2, w: 0.36, h: 1.1, d: 3.5, solid: true, color: 0x5a5348,
  },
  {
    id: 'exit-pad-north',
    reason: 'Low balustrade on the north edge of the arena-exit pad.',
    x: 15.7, y: 0.55, z: 54.85, w: 3.1, h: 1.1, d: 0.36, solid: true, color: 0x554e44,
  },
  {
    id: 'exit-pad-south',
    reason: 'Low balustrade on the south edge of the arena-exit pad.',
    x: 15.7, y: 0.55, z: 51.55, w: 3.1, h: 1.1, d: 0.36, solid: true, color: 0x554e44,
  },
  {
    id: 'antechamber-west',
    reason: 'Low cracked balustrade along the west sea edge of the antechamber.',
    x: -13.8, y: 0.55, z: 96, w: 0.42, h: 1.1, d: 21.2, solid: true, color: 0x5a5348,
  },
  {
    id: 'antechamber-east',
    reason: 'Low cracked balustrade along the east sea edge of the antechamber.',
    x: 13.8, y: 0.55, z: 96, w: 0.42, h: 1.1, d: 21.2, solid: true, color: 0x554e44,
  },
  {
    id: 'antechamber-far',
    reason: 'Cold rubble and a rail across the dead end of the antechamber, past Saph.',
    x: 0, y: 0.7, z: 105.8, w: 28.2, h: 1.4, d: 0.7, solid: true, color: 0x3e4540,
  },
  {
    id: 'antechamber-rubble-west',
    reason: 'Cold unlit rubble pile against the antechamber dead end.',
    x: -6.2, y: 0.75, z: 104.3, w: 3.4, h: 1.5, d: 2.1, solid: true, color: 0x454c46,
  },
  {
    id: 'antechamber-rubble-east',
    reason: 'Cold unlit rubble pile against the antechamber dead end.',
    x: 6.4, y: 0.6, z: 104.1, w: 2.8, h: 1.2, d: 1.8, solid: true, color: 0x4a5148,
  },
];

/** Points just inside an exterior edge, and the direction that would leave. */
export const BOUNDARY_PROBES = [
  { id: 'cell-back', x: 0, z: 0.4, wx: 0, wz: -1 },
  { id: 'cell-west', x: -3.2, z: 4, wx: -1, wz: 0 },
  { id: 'cell-east', x: 3.2, z: 4, wx: 1, wz: 0 },
  { id: 'corridor-west', x: -2.15, z: 16, wx: -1, wz: 0 },
  { id: 'corridor-east', x: 2.15, z: 12, wx: 1, wz: 0 },
  { id: 'colonnade-west-near', x: -6.6, z: 29, wx: -1, wz: 0 },
  { id: 'colonnade-east-near', x: 6.6, z: 29, wx: 1, wz: 0 },
  { id: 'colonnade-west-far', x: -6.6, z: 40, wx: -1, wz: 0 },
  { id: 'colonnade-east-far', x: 6.6, z: 40, wx: 1, wz: 0 },
  { id: 'arena-west', x: -12.6, z: 53, wx: -1, wz: 0 },
  { id: 'arena-east-north', x: 12.6, z: 48, wx: 1, wz: 0 },
  { id: 'arena-east-south', x: 12.6, z: 58, wx: 1, wz: 0 },
  { id: 'arena-north-west', x: -11, z: 45.6, wx: 0, wz: -1 },
  { id: 'arena-north-east', x: 11, z: 45.6, wx: 0, wz: -1 },
  { id: 'exit-pad-east', x: 16.2, z: 53.2, wx: 1, wz: 0 },
  { id: 'exit-pad-north', x: 15.6, z: 53.8, wx: 0, wz: 1 },
  { id: 'exit-pad-south', x: 15.6, z: 52.5, wx: 0, wz: -1 },
  { id: 'gate-hall-west', x: -12.4, z: 70, wx: -1, wz: 0 },
  { id: 'gate-hall-east', x: 12.4, z: 74, wx: 1, wz: 0 },
  { id: 'antechamber-west', x: -12.4, z: 96, wx: -1, wz: 0 },
  { id: 'antechamber-east', x: 12.4, z: 98, wx: 1, wz: 0 },
  { id: 'antechamber-far', x: 0, z: 103.6, wx: 0, wz: 1 },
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
