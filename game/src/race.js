// The race itself: the cars, the clock, laps, positions and the finish.
// It knows nothing about the screen or the keyboard; main.js feeds it
// player input and renders what it returns, and shots.js replays it.
import { CAR, DRIVERS, RACE } from './config.js';
import { buildTrack, sampleDistance } from './track.js';
import { collideCars, forwardSpeed, makeCar, placeOnGrid, stepCar } from './car.js';
import { driveRival } from './rivals.js';
import { makeRandom } from './random.js';

const STEP = 1 / 60;
const FINISH_GRACE_SECONDS = 20;

const COLOURS = ['#ff4757', '#2ed573', '#ffa502', '#1e90ff'];
const ACCENTS = ['#ff6b81', '#7bed9f', '#eccc68', '#70a1ff'];

/** Fresh race state: track, four cars on the grid, clock at zero. */
export function createRace(seed, colourIndex) {
  const track = buildTrack(seed);
  const drivers = DRIVERS.map((d, i) => ({
    ...d,
    number: i + 1,
    colour: i === 0 ? COLOURS[colourIndex % COLOURS.length] : d.colour,
    accent: i === 0 ? ACCENTS[colourIndex % COLOURS.length] : d.accent,
  }));
  const cars = drivers.map((driver, i) => {
    const car = makeCar(driver, 0, 0, 0);
    placeOnGrid(car, track, i);
    // Lap 0 is the run up to the line: the first crossing starts lap 1.
    car.lap = 0;
    car.progress = carProgress({ track }, car);
    return car;
  });
  return {
    seed,
    rng: makeRandom(seed * 7919 + 13),
    track,
    cars,
    player: cars[0],
    raceTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    banner: '',
    bannerLeft: 0,
    particles: [],
    finished: false,
    finishClock: 0,
    results: null,
    playerWon: false,
  };
}

/** Total progress along the race: laps done plus distance this lap. */
export function carProgress(state, car) {
  return (car.lap - 1) * state.track.length + sampleDistance(state.track, car.sample);
}

/** The player's current position, 1-based, by total progress. */
export function playerPosition(state) {
  const ordered = [...state.cars].sort((a, b) => carProgress(state, b) - carProgress(state, a));
  return ordered.indexOf(state.player) + 1;
}

function spawnParticles(state, car, dt) {
  if (!car.drifting && !car.offTrack) return;
  const rear = -16;
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  for (const side of [-10, 10]) {
    if (state.rng() < 0.75) continue;
    state.particles.push({
      x: car.x + cos * rear - sin * side,
      y: car.y + sin * rear + cos * side,
      vx: -car.vx * 0.08 + (state.rng() - 0.5) * 26,
      vy: -car.vy * 0.08 + (state.rng() - 0.5) * 26,
      size: 7 + state.rng() * 8,
      life: 0.7,
      maxLife: 0.7,
      colour: car.offTrack ? '#d8c49a' : '#cfd6dd',
    });
  }
  void dt;
}

function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}

/** A car crossing a boost pad gets a shove and a cooldown. */
function checkBoostPads(state, car) {
  if (car.boostCooldown > 0 || car.boostLeft > 0) return;
  for (const pad of state.track.pads) {
    if (Math.hypot(pad.x - car.x, pad.y - car.y) < 52) {
      car.boostLeft = CAR.boostSeconds;
      car.boostCooldown = CAR.boostCooldown;
      break;
    }
  }
}

/**
 * One fixed step of the race. `playerInput` is the player's pedals, or null
 * to let the autopilot drive the player's car too (screenshot scenes).
 * Returns true the moment the race is over.
 */
export function stepRace(state, playerInput, dt) {
  state.raceTime += dt;
  if (state.bannerLeft > 0) state.bannerLeft -= dt;
  else state.banner = '';

  const leader = Math.max(...state.cars.map((c) => carProgress(state, c)));
  for (const car of state.cars) {
    const isPlayer = car === state.player;
    if (isPlayer && playerInput) {
      car.steer = playerInput.steer;
      car.throttle = playerInput.throttle;
      car.brake = playerInput.brake;
      car.handbrake = playerInput.handbrake;
    } else {
      driveRival(car, state.track, dt, state.cars, leader);
    }
    const prevSample = car.sample;
    stepCar(car, state.track, dt);
    checkBoostPads(state, car);
    spawnParticles(state, car, dt);
    // Crossed the start line forward: a lap is done.
    const n = state.track.count;
    if (prevSample > n * 0.75 && car.sample < n * 0.25 && !car.finished) {
      car.lap += 1;
      if (isPlayer) {
        if (car.lap === 1) {
          // First crossing starts the clock; the run-up is not a lap.
          state.lapStart = state.raceTime;
          state.banner = 'GO — LAP 1';
          state.bannerLeft = 1.6;
        } else {
          const lapTime = state.raceTime - state.lapStart;
          state.lapTimes.push(lapTime);
          if (lapTime > 0 && (state.bestLap === 0 || lapTime < state.bestLap)) state.bestLap = lapTime;
          state.lapStart = state.raceTime;
          if (car.lap === RACE.laps) {
            state.banner = 'FINAL LAP!';
            state.bannerLeft = 2.5;
          } else if (car.lap < RACE.laps) {
            state.banner = `LAP ${car.lap}`;
            state.bannerLeft = 1.6;
          }
        }
        if (car.lap > RACE.laps) {
          car.finished = true;
          car.finishTime = state.raceTime;
        }
      } else if (car.lap > RACE.laps && !car.finished) {
        car.finished = true;
        car.finishTime = state.raceTime;
      }
    }
    // Crossed it backwards: undo the lap, so reversing never cheats.
    if (prevSample < n * 0.25 && car.sample > n * 0.75 && car.lap > 1 && !car.finished) {
      car.lap -= 1;
    }
    car.progress = carProgress(state, car);
  }

  for (let i = 0; i < state.cars.length; i += 1) {
    for (let j = i + 1; j < state.cars.length; j += 1) {
      collideCars(state.cars[i], state.cars[j]);
    }
  }
  updateParticles(state, dt);

  if (state.player.finished && !state.finished) {
    state.finishClock += dt;
    const allDone = state.cars.every((c) => c.finished);
    if (allDone || state.finishClock > FINISH_GRACE_SECONDS) {
      finishRace(state);
      return true;
    }
  }
  return false;
}

/** Build the results table once the race is over. */
function finishRace(state) {
  const total = state.track.length * RACE.laps;
  const results = state.cars.map((car) => {
    let time = car.finishTime;
    if (!car.finished) {
      // Projected: the time left at the car's average pace so far.
      const pace = car.progress > 0 ? state.raceTime / car.progress : 0.004;
      time = state.raceTime + (total - car.progress) * pace;
    }
    return { name: car.driver.name, colour: car.driver.colour, time, isPlayer: car === state.player };
  });
  results.sort((a, b) => a.time - b.time);
  state.results = results;
  state.playerWon = results[0].isPlayer;
  state.finished = true;
}

export { STEP };
