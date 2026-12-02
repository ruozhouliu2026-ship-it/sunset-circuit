// Every tuning number and colour for Sunset Circuit lives here. The game
// runs in a fixed 1280x720 logical field; the renderer scales it to the
// window, so no rule below depends on the screen size.

/** The logical playfield, in pixels. */
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Laps in a race. */
export const LAPS = 3;

/** Cars on the grid: the player plus three rivals. */
export const CAR_COUNT = 4;

/**
 * Control points of the circuit centreline, in travel order (clockwise).
 * The track is a closed Catmull-Rom loop through them: a long start straight
 * along the bottom, a fast right-hander up the right side, an esses section
 * across the top, a tight hairpin down the left, and a kink back onto the
 * straight. The spline passes through every point.
 */
export const TRACK_POINTS = [
  { x: 340, y: 596 },
  { x: 620, y: 600 },
  { x: 880, y: 576 },
  { x: 1052, y: 492 },
  { x: 1118, y: 352 },
  { x: 1024, y: 214 },
  { x: 838, y: 148 },
  { x: 618, y: 158 },
  { x: 472, y: 238 },
  { x: 302, y: 182 },
  { x: 172, y: 258 },
  { x: 148, y: 418 },
  { x: 238, y: 556 },
];

export const TRACK = {
  /** Samples per spline segment; 13 segments give a smooth centreline. */
  samplesPerSegment: 24,
  /** Half the asphalt width, in pixels. */
  halfWidth: 54,
  /** How far past the asphalt the grass still counts as verge. */
  verge: 24,
};

export const CAR = {
  /** Car body, in pixels: a single-seater is long and narrow. */
  length: 34,
  width: 18,
  /** Top speed on asphalt, px/s; the HUD shows it as km/h (speed * KMH). */
  topSpeed: 440,
  /** Top speed on grass. */
  grassTopSpeed: 165,
  /** Acceleration on asphalt, px/s^2. */
  accel: 410,
  /** Braking, px/s^2. */
  brake: 740,
  /** Reverse top speed, px/s. */
  reverseTop: 130,
  /** Steering rate at full lock, rad/s, at speed. */
  steerRate: 2.8,
  /** Speed below which steering barely bites, px/s. */
  steerMinSpeed: 140,
  /** Aerodynamic drag, per second. */
  drag: 0.22,
  /** Extra drag on grass, per second. */
  grassDrag: 1.6,
};

/** px/s multiplied by this reads as km/h on the HUD (top speed near 265 km/h). */
export const KMH = 0.6;

/** Countdown beats before the lights go out, in seconds. */
export const COUNTDOWN = { beats: 3, beatSeconds: 0.8 };

/** The four cars: the player first, then the rivals, each with a colour. */
export const DRIVERS = [
  { name: 'YOU', colour: '#ff7a1a', dark: '#c85a08', pace: 1.0 },
  { name: 'NOVA', colour: '#17b6a4', dark: '#0e7d71', pace: 0.965 },
  { name: 'ORBIT', colour: '#8b5cf6', dark: '#6338c2', pace: 0.94 },
  { name: 'COMET', colour: '#f2c200', dark: '#b08d00', pace: 0.915 },
];

export const PALETTE = {
  backdrop: '#141210',
  grass: '#3a7a33',
  grassDark: '#32692c',
  grassLight: '#438a3a',
  asphalt: '#3b3b41',
  asphaltEdge: '#2c2c31',
  kerbRed: '#d23b2e',
  kerbWhite: '#f2ede4',
  lineWhite: '#e8e6df',
  sand: '#c9a86a',
  hudPanel: 'rgba(12, 10, 8, 0.72)',
  hudText: '#f5efe2',
  hudDim: '#b9b2a4',
  gold: '#ffb03a',
};

export const BEST_KEY = 'sunset-circuit-best-ms';
