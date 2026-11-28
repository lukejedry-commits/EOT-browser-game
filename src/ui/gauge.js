/**
 * Canvas2D gauges for the brazier screen. No three.js.
 * Glaive fill runs hilt → tip. Refund lowers the meniscus, so the blade
 * drains tip → hilt. Tempered Flesh fills the chest bottom → top and
 * drains top → bottom.
 */

const RED = '#e0301a';
const ORANGE = '#ff7a1a';

export function lerpHex(from, to, t) {
  const u = Math.min(1, Math.max(0, t));
  const r = ((from >> 16) & 255) + (((to >> 16) & 255) - ((from >> 16) & 255)) * u;
  const g = ((from >> 8) & 255) + (((to >> 8) & 255) - ((from >> 8) & 255)) * u;
  const b = (from & 255) + ((to & 255) - (from & 255)) * u;
  return `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
}

function quad(a, c, b, t) {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
  };
}

function meniscusY(top, bottom, fill) {
  const span = Math.min(1, Math.max(0, fill));
  return bottom - (bottom - top) * span;
}

function traceBlade(ctx, w, h) {
  const cx = w * 0.52;
  const top = h * 0.06;
  const bottom = h * 0.72;
  const half = Math.min(w * 0.16, 36);
  ctx.beginPath();
  ctx.moveTo(cx - half * 0.15, top);
  ctx.lineTo(cx + half, bottom);
  ctx.lineTo(cx - half * 0.72, bottom);
  ctx.closePath();
  return { top, bottom, cx };
}

function traceChest(ctx, w, h) {
  const top = h * 0.14;
  const bottom = h * 0.8;
  const left = w * 0.34;
  const right = w * 0.7;
  ctx.beginPath();
  ctx.moveTo(left, top + (bottom - top) * 0.12);
  ctx.lineTo(left - w * 0.08, top + (bottom - top) * 0.22);
  ctx.lineTo(left + w * 0.04, top);
  ctx.quadraticCurveTo(w * 0.52, top - h * 0.02, right - w * 0.04, top);
  ctx.lineTo(right + w * 0.07, top + (bottom - top) * 0.2);
  ctx.lineTo(right - w * 0.02, bottom);
  ctx.lineTo(left + w * 0.02, bottom);
  ctx.closePath();
  return { top, bottom, left, right };
}

function traceWrist(ctx, w, h) {
  const x = w * 0.18;
  const y = h * 0.46;
  const rw = w * 0.16;
  const rh = h * 0.1;
  ctx.beginPath();
  ctx.moveTo(x + rw, y);
  ctx.lineTo(x, y + rh * 0.15);
  ctx.lineTo(x, y + rh);
  ctx.lineTo(x + rw, y + rh * 0.7);
  ctx.closePath();
  return { x, y, rw, rh };
}

function fillShape(ctx, trace, top, bottom, fill, shimmer, width) {
  ctx.save();
  trace();
  ctx.clip();
  const y = meniscusY(top, bottom, fill);
  if (fill > 0) {
    const grad = ctx.createLinearGradient(0, bottom, 0, Math.min(y, top));
    grad.addColorStop(0, RED);
    grad.addColorStop(1, ORANGE);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, width, Math.max(0, bottom - y) + 2);
    ctx.globalAlpha = 0.55 + 0.45 * shimmer;
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function flashShape(ctx, trace, flash) {
  if (!(flash > 0)) return;
  const t = 1 - Math.min(1, flash / 0.4);
  ctx.save();
  trace();
  ctx.fillStyle = lerpHex(0xff5a1a, 0xc81e0a, t);
  ctx.globalAlpha = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) * 0.9;
  ctx.fill();
  ctx.restore();
}

function drawHilt(ctx, w, h) {
  const cx = w * 0.52;
  const guardY = h * 0.72;
  ctx.fillStyle = '#4a4038';
  ctx.fillRect(cx - w * 0.3, guardY - h * 0.012, w * 0.5, h * 0.03);
  ctx.fillStyle = '#6a5344';
  ctx.fillRect(cx - w * 0.05, guardY, w * 0.1, h * 0.15);
  ctx.strokeStyle = '#2c241e';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 4; i += 1) {
    const y = guardY + h * 0.028 * i;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.05, y);
    ctx.lineTo(cx + w * 0.05, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#d5ccc2';
  ctx.beginPath();
  ctx.arc(cx, guardY + h * 0.17, Math.min(w * 0.055, 12), 0, Math.PI * 2);
  ctx.fill();
}

function drawShackle(ctx, wrist) {
  const cx = wrist.x + 8;
  const cy = wrist.y + wrist.rh * 0.45;
  ctx.strokeStyle = '#efe7de';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBurst(ctx, particles) {
  for (const bit of particles) {
    const age = 1 - bit.life / bit.max;
    ctx.globalAlpha = Math.max(0, bit.life / bit.max);
    ctx.fillStyle = lerpHex(0xff5a1a, 0xc81e0a, age);
    ctx.beginPath();
    ctx.arc(bit.x, bit.y, 3.5 * (bit.life / bit.max) + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawGauge(ctx, width, height, state) {
  const fill = Math.min(1, Math.max(0, state.fill || 0));
  const shimmer = 0.65 + 0.35 * Math.sin((state.time || 0) * Math.PI * 2);
  ctx.clearRect(0, 0, width, height);
  ctx.globalAlpha = state.owned && !(state.flash > 0) ? 0.72 : 1;

  if (state.kind === 'chest') {
    const chest = traceChest(ctx, width, height);
    ctx.save();
    traceChest(ctx, width, height);
    ctx.fillStyle = 'rgba(18, 14, 12, 0.9)';
    ctx.fill();
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    const wrist = traceWrist(ctx, width, height);
    ctx.save();
    traceWrist(ctx, width, height);
    ctx.fillStyle = 'rgba(18, 14, 12, 0.9)';
    ctx.fill();
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    // One liquid line for the torso and the wrist, so a refund empties from the top down.
    fillShape(ctx, () => traceChest(ctx, width, height), chest.top, chest.bottom, fill, shimmer, width);
    fillShape(ctx, () => traceWrist(ctx, width, height), chest.top, chest.bottom, fill, shimmer, width);
    drawShackle(ctx, wrist);
    flashShape(ctx, () => {
      traceChest(ctx, width, height);
      traceWrist(ctx, width, height);
    }, state.flash || 0);
  } else {
    const blade = traceBlade(ctx, width, height);
    drawHilt(ctx, width, height);
    ctx.save();
    traceBlade(ctx, width, height);
    ctx.fillStyle = 'rgba(18, 14, 12, 0.9)';
    ctx.fill();
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    fillShape(ctx, () => traceBlade(ctx, width, height), blade.top, blade.bottom, fill, shimmer, width);
    flashShape(ctx, () => traceBlade(ctx, width, height), state.flash || 0);
  }

  ctx.globalAlpha = 1;
  drawBurst(ctx, state.burst || []);
}

/**
 * Mote stream. `direction` >= 0 flows counter → hilt.
 * A refund (`direction` < 0) runs the same arc backward, gauge → counter.
 */
export function drawStream(ctx, width, height, { from, to, count, direction, time }) {
  ctx.clearRect(0, 0, width, height);
  if (!from || !to || !(count > 0)) return;
  const forward = !(direction < 0);
  const start = forward ? from : to;
  const end = forward ? to : from;
  const control = {
    x: (start.x + end.x) / 2 - Math.min(72, width * 0.08),
    y: (start.y + end.y) / 2,
  };
  const n = count | 0;
  for (let i = 0; i < n; i += 1) {
    const t = (time * 0.55 + i / n) % 1;
    const p = quad(start, control, end, t);
    ctx.fillStyle = lerpHex(0xe0301a, 0xff7a1a, t);
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function spawnBurst(width, height, kind, count) {
  const origin = kind === 'chest'
    ? { x: width * 0.5, y: height * 0.2 }
    : { x: width * 0.5, y: height * 0.1 };
  const bits = [];
  const n = Math.max(1, count | 0);
  for (let i = 0; i < n; i += 1) {
    const angle = (i / n) * Math.PI * 2;
    const speed = 50 + (i % 4) * 22;
    bits.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: 0.4,
      max: 0.4,
    });
  }
  return bits;
}

export function stepBurst(particles, dt) {
  const next = [];
  for (const bit of particles) {
    const life = bit.life - dt;
    if (life <= 0) continue;
    next.push({
      ...bit,
      life,
      x: bit.x + bit.vx * dt,
      y: bit.y + bit.vy * dt,
    });
  }
  return next;
}
