// Pocket Cup Soccer — everything the eye sees: the stands and crowd, the
// marked pitch, the players and the ball, and the scoreboard, clock and
// banners on top. Nothing here changes the match.

import { FIELD, PALETTE, PLAYER, BALL, MATCH_SECONDS } from './config.js';
import { mulberry32, clamp, randInt } from './random.js';

const { pitchX, pitchY, pitchW, pitchH, goalDepth, goalHalf } = FIELD;
const pitchRight = pitchX + pitchW;
const pitchBottom = pitchY + pitchH;
const pitchCX = pitchX + pitchW / 2;
const pitchCY = pitchY + pitchH / 2;

// The crowd sits in the stands around the pitch: fixed dots from one seed,
// so the stands look the same every run and only their bounce changes.
const crowdRng = mulberry32(20261207);
const CROWD_DOTS = [];
for (let i = 0; i < 520; i++) {
  const side = i % 4; // 0 top, 1 bottom, 2 left, 3 right
  let x;
  let y;
  if (side === 0) {
    x = 30 + crowdRng() * 1220;
    y = 10 + crowdRng() * 40;
  } else if (side === 1) {
    x = 30 + crowdRng() * 1220;
    y = 668 + crowdRng() * 40;
  } else if (side === 2) {
    x = 8 + crowdRng() * 66;
    y = 80 + crowdRng() * 560;
  } else {
    x = 1206 + crowdRng() * 66;
    y = 80 + crowdRng() * 560;
  }
  CROWD_DOTS.push({
    x,
    y,
    c: PALETTE.crowdDot[Math.floor(crowdRng() * PALETTE.crowdDot.length)],
    r: 2.2 + crowdRng() * 2.2,
    ph: crowdRng() * Math.PI * 2,
  });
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

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawCrowd(ctx, match) {
  const excite = match.crowdExcite;
  for (const d of CROWD_DOTS) {
    const bounce = excite > 0 ? Math.abs(Math.sin(match.now * 9 + d.ph)) * 7 * excite : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - bounce, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mow stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
    ctx.fillRect(pitchX + (i * pitchW) / stripes, pitchY, pitchW / stripes + 1, pitchH);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(pitchX, pitchY, pitchW, pitchH);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(pitchCX, pitchY);
  ctx.lineTo(pitchCX, pitchBottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pitchCX, pitchCY, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(pitchCX, pitchCY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes and six-yard areas, both ends.
  for (const dir of [1, -1]) {
    const x0 = dir === 1 ? pitchX : pitchRight;
    const bx = dir === 1 ? pitchX : pitchRight - 150;
    ctx.strokeRect(bx, pitchCY - 130, 150, 260);
    const sx = dir === 1 ? pitchX : pitchRight - 64;
    ctx.strokeRect(sx, pitchCY - 74, 64, 148);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(dir === 1 ? pitchX + 108 : pitchRight - 108, pitchCY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs (quarter circles inside the pitch).
    ctx.lineWidth = 3;
    for (const [cx, cy, a0] of [
      [pitchX, pitchY, 0],
      [pitchRight, pitchY, Math.PI / 2],
      [pitchRight, pitchBottom, Math.PI],
      [pitchX, pitchBottom, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }
  // Goals: white frames standing off the pitch ends.
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffffff';
  for (const dir of [1, -1]) {
    const x0 = dir === 1 ? pitchX : pitchRight;
    const x1 = dir === 1 ? pitchX - goalDepth : pitchRight + goalDepth;
    ctx.beginPath();
    ctx.moveTo(x0, pitchCY - goalHalf);
    ctx.lineTo(x1, pitchCY - goalHalf);
    ctx.lineTo(x1, pitchCY + goalHalf);
    ctx.lineTo(x0, pitchCY + goalHalf);
    ctx.stroke();
    // Net mesh.
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    for (let i = 1; i < 6; i++) {
      const gx = x0 + ((x1 - x0) * i) / 6;
      ctx.beginPath();
      ctx.moveTo(gx, pitchCY - goalHalf);
      ctx.lineTo(gx, pitchCY + goalHalf);
      ctx.stroke();
    }
    for (let i = 1; i < 8; i++) {
      const gy = pitchCY - goalHalf + ((goalHalf * 2 * i) / 8);
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x1), gy);
      ctx.lineTo(Math.max(x0, x1), gy);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
  }
}

function drawPlayer(ctx, p, match) {
  const kit = p.team === 'home' ? PALETTE.homeKit : PALETTE.awayKit;
  const trim = p.team === 'home' ? PALETTE.homeTrim : PALETTE.awayTrim;
  const shorts = p.team === 'home' ? PALETTE.homeShorts : PALETTE.awayShorts;
  // Shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + PLAYER.radius * 0.8, PLAYER.radius, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (p.controlled) {
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 18);
    ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 28);
    ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 28);
    ctx.closePath();
    ctx.fill();
  }
  // Legs (shorts) then body (shirt) then head, all circles: readable at speed.
  ctx.fillStyle = shorts;
  ctx.beginPath();
  ctx.arc(p.x - 5, p.y + 8, 5, 0, Math.PI * 2);
  ctx.arc(p.x + 5, p.y + 8, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius - 1, 0, Math.PI * 2);
  ctx.stroke();
  // Head.
  ctx.fillStyle = PALETTE.skin[p.skin];
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.face) * 4, p.y + Math.sin(p.face) * 4 - 2, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 1);
  // Keeper gloves: white mitts.
  if (p.role === 'keeper') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x - 13, p.y - 4, 4, 0, Math.PI * 2);
    ctx.arc(p.x + 13, p.y - 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  // The shadow stays on the grass; the ball lifts off it on a shot, so a
  // rising shot reads at a glance.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + BALL.radius * 0.9, BALL.radius, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const lift = ball.z;
  const scale = 1 + lift / 160;
  const bx = ball.x;
  const by = ball.y - lift;
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(bx, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22222a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.stroke();
  // Classic pentagon patches, spinning with the roll.
  ball.spin += Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) * 0.0009;
  ctx.fillStyle = PALETTE.ballPanel;
  ctx.beginPath();
  ctx.arc(bx, by, 3.4 * scale, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 6.4 * scale, by + Math.sin(a) * 6.4 * scale, 1.8 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, match) {
  // Scoreboard: two kits, the score, the clock, and the match minute.
  const w = 340;
  const x = pitchCX - w / 2;
  ctx.fillStyle = PALETTE.hud;
  roundRect(ctx, x, 8, w, 44, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.homeKit;
  roundRect(ctx, x + 10, 18, 26, 24, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.awayKit;
  roundRect(ctx, x + w - 36, 18, 26, 24, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FOX', x + 62, 31);
  ctx.fillText('HER', x + w - 62, 31);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${match.score.home} : ${match.score.away}`, pitchCX, 31);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = match.clock <= 10 && match.phase === 'play' ? '#ff6b5e' : PALETTE.accent;
  ctx.textAlign = 'left';
  ctx.fillText(fmtClock(match.clock), x + w + 12, 31);
  // Stamina bar under the controlled player, drawn on the pitch instead.
  const p = match.controlled;
  if (p && match.phase === 'play') {
    const bw = 54;
    const bx = clamp(p.x - bw / 2, pitchX, pitchRight - bw);
    const by = p.y + PLAYER.radius + 12;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, bx, by, bw, 7, 3);
    ctx.fill();
    ctx.fillStyle = p.stamina < PLAYER.tiredAt ? '#ff6b5e' : '#7ee787';
    roundRect(ctx, bx + 1, by + 1, (bw - 2) * (p.stamina / 100), 5, 2);
    ctx.fill();
  }
}

function drawBanner(ctx, match) {
  if (match.phase === 'goal') {
    const team = match.lastScorer;
    const label = team === 'home' ? 'GOAL! FOXES SCORE!' : 'GOAL! HERONS SCORE!';
    ctx.fillStyle = 'rgba(16,24,32,0.82)';
    roundRect(ctx, pitchCX - 300, pitchCY - 58, 600, 116, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    roundRect(ctx, pitchCX - 300, pitchCY - 58, 600, 116, 18);
    ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', pitchCX, pitchCY - 22);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(label, pitchCX, pitchCY + 16);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#c8d2dc';
    ctx.fillText(`Foxes ${match.score.home} — ${match.score.away} Herons`, pitchCX, pitchCY + 46);
  }
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(10,20,13,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POCKET CUP', 640, 200);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('S O C C E R', 640, 258);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d7e2da';
  ctx.fillText('Crimson Foxes vs Azure Herons  •  5-a-side  •  2-minute match', 640, 316);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', 640, 392);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#b9c6bd';
  ctx.fillText('WASD / arrows — move    SPACE — shoot    X — pass    SHIFT — sprint', 640, 448);
  ctx.fillText('C — switch player    Click — pass toward the mouse    P — pause    M — mute', 640, 476);
  ctx.fillText('Pass, press and pick your moment: a tired team chases shadows.', 640, 522);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(10,20,13,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  const { home, away } = match.score;
  const verdict = home > away ? 'FOXES WIN THE CUP!' : home < away ? 'HERONS TAKE IT' : 'A DEAD HEAT — HONOURS SHARED';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL TIME', 640, 210);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`Foxes ${home} — ${away} Herons`, 640, 292);
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillStyle = home >= away ? '#7ee787' : '#ff8a7a';
  ctx.fillText(verdict, 640, 352);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#d7e2da';
  ctx.fillText(
    `Shots ${match.stats.shots.home} — ${match.stats.shots.away}    Passes ${match.stats.passes.home} — ${match.stats.passes.away}`,
    640,
    404,
  );
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to play again', 640, 470);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,20,13,0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', 640, 340);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press P to carry on', 640, 392);
}

function drawHint(ctx, match) {
  ctx.fillStyle = 'rgba(16,24,32,0.85)';
  roundRect(ctx, 12, 684, 560, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#d7e2da';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move · SPACE shoot · X pass · SHIFT sprint · C switch · P pause', 24, 699);
  ctx.textAlign = 'right';
  ctx.fillText(match.controlled ? `You: ${match.controlled.name} #${match.controlled.number}` : '', 1268, 699);
}

/** Draw one frame of the match onto the canvas context. */
export function render(ctx, match) {
  ctx.fillStyle = PALETTE.page;
  ctx.fillRect(0, 0, 1280, 720);
  // Stands.
  ctx.fillStyle = PALETTE.standBack;
  ctx.fillRect(0, 0, 1280, 56);
  ctx.fillRect(0, 664, 1280, 56);
  ctx.fillRect(0, 56, 82, 608);
  ctx.fillRect(1198, 56, 82, 608);
  drawCrowd(ctx, match);
  drawPitch(ctx);
  // Goal flash: the net glows when the ball crosses the line.
  if (match.goalFlash > 0) {
    ctx.fillStyle = `rgba(255,210,62,${0.22 * match.goalFlash})`;
    const gx = match.lastScorer === 'home' ? pitchRight - goalDepth : pitchX;
    ctx.fillRect(gx, pitchCY - goalHalf, goalDepth, goalHalf * 2);
  }
  // Players, sorted so lower ones draw over higher ones.
  const all = [...match.teams.home.players, ...match.teams.away.players].sort((a, b) => a.y - b.y);
  for (const p of all) drawPlayer(ctx, p, match);
  drawBall(ctx, match.ball);
  drawHud(ctx, match);
  if (match.phase === 'play' || match.phase === 'goal') drawHint(ctx, match);
  drawBanner(ctx, match);
  if (match.phase === 'title') drawTitle(ctx, match);
  if (match.phase === 'fulltime') drawFullTime(ctx, match);
  if (match.phase === 'paused') drawPaused(ctx);
}
