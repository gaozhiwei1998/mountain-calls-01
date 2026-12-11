// World generation: nine connected regions, one quest, a true clue, gear.
import { makeRng, ri, pick } from './rng.js';

export const W = 46, H = 19;
export const REGION_NAMES = ['Trailhead Pines', 'Goat Steps', 'Whistling Gorge', 'Frozen Tarn',
  'Ember Scree', 'The Sunken Shrine', 'Wolf Hollow', 'Storm Balcony', 'The Summit Gate'];
export const QUESTS = [
  { kind: 'relic', verb: 'Recover the relic', thing: 'the Sun Relic (*)', glyph: '*' },
  { kind: 'curse', verb: 'Break the curse', thing: 'the Curse Stone (%)', glyph: '%' },
  { kind: 'beast', verb: 'Drive out the beast', thing: 'the Pass Beast (B)', glyph: 'B' },
];
export const GEAR = [
  { id: 'rope', name: 'Climbing Rope', slot: 'tool', note: 'cross scree and rockfalls safely' },
  { id: 'cloak', name: 'Storm Cloak', slot: 'cloak', note: 'storm and wraith chill cannot drain you' },
  { id: 'boots', name: 'Iron Boots', slot: 'boots', note: 'floodwater and ice never slow or hurt you' },
  { id: 'charm', name: 'Ember Charm', slot: 'charm', note: 'beasts hesitate; +1 strike vs beasts' },
  { id: 'axe', name: 'Trail Axe', slot: 'weapon', note: '+2 strike damage, heavy: -1 stamina/region' },
  { id: 'knife', name: 'Bone Knife', slot: 'weapon', note: '+1 strike damage, light' },
  { id: 'lantern', name: 'Storm Lantern', slot: 'tool', note: 'see enemy intents two turns ahead' },
  { id: 'decoy', name: 'Meat Decoy', slot: 'charm', note: 'throw it: a beast or bandit chases it instead' },
];
const FOES = [
  { glyph: 'w', name: 'pass wolf', hp: 4, intent: 'lunges in a straight line', counter: 'sidestep, or throw a decoy' },
  { glyph: 'g', name: 'toll bandit', hp: 5, intent: 'grabs your best gear', counter: 'strike first, or drop a decoy' },
  { glyph: 'W', name: 'rime wraith', hp: 3, intent: 'drains stamina with chill', counter: 'a storm cloak blocks it' },
  { glyph: 's', name: 'scree serpent', hp: 3, intent: 'strikes from loose rock', counter: 'iron boots, or keep off scree' },
];

function regionMap(rng, idx) {
  const grid = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      let c = '.';
      const r = rng();
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) c = '#';
      else if (r < 0.10) c = '^';            // rock
      else if (r < 0.16) c = idx % 3 === 1 ? '~' : ':'; // water / scree
      else if (r < 0.22) c = 'T';            // pine
      row.push(c);
    }
    grid.push(row);
  }
  // Carve a guaranteed winding path west door -> east door.
  let y = 2 + ri(rng, H - 4);
  for (let x = 0; x < W; x++) {
    grid[y][x] = x === 0 || x === W - 1 ? '+' : '.';
    if (x > 0 && x < W - 1 && rng() < 0.35) {
      y = Math.max(1, Math.min(H - 2, y + (rng() < 0.5 ? -1 : 1)));
      grid[y][x] = '.';
    }
  }
  return grid;
}

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const quest = QUESTS[ri(rng, QUESTS.length)];
  const questRegion = 6 + ri(rng, 3); // regions 7-9 (1-based)
  const regions = REGION_NAMES.map((name, i) => {
    const grid = regionMap(rng, i);
    const foes = [];
    const nFoes = i === 0 ? 0 : 1 + ri(rng, 3);
    for (let k = 0; k < nFoes; k++) {
      const f = { ...pick(rng, FOES) };
      f.x = 4 + ri(rng, W - 8); f.y = 1 + ri(rng, H - 2);
      if (grid[f.y][f.x] !== '.') { f.x = 10 + k * 6; f.y = 9; grid[f.y][f.x] = '.'; }
      foes.push(f);
    }
    const gear = i > 0 && i < 8 && rng() < 0.8
      ? { ...GEAR[(i + ri(rng, 3)) % GEAR.length], x: 6 + ri(rng, W - 12), y: 1 + ri(rng, H - 2) }
      : null;
    if (gear) grid[gear.y][gear.x] = '.';
    return { name, grid, foes, gear, clue: i === 1, questHere: i === questRegion };
  });
  const clue = `A carved true clue in region 2: "${quest.thing} waits in region ${questRegion + 1}, ${REGION_NAMES[questRegion]}. Carry gear for the danger on the way."`;
  return { seed, quest, questRegion, regions, clue };
}

// The return journey: the pass changes behind you.
export function changePass(world) {
  const rng = makeRng(world.seed ^ 0x9e3779b9);
  world.regions.forEach((reg, i) => {
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const c = reg.grid[y][x];
      if (c === ':' && rng() < 0.7) reg.grid[y][x] = '~';       // scree floods
      else if (c === '.' && rng() < 0.05) reg.grid[y][x] = '^'; // rockfalls
      else if (c === 'T' && rng() < 0.4) reg.grid[y][x] = 't';  // storm-bent pines
    }
    if (i > 0 && i < 8) { // fresh danger on the way back
      const f = { ...pick(rng, FOES), x: 8 + ri(rng, W - 16), y: 2 + ri(rng, H - 4) };
      reg.grid[f.y][f.x] = '.';
      reg.foes.push(f);
    }
    reg.changed = true;
  });
}
