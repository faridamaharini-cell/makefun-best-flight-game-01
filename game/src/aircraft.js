// aircraft.js — the Meridian Sky Courier herself, built from three.js
// primitives: a cream high-wing courier plane with teal wings, orange
// cheatline, glass canopy and a spinning two-blade propeller. One job:
// build the model and keep its moving parts (propeller, gear) animated.

import * as THREE from 'three';

export function buildAircraft() {
  const plane = new THREE.Group();
  plane.name = 'courier-plane';

  const cream = new THREE.MeshStandardMaterial({ color: 0xf3e6c8, roughness: 0.55 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x1f7a6d, roughness: 0.55 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe8641c, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x1c2f45,
    roughness: 0.15,
    metalness: 0.55,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x33302c, roughness: 0.7 });

  // Fuselage: a stretched body pointing -Z (the nose direction).
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 7.2, 12), cream);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.4;
  plane.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), cream);
  nose.scale.set(1, 1, 1.4);
  nose.position.z = -3.2;
  plane.add(nose);
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.18, 3.4, 10), cream);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.z = 5.4;
  plane.add(tailCone);

  // Orange cheatline stripe along the fuselage.
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.34, 6.6), orange);
  stripe.position.set(0, -0.12, 0.3);
  plane.add(stripe);

  // Canopy: dark glass bubble on top, ahead of the wing.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), glass);
  canopy.scale.set(1, 0.72, 1.7);
  canopy.position.set(0, 0.95, -1.2);
  plane.add(canopy);

  // High wing: one long slab with teal tips.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.28, 2.3), teal);
  wing.position.set(0, 0.85, 0.4);
  plane.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 2.3), orange);
    tip.position.set(side * 6.9, 0.85, 0.4);
    plane.add(tip);
    // Wingtip navigation light.
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshStandardMaterial({
        color: side < 0 ? 0xff2a2a : 0x2aff66,
        emissive: side < 0 ? 0xff2a2a : 0x2aff66,
        emissiveIntensity: 2.5,
      }),
    );
    lamp.position.set(side * 7.5, 0.85, 0.4);
    plane.add(lamp);
  }

  // Tail: horizontal stabiliser + vertical fin with the courier mark.
  const stab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 1.5), teal);
  stab.position.set(0, 0.35, 6.4);
  plane.add(stab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.4, 1.9), orange);
  fin.position.set(0, 1.35, 6.5);
  plane.add(fin);

  // Fixed landing gear: two wheels and a tail wheel.
  const gear = new THREE.Group();
  gear.name = 'landing-gear';
  const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 6), dark);
    leg.position.set(side * 1.0, -1.35, -0.6);
    gear.add(leg);
    const wheel = new THREE.Mesh(wheelGeo, dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.0, -1.95, -0.6);
    gear.add(wheel);
  }
  plane.add(gear);

  // Propeller: spinner cone + two blades on a hub at the nose.
  const prop = new THREE.Group();
  prop.name = 'propeller';
  prop.position.set(0, 0, -4.55);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 10), orange);
  spinner.rotation.x = -Math.PI / 2;
  prop.add(spinner);
  const bladeGeo = new THREE.BoxGeometry(0.34, 3.4, 0.1);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.5 });
  for (let i = 0; i < 2; i++) {
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.rotation.z = (i * Math.PI) / 2;
    blade.position.z = 0.1;
    prop.add(blade);
  }
  // A faint translucent disc so the spin reads at speed.
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.85, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  disc.position.z = 0.12;
  prop.add(disc);
  plane.add(prop);

  plane.userData.propeller = prop;
  plane.userData.gear = gear;
  return plane;
}

// Spin the propeller: faster with throttle, and a slow windmill when idle.
export function spinPropeller(plane, throttle, dt) {
  const prop = plane.userData.propeller;
  if (!prop) return;
  const rate = 4 + throttle * 55;
  prop.rotation.z += rate * dt;
}

export function setGearDown(plane, down) {
  plane.userData.gear.visible = down;
}
