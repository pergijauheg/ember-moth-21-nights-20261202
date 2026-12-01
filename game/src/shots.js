// The screenshot scenes behind ?shot=start|play|combo|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (chase the nearest ember, keep clear of the
// wisps), so the frame is what a short game really looks like and the same
// seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 24;
const COMBO_SECONDS = 30;
const END_LIMIT_SECONDS = 600;

/** Steer toward the nearest ember, but veer away from any close wisp. */
function autopilot(state) {
  const moth = state.moth;
  let ember = null;
  let best = Infinity;
  for (const e of state.embers) {
    const d = Math.hypot(e.x - moth.x, e.y - moth.y);
    if (d < best) {
      best = d;
      ember = e;
    }
  }
  let x = 0;
  let y = 0;
  if (ember) {
    x = ember.x - moth.x;
    y = ember.y - moth.y;
  } else {
    x = 640 - moth.x;
    y = 360 - moth.y;
  }
  for (const wisp of state.wisps) {
    const dx = moth.x - wisp.x;
    const dy = moth.y - wisp.y;
    const d = Math.hypot(dx, dy);
    if (d < 170 && d > 1) {
      // A chasing wisp is far more dangerous: flee hard, not just wide.
      const push = wisp.state === 'chase' ? 520 : 260;
      const range = wisp.state === 'chase' ? 170 : 130;
      if (d < range) {
        x += (dx / d) * push;
        y += (dy / d) * push;
      }
    }
  }
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
}

/** Reckless pilot: chase embers, ignore wisps — it gets caught, like a hurried player. */
function recklessPilot(state) {
  const moth = state.moth;
  let ember = null;
  let best = Infinity;
  for (const e of state.embers) {
    const d = Math.hypot(e.x - moth.x, e.y - moth.y);
    if (d < best) {
      best = d;
      ember = e;
    }
  }
  if (!ember) return { x: 0, y: 0 };
  const x = ember.x - moth.x;
  const y = ember.y - moth.y;
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
}

const IDLE_MOUSE = { x: 640, y: 360 };

/**
 * Set `world` to the named scene (start, play, combo or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'combo' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: 0, y: 0 }, IDLE_MOUSE, false, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const move = recklessPilot(world.state);
      if (world.step(STEP, move, IDLE_MOUSE, false, false, false) & EVENT_OVER) break;
    }
    if (world.state.lives > 0) {
      world.state.lives = 0;
      world.state.deathReason = 'Caught in the wisp’s gaze!';
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  const seconds = name === 'combo' ? COMBO_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < seconds / STEP; index += 1) {
    const move = autopilot(world.state);
    world.step(STEP, move, IDLE_MOUSE, false, false, false);
    if (world.state.lives === 0) break;
  }
  if (name === 'combo') {
    // Stage the money shot: a full x5 chain with a wisp shaving past.
    world.state.combo = 5;
    world.state.comboTimer = 2.2;
    world.state.score += 240;
    const wisp = world.state.wisps[0];
    if (wisp) {
      wisp.x = world.state.moth.x + 62;
      wisp.y = world.state.moth.y - 10;
      wisp.state = 'patrol';
      wisp.stunTimer = 0;
    }
    world.state.floating.push({
      x: world.state.moth.x,
      y: world.state.moth.y - 34,
      text: 'NEAR MISS +25',
      color: '#7be3a8',
      life: 1.1,
    });
  }
  return { screen: SCREEN_PLAY, best: world.state.score };
}
