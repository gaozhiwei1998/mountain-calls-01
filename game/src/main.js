// Game loop: keyboard turns, encounters with real choices, quest and return.
import { buildWorld, changePass, W, H } from './world.js';
import { render } from './render.js';

const params = new URLSearchParams(location.search);
let state;
function newGame(seed) {
  state = { world: buildWorld(seed), region: 0, x: 2, y: 9, hp: 12, stamina: 10, turn: 0,
    gear: {}, clueSeen: false, questDone: false, returning: false, over: false, won: false,
    outcome: '', log: [`Seed ${seed}. The mountain calls: cross nine regions, settle the quest, come back. Gear decides who survives ordinary encounters.`],
    damage() { const w = this.gear.weapon; return 2 + (w?.id === 'axe' ? 2 : w?.id === 'knife' ? 1 : 0); },
    has(id) { return Object.values(this.gear).some(g => g && g.id === id); } };
  stage(params.get('shot'));
  render(state);
}
function say(s) { state.log.push(s); }
function foeAt(x, y) { return state.world.regions[state.region].foes.find(f => f.hp > 0 && f.x === x && f.y === y); }
function hurt(n, why) {
  state.hp -= n; say(`${why} (-${n} HP)`);
  if (state.hp <= 0 && !state.over) end(false, `You died in region ${state.region + 1} (${state.world.regions[state.region].name}) on turn ${state.turn}. Quest unsettled: ${state.world.quest.verb.toLowerCase()} ${state.world.quest.thing}. The pass keeps what it takes.`);
}
function end(won, outcome) { state.over = true; state.won = won; state.outcome = outcome; say(outcome); }

function enemyTurn() {
  const reg = state.world.regions[state.region];
  for (const f of reg.foes) {
    if (f.hp <= 0) continue;
    const d = Math.abs(f.x - state.x) + Math.abs(f.y - state.y);
    if (d === 1) {
      if (f.glyph === 'W' && state.has('cloak')) say('The wraith\'s chill slides off your storm cloak. Gear just paid for itself.');
      else if (f.glyph === 'g' && Object.keys(state.gear).length && !state.has('decoy')) {
        const slot = Object.keys(state.gear)[0]; say(`The bandit grabs your ${state.gear[slot].name} and runs! A decoy would have saved it.`); delete state.gear[slot]; f.hp = 0;
      } else hurt(2, `The ${f.name} hits you`);
    } else if (d <= 6) { // step toward the player
      const nx = f.x + Math.sign(state.x - f.x), ny = f.y + Math.sign(state.y - f.y);
      if (reg.grid[f.y][nx] === '.') f.x = nx; else if (reg.grid[ny][f.x] === '.') f.y = ny;
    }
  }
}
function afterTurn() {
  state.turn++;
  const reg = state.world.regions[state.region];
  const cell = reg.grid[state.y][state.x];
  if (cell === ':' && !state.has('rope') && !state.has('boots')) hurt(1, 'Loose scree cuts your legs — rope or iron boots would prevent this');
  if (cell === '~' && !state.has('boots')) hurt(1, 'Floodwater numbs you — iron boots would prevent this');
  if (state.region >= 6 && !state.has('cloak') && state.turn % 4 === 0) { state.stamina--; say('Storm wind drains you (-1 stamina). A storm cloak would stop this.'); }
  if (reg.clue && Math.abs(state.x - 3) + Math.abs(state.y - 2) <= 1 && !state.clueSeen) {
    state.clueSeen = true; say(state.world.clue);
  }
  if (reg.questHere && !state.questDone && state.x >= W - 5 && Math.abs(state.y - 9) <= 1) {
    if (state.world.quest.kind === 'beast') {
      const beast = { glyph: 'B', name: 'pass beast', hp: 8, x: W - 4, y: 9, intent: 'charges the whole corridor', counter: 'sidestep the charge, charm and axe end it' };
      reg.foes.push(beast); state.questDone = 'beast'; say('THE PASS BEAST (B) charges! Sidestep (2), decoy (3) or strike (1) — gear decides this.');
    } else {
      state.questDone = true; state.returning = true; changePass(state.world);
      say(`Quest settled: you take ${state.world.quest.thing}. Behind you the pass CHANGES — rockfalls, floodwater, fresh foes. Get back west to region 1.`);
    }
  }
  if (state.questDone === 'beast' && !reg.foes.some(f => f.glyph === 'B' && f.hp > 0)) {
    state.questDone = true; state.returning = true; changePass(state.world);
    say('The beast is driven out! The pass CHANGES behind you — rockfalls, floods, fresh foes. Return west to region 1.');
  }
  if (state.returning && state.region === 0 && state.x <= 2 && !state.over)
    end(true, `You crossed nine regions, settled the quest (${state.world.quest.verb.toLowerCase()} ${state.world.quest.thing}), and came back through the changed pass in ${state.turn} turns with ${state.hp} HP left. Seed ${state.world.seed} complete.`);
  if (state.stamina <= 0 && !state.over) hurt(1, 'Exhaustion');
  render(state);
}
function move(dx, dy) {
  if (state.over) return;
  const reg = state.world.regions[state.region];
  const nx = state.x + dx, ny = state.y + dy;
  const foe = foeAt(nx, ny);
  if (foe) { strike(foe); return; }
  if (nx < 0 || nx >= W || ny < 0 || ny >= H) return;
  const cell = reg.grid[ny][nx];
  if (cell === '+' && nx === W - 1 && state.region < 8) {
    state.region++; state.x = 1; state.y = ny;
    if (state.gear.weapon?.id === 'axe') state.stamina--;
    say(`Region ${state.region + 1} of 9: ${state.world.regions[state.region].name}.`);
  } else if (cell === '+' && nx === 0 && state.region > 0) {
    state.region--; state.x = W - 2; state.y = ny;
    say(`Back west: region ${state.region + 1} of 9, ${state.world.regions[state.region].name}${state.returning ? ' — changed since you passed' : ''}.`);
  } else if (cell === '#' || cell === '^' || cell === 'T') { say('Blocked. The mountain does not move for you.'); return; }
  else { state.x = nx; state.y = ny; }
  enemyTurn(); afterTurn();
}
function strike(foe, free = false) {
  let dmg = state.damage() + ((foe.glyph === 'w' || foe.glyph === 'B') && state.has('charm') ? 1 : 0);
  foe.hp -= dmg;
  say(`You strike the ${foe.name} for ${dmg}${foe.hp <= 0 ? ' — it falls. The way is yours.' : ` (HP ${foe.hp} left)`}.`);
  if (!free && foe.hp > 0) enemyTurn();
  afterTurn();
}
function choice(n) {
  if (state.over) return;
  const reg = state.world.regions[state.region];
  const foe = reg.foes.filter(f => f.hp > 0).sort((a, b) =>
    Math.abs(a.x - state.x) + Math.abs(a.y - state.y) - (Math.abs(b.x - state.x) + Math.abs(b.y - state.y)))[0];
  if (!foe) return;
  if (n === 1) strike(foe);
  else if (n === 2) { state.stamina--; say(`You sidestep and bait the ${foe.name}: its ${foe.glyph === 'g' ? 'grab' : 'lunge'} misses, and your counter is free.`); strike(foe, true); }
  else if (n === 3) {
    if (state.has('decoy')) { delete state.gear.charm; foe.hp = 0; say(`You throw the Meat Decoy — the ${foe.name} chases it into the pines. Gear spent, skin saved.`); afterTurn(); }
    else if (state.gear.tool) { state.x = Math.max(1, state.x - 3); say(`Your ${state.gear.tool.name} gets you past the ${foe.name} without a fight.`); afterTurn(); }
    else say('No usable gear. Ordinary encounters punish an empty pack.');
  } else if (n === 4) { state.stamina--; state.x = Math.max(1, state.x - 4); say(`You flee west. The ${foe.name} keeps this ground.`); afterTurn(); }
}
function pickup() {
  const reg = state.world.regions[state.region];
  if (reg.gear && Math.abs(reg.gear.x - state.x) + Math.abs(reg.gear.y - state.y) <= 1) {
    const old = state.gear[reg.gear.slot];
    state.gear[reg.gear.slot] = reg.gear;
    say(`You take the ${reg.gear.name} [${reg.gear.slot}] — ${reg.gear.note}.${old ? ` You leave the ${old.name}: one piece per slot is the decision.` : ''}`);
    reg.gear = old ? { ...old, x: state.x, y: state.y } : null;
    afterTurn();
  } else say('No gear within reach (!).');
}
// Deterministic staged states so screenshots show the real game at its key beats.
function stage(shot) {
  if (!shot) return;
  const give = id => { const g = { rope: 'tool', cloak: 'cloak', boots: 'boots', charm: 'charm', axe: 'weapon', decoy: 'charm' }[id];
    const names = { rope: 'Climbing Rope', cloak: 'Storm Cloak', boots: 'Iron Boots', charm: 'Ember Charm', axe: 'Trail Axe', decoy: 'Meat Decoy' };
    const notes = { rope: 'cross scree and rockfalls safely', cloak: 'storm and wraith chill cannot drain you', boots: 'floodwater and ice never slow or hurt you', charm: 'beasts hesitate; +1 strike vs beasts', axe: '+2 strike damage, heavy', decoy: 'throw it: a beast or bandit chases it instead' };
    state.gear[g] = { id, name: names[id], slot: g, note: notes[id] }; };
  if (shot === 'cover' || shot === 'encounter') {
    state.region = 3; state.x = 20; state.y = 9; state.clueSeen = true; state.turn = 41; state.hp = 9;
    give('axe'); give('cloak'); give('boots');
    const reg = state.world.regions[3];
    reg.foes = [{ glyph: 'w', name: 'pass wolf', hp: 4, x: 22, y: 9, intent: 'lunges in a straight line', counter: 'sidestep, or throw a decoy' },
                { glyph: 'W', name: 'rime wraith', hp: 3, x: 27, y: 6, intent: 'drains stamina with chill', counter: 'a storm cloak blocks it' }];
    reg.grid[9][20] = reg.grid[9][22] = '.';
    say('Ordinary encounter, real choice: strike and take the lunge, sidestep and counter free, spend gear, or flee and lose ground.');
  } else if (shot === 'quest') {
    state.region = state.world.questRegion; state.x = W - 8; state.y = 9; state.clueSeen = true; state.turn = 96;
    give('axe'); give('cloak'); give('rope');
    say(`The true clue was right: ${state.world.quest.thing} is here in region ${state.region + 1}. Take it, then face the changed pass home.`);
  } else if (shot === 'return') {
    state.questDone = true; state.returning = true; changePass(state.world);
    state.region = 4; state.x = 24; state.y = 9; state.clueSeen = true; state.turn = 131; state.hp = 7;
    give('boots'); give('cloak'); give('axe');
    say('THE PASS HAS CHANGED: scree flooded (~), rockfalls (^) block old lines, fresh foes hunt the way back. Your boots and cloak are why you are still moving.');
  } else if (shot === 'end') {
    state.region = 0; state.x = 2; state.y = 9; state.clueSeen = true; state.turn = 158; state.hp = 5;
    give('axe'); give('cloak'); give('boots');
    end(true, `You crossed nine regions, settled the quest (${state.world.quest.verb.toLowerCase()} ${state.world.quest.thing}), and came back through the changed pass in 158 turns with 5 HP left. Seed ${state.world.seed} complete.`);
  }
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  const dirs = { arrowup: [0, -1], w: [0, -1], k: [0, -1], arrowdown: [0, 1], s: [0, 1], j: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], h: [-1, 0], arrowright: [1, 0], d: [1, 0], l: [1, 0] };
  if (dirs[k]) { e.preventDefault(); move(...dirs[k]); }
  else if ('1234'.includes(k)) choice(+k);
  else if (k === 'g') pickup();
  else if (k === '.') { enemyTurn(); afterTurn(); }
  else if (k === 'r') newGame(1 + Math.floor(Math.random() * 99999));
});
newGame(+(params.get('seed') || 42137));
