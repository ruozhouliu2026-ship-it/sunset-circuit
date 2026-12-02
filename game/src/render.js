// Everything the player sees: the grass, the circuit, the cars and the
// interface. The renderer paints the world it is given and nothing else;
// all the rules live in world.js.

import { CAR, COUNTDOWN, FIELD, KMH, LAPS, PALETTE } from './config.js';
import { SAMPLE_COUNT, sampleAt, tangentAt } from './track.js';
import { ordinal, playerPosition, standings } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Format milliseconds as m:ss.mmm (or --:--.--- when empty). */
export function formatTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

function centrelinePath(ctx) {
  ctx.beginPath();
  const first = sampleAt(0);
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i <= SAMPLE_COUNT; i += 1) {
    const p = sampleAt(i);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

function drawGrass(ctx) {
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Mow stripes: alternating bands across the field.
  for (let y = 0; y < FIELD.height; y += 90) {
    ctx.fillStyle = (y / 90) % 2 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, y, FIELD.width, 45);
  }
  ctx.globalAlpha = 1;
  // A warm sunset glow from the top corners, for the golden-hour feel.
  const glow = ctx.createRadialGradient(640, -80, 60, 640, -80, 700);
  glow.addColorStop(0, 'rgba(255, 176, 58, 0.28)');
  glow.addColorStop(1, 'rgba(255, 176, 58, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

/** The closed outline of the asphalt: left edge forward, right edge back. */
function outlinePath(ctx) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLE_COUNT; i += 1) {
    const p = sampleAt(i);
    const angle = tangentAt(i);
    const nx = Math.cos(angle + Math.PI / 2);
    const ny = Math.sin(angle + Math.PI / 2);
    const x = p.x + nx * 54;
    const y = p.y + ny * 54;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = SAMPLE_COUNT; i >= 0; i -= 1) {
    const p = sampleAt(i);
    const angle = tangentAt(i);
    const nx = Math.cos(angle + Math.PI / 2);
    const ny = Math.sin(angle + Math.PI / 2);
    ctx.lineTo(p.x - nx * 54, p.y - ny * 54);
  }
  ctx.closePath();
}

function drawTrack(ctx) {
  // Verge: a sandy rim just outside the asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.sand;
  ctx.lineWidth = 54 * 2 + 16;
  centrelinePath(ctx);
  ctx.stroke();
  // Asphalt.
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = 54 * 2;
  centrelinePath(ctx);
  ctx.stroke();
  // Kerbs: the track outline stroked twice, red then white, dashed so the
  // two colours alternate along both edges.
  ctx.strokeStyle = PALETTE.kerbRed;
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 16]);
  outlinePath(ctx);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.kerbWhite;
  ctx.setLineDash([16, 16]);
  ctx.lineDashOffset = 16;
  outlinePath(ctx);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  // Centre dashed line.
  ctx.strokeStyle = PALETTE.lineWhite;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.setLineDash([20, 26]);
  centrelinePath(ctx);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  drawStartLine(ctx);
}

function drawStartLine(ctx) {
  const p = sampleAt(0);
  const angle = tangentAt(0);
  const cols = 8;
  const rows = 2;
  const cellW = (54 * 2) / cols;
  const cellH = 7;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f2ea';
      ctx.fillRect(-54 + c * cellW, -cellH + r * cellH, cellW, cellH);
    }
  }
  ctx.restore();
}

function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  roundRect(ctx, -CAR.length / 2 + 2, -CAR.width / 2 + 3, CAR.length, CAR.width, 6);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#101010';
  const wheelW = 9;
  const wheelH = 5;
  for (const [wx, wy] of [
    [-CAR.length / 2 + 4, -CAR.width / 2 - 2],
    [CAR.length / 2 - 13, -CAR.width / 2 - 2],
    [-CAR.length / 2 + 4, CAR.width / 2 - 3],
    [CAR.length / 2 - 13, CAR.width / 2 - 3],
  ]) {
    ctx.fillRect(wx, wy, wheelW, wheelH);
  }
  // Body.
  ctx.fillStyle = car.colour;
  roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
  ctx.fill();
  ctx.strokeStyle = car.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Cockpit and nose stripe.
  ctx.fillStyle = '#1c1e26';
  roundRect(ctx, -4, -6, 12, 12, 4);
  ctx.fill();
  ctx.fillStyle = car.dark;
  ctx.fillRect(CAR.length / 2 - 8, -2, 6, 4);
  // The player gets a white ring so they are easy to follow.
  if (isPlayer) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    roundRect(ctx, -CAR.length / 2 - 3, -CAR.width / 2 - 3, CAR.length + 6, CAR.width + 6, 8);
    ctx.stroke();
  }
  ctx.restore();
  // Name tag above the car.
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10, 8, 6, 0.75)';
  const label = car.name;
  const w = ctx.measureText(label).width + 10;
  ctx.fillRect(car.x - w / 2, car.y - CAR.width / 2 - 20, w, 15);
  ctx.fillStyle = '#f5efe2';
  ctx.fillText(label, car.x, car.y - CAR.width / 2 - 8);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function drawHud(ctx, world, bestMs) {
  const player = world.cars[0];
  const pos = playerPosition(world);
  // Lap.
  panel(ctx, 16, 14, 150, 58);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 30, 34);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(`${Math.min(player.lap, LAPS)} / ${LAPS}`, 30, 62);
  // Time.
  panel(ctx, 178, 14, 220, 58);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('TIME', 192, 34);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(formatTime(world.timeMs), 192, 60);
  // Best lap, in its own panel.
  panel(ctx, 410, 14, 180, 58);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BEST', 424, 34);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(formatTime(bestMs), 424, 60);
  // Speed and position, top right.
  panel(ctx, FIELD.width - 216, 14, 200, 58);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('SPEED', FIELD.width - 30, 34);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(`${Math.round(Math.abs(player.speed) * KMH)}`, FIELD.width - 78, 62);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('km/h', FIELD.width - 30, 62);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(ordinal(pos), FIELD.width - 200, 100);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('POSITION', FIELD.width - 200, 84);
  // Standings, bottom left.
  const order = standings(world);
  panel(ctx, 16, FIELD.height - 128, 210, 112);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('STANDINGS', 30, FIELD.height - 106);
  order.forEach((car, i) => {
    const y = FIELD.height - 84 + i * 20;
    ctx.fillStyle = car.colour;
    ctx.beginPath();
    ctx.arc(34, y - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = car.index === 0 ? PALETTE.gold : PALETTE.hudText;
    ctx.font = `bold 13px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}. ${car.name}`, 48, y);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishMs) : `LAP ${Math.min(car.lap, LAPS)}`, 212, y);
    ctx.textAlign = 'left';
  });
  // Off-track warning.
  if (player.offTrack && world.state === 'play') {
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOWING DOWN', FIELD.width / 2, 110);
  }
}

function drawTitle(ctx, bestMs) {
  ctx.fillStyle = 'rgba(10, 8, 6, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('SUNSET CIRCUIT', FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('A golden-hour grand prix — 3 laps, 4 cars, one sunset.', FIELD.width / 2, 300);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    P pause    R restart    M mute', FIELD.width / 2, 380);
  if (bestMs > 0) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`Your best race: ${formatTime(bestMs)}`, FIELD.width / 2, 420);
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  const blink = Math.floor(Date.now() / 500) % 2 === 0;
  if (blink) ctx.fillText('Press ENTER to race', FIELD.width / 2, 490);
}

function drawCountdown(ctx, world) {
  const remaining = Math.max(0, world.countdown);
  const shown = Math.ceil(remaining / COUNTDOWN.beatSeconds);
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < 3 - shown ? '#3a3a3a' : '#ff3b30';
    ctx.beginPath();
    ctx.arc(FIELD.width / 2 - 70 + i * 70, 130, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 150px system-ui, sans-serif';
  ctx.fillText(String(Math.max(1, shown)), FIELD.width / 2, 360);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Lights out in a moment — hold nothing back.', FIELD.width / 2, 420);
}

function drawResults(ctx, world, bestMs) {
  ctx.fillStyle = 'rgba(10, 8, 6, 0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('RACE COMPLETE', FIELD.width / 2, 170);
  const order = standings(world);
  ctx.font = 'bold 24px system-ui, sans-serif';
  order.forEach((car, i) => {
    const y = 240 + i * 44;
    ctx.fillStyle = car.colour;
    ctx.beginPath();
    ctx.arc(FIELD.width / 2 - 190, y - 8, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = car.index === 0 ? PALETTE.gold : PALETTE.hudText;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${car.name}`, FIELD.width / 2 - 168, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(formatTime(car.finishMs), FIELD.width / 2 + 190, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Best race: ${formatTime(bestMs)}`, FIELD.width / 2, 460);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 26px system-ui, sans-serif';
  const blink = Math.floor(Date.now() / 500) % 2 === 0;
  if (blink) ctx.fillText('Press R to race again', FIELD.width / 2, 520);
}

/** Create the renderer for a canvas. */
export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');
  return {
    /** Paint one frame of `world` on `screen`. */
    draw(world, screen, bestMs) {
      drawGrass(ctx);
      drawTrack(ctx);
      for (const car of world.cars) drawCar(ctx, car, car.index === 0);
      if (screen === SCREEN_TITLE) {
        drawHud(ctx, world, bestMs);
        drawTitle(ctx, bestMs);
      } else if (screen === SCREEN_COUNTDOWN) {
        drawHud(ctx, world, bestMs);
        drawCountdown(ctx, world);
      } else if (screen === SCREEN_PAUSED) {
        drawHud(ctx, world, bestMs);
        ctx.fillStyle = 'rgba(10, 8, 6, 0.6)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        ctx.fillStyle = PALETTE.hudText;
        ctx.font = 'bold 48px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', FIELD.width / 2, 330);
        ctx.font = '22px system-ui, sans-serif';
        ctx.fillText('P to resume — R to restart', FIELD.width / 2, 380);
      } else if (screen === SCREEN_OVER) {
        drawHud(ctx, world, bestMs);
        drawResults(ctx, world, bestMs);
      } else {
        drawHud(ctx, world, bestMs);
      }
    },
  };
}
