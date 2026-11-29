// Ember Clash — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. Two fighters share one keyboard: Player 1 on the left, Player 2 on the right.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Gravity, in pixels per second squared; jump velocity, in pixels per second. */
export const PHYSICS = { gravity: 2600, jumpVelocity: 950, walkSpeed: 330, pushSpeed: 260 };

/** A round lasts this many seconds; first fighter to this many round wins takes the match. */
export const MATCH = { roundSeconds: 60, roundsToWin: 2, introSeconds: 1.4, koSeconds: 1.6, bannerSeconds: 2.2 };

/** The fighters' bodies: height in pixels, width used for body collision. */
export const BODY = { kestrel: { height: 196, width: 64 }, bramble: { height: 208, width: 84 } };

/**
 * Every move, in seconds and pixels. Punch is fast and short; kick is slower and reaches
 * further; the ember fireball is a projectile that costs meter and travels the whole stage.
 * Startup is the delay before the hit lands, active the window it can hit, recovery the
 * time before the fighter can act again. Hitstun is how long the victim cannot act.
 */
export const MOVES = {
  punch: { startup: 0.08, active: 0.09, recovery: 0.13, reach: 108, damage: 6, hitstun: 0.30, pushback: 150, meter: 9, hitstop: 0.05 },
  kick: { startup: 0.15, active: 0.10, recovery: 0.24, reach: 152, damage: 10, hitstun: 0.40, pushback: 260, meter: 13, hitstop: 0.08 },
  airKick: { startup: 0.05, active: 0.18, recovery: 0.10, reach: 132, damage: 8, hitstun: 0.34, pushback: 200, meter: 10, hitstop: 0.07 },
  special: { startup: 0.20, active: 0.05, recovery: 0.34, cost: 50, damage: 14, hitstun: 0.45, pushback: 300, meter: 0, hitstop: 0.10 },
};

/** The fireball: speed, size and how long it lives, in seconds. */
export const FIREBALL = { speed: 560, width: 46, height: 34, life: 2.2 };

/** Blocking: chip damage taken, stun while blocking a hit, meter gained for a block. */
export const BLOCK = { chip: 1, stun: 0.20, meter: 6, pushback: 90 };

/** Health, meter and how much meter a hit taken or dealt builds. */
export const HEALTH = { max: 100 };
export const METER = { max: 100, onHitTaken: 7, onHitDealt: 5 };

/** Hit sparks and dust: how many particles a hit throws and how long they live. */
export const PARTICLES = { sparkCount: 14, sparkLife: 0.35, dustCount: 6, dustLife: 0.5, pool: 96 };

export const PALETTE = {
  backdrop: '#171019',
  skyTop: '#2b1a4e',
  skyMid: '#7a2d5e',
  skyLow: '#e0643c',
  sun: '#ffd166',
  mountainFar: '#4a2350',
  mountainNear: '#33203f',
  pillar: '#3d2b45',
  pillarTop: '#54405e',
  floor: '#241a2e',
  floorLine: '#3a2c48',
  torchFlame: '#ffb347',
  panel: '#1d1424',
  panelEdge: '#6b4a7a',
  text: '#fff3e0',
  muted: '#c9a8c9',
  gold: '#ffd166',
  kestrel: '#38bdf8',
  kestrelDark: '#0369a1',
  kestrelTrim: '#e0f2fe',
  bramble: '#fb923c',
  brambleDark: '#9a3412',
  brambleTrim: '#fef3c7',
  health: '#4ade80',
  healthLow: '#f87171',
  healthGhost: '#f8fafc',
  meter: '#facc15',
  spark: '#fde047',
  sparkCore: '#ffffff',
  fireball: '#fb923c',
  fireballCore: '#fde68a',
  shadow: 'rgba(0, 0, 0, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
