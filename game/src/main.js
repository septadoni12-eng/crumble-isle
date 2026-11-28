// Boot and the one loop. ?seed=N fixes the island. ?shot=action|start|build|end stages that frozen
// scene instead of running, paints it twice and then sets window.__shotReady for the screenshot.
// Audio is opened on the first real gesture, never before.

import { STEP, VIEW } from './config.js';
import { createGame, MODE_PLAY } from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1000000);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const game = createGame(seed);
const renderer = createRenderer(canvas);

function openAudio() {
  game.audio.unlock();
}
window.addEventListener('pointerdown', openAudio);
window.addEventListener('keydown', openAudio);

if (shot) {
  window.__shotGame = game;
  const mouse = stageShot(shot, game);
  let painted = 0;
  function paintShot() {
    renderer.draw(game, mouse, 12.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintShot);
} else {
  const input = createInput(canvas, VIEW);
  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;

    const controls = input.poll();
    if (controls.mute) game.audio.toggleMute();

    if (game.run.mode === MODE_PLAY) {
      accumulator += dt;
      let guard = 0;
      while (accumulator >= STEP && guard < 5) {
        game.step(STEP, controls);
        accumulator -= STEP;
        guard += 1;
      }
      if (accumulator > STEP * 6) accumulator = 0;
    } else {
      accumulator = 0;
      if (controls.confirm || controls.restart) game.start();
    }

    renderer.draw(game, controls.mouse, now / 1000);
  }

  requestAnimationFrame(frame);
}
