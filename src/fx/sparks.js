import * as THREE from 'three';
import { ANIM } from '../config/anim.js';

/**
 * One pooled spark burst. play() reuses the same points; nothing is allocated per hit.
 */
export function createSparks() {
  const count = ANIM.sparks.count;
  const positions = new Float32Array(count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: ANIM.colors.spark,
    size: 0.09,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  const dirs = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const ang = (i / count) * Math.PI * 2;
    const lift = 0.35 + (i % 3) * 0.2;
    dirs[i * 3] = Math.cos(ang);
    dirs[i * 3 + 1] = lift;
    dirs[i * 3 + 2] = Math.sin(ang);
  }
  let age = Infinity;
  let origin = { x: 0, y: 1, z: 0 };

  return {
    points,
    play(position) {
      origin = { x: position.x, y: position.y, z: position.z };
      age = 0;
      points.visible = true;
      material.opacity = 1;
    },
    step(dtMs) {
      if (age > ANIM.sparks.lifeMs) {
        points.visible = false;
        material.opacity = 0;
        return;
      }
      age += dtMs;
      const t = Math.min(1, age / ANIM.sparks.lifeMs);
      const attr = geometry.attributes.position;
      const radius = 0.05 + t * 0.55;
      for (let i = 0; i < count; i += 1) {
        attr.setXYZ(
          i,
          origin.x + dirs[i * 3] * radius,
          origin.y + dirs[i * 3 + 1] * t * 0.45,
          origin.z + dirs[i * 3 + 2] * radius,
        );
      }
      attr.needsUpdate = true;
      material.opacity = 1 - t;
    },
  };
}
