// main.js — Meridian Sky Courier: game loop, input, camera and mission flow.
// One job: wire the flight model, terrain, aircraft, rings, HUD and audio
// together into a playable game. The renderer owns the 3D scene; this file
// owns what happens in it.

import * as THREE from 'three';
import { createFlight, resetFlight, stepFlight, landingQuality, onRunwayStrip, speedKmh, headingDegrees, clamp } from './flight.js';
import { buildTerrain, buildLighting, terrainHeight, RUNWAY_Y, WORLD_EDGE } from './terrain.js';
import { buildAircraft, spinPropeller, setGearDown } from './aircraft.js';
import { buildMissions, buildRingMeshes, pulseNextRing, checkRingPass, ringsRemaining, allRingsPassed } from './rings.js';
import { createAudio, unlockAudio, updateAudio, playRingChime, playFuelChime, playLandingStinger, playCrashStinger, playClick, setMuted } from './audio.js';
import { createHud, updateHud, showTitle, showPause, showCrash, showFailed, showMissionDone, showTourComplete, hideScreens } from './hud.js';
import { shotPose, shotHud, SHOT_NAMES } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');
const SHOT_MODE = shotName !== null && SHOT_NAMES.includes(shotName);

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
buildLighting(scene);
buildTerrain(scene, seed);
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 6000);
camera.position.set(26, 7, 158);

const plane = buildAircraft();
scene.add(plane);

const flight = createFlight();
const missions = buildMissions();
const audio = createAudio();
const hud = createHud();

let missionIndex = 0;
let ringGroup = null;
let ringMeshes = [];
let nextRing = 0;
let phase = 'title'; // title | playing | paused | crashed | failed | done | tour
let score = 0;
let missionRingScore = 0;
let timeLeft = missions[0].timeLimit;
let cameraMode = 'chase'; // chase | cockpit
let best = 0;
try {
  best = Number(localStorage.getItem('meridian-best') || '0') || 0;
} catch {
  best = 0;
}

const keys = new Set();
let mouseSteer = { active: false, x: 0, y: 0 };
let lastPointer = null;

function currentMission() {
  return missions[missionIndex];
}

function loadMission(index, keepScore) {
  missionIndex = index;
  const mission = currentMission();
  if (ringGroup) scene.remove(ringGroup);
  const built = buildRingMeshes(mission);
  ringGroup = built.group;
  ringMeshes = built.meshes;
  scene.add(ringGroup);
  nextRing = 0;
  missionRingScore = 0;
  timeLeft = mission.timeLimit;
  resetFlight(flight, { x: 0, y: RUNWAY_Y + 0.9, z: 120, yaw: 0, speed: 0, throttle: 0, fuel: 100, grounded: true });
  if (!keepScore) score = 0;
}

function startMission(index, keepScore) {
  loadMission(index, keepScore);
  phase = 'playing';
  hideScreens(hud);
  unlockAudio(audio);
  playClick(audio);
}

function startGame() {
  score = 0;
  startMission(0, false);
}

function showTitleScreen() {
  phase = 'title';
  loadMission(0, false);
  showTitle(hud, currentMission().name, currentMission().briefing, best);
}

function endCrash(reason) {
  phase = 'crashed';
  playCrashStinger(audio);
  const mission = currentMission();
  showCrash(hud, reason, score, mission.rings.filter((r) => r.passed).length, mission.rings.length);
}

function endFailed(reason) {
  phase = 'failed';
  showFailed(hud, reason, score);
}

function completeMission() {
  const bonus = Math.round(timeLeft) * 5;
  score += bonus;
  playLandingStinger(audio);
  if (score > best) {
    best = score;
    try {
      localStorage.setItem('meridian-best', String(best));
    } catch {
      /* storage unavailable — best score just isn't saved */
    }
  }
  if (missionIndex + 1 >= missions.length) {
    phase = 'tour';
    showTourComplete(hud, score);
  } else {
    phase = 'done';
    showMissionDone(hud, currentMission().name, missionRingScore, bonus, score);
  }
}

// --- input ------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
    e.preventDefault();
  }
  unlockAudio(audio);
  keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  if (e.key === 'p' || e.key === 'P') togglePause();
  if (e.key === 'r' || e.key === 'R') {
    if (phase === 'playing' || phase === 'crashed' || phase === 'failed' || phase === 'paused') startGame();
  }
  if (e.key === 'c' || e.key === 'C') {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
  }
  if (e.key === 'm' || e.key === 'M') setMuted(audio, !audio.muted);
  if ((e.key === 'Enter' || e.key === ' ') && (phase === 'title' || phase === 'done' || phase === 'tour')) {
    if (phase === 'title') startGame();
    else if (phase === 'done') startMission(missionIndex + 1, true);
    else showTitleScreen();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
});

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio(audio);
  mouseSteer.active = true;
  lastPointer = { x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!mouseSteer.active || !lastPointer) return;
  mouseSteer.x = clamp(mouseSteer.x + (e.clientX - lastPointer.x) * 0.004, -1, 1);
  mouseSteer.y = clamp(mouseSteer.y + (e.clientY - lastPointer.y) * 0.004, -1, 1);
  lastPointer = { x: e.clientX, y: e.clientY };
});
function endPointer() {
  mouseSteer.active = false;
  mouseSteer.x *= 0.4;
  mouseSteer.y *= 0.4;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

document.getElementById('btn-start').addEventListener('click', () => startGame());
document.getElementById('btn-resume').addEventListener('click', () => togglePause());
document.getElementById('btn-retry').addEventListener('click', () => startGame());
document.getElementById('btn-retry-failed').addEventListener('click', () => startGame());
document.getElementById('btn-next').addEventListener('click', () => startMission(missionIndex + 1, true));
document.getElementById('btn-tour').addEventListener('click', () => showTitleScreen());

function togglePause() {
  if (phase === 'playing') {
    phase = 'paused';
    showPause(hud);
  } else if (phase === 'paused') {
    phase = 'playing';
    hideScreens(hud);
  }
}

function readInputs() {
  const pitchKey = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
  const rollKey =
    (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) -
    (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
  let throttleDelta = 0;
  if (keys.has('Shift') || keys.has('w')) throttleDelta += 0.55;
  if (keys.has('Control') || keys.has('s')) throttleDelta -= 0.55;
  return {
    pitch: clamp(pitchKey - mouseSteer.y, -1, 1),
    roll: clamp(rollKey + mouseSteer.x, -1, 1),
    throttleDelta,
    brake: keys.has('b') || keys.has('B'),
  };
}

// --- camera -----------------------------------------------------------
const chaseOffset = new THREE.Vector3();
const desiredCam = new THREE.Vector3();
const lookTarget = new THREE.Vector3();

function updateCamera(dt) {
  const forward = new THREE.Vector3(
    Math.sin(flight.yaw) * Math.cos(flight.pitch),
    Math.sin(flight.pitch),
    -Math.cos(flight.yaw) * Math.cos(flight.pitch),
  );
  if (cameraMode === 'cockpit') {
    desiredCam.copy(plane.position).addScaledVector(forward, 1.6);
    desiredCam.y += 1.5;
    camera.position.lerp(desiredCam, Math.min(1, dt * 18));
    lookTarget.copy(plane.position).addScaledVector(forward, 120);
    camera.lookAt(lookTarget);
    return;
  }
  // Chase: behind and above the tail, easing so it never snaps.
  chaseOffset.copy(forward).multiplyScalar(-24);
  chaseOffset.y += 8;
  desiredCam.copy(plane.position).add(chaseOffset);
  const ground = terrainHeight(desiredCam.x, desiredCam.z);
  if (desiredCam.y < ground + 3) desiredCam.y = ground + 3;
  camera.position.lerp(desiredCam, Math.min(1, dt * 5));
  lookTarget.copy(plane.position).addScaledVector(forward, 26);
  camera.lookAt(lookTarget);
}

// --- per-frame simulation ---------------------------------------------
const prevPos = new THREE.Vector3();
let elapsed = 0;

function tick(dt) {
  if (phase !== 'playing') return;
  timeLeft -= dt;
  if (timeLeft <= 0) {
    timeLeft = 0;
    endFailed('OUT OF TIME — the mail run missed its window.');
    return;
  }

  prevPos.set(flight.x, flight.y, flight.z);
  const wasGrounded = flight.grounded;
  const result = stepFlight(flight, readInputs(), dt, terrainHeight);
  const offCourse =
    Math.abs(flight.x) > WORLD_EDGE || Math.abs(flight.z) > WORLD_EDGE;
  if (offCourse) {
    // Nudge the nose back toward the middle of the archipelago.
    const home = Math.atan2(-flight.x, -flight.z);
    let d = home - flight.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    flight.yaw += clamp(d, -1, 1) * 0.35 * dt;
  }

  // Ring pass on the next ring in sequence.
  const mission = currentMission();
  if (nextRing < mission.rings.length) {
    const ring = mission.rings[nextRing];
    const mesh = ringMeshes[nextRing];
    if (checkRingPass(ring, mesh, prevPos, flight)) {
      ring.passed = true;
      nextRing += 1;
      if (ring.fuel) {
        flight.fuel = Math.min(100, flight.fuel + 45);
        score += 50;
        missionRingScore += 50;
        playFuelChime(audio);
      } else {
        score += 100;
        missionRingScore += 100;
        playRingChime(audio);
      }
    }
  }

  // Ground / water contact. Only a fresh touchdown is judged: while the
  // plane is already rolling on the ground it just rolls.
  if (result.contact && !wasGrounded) {
    const ground = result.ground;
    const overWater = ground < 0.6;
    if (overWater) {
      endCrash('DITCHED IN THE SEA — the courier swims home, the mail does not.');
      return;
    }
    const landing = landingQuality(flight);
    if (landing && landing.ok && onRunwayStrip(flight)) {
      flight.fuel = 100;
      flight.speed = 0;
      flight.throttle = 0;
      flight.throttleTarget = 0;
      if (allRingsPassed(mission)) {
        completeMission();
        return;
      }
      // Touch-and-go refuel: stay on the runway, take off again.
      flight.grounded = true;
    } else if (flight.speed > 34 || (landing && !landing.ok)) {
      endCrash(
        landing && !landing.ok
          ? `HARD LANDING — ${landing.why.toLowerCase()}. The runway forgives nothing.`
          : 'CRASHED INTO TERRAIN — watch the hills at golden hour.',
      );
      return;
    } else {
      // Slow roll on the ground: not a crash, just parked.
      flight.speed = Math.max(0, flight.speed - 20 * dt);
    }
  }

  updateAudio(audio, flight.throttle, speedKmh(flight), !flight.grounded);
}

// --- render -----------------------------------------------------------
function renderFrame(time) {
  // Place the 3D plane from the flight model.
  plane.position.set(flight.x, flight.y, flight.z);
  plane.rotation.order = 'YXZ';
  plane.rotation.y = flight.yaw;
  plane.rotation.x = flight.pitch;
  plane.rotation.z = -flight.roll;
  if (!SHOT_MODE) spinPropeller(plane, flight.throttle, 1 / 60);
  else plane.userData.propeller.rotation.z = 0.6;
  setGearDown(plane, flight.speed < 45 || flight.grounded);

  if (nextRing < ringMeshes.length) pulseNextRing(ringMeshes, nextRing, time);

  const mission = currentMission();
  const hudValues = {
    alt: flight.y,
    speedKmh: speedKmh(flight),
    heading: headingDegrees(flight),
    throttle: flight.throttle,
    fuel: flight.fuel,
    score,
    ringsLeft: ringsRemaining(mission),
    ringsTotal: mission.rings.length,
    timeLeft,
    missionName: mission.name,
    stalled: flight.stalled,
    outOfFuel: flight.outOfFuel,
    offCourse: Math.abs(flight.x) > WORLD_EDGE || Math.abs(flight.z) > WORLD_EDGE,
    grounded: flight.grounded,
  };
  updateHud(hud, hudValues);
  renderer.render(scene, camera);
}

// --- shot mode: one frozen, repeatable pose ---------------------------
function applyShot() {
  const pose = shotPose(shotName, missions);
  if (!pose) return;
  loadMission(0, false);
  const p = pose.plane;
  resetFlight(flight, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, speed: p.speed, throttle: p.throttle, fuel: p.fuel, grounded: false });
  flight.pitch = p.pitch;
  flight.roll = p.roll;
  phase = pose.state;
  if (pose.state === 'title') {
    document.body.classList.add('shot-start');
    showTitle(hud, currentMission().name, currentMission().briefing, best);
  } else {
    hideScreens(hud);
    // Mark the shot's rings as passed so the HUD reads the staged numbers.
    const frozen = shotHud(shotName);
    const mission = currentMission();
    const passed = mission.rings.length - frozen.ringsLeft;
    mission.rings.forEach((r, i) => {
      r.passed = i < passed;
    });
    nextRing = passed;
    score = frozen.score;
    timeLeft = frozen.timeLeft;
  }
  // Place the plane mesh, then frame the camera exactly once.
  plane.position.set(flight.x, flight.y, flight.z);
  plane.rotation.order = 'YXZ';
  plane.rotation.y = flight.yaw;
  plane.rotation.x = flight.pitch;
  plane.rotation.z = -flight.roll;
  plane.userData.propeller.rotation.z = 0.6;
  if (pose.camera) {
    camera.position.set(pose.camera.x, pose.camera.y, pose.camera.z);
    camera.lookAt(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
  } else {
    // Chase framing for this exact pose.
    const forward = new THREE.Vector3(
      Math.sin(flight.yaw) * Math.cos(flight.pitch),
      Math.sin(flight.pitch),
      -Math.cos(flight.yaw) * Math.cos(flight.pitch),
    );
    camera.position.copy(plane.position).addScaledVector(forward, -24);
    camera.position.y += shotName === 'land' ? 5 : 8;
    lookTarget.copy(plane.position).addScaledVector(forward, 26);
    camera.lookAt(lookTarget);
  }
  renderFrame(0);
  document.title = `Meridian Sky Courier — shot ${shotName}`;
}

// --- boot -------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

showTitleScreen();
if (SHOT_MODE) {
  applyShot();
  // Frozen: keep re-rendering the same frame (no sim, no clock).
  const loop = () => {
    requestAnimationFrame(loop);
    renderFrame(0);
  };
  loop();
} else {
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;
    tick(dt);
    if (phase === 'playing' || phase === 'paused') updateCamera(dt);
    else if (phase === 'title') camera.lookAt(plane.position.x, plane.position.y + 1, plane.position.z);
    renderFrame(elapsed);
  };
  requestAnimationFrame(loop);
}
