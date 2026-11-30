// Emberfall Vale — staged scenes for the screenshots. Each shot sets the
// whole game up deterministically (fixed seed, fixed clock, fixed poses)
// and freezes it, so the screenshot is a real render of the game's own
// code, readable at a glance: the wanderer, the light, the bars, the pack,
// what was gathered and what was built.
import { CONFIG } from './config.js';
import { createWorld } from './world.js';

function baseScene(state, seed, day, t) {
  state.world = createWorld(seed);
  state.day = day;
  state.timeOfDay = t;
  state.prevTimeOfDay = t;
  state.enemies = [];
  state.structures = [];
  state.particles = [];
  state.messages = [];
  state.kills = 0;
  state.gathered = 0;
  state.built = 0;
  state.weather = 'clear';
  state.mode = 'play';
  state.shotFrozen = true;
  state.elapsed = 1.7; // fixed flame flicker / water shimmer
  state.player.x = CONFIG.worldWidth / 2;
  state.player.y = CONFIG.worldHeight / 2;
  state.player.hp = 100;
  state.player.hunger = 100;
  state.player.inv = { wood: 0, stone: 0, berry: 0, ember: 0 };
  state.player.swingT = 0;
  state.selectedBuild = null;
  state.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth, state.player.x - CONFIG.canvasWidth / 2));
  state.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight, state.player.y - CONFIG.canvasHeight / 2));
}

function addCampfire(state, dx, dy) {
  state.structures.push({ type: 'campfire', x: state.player.x + dx, y: state.player.y + dy, hp: Infinity, flicker: 1.2 });
}

function addTorch(state, dx, dy) {
  state.structures.push({ type: 'torch', x: state.player.x + dx, y: state.player.y + dy, hp: Infinity, flicker: 2.4 });
}

function addWolf(state, dx, dy, hp) {
  state.enemies.push({ type: 'wolf', x: state.player.x + dx, y: state.player.y + dy, hp: hp ?? CONFIG.wolfHp, maxHp: CONFIG.wolfHp, attackCd: 0, flashT: 0, phase: 1.1, state: 'hunt' });
}

function addWisp(state, dx, dy) {
  state.enemies.push({ type: 'wisp', x: state.player.x + dx, y: state.player.y + dy, hp: CONFIG.wispHp, maxHp: CONFIG.wispHp, attackCd: 0, flashT: 0, phase: 2.2, state: 'hunt' });
}

export function setupShot(state, name) {
  if (name === 'day') {
    // Cover: midday, the wanderer mid-swing at a tree, a campfire burning,
    // a full pack and a wolf watching from the treeline.
    baseScene(state, 41, 2, 0.32);
    state.player.inv = { wood: 12, stone: 6, berry: 5, ember: 2 };
    state.gathered = 41;
    state.player.swingT = 0.55;
    addCampfire(state, -150, 90);
    addTorch(state, 130, -70);
    addWolf(state, 250, -120, CONFIG.wolfHp);
    state.built = 2;
    // A tree beside the wanderer, already half-chopped, so the gathering
    // reads in the cover: its pips show one hit left.
    let nearestTree = null;
    let nearestD = Infinity;
    for (const n of state.world.nodes) {
      if (n.type !== 'tree') continue;
      const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
      if (d < nearestD) { nearestD = d; nearestTree = n; }
    }
    if (nearestTree) nearestTree.hp = 1;
    state.objective = 'Chop wood — the axe is already swinging.';
    state.addMessage('+3 Wood', 'good');
  } else if (name === 'night') {
    // The night: firelight, three wolves circling its edge, wisps drifting
    // in, the moon up and the pack still full.
    baseScene(state, 87, 2, 0.86);
    state.player.inv = { wood: 9, stone: 4, berry: 3, ember: 3 };
    state.player.hp = 78;
    state.player.hunger = 64;
    state.gathered = 58;
    state.kills = 2;
    addCampfire(state, -60, 70);
    addTorch(state, 150, 40);
    addWolf(state, 240, -40, CONFIG.wolfHp);
    addWolf(state, -260, -120, 18);
    addWolf(state, 120, 260, CONFIG.wolfHp);
    addWisp(state, -180, 180);
    addWisp(state, 280, 120);
    state.built = 2;
    state.objective = 'Night — stay in the firelight.';
    state.addMessage('Night falls — 3 wolves prowl the vale. Light a fire!', 'bad');
  } else if (name === 'build') {
    // Dusk: the build menu open on the spike trap, its ghost preview on
    // the ground, a campfire and torches already standing.
    baseScene(state, 123, 2, 0.68);
    state.player.inv = { wood: 9, stone: 7, berry: 3, ember: 1 };
    state.gathered = 47;
    addCampfire(state, -170, 60);
    addTorch(state, 120, -90);
    addTorch(state, -90, -140);
    state.structures.push({ type: 'spikes', x: state.player.x + 60, y: state.player.y + 110, hp: 3, flicker: 0 });
    state.built = 4;
    state.selectedBuild = '3';
    state.input.mouseX = CONFIG.canvasWidth / 2 + 90;
    state.input.mouseY = CONFIG.canvasHeight / 2 + 40;
    state.objective = 'Dusk — build spikes before the wolves come.';
    state.addMessage('Spike Trap built — wounds wolves that step on it.', 'good');
  } else if (name === 'fight') {
    // Rainy night combat: the axe lands on a wolf, another closes in,
    // health and hunger both showing the cost of the fight.
    baseScene(state, 202, 3, 0.88);
    state.weather = 'rain';
    state.player.inv = { wood: 6, stone: 2, berry: 1, ember: 4 };
    state.player.hp = 61;
    state.player.hunger = 42;
    state.gathered = 73;
    state.kills = 4;
    state.player.swingT = 0.7;
    addCampfire(state, -200, 100);
    addWolf(state, 62, -18, 6);
    state.enemies[0].flashT = 0.15;
    addWolf(state, 260, 140, CONFIG.wolfHp);
    addWisp(state, -240, -160);
    state.built = 1;
    state.objective = 'Fight! The axe answers the pack.';
    state.addMessage('A wolf bites you! −9 HP.', 'bad');
  }
}
