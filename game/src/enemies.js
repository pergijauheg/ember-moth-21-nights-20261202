// Shadow wisps: the game's learnable threat. Each wisp patrols a fixed
// loop of waypoints, so its route can be memorised, and it watches a visible
// vision cone in the direction it moves. Step into the cone and it chases
// you; stay out of the cone and it never notices you.

import { FIELD, WISP } from './config.js';
import { range } from './random.js';

/** How many wisps patrol on a given night (1 on night 1, up to 6). */
export function wispCountForNight(night) {
  return Math.min(6, 1 + Math.floor((night - 1) / 3));
}

function loopWaypoints(random, index, count) {
  const margin = 120;
  const cols = Math.ceil(Math.sqrt(count));
  const cellW = (FIELD.width - margin * 2) / cols;
  const cellH = (FIELD.height - 220) / Math.ceil(count / cols);
  const col = index % cols;
  const row = Math.floor(index / cols);
  const cx = margin + col * cellW + cellW / 2;
  const cy = 120 + row * cellH + cellH / 2;
  const rx = cellW / 2 - 30;
  const ry = cellH / 2 - 30;
  const points = [];
  const corners = 4;
  for (let i = 0; i < corners; i += 1) {
    const a = (i / corners) * Math.PI * 2 + range(random, -0.3, 0.3);
    points.push({
      x: Math.max(60, Math.min(FIELD.width - 60, cx + Math.cos(a) * rx)),
      y: Math.max(90, Math.min(FIELD.height - 90, cy + Math.sin(a) * ry)),
    });
  }
  return points;
}

export function createWisps(random, night) {
  const count = wispCountForNight(night);
  const wisps = [];
  for (let i = 0; i < count; i += 1) {
    const waypoints = loopWaypoints(random, i, count);
    const start = waypoints[0];
    wisps.push({
      x: start.x,
      y: start.y,
      waypoints,
      wpIndex: 1 % waypoints.length,
      angle: 0,
      speed: WISP.patrolSpeed + WISP.speedPerNight * (night - 1),
      state: 'patrol',
      chaseTimer: 0,
      stunTimer: 0,
      radius: WISP.radius,
      seen: false,
    });
  }
  return wisps;
}

/** True when the moth is inside the wisp's vision cone. */
export function wispSeesMoth(wisp, moth) {
  const dx = moth.x - wisp.x;
  const dy = moth.y - wisp.y;
  const dist = Math.hypot(dx, dy);
  if (dist > WISP.visionRange || dist < 1) return dist < 1;
  const toMoth = Math.atan2(dy, dx);
  let diff = toMoth - wisp.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) < WISP.visionHalfAngle;
}

/** Move every wisp one step; a wisp that spots the moth gives chase. */
export function updateWisps(wisps, moth, dt, night) {
  for (const wisp of wisps) {
    if (wisp.stunTimer > 0) {
      wisp.stunTimer = Math.max(0, wisp.stunTimer - dt);
      wisp.state = 'stunned';
      continue;
    }
    if (wisp.state === 'chase') {
      wisp.chaseTimer -= dt;
      const dx = moth.x - wisp.x;
      const dy = moth.y - wisp.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = WISP.chaseSpeed + WISP.speedPerNight * (night - 1) * 2;
      wisp.x += (dx / dist) * speed * dt;
      wisp.y += (dy / dist) * speed * dt;
      wisp.angle = Math.atan2(dy, dx);
      if (wisp.chaseTimer <= 0) wisp.state = 'patrol';
      continue;
    }
    const target = wisp.waypoints[wisp.wpIndex];
    const dx = target.x - wisp.x;
    const dy = target.y - wisp.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) {
      wisp.wpIndex = (wisp.wpIndex + 1) % wisp.waypoints.length;
      continue;
    }
    wisp.x += (dx / dist) * wisp.speed * dt;
    wisp.y += (dy / dist) * wisp.speed * dt;
    wisp.angle = Math.atan2(dy, dx);
    if (wispSeesMoth(wisp, moth)) {
      wisp.state = 'chase';
      wisp.chaseTimer = WISP.chaseTime;
      wisp.seen = true;
    }
  }
}
