// Emberfall Vale — gathering into building. Three recipes, each one an
// answer to the night: light, more light, and teeth for the wolves.
// Building is the game's second loop: chop by day, build before dusk.
import { CONFIG } from './config.js';

export function canAfford(inv, recipe) {
  return inv.wood >= recipe.wood && inv.stone >= recipe.stone && inv.ember >= recipe.ember;
}

export function payFor(inv, recipe) {
  inv.wood -= recipe.wood;
  inv.stone -= recipe.stone;
  inv.ember -= recipe.ember;
}

// A build spot is free when it is inside the world, out of the pond, and
// not on top of another structure or a living node.
export function spotIsFree(state, x, y) {
  if (x < 50 || y < 50 || x > CONFIG.worldWidth - 50 || y > CONFIG.worldHeight - 50) return false;
  const pond = state.world.pond;
  const dx = (x - pond.x) / (pond.rx + 20);
  const dy = (y - pond.y) / (pond.ry + 20);
  if (dx * dx + dy * dy < 1) return false;
  for (const s of state.structures) {
    if (Math.hypot(s.x - x, s.y - y) < 56) return false;
  }
  for (const n of state.world.nodes) {
    if (n.hp > 0 && Math.hypot(n.x - x, n.y - y) < 44) return false;
  }
  return true;
}

export function placeStructure(state, recipeKey, x, y) {
  const recipe = CONFIG.recipes[recipeKey];
  if (!recipe) return false;
  const inv = state.player.inv;
  if (!canAfford(inv, recipe)) {
    state.addMessage(`Need ${recipe.wood} wood, ${recipe.stone} stone, ${recipe.ember} ember for a ${recipe.name}.`, 'bad');
    return false;
  }
  if (!spotIsFree(state, x, y)) {
    state.addMessage('No room to build there.', 'bad');
    return false;
  }
  payFor(inv, recipe);
  const type = recipeKey === '1' ? 'campfire' : recipeKey === '2' ? 'torch' : 'spikes';
  state.structures.push({
    type, x, y,
    hp: type === 'spikes' ? CONFIG.spikeCharges : Infinity,
    flicker: Math.random() * Math.PI * 2,
  });
  state.built += 1;
  state.audio.build();
  state.audio.fire();
  state.addMessage(`${recipe.name} built — ${recipe.blurb}`, 'good');
  state.addParticles(x, y - 8, 10, '#ffb347');
  return true;
}

// Spike traps wound wolves that step on them.
export function updateStructures(state, dt) {
  for (const s of state.structures) {
    s.flicker += dt * 6;
    if (s.type === 'spikes') {
      for (const e of state.enemies) {
        if (e.hp <= 0 || e.type !== 'wolf') continue;
        if (Math.hypot(e.x - s.x, e.y - s.y) < 30) {
          e.hp -= CONFIG.spikeDamage;
          s.hp -= 1;
          state.addParticles(e.x, e.y, 8, '#c0392b');
          state.audio.hurt();
          if (e.hp <= 0) {
            state.kills += 1;
            state.player.inv.ember += 1;
            state.addMessage('A wolf died on your spikes — +1 Ember.', 'good');
          }
          break;
        }
      }
    }
  }
  state.structures = state.structures.filter((s) => s.hp > 0);
}
