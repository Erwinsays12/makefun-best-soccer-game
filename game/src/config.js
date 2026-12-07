// Pocket Cup Soccer — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = {
  width: 1280,
  height: 720,
  // Pitch rectangle (inside the crowd stands).
  pitchX: 90,
  pitchY: 64,
  pitchW: 1100,
  pitchH: 592,
  goalDepth: 34,
  goalHalf: 74,
};

export const STEP = 1 / 60;

/** A match lasts two minutes of play; the clock counts down. */
export const MATCH_SECONDS = 120;

/** 5-a-side: one keeper plus four outfield players per team. */
export const TEAM_SIZE = 5;

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 330,
  accel: 2400,
  friction: 6.5,
  // Stamina: sprint drains, rest refills. A tired player walks.
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 22,
  tiredAt: 18,
  tackleRange: 34,
  tackleCooldown: 1.2,
  // How long the ball stays glued after a touch before it can be taken.
  touchGrace: 0.35,
};

export const BALL = {
  radius: 9,
  friction: 0.55,
  wallBounce: 0.62,
  maxSpeed: 980,
  passSpeed: 560,
  shotSpeed: 880,
  // A shot leaves the ground: z rises then falls back to the pitch.
  shotRise: 90,
  shotAirTime: 0.55,
};

export const AI = {
  // How far a teammate strays from their home spot toward the ball.
  supportShift: 0.42,
  pressRadius: 260,
  // The keeper charges out this far from their line.
  keeperCharge: 260,
  keeperReaction: 0.16,
  // AI retunes its plan this often (seconds).
  rethink: 0.25,
};

export const PALETTE = {
  page: '#0d1f14',
  standBack: '#12291a',
  standSeatA: '#274b35',
  standSeatB: '#1d3a28',
  crowdDot: ['#f2c94c', '#e5534b', '#4fc3f7', '#f5f0e6', '#ff8a5c', '#9b7ede'],
  pitchA: '#2f9e4f',
  pitchB: '#2a8f47',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  homeKit: '#e23b3b',
  homeTrim: '#ffffff',
  homeShorts: '#7a1010',
  awayKit: '#2f6fe0',
  awayTrim: '#ffd23e',
  awayShorts: '#12294d',
  skin: ['#f2c184', '#c98d5f', '#8a5a3b', '#f7d7b0'],
  ball: '#f8f8f2',
  ballPanel: '#1c1c22',
  hud: '#101820',
  hudText: '#f5f7fa',
  accent: '#ffd23e',
  banner: '#101820',
  shadow: 'rgba(0,0,0,0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Crowd dots are laid out once per seed; the count is fixed. */
export const CROWD = { perSide: 260, bounce: 7 };

export const SHOT_SEED = 7;
