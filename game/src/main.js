// Emberfall Vale — the loop: clock, input, updates and the camera.
// Ash the wanderer must gather by day, build before dusk, and hold the
// firelight through the night. Survive 5 days and the vale is yours.
import { CONFIG, dayPhase } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, regrowAtDawn } from './world.js';
import { createPlayer, updatePlayer, swingAxe, pickBerries, eatBerry } from './player.js';
import { spawnNight, updateEnemies } from './enemies.js';
import { placeStructure, updateStructures, spotIsFree } from './crafting.js';
import { render } from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.canvasWidth, window.innerHeight / CONFIG.canvasHeight);
  canvas.style.width = `${Math.floor(CONFIG.canvasWidth * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.canvasHeight * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const state = {
  ctx,
  input: createInput(canvas),
  audio: createAudio(),
  mode: 'title',
  day: 1,
  timeOfDay: 0.12,
  prevTimeOfDay: 0.12,
  elapsed: 0,
  world: createWorld((Date.now() % 100000) | 0),
  player: null,
  enemies: [],
  structures: [],
  particles: [],
  messages: [],
  weather: 'clear',
  kills: 0,
  gathered: 0,
  built: 0,
  camera: { x: 0, y: 0 },
  selectedBuild: null,
  paused: false,
  shotFrozen: false,
  objective: 'Chop a tree (click / Space) — gather wood and stone.',
  addMessage(text, kind) {
    this.messages.push({ text, kind: kind || '', life: 4.5 });
    if (this.messages.length > 4) this.messages.shift();
  },
  addParticles(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * 70;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.5 + Math.random() * 0.4, maxLife: 0.9, color });
    }
  },
  spotFree(x, y) { return spotIsFree(this, x, y); },
};
state.player = createPlayer(state.world);

function resetGame() {
  state.world = createWorld((Date.now() % 100000) | 0);
  state.player = createPlayer(state.world);
  state.enemies = [];
  state.structures = [];
  state.particles = [];
  state.messages = [];
  state.day = 1;
  state.timeOfDay = 0.12;
  state.prevTimeOfDay = 0.12;
  state.weather = 'clear';
  state.kills = 0;
  state.gathered = 0;
  state.built = 0;
  state.selectedBuild = null;
  state.paused = false;
  state.mode = 'play';
  state.objective = 'Chop a tree (click / Space) — gather wood and stone.';
  state.addMessage('Day 1 — gather wood and stone before dusk.', 'good');
}

function update(dt) {
  state.elapsed += dt;

  // The clock.
  state.prevTimeOfDay = state.timeOfDay;
  state.timeOfDay += dt / CONFIG.dayLengthSec;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    state.day += 1;
    regrowAtDawn(state.world);
    state.weather = Math.random() < 0.3 ? 'rain' : 'clear';
    state.audio.dawn();
    if (state.day > CONFIG.daysToWin) {
      state.mode = 'win';
      state.audio.win();
      state.addMessage('You survived the vale!', 'good');
    } else {
      state.addMessage(`Day ${state.day} dawns — the trees and bushes grow back.`, 'good');
    }
  }
  // Dusk crossing: the pack comes out.
  if (state.prevTimeOfDay < CONFIG.duskEnd && state.timeOfDay >= CONFIG.duskEnd && state.mode === 'play') {
    spawnNight(state);
    state.audio.night();
  }

  updatePlayer(state, dt);
  updateEnemies(state, dt);
  updateStructures(state, dt);

  // Node wobble settles.
  for (const n of state.world.nodes) {
    if (n.wobble !== 0) n.wobble *= Math.max(0, 1 - dt * 5);
  }
  // Particles and toasts age out.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 120 * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const m of state.messages) m.life -= dt;
  state.messages = state.messages.filter((m) => m.life > 0);

  // The objective line follows the game.
  const hasFire = state.structures.some((s) => s.type === 'campfire');
  if (dayPhase(state.timeOfDay) === 'night') {
    state.objective = hasFire ? 'Night — stay in the firelight. Wolves fear it.' : 'Night — no fire! Fight or run to the trees.';
  } else if (!hasFire && state.gathered >= 8) {
    state.objective = 'Build a campfire before dusk — press 1, then click the ground.';
  } else if (!hasFire) {
    state.objective = 'Chop a tree (click / Space) — gather wood and stone.';
  } else {
    state.objective = `Gather, build, and hold on until the dawn of Day ${CONFIG.daysToWin + 1}.`;
  }

  // Camera follows the wanderer.
  state.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth, state.player.x - CONFIG.canvasWidth / 2));
  state.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight, state.player.y - CONFIG.canvasHeight / 2));

  // Screen-reader status.
  statusEl.textContent = `Day ${state.day}, ${dayPhase(state.timeOfDay)}. Health ${Math.ceil(state.player.hp)}, hunger ${Math.ceil(state.player.hunger)}.`;
}

function handleInput() {
  const input = state.input;
  if (input.wasPressed('m')) {
    const muted = state.audio.toggleMute();
    state.addMessage(muted ? 'Sound off.' : 'Sound on.', '');
  }
  if (state.mode === 'title') {
    if (input.wasPressed('enter') || input.clicked) {
      state.audio.unlock();
      resetGame();
    }
    return;
  }
  if (state.mode === 'dead' || state.mode === 'win') {
    if (input.wasPressed('r') || input.clicked) resetGame();
    return;
  }
  if (input.wasPressed('p')) {
    state.paused = !state.paused;
    return;
  }
  if (state.paused) return;
  if (input.wasPressed('1') || input.wasPressed('2') || input.wasPressed('3')) {
    const key = input.wasPressed('1') ? '1' : input.wasPressed('2') ? '2' : '3';
    state.selectedBuild = state.selectedBuild === key ? null : key;
  }
  if (input.wasPressed('escape')) state.selectedBuild = null;
  if (input.wasPressed('q')) eatBerry(state);
  if (input.wasPressed('e')) pickBerries(state);
  if (input.wasPressed(' ') || input.clicked) {
    if (state.selectedBuild) {
      const wx = state.camera.x + input.mouseX;
      const wy = state.camera.y + input.mouseY;
      if (placeStructure(state, state.selectedBuild, wx, wy)) state.selectedBuild = null;
    } else {
      swingAxe(state);
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleInput();
  if (!state.shotFrozen && state.mode === 'play' && !state.paused) update(dt);
  else if (!state.shotFrozen && state.mode === 'title') state.elapsed += dt;
  render(state);
  state.input.endFrame();
  requestAnimationFrame(frame);
}

if (shotName) {
  setupShot(state, shotName);
  state.audio.unlock();
} else {
  state.addMessage('Click or press Enter to begin.', '');
}
requestAnimationFrame(frame);
