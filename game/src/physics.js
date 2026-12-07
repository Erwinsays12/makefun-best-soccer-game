// Pocket Cup Soccer — movement, ball physics and collisions. Pure functions
// over the match state; nothing here draws or reads input.

import { FIELD, BALL, PLAYER } from './config.js';
import { clamp, dist } from './random.js';

const { pitchX, pitchY, pitchW, pitchH, goalDepth, goalHalf } = FIELD;
const pitchRight = pitchX + pitchW;
const pitchBottom = pitchY + pitchH;
const pitchCX = pitchX + pitchW / 2;
const pitchCY = pitchY + pitchH / 2;

/** Move a player toward (tx, ty) at `speed`, with acceleration and friction. */
export function steerPlayer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 4) {
    p.vx -= p.vx * PLAYER.friction * dt;
    p.vy -= p.vy * PLAYER.friction * dt;
  } else {
    const ax = (dx / d) * PLAYER.accel;
    const ay = (dy / d) * PLAYER.accel;
    p.vx += ax * dt;
    p.vy += ay * dt;
    const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (sp > speed) {
      p.vx = (p.vx / sp) * speed;
      p.vy = (p.vy / sp) * speed;
    }
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  keepPlayerInField(p);
  if (Math.abs(p.vx) + Math.abs(p.vy) > 12) p.face = Math.atan2(p.vy, p.vx);
}

/** Keep a player inside the pitch. Only a keeper may step into their own
 * goal mouth; an outfielder carrying the ball into the goal would walk it
 * over the line, so outfielders stay on the grass. */
export function keepPlayerInField(p) {
  const r = PLAYER.radius;
  const inMouth = Math.abs(p.y - pitchCY) < goalHalf - 4;
  // Only a keeper may step into a goal mouth, and only their own.
  const ownSide = p.team === 'home' ? p.x < pitchCX : p.x > pitchCX;
  const mayEnterMouth = p.role === 'keeper' && inMouth && ownSide;
  const minX = mayEnterMouth ? pitchX - goalDepth + r : pitchX + r;
  const maxX = mayEnterMouth ? pitchRight + goalDepth - r : pitchRight - r;
  p.x = clamp(p.x, minX, maxX);
  p.y = clamp(p.y, pitchY + r, pitchBottom - r);
}

/** One fixed step of ball physics: friction, walls, posts, goal mouths. */
export function stepBall(ball, dt, onEvent) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: a shot rises and falls back to the pitch.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 165 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const sp = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (sp > 0) {
    const ns = Math.max(0, sp - BALL.friction * sp * dt * 2.2 - 14 * dt);
    ball.vx = (ball.vx / sp) * ns;
    ball.vy = (ball.vy / sp) * ns;
  }
  const r = BALL.radius;
  const inMouth = Math.abs(ball.y - pitchCY) < goalHalf - r * 0.4;
  // Left and right ends: goal mouth swallows the ball, the rest bounces.
  // The ball's height is visual only in this top-down view: over the line
  // is a goal, whatever its height.
  if (ball.x < pitchX + r) {
    if (inMouth) {
      if (ball.x < pitchX - goalDepth) return 'goal-away';
    } else {
      ball.x = pitchX + r;
      ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
      if (Math.abs(ball.vx) > 140) onEvent('wall');
    }
  }
  if (ball.x > pitchRight - r) {
    if (inMouth) {
      if (ball.x > pitchRight + goalDepth) return 'goal-home';
    } else {
      ball.x = pitchRight - r;
      ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
      if (Math.abs(ball.vx) > 140) onEvent('wall');
    }
  }
  // Top and bottom boards always bounce.
  if (ball.y < pitchY + r) {
    ball.y = pitchY + r;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
    if (Math.abs(ball.vy) > 140) onEvent('wall');
  }
  if (ball.y > pitchBottom - r) {
    ball.y = pitchBottom - r;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
    if (Math.abs(ball.vy) > 140) onEvent('wall');
  }
  // Goal posts: small circles the ball pings off.
  for (const px of [pitchX, pitchRight]) {
    for (const py of [pitchCY - goalHalf, pitchCY + goalHalf]) {
      const d = dist(ball.x, ball.y, px, py);
      if (d < r + 5 && d > 0.01) {
        const nx = (ball.x - px) / d;
        const ny = (ball.y - py) / d;
        ball.x = px + nx * (r + 5);
        ball.y = py + ny * (r + 5);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.8;
          ball.vy *= 0.8;
          onEvent('post');
        }
      }
    }
  }
  return null;
}

/** A player's touch on a loose ball: trap it and take possession. A pass is
 * protected for its first beat: only its receiver may take it while it
 * travels, so a defender on the passer cannot pick every pass off. */
export function tryTrap(player, ball, now) {
  if (ball.owner) return false;
  if (ball.passReceiver && player !== ball.passReceiver && now - (ball.passAt ?? -99) < 0.3) return false;
  if (now - ball.lastTouch < 0.12) return false;
  if (dist(player.x, player.y, ball.x, ball.y) > PLAYER.radius + BALL.radius + 6) return false;
  ball.owner = player;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.lastTouch = now;
  player.hasBall = true;
  return true;
}

/** Pass the ball from `from` toward a point, with a lead for a moving target. */
export function passBall(ball, from, tx, ty, speed, receiver = null, now = 0) {
  const d = dist(from.x, from.y, tx, ty);
  const a = Math.atan2(ty - from.y, tx - from.x);
  ball.owner = null;
  from.hasBall = false;
  ball.vx = Math.cos(a) * speed;
  ball.vy = Math.sin(a) * speed;
  ball.z = 0;
  ball.vz = 0;
  ball.lastTouch = now;
  ball.passTarget = { x: tx, y: ty, until: d / speed + 0.55 };
  // A pass is protected for a beat: only its receiver may trap it while it
  // travels, so a defender standing on the passer cannot pick every pass off.
  ball.passReceiver = receiver;
  ball.passAt = now;
  return a;
}

/** Shoot: the ball leaves the ground and flies at the goal. */
export function shootBall(ball, from, tx, ty, power, now = 0) {
  const a = Math.atan2(ty - from.y, tx - from.x);
  const speed = BALL.shotSpeed * (0.72 + 0.28 * power);
  ball.owner = null;
  from.hasBall = false;
  ball.vx = Math.cos(a) * speed;
  ball.vy = Math.sin(a) * speed;
  ball.z = 2;
  ball.vz = BALL.shotRise * (0.7 + 0.5 * power);
  // The kicker cannot catch his own shot back at once: the touch grace
  // starts at the kick, so the ball must travel before anyone traps it.
  ball.lastTouch = now;
  ball.passTarget = null;
  ball.passReceiver = null;
  return a;
}

/** The ball follows its owner, a step ahead of their feet, on the grass:
 * a carried ball never crosses the goal line on its own. */
export function carryBall(ball, owner) {
  ball.x = owner.x + Math.cos(owner.face) * (PLAYER.radius + 4);
  ball.y = owner.y + Math.sin(owner.face) * (PLAYER.radius + 4);
  ball.x = clamp(ball.x, pitchX + BALL.radius, pitchRight - BALL.radius);
  ball.y = clamp(ball.y, pitchY + BALL.radius, pitchBottom - BALL.radius);
  ball.vx = owner.vx;
  ball.vy = owner.vy;
}
