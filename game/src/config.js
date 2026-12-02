// Ember Circuit — configuration. All tuning in one place.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 4200, height: 2900 };
export const TRACK = {
  halfWidth: 64,
  // Control points of the closed circuit (Catmull-Rom smoothed in track.js).
  // A lap takes ~26 s at race pace, so 3 laps is a ~80 s race.
  points: [
    [832, 688], [1408, 496], [2208, 528], [2912, 464], [3456, 752],
    [3648, 1312], [3296, 1696], [3392, 2176], [2816, 2432], [2080, 2288],
    [1616, 2432], [1056, 2176], [736, 1696], [896, 1216], [656, 896],
  ],
  gates: 12,
};
export const RACE = { laps: 3, cars: 4, countdown: 3 };
export const CAR = {
  length: 44, width: 22, radius: 15,
  accel: 460, brake: 780, reverseAccel: 300, maxSpeed: 565, maxReverse: 160,
  drag: 0.35, grip: 2.7, offTrackGrip: 0.45, offTrackDrag: 1.6,
};
export const DRIVERS = [
  { name: 'YOU', color: '#ffcf3d', dark: '#c78d00', number: 7, skill: 1.0, human: true },
  { name: 'EMBER', color: '#ff5a4e', dark: '#a92c22', number: 12, skill: 0.985 },
  { name: 'MOSS', color: '#37c978', dark: '#177a40', number: 23, skill: 0.965 },
  { name: 'AZURE', color: '#3fa9ff', dark: '#155a9e', number: 41, skill: 0.945 },
];
export const STEP = 1 / 60;
export const SEED_DEFAULT = 1;
