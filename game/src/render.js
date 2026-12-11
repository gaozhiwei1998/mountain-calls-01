// Rendering: ASCII map on the left, a readable quest/gear panel on the right.
const COLORS = { '@': '#f2c14e', '#': '#5a6b80', '^': '#8a93a5', '~': '#4ea3d8', ':': '#c9a86a',
  'T': '#4e9e5f', 't': '#7a8a5f', '+': '#e8e3d5', '*': '#ffd94e', '%': '#c77dff', 'B': '#ff5a4e',
  'w': '#ff8a7a', 'g': '#ff8a7a', 'W': '#a8d8ff', 's': '#d8b84e', '!': '#9fe8a9', '?': '#f2c14e' };
const esc = c => c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c;

export function render(state) {
  const reg = state.world.regions[state.region];
  const cells = reg.grid.map(row => row.slice());
  if (reg.clue) cells[2][3] = '?';
  if (reg.questHere && !state.questDone) cells[9][W2 - 4] = state.world.quest.glyph;
  if (reg.gear) cells[reg.gear.y][reg.gear.x] = '!';
  for (const f of reg.foes) if (f.hp > 0) cells[f.y][f.x] = f.glyph;
  cells[state.y][state.x] = '@';
  document.getElementById('map').innerHTML = cells.map(row =>
    row.map(c => `<span style="color:${COLORS[c] || '#e8e3d5'}">${esc(c)}</span>`).join('')).join('\n');

  const gear = Object.values(state.gear).filter(Boolean);
  const near = reg.foes.find(f => f.hp > 0 && Math.abs(f.x - state.x) + Math.abs(f.y - state.y) <= 3);
  document.getElementById('side').innerHTML = `
    <h2>SEED ${state.world.seed} · REGION ${state.region + 1} OF 9 — ${reg.name.toUpperCase()}</h2>
    <div>HP <b>${state.hp}</b>/12 · Stamina <b>${state.stamina}</b>/10 · Turn ${state.turn}${state.returning ? ' · <span class="warn">RETURNING: THE PASS HAS CHANGED</span>' : ''}</div>
    <h2>QUEST</h2>
    <div>${state.world.quest.verb}: ${state.world.quest.thing} in region ${state.world.questRegion + 1} (${state.world.regions[state.world.questRegion].name}), then return west to region 1.</div>
    <div class="dim">${state.clueSeen ? state.world.clue : 'Find the true clue (?) in region 2 — it never lies.'}</div>
    <h2>GEAR YOU CARRY (decisions, not decoration)</h2>
    ${gear.length ? gear.map(g => `<div><span class="gold">${g.name}</span> [${g.slot}] — ${g.note}</div>`).join('') : '<div class="dim">Nothing yet. Gear (!) gates the danger ahead; one piece per slot, G swaps.</div>'}
    ${near ? `<h2 class="warn">ENCOUNTER: ${near.name} (${near.glyph}) HP ${near.hp}</h2>
    <div>It ${near.intent}. Counter: ${near.counter}.</div>
    <div><b>1</b> Strike now (damage ${state.damage()}${near.glyph === 'w' || near.glyph === 'B' ? ', charm helps' : ''}) — it hits back if it lives<br>
    <b>2</b> Sidestep &amp; bait: spend 1 stamina, its lunge/grab misses, you strike free<br>
    <b>3</b> Use gear: ${state.gear.charm?.id === 'decoy' ? 'throw the Meat Decoy — it chases that instead' : state.gear.tool ? `use the ${state.gear.tool.name} to slip past` : 'no usable gear — this is why you carry some'}<br>
    <b>4</b> Flee west: safe, but the foe keeps this ground and you lose 1 stamina</div>`
    : `<h2>THE WAY</h2><div>East door (+) leads deeper; west door leads back. Scree (:) and floodwater (~) hurt without rope or iron boots; storm regions drain stamina without a cloak.</div>`}
    ${state.over ? `<h2 class="${state.won ? 'good' : 'warn'}">${state.won ? 'QUEST COMPLETE — YOU CAME BACK DOWN ALIVE' : 'DEATH ENDS THE RUN'}</h2><div>${state.outcome}</div><div>Press R for a new seed.</div>` : ''}`;
  document.getElementById('log').textContent = state.log.slice(-4).join('\n');
}
const W2 = 46;
