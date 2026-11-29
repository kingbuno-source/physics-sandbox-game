// Tumbleworks — shared constants: world size, physics tuning, palette, tools and challenges.
// One clear job: every number the rest of the game agrees on lives here.

export const WORLD = {
  width: 1280,
  height: 640,
  groundY: 560,
  wallLeft: 8,
  wallRight: 1272,
};

export const PHYSICS = {
  gravityEarth: 1400,
  gravityMoon: 480,
  gravityZero: 0,
  windMax: 170,
  airDrag: 0.995,
  constraintIterations: 8,
  substeps: 2,
  stepSeconds: 1 / 60,
  maxParts: 120,
  maxParticles: 700,
};

export const PALETTE = {
  skyTop: '#7ec8e3',
  skyBottom: '#e8f6ff',
  sun: '#ffd94d',
  cloud: '#ffffff',
  ground: '#8a6b46',
  groundTop: '#6fae4e',
  pillar: '#9aa3ab',
  pillarTop: '#7d868e',
  ramp: '#b98a4e',
  target: '#f2c14e',
  wood: '#b07a3e',
  woodDark: '#8a5c28',
  woodLight: '#d9a55e',
  steel: '#7e8b96',
  steelDark: '#5a666f',
  steelLight: '#aeb9c2',
  ball: '#e4572e',
  ballLight: '#ff8a5c',
  wheel: '#2e2a26',
  hub: '#d8d8d8',
  chain: '#4a4a4a',
  beamCalm: '#6b4a1f',
  beamStrain: '#e5322d',
  dust: '#cbb98a',
  text: '#22303a',
};

export const TOOLS = [
  { id: 'block', label: 'Block', key: '1', hint: 'Click to drop a steel block' },
  { id: 'plank', label: 'Plank', key: '2', hint: 'Drag to lay a plank — its ends nail to what they touch' },
  { id: 'ball', label: 'Ball', key: '3', hint: 'Click to drop a bouncy ball' },
  { id: 'wheel', label: 'Wheel', key: '4', hint: 'Click to drop a rolling wheel' },
  { id: 'grab', label: 'Grab', key: '5', hint: 'Drag parts around' },
  { id: 'delete', label: 'Delete', key: '6', hint: 'Click a part to remove it' },
];

export const TESTS = [
  { id: 'wreck', label: 'Wrecking Ball', key: 'B' },
  { id: 'quake', label: 'Quake', key: 'Q' },
  { id: 'launch', label: 'Launch Cart', key: 'L' },
  { id: 'demo', label: 'Demo Tower', key: 'D' },
  { id: 'clear', label: 'Clear', key: 'C' },
];

export const CHALLENGES = [
  {
    id: 'highrise',
    name: 'High Rise',
    goal: 'Build a tower top above the red line and hold it 3s',
    points: 150,
  },
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    goal: 'Span the gap and rest a ball on the bridge for 3s',
    points: 150,
  },
  {
    id: 'skycart',
    name: 'Sky Cart',
    goal: 'Launch the cart and land it on the gold pad',
    points: 150,
  },
];

// The gap the bridge challenge must span (x range), and the landing pad.
export const GAP = { x0: 560, x1: 720, pillarTop: 470 };
export const PAD = { x0: 1000, x1: 1140, y: WORLD.groundY };
export const HIGHRISE_LINE = 150;
export const RAMP = { x0: 180, y0: WORLD.groundY, x1: 330, y1: 440 };
