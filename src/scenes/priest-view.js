/**
 * Drowned Priests as three instanced meshes (robe, head, cape) plus one
 * instanced mesh for health and MP pickups. Four draw calls for the whole
 * pack, independent of how many priests are alive.
 */

import * as THREE from 'three';
import { PRIEST } from '../config/damage.js';
import { priestPose } from '../combat/pose.js';

const ROBE = 0x24302c;
const HEAD = 0x8aa39a;
const CAPE = 0x3fbf9a;
const WIND = 0xd7fff2;
const FLASH = 0xffffff;
const HEALTH = 0x9ccf3a;
const MP = 0x6a6cff;

function lambert() {
  return new THREE.MeshLambertMaterial({ color: 0xffffff });
}

function capeMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: CAPE,
    emissiveIntensity: 0.55,
    roughness: 1,
    flatShading: true,
  });
}

export const PRIEST_MESH_DRAWS = 4;
export const PICKUP_MESH_DRAWS = 1;

export function createPriestView(scene, capacity = 12) {
  const geometries = [];
  const materials = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  function mesh(geo, mat) {
    geometries.push(geo);
    materials.push(mat);
    const inst = new THREE.InstancedMesh(geo, mat, capacity);
    inst.frustumCulled = false;
    inst.count = 0;
    inst.visible = false;
    scene.add(inst);
    return inst;
  }

  const robe = mesh(new THREE.BoxGeometry(0.72, 1.35, 0.46), lambert());
  const head = mesh(new THREE.BoxGeometry(0.32, 0.26, 0.3), lambert());
  const cape = mesh(new THREE.BoxGeometry(0.8, 0.95, 0.1), capeMaterial());
  const arm = mesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), lambert());

  function place(inst, index, x, y, z, rotX, rotY, rotZ, scale = 1) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rotX, rotY, rotZ);
    dummy.scale.setScalar(Math.max(0.001, scale));
    dummy.updateMatrix();
    inst.setMatrixAt(index, dummy.matrix);
  }

  return {
    geometries,
    materials,
    drawCalls: PRIEST_MESH_DRAWS,
    sync(priests) {
      const shown = priests.filter((priest) => !priest.dropped);
      const n = Math.min(capacity, shown.length);
      robe.count = n;
      head.count = n;
      cape.count = n;
      arm.count = n;
      robe.visible = n > 0;
      head.visible = n > 0;
      cape.visible = n > 0;
      arm.visible = n > 0;
      for (let i = 0; i < n; i += 1) {
        const priest = shown[i];
        const pose = priestPose(priest, PRIEST);
        const dying = priest.state === 'death';
        const dissolve = dying && priest.timer > PRIEST.deathMs
          ? Math.min(1, (priest.timer - PRIEST.deathMs) / PRIEST.dissolveMs)
          : 0;
        const scale = 1 - dissolve;
        const sink = dying ? Math.min(0.9, priest.timer / PRIEST.deathMs) * 0.7 : 0;
        const pitch = pose.lean || 0;
        const flinch = pose.flinch ? Math.sin(priest.timer * 0.05) * 0.12 : 0;
        place(robe, i, priest.x, 0.72 - sink, priest.z, pitch, priest.facing, flinch, scale);
        place(head, i, priest.x, 1.48 - sink, priest.z, pitch * 0.35, priest.facing, 0, scale);
        const back = 0.24;
        const capeX = priest.x - Math.sin(priest.facing) * back;
        const capeZ = priest.z - Math.cos(priest.facing) * back;
        place(cape, i, capeX, 0.95 - sink, capeZ, pitch, priest.facing, flinch, scale);
        const armReach = 0.42;
        const armX = priest.x + Math.sin(priest.facing) * (0.28 + Math.sin(pose.armPitch) * armReach);
        const armZ = priest.z + Math.cos(priest.facing) * (0.28 + Math.sin(pose.armPitch) * armReach);
        const armY = 1.15 - sink + Math.cos(pose.armPitch) * 0.28;
        place(arm, i, armX, armY, armZ, pose.armPitch, priest.facing, 0, scale);
        robe.setColorAt(i, color.setHex(priest.flashMs > 0 ? FLASH : ROBE));
        const telling = priest.windingUp || pose.glow > 0.4;
        const headHex = priest.flashMs > 0 ? FLASH : telling ? CAPE : HEAD;
        const capeHex = priest.flashMs > 0 ? FLASH : telling ? WIND : CAPE;
        head.setColorAt(i, color.setHex(headHex));
        cape.setColorAt(i, color.setHex(capeHex));
        arm.setColorAt(i, color.setHex(priest.flashMs > 0 ? FLASH : telling ? WIND : ROBE));
      }
      robe.instanceMatrix.needsUpdate = true;
      head.instanceMatrix.needsUpdate = true;
      cape.instanceMatrix.needsUpdate = true;
      arm.instanceMatrix.needsUpdate = true;
      if (robe.instanceColor) robe.instanceColor.needsUpdate = true;
      if (head.instanceColor) head.instanceColor.needsUpdate = true;
      if (cape.instanceColor) cape.instanceColor.needsUpdate = true;
      if (arm.instanceColor) arm.instanceColor.needsUpdate = true;
    },
  };
}

export function createPickupView(scene, capacity = 24) {
  const geo = new THREE.BoxGeometry(0.28, 0.36, 0.28);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, capacity);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  scene.add(mesh);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  return {
    geometries: [geo],
    materials: [mat],
    drawCalls: PICKUP_MESH_DRAWS,
    sync(items, timeMs) {
      const n = Math.min(capacity, items.length);
      mesh.count = n;
      mesh.visible = n > 0;
      const bob = Math.sin(timeMs * 0.006) * 0.06;
      for (let i = 0; i < n; i += 1) {
        const item = items[i];
        const health = item.kind !== 'mp';
        dummy.position.set(item.x, item.y + bob + (health ? 0.06 : 0), item.z);
        dummy.rotation.set(health ? 0 : 0.8, timeMs * 0.002, health ? 0 : 0.8);
        dummy.scale.set(health ? 0.85 : 1.05, health ? 1.25 : 1.05, health ? 0.85 : 1.05);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, color.setHex(item.kind === 'mp' ? MP : HEALTH));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
