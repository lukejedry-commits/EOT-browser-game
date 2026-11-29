import * as THREE from 'three';

/** One instanced draw for every static box that shares the Lambert palette. */
export function createStaticBatch(scene) {
  const items = [];
  return {
    add(w, h, d, x, y, z, color, rotX = 0, rotY = 0, rotZ = 0) {
      items.push({ w, h, d, x, y, z, color, rotX, rotY, rotZ });
    },
    build() {
      if (!items.length) return null;
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
      const mesh = new THREE.InstancedMesh(geo, mat, items.length);
      mesh.name = 'static-batch';
      mesh.frustumCulled = false;
      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();
      items.forEach((item, index) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.scale.set(item.w, item.h, item.d);
        dummy.rotation.set(item.rotX, item.rotY, item.rotZ);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
        mesh.setColorAt(index, tint.setHex(item.color));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
      return { mesh, geo, mat, count: items.length };
    },
  };
}
