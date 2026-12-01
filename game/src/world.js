// The game's rules and state, with no drawing and no browser in it: the
// ember moth, the embers it collects, the wisps that hunt it, the combo
// chain, the spark burst, the nights and the score. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens or sound.

import { COMBO, EMBER, FIELD, LIVES, MOTH, NEAR_MISS, NIGHTS, NIGHT_SECONDS, INTERMISSION, SPARK, WISP } from './config.js';
import { createWisps, updateWisps, wispCountForNight } from './enemies.js';
import { range } from './random.js';

export const EVENT_EMBER = 1;
export const EVENT_GOLDEN = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_NIGHT = 16;
export const EVENT_NEARMISS = 32;
export const EVENT_BURST = 64;
export const EVENT_WIN = 128;

const DEATH_REASONS = [
  'Caught in the wisp’s gaze!',
  'A wisp brushed your wing!',
  'The dark caught your light!',
];

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createWorld(random) {
  const moth = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    vx: 0,
    vy: 0,
    dashTime: 0,
    dashCooldown: 0,
    dashX: 0,
    dashY: 0,
    invulnerable: 0,
    flap: 0,
  };
  const state = {
    moth,
    embers: [],
    wisps: [],
    fireflies: [],
    floating: [],
    score: 0,
    lives: LIVES,
    night: 1,
    nightTime: 0,
    intermission: 0,
    combo: 0,
    comboTimer: 0,
    comboBest: 0,
    embersCollected: 0,
    goldenCollected: 0,
    nearMisses: 0,
    sparksUsed: 0,
    sparkCharges: SPARK.charges,
    sparkProgress: 0,
    deathReason: '',
    deathFlash: 0,
    won: false,
    emberTimer: 0,
    elapsed: 0,
  };

  function spawnEmber(golden) {
    if (state.embers.length >= EMBER.maxAlive) return;
    const margin = 70;
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = range(random, margin, FIELD.width - margin);
      y = range(random, 90, FIELD.height - 70);
      tries += 1;
    } while (tries < 8 && state.wisps.some((w) => Math.hypot(w.x - x, w.y - y) < 70 && !golden));
    state.embers.push({
      x,
      y,
      golden: Boolean(golden),
      radius: EMBER.radius,
      phase: random() * Math.PI * 2,
      bob: range(random, 8, 18),
    });
  }

  function spawnFireflies() {
    state.fireflies = [];
    for (let i = 0; i < 26; i += 1) {
      state.fireflies.push({
        x: random() * FIELD.width,
        y: range(random, 60, FIELD.height - 40),
        phase: random() * Math.PI * 2,
        speed: range(random, 6, 18),
      });
    }
  }

  function reset() {
    moth.x = FIELD.width / 2;
    moth.y = FIELD.height - 160;
    moth.vx = 0;
    moth.vy = 0;
    moth.dashTime = 0;
    moth.dashCooldown = 0;
    moth.invulnerable = 0;
    state.embers = [];
    state.floating = [];
    state.score = 0;
    state.lives = LIVES;
    state.night = 1;
    state.nightTime = 0;
    state.intermission = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.comboBest = 0;
    state.embersCollected = 0;
    state.goldenCollected = 0;
    state.nearMisses = 0;
    state.sparksUsed = 0;
    state.sparkCharges = SPARK.charges;
    state.sparkProgress = 0;
    state.deathReason = '';
    state.deathFlash = 0;
    state.won = false;
    state.emberTimer = 0.4;
    state.elapsed = 0;
    state.wisps = createWisps(random, 1);
    spawnFireflies();
    for (let i = 0; i < 6; i += 1) spawnEmber(false);
    spawnEmber(true);
  }

  function addFloating(x, y, text, color) {
    state.floating.push({ x, y, text, color, life: 1.1 });
  }

  function collectEmber(ember) {
    state.embersCollected += 1;
    state.combo = Math.min(COMBO.max, state.combo + 1);
    state.comboTimer = COMBO.window;
    state.comboBest = Math.max(state.comboBest, state.combo);
    const base = ember.golden ? EMBER.goldenPoints : EMBER.points;
    const gained = base * state.combo;
    state.score += gained;
    if (ember.golden) state.goldenCollected += 1;
    addFloating(ember.x, ember.y - 18, `+${gained}`, ember.golden ? '#ff9d2e' : '#ffcf3f');
    state.sparkProgress += 1;
    if (state.sparkProgress >= SPARK.rechargeEmbers && state.sparkCharges < SPARK.maxCharges) {
      state.sparkCharges += 1;
      state.sparkProgress = 0;
      addFloating(moth.x, moth.y - 30, 'Spark +1', '#7be3a8');
    }
    return ember.golden ? EVENT_GOLDEN : EVENT_EMBER;
  }

  /**
   * One fixed step. `move` is the normalised steering vector, `mouse` the
   * cursor in field coordinates. With `harmless` set (the title screen's
   * backdrop) things drift but nothing scores and nothing can hurt the moth.
   */
  function step(dt, move, mouse, wantDash, wantBurst, harmless) {
    let events = 0;
    state.elapsed += dt;
    moth.flap += dt * 14;
    if (moth.invulnerable > 0) moth.invulnerable = Math.max(0, moth.invulnerable - dt);
    if (moth.dashCooldown > 0) moth.dashCooldown = Math.max(0, moth.dashCooldown - dt);
    if (state.deathFlash > 0) state.deathFlash = Math.max(0, state.deathFlash - dt);
    for (const f of state.floating) {
      f.y -= 34 * dt;
      f.life -= dt;
    }
    state.floating = state.floating.filter((f) => f.life > 0);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    for (const f of state.fireflies) {
      f.phase += dt * f.speed * 0.1;
      f.x += Math.sin(f.phase) * 12 * dt;
      f.y += Math.cos(f.phase * 0.7) * 8 * dt;
    }

    // --- the moth moves ---
    if (wantDash && moth.dashCooldown === 0 && moth.dashTime === 0) {
      const dx = mouse.x - moth.x;
      const dy = mouse.y - moth.y;
      const len = Math.hypot(dx, dy);
      if (len > 8) {
        moth.dashX = dx / len;
        moth.dashY = dy / len;
      } else {
        moth.dashX = move.x;
        moth.dashY = move.y;
      }
      moth.dashTime = MOTH.dashTime;
      moth.dashCooldown = MOTH.dashCooldown;
      moth.invulnerable = Math.max(moth.invulnerable, 0.25);
    }
    if (moth.dashTime > 0) {
      moth.dashTime -= dt;
      moth.vx = moth.dashX * MOTH.dashSpeed;
      moth.vy = moth.dashY * MOTH.dashSpeed;
    } else {
      moth.vx += move.x * MOTH.accel * dt;
      moth.vy += move.y * MOTH.accel * dt;
      const speed = Math.hypot(moth.vx, moth.vy);
      const max = MOTH.speed;
      if (speed > max) {
        moth.vx = (moth.vx / speed) * max;
        moth.vy = (moth.vy / speed) * max;
      }
      moth.vx *= Math.max(0, 1 - 4 * dt);
      moth.vy *= Math.max(0, 1 - 4 * dt);
    }
    moth.x = Math.max(MOTH.radius, Math.min(FIELD.width - MOTH.radius, moth.x + moth.vx * dt));
    moth.y = Math.max(64 + MOTH.radius, Math.min(FIELD.height - 40 - MOTH.radius, moth.y + moth.vy * dt));

    // --- spark burst: stuns every wisp in range ---
    if (wantBurst && !harmless && state.sparkCharges > 0) {
      state.sparkCharges -= 1;
      state.sparksUsed += 1;
      let stunned = 0;
      for (const wisp of state.wisps) {
        if (dist(wisp, moth) < SPARK.radius + wisp.radius) {
          wisp.stunTimer = WISP.stunTime;
          wisp.state = 'stunned';
          stunned += 1;
        }
      }
      addFloating(moth.x, moth.y - 34, stunned > 0 ? 'SPARK BURST!' : 'SPARK!', '#7be3a8');
      events |= EVENT_BURST;
    }

    // --- embers drift and spawn ---
    state.emberTimer -= dt;
    if (state.emberTimer <= 0) {
      spawnEmber(random() < 0.14);
      state.emberTimer = EMBER.spawnInterval * (0.8 + random() * 0.5);
    }
    for (const ember of state.embers) ember.phase += dt * 2;

    // --- wisps patrol and hunt ---
    if (state.intermission > 0) {
      state.intermission -= dt;
    } else {
      updateWisps(state.wisps, moth, dt, state.night);
      if (!harmless) {
        state.nightTime += dt;
        if (state.nightTime >= NIGHT_SECONDS) {
          state.nightTime = 0;
          if (state.night >= NIGHTS) {
            state.won = true;
            events |= EVENT_WIN;
          } else {
            state.night += 1;
            state.intermission = INTERMISSION;
            const want = wispCountForNight(state.night);
            if (want > state.wisps.length) {
              const fresh = createWisps(random, state.night);
              state.wisps = fresh;
            }
            events |= EVENT_NIGHT;
          }
        }
      }
    }

    if (harmless) return events;

    // --- pickups ---
    for (let i = state.embers.length - 1; i >= 0; i -= 1) {
      const ember = state.embers[i];
      if (dist(ember, moth) < ember.radius + MOTH.radius) {
        state.embers.splice(i, 1);
        events |= collectEmber(ember);
      }
    }

    // --- wisps: touch hurts, a close shave pays ---
    for (const wisp of state.wisps) {
      const d = dist(wisp, moth);
      if (d < wisp.radius + MOTH.radius - WISP.touchExtra) {
        if (moth.invulnerable === 0 && wisp.state !== 'stunned') {
          state.lives -= 1;
          moth.invulnerable = MOTH.invulnerable;
          state.combo = 0;
          state.comboTimer = 0;
          state.deathReason = DEATH_REASONS[Math.floor(random() * DEATH_REASONS.length)];
          state.deathFlash = 1.4;
          addFloating(moth.x, moth.y - 30, state.deathReason, '#ff5d7a');
          events |= EVENT_HIT;
          if (state.lives <= 0) {
            events |= EVENT_OVER;
            break;
          }
        }
      } else if (d < NEAR_MISS.radius + MOTH.radius && moth.invulnerable === 0 && !wisp.counted) {
        wisp.counted = true;
        state.nearMisses += 1;
        state.score += NEAR_MISS.points;
        state.comboTimer = COMBO.window;
        addFloating(moth.x, moth.y - 30, `NEAR MISS +${NEAR_MISS.points}`, '#7be3a8');
        events |= EVENT_NEARMISS;
      } else if (d > NEAR_MISS.radius + MOTH.radius + 30) {
        wisp.counted = false;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
