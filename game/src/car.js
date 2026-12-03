// One racing car: position, heading and velocity, with arcade handling —
// grip that bites on asphalt, lets go when you yank the handbrake, and
// gives up on grass. The car has no idea what a lap is; the race director
// in main.js owns laps and positions.
import { CAR, TRACK } from './config.js';
import { lateralOffset, nearestSampleNear, onTrack } from './track.js';

export function makeCar(driver, x, y, angle) {
  return {
    driver,
    x,
    y,
    angle,
    // Velocity in world space; heading and motion may disagree while drifting.
    vx: 0,
    vy: 0,
    // -1..1 steering, 0..1 throttle, 0..1 brake, set by player or AI each step.
    steer: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    // How far along the track this car is; the race director reads it.
    sample: 0,
    progress: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    offTrack: false,
    drifting: false,
    boostLeft: 0,
    boostCooldown: 0,
    // Skid marks and smoke read these.
    slip: 0,
  };
}

/** Forward speed along the car's heading, px/s. */
export function forwardSpeed(car) {
  return car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
}

/** Sideways speed across the car's heading, px/s — the drift meter. */
export function lateralSpeed(car) {
  return -car.vx * Math.sin(car.angle) + car.vy * Math.cos(car.angle);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Advance one car a fixed step. `dt` is seconds. The track tells us whether
 * the car is on asphalt; grass caps the speed and loosens the grip.
 */
export function stepCar(car, track, dt) {
  const near = nearestSampleNear(track, car.x, car.y, car.sample);
  car.sample = near;
  car.offTrack = !onTrack(track, near, car.x, car.y);
  const lat = lateralOffset(track, near, car.x, car.y);
  const wayOff = Math.abs(lat) > TRACK.halfWidth + TRACK.runoff;

  const fwd = forwardSpeed(car);
  const lat2 = lateralSpeed(car);
  const maxSpeed = car.offTrack ? CAR.offTrackMaxSpeed : CAR.maxSpeed;
  const grip = car.handbrake
    ? CAR.driftGrip
    : car.offTrack
      ? CAR.offTrackGrip
      : CAR.grip;

  // Steering bites harder the faster you go, up to a point, then washes out.
  const steerAuthority = clamp(Math.abs(fwd) / 240, 0, 1) * (1 - clamp(Math.abs(fwd) / CAR.maxSpeed, 0, 1) * 0.35);
  const turn = car.steer * CAR.steerRate * steerAuthority * (fwd >= 0 ? 1 : -1);
  car.angle += turn * dt;

  // Pedals.
  let accel = 0;
  if (car.throttle > 0) accel += CAR.accel * car.throttle;
  if (car.brake > 0) {
    accel -= fwd > 12 ? CAR.brake * car.brake : CAR.accel * 0.55 * car.brake;
  }
  // Boost pads: a hard shove along the heading, then a cooldown.
  if (car.boostLeft > 0) {
    accel += CAR.boostAccel;
    car.boostLeft -= dt;
  }
  if (car.boostCooldown > 0) car.boostCooldown -= dt;

  let newFwd = fwd + accel * dt;
  // Drag and rolling resistance, stronger off the road.
  const drag = car.offTrack || wayOff ? 0.9 : 0.28;
  newFwd -= newFwd * drag * dt;
  if (wayOff) newFwd *= 1 - 2.2 * dt;
  // A boost pad lets the car past its normal top speed for a moment.
  const topSpeed = car.boostLeft > 0 ? maxSpeed * 1.45 : maxSpeed;
  newFwd = clamp(newFwd, -CAR.maxReverse, topSpeed);

  // Sideways velocity decays by grip; handbrake keeps it alive: a drift.
  const latDecay = Math.exp(-grip * dt);
  const newLat = lat2 * latDecay;
  car.slip = Math.abs(newLat);
  car.drifting = car.handbrake && Math.abs(fwd) > 200 && Math.abs(newLat) > 60;

  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  car.vx = cos * newFwd - sin * newLat;
  car.vy = sin * newFwd + cos * newLat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Keep the car inside the world; the fences bounce it back softly.
  const margin = 30;
  if (car.x < margin) { car.x = margin; car.vx = Math.abs(car.vx) * 0.4; }
  if (car.x > 2800 - margin) { car.x = 2800 - margin; car.vx = -Math.abs(car.vx) * 0.4; }
  if (car.y < margin) { car.y = margin; car.vy = Math.abs(car.vy) * 0.4; }
  if (car.y > 1900 - margin) { car.y = 1900 - margin; car.vy = -Math.abs(car.vy) * 0.4; }
}

/** Shove two overlapping cars apart and trade a little speed: a bump. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  const minDist = CAR.length * 0.82;
  if (dist >= minDist) return false;
  const push = (minDist - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const swap = 0.5;
  const avx = a.vx;
  const avy = a.vy;
  a.vx = a.vx * (1 - swap) + b.vx * swap;
  a.vy = a.vy * (1 - swap) + b.vy * swap;
  b.vx = b.vx * (1 - swap) + avx * swap;
  b.vy = b.vy * (1 - swap) + avy * swap;
  return true;
}

/** Put a car on the grid slot `slot` (0 = pole) behind the start line. */
export function placeOnGrid(car, track, slot) {
  const n = track.count;
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const index = (n - 26 - row * 14 + n) % n;
  const p = track.points[index];
  const nx = Math.cos(track.heading[index] + Math.PI / 2);
  const ny = Math.sin(track.heading[index] + Math.PI / 2);
  car.x = p[0] + nx * side * 34;
  car.y = p[1] + ny * side * 34;
  car.angle = track.heading[index];
  car.vx = 0;
  car.vy = 0;
  car.sample = index;
}
