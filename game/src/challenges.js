// Tumbleworks — the goals beyond free play: three challenges with a hold timer
// each, so a build has to survive, not just exist for one frame.
// One clear job: watch the world and say when a challenge is done.

import { CHALLENGES, GAP, HIGHRISE_LINE, PAD, WORLD } from './config.js';

const HOLD_SECONDS = 3;

export class ChallengeBook {
  constructor() {
    this.states = {};
    for (const c of CHALLENGES) {
      this.states[c.id] = { done: false, hold: 0, progress: 0 };
    }
    this.justCompleted = [];
  }

  get doneCount() {
    return Object.values(this.states).filter((s) => s.done).length;
  }

  update(world, dt) {
    this.justCompleted = [];
    this.checkHighrise(world, dt);
    this.checkBridge(world, dt);
    this.checkSkycart(world, dt);
  }

  complete(id) {
    const state = this.states[id];
    if (state.done) return;
    state.done = true;
    state.progress = 1;
    this.justCompleted.push(id);
  }

  checkHighrise(world, dt) {
    const state = this.states.highrise;
    if (state.done) return;
    let topY = WORLD.groundY;
    for (const p of world.particles) {
      if (!p.dead && !p.fixed && p.y < topY) topY = p.y;
    }
    const above = topY < HIGHRISE_LINE;
    state.hold = above ? state.hold + dt : 0;
    state.progress = Math.min(1, state.hold / HOLD_SECONDS);
    if (state.hold >= HOLD_SECONDS) this.complete('highrise');
  }

  checkBridge(world, dt) {
    const state = this.states.bridge;
    if (state.done) return;
    let resting = false;
    for (const part of world.parts) {
      if (part.kind !== 'ball') continue;
      for (const p of part.particles) {
        const speed = Math.hypot(p.vx, p.vy);
        const overGap = p.x > GAP.x0 - 10 && p.x < GAP.x1 + 10;
        const atBridgeHeight = p.y > GAP.pillarTop - 60 && p.y < GAP.pillarTop + 30;
        if (overGap && atBridgeHeight && speed < 60) resting = true;
      }
    }
    state.hold = resting ? state.hold + dt : 0;
    state.progress = Math.min(1, state.hold / HOLD_SECONDS);
    if (state.hold >= HOLD_SECONDS) this.complete('bridge');
  }

  checkSkycart(world, dt) {
    const state = this.states.skycart;
    if (state.done) return;
    for (const part of world.parts) {
      if (!part.isCart) continue;
      for (const p of part.particles) {
        const speed = Math.hypot(p.vx, p.vy);
        const onPad = p.x > PAD.x0 && p.x < PAD.x1 && p.y > PAD.y - 90 && p.y < PAD.y + 10;
        if (onPad && speed < 140) {
          state.hold += dt;
          state.progress = Math.min(1, state.hold / 1);
          if (state.hold >= 1) this.complete('skycart');
          return;
        }
      }
    }
    state.hold = 0;
    state.progress = 0;
  }
}
