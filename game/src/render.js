// All drawing: a pre-rendered world (grass, asphalt, curbs, stands), a
// persistent skid-mark layer, the cars, particles, the HUD and the screens.
// The camera follows the player's car; the world is bigger than the view.
import { VIEW, TRACK, RACE } from './config.js';

const GRASS_A = '#3d8b4f';
const GRASS_B = '#357e46';
const SAND = '#e0c078';
const ASPHALT = '#3a3f4a';
const ASPHALT_EDGE = '#f4f6f8';
const CURB_RED = '#e63946';
const CURB_WHITE = '#f1faee';

/** A canvas the size of the world, or null when canvas is unavailable. */
function makeLayer(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Paint the static world once: grass, beach, asphalt, curbs, start line. */
export function createWorldLayer(track) {
  const layer = makeLayer(2800, 1900);
  const ctx = layer.getContext('2d');

  // Grass with a mown checker of two greens.
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(0, 0, 2800, 1900);
  ctx.fillStyle = GRASS_B;
  const cell = 140;
  for (let y = 0; y < 1900 / cell; y += 1) {
    for (let x = 0; x < 2800 / cell; x += 1) {
      if ((x + y) % 2 === 0) ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  // The beach along the bottom edge, where the circuit meets the sea.
  ctx.fillStyle = SAND;
  ctx.fillRect(0, 1760, 2800, 140);
  ctx.fillStyle = '#4aa3df';
  ctx.fillRect(0, 1860, 2800, 40);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let x = 0; x < 2800; x += 90) {
    ctx.beginPath();
    ctx.ellipse(x + 30, 1852, 34, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const path = new Path2D();
  track.points.forEach((p, i) => {
    if (i === 0) path.moveTo(p[0], p[1]);
    else path.lineTo(p[0], p[1]);
  });
  path.closePath();

  // Runoff apron, then the asphalt ribbon.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = (TRACK.halfWidth + TRACK.runoff) * 2;
  ctx.stroke(path);
  ctx.strokeStyle = ASPHALT;
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke(path);

  // Red-white curbs on both edges of the asphalt.
  for (const [offset, color] of [[-1, CURB_RED], [1, CURB_WHITE]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = TRACK.curbWidth;
    ctx.setLineDash([26, 26]);
    ctx.lineDashOffset = offset < 0 ? 0 : 26;
    ctx.beginPath();
    track.points.forEach((p, i) => {
      const nx = Math.cos(track.heading[i] + Math.PI / 2) * offset;
      const ny = Math.sin(track.heading[i] + Math.PI / 2) * offset;
      const x = p[0] + nx * (TRACK.halfWidth + TRACK.curbWidth / 2);
      const y = p[1] + ny * (TRACK.halfWidth + TRACK.curbWidth / 2);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Centre dashes and the outer white edge lines.
  ctx.strokeStyle = 'rgba(244,246,248,0.85)';
  ctx.lineWidth = 4;
  ctx.setLineDash([34, 40]);
  ctx.stroke(path);
  ctx.setLineDash([]);
  ctx.strokeStyle = ASPHALT_EDGE;
  ctx.lineWidth = 3;
  for (const offset of [-1, 1]) {
    ctx.beginPath();
    track.points.forEach((p, i) => {
      const nx = Math.cos(track.heading[i] + Math.PI / 2) * offset;
      const ny = Math.sin(track.heading[i] + Math.PI / 2) * offset;
      const x = p[0] + nx * TRACK.halfWidth;
      const y = p[1] + ny * TRACK.halfWidth;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }

  // The checkered start/finish line across the asphalt at sample 0.
  drawStartLine(ctx, track);
  // Boost pads: chevrons painted on the straights.
  for (const pad of track.pads) drawBoostPad(ctx, pad);
  // Grandstands and scenery.
  for (const stand of track.stands) drawStand(ctx, stand);
  for (const prop of track.props) {
    if (prop.kind === 'palm') drawPalm(ctx, prop);
    else drawRock(ctx, prop);
  }
  return layer;
}

function drawStartLine(ctx, track) {
  const p = track.points[0];
  const angle = track.heading[0];
  const rows = 2;
  const cols = 12;
  const w = (TRACK.halfWidth * 2) / cols;
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(angle);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-TRACK.halfWidth + c * w, -9 + r * 9, w, 9);
    }
  }
  ctx.restore();
}

function drawBoostPad(ctx, pad) {
  ctx.save();
  ctx.translate(pad.x, pad.y);
  ctx.rotate(pad.angle);
  ctx.fillStyle = 'rgba(0,210,255,0.9)';
  for (const across of [-34, 0, 34]) {
    ctx.beginPath();
    ctx.moveTo(-14, across - 16);
    ctx.lineTo(12, across);
    ctx.lineTo(-14, across + 16);
    ctx.lineTo(-2, across);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawStand(ctx, stand) {
  ctx.save();
  ctx.translate(stand.x, stand.y);
  ctx.rotate(stand.angle);
  ctx.fillStyle = '#8d6e63';
  ctx.fillRect(-70, -26, 140, 52);
  ctx.fillStyle = '#ffb300';
  for (let r = 0; r < 3; r += 1) {
    ctx.fillRect(-66 + r * 4, -22 + r * 14, 132 - r * 8, 10);
  }
  ctx.fillStyle = '#5d4037';
  for (let i = 0; i < 9; i += 1) {
    ctx.fillRect(-60 + i * 14, -18, 8, 8);
    ctx.fillRect(-56 + i * 14, -4, 8, 8);
    ctx.fillRect(-60 + i * 14, 10, 8, 8);
  }
  ctx.restore();
}

function drawPalm(ctx, prop) {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.strokeStyle = '#6d4c41';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4, -14, 8, -22);
  ctx.stroke();
  ctx.fillStyle = '#2e7d32';
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + prop.phase;
    ctx.beginPath();
    ctx.ellipse(8 + Math.cos(a) * 12, -22 + Math.sin(a) * 7, 13, 4.5, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#8d6e63';
  ctx.beginPath();
  ctx.arc(8, -22, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRock(ctx, prop) {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.phase);
  ctx.fillStyle = '#9e9e9e';
  ctx.beginPath();
  ctx.ellipse(0, 0, prop.size, prop.size * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bdbdbd';
  ctx.beginPath();
  ctx.ellipse(-prop.size * 0.2, -prop.size * 0.25, prop.size * 0.55, prop.size * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A transparent world-sized layer skid marks are painted onto as they happen. */
export function createSkidLayer() {
  return makeLayer(2800, 1900);
}

/** Paint two fresh skid marks under a drifting car's rear wheels. */
export function addSkidMarks(ctx, car) {
  const rear = -14;
  const side = 10;
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  ctx.strokeStyle = 'rgba(20,20,24,0.55)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const s of [-side, side]) {
    const wx = car.x + cos * rear - sin * s;
    const wy = car.y + sin * rear + cos * s;
    const px = wx - car.vx * 0.03;
    const py = wy - car.vy * 0.03;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(wx, wy);
    ctx.stroke();
  }
}

/** Draw one car from above: body, cabin, spoiler, wheels, number plate. */
export function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const len = 46;
  const wid = 24;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(-len / 2 + 3, -wid / 2 + 4, len, wid, 8);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#16181d';
  const wheel = (x, y) => ctx.fillRect(x, y, 10, 6);
  wheel(-len / 2 + 6, -wid / 2 - 3);
  wheel(-len / 2 + 6, wid / 2 - 3);
  wheel(len / 2 - 16, -wid / 2 - 3);
  wheel(len / 2 - 16, wid / 2 - 3);
  // Body with a nose cone and a rear spoiler.
  ctx.fillStyle = car.driver.colour;
  ctx.beginPath();
  ctx.roundRect(-len / 2, -wid / 2, len, wid, 7);
  ctx.fill();
  ctx.fillStyle = car.driver.accent;
  ctx.beginPath();
  ctx.moveTo(len / 2 - 4, -wid / 2 + 4);
  ctx.lineTo(len / 2 + 2, 0);
  ctx.lineTo(len / 2 - 4, wid / 2 - 4);
  ctx.closePath();
  ctx.fill();
  // Cabin and windshield.
  ctx.fillStyle = '#101418';
  ctx.beginPath();
  ctx.roundRect(-6, -9, 16, 18, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.85)';
  ctx.fillRect(6, -8, 4, 16);
  // Spoiler.
  ctx.fillStyle = '#16181d';
  ctx.fillRect(-len / 2 - 2, -wid / 2 - 2, 5, wid + 4);
  // Racing stripe and number.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-len / 2 + 8, -2, len - 20, 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.driver.number), -len / 2 + 12, 0);
  // The player's car gets a gold outline so it is easy to find in a pack.
  if (isPlayer) {
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-len / 2 - 3, -wid / 2 - 3, len + 6, wid + 6, 9);
    ctx.stroke();
  }
  ctx.restore();
}

/** Smoke, dust and sparks: small circles that grow and fade. */
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const life = p.life / p.maxLife;
    ctx.globalAlpha = life * 0.55;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - life * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(3).padStart(6, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** The minimap: the whole circuit, shrunk, with a dot per car. */
export function drawMinimap(ctx, track, cars, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const scale = Math.min((w - 24) / 2800, (h - 24) / 1900);
  const ox = x + (w - 2800 * scale) / 2;
  const oy = y + (h - 1900 * scale) / 2;
  ctx.strokeStyle = '#9aa5b1';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const px = ox + p[0] * scale;
    const py = oy + p[1] * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + track.points[0][0] * scale - 3, oy + track.points[0][1] * scale - 3, 6, 6);
  for (let i = cars.length - 1; i >= 0; i -= 1) {
    const car = cars[i];
    ctx.fillStyle = car.driver.colour;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, i === 0 ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (i === 0) {
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

/** The in-race HUD: lap, position, time, speed, boost, minimap. */
export function drawHud(ctx, view) {
  const { player, cars, raceTime, lapTimes, bestLap } = view;
  ctx.textBaseline = 'alphabetic';
  // Lap counter, top left.
  panel(ctx, 18, 16, 168, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.max(1, Math.min(player.lap, RACE.laps))}/${RACE.laps}`, 32, 52);
  ctx.fillStyle = '#ffd700';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(`BEST ${formatTime(bestLap)}`, 32, 78);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(`LAP ${formatTime(view.lapElapsed)}`, 32, 98);

  // Position and race time, top centre.
  panel(ctx, VIEW.width / 2 - 110, 16, 220, 72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`P${view.position} / ${cars.length}`, VIEW.width / 2, 50);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(formatTime(raceTime), VIEW.width / 2, 74);

  // Minimap, top right.
  drawMinimap(ctx, view.track, cars, VIEW.width - 238, 16, 220, 158);

  // Speed readout, bottom right.
  const kmh = Math.round(Math.abs(view.speedKmh));
  panel(ctx, VIEW.width - 218, VIEW.height - 104, 200, 88);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(String(kmh), VIEW.width - 62, VIEW.height - 42);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW.width - 32, VIEW.height - 42);
  // Boost meter.
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(VIEW.width - 202, VIEW.height - 30, 168, 8);
  ctx.fillStyle = view.boostReady ? '#00d2ff' : '#5a6b7d';
  ctx.fillRect(VIEW.width - 202, VIEW.height - 30, 168 * view.boostReady, 8);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(view.boostReady ? 'BOOST READY' : 'BOOST…', VIEW.width - 202, VIEW.height - 36);

  // Hints and warnings, bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD drive · SPACE handbrake · R restart · P pause · M mute', 20, VIEW.height - 20);
  if (player.offTrack) {
    ctx.fillStyle = '#ff6b81';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOW!', VIEW.width / 2, VIEW.height - 130);
  }
  if (view.banner) {
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(view.banner, VIEW.width / 2, 190);
  }
}

/** The 3-2-1-GO lights over the race. */
export function drawCountdown(ctx, count) {
  ctx.fillStyle = 'rgba(10,14,20,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  const cy = 250;
  ctx.fillStyle = '#101418';
  ctx.beginPath();
  ctx.roundRect(cx - 170, cy - 60, 340, 120, 16);
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    const lit = count <= 3 - i;
    ctx.fillStyle = lit ? '#ff3b30' : '#3a3f4a';
    ctx.beginPath();
    ctx.arc(cx - 110 + i * 110, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255,59,48,0.35)';
      ctx.beginPath();
      ctx.arc(cx - 110 + i * 110, cy, 54, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(count > 0 ? String(count) : 'GO!', cx, cy + 150);
}

/** Title screen: name, track preview, colour pick, controls. */
export function drawTitle(ctx, view) {
  ctx.fillStyle = 'rgba(8,12,18,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd700';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SUNSET COAST', VIEW.width / 2, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GRAND PRIX', VIEW.width / 2, 200);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('3 laps · 4 cars · one sunset circuit — brake late, drift the hairpin, win.', VIEW.width / 2, 248);
  // Track preview in the middle.
  drawMinimap(ctx, view.track, view.cars, VIEW.width / 2 - 190, 272, 380, 240);
  // Colour swatches: click one, or press ← → to change your car.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('PICK YOUR CAR', VIEW.width / 2, 548);
  view.swatches = [];
  const colours = ['#ff4757', '#2ed573', '#ffa502', '#1e90ff'];
  colours.forEach((colour, i) => {
    const x = VIEW.width / 2 - 150 + i * 100;
    const y = 585;
    view.swatches.push({ x: x - 34, y: y - 26, w: 68, h: 52, colour });
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.roundRect(x - 34, y - 26, 68, 52, 10);
    ctx.fill();
    if (colour === view.playerColour) {
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(view.startLabel, VIEW.width / 2, 700);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD to drive · SPACE handbrake · cyan chevrons are boost pads', VIEW.width / 2, 668);
}

/** Results screen: the finishing order with times and gaps. */
export function drawResults(ctx, view) {
  ctx.fillStyle = 'rgba(8,12,18,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = view.playerWon ? '#ffd700' : '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(view.playerWon ? 'YOU WIN!' : 'RACE OVER', VIEW.width / 2, 110);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(`Your best lap ${formatTime(view.bestLap)} · ${view.cars.length} cars · ${RACE.laps} laps`, VIEW.width / 2, 150);
  const rows = view.results;
  const tableW = 640;
  const tableX = VIEW.width / 2 - tableW / 2;
  const tableY = 190;
  panel(ctx, tableX, tableY, tableW, 64 + rows.length * 52);
  ctx.font = 'bold 22px system-ui, sans-serif';
  rows.forEach((row, i) => {
    const y = tableY + 48 + i * 52;
    ctx.textAlign = 'left';
    ctx.fillStyle = row.isPlayer ? '#ffd700' : '#ffffff';
    ctx.fillText(`${i + 1}`, tableX + 30, y);
    ctx.fillStyle = row.colour;
    ctx.beginPath();
    ctx.arc(tableX + 92, y - 7, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = row.isPlayer ? '#ffd700' : '#ffffff';
    ctx.fillText(row.name, tableX + 120, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#c8d0dc';
    ctx.fillText(i === 0 ? formatTime(row.time) : `+${(row.time - rows[0].time).toFixed(3)}s`, tableX + tableW - 30, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press R or click to race again', VIEW.width / 2, tableY + 96 + rows.length * 52);
}

/** One frame: world under the camera, then cars, particles, then the UI. */
export function drawFrame(ctx, view) {
  const camX = Math.max(0, Math.min(2800 - VIEW.width, view.camera.x - VIEW.width / 2));
  const camY = Math.max(0, Math.min(1900 - VIEW.height, view.camera.y - VIEW.height / 2));
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.drawImage(view.worldLayer, -camX, -camY);
  ctx.drawImage(view.skidLayer, -camX, -camY);
  ctx.save();
  ctx.translate(-camX, -camY);
  for (const car of view.cars) drawCar(ctx, car, car === view.player);
  drawParticles(ctx, view.particles);
  ctx.restore();
  if (view.screen === 'title') drawTitle(ctx, view);
  else if (view.screen === 'countdown') drawCountdown(ctx, view.count);
  else if (view.screen === 'results') drawResults(ctx, view);
  else drawHud(ctx, view);
  if (view.screen === 'countdown') drawHud(ctx, view);
  if (view.screen === 'paused') {
    ctx.fillStyle = 'rgba(10,14,20,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.fillStyle = '#c8d0dc';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press P to keep racing', VIEW.width / 2, VIEW.height / 2 + 34);
  }
}
