// Pocket Cup Soccer — the match itself: teams, kickoffs, goals, the clock,
// and the moments between them (celebration, full time).

import { FIELD, MATCH_SECONDS, TEAM_SIZE, PLAYER, BALL } from './config.js';
import { mulberry32, clamp, dist } from './random.js';
import { stepBall, tryTrap, passBall, shootBall, carryBall } from './physics.js';
import { homeSpot } from './ai.js';

const { pitchX, pitchY, pitchW, pitchH, goalHalf } = FIELD;
const pitchRight = pitchX + pitchW;
const pitchBottom = pitchY + pitchH;
const pitchCX = pitchX + pitchW / 2;
const pitchCY = pitchY + pitchH / 2;

const NAMES = {
  home: ['Rex', 'Milo', 'Juno', 'Kip', 'Ash'],
  away: ['Finn', 'Noor', 'Theo', 'Ivy', 'Leo'],
};

function makePlayer(team, index, rng) {
  const spot = homeSpot(team, index, { x: pitchCX, y: pitchCY });
  return {
    team,
    index,
    role: index === 0 ? 'keeper' : 'outfield',
    name: NAMES[team][index],
    number: index === 0 ? 1 : index + 1,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    face: team === 'home' ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    hasBall: false,
    think: 0,
    tackleCd: 0,
    holdTime: 0,
    clearTimer: 0.5,
    skin: Math.floor(rng() * 4),
    controlled: false,
  };
}

export function createMatch(seed = 7) {
  const rng = mulberry32(seed);
  const match = {
    seed,
    rng,
    phase: 'title', // title | play | goal | fulltime | paused
    phaseT: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    lastScorer: null,
    goalFlash: 0,
    crowdExcite: 0,
    events: [],
    stats: { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 } },
    ball: {
      x: pitchCX,
      y: pitchCY,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      owner: null,
      lastTouch: -1,
      passTarget: null,
      spin: 0,
    },
    teams: { home: { players: [] }, away: { players: [] } },
    controlled: null,
    now: 0,
  };
  for (let i = 0; i < TEAM_SIZE; i++) {
    match.teams.home.players.push(makePlayer('home', i, rng));
    match.teams.away.players.push(makePlayer('away', i, rng));
  }
  match.controlled = match.teams.home.players[2];
  match.controlled.controlled = true;
  // Bound helpers the AI calls as methods on the match.
  match.kickBall = (p, tx, ty, kind, target) => kickBall(match, p, tx, ty, kind, target);
  match.tackle = (defender, carrier) => tackle(match, defender, carrier);
  return match;
}

/** Put everyone back for a kickoff; `team` takes the ball at the centre. */
export function kickoff(match, team) {
  const ball = match.ball;
  ball.x = pitchCX;
  ball.y = pitchCY;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = -1;
  ball.passTarget = null;
  for (const side of ['home', 'away']) {
    for (const p of match.teams[side].players) {
      const spot = homeSpot(side, p.index, ball);
      p.x = spot.x;
      p.y = spot.y;
      p.vx = 0;
      p.vy = 0;
      p.hasBall = false;
      p.holdTime = 0;
      p.face = side === 'home' ? 0 : Math.PI;
    }
  }
  const taker = match.teams[team].players[3];
  taker.x = pitchCX - (team === 'home' ? 26 : -26);
  taker.y = pitchCY;
  ball.owner = taker;
  taker.hasBall = true;
  if (team === 'home') setControlled(match, taker);
  match.phase = 'play';
  match.phaseT = 0;
}

/** The player the human drives. Auto-switches to the nearest outfielder. */
export function setControlled(match, p) {
  if (match.controlled) match.controlled.controlled = false;
  match.controlled = p;
  p.controlled = true;
}

export function autoSwitch(match) {
  const ball = match.ball;
  const candidates = match.teams.home.players.filter((p) => p.role !== 'keeper');
  let best = null;
  let bestD = Infinity;
  for (const p of candidates) {
    const d = ball.owner && ball.owner.team === 'home'
      ? dist(p.x, p.y, ball.x, ball.y) + (p === ball.owner ? -1000 : 0)
      : dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best && best !== match.controlled) setControlled(match, best);
}

/** Kick the ball: 'pass' (to a teammate), 'shoot' (at goal), 'clear'. */
export function kickBall(match, p, tx, ty, kind, target = null) {
  const ball = match.ball;
  if (ball.owner !== p) return false;
  if (kind === 'shoot') {
    shootBall(ball, p, tx, ty, 0.6 + Math.random() * 0.4, match.now);
    match.stats.shots[p.team]++;
    match.events.push({ type: 'shoot', team: p.team, t: match.now });
  } else if (kind === 'pass') {
    const leadX = target ? target.x + target.vx * 0.22 : tx;
    const leadY = target ? target.y + target.vy * 0.22 : ty;
    passBall(ball, p, leadX, leadY, BALL.passSpeed, target, match.now);
    match.stats.passes[p.team]++;
    match.events.push({ type: 'pass', team: p.team, t: match.now });
  } else {
    passBall(ball, p, tx, ty, BALL.passSpeed * 1.15, null, match.now);
  }
  return true;
}

/** A defender pokes the ball loose from the carrier. The ball spills in a
 * loose direction, so either team can recover it — a tackle is a 50/50. */
export function tackle(match, defender, carrier) {
  const ball = match.ball;
  if (ball.owner !== carrier) return;
  ball.owner = null;
  carrier.hasBall = false;
  const a = Math.atan2(defender.y - carrier.y, defender.x - carrier.x) + (Math.random() - 0.5) * 1.8;
  ball.vx = Math.cos(a) * 260;
  ball.vy = Math.sin(a) * 260;
  ball.lastTouch = match.now;
  match.events.push({ type: 'tackle', team: defender.team, t: match.now });
}

/** One fixed step of the match while the ball is in play. */
export function stepMatch(match, dt, fx) {
  match.now += dt;
  match.clock = Math.max(0, match.clock - dt);
  const ball = match.ball;

  // Ball physics and goals.
  if (ball.owner) {
    carryBall(ball, ball.owner);
  } else {
    const goal = stepBall(ball, dt, (ev) => {
      if (ev === 'post') fx('post');
      if (ev === 'wall') fx('wall');
    });
    if (goal === 'goal-home' || goal === 'goal-away') {
      const team = goal === 'goal-home' ? 'home' : 'away';
      match.score[team]++;
      match.lastScorer = team;
      match.phase = 'goal';
      match.phaseT = 0;
      match.goalFlash = 1;
      match.crowdExcite = 1;
      fx('goal', team);
      return;
    }
  }

  // Trapping: anyone may trap a loose ball that reaches their feet.
  if (!ball.owner) {
    for (const side of ['home', 'away']) {
      for (const p of match.teams[side].players) {
        if (tryTrap(p, ball, match.now)) {
          if (p.team === 'home') autoSwitch(match);
          fx('trap');
          break;
        }
      }
      if (ball.owner) break;
    }
  }

  // A pass that arrives at its target's feet is trapped by the target first.
  if (!ball.owner && ball.passTarget) {
    ball.passTarget.until -= dt;
    if (ball.passTarget.until <= 0) ball.passTarget = null;
  }

  // Full time.
  if (match.clock <= 0) {
    match.phase = 'fulltime';
    match.phaseT = 0;
    fx('fulltime');
  }
}

/** Decay the celebration glow and crowd excitement over time. */
export function stepFx(match, dt) {
  match.goalFlash = Math.max(0, match.goalFlash - dt * 0.45);
  match.crowdExcite = Math.max(0, match.crowdExcite - dt * 0.3);
}
