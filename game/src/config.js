// Sunset Coast Grand Prix — central tuning numbers.
// One file holds every magic number so the track, the cars and the race
// director all agree on units: pixels for distance, seconds for time,
// radians for heading. Speeds are px/s; the HUD converts to km/h.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 2800, height: 1900 };

// The race: three laps, four cars on the grid, one of them yours.
export const RACE = {
  laps: 3,
  cars: 4,
  countdownSeconds: 3,
  // A lap around the coast circuit takes a decent driver about 21-26 s.
  parLapSeconds: 24,
};

// Track shape: half-width of the asphalt ribbon, in pixels.
export const TRACK = {
  halfWidth: 78,
  curbWidth: 14,
  // How far past the asphalt the grass still lets you drive, slowly.
  runoff: 130,
  // Control points of the closed centreline, in world coordinates.
  // The circuit runs clockwise: a long start straight, a hairpin at the
  // lighthouse, sweepers along the beach, then a twisty harbour section.
  points: [
    [392, 314],
    [1100, 206],
    [1856, 242],
    [2396, 434],
    [2672, 806],
    [2552, 1226],
    [2168, 1514],
    [1712, 1346],
    [1544, 998],
    [1136, 866],
    [848, 1106],
    [932, 1550],
    [560, 1754],
    [224, 1466],
    [116, 986],
    [176, 578],
  ],
  // Sampled centreline resolution: one sample per ~4 px of track.
  samples: 900,
};

// Player car tuning. Rivals reuse the same numbers with a per-driver factor.
export const CAR = {
  length: 46,
  width: 24,
  maxSpeed: 450,
  maxReverse: 130,
  accel: 380,
  brake: 700,
  // Base grip: how fast sideways velocity bleeds off each second.
  grip: 7.5,
  driftGrip: 2.4,
  steerRate: 2.6,
  // Top speed and grip while on grass or sand.
  offTrackMaxSpeed: 190,
  offTrackGrip: 4.5,
  // Boost pads: a short shove, with a cooldown so one pad cannot chain.
  boostAccel: 900,
  boostSeconds: 0.9,
  boostCooldown: 4,
};

// Rival drivers: name, colour, skill (1.0 = par), racing-line offset.
export const DRIVERS = [
  { name: 'YOU', colour: '#ff4757', accent: '#ff6b81', skill: 1.0, line: 0 },
  { name: 'MARINA', colour: '#2ed573', accent: '#7bed9f', skill: 0.985, line: -26 },
  { name: 'KAI', colour: '#ffa502', accent: '#eccc68', skill: 0.97, line: 24 },
  { name: 'SOFIA', colour: '#1e90ff', accent: '#70a1ff', skill: 0.955, line: -8 },
];

// Boost pads sit on the two long straights: distance along the track (0..1).
export const BOOST_PADS = [0.16, 0.58];

// Decorative props scattered beside the track, never on it.
export const DECOR = {
  palms: 46,
  rocks: 26,
  stands: 5,
};
