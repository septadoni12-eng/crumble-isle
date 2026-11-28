// The island's clock and its gravity both live here.
//
// Crumble: a timer peels one shell ring off the island at a time, from the outside in, faster as
// the run goes on, with a rumble warning before each ring. Support: after any tile change, every
// solid tile that can no longer reach the Heartstone through other solid tiles is cut loose and
// falls as a cluster — so mining can drop the ground out from under you, and a placed bridge is
// what holds a pocket of gems up.

import { AIR, CRUMBLE, HEART } from './config.js';

const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * Make the crumble scheduler and falling-cluster physics for `world`. `handlers` may hold
 * onWarn(), onCrumble(level, removed), onFall(tiles) and onDust(x, y, id) for sound and particles.
 */
export function createCrumble(world, handlers = {}) {
  const onWarn = handlers.onWarn ?? (() => {});
  const onCrumble = handlers.onCrumble ?? (() => {});
  const onFall = handlers.onFall ?? (() => {});
  const onDust = handlers.onDust ?? (() => {});

  const state = { elapsed: 0, nextIn: CRUMBLE.first, interval: CRUMBLE.first, warning: false, level: 0, shake: 0, rings: 0 };
  /** Groups of tiles falling into the void: an offset shared by the tiles, and a velocity. */
  const falling = [];

  const intervalFor = (elapsed) => Math.max(CRUMBLE.min, CRUMBLE.first - elapsed * CRUMBLE.shrink);

  function reset() {
    state.elapsed = 0;
    state.nextIn = CRUMBLE.first;
    state.interval = CRUMBLE.first;
    state.warning = false;
    state.level = 0;
    state.shake = 0;
    state.rings = 0;
    falling.length = 0;
  }

  /**
   * Cut every solid tile that no longer reaches the Heartstone through solid tiles loose, and
   * start each disconnected cluster falling. Returns how many clusters were dropped.
   */
  function applySupport() {
    const w = world.width;
    const h = world.height;
    const seen = new Uint8Array(w * h);
    const heartId = world.heart.y * w + world.heart.x;
    const queue = [];
    if (world.get(world.heart.x, world.heart.y) !== AIR) {
      seen[heartId] = 1;
      queue.push(heartId);
    }
    let head = 0;
    while (head < queue.length) {
      const i = queue[head];
      head += 1;
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx;
        const ny = y + dy;
        if (!world.inside(nx, ny)) continue;
        const j = ny * w + nx;
        if (seen[j] || world.get(nx, ny) === AIR) continue;
        seen[j] = 1;
        queue.push(j);
      }
    }

    let dropped = 0;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const start = y * w + x;
        if (seen[start] || world.get(x, y) === AIR) continue;
        const cluster = [];
        const stack = [start];
        seen[start] = 1;
        while (stack.length > 0) {
          const i = stack.pop();
          const cx = i % w;
          const cy = (i - cx) / w;
          cluster.push({ x: cx, y: cy, id: world.get(cx, cy) });
          for (const [dx, dy] of NEIGHBOURS) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (!world.inside(nx, ny)) continue;
            const j = ny * w + nx;
            if (seen[j] || world.get(nx, ny) === AIR) continue;
            seen[j] = 1;
            stack.push(j);
          }
        }
        for (const tile of cluster) {
          world.set(tile.x, tile.y, AIR);
          if ((tile.x + tile.y) % 2 === 0) onDust(tile.x + 0.5, tile.y + 0.5, tile.id);
        }
        falling.push({
          tiles: cluster,
          ox: 0,
          oy: 0,
          vy: 1.4,
        });
        dropped += 1;
        if (cluster.length > 3) onFall(cluster);
      }
    }
    return dropped;
  }

  /** Peel every ring up to and including `level` (the staged scenes use this to get a run going). */
  function peelTo(level) {
    let removed = 0;
    for (let y = 0; y < world.height; y += 1) {
      for (let x = 0; x < world.width; x += 1) {
        const id = world.get(x, y);
        if (id === AIR || id === HEART) continue;
        if (world.shellAt(x, y) <= level) {
          world.set(x, y, AIR);
          removed += 1;
        }
      }
    }
    state.level = level;
    state.rings = level;
    applySupport();
    return removed;
  }

  /** One ring falls: the current shell layer becomes air and dust, and the island shakes. */
  function trigger() {
    state.warning = false;
    state.level += 1;
    state.rings += 1;
    state.interval = intervalFor(state.elapsed);
    state.nextIn = state.interval;
    state.shake = 1;
    const level = state.level;
    let removed = 0;
    for (let y = 0; y < world.height; y += 1) {
      for (let x = 0; x < world.width; x += 1) {
        const id = world.get(x, y);
        if (id === AIR || id === HEART) continue;
        if (world.shellAt(x, y) !== level) continue;
        world.set(x, y, AIR);
        removed += 1;
        if ((x * 7 + y * 13) % 3 === 0) onDust(x + 0.5 + ((x % 3) - 1) * 0.2, y + 0.6, id);
      }
    }
    onCrumble(level, removed);
    if (removed > 0) applySupport();
    return removed;
  }

  function update(dt) {
    state.elapsed += dt;
    state.shake = Math.max(0, state.shake - dt * 2.2);

    for (let i = falling.length - 1; i >= 0; i -= 1) {
      const group = falling[i];
      group.vy = Math.min(group.vy + 26 * dt, 20);
      group.oy += group.vy * dt;
      if (group.oy > 8) falling.splice(i, 1);
    }

    if (state.level > world.stats.maxShell + 1) return;
    state.nextIn -= dt;
    if (!state.warning && state.nextIn <= CRUMBLE.warn) {
      state.warning = true;
      onWarn();
    }
    if (state.nextIn <= 0) trigger();
  }

  return { state, falling, update, applySupport, trigger, peelTo, reset };
}
