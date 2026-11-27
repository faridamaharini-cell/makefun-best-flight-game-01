// terrain.js — the golden-hour archipelago for Meridian Sky Courier.
// One job: build the world the plane flies over (ocean, islands, runway,
// trees, clouds, sun) and answer terrainHeight(x, z) for the flight model
// and the missions, so the mesh and the collision math can never disagree.

import * as THREE from 'three';
import { mulberry32, makeNoise2D, range } from './random.js';

// Fixed island chart: [x, z, radius, height]. The main island holds the
// runway; the rest are the landmarks the rings thread between. The home
// island is low and gentle so the runway sits in a broad flat valley with
// clear approaches from both ends.
export const ISLANDS = [
  [0, 0, 520, 30], // Meridian — home island, runway
  [-650, -150, 260, 38], // Gull Rock
  [750, -250, 240, 34], // Twin Palms
  [200, 700, 280, 30], // Coral Bay
  [650, 550, 200, 28], // Sunrise Cay
  [-150, -850, 220, 40], // North Head
  [-950, 300, 180, 26], // Far West
  [1050, 350, 200, 30], // Far East
  [-420, 620, 130, 20], // Little Gull
  [480, -720, 150, 24], // Breaker Rock
];

export const RUNWAY_Y = 2.2;
export const WORLD_EDGE = 1300;

const noise = makeNoise2D(20261126);

// Analytic ground height. Flat near the runway strip, gaussian island
// bumps elsewhere, a little noise for rolling hills.
export function terrainHeight(x, z) {
  let h = 0;
  for (const [ix, iz, r, peak] of ISLANDS) {
    const dx = x - ix;
    const dz = z - iz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r * 4) {
      const d = Math.sqrt(d2);
      const fall = Math.max(0, Math.cos((Math.PI * d) / (r * 2)) * 0.5 + 0.5);
      h += peak * Math.pow(fall, 1.35);
    }
  }
  // Rolling hill noise, only where there is land.
  if (h > 1.5) h += noise(x * 0.012, z * 0.012) * 2.2;
  // Carve a broad, gentle valley around the runway strip so the airfield
  // sits flat with clear approaches from both ends: the ground eases from
  // runway height at the strip to full island height 380 m away.
  const dx = Math.max(0, Math.abs(x) - 14);
  const dz = Math.max(0, Math.abs(z) - 175);
  const dist = Math.sqrt(dx * dx + dz * dz);
  const t = Math.min(1, dist / 380);
  const blend = t * t * (3 - 2 * t);
  h = RUNWAY_Y + (h - RUNWAY_Y) * blend;
  return Math.max(0, h);
}

function groundColor(h, rand) {
  const c = new THREE.Color();
  if (h < 2.6) c.setHex(0xe8c98a); // sand
  else if (h < 3.4) c.setHex(0xcdbb7a); // dune grass edge
  else if (h < 22) c.setHex(0x5d8a44); // meadow green
  else if (h < 30) c.setHex(0x4a7a3c); // deep green hills
  else if (h < 38) c.setHex(0x3f7038); // forested slopes
  else c.setHex(0x7a6a58); // rocky tops
  const shade = 0.92 + rand() * 0.16;
  c.multiplyScalar(shade);
  return c;
}

export function buildTerrain(scene, seed) {
  const rand = mulberry32(seed);
  const group = new THREE.Group();
  group.name = 'archipelago';

  // --- ocean ----------------------------------------------------------
  const oceanGeo = new THREE.PlaneGeometry(5200, 5200, 1, 1);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x1e6f8f,
    roughness: 0.32,
    metalness: 0.05,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = 0;
  ocean.name = 'ocean';
  group.add(ocean);

  // --- land: one displaced plane with painted vertex colours ----------
  const SIZE = 2600;
  const SEG = 130;
  const landGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  landGeo.rotateX(-Math.PI / 2);
  const pos = landGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    const c = groundColor(h, rand);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  landGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  landGeo.computeVertexNormals();
  const land = new THREE.Mesh(
    landGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  );
  land.name = 'land';
  group.add(land);

  // --- runway: dark strip, white centreline, threshold bars -----------
  const runway = new THREE.Group();
  runway.name = 'runway';
  const stripMat = new THREE.MeshStandardMaterial({ color: 0x2e3138, roughness: 0.9 });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(26, 0.5, 350), stripMat);
  strip.position.y = RUNWAY_Y + 0.1;
  runway.add(strip);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf5f2e8, roughness: 0.7 });
  for (let z = -150; z <= 150; z += 30) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 14), lineMat);
    dash.position.set(0, RUNWAY_Y + 0.4, z);
    runway.add(dash);
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 2.2), lineMat);
      bar.position.set(side * (5 + k * 5.4), RUNWAY_Y + 0.4, side > 0 ? -162 : 162);
      runway.add(bar);
    }
  }
  // Lit edge lights: small amber bulbs down both sides.
  const bulbGeo = new THREE.SphereGeometry(0.55, 8, 6);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff9a1f,
    emissiveIntensity: 2.2,
  });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, 36);
  const m4 = new THREE.Matrix4();
  let bi = 0;
  for (let z = -170; z <= 170; z += 20) {
    for (const sx of [-13.5, 13.5]) {
      m4.makeTranslation(sx, RUNWAY_Y + 0.7, z);
      bulbs.setMatrixAt(bi++, m4);
    }
  }
  runway.add(bulbs);
  group.add(runway);

  // --- trees: instanced trunks + cone canopies ------------------------
  const treeSpots = [];
  let guard = 0;
  while (treeSpots.length < 260 && guard++ < 6000) {
    const x = range(rand, -1150, 1150);
    const z = range(rand, -1000, 1000);
    const h = terrainHeight(x, z);
    if (h > 4 && h < 30 && Math.abs(x) > 52) treeSpots.push([x, h, z]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 4, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const canopyGeo = new THREE.ConeGeometry(3.4, 9, 7);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x2f6b34, roughness: 1 });
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeSpots.length);
  treeSpots.forEach(([x, h, z], i) => {
    const s = 0.8 + rand() * 0.9;
    m4.makeScale(s, s, s);
    m4.setPosition(x, h + 2 * s, z);
    trunks.setMatrixAt(i, m4);
    m4.makeScale(s, s * (0.9 + rand() * 0.3), s);
    m4.setPosition(x, h + (4 + 4.5) * s * 0.5 + 2 * s, z);
    canopies.setMatrixAt(i, m4);
  });
  group.add(trunks);
  group.add(canopies);

  // --- clouds: puffy low-poly clusters drifting high ------------------
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffe9d2,
    emissive: 0xffc98f,
    emissiveIntensity: 0.55,
    roughness: 1,
    transparent: true,
    opacity: 0.92,
  });
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < 16; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      const s = range(rand, 14, 30);
      puff.scale.set(s, s * 0.42, s * 0.7);
      puff.position.set(range(rand, -26, 26), range(rand, -3, 3), range(rand, -12, 12));
      cloud.add(puff);
    }
    cloud.position.set(
      range(rand, -1400, 1400),
      range(rand, 130, 230),
      range(rand, -1400, 1400),
    );
    cloud.name = `cloud-${i}`;
    group.add(cloud);
  }

  // --- low golden sun disc on the western horizon ----------------------
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(70, 32),
    new THREE.MeshBasicMaterial({ color: 0xffc46b, fog: false }),
  );
  sun.position.set(-1900, 190, -900);
  sun.lookAt(0, 60, 0);
  sun.name = 'sun-disc';
  group.add(sun);

  scene.add(group);
  return group;
}

// Golden-hour lighting: warm low sun, soft amber sky, gentle haze.
export function buildLighting(scene) {
  const sunLight = new THREE.DirectionalLight(0xffd9a0, 2.6);
  sunLight.position.set(-600, 320, -350);
  sunLight.castShadow = false;
  scene.add(sunLight);
  const hemi = new THREE.HemisphereLight(0xffd9a8, 0x2e4a38, 1.1);
  scene.add(hemi);
  scene.background = new THREE.Color(0xffc98f);
  scene.fog = new THREE.Fog(0xf7b06a, 700, 2600);
  return { sunLight, hemi };
}
