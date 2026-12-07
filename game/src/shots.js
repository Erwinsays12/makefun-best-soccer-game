// Pocket Cup Soccer — deterministic screenshot setups. A URL such as
// ?shot=play&seed=7 puts the game in a fixed, lively moment so the
// screenshots are real renders of the game's own code, taken the same way
// every run: start (title), play (mid-match), goal (celebration) and end
// (full time). Each setup pre-simulates the match with the seeded RNG.

import { FIELD, MATCH_SECONDS, SHOT_SEED } from './config.js';
import { kickoff, stepMatch, stepFx } from './world.js';
import { stepAI } from './ai.js';
import { steerPlayer } from './physics.js';

const { pitchX, pitchY, pitchW, pitchH } = FIELD;
const pitchRight = pitchX + pitchW;
const pitchBottom = pitchY + pitchH;
const pitchCX = pitchX + pitchW / 2;
const pitchCY = pitchY + pitchH / 2;

function runSim(match, seconds, fx) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    if (match.phase !== 'play') break;
    for (const side of ['home', 'away']) {
      for (const p of match.teams[side].players) {
        if (p === match.controlled) continue;
        stepAI(p, match, 1 / 60);
      }
    }
    stepMatch(match, 1 / 60, fx);
    stepFx(match, 1 / 60);
  }
}

/** Apply a shot setup to a fresh match. Returns true when one applied. */
export function applyShot(match, name, fx) {
  const seed = SHOT_SEED;
  if (name === 'start') {
    match.phase = 'title';
    // A kickoff formation waits behind the title card.
    kickoff(match, 'home');
    match.phase = 'title';
    match.clock = MATCH_SECONDS;
    return true;
  }
  if (name === 'play') {
    kickoff(match, 'home');
    match.clock = MATCH_SECONDS - 67;
    // Drive the controlled player toward goal with the ball for action:
    // a Fox carries it into the final third, a Heron presses, a teammate
    // makes the run beyond him.
    const c = match.controlled;
    const ball = match.ball;
    ball.owner = c;
    c.hasBall = true;
    c.x = pitchCX + 30;
    c.y = pitchCY - 40;
    c.face = 0;
    ball.x = c.x + 20;
    ball.y = c.y;
    match.teams.away.players[2].x = c.x + 64;
    match.teams.away.players[2].y = c.y + 26;
    match.teams.away.players[3].x = c.x + 150;
    match.teams.away.players[3].y = c.y - 70;
    match.teams.away.players[1].x = pitchCX + 260;
    match.teams.away.players[1].y = pitchCY + 130;
    match.teams.home.players[4].x = pitchCX + 190;
    match.teams.home.players[4].y = pitchCY + 110;
    match.teams.home.players[1].x = pitchCX - 300;
    match.teams.home.players[1].y = pitchCY + 140;
    match.score = { home: 1, away: 0 };
    match.phase = 'play';
    // No pre-simulation: the staged positions above ARE the moment, and a
    // pressing defender would steal the ball before the shutter.
    return true;
  }
  if (name === 'goal') {
    kickoff(match, 'home');
    match.score = { home: 2, away: 1 };
    match.lastScorer = 'home';
    match.phase = 'goal';
    match.phaseT = 0;
    match.goalFlash = 0.85;
    match.crowdExcite = 1;
    match.clock = MATCH_SECONDS - 74;
    match.ball.x = pitchRight + 18;
    match.ball.y = pitchCY + 10;
    match.ball.vx = 60;
    match.ball.vy = 0;
    match.ball.owner = null;
    // The scorer wheels away celebrating near the corner.
    const scorer = match.teams.home.players[3];
    scorer.x = pitchRight - 90;
    scorer.y = pitchCY + 150;
    scorer.face = -Math.PI / 2;
    return true;
  }
  if (name === 'end') {
    kickoff(match, 'home');
    match.score = { home: 2, away: 1 };
    match.stats = { shots: { home: 9, away: 6 }, passes: { home: 41, away: 35 } };
    match.clock = 0;
    match.phase = 'fulltime';
    match.phaseT = 0;
    return true;
  }
  return false;
}
