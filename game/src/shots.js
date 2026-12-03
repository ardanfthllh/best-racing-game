// Screenshot scenes behind ?shot=start|play|drift|end. Each one replays the
// real race from a fresh state with a fixed seed and a fixed step, steered
// by the same autopilot that drives the rivals, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { createRace, playerPosition, stepRace, STEP } from './race.js';
import { forwardSpeed } from './car.js';
import { lateralOffset } from './track.js';
import { addSkidMarks, createSkidLayer, createWorldLayer } from './render.js';

/** Step the race `seconds` forward with the autopilot driving every car. */
function simulate(state, skidCtx, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (stepRace(state, null, STEP)) break;
    paintSkids(state, skidCtx);
  }
}

function paintSkids(state, skidCtx) {
  for (const car of state.cars) {
    if (car.drifting) addSkidMarks(skidCtx, car);
  }
}

/** The view object render.js draws: layers, camera, HUD numbers. */
function makeView(state, screen, skidLayer, extra) {
  const worldLayer = createWorldLayer(state.track);
  const player = state.player;
  const camera = { x: player.x + player.vx * 0.3, y: player.y + player.vy * 0.3 };
  return {
    track: state.track,
    worldLayer,
    skidLayer,
    camera,
    cars: state.cars,
    player,
    particles: state.particles,
    screen,
    count: 3,
    raceTime: state.raceTime,
    lapTimes: state.lapTimes,
    bestLap: state.bestLap,
    lapElapsed: state.raceTime - state.lapStart,
    position: playerPosition(state),
    speedKmh: Math.abs(forwardSpeed(player)) * 0.5,
    boostReady: player.boostCooldown <= 0,
    banner: state.banner,
    playerColour: player.driver.colour,
    startLabel: 'Press ENTER or click START RACE',
    results: state.results,
    playerWon: state.playerWon,
    swatches: [],
    ...extra,
  };
}

/**
 * Stage the named scene (start, play, drift or end; any other name is start)
 * and return the view to draw. `seed` fixes the decor and the race.
 */
export function stageShot(name, seed, colourIndex) {
  const state = createRace(seed, colourIndex);
  const skidLayer = createSkidLayer();
  const skidCtx = skidLayer.getContext('2d');

  if (name === 'play') {
    simulate(state, skidCtx, 52);
    return makeView(state, 'race', skidLayer);
  }
  if (name === 'drift') {
    // Hunt for a good drift moment: the player mid-corner, near the centre
    // of the asphalt, carrying speed — then yank the handbrake.
    const maxSteps = Math.round(60 / STEP);
    let found = false;
    for (let i = 0; i < maxSteps && !found; i += 1) {
      stepRace(state, null, STEP);
      paintSkids(state, skidCtx);
      const p = state.player;
      if (state.raceTime < 6) continue;
      const corner = Math.abs(state.track.curvature[p.sample]);
      const centred = Math.abs(lateralOffset(state.track, p.sample, p.x, p.y));
      if (corner > 0.0004 && centred < 26 && Math.abs(forwardSpeed(p)) > 260) found = true;
    }
    if (!found) simulate(state, skidCtx, 4);
    // Ease off the handbrake the moment the car leaves the asphalt, so the
    // frame shows a drift on the track, not a car lost in the grass.
    const steps = Math.round(0.8 / STEP);
    for (let i = 0; i < steps; i += 1) {
      const input = state.player.offTrack
        ? null
        : { steer: 0.7, throttle: 1, brake: 0, handbrake: true };
      stepRace(state, input, STEP);
      paintSkids(state, skidCtx);
    }
    return makeView(state, 'race', skidLayer);
  }
  if (name === 'end') {
    simulate(state, skidCtx, 400);
    return makeView(state, 'results', skidLayer);
  }
  // Start: the title screen over the cars on the grid.
  return makeView(state, 'title', skidLayer);
}
