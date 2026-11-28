/**
 * Camera zones for the graybox. Types are rail, fixed, or arena.
 * Rooms that are not built yet are stubs (`trigger: false`, `todo` set)
 * and are never selected. Light ids match src/config/lighting.js.
 */

import { BRAZIERS, CORAL_WALL, MAIN_URNS, OPTIONAL_URNS } from '../config/economy.js';
import { GATE_SUBJECTS } from '../scenes/level-data.js';

const urnLip = MAIN_URNS.find((urn) => urn.id === 'lip');
const urnB = OPTIONAL_URNS.find((urn) => urn.id === 'B');
const urnC = OPTIONAL_URNS.find((urn) => urn.id === 'C');
const brazier2 = BRAZIERS.find((brazier) => brazier.id === 'B2');

const Y6 = { minY: 0, maxY: 6 };
const Y8 = { minY: 0, maxY: 8 };

/** Aim points for the urn meshes in src/config/economy.js. M1 is `lip`. */
export const URN_TARGETS = {
  b: { ...urnB, id: 'urn-B', built: true, note: 'optional urn B, corridor crawl on main' },
  m1: { ...urnLip, id: 'urn-lip', built: true, note: 'main-path urn nearest the colonnade (M1)' },
  c: { ...urnC, id: 'urn-C', built: true },
  coral: {
    id: 'coral-wall',
    x: CORAL_WALL.x,
    y: CORAL_WALL.y,
    z: CORAL_WALL.z,
    built: true,
  },
  brazier2: { ...brazier2, id: 'brazier-B2', built: true },
  brazier1: { ...BRAZIERS.find((brazier) => brazier.id === 'B1'), id: 'brazier-B1', built: true },
};

export const CAMERA_ZONES = [
  {
    id: 'cam_cell',
    type: 'fixed',
    priority: 0,
    fov: 50,
    pitch: 50,
    blendIn: 0.5,
    light: 'cam_cell',
    tags: ['story:angel'],
    bounds: { ...Y6, minX: -4, maxX: 4, minZ: -1, maxZ: 9 },
    // High corner inside the cell, looking toward the door (+Z) so the
    // door, Korrath, and the angel light are in one shot. Height is 6.6 m
    // so pitch stays 50° and Korrath stays a readable size at FOV 50.
    position: { x: -2.2, y: 6.6, z: 3.65 },
    lookAt: { x: 0, y: 1.41, z: 7.4 },
    targets: [
      { id: 'door', x: 0, y: 1.6, z: 8.8, built: true },
      { id: 'angel-light', x: 0, y: 3.1, z: 4.2, built: true },
    ],
  },
  {
    id: 'cam_corridor',
    type: 'rail',
    priority: 0,
    fov: 58,
    blendIn: 0.5,
    light: 'cam_corridor',
    tags: [],
    bounds: { ...Y6, minX: -3, maxX: 3, minZ: 9, maxZ: 26 },
    height: 4.2,
    behind: 5,
    lead: 1.5,
    lookHeight: 0.15,
    lateral: 0.25,
    centerX: 0,
    // Stop before the low crawl solid (z 18–21, top y 2.9).
    zClamp: { min: 0.5, max: 17.2 },
    deadZone: 1.5,
    targets: [URN_TARGETS.b],
  },
  {
    id: 'cam_colonnade',
    type: 'rail',
    priority: 0,
    fov: 55,
    blendIn: 0.5,
    light: 'cam_colonnade',
    tags: [],
    bounds: { ...Y6, minX: -8, maxX: 8, minZ: 26, maxZ: 44 },
    // Sea side is +X. Side rail, 4 m up, 8 m off the path, look leads into the gap.
    height: 4,
    side: { x: 8 },
    lead: 4,
    lookX: 0,
    // Below the capsule center so the side rail pitches 20° down across the gap.
    lookHeight: -0.45,
    deadZone: 1.5,
    targets: [
      { id: 'near-lip', x: 0, y: 0.35, z: 32, built: true },
      { id: 'beam', x: 0, y: 0.45, z: 34.125, built: true },
      { id: 'far-lip', x: 0, y: 0.4, z: 36.6, built: true },
      URN_TARGETS.m1,
    ],
  },
  {
    id: 'cam_colonnade_crawl',
    type: 'fixed',
    priority: 2,
    fov: 50,
    pitch: 15,
    blendIn: 0.5,
    light: 'cam_colonnade',
    tags: [],
    // Side pocket off the jump path, at the beam. The alcove mesh is not built.
    bounds: { minX: 2.2, maxX: 6.5, minY: 0, maxY: 3, minZ: 32.2, maxZ: 36.2 },
    position: { x: 2.2, y: 1.6, z: 32.6 },
    lookAt: { x: 4.5, y: 0.55, z: 35.8 },
    targets: [
      { id: 'beam', x: 0, y: 0.45, z: 34.125, built: true },
      URN_TARGETS.b,
    ],
    todo: 'Urn B alcove mesh is not in the graybox yet.',
  },
  {
    id: 'cam_arena',
    type: 'arena',
    framing: 'combat',
    priority: 0,
    fov: 50,
    pitch: 45,
    blendIn: 0.5,
    light: 'cam_arena',
    tags: [],
    bounds: { ...Y8, minX: -14, maxX: 14, minZ: 44, maxZ: 62 },
    anchor: { x: 0, z: 78 },
    interior: { minX: -12.5, maxX: 12.5, minZ: 46, maxZ: 78 },
  },
  {
    id: 'cam_arena_exit',
    type: 'fixed',
    priority: 2,
    fov: 50,
    pitch: 30,
    blendIn: 0.5,
    light: 'cam_arena',
    tags: [],
    bounds: { minX: -3.2, maxX: 3.2, minY: 0, maxY: 6, minZ: 62.6, maxZ: 65.4 },
    position: { x: 0, y: 3, z: 64.2 },
    lookAt: { x: 0, y: 1.2, z: 61.1 },
    targets: [URN_TARGETS.brazier1],
    todo: 'Brazier 1 mesh is not in the graybox yet. The arch volume is.',
  },
  {
    id: 'cam_gate',
    type: 'fixed',
    priority: 0,
    fov: 55,
    blendIn: 0.5,
    light: 'cam_gate',
    tags: ['story:idol-reveal', 'puzzle:clues-all'],
    bounds: { ...Y8, minX: -14, maxX: 14, minZ: 62, maxZ: 86 },
    // Wide entry corner. A 45° / 6 m / FOV 60 crane crops either Korrath's
    // readable size or a clue, so this shot keeps every clue and the hero.
    position: { x: -1.5, y: 4.8, z: 61.5 },
    lookAt: { x: 0.2, y: 1.45, z: 76 },
    pushIn: { seconds: 3, meters: 2, firstEntryOnly: true },
    targets: GATE_SUBJECTS,
  },
  {
    id: 'cam_gate_crank',
    type: 'arena',
    framing: 'combat',
    priority: 1,
    fov: 50,
    pitch: 45,
    blendIn: 0.5,
    light: 'cam_gate',
    tags: [],
    bounds: { minX: 5.2, maxX: 9.6, minY: 0, maxY: 6, minZ: 71, maxZ: 75.2 },
    anchor: { x: -2, z: 60 },
  },
  {
    id: 'cam_threshold',
    type: 'fixed',
    priority: 2,
    fov: 46,
    blendIn: 0.5,
    light: 'cam_threshold',
    tags: [],
    bounds: { minX: 5, maxX: 12, minY: 0, maxY: 5, minZ: 74, maxZ: 82 },
    position: { x: 5.4, y: 3.3, z: 67.8 },
    lookAt: { x: 5.4, y: 1.3, z: 76 },
  },
  {
    id: 'cam_crawl_exit',
    type: 'rail',
    priority: 1,
    fov: 55,
    blendIn: 0.5,
    light: 'cam_gate',
    tags: [],
    bounds: { minX: -2.4, maxX: 2.4, minY: 0, maxY: 3, minZ: 82.2, maxZ: 85.8 },
    height: 1.8,
    behind: 3.2,
    lead: 1.2,
    lookHeight: 0.2,
    centerX: 0,
    lateral: 0.2,
    zClamp: { min: 82.2, max: 85.2 },
    deadZone: 1.5,
  },
  {
    id: 'cam_antechamber',
    type: 'fixed',
    priority: 3,
    fov: 50,
    pitch: 26,
    blendIn: 0.5,
    light: 'cam_boss',
    tags: [],
    // West pocket around Brazier 2. Off the x=0 route samples.
    bounds: { minX: -8, maxX: -1.2, minY: 0, maxY: 6, minZ: 82.6, maxZ: 89.2 },
    position: { x: -1, y: 3.5, z: 82.2 },
    lookAt: { x: -4, y: 1.1, z: 86.2 },
    targets: [URN_TARGETS.brazier2, URN_TARGETS.c, URN_TARGETS.coral],
  },
  {
    id: 'cam_boss',
    type: 'arena',
    framing: 'dolly',
    priority: 0,
    fov: 60,
    pitch: 10,
    distance: 6.2,
    blendIn: 0.5,
    light: 'cam_boss',
    tags: ['story:saph-entrance'],
    bounds: { ...Y8, minX: -14, maxX: 14, minZ: 86, maxZ: 106 },
    // Low wide from the entry edge, opposite Saph (he stands at +Z).
    anchor: { x: 0, z: -1 },
    lookHeight: 0.36,
    holdS: 7,
  },
  {
    id: 'cam_boss_p2',
    type: 'arena',
    framing: 'dolly',
    priority: 0,
    fov: 50,
    pitch: 40,
    distance: 9,
    blendIn: 0,
    light: 'cam_boss',
    tags: [],
    trigger: false,
    anchor: { x: 0, z: -1 },
    todo: 'Phase 2 hard cut. Same arena; activated when the phase starts, not by a volume.',
  },
  {
    id: 'cam_saph_death',
    type: 'fixed',
    priority: 5,
    fov: 35,
    pitch: 8,
    blendIn: 0.5,
    light: 'cam_boss',
    tags: ['story:saph-death'],
    trigger: false,
    position: { x: 1.4, y: 1.5, z: 95.2 },
    lookAt: { x: 0.2, y: 1.15, z: 97.4 },
    hold: [
      { seconds: 10, look: 'two-shot' },
      { seconds: 1.5, look: 'korrath-glaive' },
    ],
    then: { blendTo: 'story:ending', blendIn: 0.5 },
    todo: 'Boss arena death shot is not built. Close low two-shot: Saph kneeling, Korrath holding the Glaive.',
  },
  {
    id: 'cam_ending',
    type: 'rail',
    priority: 0,
    fov: 55,
    blendIn: 0.5,
    light: 'cam_boss',
    tags: ['story:ending'],
    trigger: false,
    height: 6,
    behind: 7,
    lead: 2,
    todo: 'Ending portico is not built. High rail from behind, rising as he walks into the rain.',
  },
];

export function zoneById(id, zones = CAMERA_ZONES) {
  return zones.find((zone) => zone.id === id) ?? null;
}

export function triggerZones(zones = CAMERA_ZONES) {
  return zones.filter((zone) => zone.trigger !== false && zone.bounds);
}

export function zonesWithTag(tag, zones = CAMERA_ZONES) {
  return zones.filter((zone) => zone.tags?.includes(tag));
}
