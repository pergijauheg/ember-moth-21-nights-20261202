// Ember Moth: 21 Nights — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const MOTH = {
  radius: 16,
  speed: 400,
  accel: 2600,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnerable: 1.6,
};

export const LIVES = 3;

/** Nights: one night lasts NIGHT_SECONDS of play; surviving night 21 wins. */
export const NIGHTS = 21;
export const NIGHT_SECONDS = 20;
export const INTERMISSION = 3;

export const EMBER = {
  radius: 11,
  points: 10,
  goldenPoints: 50,
  spawnInterval: 1.05,
  maxAlive: 14,
  drift: 26,
};

export const WISP = {
  radius: 18,
  patrolSpeed: 72,
  speedPerNight: 7,
  chaseSpeed: 235,
  chaseTime: 2.2,
  visionRange: 195,
  /** Half-angle of the vision cone, in radians. */
  visionHalfAngle: 0.62,
  stunTime: 1.6,
  touchExtra: 2,
};

export const COMBO = {
  /** Seconds between pickups before the chain breaks. */
  window: 2.5,
  max: 5,
};

export const SPARK = {
  radius: 130,
  charges: 3,
  maxCharges: 3,
  /** Embers collected to earn one spark charge back. */
  rechargeEmbers: 5,
};

export const NEAR_MISS = { radius: 56, points: 25 };

export const PALETTE = {
  backdrop: '#070a18',
  skyTop: '#0d1233',
  skyBottom: '#1c1440',
  ground: '#141b2e',
  bush: '#0e2418',
  lantern: '#f2c94c',
  mothBody: '#ffd97a',
  mothWing: '#ffe9b0',
  mothGlow: '#ffb347',
  ember: '#ffcf3f',
  emberGolden: '#ff9d2e',
  wisp: '#8f7bff',
  wispCore: '#c9b8ff',
  wispChase: '#ff5d7a',
  cone: 'rgba(255, 214, 90, 0.16)',
  coneAlert: 'rgba(255, 93, 122, 0.22)',
  firefly: '#b8ff9e',
  text: '#f4efe2',
  muted: '#a9a3c7',
  panel: '#171a2e',
  panelEdge: '#3a3f66',
  danger: '#ff5d7a',
  good: '#7be3a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-moth.best';
