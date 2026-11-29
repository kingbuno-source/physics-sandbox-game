// Tumbleworks — builders: turn a click or a drag into a part made of particles
// and beams, plus the ready-made scenes (demo tower, bridge, cart, wrecking ball).
// One clear job: know how each thing in the yard is put together.

import { Beam, Particle } from './physics.js';
import { GAP, PAD, RAMP, WORLD } from './config.js';
import { pickInRange } from './random.js';

let nextPartId = 1;

function newPart(kind, particles, beams, data = {}) {
  const part = {
    id: nextPartId,
    kind,
    particles,
    beams,
    dead: false,
    ...data,
  };
  nextPartId += 1;
  for (const p of particles) p.part = part;
  for (const b of beams) b.owner = part;
  return part;
}

function link(world, a, b, options) {
  const beam = new Beam(a, b, options);
  world.addBeam(beam);
  return beam;
}

// A nail joins two parts where they touch, so a plank laid across blocks
// holds them together like a truss. Without it, a part rests on a single
// point and the least tilt walks it off the edge.
export function nailBeam(world, a, b) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  if (dist < 4 || dist > 60) return null;
  // The nail's rest is never shorter than the collision distance between
  // its two particles (endpoint radius 4 + corner radius 3 = 7, plus a
  // hair): a shorter nail fights the collision, which wants them further
  // apart, and the pair shakes itself to pieces in the first second.
  const rest = Math.max(dist, 7.5);
  return link(world, a, b, { breakStrain: 0.8, stiffness: 1, kind: 'nail', rest });
}

export function tryNailEndpoints(world, part) {
  const nails = [];
  for (const p of part.particles) {
    let best = null;
    let bestD = 18;
    for (const q of world.particles) {
      if (q.dead || q === p) continue;
      if (part.particles.includes(q)) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      // Skip particles too close to nail (under 4 px a nail is refused):
      // two block corners 2 px apart would otherwise win the search and
      // block the corner above or below, 8 px away, from ever being nailed.
      if (d < 4 || d >= bestD) continue;
      bestD = d;
      best = q;
    }
    // One nail per pair: the plank nails to the block, then the block's
    // corner would nail right back to the same plank end and double up.
    if (best && !world.hasBeamBetween(p, best)) {
      const nail = nailBeam(world, p, best);
      if (nail) {
        nails.push(nail);
        nail.owner = part;
        part.beams.push(nail);
      }
    }
  }
  return nails;
}

export function makeBlock(world, cx, cy, size = 46) {
  const half = size / 2;
  const inv = 1 / (size * size);
  // Small corner radius: stacked blocks meet face-to-face through their edge
  // beams, and big corner circles landing exactly on each other explode.
  const tl = world.addParticle(new Particle(cx - half, cy - half, 3, inv));
  const tr = world.addParticle(new Particle(cx + half, cy - half, 3, inv));
  const br = world.addParticle(new Particle(cx + half, cy + half, 3, inv));
  const bl = world.addParticle(new Particle(cx - half, cy + half, 3, inv));
  const steel = { breakStrain: 0.6, stiffness: 1, kind: 'steel' };
  const beams = [
    link(world, tl, tr, steel),
    link(world, tr, br, steel),
    link(world, br, bl, steel),
    link(world, bl, tl, steel),
    link(world, tl, br, steel),
    link(world, tr, bl, steel),
  ];
  return world.addPart(newPart('block', [tl, tr, br, bl], beams, { size }));
}

export function makePlank(world, x0, y0, x1, y1) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length < 24) return null;
  const inv = 1 / (length * 6);
  const a = world.addParticle(new Particle(x0, y0, 4, inv));
  const b = world.addParticle(new Particle(x1, y1, 4, inv));
  const beam = link(world, a, b, { breakStrain: 0.22, stiffness: 1, kind: 'wood' });
  return world.addPart(newPart('plank', [a, b], [beam], { length, width: 12 }));
}

export function makeBall(world, x, y, radius = 16) {
  const p = world.addParticle(new Particle(x, y, radius, 1 / (radius * radius * 3)));
  p.restitution = 0.72;
  p.grip = 0.15;
  return world.addPart(newPart('ball', [p], [], { radius }));
}

export function makeWheel(world, x, y, radius = 20) {
  const p = world.addParticle(new Particle(x, y, radius, 1 / (radius * radius * 3)));
  p.restitution = 0.45;
  p.grip = 0.1;
  return world.addPart(newPart('wheel', [p], [], { radius }));
}

export function makeCart(world, x, y) {
  const wheelR = 18;
  const w1 = world.addParticle(new Particle(x - 34, y, wheelR, 1 / 900));
  const w2 = world.addParticle(new Particle(x + 34, y, wheelR, 1 / 900));
  w1.restitution = 0.4;
  w2.restitution = 0.4;
  w1.grip = 0.15;
  w2.grip = 0.15;
  const b1 = world.addParticle(new Particle(x - 34, y - 26, 4, 1 / 400));
  const b2 = world.addParticle(new Particle(x + 34, y - 26, 4, 1 / 400));
  // A vehicle frame is tougher than a plank (breakStrain 0.8): the launch
  // arcs the cart over the tower, and a graze must not snap its frame.
  const steel = { breakStrain: 0.8, stiffness: 1, kind: 'steel' };
  const beams = [
    link(world, w1, b1, steel),
    link(world, w2, b2, steel),
    link(world, b1, b2, steel),
    link(world, w1, b2, steel),
    link(world, w2, b1, steel),
  ];
  const cart = world.addPart(newPart('cart', [w1, w2, b1, b2], beams, { wheelR }));
  cart.isCart = true;
  return cart;
}

export function makeWreckingBall(world, anchorX = 640) {
  const anchorY = 40;
  const anchor = world.addParticle(new Particle(anchorX, anchorY, 4, 0, true));
  const chain = [anchor];
  const links = 5;
  for (let i = 1; i <= links; i += 1) {
    chain.push(world.addParticle(new Particle(anchorX - i * 26, anchorY + i * 30, 5, 1 / 60)));
  }
  const heavy = world.addParticle(new Particle(anchorX - links * 26, anchorY + links * 30 + 26, 30, 1 / 2600));
  heavy.restitution = 0.2;
  chain.push(heavy);
  const beams = [];
  const iron = { breakStrain: 10, stiffness: 1, kind: 'chain' };
  for (let i = 0; i < chain.length - 1; i += 1) beams.push(link(world, chain[i], chain[i + 1], iron));
  const wreck = world.addPart(newPart('wreck', chain, beams, {}));
  // Swing it into the yard: a sideways shove so it arcs through the tower.
  // Verlet stores velocity as (pos - prev) per step, so a px/s shove is
  // divided by 60 (one step is 1/60 s).
  for (const p of chain) {
    if (!p.fixed) {
      p.px = p.x - 240 / 60;
      p.py = p.y;
    }
  }
  heavy.px = heavy.x - 480 / 60;
  return wreck;
}

export function makeDemoTower(world, rng) {
  const parts = [];
  // baseX 440, not 380: the launch cart arcs over the tower, and at 380 the
  // tower's top-left corner sat in its flight path — the cart clipped it on
  // every launch. At 440 the cart clears the tower top by ~60 px. The tower's
  // right edge (526) still clears the left gap pillar (534).
  const baseX = 440;
  const ground = WORLD.groundY;
  // Levels stand 8 px apart, joined only by nails: the plank in each gap is
  // nailed to the corners above and below, so the tower is a truss, not a
  // pile of parts resting on single points (which walks itself apart).
  const LEVEL = 54;
  for (let level = 0; level < 4; level += 1) {
    const y = ground - 23 - level * LEVEL;
    // Straight, not nudged: a random lean per level makes the whole stack
    // walk sideways under the ball's weight, and the demo scene must stand
    // still for its screenshot.
    const nudge = 0;
    const b1 = makeBlock(world, baseX + nudge, y);
    const b2 = makeBlock(world, baseX + 48 + nudge, y);
    const plank = makePlank(world, baseX - 26, y - 27, baseX + 76, y - 27);
    if (plank) parts.push(plank);
    parts.push(b1, b2);
    // Nail the level into a truss: plank ends to the blocks below, block
    // corners to the plank ends, so the tower stands instead of walking off.
    if (plank) tryNailEndpoints(world, plank);
    tryNailEndpoints(world, b1);
    tryNailEndpoints(world, b2);
  }
  // No ball perched on the tower top: the launch cart arcs over the tower at
  // ~y300 and a ball sitting at (baseX+24, 330) is exactly in its flight path
  // — the cart clipped it, snapped a frame beam and fell at the ramp foot.
  // The ball and wheel rest on the ground LEFT of the tower instead: the right
  // side is the gap (the tower's right edge is 14 px from the left pillar).
  parts.push(makeBall(world, baseX - 170, ground - 40, 15));
  parts.push(makeWheel(world, baseX - 120, ground - 20, 20));
  return parts;
}

export function makeDemoBridge(world) {
  const parts = [];
  // One plank spanning the whole gap, its ends resting on the pillar tops
  // (endpoint radius 4, so the centreline sits 4 px above the pillar tops).
  const y = GAP.pillarTop - 4;
  const span = makePlank(world, GAP.x0 - 20, y, GAP.x1 + 20, y);
  if (span) {
    parts.push(span);
    // Nail the ends to the pillar anchors so the bridge holds.
    tryNailEndpoints(world, span);
  }
  parts.push(makeBall(world, (GAP.x0 + GAP.x1) / 2, y - 40, 17));
  return parts;
}

export function makeLaunchCart(world) {
  const cart = makeCart(world, (RAMP.x0 + RAMP.x1) / 2, RAMP.y1 - 46);
  // Verlet velocity is (pos - prev) per step, so a px/s launch is divided by 60.
  // Up is NEGATIVE y: an upward launch needs py = y + |vy|/60 — the old code had
  // the sign backwards (py = y - 260/60) and launched the cart DOWN into the
  // ramp, where it slammed, flipped and died at the ramp foot. Note the engine
  // runs 2 substeps per step, so the true speeds here are double: 1400 px/s
  // right, 1000 px/s up — that is what arcs the cart over the demo tower and
  // lands it on the gold pad (a 700/500 launch is too weak to clear the tower).
  for (const p of cart.particles) {
    p.px = p.x - 700 / 60;
    p.py = p.y + 500 / 60;
  }
  return cart;
}

export function makeTowerScene(world, rng) {
  // A tall, slightly wonky tower for the collapse shot: stacked blocks and
  // planks with a ball perched on top.
  const parts = [];
  // baseX 380: the tower stands clear of the gap (right edge ~478, gap starts
  // at 560), so when it topples the rubble lands on open ground where it can
  // be seen — at 430 it slid into the pit and half the wreck was hidden.
  const baseX = 380;
  const ground = WORLD.groundY;
  // Same nailed truss as the demo tower, taller and leaning, so the wrecker
  // has something dramatic to bring down. Levels stand 8 px apart, joined
  // only by nails (see makeDemoTower). The lean is to the LEFT: the wrecker
  // hits from the left and the tower topples away from the gap, onto open
  // ground where the rubble can be seen — leaning right it slid into the pit.
  const LEVEL = 54;
  for (let level = 0; level < 6; level += 1) {
    const y = ground - 23 - level * LEVEL;
    const lean = -level * 3;
    const b1 = makeBlock(world, baseX + lean + (rng() - 0.5) * 4, y);
    const b2 = makeBlock(world, baseX + 48 + lean + (rng() - 0.5) * 4, y);
    const plank = makePlank(world, baseX - 24 + lean, y - 27, baseX + 74 + lean, y - 27);
    if (plank) {
      parts.push(plank);
      tryNailEndpoints(world, plank);
    }
    parts.push(b1, b2);
    tryNailEndpoints(world, b1);
    tryNailEndpoints(world, b2);
  }
  parts.push(makeBall(world, baseX + 40, 250, 16));
  parts.push(makeBall(world, baseX + 190, ground - 90, 15));
  return parts;
}

export function scatterBalls(world, rng, count) {
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    parts.push(makeBall(world, pickInRange(rng, 120, 1160), pickInRange(rng, 80, 260), pickInRange(rng, 13, 19)));
  }
  return parts;
}

export { PAD };
