// Emberfall Vale — the world: terrain, resource nodes and their regrowth.
// A seeded random keeps every fresh world different but every screenshot
// scene reproducible when a seed is given.
import { CONFIG } from './config.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const W = CONFIG.worldWidth;
  const H = CONFIG.worldHeight;
  const nodes = [];
  const pond = { x: W * 0.68, y: H * 0.3, rx: 210, ry: 130 };

  function farFromPond(x, y, pad) {
    const dx = (x - pond.x) / (pond.rx + pad);
    const dy = (y - pond.y) / (pond.ry + pad);
    return dx * dx + dy * dy > 1;
  }
  function farFromSpawn(x, y) {
    return dist(x, y, W / 2, H / 2) > 170;
  }
  function scatter(type, count, minGap) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 60) {
      guard++;
      const x = 90 + rand() * (W - 180);
      const y = 90 + rand() * (H - 180);
      if (!farFromPond(x, y, 30) || !farFromSpawn(x, y)) continue;
      if (nodes.some((n) => dist(n.x, n.y, x, y) < minGap)) continue;
      nodes.push({ type, x, y, hp: nodeMaxHp(type), maxHp: nodeMaxHp(type), wobble: rand() * Math.PI * 2, seed: rand() });
      placed++;
    }
  }

  scatter('tree', 30, 95);
  scatter('rock', 11, 110);
  scatter('bush', 9, 110);
  scatter('coal', 5, 130);

  // Decorative flowers and grass tufts, never interactive.
  const decor = [];
  for (let i = 0; i < 160; i++) {
    decor.push({
      x: rand() * W, y: rand() * H,
      kind: rand() < 0.5 ? 'flower' : 'tuft',
      hue: rand(),
    });
  }

  return { nodes, decor, pond, seed };
}

export function nodeMaxHp(type) {
  if (type === 'tree') return 3;
  if (type === 'rock') return 3;
  if (type === 'coal') return 3;
  return 1; // bush
}

export function nodeYield(type) {
  if (type === 'tree') return { wood: 3 };
  if (type === 'rock') return { stone: 2 };
  if (type === 'coal') return { ember: 2 };
  return { berry: 4 };
}

// At dawn, felled trees and picked bushes grow back.
export function regrowAtDawn(world) {
  for (const n of world.nodes) {
    if (n.hp <= 0) n.hp = n.maxHp;
  }
}

// Nearest living node of any kind within range of a point.
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    const d = dist(n.x, n.y, x, y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}
