// Every tuning number, colour, recipe and build in one place: the Tideglass saltmarsh.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule below depends on the screen size. Art direction, named once and carried everywhere:
// teal saltmarsh + amber lantern light + glassy tide pools.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 60 s of daylight, 10 s of dusk, 20 s of night. Night is when the hounds come. */
export const DAY = { seconds: 90, nightStart: 60, duskStart: 55, totalNights: 7 };

export const PLAYER = {
  radius: 18,
  walkSpeed: 210,
  sprintSpeed: 330,
  sprintStaminaPerSecond: 22,
  staminaRegenPerSecond: 16,
  maxHealth: 100,
  maxHunger: 100,
  maxStamina: 100,
  /** Hunger lost per second (doubled while sprinting); at 0 hunger, health drains instead. */
  hungerPerSecond: 0.9,
  healthDrainHungryPerSecond: 2,
  healthRegenPerSecond: 1.2,
  /** Health lost per second on a cold night away from fire, light or shelter. */
  nightColdPerSecond: 1,
  attackCooldown: 0.45,
  attackRange: 64,
  gatherRange: 72,
};

/** Tool tiers: damage, gather speed multiplier, and what each tier costs to craft. */
export const TOOLS = [
  { id: 'club', name: 'Driftwood Club', tier: 1, damage: 10, gather: 1, cost: { wood: 2 } },
  { id: 'spear', name: 'Reed Spear', tier: 2, damage: 18, gather: 1.6, cost: { wood: 6, reed: 4 } },
  { id: 'blade', name: 'Tideglass Blade', tier: 3, damage: 30, gather: 2.4, cost: { glass: 3, stone: 3 } },
];

/** The 12 recipes: 3 tools + 3 campfire meals + 6 crafted items. */
export const RECIPES = [
  { id: 'club', kind: 'tool', name: 'Driftwood Club', cost: { wood: 2 }, text: 'DMG 10 · gather x1.0' },
  { id: 'spear', kind: 'tool', name: 'Reed Spear', cost: { wood: 6, reed: 4 }, text: 'DMG 18 · gather x1.6' },
  { id: 'blade', kind: 'tool', name: 'Tideglass Blade', cost: { glass: 3, stone: 3 }, text: 'DMG 30 · gather x2.4' },
  { id: 'meal-shell', kind: 'meal', name: 'Cooked Shellfish', cost: { shell: 2 }, text: '+1 meal · eat later, +35 hunger' },
  { id: 'meal-fish', kind: 'meal', name: 'Smoked Fish', cost: { fish: 1, wood: 1 }, text: '+1 meal · eat later, +30 hunger' },
  { id: 'meal-stew', kind: 'meal', name: 'Hound Stew', cost: { meat: 1, shell: 1 }, text: '+1 meal · eat later, +35 hunger +10 hp' },
  { id: 'basket', kind: 'craft', name: 'Reed Basket', cost: { reed: 6 }, text: '+4 inventory slots' },
  { id: 'bandage', kind: 'craft', name: 'Reed Bandage', cost: { reed: 2 }, text: '+25 health, use at once' },
  { id: 'kiln-goods', kind: 'craft', name: 'Glass Shard', cost: { stone: 2 }, text: 'needs Stone Kiln · +1 glass' },
  { id: 'trap', kind: 'craft', name: 'Spike Trap', cost: { wood: 3, stone: 1 }, text: 'placeable · 25 dmg to hounds' },
  { id: 'torch', kind: 'craft', name: 'Driftwood Torch', cost: { wood: 1, reed: 1 }, text: '+lantern light 20 s' },
  { id: 'bait', kind: 'craft', name: 'Bait Tide Trap', cost: { fish: 1, reed: 2, shell: 1 }, text: 'spend fish now · +4 fish at dawn' },
];

/** The 9 buildables, placed on the marsh (B opens the build menu, 1-9 to place). */
export const BUILDS = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 4, stone: 2 }, text: 'cook here · warmth · light' },
  { id: 'shelter', name: 'Stilt Shelter', cost: { wood: 10, reed: 6 }, text: 'night damage -50% nearby' },
  { id: 'palisade', name: 'Palisade', cost: { wood: 8 }, text: 'blocks hounds · 120 HP' },
  { id: 'lantern', name: 'Lantern Post', cost: { wood: 2, glass: 1 }, text: 'light · hounds keep away' },
  { id: 'rack', name: 'Drying Rack', cost: { wood: 4, reed: 2 }, text: 'smoke fish without fuel' },
  { id: 'tidetrap', name: 'Tide Trap', cost: { wood: 3, reed: 3 }, text: '+4 fish at dawn — only when baited' },
  { id: 'kiln', name: 'Stone Kiln', cost: { stone: 6 }, text: 'bake glass shard from stone' },
  { id: 'spikes', name: 'Spike Trap', cost: { wood: 3, stone: 1 }, text: '25 dmg when a hound steps on it' },
  { id: 'lookout', name: 'Lookout Tower', cost: { wood: 12, stone: 4 }, text: 'see hounds coming · +score' },
];

/** Mire Hound waves: night N brings this many hounds, this fast, this tough. */
export const HOUNDS = {
  baseHealth: 30,
  healthPerNight: 6,
  baseSpeed: 118,
  speedPerNight: 7,
  damage: 8,
  attackCooldown: 1.0,
  countForNight: (night) => Math.min(2 + (night - 1) * 2, 12),
  /** A hound keeps this far from a lit lantern post. */
  lanternKeepAway: 110,
};

/** Resource nodes scattered over the marsh at world reset. */
export const NODES = {
  driftwood: { count: 9, amount: 4, respawnSeconds: 25 },
  reed: { count: 10, amount: 4, respawnSeconds: 20 },
  stone: { count: 6, amount: 3, respawnSeconds: 30 },
  shell: { count: 8, amount: 3, respawnSeconds: 22 },
  tidepool: { count: 5, fish: 3, glass: 2, respawnSeconds: 30 },
};

export const SCORE = { perNight: 100, perHound: 15, perCraft: 10, perBuild: 20, perGather: 1 };

/** Weather cycles one kind per day: clear, brine fog, squall — each changes the rules. */
export const WEATHER_KINDS = ['clear', 'brine-fog', 'squall'];
export const WEATHER = {
  clear: { label: 'CLEAR TIDE', houndSpeed: 1, staminaRegen: 1 },
  'brine-fog': { label: 'BRINE FOG', houndSpeed: 0.92, staminaRegen: 1 },
  squall: { label: 'SQUALL', houndSpeed: 1.08, staminaRegen: 0.5 },
};

/** Mire Hound kinds: the wave is not just more hounds, it is different hounds. */
export const HOUND_KINDS = {
  runner: { name: 'Runner', speed: 1.35, health: 0.6, radius: 13, color: '#6b4a2f' },
  breaker: { name: 'Breaker', speed: 0.75, health: 1.8, radius: 19, color: '#3a2a1e' },
  lurker: { name: 'Lurker', speed: 1.1, health: 1, radius: 15, color: '#2e2233' },
};

/** The 8 hotbar slots, in order, and their display names. */
export const HOTBAR = [
  { id: 'wood', name: 'Wood' },
  { id: 'reed', name: 'Reed' },
  { id: 'stone', name: 'Stone' },
  { id: 'shell', name: 'Shell' },
  { id: 'glass', name: 'Glass' },
  { id: 'fish', name: 'Fish' },
  { id: 'meal', name: 'Meal' },
  { id: 'bone', name: 'Bone' },
];

export const PALETTE = {
  backdrop: '#0a1a1c',
  marshDay: '#3f7d6b',
  marshDusk: '#7d6a4a',
  marshNight: '#12262e',
  marshPatch: '#356b5c',
  marshPatch2: '#4a8a72',
  tidepool: '#7fd4c9',
  tidepoolDeep: '#2e7f8a',
  reed: '#8fb573',
  reedDark: '#5d8a4e',
  driftwood: '#8a6a45',
  driftwoodDark: '#6b4f33',
  stone: '#8d97a3',
  shell: '#f2e3c9',
  player: '#f2c94c',
  playerCloak: '#2e6f8e',
  hound: '#4a3527',
  houndEye: '#ffd94a',
  fire: '#ff9a3c',
  fireCore: '#ffd94a',
  lanternGlow: '#ffcf6e',
  panel: '#10282c',
  panelEdge: '#2e7f8a',
  text: '#eef6f0',
  muted: '#9db8ad',
  health: '#e5534b',
  hunger: '#ff9a3c',
  stamina: '#7fd4c9',
  danger: '#ff5a4a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'tideglass.best';
