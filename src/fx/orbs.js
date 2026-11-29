import * as THREE from 'three';
import { ORB_COLORS, ORB_POOL } from '../config/economy.js';

const vertex = `
attribute vec3 color;
attribute float shape;
attribute float age;
varying vec3 vColor;
varying float vShape;
varying float vAge;
void main() {
  vColor = color;
  vShape = shape;
  vAge = age;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = 28.0 * (80.0 / max(2.0, -mv.z));
  gl_Position = projectionMatrix * mv;
}
`;

const fragment = `
varying vec3 vColor;
varying float vShape;
varying float vAge;
void main() {
  if (vAge > 1.0) discard;
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float body = 0.0;
  if (vShape < 0.5) {
    float d = abs(p.x) + abs(p.y) * 0.65;
    body = 1.0 - smoothstep(0.55, 0.75, d);
  } else if (vShape < 1.5) {
    float d = length(p - vec2(0.0, 0.25)) + abs(p.y + 0.15) * 0.35;
    body = 1.0 - smoothstep(0.55, 0.8, d);
  } else {
    body = 1.0 - smoothstep(0.62, 0.82, abs(p.x) + abs(p.y));
  }
  if (body < 0.2) discard;
  gl_FragColor = vec4(vColor, body * (1.0 - vAge));
}
`;

/** One draw call for soul shards, health teardrops, and MP diamonds. */
export function createOrbPool() {
  const count = ORB_POOL;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const shapes = new Float32Array(count);
  const ages = new Float32Array(count);
  ages.fill(2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('shape', new THREE.BufferAttribute(shapes, 1));
  geometry.setAttribute('age', new THREE.BufferAttribute(ages, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const live = new Array(count).fill(null);
  let followers = [];

  function colorFor(kind) {
    const hex = ORB_COLORS[kind] ?? ORB_COLORS.soul;
    return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  }

  return {
    points,
    spriteCount: count,
    /** Persistent soul pickups. Drawn from the end of the pool so bursts keep the front. */
    follow(items) {
      followers = items ?? [];
    },
    burst(origin, kind, amount = 6) {
      const shape = kind === 'health' ? 1 : kind === 'mp' ? 2 : 0;
      const rgb = colorFor(kind === 'health' || kind === 'mp' ? kind : 'soul');
      const limit = count - Math.min(followers.length, count);
      let left = amount;
      for (let i = 0; i < limit && left > 0; i += 1) {
        if (live[i]) continue;
        const ang = (i / count) * Math.PI * 2;
        live[i] = {
          x: origin.x, y: origin.y + 0.2, z: origin.z,
          vx: Math.cos(ang) * 1.6,
          vy: 1.6 + (i % 3) * 0.35,
          vz: Math.sin(ang) * 1.6,
          age: 0,
          shape,
        };
        shapes[i] = shape;
        colors[i * 3] = rgb[0];
        colors[i * 3 + 1] = rgb[1];
        colors[i * 3 + 2] = rgb[2];
        left -= 1;
      }
      geometry.attributes.color.needsUpdate = true;
      geometry.attributes.shape.needsUpdate = true;
    },
    step(dtMs) {
      const dt = dtMs / 1000;
      const attr = geometry.attributes.position;
      const reserved = Math.min(followers.length, count);
      const rgb = colorFor('soul');
      let any = reserved > 0;
      for (let i = 0; i < reserved; i += 1) {
        const slot = count - reserved + i;
        const mote = followers[i];
        live[slot] = null;
        attr.setXYZ(slot, mote.x, mote.y, mote.z);
        ages[slot] = 0;
        shapes[slot] = 0;
        colors[slot * 3] = rgb[0];
        colors[slot * 3 + 1] = rgb[1];
        colors[slot * 3 + 2] = rgb[2];
      }
      for (let i = 0; i < count - reserved; i += 1) {
        const mote = live[i];
        if (!mote) {
          ages[i] = 2;
          continue;
        }
        any = true;
        mote.age += dtMs / 700;
        mote.vy -= 2.2 * dt;
        mote.x += mote.vx * dt;
        mote.y += mote.vy * dt;
        mote.z += mote.vz * dt;
        attr.setXYZ(i, mote.x, mote.y, mote.z);
        ages[i] = mote.age;
        if (mote.age >= 1) live[i] = null;
      }
      points.visible = any;
      attr.needsUpdate = true;
      geometry.attributes.age.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
      geometry.attributes.shape.needsUpdate = true;
    },
    /** Sprites currently drawn for a kind. Soul shards, health teardrops, MP diamonds. */
    liveCount(kind) {
      const shape = kind === 'health' ? 1 : kind === 'mp' ? 2 : 0;
      let n = 0;
      for (const mote of live) {
        if (mote && mote.shape === shape && mote.age < 1) n += 1;
      }
      return n;
    },
  };
}
