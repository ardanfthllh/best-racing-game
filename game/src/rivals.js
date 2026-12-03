// The rival drivers. Each one chases a point on its own racing line ahead
// of the car, brakes for the corner it can see coming, and keeps the field
// close with a gentle rubber band: too far ahead and it lifts, too far
// behind and it finds a little extra pace.
import { CAR } from './config.js';
import { forwardSpeed } from './car.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function angleDifference(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

/**
 * Steer one AI car for a step. `cars` is the whole field, used to avoid
 * running into the car ahead. `leaderProgress` is the furthest progress in
 * the race, for the rubber band.
 */
export function driveRival(car, track, dt, cars, leaderProgress) {
  const n = track.count;
  const fwd = forwardSpeed(car);
  const speed = Math.max(0, fwd);

  // Look ahead further the faster we go, and aim at our own line offset.
  const lookAhead = Math.floor(14 + speed * 0.055);
  const targetIndex = (car.sample + lookAhead) % n;
  const target = track.points[targetIndex];
  const nx = Math.cos(track.heading[targetIndex] + Math.PI / 2);
  const ny = Math.sin(track.heading[targetIndex] + Math.PI / 2);
  let aimX = target[0] + nx * car.driver.line;
  let aimY = target[1] + ny * car.driver.line;

  // Do not run into the car directly ahead: shift the aim point aside.
  for (const other of cars) {
    if (other === car) continue;
    const gap = Math.hypot(other.x - car.x, other.y - car.y);
    if (gap > 110) continue;
    const ahead = (other.x - car.x) * Math.cos(car.angle) + (other.y - car.y) * Math.sin(car.angle);
    if (ahead > 0 && ahead < 110) {
      const side = other.x * -Math.sin(car.angle) + other.y * Math.cos(car.angle) > 0 ? -1 : 1;
      aimX += -Math.sin(car.angle) * side * 46;
      aimY += Math.cos(car.angle) * side * 46;
    }
  }

  const wantAngle = Math.atan2(aimY - car.y, aimX - car.x);
  const diff = angleDifference(wantAngle, car.angle);
  car.steer = clamp(diff * 2.4, -1, 1);
  car.handbrake = Math.abs(diff) > 1.15 && speed > 320;

  // Corner speed: scan the curvature ahead and brake for the worst of it.
  let worst = 0;
  const scan = Math.floor(26 + speed * 0.12);
  for (let k = 4; k < scan; k += 3) {
    const c = Math.abs(track.curvature[(car.sample + k) % n]);
    if (c > worst) worst = c;
  }
  const cornerSpeed = CAR.maxSpeed / (1 + worst * 2600);
  let targetSpeed = Math.min(CAR.maxSpeed * car.driver.skill, cornerSpeed);
  if (car.offTrack) targetSpeed = Math.min(targetSpeed, CAR.offTrackMaxSpeed);

  // Rubber band: the field stays a race instead of a procession.
  const behind = leaderProgress - car.progress;
  if (behind > 700) targetSpeed *= 1.06;
  else if (behind < -60) targetSpeed *= 0.96;
  targetSpeed = Math.min(targetSpeed, CAR.maxSpeed * 1.03);

  if (speed < targetSpeed) {
    car.throttle = 1;
    car.brake = 0;
  } else if (speed > targetSpeed + 26) {
    car.throttle = 0;
    car.brake = clamp((speed - targetSpeed) / 180, 0.25, 1);
  } else {
    car.throttle = 0.35;
    car.brake = 0;
  }

  // Ease off the racing line a touch on the straights so cars look alive.
  car.driver.line += Math.sin(car.progress * 0.002 + car.driver.skill * 9) * 0.02;
}
