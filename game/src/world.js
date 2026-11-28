// The island itself: a seeded mound of blocks floating in the dusk sky. generate() lays down the
// grass/dirt/stone body, a handful of trees, buried sun-gem pockets and the unbreakable
// Heartstone at the core, then measures every solid tile's shell depth (its distance in tiles
// from the open air) — the rings the crumble scheduler peels off one at a time.

import { AIR, DIRT, GRASS, HEART, LEAVES, ORE, STONE, WOOD, WORLD } from './config.js';
import { createRandom } from './random.js';

export function createWorld(seed) {
  const width = WORLD.width;
  const height = WORLD.height;
  const key = seed >>> 0;
  const grid = new Uint8Array(width * height);
  const shell = new Int16Array(width * height);
  const tops = new Int16Array(width);
  const bottoms = new Int16Array(width);
  const heart = { x: 0, y: 0 };
  const ores = [];
  const stats = { gems: 0, trees: 0, maxShell: 1 };

  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const get = (x, y) => (inside(x, y) ? grid[y * width + x] : AIR);
  const set = (x, y, id) => {
    if (inside(x, y)) grid[y * width + x] = id;
  };
  const isSolid = (x, y) => get(x, y) !== AIR;
  const shellAt = (x, y) => (inside(x, y) ? shell[y * width + x] : 0);

  /** Lay the island down from the seed; reset() calls this, so a restart rebuilds the same place. */
  function generate() {
    const rnd = createRandom(key);
    grid.fill(AIR);
    ores.length = 0;
    stats.trees = 0;
    const cx = (width - 1) / 2;
    const surface = WORLD.surface;

    // A smooth, seeded wobble for the surface and underside, so the silhouette is organic.
    const knots = [];
    for (let i = 0; i <= 10; i += 1) knots.push(rnd());
    const wave = (t) => {
      const s = Math.min(9.999, Math.abs(t) * 10);
      const i = Math.floor(s);
      const f = s - i;
      const e = f * f * (3 - 2 * f);
      return knots[i] + (knots[i + 1] - knots[i]) * e;
    };

    tops.fill(-1);
    bottoms.fill(-1);
    for (let x = 0; x < width; x += 1) {
      const nx = (x - cx) / (width * 0.47);
      const hull = 1 - Math.pow(Math.min(1, Math.abs(nx)), 2.1);
      if (hull <= 0.09) continue;
      const top = Math.round(surface - hull * 2.4 + (wave(x / width) - 0.5) * 3.2);
      const bottom = Math.round(surface + 3 + Math.pow(hull, 1.6) * 13 + (wave(x / width + 0.37) - 0.5) * 2);
      tops[x] = top;
      bottoms[x] = Math.max(bottom, top + 3);
    }

    // Make neighbouring columns overlap vertically so the body is one piece, edge to edge.
    for (let pass = 0; pass < 3; pass += 1) {
      for (let x = 0; x < width; x += 1) {
        if (tops[x] < 0) continue;
        for (const n of [x - 1, x + 1]) {
          if (n < 0 || n >= width || tops[n] < 0) continue;
          const lo = Math.max(tops[x], tops[n]);
          const hi = Math.min(bottoms[x], bottoms[n]);
          if (hi < lo) bottoms[x] = Math.max(bottoms[x], lo + 2);
        }
      }
    }

    for (let x = 0; x < width; x += 1) {
      if (tops[x] < 0) continue;
      const top = tops[x];
      const bottom = Math.min(bottoms[x], height - 2);
      for (let y = top; y <= bottom; y += 1) {
        let id = STONE;
        if (y === top) id = GRASS;
        else if (y <= top + 3) id = DIRT;
        grid[y * width + x] = id;
      }
    }

    heart.x = Math.round(cx);
    heart.y = Math.round((tops[heart.x] + bottoms[heart.x]) / 2);

    // Trees: trunks rooted on the grass, a ragged crown of leaves above each one.
    const grove = [];
    const wanted = 4 + Math.floor(rnd() * 3);
    for (let tries = 0; tries < 80 && grove.length < wanted; tries += 1) {
      const x = 5 + Math.floor(rnd() * (width - 10));
      if (tops[x] < 0) continue;
      if (grove.some((g) => Math.abs(g - x) < 7)) continue;
      if (Math.abs(x - heart.x) < 3) continue;
      const trunkBottom = tops[x] - 1;
      const trunkHeight = 3 + Math.floor(rnd() * 3);
      if (trunkBottom - trunkHeight - 2 < 1) continue;
      grove.push(x);
      for (let i = 0; i < trunkHeight; i += 1) set(x, trunkBottom - i, WOOD);
      const crownY = trunkBottom - trunkHeight;
      for (let dy = -2; dy <= 1; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if (Math.abs(dx) === 2 && (dy === -2 || dy === 1)) continue;
          if (dx === 0 && dy === 1) continue;
          const tx = x + dx;
          const ty = crownY + dy;
          if (get(tx, ty) === AIR) set(tx, ty, LEAVES);
        }
      }
      stats.trees += 1;
    }

    // Sun-gem pockets: small clusters of ore buried in the stone, clear of the Heartstone.
    const wantedPockets = 13;
    let pockets = 0;
    for (let tries = 0; tries < 500 && pockets < wantedPockets; tries += 1) {
      const x = 4 + Math.floor(rnd() * (width - 8));
      if (tops[x] < 0) continue;
      const lo = tops[x] + 5;
      const hi = bottoms[x] - 2;
      if (hi - lo < 2) continue;
      const y = lo + Math.floor(rnd() * (hi - lo));
      if (get(x, y) !== STONE) continue;
      if (Math.abs(x - heart.x) < 2 && Math.abs(y - heart.y) < 2) continue;
      set(x, y, ORE);
      ores.push({ x, y });
      pockets += 1;
      if (rnd() < 0.55) {
        const nx = x + (rnd() < 0.5 ? -1 : 1);
        if (get(nx, y) === STONE) {
          set(nx, y, ORE);
          ores.push({ x: nx, y });
        }
      }
      if (rnd() < 0.3 && get(x, y + 1) === STONE) {
        set(x, y + 1, ORE);
        ores.push({ x, y: y + 1 });
      }
    }
    stats.gems = ores.length;

    // The Heartstone sits at the core and is never minable: the root of every support check.
    set(heart.x, heart.y, HEART);
    if (get(heart.x, heart.y - 1) === ORE) set(heart.x, heart.y - 1, STONE);
    if (get(heart.x, heart.y + 1) === ORE) set(heart.x, heart.y + 1, STONE);

    computeShell();
  }

  /**
   * Distance, in tiles, from the island's rim to each solid tile: the outer skin is 1, the next
   * ring 2, and so on inward. The rim is the sides and the underside — the sky above the grass is
   * deliberately not a seed, so the crumble eats the island's edges and belly rather than skinning
   * the top the player stands on. This is what the scheduler peels, ring by ring.
   */
  function computeShell() {
    shell.fill(-1);
    const queue = [];
    for (let i = 0; i < grid.length; i += 1) {
      if (grid[i] === AIR) {
        shell[i] = 0;
        queue.push(i);
      }
    }
    for (let x = 0; x < width; x += 1) {
      for (const y of [0, height - 1]) {
        const i = y * width + x;
        if (grid[i] !== AIR && shell[i] === -1) {
          shell[i] = 1;
          queue.push(i);
        }
      }
    }
    for (let y = 0; y < height; y += 1) {
      for (const x of [0, width - 1]) {
        const i = y * width + x;
        if (grid[i] !== AIR && shell[i] === -1) {
          shell[i] = 1;
          queue.push(i);
        }
      }
    }
    let head = 0;
    let max = 0;
    while (head < queue.length) {
      const i = queue[head];
      head += 1;
      const x = i % width;
      const y = (i - x) / width;
      const d = shell[i];
      const next = d + 1;
      const fromAir = grid[i] === AIR;
      const visit = (nx, ny, dy) => {
        if (!inside(nx, ny)) return;
        // The open sky above a tile does not make it rim: the ground keeps its grass.
        if (fromAir && dy === 1) return;
        const j = ny * width + nx;
        if (grid[j] === AIR || shell[j] !== -1) return;
        shell[j] = next;
        if (next > max) max = next;
        queue.push(j);
      };
      visit(x + 1, y, 0);
      visit(x - 1, y, 0);
      visit(x, y + 1, 1);
      visit(x, y - 1, -1);
    }
    stats.maxShell = Math.max(1, max);
  }

  /** The nearest patch of open ground above the Heartstone, for spawning and respawning. */
  function safeSpawn() {
    for (let r = 0; r <= 7; r += 1) {
      const offsets = r === 0 ? [0] : [-r, r];
      for (const dx of offsets) {
        const x = heart.x + dx;
        if (x < 1 || x > width - 2) continue;
        for (let y = 1; y < height; y += 1) {
          const id = get(x, y);
          if (id === AIR) continue;
          if (id === WOOD || id === LEAVES) break;
          if (get(x, y - 1) === AIR && get(x, y - 2) === AIR) return { x: x - 0.36, y: y - 1.74 };
          break;
        }
      }
    }
    return { x: heart.x - 0.36, y: heart.y - 2.1 };
  }

  generate();

  return { width, height, seed: key, heart, ores, stats, tops, bottoms, get, set, isSolid, inside, shellAt, safeSpawn, generate };
}
