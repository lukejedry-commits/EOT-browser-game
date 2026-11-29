import * as THREE from 'three';
import { LIGHTING } from '../config/lighting.js';

/**
 * Ashdod under a torn roof. Procedural only: a sky dome, one fog-blended
 * silhouette mesh (mudbrick roofs, broken towers, harbor masts, the temple's
 * own inner hall), and smoke. Cedar beams and set dressing join the static
 * batch. Rain is one point cloud. No aqueducts. No extra lights. Low quality
 * hides the skyline and smoke.
 */
export const BACKDROP_DRAWS = 4;

const FOG = new THREE.Color(LIGHTING.background);

function makeBuffer(parts) {
  const positions = [];
  const colors = [];
  const tint = new THREE.Color();
  function pushBox(w, h, d, x, y, z, color, rotY = 0) {
    const hx = w / 2;
    const hy = h / 2;
    const hz = d / 2;
    tint.setHex(color);
    const corners = [
      [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
      [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
    ];
    const faces = [
      [0, 1, 2, 2, 3, 0],
      [4, 6, 5, 4, 7, 6],
      [0, 4, 5, 0, 5, 1],
      [1, 5, 6, 1, 6, 2],
      [2, 6, 7, 2, 7, 3],
      [3, 7, 4, 3, 4, 0],
    ];
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const verts = corners.map(([px, py, pz]) => [
      px * cos + pz * sin + x,
      py + y,
      -px * sin + pz * cos + z,
    ]);
    for (const face of faces) {
      for (const index of face) {
        const vertex = verts[index];
        positions.push(vertex[0], vertex[1], vertex[2]);
        colors.push(tint.r, tint.g, tint.b);
      }
    }
  }
  for (const part of parts) pushBox(...part);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

const skyVertex = `
varying vec3 vDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vDir = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const skyFragment = `
uniform float uTime;
uniform float uFlash;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 zenith = vec3(0.16, 0.20, 0.27);
  vec3 horizon = vec3(0.09, 0.20, 0.22);
  vec3 col = mix(horizon, zenith, smoothstep(-0.08, 0.62, h));
  float band = sin(dir.x * 7.0 + uTime * 0.04) * sin(dir.z * 5.0 - uTime * 0.03);
  col += vec3(0.035, 0.045, 0.05) * smoothstep(0.15, 0.85, band) * (1.0 - smoothstep(0.2, 0.7, h));
  col += vec3(0.45, 0.52, 0.58) * uFlash * (0.25 + h);
  gl_FragColor = vec4(col, 1.0);
}
`;

const silhouetteFragment = `
uniform float uFlash;
varying vec3 vColor;
varying vec3 vWorld;
void main() {
  float dist = length(vWorld.xz - vec2(0.0, 62.0));
  float fog = smoothstep(26.0, 88.0, dist);
  vec3 fogCol = vec3(${FOG.r.toFixed(4)}, ${FOG.g.toFixed(4)}, ${FOG.b.toFixed(4)});
  vec3 col = mix(vColor, fogCol, fog);
  col += col * uFlash * 0.35;
  gl_FragColor = vec4(col, 1.0);
}
`;

const silhouetteVertex = `
attribute vec3 color;
varying vec3 vColor;
varying vec3 vWorld;
void main() {
  vColor = color;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

function houseRow() {
  const parts = [];
  const mud = 0x3a322c;
  const roof = 0x2a2420;
  const wall = 0x2e3338;
  const tower = 0x241e1c;
  const hill = 0x1a221c;
  const ember = 0xff7a1a;
  parts.push([34, 7, 46, -46, 2.2, 42, hill, 0.15]);
  parts.push([28, 5, 36, 18, 1.4, 148, hill, -0.2]);
  parts.push([22, 4, 24, -28, 1.2, -16, hill, 0]);
  const homes = [
    [-34, 18, 4.2, 5.5, 4.2],
    [-30, 28, 3.6, 4.2, 3.4],
    [-36, 36, 4.4, 6.4, 3.8],
    [-31, 48, 3.2, 3.6, 3.2],
    [-35, 58, 4.0, 5.2, 4.0],
    [-29, 68, 3.4, 4.4, 3.2],
    [-34, 78, 4.6, 6.8, 4.2],
    [-28, 8, 3.2, 3.4, 3.0],
    [22, -8, 3.8, 4.6, 3.6],
    [30, -4, 3.2, 3.8, 3.4],
    [-8, -14, 4.2, 4.0, 3.6],
    [8, -12, 3.4, 5.0, 3.2],
  ];
  for (const [x, z, w, h, d] of homes) {
    parts.push([w, h, d, x, h / 2, z, mud, 0]);
    parts.push([w + 0.4, 0.35, d + 0.4, x, h + 0.15, z, roof, 0]);
  }
  parts.push([26, 4.2, 1.1, 2, 2.1, -18, wall, 0]);
  parts.push([1.6, 9, 1.6, -10, 4.5, -18, tower, 0]);
  parts.push([1.6, 8, 1.6, 14, 4, -18, tower, 0]);
  parts.push([0.28, 0.4, 0.12, -10, 7.2, -17.2, ember, 0]);
  parts.push([0.28, 0.4, 0.12, 14, 6.4, -17.2, ember, 0]);
  parts.push([18, 2.4, 1.0, 44, 1.2, 48, wall, 0.1]);
  parts.push([0.22, 7.5, 0.22, 40, 3.8, 44, 0x3a342c, 0]);
  parts.push([0.22, 6.2, 0.22, 46, 3.2, 52, 0x3a342c, 0]);
  parts.push([0.18, 5.4, 0.18, 42, 2.8, 58, 0x3a342c, 0]);
  parts.push([6.5, 1.3, 2.2, 50, 0.9, 60, 0x2a2624, 1.15]);
  parts.push([1.4, 0.35, 0.35, 48.2, 1.5, 59.2, 0x3a342c, 0.4]);
  parts.push([16, 18, 10, 0, 9, 128, 0x4a525c, 0]);
  parts.push([18, 2.2, 12, 1.2, 16.4, 126, 0x3a424c, 0.08]);
  parts.push([12, 3.2, 1.2, 0, 1.6, 116, 0x32383e, 0]);
  parts.push([2.2, 6.5, 2.2, -7, 3.2, 112, tower, 0]);
  parts.push([0.28, 0.45, 0.12, 0.4, 12.5, 123.1, ember, 0]);
  parts.push([0.22, 0.36, 0.1, -2.2, 10.2, 123.1, ember, 0]);
  return parts;
}

function smokeParts() {
  const gray = 0x6a6560;
  const columns = [[-32, 30], [24, -6], [48, 64]];
  const parts = [];
  for (const [x, z] of columns) {
    for (let i = 0; i < 4; i += 1) {
      const h = 1.6;
      const y = 6 + i * 1.7;
      const w = 0.8 + i * 0.35;
      parts.push([w, h, w, x + i * 0.15, y, z, gray, 0]);
    }
  }
  return parts;
}

const BEAMS = [
  { x: 0, y: 4.6, z: 29, w: 14, h: 0.28, d: 0.42, rotZ: 0 },
  { x: 1.4, y: 4.15, z: 40.2, w: 8.5, h: 0.24, d: 0.36, rotZ: 0.35 },
  { x: -2, y: 5.15, z: 50, w: 16, h: 0.3, d: 0.4, rotZ: 0 },
  { x: 2.2, y: 4.7, z: 57, w: 9, h: 0.22, d: 0.34, rotZ: -0.5 },
  { x: 0, y: 5.05, z: 70, w: 18, h: 0.28, d: 0.4, rotZ: 0.08 },
  { x: -1.5, y: 4.55, z: 77, w: 10, h: 0.22, d: 0.32, rotZ: 0.42 },
  { x: 0.4, y: 4.9, z: 92, w: 12, h: 0.26, d: 0.36, rotZ: -0.12 },
];

const PROPS = [
  { x: -3.72, y: 1.55, z: 3.2, w: 0.08, h: 1.3, d: 0.08, color: 0x6a645c, rotZ: 0.1 },
  { x: -3.55, y: 1.7, z: 3.45, w: 0.5, h: 0.08, d: 0.08, color: 0x6a645c },
  { x: 3.72, y: 1.35, z: 5.2, w: 0.06, h: 0.7, d: 0.02, color: 0x2a2826 },
  { x: 3.72, y: 1.15, z: 5.45, w: 0.06, h: 0.45, d: 0.02, color: 0x2a2826 },
  { x: 3.72, y: 1.55, z: 5.7, w: 0.06, h: 0.55, d: 0.02, color: 0x2a2826 },
  { x: -2.72, y: 1.45, z: 18.2, w: 0.08, h: 1.1, d: 0.08, color: 0x6a645c },
  { x: 2.4, y: 0.08, z: 29.2, w: 1.4, h: 0.08, d: 0.7, color: 0x3f4a46 },
  { x: 6.4, y: 1.15, z: 29.4, w: 0.08, h: 1.1, d: 1.6, color: 0x4a5548 },
  { x: -2.2, y: 0.22, z: 39.4, w: 0.55, h: 0.28, d: 0.55, color: 0x6a5a3a },
  { x: -12.15, y: 0.35, z: 50, w: 1.5, h: 0.7, d: 8, color: 0x5a534c },
  { x: -12.15, y: 0.95, z: 50, w: 1.15, h: 0.5, d: 7.2, color: 0x514c46 },
  { x: -12.15, y: 0.35, z: 58, w: 1.5, h: 0.7, d: 5, color: 0x5a534c },
  { x: 12.15, y: 0.35, z: 56, w: 1.4, h: 0.7, d: 7, color: 0x564f48 },
  { x: 3.2, y: 0.28, z: 67.5, w: 0.7, h: 0.42, d: 0.55, color: 0x6a5346, rotZ: 1.2 },
  { x: 3.7, y: 0.22, z: 67.9, w: 0.45, h: 0.32, d: 0.4, color: 0x5c463c, rotZ: 0.8 },
  { x: -10.2, y: 1.25, z: 72, w: 0.08, h: 1.3, d: 2.2, color: 0x4a5548 },
  { x: 9.2, y: 2.15, z: 69.5, w: 2.4, h: 0.08, d: 1.6, color: 0x6a655c, rotZ: 0.15 },
  { x: -1.6, y: 0.18, z: 67.2, w: 0.5, h: 0.22, d: 0.5, color: 0x5c5348 },
  { x: 5.6, y: 0.38, z: 66.2, w: 1.3, h: 0.45, d: 0.7, color: 0x4a4038 },
  { x: 5.1, y: 0.22, z: 66.5, w: 0.28, h: 0.28, d: 0.12, color: 0x3a342c },
  { x: 6.15, y: 0.22, z: 65.9, w: 0.28, h: 0.28, d: 0.12, color: 0x3a342c },
  { x: 1.6, y: -0.35, z: 34.1, w: 3.4, h: 0.55, d: 0.7, color: 0x4a453e, rotZ: 1.35 },
  { x: -3.3, y: 0.35, z: 33.2, w: 1.1, h: 0.7, d: 0.8, color: 0x3d4a44 },
  { x: 3.4, y: 0.28, z: 35.2, w: 0.9, h: 0.55, d: 0.7, color: 0x3a4742 },
  { x: -1.2, y: 0.08, z: 32.6, w: 0.8, h: 0.1, d: 0.35, color: 0x8a938c },
  { x: 0.6, y: 0.08, z: 35.8, w: 0.7, h: 0.1, d: 0.3, color: 0x8a938c },
];

export function createBackdrop(scene, batch) {
  for (const beam of BEAMS) {
    batch.add(beam.w, beam.h, beam.d, beam.x, beam.y, beam.z, 0x5c4634, 0, 0, beam.rotZ || 0);
  }
  for (const prop of PROPS) {
    batch.add(prop.w, prop.h, prop.d, prop.x, prop.y, prop.z, prop.color, 0, 0, prop.rotZ || 0);
  }
  const geometries = [];
  const materials = [];
  const flash = { value: 0 };
  const time = { value: 0 };

  const skyGeo = new THREE.SphereGeometry(150, 16, 10);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uFlash: flash },
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.name = 'ashdod-sky';
  sky.frustumCulled = false;
  sky.renderOrder = -2;
  sky.position.set(0, -8, 58);
  scene.add(sky);

  const lineGeo = makeBuffer(houseRow());
  const lineMat = new THREE.ShaderMaterial({
    uniforms: { uFlash: flash },
    vertexShader: silhouetteVertex,
    fragmentShader: silhouetteFragment,
    fog: false,
  });
  const skyline = new THREE.Mesh(lineGeo, lineMat);
  skyline.name = 'ashdod-skyline';
  skyline.frustumCulled = false;
  skyline.renderOrder = -1;
  scene.add(skyline);

  const smokeGeo = makeBuffer(smokeParts());
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0x8a847c,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    fog: false,
  });
  const smoke = new THREE.Mesh(smokeGeo, smokeMat);
  smoke.name = 'ashdod-smoke';
  smoke.frustumCulled = false;
  scene.add(smoke);

  const rainCount = 80;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(rainCount * 3);
  const seeds = [];
  for (let i = 0; i < rainCount; i += 1) {
    const x = ((i * 17) % 29) - 14;
    const z = 24 + ((i * 13) % 70);
    const y = 2 + (i % 9) * 0.45;
    rainPos[i * 3] = x;
    rainPos[i * 3 + 1] = y;
    rainPos[i * 3 + 2] = z;
    seeds.push({ x, z, speed: 3.2 + (i % 5) * 0.35 });
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0x9aa4ae,
    size: 0.045,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const rain = new THREE.Points(rainGeo, rainMat);
  rain.name = 'rain';
  rain.frustumCulled = false;
  scene.add(rain);

  geometries.push(skyGeo, lineGeo, smokeGeo, rainGeo);
  materials.push(skyMat, lineMat, smokeMat, rainMat);

  let clock = 0;
  let nextBolt = 6.5;
  let bolt = 0;
  let quality = 'high';

  function applyQuality(next) {
    quality = next || 'high';
    const far = quality !== 'low';
    skyline.visible = far;
    smoke.visible = far;
  }

  return {
    draws: BACKDROP_DRAWS,
    geometries,
    materials,
    get flash() { return flash.value; },
    setQuality: applyQuality,
    step(dtMs, nextQuality) {
      if (nextQuality && nextQuality !== quality) applyQuality(nextQuality);
      const dt = dtMs / 1000;
      clock += dt;
      time.value = clock;
      if (quality === 'low') {
        flash.value = 0;
        bolt = 0;
      } else if (bolt > 0) {
        bolt = Math.max(0, bolt - dt);
        flash.value = bolt > 0.08 ? 1 : bolt / 0.08;
      } else if (clock >= nextBolt) {
        bolt = 0.16;
        flash.value = 1;
        nextBolt = clock + 7.5 + (clock % 3);
      } else {
        flash.value = 0;
      }
      const attr = rainGeo.attributes.position;
      for (let i = 0; i < rainCount; i += 1) {
        let y = attr.getY(i) - seeds[i].speed * dt;
        if (y < 0.2) y = 5.5;
        attr.setXYZ(i, seeds[i].x, y, seeds[i].z);
      }
      attr.needsUpdate = true;
    },
  };
}
