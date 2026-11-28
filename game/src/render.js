// All the drawing: the dusk sky and its distant islets, the tile island with per-tile variation,
// the falling clusters and dust, the strider, the HUD (gems, hearts, score, crumble meter, hotbar)
// and the four screens. Nothing is loaded: every pixel here is drawn in code.

import { AIR, BLOCKS, DIRT, GEMS_GOAL, GRASS, HEART, HEARTS, HOTBAR, LEAVES, ORE, SCORE, SKY, STONE, TILE, VIEW, WOOD } from './config.js';
import { createRandom } from './random.js';

const FONT = '"Trebuchet MS", "DejaVu Sans", system-ui, sans-serif';
const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ colour helpers */

const toRgb = (hex) => {
  const h = hex.replace('#', '');
  return [Number.parseInt(h.slice(0, 2), 16), Number.parseInt(h.slice(2, 4), 16), Number.parseInt(h.slice(4, 6), 16)];
};
const toHex = (rgb) => `#${rgb.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => toHex(toRgb(a).map((n, i) => n + (toRgb(b)[i] - n) * t));
const lift = (hex, amount) => mix(hex, '#ffffff', amount);
const sink = (hex, amount) => mix(hex, '#000000', amount);
const alpha = (hex, a) => {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

const PALETTE = BLOCKS.map((block) => {
  if (block.shades.length === 0) return null;
  return {
    base: block.shades,
    dark: sink(block.shades[1], 0.22),
    light: lift(block.shades[2], 0.12),
  };
});

const hash = (x, y, seed) => {
  let h = (x * 374761393 + y * 668265263 + seed * 69069) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  const skyRandom = createRandom(90210);
  const stars = Array.from({ length: 120 }, () => ({
    x: skyRandom() * VIEW.width,
    y: skyRandom() * VIEW.height * 0.66,
    r: 0.5 + skyRandom() * 1.4,
    phase: skyRandom() * TAU,
    bright: 0.35 + skyRandom() * 0.65,
  }));
  const islets = [
    { x: 90, y: 470, w: 150, h: 46, near: true },
    { x: 300, y: 530, w: 90, h: 30, near: true },
    { x: 1050, y: 440, w: 190, h: 56, near: true },
    { x: 860, y: 560, w: 70, h: 22, near: true },
    { x: -40, y: 390, w: 120, h: 34, near: false },
    { x: 640, y: 585, w: 130, h: 34, near: false },
    { x: 1180, y: 330, w: 90, h: 26, near: false },
  ];

  /* ---------------------------------------------------------------- text and shapes */

  function text(str, x, y, options = {}) {
    const {
      size = 16,
      weight = '600',
      color = '#f2e6d6',
      align = 'left',
      baseline = 'alphabetic',
      alpha: opacity = 1,
      spacing = '0px',
      family = FONT,
    } = options;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.letterSpacing = spacing;
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function panel(x, y, w, h, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  /* ---------------------------------------------------------------- the sky */

  function drawSky(t, cameraX) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, SKY.top);
    sky.addColorStop(0.4, SKY.upper);
    sky.addColorStop(0.68, SKY.lower);
    sky.addColorStop(0.82, '#93494a');
    sky.addColorStop(1, '#241528');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const glow = ctx.createRadialGradient(640, 470, 40, 640, 470, 620);
    glow.addColorStop(0, 'rgba(255,164,96,0.34)');
    glow.addColorStop(0.45, 'rgba(226,108,86,0.13)');
    glow.addColorStop(1, 'rgba(90,40,70,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // A low sun, half sunk in the haze behind the island.
    const sunX = 940 - cameraX * 0.04;
    const sunY = 500;
    const sun = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 120);
    sun.addColorStop(0, 'rgba(255,226,168,0.85)');
    sun.addColorStop(0.4, 'rgba(255,178,110,0.3)');
    sun.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 120, 0, TAU);
    ctx.fill();

    for (const star of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(t * 1.4 + star.phase);
      const x = star.x - cameraX * 0.05;
      ctx.fillStyle = alpha(SKY.star, star.bright * twinkle * 0.9);
      ctx.beginPath();
      ctx.arc(x, star.y, star.r, 0, TAU);
      ctx.fill();
    }

    for (const islet of islets) {
      const parallax = islet.near ? 0.22 : 0.1;
      const x = islet.x - cameraX * parallax;
      drawIslet(x, islet.y, islet.w, islet.h, islet.near ? alpha(SKY.islet, 0.92) : alpha(SKY.isletFar, 0.8));
    }
  }

  function drawIslet(cx, cy, w, h, color) {
    if (cx + w < -80 || cx - w > VIEW.width + 80) return;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy);
    ctx.quadraticCurveTo(cx - w / 2, cy - h, cx - w * 0.16, cy - h);
    ctx.quadraticCurveTo(cx + w * 0.2, cy - h * 1.08, cx + w / 2, cy - h * 0.1);
    ctx.lineTo(cx + w * 0.32, cy);
    ctx.lineTo(cx + w * 0.22, cy + h * 0.55);
    ctx.lineTo(cx + w * 0.06, cy + h * 0.15);
    ctx.lineTo(cx - w * 0.1, cy + h * 0.8);
    ctx.lineTo(cx - w * 0.24, cy + h * 0.2);
    ctx.closePath();
    ctx.fill();
    // a lone tree silhouette on the wider islets
    if (w > 120) {
      ctx.fillRect(cx + w * 0.12, cy - h - 16, 2, 16);
      ctx.beginPath();
      ctx.arc(cx + w * 0.12, cy - h - 20, 7, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------------- tiles */

  function drawTile(id, tx, ty, px, py, t, world) {
    if (id === AIR) return;
    const pal = PALETTE[id];
    const r = hash(tx, ty, world.seed);
    const r2 = hash(tx + 31, ty + 7, world.seed);
    const base = pal.base[Math.floor(r * pal.base.length) % pal.base.length];

    ctx.fillStyle = base;
    ctx.fillRect(px, py, TILE, TILE);

    if (id === GRASS) {
      const soil = PALETTE[DIRT].base[Math.floor(r2 * 3) % 3];
      ctx.fillStyle = soil;
      ctx.fillRect(px, py + 10, TILE, TILE - 10);
      ctx.fillStyle = base;
      ctx.fillRect(px, py, TILE, 10);
      ctx.fillStyle = alpha(sink(base, 0.35), 0.9);
      const blades = 3 + Math.floor(r2 * 3);
      for (let i = 0; i < blades; i += 1) {
        const bx = px + 3 + ((r * 61 + i * 11) % 26);
        ctx.beginPath();
        ctx.moveTo(bx, py + 10);
        ctx.lineTo(bx + 1.5, py + 14 + (i % 2) * 3);
        ctx.lineTo(bx + 3, py + 10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(px, py + 9, TILE, 2);
    } else if (id === DIRT) {
      ctx.fillStyle = pal.dark;
      for (let i = 0; i < 4; i += 1) {
        const sx = px + 4 + Math.floor(((r * 97 + i * 29) % 24));
        const sy = py + 4 + Math.floor(((r2 * 89 + i * 37) % 23));
        ctx.fillRect(sx, sy, 3, 2);
      }
      if (r2 > 0.72) {
        ctx.fillStyle = lift(base, 0.08);
        ctx.fillRect(px + 5, py + 21, 9, 2);
      }
    } else if (id === STONE) {
      ctx.fillStyle = pal.dark;
      for (let i = 0; i < 3; i += 1) {
        const sx = px + 3 + Math.floor((r * 71 + i * 41) % 26);
        const sy = py + 4 + Math.floor((r2 * 53 + i * 19) % 25);
        ctx.fillRect(sx, sy, 2, 2);
      }
      if (r2 > 0.58) {
        ctx.strokeStyle = alpha(pal.dark, 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + 6 + r2 * 8, py + 4);
        ctx.lineTo(px + 13 + r2 * 5, py + 15);
        ctx.lineTo(px + 9 + r2 * 4, py + 27);
        ctx.stroke();
      }
    } else if (id === WOOD) {
      ctx.fillStyle = pal.dark;
      ctx.fillRect(px + 6, py, 2, TILE);
      ctx.fillRect(px + 21, py, 2, TILE);
      ctx.fillStyle = alpha(lift(base, 0.12), 0.7);
      ctx.fillRect(px + 12, py, 1.5, TILE);
      if (r > 0.6) {
        ctx.strokeStyle = alpha(pal.dark, 0.9);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px + 16, py + 9 + r2 * 12, 4, 6, 0, 0, TAU);
        ctx.stroke();
      }
    } else if (id === LEAVES) {
      ctx.fillStyle = pal.dark;
      ctx.fillRect(px, py, TILE, TILE);
      for (let i = 0; i < 5; i += 1) {
        const cx = px + 5 + ((r * 83 + i * 17) % 22);
        const cy = py + 5 + ((r2 * 79 + i * 23) % 22);
        ctx.fillStyle = i % 2 === 0 ? pal.base[0] : pal.light;
        ctx.beginPath();
        ctx.arc(cx, cy, 4 + (i % 3), 0, TAU);
        ctx.fill();
      }
    } else if (id === ORE) {
      ctx.fillStyle = pal.dark;
      ctx.fillRect(px + 5, py + 6, 3, 3);
      ctx.fillRect(px + 22, py + 20, 2, 2);
      ctx.save();
      ctx.shadowColor = 'rgba(255,196,107,0.9)';
      ctx.shadowBlur = 9;
      const shards = [
        [0.32, 0.34, 6.5],
        [0.62, 0.52, 5.2],
        [0.46, 0.72, 4.4],
      ];
      for (let i = 0; i < shards.length; i += 1) {
        const [sx, sy, sr] = shards[i];
        const cx = px + TILE * (sx + (r - 0.5) * 0.06);
        const cy = py + TILE * (sy + (r2 - 0.5) * 0.06);
        ctx.fillStyle = i === 1 ? '#fff0bd' : '#ffc46b';
        ctx.beginPath();
        ctx.moveTo(cx, cy - sr);
        ctx.lineTo(cx + sr * 0.8, cy);
        ctx.lineTo(cx, cy + sr);
        ctx.lineTo(cx - sr * 0.8, cy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,240,200,0.9)';
      ctx.fillRect(px + 13, py + 13, 2, 2);
    } else if (id === HEART) {
      const pulse = 0.55 + 0.45 * Math.sin(t * 2.3 + tx);
      ctx.fillStyle = pal.base[0];
      ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = alpha('#0f0a14', 0.5);
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      const glow = ctx.createRadialGradient(px + 16, py + 16, 2, px + 16, py + 16, 22);
      glow.addColorStop(0, `rgba(255,180,236,${0.75 * pulse})`);
      glow.addColorStop(0.5, `rgba(255,118,200,${0.28 * pulse})`);
      glow.addColorStop(1, 'rgba(255,118,200,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(px - 4, py - 4, TILE + 8, TILE + 8);
      ctx.save();
      ctx.translate(px + 16, py + 16);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = `rgba(255,236,190,${0.85 + pulse * 0.15})`;
      ctx.fillRect(-5.5, -5.5, 11, 11);
      ctx.fillStyle = `rgba(255,140,210,${0.6 + pulse * 0.4})`;
      ctx.fillRect(-2.5, -2.5, 5, 5);
      ctx.restore();
      ctx.fillStyle = alpha('#ffc46b', 0.55);
      ctx.fillRect(px + 15, py + 3, 2, 2);
      ctx.fillRect(px + 27, py + 15, 2, 2);
      ctx.fillRect(px + 15, py + 27, 2, 2);
      ctx.fillRect(px + 3, py + 15, 2, 2);
    }

    // Dusk rim light on exposed edges, and a soft shade under overhangs.
    if (world.get(tx, ty - 1) === AIR) {
      ctx.fillStyle = alpha(SKY.glow, 0.2);
      ctx.fillRect(px, py, TILE, 2);
    }
    if (world.get(tx - 1, ty) === AIR) {
      ctx.fillStyle = alpha(SKY.glow, 0.12);
      ctx.fillRect(px, py + 2, 2, TILE - 2);
    }
    if (world.get(tx, ty + 1) === AIR) {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(px, py + TILE - 3, TILE, 3);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(px + TILE - 1, py, 1, TILE);
    ctx.fillRect(px, py + TILE - 1, TILE, 1);
  }

  /** The crack overlay the mine leaves behind, stage 0 (none) to 3. */
  function drawCracks(px, py, stage, t) {
    if (stage <= 0) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,214,164,0.35)';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    const strokes = [
      [[5, 9], [12, 14], [10, 23], [18, 27]],
      [[22, 4], [19, 12], [26, 18]],
      [[2, 25], [10, 21], [15, 30]],
    ];
    for (let i = 0; i < Math.min(3, stage); i += 1) {
      const points = strokes[i];
      ctx.beginPath();
      ctx.moveTo(px + points[0][0], py + points[0][1]);
      for (let p = 1; p < points.length; p += 1) ctx.lineTo(px + points[p][0], py + points[p][1]);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(22,12,20,0.9)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < Math.min(3, stage); i += 1) {
      const points = strokes[i];
      ctx.beginPath();
      ctx.moveTo(px + points[0][0], py + points[0][1]);
      for (let p = 1; p < points.length; p += 1) ctx.lineTo(px + points[p][0], py + points[p][1]);
      ctx.stroke();
    }
    if (stage >= 3) {
      ctx.fillStyle = `rgba(255,236,190,${0.25 + 0.15 * Math.sin(t * 18)})`;
      ctx.fillRect(px, py, TILE, TILE);
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------------- the world */

  function drawWorld(game, t, shakeX, shakeY, zoom = 1) {
    const { world, camera, player, crumble } = game;
    const midX = camera.x + VIEW.width / 2;
    const midY = camera.y + VIEW.height / 2;
    const spanX = VIEW.width / 2 / zoom;
    const spanY = VIEW.height / 2 / zoom;
    const x0 = Math.max(0, Math.floor((midX - spanX) / TILE) - 1);
    const x1 = Math.min(world.width - 1, Math.ceil((midX + spanX) / TILE) + 1);
    const y0 = Math.max(0, Math.floor((midY - spanY) / TILE) - 1);
    const y1 = Math.min(world.height - 1, Math.ceil((midY + spanY) / TILE) + 1);

    ctx.save();
    ctx.translate(shakeX, shakeY);
    if (zoom !== 1) {
      ctx.translate(VIEW.width / 2, VIEW.height / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-VIEW.width / 2, -VIEW.height / 2);
    }

    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        const px = x * TILE - camera.x;
        const py = y * TILE - camera.y;
        drawTile(id, x, y, px, py, t, world);
        if (crumble.state.warning && world.shellAt(x, y) === crumble.state.level + 1) {
          ctx.fillStyle = `rgba(255,120,90,${0.12 + 0.12 * Math.sin(t * 9 + x)})`;
          ctx.fillRect(px, py, TILE, TILE);
        }
      }
    }

    for (const group of crumble.falling) {
      for (const tile of group.tiles) {
        const px = (tile.x + group.ox) * TILE - camera.x;
        const py = (tile.y + group.oy) * TILE - camera.y;
        if (px < -TILE * 2 || px > VIEW.width + TILE * 2 || py > VIEW.height + TILE * 2) continue;
        ctx.globalAlpha = 0.94;
        drawTile(tile.id, tile.x, tile.y, px, py, t, world);
      }
    }
    ctx.globalAlpha = 1;

    for (const p of game.particles) {
      const px = p.x * TILE - camera.x;
      const py = p.y * TILE - camera.y;
      if (px < -20 || px > VIEW.width + 20 || py < -20 || py > VIEW.height + 20) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
      ctx.translate(px, py);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      const size = p.size * TILE;
      ctx.fillRect(-size / 2, -size / 2, size, size);
      ctx.restore();
    }

    // The crack the player is working on.
    const mine = player.mine;
    if (mine.x >= 0 && mine.stage > 0) {
      drawCracks(mine.x * TILE - camera.x, mine.y * TILE - camera.y, mine.stage, t);
    }

    drawStrider(game, t, shakeX, shakeY);
    ctx.restore();
  }

  function drawStrider(game, t) {
    const { player, camera } = game;
    const b = player.body;
    const px = b.x * TILE - camera.x;
    const py = b.y * TILE - camera.y;
    const w = b.w * TILE;
    const h = b.h * TILE;
    const swing = b.onGround ? Math.sin(b.walk) * 0.55 : 0.25;
    const bob = b.onGround ? Math.sin(b.walk * 2) * 1.2 : 0;

    ctx.save();
    ctx.translate(px + w / 2, py);
    ctx.scale(b.facing, 1);

    // shadow
    if (b.onGround) {
      ctx.fillStyle = 'rgba(10,6,16,0.3)';
      ctx.beginPath();
      ctx.ellipse(0, h - 1, w * 0.62, 3.5, 0, 0, TAU);
      ctx.fill();
    }

    // legs
    ctx.fillStyle = '#241d33';
    ctx.save();
    ctx.translate(-4, h - 14);
    ctx.rotate(swing * 0.7);
    ctx.fillRect(-3.5, 0, 6, 14);
    ctx.restore();
    ctx.save();
    ctx.translate(4, h - 14);
    ctx.rotate(-swing * 0.7);
    ctx.fillRect(-3.5, 0, 6, 14);
    ctx.restore();

    // cloak
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, h * 0.28 + bob);
    ctx.quadraticCurveTo(-w * 0.62, h * 0.78, -w * 0.4, h - 6);
    ctx.lineTo(w * 0.36, h - 6);
    ctx.quadraticCurveTo(w * 0.56, h * 0.66, w * 0.44, h * 0.26 + bob);
    ctx.quadraticCurveTo(0, h * 0.14 + bob, -w * 0.52, h * 0.28 + bob);
    ctx.closePath();
    ctx.fillStyle = '#2c2440';
    ctx.fill();
    ctx.strokeStyle = alpha('#0d0916', 0.9);
    ctx.lineWidth = 1;
    ctx.stroke();

    // warm rim light down the leading edge
    ctx.beginPath();
    ctx.moveTo(w * 0.44, h * 0.26 + bob);
    ctx.quadraticCurveTo(w * 0.56, h * 0.66, w * 0.36, h - 6);
    ctx.strokeStyle = alpha('#f0a15e', 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();

    // scarf
    const flutter = Math.sin(t * 7 + b.walk) * 3;
    ctx.beginPath();
    ctx.moveTo(-6, h * 0.2 + bob);
    ctx.quadraticCurveTo(-14, h * 0.24 + bob + flutter, -17, h * 0.34 + bob + flutter * 1.4);
    ctx.strokeStyle = '#e0663a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = alpha('#ffb27a', 0.5);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // head and hood
    const headY = h * 0.13 + bob;
    ctx.beginPath();
    ctx.arc(0, headY, 8.5, 0, TAU);
    ctx.fillStyle = '#241d33';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(1.5, headY + 1, 6.2, 0, TAU);
    ctx.fillStyle = '#141020';
    ctx.fill();
    ctx.fillStyle = '#ffe6a3';
    ctx.fillRect(1, headY + 0.5, 2.4, 2.4);
    ctx.fillRect(5, headY + 0.5, 2.4, 2.4);

    // pick, swung only while mining
    const mining = player.mine.progress > 0;
    ctx.save();
    ctx.translate(8, h * 0.3 + bob);
    ctx.rotate(mining ? -0.7 + Math.sin(t * 16) * 0.5 : 0.35);
    ctx.strokeStyle = '#6b5a4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(10, -10);
    ctx.stroke();
    ctx.strokeStyle = '#b9c0cc';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(5, -13);
    ctx.quadraticCurveTo(11, -11, 15, -5);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /* ---------------------------------------------------------------- HUD pieces */

  function drawHeart(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 16, size / 16);
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.bezierCurveTo(-9, -5, -14, 4, 0, 14);
    ctx.bezierCurveTo(14, 4, 9, -5, 0, 4);
    ctx.closePath();
    if (filled) {
      ctx.fillStyle = '#e8625c';
      ctx.fill();
      ctx.strokeStyle = alpha('#ffb3a0', 0.75);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,210,0.3)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGemIcon(x, y, r, glow = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = 'rgba(255,196,107,0.9)';
    ctx.shadowBlur = 10 * glow;
    ctx.fillStyle = '#ffc46b';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.78, -r * 0.1);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.78, -r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.32, -r * 0.15);
    ctx.lineTo(0, r * 0.25);
    ctx.lineTo(-r * 0.32, -r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBlockIcon(id, cx, cy, size) {
    const pal = PALETTE[id];
    const half = size / 2;
    ctx.fillStyle = pal.base[0];
    ctx.fillRect(cx - half, cy - half, size, size);
    if (id === GRASS) {
      ctx.fillStyle = PALETTE[DIRT].base[0];
      ctx.fillRect(cx - half, cy - half + size * 0.34, size, size * 0.66);
      ctx.fillStyle = pal.base[0];
      ctx.fillRect(cx - half, cy - half, size, size * 0.34);
    } else if (id === LEAVES) {
      ctx.fillStyle = pal.dark;
      ctx.beginPath();
      ctx.arc(cx - size * 0.16, cy - size * 0.1, size * 0.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = pal.light;
      ctx.beginPath();
      ctx.arc(cx + size * 0.18, cy + size * 0.14, size * 0.17, 0, TAU);
      ctx.fill();
    } else if (id === STONE) {
      ctx.fillStyle = pal.dark;
      ctx.fillRect(cx - size * 0.24, cy - size * 0.24, size * 0.16, size * 0.12);
      ctx.fillRect(cx + size * 0.08, cy + size * 0.16, size * 0.18, size * 0.1);
    } else if (id === WOOD) {
      ctx.fillStyle = pal.dark;
      ctx.fillRect(cx - size * 0.18, cy - half, size * 0.1, size);
      ctx.fillRect(cx + size * 0.1, cy - half, size * 0.1, size);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - half + 0.5, cy - half + 0.5, size - 1, size - 1);
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  function drawHud(game, t, mouse) {
    const { run, crumble, world, player } = game;
    ctx.save();

    // hearts and gems, top left
    panel(20, 18, 226, 88, 12, 'rgba(18,13,28,0.55)', 'rgba(255,214,170,0.16)');
    for (let i = 0; i < HEARTS; i += 1) drawHeart(44 + i * 28, 36, 21, i < run.hearts);
    drawGemIcon(42, 76, 9);
    text(`${run.gems}`, 58, 84, { size: 22, weight: '700', color: '#ffd9a0' });
    text(`/ ${GEMS_GOAL}`, 84, 84, { size: 15, color: 'rgba(255,214,170,0.7)' });
    text('SUN-GEMS', 42, 100, { size: 9, weight: '700', color: 'rgba(255,214,170,0.55)', spacing: '2px' });

    // score, top right
    panel(VIEW.width - 210, 18, 190, 52, 12, 'rgba(18,13,28,0.55)', 'rgba(255,214,170,0.16)');
    text('SCORE', VIEW.width - 194, 38, { size: 10, weight: '700', color: 'rgba(255,214,170,0.6)', spacing: '2px' });
    text(String(run.score), VIEW.width - 34, 56, { size: 24, weight: '700', color: '#ffe9c8', align: 'right' });

    // crumble meter, top centre
    const meterW = 330;
    const meterX = (VIEW.width - meterW) / 2;
    const ratio = 1 - Math.max(0, Math.min(1, crumble.state.nextIn / crumble.state.interval));
    const warn = crumble.state.warning;
    panel(meterX - 12, 18, meterW + 24, 62, 12, 'rgba(18,13,28,0.55)', warn ? 'rgba(255,120,90,0.7)' : 'rgba(255,214,170,0.16)');
    text('ISLE CRUMBLE', meterX, 38, { size: 10, weight: '700', color: warn ? '#ffb49a' : 'rgba(255,214,170,0.6)', spacing: '2px' });
    text(`RING ${Math.max(1, crumble.state.level + 1)}`, meterX + meterW, 38, {
      size: 10,
      weight: '700',
      color: 'rgba(255,214,170,0.6)',
      align: 'right',
      spacing: '1px',
    });
    panel(meterX, 46, meterW, 16, 8, 'rgba(255,255,255,0.07)', null);
    const fillW = Math.max(3, meterW * ratio);
    const grad = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
    grad.addColorStop(0, '#7ac0a8');
    grad.addColorStop(0.6, '#ffc46b');
    grad.addColorStop(1, '#ff6f4f');
    ctx.fillStyle = warn ? `rgba(255,120,80,${0.65 + 0.35 * Math.sin(t * 12)})` : grad;
    ctx.beginPath();
    ctx.roundRect(meterX, 46, fillW, 16, 8);
    ctx.fill();
    if (warn) {
      text('THE RIM IS GIVING WAY', VIEW.width / 2, 76, {
        size: 10,
        weight: '700',
        color: `rgba(255,180,150,${0.6 + 0.4 * Math.sin(t * 8)})`,
        align: 'center',
        spacing: '3px',
      });
    }

    // toast
    if (run.messageTime > 0 && run.message) {
      const a = Math.min(1, run.messageTime * 1.4);
      text(run.message, VIEW.width / 2, 152, { size: 17, weight: '600', color: alpha('#ffe9c8', a), align: 'center' });
    }

    // hotbar
    const slotSize = 62;
    const gap = 8;
    const barW = HOTBAR.length * slotSize + (HOTBAR.length - 1) * gap;
    const barX = (VIEW.width - barW) / 2;
    const barY = VIEW.height - slotSize - 22;
    for (let i = 0; i < HOTBAR.length; i += 1) {
      const id = HOTBAR[i];
      const x = barX + i * (slotSize + gap);
      const selected = run.slot === i;
      panel(x, barY - (selected ? 4 : 0), slotSize, slotSize, 10, selected ? 'rgba(64,44,52,0.92)' : 'rgba(18,13,28,0.72)', selected ? '#ffc46b' : 'rgba(255,214,170,0.18)');
      drawBlockIcon(id, x + slotSize / 2, barY - (selected ? 4 : 0) + slotSize / 2 - 3, 32);
      text(String(i + 1), x + 7, barY + 14 - (selected ? 4 : 0), { size: 10, weight: '700', color: 'rgba(255,236,200,0.55)' });
      text(String(run.carried[id] ?? 0), x + slotSize - 7, barY + slotSize - 8 - (selected ? 4 : 0), {
        size: 14,
        weight: '700',
        color: run.carried[id] > 0 ? '#ffe9c8' : 'rgba(255,190,170,0.5)',
        align: 'right',
      });
    }

    // controls hint
    text('A / D  move      SPACE  jump      LMB  mine      RMB  build      1-4  select', 22, VIEW.height - 24, {
      size: 11,
      weight: '600',
      color: 'rgba(255,226,196,0.5)',
      spacing: '0.4px',
    });
    text(game.audio.isMuted() ? 'M  sound off' : 'M  mute', VIEW.width - 22, VIEW.height - 24, {
      size: 11,
      weight: '600',
      color: 'rgba(255,226,196,0.4)',
      align: 'right',
    });

    // aim cursor
    drawCursor(game, mouse, t);
    ctx.restore();
  }

  function drawCursor(game, mouse, t) {
    const { world, player } = game;
    const cell = game.cellAt(mouse.x, mouse.y);
    const px = cell.x * TILE - game.camera.x;
    const py = cell.y * TILE - game.camera.y;
    const id = world.get(cell.x, cell.y);
    const reachable = player.reaches(cell.x, cell.y);
    const solid = id !== AIR;
    const ok = reachable && solid && id !== HEART;
    const placeOk = reachable && !solid && game.run.carried[HOTBAR[game.run.slot]] > 0;

    if (solid && reachable) {
      ctx.strokeStyle = ok ? 'rgba(255,236,200,0.85)' : 'rgba(255,150,120,0.7)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
    } else if (!solid && placeOk) {
      ctx.fillStyle = 'rgba(255,236,200,0.12)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,236,200,0.4)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = ok ? 'rgba(255,236,200,0.95)' : 'rgba(255,190,170,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 6 + Math.sin(t * 6) * 1.2, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mouse.x - 11, mouse.y);
    ctx.lineTo(mouse.x - 4, mouse.y);
    ctx.moveTo(mouse.x + 4, mouse.y);
    ctx.lineTo(mouse.x + 11, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 11);
    ctx.lineTo(mouse.x, mouse.y - 4);
    ctx.moveTo(mouse.x, mouse.y + 4);
    ctx.lineTo(mouse.x, mouse.y + 11);
    ctx.stroke();
  }

  /* ---------------------------------------------------------------- screens */

  function drawTitle(game, t) {
    ctx.save();
    const veil = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    veil.addColorStop(0, 'rgba(9,6,16,0.74)');
    veil.addColorStop(0.5, 'rgba(9,6,16,0.3)');
    veil.addColorStop(1, 'rgba(9,6,16,0.72)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    text('A DUSK ISLAND SANDBOX', VIEW.width / 2, 92, {
      size: 12,
      weight: '700',
      color: 'rgba(255,196,140,0.8)',
      align: 'center',
      spacing: '6px',
    });

    const titleGlow = ctx.createLinearGradient(0, 118, 0, 214);
    titleGlow.addColorStop(0, '#ffe9c8');
    titleGlow.addColorStop(0.55, '#ffc98a');
    titleGlow.addColorStop(1, '#e87b52');
    ctx.save();
    ctx.shadowColor = 'rgba(255,140,80,0.45)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = titleGlow;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.letterSpacing = '10px';
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('CRUMBLE ISLE', VIEW.width / 2, 200);
    ctx.restore();

    text('The Heartstone holds a broken island in the last light — and the rim is already falling.', VIEW.width / 2, 244, {
      size: 16,
      color: 'rgba(255,232,208,0.78)',
      align: 'center',
    });
    text(`Dig ${GEMS_GOAL} sun-gems out of the stone and keep your footing before the isle is gone.`, VIEW.width / 2, 272, {
      size: 15,
      weight: '600',
      color: 'rgba(255,208,150,0.85)',
      align: 'center',
    });

    const boxW = 620;
    const boxX = (VIEW.width - boxW) / 2;
    panel(boxX, 306, boxW, 200, 18, 'rgba(18,12,26,0.68)', 'rgba(255,206,160,0.2)');
    const rows = [
      ['A  D', 'walk the isle'],
      ['SPACE', 'jump'],
      ['LEFT MOUSE', 'mine the tile under the cursor'],
      ['RIGHT MOUSE', 'place the selected block'],
      ['1 - 4  /  WHEEL', 'choose a block'],
    ];
    rows.forEach(([key, what], i) => {
      const y = 342 + i * 32;
      ctx.strokeStyle = 'rgba(255,206,160,0.3)';
      ctx.fillStyle = 'rgba(255,236,208,0.1)';
      ctx.beginPath();
      ctx.roundRect(boxX + 42, y - 15, 168, 24, 6);
      ctx.fill();
      ctx.stroke();
      text(key, boxX + 50, y + 2, { size: 11, weight: '700', color: '#ffd9a0', spacing: '1px' });
      text(what, boxX + 232, y + 2, { size: 13, color: 'rgba(255,236,212,0.85)' });
    });

    text('MINING UNDER A CHUNK DROPS IT  ·  PLACED BLOCKS ARE SCAFFOLDING', VIEW.width / 2, 546, {
      size: 10,
      weight: '700',
      color: 'rgba(255,180,140,0.65)',
      align: 'center',
      spacing: '2.5px',
    });

    const pulse = 0.55 + 0.45 * Math.sin(t * 3);
    panel(VIEW.width / 2 - 168, 588, 336, 46, 23, `rgba(255,196,107,${0.14 + 0.1 * pulse})`, `rgba(255,214,170,${0.4 + 0.4 * pulse})`);
    text('CLICK OR PRESS ENTER', VIEW.width / 2, 617, {
      size: 15,
      weight: '700',
      color: `rgba(255,236,205,${0.7 + 0.3 * pulse})`,
      align: 'center',
      spacing: '3px',
    });

    text('a game about holding an island together', VIEW.width / 2, 676, {
      size: 11,
      color: 'rgba(255,214,170,0.4)',
      align: 'center',
      spacing: '1px',
    });
    ctx.restore();
  }

  function drawEnd(game, t) {
    const { run } = game;
    const won = run.mode === 'won';
    ctx.save();
    ctx.fillStyle = won ? 'rgba(10,7,16,0.55)' : 'rgba(8,5,12,0.68)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const panelW = 600;
    const panelH = 404;
    const panelX = (VIEW.width - panelW) / 2;
    const panelY = (VIEW.height - panelH) / 2 - 10;
    panel(panelX, panelY, panelW, panelH, 20, 'rgba(20,14,30,0.94)', won ? 'rgba(255,205,140,0.5)' : 'rgba(255,120,110,0.4)');

    const accent = won ? '#ffd08a' : '#ff9b8a';
    text(won ? 'THE ISLE HELD' : 'THE ISLE IS GONE', VIEW.width / 2, panelY + 92, {
      size: 52,
      weight: '800',
      color: accent,
      align: 'center',
      spacing: '4px',
    });
    text(
      won ? 'Eight sun-gems, and you were still standing when the last ring fell.' : 'The void took the last of your hearts.',
      VIEW.width / 2,
      panelY + 128,
      { size: 15, color: 'rgba(255,236,212,0.72)', align: 'center' },
    );

    if (won) {
      drawGemIcon(panelX + panelW / 2 - 18, panelY + 172, 13, 1);
    }
    const rows = won
      ? [
          ['SUN-GEMS', `${run.gems} / ${GEMS_GOAL}`],
          ['TIME', formatTime(run.time)],
          ['BLOCKS PLACED', String(run.placed)],
          ['TIME BONUS', `+${run.bonus}`],
        ]
      : [
          ['SUN-GEMS', `${run.gems} / ${GEMS_GOAL}`],
          ['TIME', formatTime(run.time)],
          ['BLOCKS PLACED', String(run.placed)],
          ['HEARTS', '0 / ' + HEARTS],
        ];
    rows.forEach(([label, value], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = panelX + 74 + col * 268;
      const y = panelY + 206 + row * 46;
      text(label, x, y, { size: 10, weight: '700', color: 'rgba(255,214,170,0.55)', spacing: '2px' });
      text(value, x, y + 24, { size: 21, weight: '700', color: '#ffeacb' });
    });

    panel(panelX + 74, panelY + 272, panelW - 148, 46, 12, 'rgba(255,196,107,0.1)', 'rgba(255,196,107,0.25)');
    text('FINAL SCORE', panelX + 92, panelY + 301, { size: 11, weight: '700', color: 'rgba(255,214,170,0.6)', spacing: '2px' });
    text(String(run.score), panelX + panelW - 92, panelY + 306, { size: 28, weight: '800', color: accent, align: 'right' });

    const pulse = 0.55 + 0.45 * Math.sin(t * 3);
    text('PRESS R OR CLICK TO DIVE AGAIN', VIEW.width / 2, panelY + panelH - 24, {
      size: 13,
      weight: '700',
      color: `rgba(255,236,205,${0.6 + 0.4 * pulse})`,
      align: 'center',
      spacing: '2px',
    });
    ctx.restore();
  }

  /* ---------------------------------------------------------------- the frame */

  function draw(game, mouse, time) {
    const t = time ?? 0;
    const { camera, crumble, run } = game;
    const shake = (crumble?.state?.shake ?? 0) * 9;
    const shakeX = shake > 0.01 ? Math.sin(t * 71) * shake : 0;
    const shakeY = shake > 0.01 ? Math.cos(t * 59) * shake * 0.7 : 0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawSky(t, camera.x);
    drawWorld(game, t, shakeX, shakeY, run.mode === 'title' ? 0.62 : 1);

    if (run.mode === 'title') {
      drawTitle(game, t);
      return;
    }

    ctx.save();
    if (run.flash > 0) {
      ctx.fillStyle = `rgba(255,90,80,${0.22 * run.flash})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    // dusk vignette
    const vignette = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 320, VIEW.width / 2, VIEW.height / 2, 820);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(8,5,14,0.55)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.restore();

    drawHud(game, t, mouse);
    if (run.mode === 'won' || run.mode === 'lost') drawEnd(game, t);
  }

  return { draw };
}
