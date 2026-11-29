// Tumbleworks — mouse and keyboard: tools, dragging, grabbing and deleting.
// One clear job: turn pointer and key events into build actions on the world.

import { TOOLS } from './config.js';
import { makeBall, makeBlock, makePlank, makeWheel, tryNailEndpoints } from './build.js';

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.tool = 'plank';
    this.mouse = { x: 0, y: 0, down: false };
    this.dragStart = null;
    this.grabbed = null;
    this.hoverPart = null;
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointerleave', () => this.onLeave());
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => {
      if (e.key === ' ') this.game.setPaused(false);
    });
  }

  toWorld(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  onDown(event) {
    event.preventDefault();
    this.game.sounds.unlock();
    const pos = this.toWorld(event);
    this.mouse = { ...pos, down: true };
    const world = this.game.world;
    if (this.tool === 'plank') {
      this.dragStart = pos;
      return;
    }
    if (this.tool === 'block') {
      if (world.parts.length >= 120) return;
      const x = Math.round(pos.x / 8) * 8;
      const y = Math.round(pos.y / 8) * 8;
      makeBlock(world, x, y);
      this.game.onPlaced(10);
      this.game.sounds.pop();
      return;
    }
    if (this.tool === 'ball') {
      if (world.parts.length >= 120) return;
      makeBall(world, pos.x, pos.y, 16);
      this.game.onPlaced(10);
      this.game.sounds.pop();
      return;
    }
    if (this.tool === 'wheel') {
      if (world.parts.length >= 120) return;
      makeWheel(world, pos.x, pos.y, 20);
      this.game.onPlaced(10);
      this.game.sounds.pop();
      return;
    }
    if (this.tool === 'grab') {
      this.grabbed = this.nearestParticle(pos, 26);
      return;
    }
    if (this.tool === 'delete') {
      const part = this.partAt(pos);
      if (part) {
        world.removePart(part);
        this.game.sounds.snap();
      }
    }
  }

  onMove(event) {
    const pos = this.toWorld(event);
    this.mouse = { ...pos, down: this.mouse.down };
    if (this.tool === 'grab' && this.grabbed && this.mouse.down) {
      const p = this.grabbed;
      p.x += (pos.x - p.x) * 0.35;
      p.y += (pos.y - p.y) * 0.35;
      p.px = p.x;
      p.py = p.y;
    }
    if (this.tool === 'delete' || this.tool === 'grab') {
      this.hoverPart = this.partAt(pos);
    }
  }

  onUp(event) {
    const pos = this.toWorld(event);
    this.mouse = { ...pos, down: false };
    if (this.tool === 'plank' && this.dragStart) {
      const a = this.dragStart;
      const length = Math.hypot(pos.x - a.x, pos.y - a.y);
      if (length >= 24 && this.game.world.parts.length < 120) {
        const clamped = this.clampPlank(a, pos);
        const part = makePlank(this.game.world, a.x, a.y, clamped.x, clamped.y);
        if (part) {
          // A plank nails itself to whatever its ends touch, so builds hold.
          tryNailEndpoints(this.game.world, part);
          this.game.onPlaced(10);
          this.game.sounds.pop();
        }
      }
      this.dragStart = null;
    }
    this.grabbed = null;
  }

  onLeave() {
    this.mouse.down = false;
    this.dragStart = null;
    this.grabbed = null;
  }

  clampPlank(a, b) {
    const max = 300;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len <= max) return b;
    return { x: a.x + (dx / len) * max, y: a.y + (dy / len) * max };
  }

  nearestParticle(pos, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const p of this.game.world.particles) {
      if (p.dead || p.fixed) continue;
      const d = Math.hypot(p.x - pos.x, p.y - pos.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  partAt(pos) {
    for (const part of this.game.world.parts) {
      for (const p of part.particles) {
        if (Math.hypot(p.x - pos.x, p.y - pos.y) < p.radius + 12) return part;
      }
    }
    return null;
  }

  selectTool(id) {
    if (!TOOLS.some((t) => t.id === id)) return;
    this.tool = id;
    this.dragStart = null;
    this.grabbed = null;
    this.game.syncToolbar();
  }

  onKey(event) {
    const key = event.key.toLowerCase();
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) {
      this.selectTool(tool.id);
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      this.game.togglePause();
    } else if (key === 'g') {
      this.game.cycleGravity();
    } else if (key === 'w') {
      this.game.toggleWind();
    } else if (key === 'b') {
      this.game.fireWreckingBall();
    } else if (key === 'q') {
      this.game.fireQuake();
    } else if (key === 'l') {
      this.game.launchCart();
    } else if (key === 'd') {
      this.game.buildDemo();
    } else if (key === 'c') {
      this.game.clearAll();
    } else if (key === 'r') {
      this.game.resetScene();
    }
  }
}
