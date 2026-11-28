// The run: one island, one strider, the blocks in hand, the gems dug, the hearts left, the clock
// and the score. A step advances the crumble, the body, mining and placing, and decides whether
// the run ended — eight gems up, or the void down.

import { AIR, BLOCKS, GEMS_GOAL, HEART, HEARTS, HOTBAR, ORE, SCORE, START_INVENTORY, STEP, TILE, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createCrumble } from './crumble.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(seed) {
  const world = createWorld(seed);
  const player = createPlayer(world);
  const audio = createAudio();
  const particles = [];
  const camera = { x: 0, y: 0 };
  const run = {
    mode: MODE_TITLE,
    time: 0,
    gems: 0,
    hearts: HEARTS,
    score: 0,
    bonus: 0,
    placed: 0,
    dug: 0,
    slot: 0,
    carried: { ...START_INVENTORY },
    message: '',
    messageTime: 0,
    flash: 0,
  };

  const crumble = createCrumble(world, {
    onWarn: () => {
      audio.warn();
      run.message = 'The rim is giving way';
      run.messageTime = 2.2;
    },
    onCrumble: () => {
      audio.crumble();
      run.message = 'A ring of the isle falls';
      run.messageTime = 2.4;
    },
    onFall: (cluster) => {
      audio.whoosh();
      for (const tile of cluster.slice(0, 14)) {
        if ((tile.x + tile.y) % 3 === 0) spawnParticle(tile.x + 0.5, tile.y + 0.5, BLOCKS[tile.id].shades[0] ?? '#8a7a8f', 1);
      }
    },
    onDust: (x, y, id) => {
      const shades = BLOCKS[id].shades;
      if (shades.length > 0) spawnParticle(x, y, shades[1] ?? shades[0], 1);
    },
  });

  function spawnParticle(x, y, color, size = 1) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 3.4,
      vy: -Math.random() * 3.2 - 0.4,
      g: 14,
      life: 0.45 + Math.random() * 0.5,
      max: 1,
      size: (0.07 + Math.random() * 0.1) * size,
      color,
      spin: (Math.random() - 0.5) * 6,
      angle: Math.random() * 6.28,
    });
    const made = particles[particles.length - 1];
    made.max = made.life;
  }

  function burst(cx, cy, id, count = 9) {
    const shades = BLOCKS[id].shades.length > 0 ? BLOCKS[id].shades : ['#9a8a7a'];
    for (let i = 0; i < count; i += 1) {
      spawnParticle(cx + 0.2 + Math.random() * 0.6, cy + 0.2 + Math.random() * 0.6, shades[i % shades.length]);
    }
  }

  function camBounds() {
    return {
      maxX: Math.max(0, world.width * TILE - VIEW.width),
      maxY: Math.max(0, world.height * TILE - VIEW.height),
    };
  }

  function centerOn(tx, ty, rate = 1) {
    const bounds = camBounds();
    const targetX = Math.max(0, Math.min(bounds.maxX, tx * TILE - VIEW.width / 2));
    const targetY = Math.max(0, Math.min(bounds.maxY, ty * TILE - VIEW.height / 2));
    camera.x += (targetX - camera.x) * rate;
    camera.y += (targetY - camera.y) * rate;
  }

  function follow(rate) {
    const body = player.body;
    centerOn(body.x + body.w / 2, body.y + body.h / 2, rate);
  }

  function reset() {
    world.generate();
    crumble.reset();
    player.spawnSafe();
    particles.length = 0;
    Object.assign(run, {
      mode: MODE_TITLE,
      time: 0,
      gems: 0,
      hearts: HEARTS,
      score: 0,
      bonus: 0,
      placed: 0,
      dug: 0,
      slot: 0,
      carried: { ...START_INVENTORY },
      message: '',
      messageTime: 0,
      flash: 0,
    });
    centerOn(world.heart.x, world.heart.y, 1);
    follow(1);
  }

  function start() {
    reset();
    run.mode = MODE_PLAY;
    audio.unlock();
  }

  function scoreNow() {
    return run.gems * SCORE.gem + run.placed * SCORE.place;
  }

  function win() {
    run.bonus = Math.max(0, Math.round(SCORE.timeBonusBase - run.time * SCORE.timeBonusRate));
    run.score = scoreNow() + run.bonus;
    run.mode = MODE_WON;
    audio.win();
  }

  function lose() {
    run.score = scoreNow();
    run.mode = MODE_LOST;
    audio.lose();
  }

  function hurtByVoid() {
    run.hearts -= 1;
    run.flash = 1;
    audio.hurt();
    crumble.state.shake = 1;
    if (run.hearts <= 0) {
      run.message = 'The void has taken everything';
      lose();
      return;
    }
    run.message = 'The void takes a heart';
    run.messageTime = 2.6;
    player.spawnSafe();
    follow(1);
  }

  /** Break one tile: collect it, count a gem, then let anything it was holding fall. */
  function breakTile(cx, cy) {
    const id = world.get(cx, cy);
    if (id === AIR || id === HEART) return false;
    if (!BLOCKS[id].mineable) return false;
    world.set(cx, cy, AIR);
    run.dug += 1;
    burst(cx, cy, id, id === ORE ? 14 : 9);
    audio.mine();
    if (id === ORE) {
      run.gems += 1;
      audio.gem();
      for (let i = 0; i < 10; i += 1) spawnParticle(cx + 0.5, cy + 0.5, i % 2 === 0 ? '#ffd884' : '#fff3c4', 0.8);
      if (run.gems >= GEMS_GOAL) {
        run.score = scoreNow();
        win();
        return true;
      }
      run.message = `Sun-gem ${run.gems} of ${GEMS_GOAL}`;
      run.messageTime = 2;
    } else {
      const drop = BLOCKS[id].drop;
      if (drop in run.carried) run.carried[drop] += 1;
    }
    const dropped = crumble.applySupport();
    if (dropped > 0) {
      crumble.state.shake = Math.max(crumble.state.shake, 0.7);
      run.message = dropped > 1 ? 'The ground gives way' : 'A chunk breaks loose';
      run.messageTime = 2.2;
    }
    return true;
  }

  /** Set the selected block down if it is reachable, empty and not inside the strider. */
  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if (run.carried[id] <= 0) return false;
    if (!world.inside(cx, cy) || world.get(cx, cy) !== AIR) return false;
    if (!player.reaches(cx, cy) || player.overlapsTile(cx, cy)) return false;
    world.set(cx, cy, id);
    run.carried[id] -= 1;
    run.placed += 1;
    audio.place();
    burst(cx, cy, id, 3);
    crumble.applySupport();
    return true;
  }

  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  /** One fixed step of play. */
  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    run.flash = Math.max(0, run.flash - dt * 2.2);
    if (run.messageTime > 0) run.messageTime = Math.max(0, run.messageTime - dt);
    crumble.update(dt);
    player.update(dt, controls.move, controls.jump);
    if (player.body.y > world.height + 1.5) {
      hurtByVoid();
      return;
    }
    if (run.mode !== MODE_PLAY) return;

    if (controls.dig) {
      const cell = cellAt(controls.mouse.x, controls.mouse.y);
      const id = world.get(cell.x, cell.y);
      if (id === AIR || id === HEART || !player.reaches(cell.x, cell.y)) player.resetMining();
      else {
        const result = player.mineStep(dt, cell.x, cell.y, id);
        if (result.broke) breakTile(cell.x, cell.y);
      }
    } else {
      player.resetMining();
    }

    if (controls.place) {
      const cell = cellAt(controls.mouse.x, controls.mouse.y);
      placeAt(cell.x, cell.y);
    }

    if (controls.slot >= 0 && controls.slot < HOTBAR.length) run.slot = controls.slot;
    if (controls.wheel) run.slot = (run.slot + controls.wheel + HOTBAR.length * 4) % HOTBAR.length;

    run.score = scoreNow();

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    follow(0.12);
  }

  reset();

  return { seed, world, player, crumble, audio, particles, camera, run, reset, start, step, cellAt, breakTile, placeAt, follow, spawnParticle };
}
