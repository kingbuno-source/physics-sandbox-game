// Tumbleworks — the screenshot scenes behind ?shot=cover|collapse|vehicle|result.
// Each one plays the real physics forward from a fresh world for a fixed number
// of steps, so the frame is what a short game really looks like and the same
// seed always gives the same frame.

import { PHYSICS } from './config.js';
import { ChallengeBook } from './challenges.js';
import {
  makeBall,
  makeCart,
  makeDemoBridge,
  makeDemoTower,
  makeLaunchCart,
  makeTowerScene,
  makeWreckingBall,
  scatterBalls,
} from './build.js';

const STEP = PHYSICS.stepSeconds;

function runSteps(world, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) world.step(STEP);
}

/**
 * Set `world` to the named scene and return the banner to draw over it.
 * Unknown names stage the cover scene.
 */
export function stageShot(name, world, game) {
  world.clearParts();
  game.challenges = new ChallengeBook();
  if (name === 'collapse') {
    makeTowerScene(world, world.rng);
    makeWreckingBall(world, 470);
    // 2.4 s, not 1.1 s: at 1.1 s the nailed tower has only leaned ~15° and
    // nothing has broken (Stability 100%) while the banner already claims
    // "TOWER DOWN!" — the shot lied. By 2.4 s the lean has toppled it and
    // blocks are scattered on the ground, so the banner is true.
    runSteps(world, 2.4);
    // Shot mode never runs handleEvents, so the status bar's Stability would
    // read 100% under a collapsed tower — count the breaks staged here.
    game.beamsBroken = world.takeEvents().filter((e) => e.type === 'break').length;
    game.banner = { text: 'TOWER DOWN!', sub: 'The wrecker found the weak joint', life: 2.5, max: 2.5 };
    return;
  }
  if (name === 'vehicle') {
    makeDemoTower(world, world.rng);
    makeLaunchCart(world);
    scatterBalls(world, world.rng, 2);
    runSteps(world, 0.85);
    game.banner = { text: 'SKY CART!', sub: 'Launched off the ramp — where will it land?', life: 2.5, max: 2.5 };
    return;
  }
  if (name === 'result') {
    makeDemoBridge(world);
    makeDemoTower(world, world.rng);
    makeCart(world, 1070, 500);
    runSteps(world, 2.2);
    game.challenges.states.bridge.done = true;
    game.challenges.states.bridge.progress = 1;
    game.score = 320;
    game.banner = { text: 'BRIDGE COMPLETE!', sub: 'The ball rests on your bridge — +150 points', life: 2.5, max: 2.5 };
    return;
  }
  // Cover: a busy yard — tower, bridge with a ball, cart on the ramp, balls in the air.
  makeDemoTower(world, world.rng);
  makeDemoBridge(world);
  makeLaunchCart(world);
  scatterBalls(world, world.rng, 3);
  makeBall(world, 980, 120, 15);
  // 2.0 s, not 1.4 s: at 1.4 s the launched cart is still mid-landing, tilted
  // 52° — the cover showed a crashed-looking cart. By 2.0 s it has levelled
  // out and sits upright on the gold pad.
  runSteps(world, 2.0);
  game.score = 140;
  game.banner = { text: 'TUMBLEWORKS', sub: 'Build it. Break it. Build it better.', life: 2.5, max: 2.5 };
}
