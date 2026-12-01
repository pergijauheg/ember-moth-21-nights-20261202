// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. A night
// garden: gradient sky, moon, lantern posts, glowing embers, shadow wisps
// with visible vision cones, and the ember moth with flapping wings.

import { COMBO, FIELD, FONT, LIVES, NIGHTS, NIGHT_SECONDS, PALETTE, SPARK } from './config.js';
import { WISP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 660, top: 150, line: 34, bottom: 78 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const nightLabel = cachedLabel('NIGHT ');
  const finalLabel = cachedLabel('FINAL SCORE  ');
  const bestLabel = cachedLabel('BEST  ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    // Baseline is set by the caller (drawHud uses 'top', panels 'alphabetic').
    context.fillText(value, x, y);
  }

  function drawHeart(x, y, size, filled) {
    context.save();
    context.translate(x, y);
    context.scale(size / 20, size / 20);
    context.beginPath();
    context.moveTo(0, 6);
    context.bezierCurveTo(-11, -4, -6, -12, 0, -6);
    context.bezierCurveTo(6, -12, 11, -4, 0, 6);
    context.closePath();
    context.fillStyle = filled ? '#ff5d7a' : 'rgba(255,93,122,0.22)';
    context.fill();
    context.restore();
  }

  function drawGarden(state) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Moon.
    context.fillStyle = '#f7ead0';
    context.beginPath();
    context.arc(1120, 96, 44, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(247, 234, 208, 0.18)';
    context.beginPath();
    context.arc(1120, 96, 62, 0, Math.PI * 2);
    context.fill();
    // Stars.
    context.fillStyle = 'rgba(244, 239, 226, 0.7)';
    for (let i = 0; i < 40; i += 1) {
      const sx = (i * 331) % FIELD.width;
      const sy = (i * 173) % 260 + 20;
      context.fillRect(sx, sy, 2, 2);
    }
    // Ground and bushes.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.height - 56, FIELD.width, 56);
    context.fillStyle = PALETTE.bush;
    for (let i = 0; i < 7; i += 1) {
      const bx = 40 + i * 185;
      context.beginPath();
      context.arc(bx, FIELD.height - 56, 52, Math.PI, 0);
      context.fill();
    }
    // Lantern posts.
    for (const lx of [90, 640, 1190]) {
      context.fillStyle = '#2a2f45';
      context.fillRect(lx - 3, FIELD.height - 150, 6, 100);
      context.fillStyle = PALETTE.lantern;
      context.beginPath();
      context.arc(lx, FIELD.height - 156, 12, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(242, 201, 76, 0.16)';
      context.beginPath();
      context.arc(lx, FIELD.height - 156, 34, 0, Math.PI * 2);
      context.fill();
    }
    // Fireflies.
    for (const f of state.fireflies) {
      const glow = 0.35 + 0.35 * Math.sin(f.phase);
      context.fillStyle = `rgba(184, 255, 158, ${glow.toFixed(2)})`;
      context.beginPath();
      context.arc(f.x, f.y, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawEmber(ember) {
    const bobY = ember.y + Math.sin(ember.phase) * 3;
    const glowR = ember.golden ? 30 : 22;
    const color = ember.golden ? PALETTE.emberGolden : PALETTE.ember;
    const glow = context.createRadialGradient(ember.x, bobY, 2, ember.x, bobY, glowR);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(255, 207, 63, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(ember.x, bobY, glowR, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = color;
    context.beginPath();
    context.arc(ember.x, bobY, ember.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff7d6';
    context.beginPath();
    context.arc(ember.x - 3, bobY - 3, 4, 0, Math.PI * 2);
    context.fill();
    if (ember.golden) {
      context.strokeStyle = '#fff7d6';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(ember.x, bobY, ember.radius + 5, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawWisp(wisp) {
    const alerted = wisp.state === 'chase';
    const stunned = wisp.state === 'stunned';
    // Vision cone: the readable tell — never enter the yellow wedge.
    if (!stunned) {
      context.fillStyle = alerted ? PALETTE.coneAlert : PALETTE.cone;
      context.beginPath();
      context.moveTo(wisp.x, wisp.y);
      context.arc(wisp.x, wisp.y, WISP.visionRange, wisp.angle - WISP.visionHalfAngle, wisp.angle + WISP.visionHalfAngle);
      context.closePath();
      context.fill();
    }
    // Body: a dark puff with a glowing core.
    context.fillStyle = stunned ? '#4a4468' : alerted ? PALETTE.wispChase : PALETTE.wisp;
    context.beginPath();
    context.arc(wisp.x, wisp.y, wisp.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(20, 12, 48, 0.85)';
    context.beginPath();
    context.arc(wisp.x, wisp.y, wisp.radius - 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = stunned ? '#8b93a3' : PALETTE.wispCore;
    context.beginPath();
    context.arc(wisp.x - 5, wisp.y - 3, 3.5, 0, Math.PI * 2);
    context.arc(wisp.x + 5, wisp.y - 3, 3.5, 0, Math.PI * 2);
    context.fill();
    if (alerted) {
      context.textBaseline = 'alphabetic';
      text('!', wisp.x, wisp.y - wisp.radius - 8, 26, PALETTE.wispChase, 'center');
    }
    if (stunned) {
      context.textBaseline = 'alphabetic';
      text('~ ~', wisp.x, wisp.y - wisp.radius - 8, 20, PALETTE.muted, 'center');
    }
  }

  function drawMoth(moth) {
    const blink = moth.invulnerable > 0 && Math.floor(moth.invulnerable * 10) % 2 === 0;
    if (blink) return;
    const flap = Math.sin(moth.flap) * 0.5;
    const glow = context.createRadialGradient(moth.x, moth.y, 4, moth.x, moth.y, 46);
    glow.addColorStop(0, 'rgba(255, 179, 71, 0.5)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(moth.x, moth.y, 46, 0, Math.PI * 2);
    context.fill();
    // Wings.
    context.fillStyle = PALETTE.mothWing;
    for (const side of [-1, 1]) {
      context.save();
      context.translate(moth.x, moth.y);
      context.rotate(side * (0.5 + flap * 0.45));
      context.beginPath();
      context.ellipse(side * 16, -6, 17, 10, side * 0.5, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Body.
    context.fillStyle = PALETTE.mothBody;
    context.beginPath();
    context.ellipse(moth.x, moth.y, 9, 15, 0, 0, Math.PI * 2);
    context.fill();
    // Antennae.
    context.strokeStyle = PALETTE.mothBody;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(moth.x - 4, moth.y - 13);
    context.quadraticCurveTo(moth.x - 10, moth.y - 24, moth.x - 14, moth.y - 26);
    context.moveTo(moth.x + 4, moth.y - 13);
    context.quadraticCurveTo(moth.x + 10, moth.y - 24, moth.x + 14, moth.y - 26);
    context.stroke();
    // Dash cooldown ring.
    if (moth.dashCooldown > 0) {
      context.strokeStyle = 'rgba(244, 239, 226, 0.5)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(moth.x, moth.y, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - moth.dashCooldown / 1.1));
      context.stroke();
    }
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Left: night + progress.
    text(nightLabel(state.night), 24, 18, 26, PALETTE.text, 'left');
    text(` / ${NIGHTS}`, 24 + context.measureText(nightLabel(state.night)).width, 18, 26, PALETTE.muted, 'left');
    const progress = state.nightTime / NIGHT_SECONDS;
    context.fillStyle = 'rgba(244, 239, 226, 0.18)';
    context.fillRect(24, 52, 150, 8);
    context.fillStyle = PALETTE.lantern;
    context.fillRect(24, 52, 150 * Math.min(1, progress), 8);
    // Centre: score + combo.
    text(scoreLabel(state.score), FIELD.width / 2, 14, 36, PALETTE.text, 'center');
    if (state.combo > 1) {
      const comboText = `COMBO x${state.combo}`;
      text(comboText, FIELD.width / 2, 56, 22, '#ffcf3f', 'center');
      context.fillStyle = 'rgba(255, 207, 63, 0.35)';
      context.fillRect(FIELD.width / 2 - 50, 82, 100 * (state.comboTimer / COMBO.window), 5);
    }
    // Right: lives as hearts + spark charges.
    const heartSize = 22;
    const gap = 8;
    const total = LIVES * (heartSize + gap);
    const startX = FIELD.width - 24 - total;
    text('LIVES', startX - 14, 20, 24, PALETTE.text, 'right');
    for (let i = 0; i < LIVES; i += 1) {
      drawHeart(startX + i * (heartSize + gap) + heartSize / 2, 30, heartSize, i < state.lives);
    }
    text(`SPARK ${'●'.repeat(state.sparkCharges)}${'○'.repeat(SPARK.maxCharges - state.sparkCharges)}`, FIELD.width - 24, 56, 20, '#7be3a8', 'right');
    // Death reason banner, right under the HUD.
    if (state.deathFlash > 0) {
      context.globalAlpha = Math.min(1, state.deathFlash);
      text(state.deathReason, FIELD.width / 2, 104, 26, PALETTE.danger, 'center');
      context.globalAlpha = 1;
    }
    // Intermission banner.
    if (state.intermission > 0) {
      text(`NIGHT ${state.night}`, FIELD.width / 2, 300, 64, PALETTE.lantern, 'center');
      text(state.night === 1 ? 'Collect embers. Dodge the wisps.' : 'More wisps join the patrol…', FIELD.width / 2, 350, 24, PALETTE.text, 'center');
    }
  }

  function drawFloating(state) {
    context.textBaseline = 'alphabetic';
    for (const f of state.floating) {
      context.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x, f.y, 22, f.color, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(7, 10, 24, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, accent || PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, index === 0 ? PALETTE.text : PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.lantern, 'center');
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGarden(state);
    for (const ember of state.embers) drawEmber(ember);
    for (const wisp of state.wisps) drawWisp(wisp);
    drawMoth(state.moth);
    drawFloating(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBER MOTH', [
        '21 Nights — collect embers, dodge the shadow wisps.',
        'WASD / Arrows to fly · Click or Shift to dash at the mouse',
        'Space for a Spark Burst (stuns wisps) · P to pause',
        'Golden embers near wisps pay 5x · Near misses pay +25',
        'Stay out of the yellow vision cones — they chase!',
        best > 0 ? bestLabel(best) : 'Survive all 21 nights to greet the dawn.',
      ], 'Press Space or click to start', PALETTE.lantern);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The wisps will wait for you.'], 'Press P to keep flying', null);
    } else if (screen === SCREEN_OVER) {
      drawPanel('GAME OVER', [
        finalLabel(state.score),
        bestLabel(best),
        `You reached Night ${state.night} of ${NIGHTS} · ${state.embersCollected} embers · Best combo x${state.comboBest}`,
        state.deathReason,
      ], 'Press R or click to fly again', PALETTE.danger);
    } else if (screen === SCREEN_WIN) {
      drawPanel('DAWN BREAKS', [
        finalLabel(state.score),
        bestLabel(best),
        `You survived all ${NIGHTS} nights! · ${state.embersCollected} embers · ${state.nearMisses} near misses`,
        'The garden is yours, little moth.',
      ], 'Press R or click to fly again', PALETTE.good);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
