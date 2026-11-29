// Tumbleworks — the physics engine: verlet particles, breakable beams and
// collisions. One clear job: move the world one step and say what broke or hit.
// Everything is plain numbers; no rendering and no input live here.

import { PHYSICS, WORLD, GAP, RAMP } from './config.js';

let nextParticleId = 1;
let nextBeamId = 1;

export class Particle {
  constructor(x, y, radius, invMass, fixed = false) {
    this.id = nextParticleId;
    nextParticleId += 1;
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.radius = radius;
    this.invMass = fixed ? 0 : invMass;
    this.fixed = fixed;
    this.dead = false;
    this.restitution = 0.25;
    this.spin = 0;
    this.vx = 0;
    this.vy = 0;
    // Grip scales friction: blocks and planks grip (1), balls and wheels roll (low).
    this.grip = 1;
  }
}

export class Beam {
  constructor(a, b, options = {}) {
    this.id = nextBeamId;
    nextBeamId += 1;
    this.a = a;
    this.b = b;
    this.rest = options.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
    this.breakStrain = options.breakStrain ?? 0.28;
    this.stiffness = options.stiffness ?? 1;
    this.kind = options.kind ?? 'wood';
    this.dead = false;
    this.strain = 0;
  }
}

export class World {
  constructor(rng) {
    this.rng = rng;
    this.particles = [];
    this.beams = [];
    this.parts = [];
    this.gravity = PHYSICS.gravityEarth;
    this.wind = 0;
    this.windOn = false;
    this.time = 0;
    this.quake = 0;
    this.events = [];
    // Fixed anchor points on the pillar tops: the bridge plank nails to
    // these, so a bridge holds instead of sliding off the pillars.
    this.addParticle(new Particle(GAP.x0 - 13, GAP.pillarTop, 4, 0, true));
    this.addParticle(new Particle(GAP.x1 + 13, GAP.pillarTop, 4, 0, true));
  }

  addParticle(particle) {
    this.particles.push(particle);
    return particle;
  }

  addBeam(beam) {
    this.beams.push(beam);
    return beam;
  }

  hasBeamBetween(a, b) {
    for (const beam of this.beams) {
      if (beam.dead) continue;
      if ((beam.a === a && beam.b === b) || (beam.a === b && beam.b === a)) return true;
    }
    return false;
  }

  addPart(part) {
    this.parts.push(part);
    return part;
  }

  removePart(part) {
    for (const particle of part.particles) particle.dead = true;
    for (const beam of part.beams) beam.dead = true;
    part.dead = true;
    this.particles = this.particles.filter((p) => !p.dead);
    this.beams = this.beams.filter((b) => !b.dead);
    this.parts = this.parts.filter((p) => !p.dead);
  }

  clearParts() {
    for (const part of this.parts) {
      for (const particle of part.particles) particle.dead = true;
      for (const beam of part.beams) beam.dead = true;
    }
    this.particles = this.particles.filter((p) => p.fixed && !p.dead);
    this.beams = [];
    this.parts = [];
  }

  step(dt) {
    const sub = PHYSICS.substeps;
    const h = dt / sub;
    this.rebuildNailedPairs();
    for (let s = 0; s < sub; s += 1) {
      this.integrate(h);
      for (let i = 0; i < PHYSICS.constraintIterations; i += 1) this.satisfyBeams();
      this.collide();
      this.collideBeams();
    }
    this.stabilizeParts();
    this.time += dt;
    if (this.quake > 0) this.quake = Math.max(0, this.quake - dt);
  }

  // Which part pairs are nailed together: a particle never collides with
  // the beam of a part its own part is nailed to, or the nail's own
  // connection would fight the contact it was made to replace.
  rebuildNailedPairs() {
    this.nailedPairs = new Set();
    for (const beam of this.beams) {
      if (beam.dead || beam.kind !== 'nail') continue;
      const a = beam.a.part ? beam.a.part.id : 'fixed';
      const b = beam.b.part ? beam.b.part.id : 'fixed';
      this.nailedPairs.add(a < b ? `${a}|${b}` : `${b}|${a}`);
    }
  }

  nailedTogether(partA, partB) {
    if (!partA || !partB || !this.nailedPairs) return false;
    const a = partA.id;
    const b = partB.id;
    return this.nailedPairs.has(a < b ? `${a}|${b}` : `${b}|${a}`);
  }

  // Shape matching (lite): a rigid part's particles should move together.
  // Point contacts give a stacked block no support width, so the least tilt
  // tips it off; pulling each rigid part's particle velocities 12% toward
  // the part's mean velocity each step damps that tipping without freezing
  // translation. Chains stay flexible (they are not stabilised).
  stabilizeParts() {
    for (const part of this.parts) {
      if (part.kind !== 'block' && part.kind !== 'plank' && part.kind !== 'cart') continue;
      const ps = part.particles.filter((p) => !p.fixed && !p.dead);
      if (ps.length < 2) continue;
      let mvx = 0;
      let mvy = 0;
      for (const p of ps) {
        mvx += p.x - p.px;
        mvy += p.y - p.py;
      }
      mvx /= ps.length;
      mvy /= ps.length;
      for (const p of ps) {
        const vx = p.x - p.px;
        const vy = p.y - p.py;
        p.px = p.x - (vx + (mvx - vx) * 0.12);
        p.py = p.y - (vy + (mvy - vy) * 0.12);
      }
    }
  }

  integrate(h) {
    const windAccel = this.windOn ? Math.sin(this.time * 0.7) * PHYSICS.windMax : 0;
    const quakeAccel = this.quake > 0 ? Math.sin(this.time * 42) * 900 * this.quake : 0;
    const hh = h * h;
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      const vx = (p.x - p.px) * PHYSICS.airDrag;
      const vy = (p.y - p.py) * PHYSICS.airDrag;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + (windAccel + quakeAccel) * hh;
      p.y += vy + this.gravity * hh;
      p.vx = vx / h;
      p.vy = vy / h;
      p.spin += (vx / Math.max(8, p.radius)) * 0.6;
    }
  }

  satisfyBeams() {
    for (const beam of this.beams) {
      if (beam.dead) continue;
      const a = beam.a;
      const b = beam.b;
      if (a.dead || b.dead) {
        // A nail whose part was deleted dies with it instead of dangling.
        beam.dead = true;
        continue;
      }
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - beam.rest) / dist;
      // A nail holds in tension only: it stops two parts pulling apart, but
      // it never pushes them apart when they settle together (that is what
      // was crushing the blocks and snapping the nails at rest).
      if (beam.kind === 'nail' && dist <= beam.rest) {
        beam.strain = 0;
        continue;
      }
      beam.strain = Math.abs(diff);
      if (beam.strain > beam.breakStrain) {
        beam.dead = true;
        this.events.push({ type: 'break', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, kind: beam.kind });
        continue;
      }
      const totalInv = a.invMass + b.invMass;
      if (totalInv === 0) continue;
      const k = diff * beam.stiffness;
      const ax = (dx * k * a.invMass) / totalInv;
      const ay = (dy * k * a.invMass) / totalInv;
      const bx = (dx * k * b.invMass) / totalInv;
      const by = (dy * k * b.invMass) / totalInv;
      a.x += ax;
      a.y += ay;
      b.x -= bx;
      b.y -= by;
    }
    this.beams = this.beams.filter((b) => !b.dead);
  }

  collide() {
    const ps = this.particles;
    for (const p of ps) {
      if (p.dead || p.fixed) continue;
      this.collideStatic(p);
    }
    for (let i = 0; i < ps.length; i += 1) {
      const a = ps[i];
      if (a.dead) continue;
      for (let j = i + 1; j < ps.length; j += 1) {
        const b = ps[j];
        if (b.dead) continue;
        // Nailed parts are joined, not colliding: the nail sets their
        // separation, and the contact push fighting it shook the tower apart.
        if (this.nailedTogether(a.part, b.part)) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        // Nearly coincident particles (stacked block corners land exactly on
        // each other): dividing by a ~0 distance would explode the push, so
        // separate them along a fixed vertical direction instead.
        let nx;
        let ny;
        let d;
        if (d2 < 1e-6) {
          nx = 0;
          ny = a.id < b.id ? -1 : 1;
          d = 0;
        } else {
          d = Math.sqrt(d2);
          nx = dx / d;
          ny = dy / d;
        }
        const overlap = min - d;
        const totalInv = a.invMass + b.invMass;
        if (totalInv === 0) continue;
        // Half the overlap per substep: full correction here fights the beam
        // constraints that run right before it and the stack starts to jitter.
        const relax = overlap * 0.5;
        const aShare = relax * (a.invMass / totalInv);
        const bShare = relax * (b.invMass / totalInv);
        a.x -= nx * aShare;
        a.y -= ny * aShare;
        b.x += nx * bShare;
        b.y += ny * bShare;
        // Move the previous position along with the FULL push, so the
        // separation creates no velocity of its own: two block corners
        // 2 px apart used to shove each other every substep, keep a slice
        // of the shove as velocity, have the beams yank them back, and
        // pump themselves up to 1000 px/s in half a second. Blocks do not
        // need to bounce off each other; balls still bounce off the ground,
        // where the bounce is computed separately.
        a.px -= nx * aShare;
        a.py -= ny * aShare;
        b.px += nx * bShare;
        b.py += ny * bShare;
        const impact = Math.abs(a.vx - b.vx) + Math.abs(a.vy - b.vy);
        if (impact > 260) {
          this.events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, hard: impact });
        }
      }
    }
  }

  collideBeams() {
    // A ball resting on a plank rests on the plank itself, not just its ends:
    // every beam is a thick segment that pushes particles out of it.
    for (const beam of this.beams) {
      if (beam.dead || beam.kind === 'chain' || beam.kind === 'nail') continue;
      const thick = beam.kind === 'wood' ? 7 : 3;
      const a = beam.a;
      const b = beam.b;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1;
      for (const p of this.particles) {
        if (p.dead || p.fixed || p === a || p === b) continue;
        // Nailed together means joined, not colliding: the nail is the
        // connection, and the beam pushing the same particles apart again
        // is what shook the tower apart in its first second.
        if (this.nailedTogether(p.part, beam.owner)) continue;
        let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = a.x + dx * t;
        const cy = a.y + dy * t;
        let ox = p.x - cx;
        let oy = p.y - cy;
        const min = p.radius + thick;
        const d2 = ox * ox + oy * oy;
        if (d2 >= min * min) continue;
        let d = Math.sqrt(d2);
        if (d2 < 1e-6) {
          // Exactly on the beam: push along the beam's normal, on the side
          // the particle came from — opposite its velocity — so a plank
          // landing on a block is pushed back up, never shoved through it.
          const len = Math.sqrt(len2) || 1;
          let nx = -dy / len;
          let ny = dx / len;
          if (nx * p.vx + ny * p.vy > 0) {
            nx = -nx;
            ny = -ny;
          }
          ox = nx;
          oy = ny;
          d = 0;
        } else {
          ox /= d;
          oy /= d;
        }
        // Push only the free particle out: sharing the push with the beam's
        // endpoints fed energy back into the beam constraints and the stack
        // blew apart. A resting ball still rests; the plank just does not sag.
        const push = min - d;
        p.x += ox * push;
        p.y += oy * push;
        // Same velocity fix as particle-particle: move the previous position
        // along minus restitution, or the push invents phantom velocity.
        p.px += ox * push * (1 - p.restitution);
        p.py += oy * push * (1 - p.restitution);
        // Friction along the beam: a block resting on a plank must grip it,
        // or the least tilt walks it off the edge.
        const blen = Math.sqrt(len2) || 1;
        const tx = dx / blen;
        const ty = dy / blen;
        const along = (p.x - p.px) * tx + (p.y - p.py) * ty;
        const h = PHYSICS.stepSeconds / PHYSICS.substeps;
        const maxDelta = 0.5 * p.grip * this.gravity * h * h;
        const delta = Math.max(-maxDelta, Math.min(maxDelta, along));
        p.px += tx * delta;
        p.py += ty * delta;
        if (p.vy > 320) this.events.push({ type: 'hit', x: cx, y: cy, hard: p.vy });
      }
    }
  }

  collideStatic(p) {
    const ground = WORLD.groundY;
    if (p.y + p.radius > ground) {
      const inGap = p.x > GAP.x0 && p.x < GAP.x1;
      if (!inGap) {
        if (p.vy > 320) this.events.push({ type: 'hit', x: p.x, y: ground, hard: p.vy });
        p.y = ground - p.radius;
        p.py = p.y + p.vy * 0.016 * p.restitution;
        this.applyGroundFriction(p);
      } else if (p.y + p.radius > WORLD.height - 8) {
        // Pit floor under the gap: things that fall in can be fished out, not lost.
        p.y = WORLD.height - 8 - p.radius;
        p.py = p.y + p.vy * 0.016 * p.restitution;
        this.applyGroundFriction(p);
      }
    }
    if (p.x - p.radius < WORLD.wallLeft) p.x = WORLD.wallLeft + p.radius;
    if (p.x + p.radius > WORLD.wallRight) p.x = WORLD.wallRight - p.radius;
    if (p.y - p.radius < 4) p.y = 4 + p.radius;
    this.collideSegment(p, GAP.x0 - 26, GAP.pillarTop, GAP.x0, GAP.pillarTop);
    this.collideSegment(p, GAP.x1, GAP.pillarTop, GAP.x1 + 26, GAP.pillarTop);
    this.collideSegment(p, RAMP.x0, RAMP.y0, RAMP.x1, RAMP.y1);
    // Pit walls: without them a ball rolling into the gap drifts under the
    // ground line, and the ground clamp then teleports it 40 px up in one
    // substep — which verlet reads as a 4000 px/s launch.
    this.collideSegment(p, GAP.x0, WORLD.groundY, GAP.x0, WORLD.height - 8);
    this.collideSegment(p, GAP.x1, WORLD.groundY, GAP.x1, WORLD.height - 8);
  }

  // Ground friction as a constant deceleration (like real kinetic friction):
  // a sliding block stops in a fraction of a second, a rolling ball keeps
  // rolling. Exponential damping would stop everything equally fast.
  applyGroundFriction(p) {
    const h = PHYSICS.stepSeconds / PHYSICS.substeps;
    const maxDelta = 0.6 * p.grip * this.gravity * h * h;
    const hvx = p.x - p.px;
    const delta = Math.max(-maxDelta, Math.min(maxDelta, hvx));
    p.px += delta;
  }

  collideSegment(p, x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((p.x - x0) * dx + (p.y - y0) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = x0 + dx * t;
    const cy = y0 + dy * t;
    const ox = p.x - cx;
    const oy = p.y - cy;
    const d = Math.hypot(ox, oy);
    if (d >= p.radius || d === 0) return;
    const push = p.radius - d;
    const nx = ox / d;
    const ny = oy / d;
    p.x += nx * push;
    p.y += ny * push;
    p.px += nx * push * (1 - p.restitution);
    p.py += ny * push * (1 - p.restitution);
    // Friction along the segment, so wheels grip the ramp and planks do not
    // slide off the pillars on their own. Constant deceleration, scaled by grip.
    const h = PHYSICS.stepSeconds / PHYSICS.substeps;
    const maxDelta = 0.5 * p.grip * this.gravity * h * h;
    const tx = dx / Math.sqrt(len2);
    const ty = dy / Math.sqrt(len2);
    const tvx = p.x - p.px;
    const tvy = p.y - p.py;
    const along = tvx * tx + tvy * ty;
    const delta = Math.max(-maxDelta, Math.min(maxDelta, along));
    p.px += tx * delta;
    p.py += ty * delta;
    if (p.vy > 320) this.events.push({ type: 'hit', x: cx, y: cy, hard: p.vy });
  }

  takeEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
