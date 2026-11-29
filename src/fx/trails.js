import * as THREE from 'three';
import { ANIM } from '../config/anim.js';

/**
 * Ghost quads for the glaive and the priest blades. One instanced mesh.
 * Samples are written into a fixed buffer; Active-only, hidden otherwise.
 */
export function createTrails(capacity = 16) {
  const geo = new THREE.PlaneGeometry(0.12, 0.55);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, capacity);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  return {
    mesh,
    geometries: [geo],
    materials: [mat],
    /**
     * @param {Array<{ x: number, y: number, z: number, facing: number, color: number, scale?: number }>} samples
     */
    sync(samples) {
      const n = Math.min(capacity, samples.length);
      mesh.count = n;
      mesh.visible = n > 0;
      for (let i = 0; i < n; i += 1) {
        const sample = samples[i];
        dummy.position.set(sample.x, sample.y, sample.z);
        dummy.rotation.set(0.4, sample.facing, 0);
        const scale = sample.scale ?? 1;
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, color.setHex(sample.color));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
