// Pocket Cup Soccer — the game loop: states, input, the fixed-step
// simulation, and the render. Boot: build the match, wire the canvas,
// run at 60 fixed steps a second whatever the display's rate.

import { FIELD, STEP, PLAYER, BALL, MATCH_SECONDS } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, kickoff, stepMatch, stepFx, setControlled, autoSwitch } from './world.js';
import { stepAI, attackGoalX } from './ai.js';
import { steerPlayer } from './physics.js';
import { render } from './render.js';
import { applyShot } from './shots.js';
import { clamp, dist } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) ? seedParam : 7;
const shotName = params.get('shot');

const input = createInput(canvas);
const audio = createAudio();
const match = createMatch(seed);
let paused = false;
let shootHeld = 0;
let shotMode = false;

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

/** Sound and crowd effects for match events. */
function onFx(event, team) {
  if (event === 'goal') {
    audio.cheer();
    audio.whistle(1);
    announce(`Goal! ${team === 'home' ? 'Foxes' : 'Herons'} score. ${match.score.home} — ${match.score.away}.`);
  } else if (event === 'post') {
    audio.clank();
  } else if (event === 'fulltime') {
    audio.whistle(2);
    const { home, away } = match.score;
    announce(`Full time. Foxes ${home}, Herons ${away}.`);
  }
}

/** The human's controlled player: move, sprint, pass, shoot, tackle. */
function stepHuman(p, dt) {
  const move = input.move();
  const wantSprint = input.down('sprint') && (move.x !== 0 || move.y !== 0);
  const tired = p.stamina < PLAYER.tiredAt;
  const sprinting = wantSprint && !tired && p.stamina > 0;
  if (sprinting) {
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  }
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (move.x !== 0 || move.y !== 0) {
    const tx = p.x + move.x * 60;
    const ty = p.y + move.y * 60;
    steerPlayer(p, tx, ty, speed, dt);
  } else {
    p.vx -= p.vx * PLAYER.friction * dt;
    p.vy -= p.vy * PLAYER.friction * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (Math.abs(p.vx) + Math.abs(p.vy) > 12) p.face = Math.atan2(p.vy, p.vx);
  }

  const ball = match.ball;
  if (ball.owner === p) {
    // Pass: X, or a mouse click toward the click point.
    if (input.wasPressed('pass') || input.mouse().clicked) {
      const mates = match.teams.home.players.filter((q) => q !== p && q.role !== 'keeper');
      let target = null;
      if (input.mouse().clicked) {
        const m = input.mouse();
        target = { x: m.clickX, y: m.clickY, vx: 0, vy: 0 };
      } else {
        // Best lane: the most open teammate roughly in the move direction.
        let bestScore = -Infinity;
        for (const m of mates) {
          const forward = move.x !== 0 || move.y !== 0
            ? (m.x - p.x) * move.x + (m.y - p.y) * move.y
            : m.x - p.x;
          const foeNear = Math.min(...match.teams.away.players.map((q) => dist(q.x, q.y, m.x, m.y)));
          const score = forward * 0.7 + foeNear;
          if (score > bestScore) {
            bestScore = score;
            target = m;
          }
        }
      }
      if (target) {
        match.kickBall(p, target.x, target.y, 'pass', target);
        audio.pass();
        autoSwitch(match);
      }
    }
    // Shoot: hold Space to charge, release to strike. A tap still shoots.
    if (input.down('shoot')) {
      shootHeld = Math.min(shootHeld + dt, 0.6);
    } else if (shootHeld > 0) {
      const goalX = attackGoalX('home');
      const aimY = FIELD.pitchY + FIELD.pitchH / 2 + (p.y > FIELD.pitchY + FIELD.pitchH / 2 ? -42 : 42);
      match.kickBall(p, goalX, aimY, 'shoot');
      audio.kick(0.6 + shootHeld);
      shootHeld = 0;
      autoSwitch(match);
    }
  } else {
    shootHeld = 0;
    // Tackle: X near the carrier pokes the ball loose.
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    if (input.wasPressed('pass') && ball.owner && ball.owner.team === 'away' && p.tackleCd <= 0) {
      if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.tackleRange + 14) {
        match.tackle(p, ball.owner);
        audio.kick(0.5);
        p.tackleCd = PLAYER.tackleCooldown;
      }
    }
  }

  // Manual switch.
  if (input.wasPressed('switch')) {
    const cands = match.teams.home.players.filter((q) => q !== p && q.role !== 'keeper');
    const next = cands.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))[0];
    if (next) {
      setControlled(match, next);
      audio.click();
    }
  }
}

function update(dt) {
  // Global keys.
  if (input.wasPressed('mute')) {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound off.' : 'Sound on.');
  }
  if (input.wasPressed('pause') && (match.phase === 'play' || match.phase === 'paused')) {
    if (match.phase === 'play') {
      match.phase = 'paused';
      paused = true;
    } else {
      match.phase = 'play';
      paused = false;
    }
    audio.click();
  }

  if (match.phase === 'title') {
    if (input.wasPressed('start')) {
      audio.unlock();
      audio.click();
      audio.whistle(1);
      kickoff(match, 'home');
      announce('Kick off! Foxes against Herons, two minutes.');
    }
  } else if (match.phase === 'fulltime') {
    if (input.wasPressed('restart')) {
      audio.click();
      match.score = { home: 0, away: 0 };
      match.stats = { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 } };
      match.clock = MATCH_SECONDS;
      match.now = 0;
      kickoff(match, 'home');
      audio.whistle(1);
    }
  } else if (match.phase === 'goal') {
    match.phaseT += dt;
    stepFx(match, dt);
    // The ball rests in the net while the crowd bounces.
    if (match.phaseT > 2.0) {
      kickoff(match, match.lastScorer === 'home' ? 'away' : 'home');
      audio.whistle(1);
    }
  } else if (match.phase === 'play') {
    // Play: the human drives one Fox, the AI drives the other nine.
    stepHuman(match.controlled, dt);
    for (const side of ['home', 'away']) {
      for (const p of match.teams[side].players) {
        if (p === match.controlled) continue;
        stepAI(p, match, dt);
      }
    }
    stepMatch(match, dt, onFx);
    stepFx(match, dt);
    // Keep the human on the action when possession changes.
    if (match.ball.owner && match.ball.owner.team === 'home' && match.ball.owner !== match.controlled) {
      autoSwitch(match);
    }
  }
  // One-frame edges clear every step, whatever the phase.
  input.endFrame();
}

function resize() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.width = 1280;
  canvas.height = 720;
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}

window.addEventListener('resize', resize);
resize();

// Screenshot mode: a fixed moment, rendered every frame, for the entry's shots.
if (shotName) {
  shotMode = true;
  applyShot(match, shotName, onFx);
  announce(`Pocket Cup Soccer screenshot: ${shotName}.`);
  // Re-render every frame: a resize resets the canvas, so one paint is not
  // enough. The state itself never advances in shot mode.
  requestAnimationFrame(function paint() {
    render(ctx, match);
    requestAnimationFrame(paint);
  });
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += elapsed;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
    }
    render(ctx, match);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
