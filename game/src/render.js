// Tumbleworks — everything the player sees in the world: sky, yard, materials,
// strain glow, dust, flashes and banners. One clear job: draw the world.

import { GAP, HIGHRISE_LINE, PAD, PALETTE, RAMP, WORLD } from './config.js';

export class Effects {
  constructor() {
    this.dust = [];
    this.flashes = [];
    this.floats = [];
  }

  dustAt(rng, x, y, n, spread = 60) {
    for (let i = 0; i < n; i += 1) {
      this.dust.push({
        x: x + (rng() - 0.5) * 24,
        y: y + (rng() - 0.5) * 10,
        vx: (rng() - 0.5) * spread,
        vy: -rng() * 50 - 10,
        life: 0.5 + rng() * 0.4,
        max: 0.9,
        size: 2 + rng() * 4,
      });
    }
  }

  flashAt(x, y) {
    this.flashes.push({ x, y, life: 0.25, max: 0.25 });
  }

  floatAt(x, y, text) {
    this.floats.push({ x, y, text, life: 1.1, max: 1.1 });
  }

  update(dt) {
    for (const d of this.dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 60 * dt;
      d.life -= dt;
    }
    this.dust = this.dust.filter((d) => d.life > 0);
    for (const f of this.flashes) f.life -= dt;
    this.flashes = this.flashes.filter((f) => f.life > 0);
    for (const f of this.floats) {
      f.y -= 34 * dt;
      f.life -= dt;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
  }
}

export class Renderer {
  constructor(canvas, rng) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.rng = rng;
    this.clouds = [];
    for (let i = 0; i < 6; i += 1) {
      this.clouds.push({
        x: rng() * WORLD.width,
        y: 30 + rng() * 110,
        s: 0.6 + rng() * 0.9,
        v: 4 + rng() * 7,
      });
    }
  }

  draw(game) {
    const ctx = this.ctx;
    const world = game.world;
    const t = world.time;
    this.drawSky(ctx, t);
    this.drawYard(ctx);
    this.drawParts(ctx, world);
    this.drawEffects(ctx, game.fx);
    this.drawPreview(ctx, game);
    this.drawBanners(ctx, game);
  }

  drawSky(ctx, t) {
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(1120, 74, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    ctx.beginPath();
    ctx.arc(1120, 74, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.cloud;
    for (const c of this.clouds) {
      const x = (((c.x + t * c.v) % (WORLD.width + 200)) + WORLD.width + 200) % (WORLD.width + 200) - 100;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * c.s, c.y + 6, 38 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawYard(ctx) {
    // Fence
    ctx.fillStyle = '#a9805a';
    ctx.fillRect(0, 452, WORLD.width, 8);
    for (let x = 20; x < WORLD.width; x += 90) {
      ctx.fillRect(x, 420, 10, 40);
    }
    // High-rise target line
    ctx.strokeStyle = 'rgba(229, 50, 45, 0.75)';
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, HIGHRISE_LINE);
    ctx.lineTo(WORLD.width, HIGHRISE_LINE);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(229, 50, 45, 0.9)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('HIGH-RISE LINE', 12, HIGHRISE_LINE - 8);
    // Ramp
    ctx.strokeStyle = PALETTE.ramp;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(RAMP.x0, RAMP.y0);
    ctx.lineTo(RAMP.x1, RAMP.y1);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('LAUNCH RAMP', RAMP.x0 - 10, RAMP.y0 - 22);
    // Gap pillars
    for (const px of [GAP.x0 - 26, GAP.x1]) {
      ctx.fillStyle = PALETTE.pillar;
      ctx.fillRect(px, GAP.pillarTop, 26, WORLD.groundY - GAP.pillarTop);
      ctx.fillStyle = PALETTE.pillarTop;
      ctx.fillRect(px, GAP.pillarTop, 26, 8);
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      for (let y = GAP.pillarTop + 18; y < WORLD.groundY - 8; y += 22) {
        ctx.fillRect(px + 4, y, 18, 2);
      }
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE GAP — bridge it', (GAP.x0 + GAP.x1) / 2, GAP.pillarTop - 12);
    // Landing pad
    ctx.fillStyle = PALETTE.target;
    ctx.fillRect(PAD.x0, PAD.y - 8, PAD.x1 - PAD.x0, 8);
    ctx.fillStyle = '#22303a';
    for (let x = PAD.x0; x < PAD.x1; x += 20) {
      ctx.fillRect(x, PAD.y - 8, 10, 8);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('LANDING PAD', (PAD.x0 + PAD.x1) / 2, PAD.y - 18);
    ctx.textAlign = 'left';
    // Ground
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, WORLD.groundY, GAP.x0, WORLD.height - WORLD.groundY);
    ctx.fillRect(GAP.x1, WORLD.groundY, WORLD.width - GAP.x1, WORLD.height - WORLD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, WORLD.groundY, GAP.x0, 10);
    ctx.fillRect(GAP.x1, WORLD.groundY, WORLD.width - GAP.x1, 10);
    // Pit under the gap
    ctx.fillStyle = '#4a3623';
    ctx.fillRect(GAP.x0, WORLD.groundY, GAP.x1 - GAP.x0, WORLD.height - WORLD.groundY);
  }

  drawParts(ctx, world) {
    for (const part of world.parts) {
      if (part.dead) continue;
      if (part.kind === 'block') this.drawBlock(ctx, part);
      else if (part.kind === 'plank') this.drawPlank(ctx, part);
      else if (part.kind === 'ball') this.drawBall(ctx, part);
      else if (part.kind === 'wheel') this.drawWheel(ctx, part);
      else if (part.kind === 'cart') this.drawCart(ctx, part);
      else if (part.kind === 'wreck') this.drawWreck(ctx, part);
    }
  }

  drawBlock(ctx, part) {
    const [tl, tr, br, bl] = part.particles;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fillStyle = PALETTE.steel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.steelDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.steelDark;
    for (const p of part.particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPlank(ctx, part) {
    const beam = part.beams[0];
    const [a, b] = part.particles;
    const strain = beam ? Math.min(1, beam.strain / beam.breakStrain) : 0;
    ctx.lineCap = 'round';
    ctx.strokeStyle = this.strainColor(strain);
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.woodLight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 3);
    ctx.lineTo(b.x, b.y - 3);
    ctx.stroke();
    ctx.fillStyle = PALETTE.woodDark;
    for (const p of part.particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  strainColor(strain) {
    const r = Math.round(107 + (229 - 107) * strain);
    const g = Math.round(74 + (50 - 74) * strain);
    const b = Math.round(31 + (45 - 31) * strain);
    return `rgb(${r},${g},${b})`;
  }

  drawBall(ctx, part) {
    const p = part.particles[0];
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ballLight;
    ctx.beginPath();
    ctx.arc(p.x - p.radius * 0.3, p.y - p.radius * 0.35, p.radius * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8f2f16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawWheel(ctx, part) {
    const p = part.particles[0];
    ctx.fillStyle = PALETTE.wheel;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hub;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const a = p.spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (p.radius - 3), p.y + Math.sin(a) * (p.radius - 3));
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.hub;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCart(ctx, part) {
    const [w1, w2, b1, b2] = part.particles;
    ctx.strokeStyle = PALETTE.steelDark;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.stroke();
    ctx.fillStyle = '#3f7d4e';
    ctx.beginPath();
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(b2.x, b2.y - 16);
    ctx.lineTo(b1.x, b1.y - 16);
    ctx.closePath();
    ctx.fill();
    this.drawWheel(ctx, { particles: [w1] });
    this.drawWheel(ctx, { particles: [w2] });
  }

  drawWreck(ctx, part) {
    const ps = part.particles;
    ctx.strokeStyle = PALETTE.chain;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length - 1; i += 1) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.stroke();
    const heavy = ps[ps.length - 1];
    ctx.fillStyle = '#3a3f44';
    ctx.beginPath();
    ctx.arc(heavy.x, heavy.y, heavy.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6a7076';
    ctx.beginPath();
    ctx.arc(heavy.x - 8, heavy.y - 9, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22262a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(heavy.x, heavy.y, heavy.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WRECKER', heavy.x, heavy.y + heavy.radius + 14);
    ctx.textAlign = 'left';
  }

  drawEffects(ctx, fx) {
    for (const d of fx.dust) {
      ctx.globalAlpha = Math.max(0, d.life / d.max);
      ctx.fillStyle = PALETTE.dust;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of fx.flashes) {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 14 + (1 - f.life / f.max) * 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    for (const f of fx.floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.fillStyle = '#1d6b2f';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  drawPreview(ctx, game) {
    const input = game.input;
    if (input.tool === 'plank' && input.dragStart && input.mouse.down) {
      const a = input.dragStart;
      const b = input.clampPlank(a, input.mouse);
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = PALETTE.wood;
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
      const len = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`${len}px plank`, (a.x + b.x) / 2 + 10, (a.y + b.y) / 2 - 10);
    }
    if (input.hoverPart && (input.tool === 'delete' || input.tool === 'grab')) {
      ctx.save();
      ctx.strokeStyle = input.tool === 'delete' ? '#e5322d' : '#2f7de1';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      for (const p of input.hoverPart.particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawBanners(ctx, game) {
    if (!game.banner) return;
    const { text, sub, life, max } = game.banner;
    const alpha = Math.min(1, (life / max) * 3);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(20, 40, 20, 0.82)';
    const w = 560;
    ctx.fillRect((WORLD.width - w) / 2, 84, w, 86);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.strokeRect((WORLD.width - w) / 2, 84, w, 86);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, WORLD.width / 2, 122);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px sans-serif';
    ctx.fillText(sub, WORLD.width / 2, 150);
    ctx.restore();
    ctx.textAlign = 'left';
  }
}
