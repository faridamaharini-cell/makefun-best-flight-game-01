// flight.js — the arcade flight model for Meridian Sky Courier.
// One job: turn pilot inputs (pitch, roll, throttle) into a moving aircraft
// with speed, fuel burn, stall behaviour and ground/water collision checks.
// It knows nothing about rendering or the DOM; main.js drives it.

export const FLIGHT = {
  maxSpeed: 92, // m/s at full throttle, level flight (~331 km/h)
  minFlyingSpeed: 16, // below this the wing stops flying
  maxPitch: 0.5, // radians of nose up/down the stick commands
  maxRoll: 1.0, // radians of bank the stick commands
  turnRate: 0.85, // rad/s of heading change at full bank
  fuelDrainIdle: 0.12, // fuel %/s at idle
  fuelDrainFull: 0.62, // fuel %/s at full throttle
  runwayHalfWidth: 14,
  runwayHalfLength: 175,
};

export function createFlight() {
  return {
    // Position in metres; y is altitude above sea level.
    x: 0,
    y: 3,
    z: 120,
    yaw: 0, // 0 faces north (-Z), grows turning right
    pitch: 0, // nose up positive, radians
    roll: 0, // bank right positive, radians
    speed: 0, // m/s along the nose
    throttle: 0, // 0..1
    throttleTarget: 0,
    fuel: 100,
    verticalSpeed: 0, // m/s, for landing judgement
    stalled: false,
    outOfFuel: false,
    grounded: true,
  };
}

export function resetFlight(f, spot) {
  f.x = spot.x;
  f.y = spot.y;
  f.z = spot.z;
  f.yaw = spot.yaw ?? 0;
  f.pitch = 0;
  f.roll = 0;
  f.speed = spot.speed ?? 0;
  f.throttle = spot.throttle ?? 0;
  f.throttleTarget = f.throttle;
  f.fuel = spot.fuel ?? 100;
  f.verticalSpeed = 0;
  f.stalled = false;
  f.outOfFuel = false;
  f.grounded = spot.grounded ?? true;
}

// inputs: { pitch: -1..1 (up positive), roll: -1..1 (right positive),
//           throttleDelta: -1..1 per second, brake: bool }
// terrainHeight(x, z) is supplied by terrain.js so this file stays pure.
export function stepFlight(f, inputs, dt, terrainHeight) {
  // --- throttle -------------------------------------------------------
  if (f.fuel <= 0) {
    f.outOfFuel = true;
    f.throttleTarget = 0;
  } else {
    f.outOfFuel = false;
    f.throttleTarget = clamp(f.throttleTarget + inputs.throttleDelta * dt, 0, 1);
  }
  if (inputs.brake) f.throttleTarget = Math.max(0, f.throttleTarget - dt * 1.5);
  f.throttle += (f.throttleTarget - f.throttle) * Math.min(1, dt * 2.2);

  // --- attitude: the stick eases toward the commanded bank/pitch ------
  const targetPitch = inputs.pitch * FLIGHT.maxPitch;
  const targetRoll = inputs.roll * FLIGHT.maxRoll;
  const ease = Math.min(1, dt * 3.2);
  f.pitch += (targetPitch - f.pitch) * ease;
  f.roll += (targetRoll - f.roll) * ease;

  // --- speed: throttle pulls toward its cruise speed ------------------
  // Parked, the engine only rolls the plane when the throttle is open.
  const cruise = f.grounded
    ? f.throttle * FLIGHT.maxSpeed
    : 10 + f.throttle * (FLIGHT.maxSpeed - 10);
  f.speed += (cruise - f.speed) * Math.min(1, dt * 0.45);
  // Climbing bleeds speed, diving gains it.
  f.speed -= Math.sin(f.pitch) * 9.5 * dt;
  // A stalled wing cannot hold altitude.
  f.stalled = f.speed < FLIGHT.minFlyingSpeed && !f.grounded;
  if (f.stalled) f.speed = Math.max(6, f.speed - 3 * dt);
  f.speed = clamp(f.speed, 0, FLIGHT.maxSpeed + 25);

  // --- heading: banked turns only bite once there is airflow ---------
  const authority = clamp(f.speed / 55, 0.15, 1);
  f.yaw += f.roll * FLIGHT.turnRate * authority * dt;

  // --- position -------------------------------------------------------
  const cp = Math.cos(f.pitch);
  const vx = Math.sin(f.yaw) * cp * f.speed;
  // Below rotation speed the wing cannot lift the plane off the ground.
  let vy = Math.sin(f.pitch) * f.speed + (f.stalled ? -14 : 0);
  if (f.grounded && f.speed < 25) vy = 0;
  const vz = -Math.cos(f.yaw) * cp * f.speed;
  f.x += vx * dt;
  f.y += vy * dt;
  f.z += vz * dt;
  f.verticalSpeed = vy;

  // --- fuel -----------------------------------------------------------
  if (!f.grounded || f.throttle > 0.05) {
    f.fuel = Math.max(
      0,
      f.fuel - (FLIGHT.fuelDrainIdle + f.throttle * FLIGHT.fuelDrainFull) * dt,
    );
  }

  // --- ground contact -------------------------------------------------
  const ground = terrainHeight(f.x, f.z);
  const clearance = f.y - ground;
  if (clearance <= 1.1) {
    f.y = ground + 1.1;
    f.grounded = true;
    return { contact: true, ground, clearance };
  }
  f.grounded = false;
  return { contact: false, ground, clearance };
}

export function onRunwayStrip(f) {
  return (
    Math.abs(f.x) < FLIGHT.runwayHalfWidth && Math.abs(f.z) < FLIGHT.runwayHalfLength
  );
}

// A landing counts when the aircraft is slow, level-ish and sinking gently.
export function landingQuality(f) {
  if (!onRunwayStrip(f)) return null;
  if (f.speed > 34) return { ok: false, why: 'TOO FAST' };
  if (Math.abs(f.pitch) > 0.22) return { ok: false, why: 'NOSE NOT LEVEL' };
  if (Math.abs(f.roll) > 0.3) return { ok: false, why: 'WINGS NOT LEVEL' };
  if (f.verticalSpeed < -6) return { ok: false, why: 'SINKING TOO FAST' };
  return { ok: true, why: 'SMOOTH' };
}

export function speedKmh(f) {
  return f.speed * 3.6;
}

export function headingDegrees(f) {
  return ((f.yaw * 180) / Math.PI % 360 + 360) % 360;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
