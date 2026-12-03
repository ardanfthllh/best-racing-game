// Sunset Coast Grand Prix — the entry point. It owns the screen state
// (title → countdown → race → results), the animation loop with a fixed
// timestep, the camera, the audio, and the ?shot= screenshot mode. The race
// rules themselves live in race.js; the drawing lives in render.js.
import { VIEW, RACE, CAR } from './config.js';
import { createRace, playerPosition, stepRace, STEP } from './race.js';
import { forwardSpeed } from './car.js';
import { attachInput, endFrameInput, keyDown, keyPressed, makeInput, mouseClicked } from './input.js';
import { beep, chime, ensureAudio, makeAudio, updateAudio } from './audio.js';
import { addSkidMarks, createSkidLayer, createWorldLayer, drawFrame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

// Screenshot mode: stage one deterministic scene, draw it once, stop.
if (shot) {
  const view = stageShot(shot, seed, 0);
  drawFrame(ctx, view);
  status.textContent = `Sunset Coast Grand Prix screenshot: ${shot}.`;
} else {
  startGame();
}

function startGame() {
  const input = makeInput();
  attachInput(input, canvas);
  const audio = makeAudio();
  let colourIndex = 0;
  let state = createRace(seed, colourIndex);
  let worldLayer = createWorldLayer(state.track);
  let skidLayer = createSkidLayer();
  let skidCtx = skidLayer.getContext('2d');
  let screen = 'title';
  let countdownLeft = RACE.countdownSeconds;
  let lastTick = RACE.countdownSeconds;
  let accumulator = 0;
  let lastTime = performance.now();
  let camera = { x: state.player.x, y: state.player.y };
  let announced = '';

  function announce(text) {
    if (text === announced) return;
    announced = text;
    status.textContent = text;
  }

  function rebuildTitleState() {
    state = createRace(seed, colourIndex);
    worldLayer = createWorldLayer(state.track);
    camera = { x: state.player.x, y: state.player.y };
  }

  function resetRace() {
    state = createRace(seed, colourIndex);
    worldLayer = createWorldLayer(state.track);
    skidLayer = createSkidLayer();
    skidCtx = skidLayer.getContext('2d');
    screen = 'countdown';
    countdownLeft = RACE.countdownSeconds;
    lastTick = RACE.countdownSeconds;
    accumulator = 0;
    camera = { x: state.player.x, y: state.player.y };
    beep(audio, false);
  }

  function playerInput() {
    const steer =
      (keyDown(input, 'arrowleft', 'a') ? -1 : 0) +
      (keyDown(input, 'arrowright', 'd') ? 1 : 0);
    const throttle = keyDown(input, 'arrowup', 'w') ? 1 : 0;
    const brake = keyDown(input, 'arrowdown', 's') ? 1 : 0;
    return { steer, throttle, brake, handbrake: keyDown(input, 'space') };
  }

  function paintSkids() {
    for (const car of state.cars) {
      if (car.drifting) addSkidMarks(skidCtx, car);
    }
  }

  function buildView() {
    const player = state.player;
    return {
      track: state.track,
      worldLayer,
      skidLayer,
      camera,
      cars: state.cars,
      player,
      particles: state.particles,
      screen,
      count: Math.max(0, Math.ceil(countdownLeft)),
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
    };
  }

  function update(dt) {
    if (screen === 'title') {
      if (keyPressed(input, 'enter', ' ')) {
        ensureAudio(audio);
        resetRace();
      }
      if (keyPressed(input, 'arrowleft', 'a')) {
        colourIndex = (colourIndex + 3) % 4;
        rebuildTitleState();
      }
      if (keyPressed(input, 'arrowright', 'd')) {
        colourIndex = (colourIndex + 1) % 4;
        rebuildTitleState();
      }
      const click = mouseClicked(input);
      if (click) {
        const view = buildView();
        // drawTitle fills view.swatches; probe them against the click.
        drawFrame(ctx, view);
        for (const sw of view.swatches) {
          if (click.x >= sw.x && click.x <= sw.x + sw.w && click.y >= sw.y && click.y <= sw.y + sw.h) {
            colourIndex = ['#ff4757', '#2ed573', '#ffa502', '#1e90ff'].indexOf(sw.colour);
            rebuildTitleState();
          }
        }
        if (click.y > 660) {
          ensureAudio(audio);
          resetRace();
        }
      }
      camera.x += (state.player.x - camera.x) * 0.02;
      camera.y += (state.player.y - camera.y) * 0.02;
      return;
    }

    if (screen === 'countdown') {
      countdownLeft -= dt;
      const tick = Math.ceil(countdownLeft);
      if (tick !== lastTick && tick > 0) {
        lastTick = tick;
        beep(audio, false);
      }
      if (countdownLeft <= 0) {
        screen = 'race';
        beep(audio, true);
        announce('Go! Lap 1 of 3.');
      }
      return;
    }

    if (screen === 'race') {
      if (keyPressed(input, 'p')) {
        screen = 'paused';
        return;
      }
      const over = stepRace(state, playerInput(), dt);
      paintSkids();
      if (over) {
        screen = 'results';
        chime(audio);
        announce(
          state.playerWon
            ? 'You win the Sunset Coast Grand Prix!'
            : `Race over. You finished P${state.results.findIndex((r) => r.isPlayer) + 1}.`,
        );
      }
      const fwd = Math.abs(forwardSpeed(state.player));
      updateAudio(audio, fwd / CAR.maxSpeed, state.player.drifting, true);
      camera.x += (state.player.x + state.player.vx * 0.3 - camera.x) * 0.12;
      camera.y += (state.player.y + state.player.vy * 0.3 - camera.y) * 0.12;
      return;
    }

    if (screen === 'paused') {
      if (keyPressed(input, 'p', 'enter', ' ')) screen = 'race';
      updateAudio(audio, 0, false, false);
      return;
    }

    if (screen === 'results') {
      if (keyPressed(input, 'r', 'enter', ' ')) resetRace();
      const click = mouseClicked(input);
      if (click) resetRace();
      updateAudio(audio, 0, false, false);
    }
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    if (screen !== 'paused') {
      accumulator += dt;
      let guard = 0;
      while (accumulator >= STEP && guard < 8) {
        update(STEP);
        accumulator -= STEP;
        guard += 1;
      }
      if (guard === 8) accumulator = 0;
    } else {
      update(STEP);
    }
    if (keyPressed(input, 'm')) audio.muted = !audio.muted;
    if (keyPressed(input, 'r') && (screen === 'race' || screen === 'countdown')) resetRace();
    const view = buildView();
    drawFrame(ctx, view);
    if (screen === 'race') {
      announce(
        `Lap ${Math.max(1, Math.min(state.player.lap, RACE.laps))} of ${RACE.laps}, ` +
          `position ${view.position} of ${state.cars.length}, ` +
          `${Math.round(Math.abs(view.speedKmh))} kilometres per hour.`,
      );
    }
    endFrameInput(input);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
