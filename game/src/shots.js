// The four frozen scenes behind ?shot=action|start|build|end&seed=N. Each one starts a fresh island
// from the seed and then composes a real game state — rings actually peeled, tiles actually
// removed, clusters actually detached by the support rule — so every screenshot is a true render
// of the game rather than a mock-up.

import { AIR, DIRT, GEMS_GOAL, HEART, LEAVES, ORE, SCORE, STONE, TILE, VIEW, WOOD, WORLD } from './config.js';
import { MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

/** Point the camera at a tile, inside the island's bounds. */
function lookAt(game, tx, ty) {
  const { world, camera } = game;
  const maxX = Math.max(0, world.width * TILE - VIEW.width);
  const maxY = Math.max(0, world.height * TILE - VIEW.height);
  camera.x = Math.max(0, Math.min(maxX, tx * TILE - VIEW.width / 2));
  camera.y = Math.max(0, Math.min(maxY, ty * TILE - VIEW.height / 2));
}

/** The shallowest gem still buried in a column range, at least `minY` down, with rock overhead. */
function gemIn(world, xMin, xMax, minY) {
  const buried = (ore) =>
    world.get(ore.x, ore.y) === ORE &&
    ore.y - 1 >= 0 &&
    world.get(ore.x, ore.y - 1) !== AIR &&
    world.get(ore.x, ore.y - 2) !== AIR &&
    world.get(ore.x, ore.y - 3) !== AIR;
  const list = world.ores.filter((ore) => buried(ore) && ore.x >= xMin && ore.x <= xMax && ore.y >= minY);
  list.sort((a, b) => a.y - b.y || a.x - b.x);
  return list[0] ?? null;
}

/** A gem near the left rim, deep enough to have stone above and around it. */
function edgeGem(world) {
  const left = gemIn(world, world.heart.x - 20, world.heart.x - 5, WORLD.surface + 5);
  if (left) return { ...left, side: -1 };
  const right = gemIn(world, world.heart.x + 5, world.heart.x + 20, WORLD.surface + 5);
  if (right) return { ...right, side: 1 };
  const any = gemIn(world, 0, world.width, WORLD.surface + 4) ?? { x: world.heart.x + 4, y: world.heart.y - 2 };
  return { ...any, side: 1 };
}

/** Dust kicked up along the rim the next crumble will take, so the warning reads at a glance. */
function rimDust(game, count) {
  const { world, camera, crumble } = game;
  const x0 = Math.max(0, Math.floor(camera.x / TILE));
  const x1 = Math.min(world.width - 1, Math.ceil((camera.x + VIEW.width) / TILE));
  const ring = crumble.state.level + 1;
  let made = 0;
  for (let x = x0; x <= x1 && made < count; x += 1) {
    for (let y = 0; y < world.height; y += 1) {
      if (world.get(x, y) === AIR) continue;
      if (world.shellAt(x, y) !== ring) continue;
      game.spawnParticle(x + 0.2 + (x % 3) * 0.25, y + 0.2, '#8a6a58', 0.8);
      made += 1;
      break;
    }
  }
}

/** mid-play: mining a sun-gem at the rim while a cut chunk falls and the next ring shows its cracks. */
function stageAction(game) {
  const { world, player, crumble, run } = game;
  crumble.peelTo(4);
  crumble.falling.length = 0;

  const gem = edgeGem(world);
  const gx = gem.x;
  const gy = gem.y;
  const side = gem.side;

  // A pit dug down to the gem, open to the sky: the player stands on its floor beside the ore.
  let surfaceY = 0;
  while (surfaceY < world.height - 1 && world.get(gx, surfaceY) === AIR) surfaceY += 1;
  for (let y = surfaceY; y < gy; y += 1) {
    for (let dx = 1; dx <= 3; dx += 1) world.set(gx + dx * side, y, AIR);
  }
  for (const dx of [1, 2, 3]) {
    if (world.get(gx + dx * side, gy) === AIR) world.set(gx + dx * side, gy, STONE);
  }

  player.place(gx + 2.2 * side, gy - 1.74);
  player.facing = -side;
  player.mine.x = gx;
  player.mine.y = gy;
  player.mine.progress = 0.63;
  player.mine.stage = 2;

  // A bite of the rim tears loose just out along the edge and hangs in the open sky.
  const rimY = gy - 3;
  let rimX = side < 0 ? 0 : world.width - 1;
  if (side < 0) while (rimX < world.width - 1 && world.get(rimX, rimY) === AIR) rimX += 1;
  else while (rimX > 0 && world.get(rimX, rimY) === AIR) rimX -= 1;
  const xa = side < 0 ? rimX : Math.max(0, rimX - 3);
  const tiles = [];
  for (let y = rimY; y <= rimY + 2; y += 1) {
    for (let x = xa; x <= xa + 3; x += 1) {
      const id = world.get(x, y);
      if (id === AIR || id === HEART) continue;
      tiles.push({ x, y, id });
      world.set(x, y, AIR);
    }
  }
  crumble.applySupport();
  crumble.falling.length = 0;
  if (tiles.length > 0) crumble.falling.push({ tiles, ox: -7 * side, oy: 2.8, vy: 9 });

  Object.assign(run, {
    mode: MODE_PLAY,
    time: 84,
    gems: 3,
    hearts: 2,
    placed: 7,
    dug: 26,
    slot: 1,
    carried: { [DIRT]: 5, [STONE]: 2, [WOOD]: 1, [LEAVES]: 0 },
    message: 'Sun-gem 3 of 8',
    messageTime: 2.2,
  });
  run.score = run.gems * SCORE.gem + run.placed * SCORE.place;

  crumble.state.level = 3;
  crumble.state.rings = 3;
  crumble.state.elapsed = 84;
  crumble.state.interval = 8.2;
  crumble.state.nextIn = 0.55;
  crumble.state.warning = true;
  crumble.state.shake = 0.35;

  lookAt(game, gx + 1 * side, gy - 5);
  rimDust(game, 16);

  return { x: (gx + 0.5) * TILE - game.camera.x, y: (gy + 0.5) * TILE - game.camera.y };
}

/** a scaffold bridge of placed blocks over a worked-out room, with a gem pocket hanging off its end. */
function stageBuild(game) {
  const { world, player, crumble, run } = game;
  crumble.peelTo(1);
  crumble.falling.length = 0;

  const gem =
    gemIn(world, world.heart.x + 2, world.heart.x + 14, WORLD.surface + 10) ??
    gemIn(world, world.heart.x - 14, world.heart.x - 2, WORLD.surface + 10) ?? {
      x: world.heart.x + 5,
      y: world.heart.y - 2,
    };
  const gx = gem.x;
  const gy = gem.y;
  const by = Math.min(gy + 3, world.height - 4);
  const left = gx - 6;

  // The bridge goes down first: a wooden span out over the gap, anchored to the wall on the left.
  let placed = 0;
  for (let x = left; x <= gx + 4; x += 1) {
    if (world.get(x, by) !== AIR) continue;
    world.set(x, by, WOOD);
    placed += 1;
  }

  // The pocket is one solid lump hanging over the span's far end.
  const chunk = { x0: gx - 1, x1: gx + 2, y0: by - 6, y1: by - 1 };
  for (let x = chunk.x0; x <= chunk.x1; x += 1) {
    for (let y = chunk.y0; y <= chunk.y1; y += 1) world.set(x, y, STONE);
  }
  world.set(gx, gy, ORE);
  world.set(gx, gy - 1, ORE);

  // Hollow out everything above the span except that lump: with the rock on every other side taken
  // away, the pocket now hangs from the one placed span.
  for (let x = left + 1; x <= gx + 7; x += 1) {
    for (let y = by - 8; y <= by - 1; y += 1) {
      if (x >= chunk.x0 && x <= chunk.x1 && y >= chunk.y0 && y <= chunk.y1) continue;
      const id = world.get(x, y);
      if (id !== AIR && id !== HEART) world.set(x, y, AIR);
    }
  }
  crumble.applySupport();

  player.place(left + 1.2, by - 1.74);
  player.facing = 1;
  player.resetMining();

  Object.assign(run, {
    mode: MODE_PLAY,
    time: 118,
    gems: 5,
    hearts: 3,
    placed: 9 + placed,
    dug: 41,
    slot: 0,
    carried: { [DIRT]: 3, [STONE]: 2, [WOOD]: 1, [LEAVES]: 0 },
    message: 'The span is holding',
    messageTime: 2.4,
  });
  run.score = run.gems * SCORE.gem + run.placed * SCORE.place;

  crumble.state.level = 1;
  crumble.state.rings = 1;
  crumble.state.elapsed = 118;
  crumble.state.interval = 7.4;
  crumble.state.nextIn = 4.6;
  crumble.state.warning = false;
  crumble.state.shake = 0;

  lookAt(game, gx - 1, by - 2);
  rimDust(game, 6);

  return { x: (gx - 4.4) * TILE - game.camera.x, y: (by - 1.5) * TILE - game.camera.y };
}

/** the title screen over the island itself. */
function stageStart(game) {
  const { world, camera, run, player } = game;
  run.mode = MODE_TITLE;
  player.spawnSafe();
  // The title draws the island zoomed out; centre the camera on the Heartstone.
  camera.x = world.heart.x * TILE - VIEW.width / 2;
  camera.y = world.heart.y * TILE - VIEW.height / 2 - 40;
  return { x: VIEW.width / 2, y: VIEW.height / 2 };
}

/** the win screen with a final score. */
function stageEnd(game) {
  const { world, run, crumble } = game;
  crumble.peelTo(6);
  crumble.falling.length = 0;
  crumble.state.warning = false;
  crumble.state.nextIn = 6;
  Object.assign(run, {
    mode: MODE_WON,
    gems: GEMS_GOAL,
    hearts: 1,
    placed: 23,
    dug: 58,
    time: 143.4,
    slot: 0,
  });
  run.bonus = Math.max(0, Math.round(SCORE.timeBonusBase - run.time * SCORE.timeBonusRate));
  run.score = run.gems * SCORE.gem + run.placed * SCORE.place + run.bonus;
  lookAt(game, world.heart.x, world.heart.y);
  return { x: VIEW.width / 2, y: VIEW.height / 2 };
}

/**
 * Stage the named scene on `game` and return the frozen mouse position the frame is drawn with.
 * Any unknown name falls back to the action scene.
 */
export function stageShot(name, game) {
  game.reset();
  if (name === 'start' || name === 'title') return stageStart(game);
  if (name === 'build') return stageBuild(game);
  if (name === 'end' || name === 'win') return stageEnd(game);
  return stageAction(game);
}
