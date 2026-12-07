// Pocket Cup Soccer — the brains of the other nine players: teammates who
// spread out and offer for a pass, opponents who press and mark, and keepers
// who hold their line and charge a shot.

import { FIELD, AI, PLAYER } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { steerPlayer } from './physics.js';

const { pitchX, pitchY, pitchW, pitchH, goalHalf } = FIELD;
const pitchRight = pitchX + pitchW;
const pitchBottom = pitchY + pitchH;
const pitchCX = pitchX + pitchW / 2;
const pitchCY = pitchY + pitchH / 2;

/** Formation home spots, in pitch fractions (x along the pitch, y across). */
const FORMATION = [
  { x: 0.06, y: 0.5 }, // keeper
  { x: 0.28, y: 0.22 },
  { x: 0.28, y: 0.78 },
  { x: 0.48, y: 0.38 },
  { x: 0.48, y: 0.62 },
];

function homeSpot(team, index, ball) {
  const f = FORMATION[index];
  // Home attacks right, away attacks left: mirror the formation.
  const fx = team === 'home' ? f.x : 1 - f.x;
  const x = pitchX + fx * pitchW;
  const y = pitchY + f.y * pitchH;
  if (index === 0) return { x, y }; // keepers stay home
  // Outfielders drift toward the ball so the shape follows play.
  const attack = team === 'home' ? 1 : -1;
  const shift = AI.supportShift;
  return {
    x: clamp(x + (ball.x - pitchCX) * shift * 0.35 * attack * 0 + (ball.x - x) * shift * 0.28, pitchX + 24, pitchRight - 24),
    y: clamp(y + (ball.y - y) * shift * 0.3, pitchY + 24, pitchBottom - 24),
  };
}

function ownGoalX(team) {
  return team === 'home' ? pitchX : pitchRight;
}
function attackGoalX(team) {
  return team === 'home' ? pitchRight : pitchX;
}

/** Decide one AI player's target point and speed for this frame. */
export function decideAI(p, match, dt) {
  const ball = match.ball;
  const myTeam = match.teams[p.team];
  const foeTeam = match.teams[p.team === 'home' ? 'away' : 'home'];
  const weHaveIt = ball.owner && ball.owner.team === p.team;
  const theyHaveIt = ball.owner && ball.owner.team !== p.team;
  p.think -= dt;

  // The keeper: hold the line, shuffle with the ball, charge a close shot.
  if (p.role === 'keeper') {
    const gx = ownGoalX(p.team);
    const kx = p.team === 'home' ? gx + 26 : gx - 26;
    const ballClose = Math.abs(ball.x - gx) < AI.keeperCharge && Math.abs(ball.y - pitchCY) < 190;
    const shotComing = ball.z > 0 || Math.abs(ball.vx) > 480;
    if (ball.owner === p) {
      // Keeper with the ball: pick it out to the most open teammate, with a
      // bias upfield so the ball leaves our third instead of coming back.
      p.clearTimer = (p.clearTimer ?? 0.5) - dt;
      if (p.clearTimer <= 0) {
        const mates = match.teams[p.team].players.filter((q) => q !== p && q.role !== 'keeper');
        let best = null;
        let bestScore = -1;
        for (const m of mates) {
          const foeNear = Math.min(
            ...match.teams[p.team === 'home' ? 'away' : 'home'].players.map((q) => dist(q.x, q.y, m.x, m.y)),
          );
          const forward = p.team === 'home' ? m.x - p.x : p.x - m.x;
          const score = foeNear + forward * 0.7;
          if (score > bestScore) {
            bestScore = score;
            best = m;
          }
        }
        if (best) match.kickBall(p, best.x, best.y, 'pass', best);
        else match.kickBall(p, attackGoalX(p.team), pitchCY + (p.team === 'home' ? -120 : 120), 'clear');
        p.clearTimer = 0.5;
      }
      return { x: p.x, y: p.y, speed: 0 };
    }
    if (ballClose && shotComing) {
      // Intercept: run to where the ball will cross the goal line, not
      // where it is now — but a keeper reads a shot imperfectly, so the
      // interception point carries an error and some shots still go in.
      const headingHome = p.team === 'home' ? ball.vx < 0 : ball.vx > 0;
      let iy = ball.y;
      if (headingHome && Math.abs(ball.vx) > 60) {
        const t = (gx - ball.x) / ball.vx;
        if (t > 0 && t < 0.6) iy = ball.y + ball.vy * t;
      }
      p.interceptErr = p.interceptErr ?? 0;
      // A fresh fast loose ball is a new shot: re-read it, imperfectly.
      const ballSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      if (!ball.owner && ballSpeed > 480 && !p.sawLoose) {
        p.interceptErr = (Math.random() - 0.5) * 72;
      }
      p.sawLoose = !ball.owner;
      return { x: kx, y: clamp(iy + p.interceptErr, pitchCY - goalHalf + 10, pitchCY + goalHalf - 10), speed: PLAYER.sprintSpeed * 0.85 };
    }
    return {
      x: kx,
      y: clamp(pitchCY + (ball.y - pitchCY) * 0.42, pitchCY - 62, pitchCY + 62),
      speed: PLAYER.walkSpeed * 0.9,
    };
  }

  // We have the ball and I am not the carrier: offer a lane, stay onside-ish.
  if (weHaveIt && ball.owner !== p) {
    const spot = homeSpot(p.team, p.index, ball);
    const carrier = ball.owner;
    const spread = p.index % 2 === 0 ? 1 : -1;
    return {
      x: clamp(spot.x + (p.team === 'home' ? 60 : -60), pitchX + 20, pitchRight - 20),
      y: clamp(spot.y + spread * 70, pitchY + 20, pitchBottom - 20),
      speed: PLAYER.walkSpeed * 0.85,
    };
  }

  // They have the ball: the nearest two press, the rest mark and cover.
  if (theyHaveIt) {
    const carrier = ball.owner;
    const mates = myTeam.players.filter((q) => q.role !== 'keeper');
    const sorted = [...mates].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    const pressRank = sorted.indexOf(p);
    if (pressRank === 0) {
      return { x: carrier.x, y: carrier.y, speed: PLAYER.sprintSpeed * 0.9 };
    }
    if (pressRank === 1) {
      // Second presser cuts the passing lane toward our goal.
      const gx = ownGoalX(p.team);
      return {
        x: carrier.x + (gx - carrier.x) * 0.25,
        y: carrier.y + (pitchCY - carrier.y) * 0.25,
        speed: PLAYER.walkSpeed,
      };
    }
    const spot = homeSpot(p.team, p.index, ball);
    return { x: spot.x, y: spot.y, speed: PLAYER.walkSpeed * 0.8 };
  }

  // Loose ball: the nearest outfielder of each team chases it — and the
  // intended receiver of a fresh pass chases it too, so a pass is met
  // instead of rolling past everyone while its protection runs out.
  const mates = myTeam.players.filter((q) => q.role !== 'keeper');
  const nearest = [...mates].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))[0];
  const isReceiver = ball.passReceiver === p && !ball.owner;
  if (nearest === p || isReceiver) {
    return { x: ball.x + ball.vx * 0.12, y: ball.y + ball.vy * 0.12, speed: PLAYER.sprintSpeed * 0.95 };
  }
  const spot = homeSpot(p.team, p.index, ball);
  return { x: spot.x, y: spot.y, speed: PLAYER.walkSpeed * 0.8 };
}

/** Run one AI step for a player: pick a target, steer, maybe kick. */
export function stepAI(p, match, dt) {
  const target = decideAI(p, match, dt);
  const speed = target.speed ?? PLAYER.walkSpeed;
  steerPlayer(p, target.x, target.y, speed, dt);
  // AI with the ball: dribble upfield, pass when pressed, shoot when close.
  const ball = match.ball;
  if (ball.owner === p && p.role !== 'keeper') {
    const goalX = attackGoalX(p.team);
    const goalDist = Math.abs(goalX - p.x);
    const nearestFoe = Math.min(
      ...match.teams[p.team === 'home' ? 'away' : 'home'].players.map((q) => dist(q.x, q.y, p.x, p.y)),
    );
    p.holdTime = (p.holdTime ?? 0) + dt;
    if (goalDist < 160 && p.holdTime > 0.7) {
      // Aim at the far corner, with error that grows with distance: a long
      // shot can miss, a close one is usually on target.
      const aimY = pitchCY + (p.y > pitchCY ? -38 : 38) + (Math.random() - 0.5) * (30 + goalDist * 0.35);
      match.kickBall(p, goalX, aimY, 'shoot');
      p.holdTime = 0;
    } else if (nearestFoe < 90 && p.holdTime > 0.3) {
      // Pass to the most open teammate upfield.
      const mates = match.teams[p.team].players.filter((q) => q !== p && q.role !== 'keeper');
      let best = null;
      let bestScore = -1;
      for (const m of mates) {
        const forward = p.team === 'home' ? m.x - p.x : p.x - m.x;
        const foeNear = Math.min(
          ...match.teams[p.team === 'home' ? 'away' : 'home'].players.map((q) => dist(q.x, q.y, m.x, m.y)),
        );
        const score = forward * 0.6 + foeNear;
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
      if (best) {
        match.kickBall(p, best.x + best.vx * 0.25, best.y + best.vy * 0.25, 'pass', best);
        p.holdTime = 0;
      }
    } else {
      // Dribble toward the goal, veering away from the nearest foe.
      const foe = match.teams[p.team === 'home' ? 'away' : 'home'].players
        .slice()
        .sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
      let ty = p.y;
      if (foe && dist(foe.x, foe.y, p.x, p.y) < 90) {
        ty = p.y + (p.y < foe.y ? -70 : 70);
      }
      const dir = p.team === 'home' ? 1 : -1;
      steerPlayer(p, p.x + 120 * dir, clamp(ty, pitchY + 30, pitchBottom - 30), PLAYER.walkSpeed * 0.95, dt);
    }
  }
  // Tackle: an AI defender close to the carrier pokes the ball loose.
  if (ball.owner && ball.owner.team !== p.team && p.role !== 'keeper') {
    p.tackleCd = Math.max(0, (p.tackleCd ?? 0) - dt);
    if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.tackleRange && p.tackleCd <= 0) {
      match.tackle(p, ball.owner);
      p.tackleCd = PLAYER.tackleCooldown;
    }
  }
}

export { homeSpot, ownGoalX, attackGoalX, angleTo };
