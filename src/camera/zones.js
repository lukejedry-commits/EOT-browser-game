/** Camera zone pick and the 0.5 s blend between shots. */

export const CAMERA_BLEND_MS = 500;

/** Exit edge sits this far outside the entry edge, so a boundary cannot flip-flop. */
export const ZONE_EXIT_MARGIN = 1;

export function zoneContains(zone, point, margin = 0) {
  const box = zone?.bounds;
  if (!box || !point) return false;
  return point.x >= box.minX - margin && point.x <= box.maxX + margin
    && point.y >= box.minY - margin && point.y <= box.maxY + margin
    && point.z >= box.minZ - margin && point.z <= box.maxZ + margin;
}

function selectable(zone) {
  return zone && zone.trigger !== false && zone.bounds;
}

/**
 * Stay in the current zone until the point is `exitMargin` meters past its
 * entry edge, unless a higher-priority zone contains the point. Empty space
 * keeps the last zone. Stubs (`trigger: false`) are never selected.
 */
export function selectZone(zones, point, currentId, exitMargin = ZONE_EXIT_MARGIN) {
  const list = zones.filter(selectable);
  const hits = list.filter((zone) => zoneContains(zone, point, 0));
  hits.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  const current = list.find((zone) => zone.id === currentId) ?? null;
  if (current) {
    const best = hits[0];
    const higher = best && (best.priority ?? 0) > (current.priority ?? 0);
    if (!higher && zoneContains(current, point, exitMargin)) return current;
  }
  if (hits.length === 0) return current;
  return hits[0];
}

export function smoothstep(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export function lerp3(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

export function blendShots(from, to, elapsedMs, durationMs = CAMERA_BLEND_MS) {
  const raw = durationMs <= 0 ? 1 : elapsedMs / durationMs;
  const t = smoothstep(raw);
  return {
    position: lerp3(from.position, to.position, t),
    lookAt: lerp3(from.lookAt, to.lookAt, t),
    fov: from.fov + ((to.fov ?? from.fov) - from.fov) * t,
    t,
    done: elapsedMs >= durationMs,
  };
}

function samplePolyline(points, s) {
  if (points.length === 1) return points[0];
  const span = Math.max(1, points.length - 1);
  const scaled = Math.min(span, Math.max(0, s * span));
  const index = Math.min(points.length - 2, Math.floor(scaled));
  const local = scaled - index;
  return lerp3(points[index], points[index + 1], local);
}

/** `s` is 0..1 along the rail's player axis (z, unless `axis` is x). */
export function railProgress(rail, player) {
  const axis = rail.axis ?? 'z';
  const span = rail.end - rail.start || 1;
  return Math.min(1, Math.max(0, (player[axis] - rail.start) / span));
}

export function railShot(rail, player) {
  const s = railProgress(rail, player);
  return {
    position: samplePolyline(rail.points, s),
    lookAt: samplePolyline(rail.look, s),
    fov: rail.fov ?? 48,
  };
}
