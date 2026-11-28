// The strider: a small body with gravity that walks, jumps and collides with the tile grid, aims
// within a reach, mines a block over time (crack by crack) and reports what broke. Where it is
// standing is the game's business to keep safe — the ground can leave from under it.

import { AIR, BLOCKS, PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, w: PLAYER.width, h: PLAYER.height, vx: 0, vy: 0, onGround: false, facing: 1, walk: 0, coyote: 0 };
  const mine = { x: -1, y: -1, progress: 0, stage: 0 };

  function place(x, y) {
    body.x = x;
    body.y = y;
    body.vx = 0;
    body.vy = 0;
    body.onGround = false;
    body.coyote = 0;
    resetMining();
  }

  function spawnSafe() {
    const spot = world.safeSpawn();
    place(spot.x, spot.y);
    return spot;
  }

  /** Does the body share any space with a tile? */
  function overlapsTile(cx, cy) {
    return body.x < cx + 1 && body.x + body.w > cx && body.y < cy + 1 && body.y + body.h > cy;
  }

  /** Whether a tile is inside the reach measured from the middle of the body. */
  function reaches(cx, cy) {
    const dx = cx + 0.5 - (body.x + body.w / 2);
    const dy = cy + 0.5 - (body.y + body.h / 2);
    return Math.hypot(dx, dy) <= PLAYER.reach;
  }

  function resetMining() {
    mine.x = -1;
    mine.y = -1;
    mine.progress = 0;
    mine.stage = 0;
  }

  function resolveHorizontal() {
    const top = Math.floor(body.y + 0.02);
    const bottom = Math.floor(body.y + body.h - 0.02);
    if (body.vx > 0) {
      const edge = Math.floor(body.x + body.w);
      for (let y = top; y <= bottom; y += 1) {
        if (world.isSolid(edge, y)) {
          body.x = edge - body.w - 0.001;
          body.vx = 0;
          break;
        }
      }
    } else if (body.vx < 0) {
      const edge = Math.floor(body.x);
      for (let y = top; y <= bottom; y += 1) {
        if (world.isSolid(edge, y)) {
          body.x = edge + 1 + 0.001;
          body.vx = 0;
          break;
        }
      }
    }
  }

  function resolveVertical() {
    const left = Math.floor(body.x + 0.02);
    const right = Math.floor(body.x + body.w - 0.02);
    if (body.vy > 0) {
      const edge = Math.floor(body.y + body.h);
      for (let x = left; x <= right; x += 1) {
        if (world.isSolid(x, edge)) {
          body.y = edge - body.h;
          body.vy = 0;
          body.onGround = true;
          break;
        }
      }
    } else if (body.vy < 0) {
      const edge = Math.floor(body.y);
      for (let x = left; x <= right; x += 1) {
        if (world.isSolid(x, edge)) {
          body.y = edge + 1;
          body.vy = 0;
          break;
        }
      }
    }
  }

  /** One step of walking and falling. `move` is -1, 0 or 1; `jump` is held. */
  function update(dt, move, jump) {
    const target = move * PLAYER.speed;
    const grip = move === 0 ? 16 : 24;
    body.vx += (target - body.vx) * Math.min(1, dt * grip);
    if (Math.abs(body.vx) < 0.02) body.vx = 0;

    if (body.onGround) body.coyote = PLAYER.coyote;
    else body.coyote = Math.max(0, body.coyote - dt);

    if (jump && (body.onGround || body.coyote > 0)) {
      body.vy = -PLAYER.jump;
      body.onGround = false;
      body.coyote = 0;
    }

    body.vy = Math.min(body.vy + PLAYER.gravity * dt, 26);
    body.onGround = false;

    body.x += body.vx * dt;
    body.x = Math.max(0, Math.min(world.width - body.w, body.x));
    resolveHorizontal();

    body.y += body.vy * dt;
    resolveVertical();

    if (move !== 0) body.facing = move > 0 ? 1 : -1;
    if (body.onGround && Math.abs(body.vx) > 0.4) body.walk += Math.abs(body.vx) * dt * 2.2;
  }

  /**
   * Hold the mine on one tile: progress builds by dt / hardness and `stage` steps 0..3 for the
   * crack overlay. Returns { broke, id } once the block gives way; heartstone never does.
   */
  function mineStep(dt, cx, cy, id) {
    if (mine.x !== cx || mine.y !== cy) {
      mine.x = cx;
      mine.y = cy;
      mine.progress = 0;
      mine.stage = 0;
    }
    const block = BLOCKS[id];
    if (!block || !block.mineable || !Number.isFinite(block.hardness)) {
      mine.progress = 0;
      mine.stage = 0;
      return { broke: false, id };
    }
    mine.progress += dt / block.hardness;
    mine.stage = Math.min(3, Math.floor(mine.progress * 3));
    if (mine.progress < 1) return { broke: false, id };
    resetMining();
    return { broke: true, id };
  }

  return { body, mine, place, spawnSafe, overlapsTile, reaches, resetMining, update, mineStep };
}
