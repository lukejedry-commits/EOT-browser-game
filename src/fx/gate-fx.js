import * as THREE from 'three';

/**
 * Crank grit, water sheeting, and dust share one points draw.
 * Slots: 0-7 grit, 8-19 water, 20-31 dust. No per-event allocation.
 */
const GRIT = 8;
const WATER = 12;
const DUST = 12;
const COUNT = GRIT + WATER + DUST;

export function createGateFx() {
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 0.08,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    vertexColors: true,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;

  const gritAge = new Float32Array(GRIT).fill(Infinity);
  const dustAge = new Float32Array(DUST).fill(Infinity);
  const gritAt = Array.from({ length: GRIT }, () => ({ x: 0, y: 0, z: 0 }));
  const dustAt = Array.from({ length: DUST }, () => ({ x: 0, y: 0, z: 0 }));
  let gritCursor = 0;
  let dustCursor = 0;
  let sheet = null;
  let clock = 0;

  function paint(index, hex) {
    const base = index * 3;
    colors[base] = ((hex >> 16) & 255) / 255;
    colors[base + 1] = ((hex >> 8) & 255) / 255;
    colors[base + 2] = (hex & 255) / 255;
  }

  function burst(pool, ages, cursor, position, n) {
    let next = cursor;
    for (let i = 0; i < n; i += 1) {
      ages[next] = 0;
      const slot = pool[next];
      slot.x = position.x + ((next % 5) - 2) * 0.08;
      slot.y = position.y;
      slot.z = position.z + ((next % 3) - 1) * 0.08;
      next = (next + 1) % ages.length;
    }
    return next;
  }

  return {
    points,
    geometries: [geometry],
    materials: [material],
    grit(position) {
      gritCursor = burst(gritAt, gritAge, gritCursor, position, 4);
      points.visible = true;
    },
    dust(position) {
      dustCursor = burst(dustAt, dustAge, dustCursor, position, 6);
      points.visible = true;
    },
    setSheeting(active, position) {
      sheet = active ? { x: position.x, y: position.y, z: position.z } : null;
      if (sheet) points.visible = true;
    },
    step(dtMs) {
      clock += dtMs;
      const attr = geometry.attributes.position;
      let alive = false;
      for (let i = 0; i < GRIT; i += 1) {
        if (gritAge[i] > 280) {
          attr.setXYZ(i, 0, -10, 0);
          continue;
        }
        gritAge[i] += dtMs;
        alive = true;
        const t = gritAge[i] / 280;
        attr.setXYZ(i, gritAt[i].x, gritAt[i].y + t * 0.25, gritAt[i].z);
        paint(i, 0x8a8175);
      }
      for (let i = 0; i < WATER; i += 1) {
        const index = GRIT + i;
        if (!sheet) {
          attr.setXYZ(index, 0, -10, 0);
          continue;
        }
        alive = true;
        const fall = ((i * 0.17) + clock * 0.002) % 1;
        attr.setXYZ(
          index,
          sheet.x + ((i % 4) - 1.5) * 0.18,
          sheet.y - fall * 0.8,
          sheet.z + 0.3,
        );
        paint(index, 0x7eb0c4);
      }
      for (let i = 0; i < DUST; i += 1) {
        const index = GRIT + WATER + i;
        if (dustAge[i] > 420) {
          attr.setXYZ(index, 0, -10, 0);
          continue;
        }
        dustAge[i] += dtMs;
        alive = true;
        const t = dustAge[i] / 420;
        attr.setXYZ(index, dustAt[i].x, dustAt[i].y + t * 0.35, dustAt[i].z);
        paint(index, 0xb7aea4);
      }
      attr.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
      points.visible = alive;
      material.opacity = alive ? 0.85 : 0;
    },
  };
}
