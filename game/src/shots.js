// shots.js — staged screenshot scenes for Meridian Sky Courier.
// One job: for each ?shot= name, put the plane, camera and screens into one
// fixed, repeatable pose so the same URL renders the same frame every load.
// Shot mode freezes the simulation (no ticking clock, no spinning prop),
// so a screenshot taken at any moment after load looks identical.

export const SHOT_NAMES = ['start', 'play', 'ring', 'land'];

// Each shot returns { state, plane, camera, lookAt, title: bool } where
// state is the game phase to display and plane is the flight-model pose.
export function shotPose(name, missions) {
  const first = missions[0];
  const ring2 = first.rings[2];
  switch (name) {
    case 'start':
      return {
        state: 'title',
        plane: { x: 0, y: 3.1, z: 120, yaw: 0, pitch: 0, roll: 0, speed: 0, throttle: 0, fuel: 100 },
        // Title card sits on the left of the frame (see body.shot-start in
        // index.html); the camera frames the plane on the right, with the
        // lit runway stretching away behind it.
        camera: { x: 18, y: 5.5, z: 144 },
        lookAt: { x: -14, y: 3.5, z: 112 },
        cockpit: false,
      };
    case 'play':
      return {
        state: 'playing',
        plane: { x: -30, y: 40, z: -250, yaw: 0.12, pitch: 0.03, roll: 0.32, speed: 58, throttle: 0.72, fuel: 78 },
        // Classic chase view: banked plane, next ring ahead, coast below.
        camera: null, // chase camera computed from the plane
        lookAt: null,
        cockpit: false,
      };
    case 'ring':
      return {
        state: 'playing',
        // Nose just through ring 3 of the Mail Run, ring framing the plane.
        plane: { x: ring2.x - 4, y: ring2.y, z: ring2.z + 14, yaw: 0.35, pitch: 0, roll: 0.15, speed: 62, throttle: 0.8, fuel: 71 },
        camera: { x: ring2.x + 34, y: ring2.y + 10, z: ring2.z + 42 },
        lookAt: { x: ring2.x, y: ring2.y, z: ring2.z - 6 },
        cockpit: false,
      };
    case 'land':
      return {
        state: 'playing',
        // Final approach: low over the threshold, runway lights ahead.
        plane: { x: 2, y: 16, z: 330, yaw: 0, pitch: -0.05, roll: 0, speed: 30, throttle: 0.32, fuel: 64 },
        camera: null, // chase camera, slightly low
        lookAt: null,
        cockpit: false,
      };
    default:
      return null;
  }
}

// Deterministic per-shot HUD numbers so instruments read the same in
// every capture (score/rings/time are frozen, not ticking).
export function shotHud(name) {
  switch (name) {
    case 'start':
      return { score: 0, ringsLeft: 6, ringsTotal: 6, timeLeft: 240 };
    case 'play':
      return { score: 200, ringsLeft: 4, ringsTotal: 6, timeLeft: 198 };
    case 'ring':
      return { score: 300, ringsLeft: 3, ringsTotal: 6, timeLeft: 187 };
    case 'land':
      return { score: 600, ringsLeft: 0, ringsTotal: 6, timeLeft: 142 };
    default:
      return { score: 0, ringsLeft: 6, ringsTotal: 6, timeLeft: 240 };
  }
}
