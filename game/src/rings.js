// rings.js — the three courier sorties of Meridian Sky Courier.
// One job: define each mission's ring course, build the ring meshes, and
// detect when the plane flies through the next ring in sequence. Ring
// altitudes are lifted above the terrain at build time so no ring ever
// hides inside a hill.

import * as THREE from 'three';
import { terrainHeight } from './terrain.js';

// [x, authoredAltitude, z, fuelRing?] — y is raised over terrain in build.
const MISSION_DEFS = [
  {
    name: 'Sortie 1 — Sunrise Mail Run',
    briefing: 'Six rings down the coast, then land back on the Meridian runway.',
    timeLimit: 240,
    rings: [
      [0, 32, -140, 0],
      [0, 36, -330, 0],
      [-90, 42, -500, 0],
      [-240, 46, -580, 0],
      [-400, 42, -430, 0],
      [-490, 38, -220, 0],
    ],
  },
  {
    name: 'Sortie 2 — Storm Gap Slalom',
    briefing: 'Eight tight rings weaving the island gaps. Watch your speed.',
    timeLimit: 300,
    rings: [
      [150, 32, -160, 0],
      [330, 36, -360, 0],
      [300, 42, -620, 0],
      [120, 46, -780, 0],
      [-120, 42, -830, 0],
      [-330, 46, -700, 0],
      [-460, 38, -500, 0],
      [-380, 34, -280, 0],
    ],
  },
  {
    name: 'Sortie 3 — Golden Hour Grand Tour',
    briefing: 'Ten rings around the whole archipelago. Green rings refuel you.',
    timeLimit: 360,
    rings: [
      [0, 36, -420, 0],
      [410, 42, -520, 0],
      [700, 46, -300, 0],
      [760, 42, 110, 1],
      [500, 46, 460, 0],
      [150, 42, 660, 0],
      [-210, 46, 610, 0],
      [-560, 42, 360, 1],
      [-660, 38, 0, 0],
      [-400, 34, -210, 0],
    ],
  },
];

export const RING_RADIUS = 15;

export function buildMissions() {
  return MISSION_DEFS.map((def) => ({
    name: def.name,
    briefing: def.briefing,
    timeLimit: def.timeLimit,
    rings: def.rings.map(([x, y, z, fuel]) => {
      const ground = terrainHeight(x, z);
      return {
        x,
        y: Math.max(y, ground + 20),
        z,
        radius: RING_RADIUS,
        fuel: fuel === 1,
        passed: false,
      };
    }),
  }));
}

// Build the torus meshes for one mission. Returns { group, meshes } where
// meshes[i] is the ring mesh for rings[i].
export function buildRingMeshes(mission) {
  const group = new THREE.Group();
  group.name = 'rings';
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffc93c,
    emissive: 0xcc7a00,
    emissiveIntensity: 0.9,
    roughness: 0.35,
    metalness: 0.6,
  });
  const fuelMat = new THREE.MeshStandardMaterial({
    color: 0x37e08a,
    emissive: 0x0a8a44,
    emissiveIntensity: 1.1,
    roughness: 0.35,
    metalness: 0.5,
  });
  const geo = new THREE.TorusGeometry(RING_RADIUS, 1.3, 12, 42);
  const meshes = mission.rings.map((ring, i) => {
    const mesh = new THREE.Mesh(geo, ring.fuel ? fuelMat : goldMat.clone());
    mesh.position.set(ring.x, ring.y, ring.z);
    // Face the ring toward the previous ring (or the runway for the first),
    // so the pilot flies through the hole, not past the edge.
    const from =
      i === 0 ? { x: 0, y: ring.y, z: 140 } : mission.rings[i - 1];
    mesh.lookAt(from.x, from.y, from.z);
    mesh.userData.ringIndex = i;
    group.add(mesh);
    return mesh;
  });
  return { group, meshes };
}

// The next ring breathes so the pilot can always spot it.
export function pulseNextRing(meshes, nextIndex, time) {
  meshes.forEach((mesh, i) => {
    if (i === nextIndex) {
      const s = 1 + Math.sin(time * 4) * 0.045;
      mesh.scale.setScalar(s);
      mesh.material.emissiveIntensity = 1.4 + Math.sin(time * 4) * 0.5;
    } else {
      mesh.scale.setScalar(1);
      mesh.material.emissiveIntensity = 0.9;
    }
  });
}

// Crossing test: the segment from the previous position to the current
// one crosses the ring's plane, and the crossing point lies inside the
// hole. Segment/plane intersection (not a sign flip) so a frame that lands
// exactly on the plane still counts.
export function checkRingPass(ring, mesh, prevPos, pos) {
  const normal = new THREE.Vector3();
  mesh.getWorldDirection(normal);
  const centre = mesh.position;
  const dPrev =
    (prevPos.x - centre.x) * normal.x +
    (prevPos.y - centre.y) * normal.y +
    (prevPos.z - centre.z) * normal.z;
  const dNow =
    (pos.x - centre.x) * normal.x +
    (pos.y - centre.y) * normal.y +
    (pos.z - centre.z) * normal.z;
  if (dPrev === dNow) return false;
  const t = dPrev / (dPrev - dNow);
  if (t < 0 || t > 1) return false;
  const cx = prevPos.x + (pos.x - prevPos.x) * t - centre.x;
  const cy = prevPos.y + (pos.y - prevPos.y) * t - centre.y;
  const cz = prevPos.z + (pos.z - prevPos.z) * t - centre.z;
  const radial = Math.sqrt(cx * cx + cy * cy + cz * cz);
  return radial < ring.radius * 0.92;
}

export function ringsRemaining(mission) {
  return mission.rings.filter((r) => !r.passed).length;
}

export function allRingsPassed(mission) {
  return mission.rings.every((r) => r.passed);
}
