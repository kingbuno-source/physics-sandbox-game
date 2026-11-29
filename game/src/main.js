// Tumbleworks — boot, game loop and wiring: the toolbar, the status bar, the
// score, the challenge banners and the physics events. One clear job: own the
// game state and keep the world, the input and the screen in step.

import { CHALLENGES, PHYSICS, TOOLS } from './config.js';
import { makeRng } from './random.js';
import { World } from './physics.js';
import { ChallengeBook } from './challenges.js';
import { SoundBank } from './audio.js';
import { Effects, Renderer } from './render.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';
import {
  makeDemoBridge,
  makeDemoTower,
  makeLaunchCart,
  makeWreckingBall,
} from './build.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';
const SEED = Number(params.get('seed') || '1');

const GRAVITY_MODES = [
  { name: 'Earth', value: PHYSICS.gravityEarth },
  { name: 'Moon', value: PHYSICS.gravityMoon },
  { name: 'Zero-G', value: PHYSICS.gravityZero },
];

class Game {
  constructor() {
    this.rng = makeRng(SEED);
    this.world = new World(this.rng);
    this.challenges = new ChallengeBook();
    this.sounds = new SoundBank();
    this.fx = new Effects();
    this.canvas = document.getElementById('game');
    this.renderer = new Renderer(this.canvas, makeRng(SEED + 7));
    this.input = new Input(this.canvas, this);
    this.score = 0;
    this.paused = false;
    this.gravityMode = 0;
    this.banner = null;
    this.shotMode = SHOT !== '';
    this.beamsBroken = 0;
    this.lastThudAt = 0;
    this.lastFrameAt = performance.now();
    this.bindToolbar();
    this.syncToolbar();
  }

  bindToolbar() {
    for (const btn of document.querySelectorAll('#toolbar [data-tool]')) {
      btn.addEventListener('click', () => {
        this.input.selectTool(btn.dataset.tool);
        this.sounds.unlock();
      });
    }
    for (const btn of document.querySelectorAll('#toolbar [data-test]')) {
      btn.addEventListener('click', () => {
        this.sounds.unlock();
        const test = btn.dataset.test;
        if (test === 'wreck') this.fireWreckingBall();
        else if (test === 'quake') this.fireQuake();
        else if (test === 'launch') this.launchCart();
        else if (test === 'demo') this.buildDemo();
        else if (test === 'clear') this.clearAll();
      });
    }
  }

  syncToolbar() {
    const tool = TOOLS.find((t) => t.id === this.input.tool);
    for (const btn of document.querySelectorAll('#toolbar [data-tool]')) {
      btn.classList.toggle('active', btn.dataset.tool === this.input.tool);
    }
    const hint = document.getElementById('hint');
    if (hint && tool) hint.textContent = tool.hint;
  }

  syncStatus() {
    const score = document.getElementById('score');
    if (score) score.textContent = `SCORE ${this.score}${this.paused ? ' · PAUSED' : ''}`;
    const parts = document.getElementById('parts');
    if (parts) parts.textContent = `Parts ${this.world.parts.length}`;
    const stability = document.getElementById('stability');
    if (stability) {
      const total = this.world.beams.length + this.beamsBroken;
      const pct = total === 0 ? 100 : Math.max(0, Math.round((this.world.beams.length / total) * 100));
      stability.textContent = `Stability ${pct}%`;
    }
    const gravity = document.getElementById('gravity');
    if (gravity) gravity.textContent = `Gravity: ${GRAVITY_MODES[this.gravityMode].name}`;
    const wind = document.getElementById('wind');
    if (wind) wind.textContent = `Wind: ${this.world.windOn ? 'on' : 'off'}`;
    for (const c of CHALLENGES) {
      const el = document.getElementById(`chal-${c.id}`);
      if (!el) continue;
      const state = this.challenges.states[c.id];
      el.textContent = `${c.name} ${state.done ? 'DONE +' + c.points : Math.round(state.progress * 100) + '%'}`;
      el.classList.toggle('done', state.done);
    }
  }

  onPlaced(points) {
    this.score += points;
    this.fx.floatAt(this.input.mouse.x, this.input.mouse.y - 14, `+${points}`);
  }

  setPaused(paused) {
    this.paused = paused;
  }

  togglePause() {
    this.paused = !this.paused;
  }

  cycleGravity() {
    this.gravityMode = (this.gravityMode + 1) % GRAVITY_MODES.length;
    this.world.gravity = GRAVITY_MODES[this.gravityMode].value;
  }

  toggleWind() {
    this.world.windOn = !this.world.windOn;
  }

  fireWreckingBall() {
    const old = this.world.parts.find((p) => p.kind === 'wreck');
    if (old) this.world.removePart(old);
    makeWreckingBall(this.world, 640);
    this.sounds.pop();
  }

  fireQuake() {
    this.world.quake = 1;
    this.sounds.thud(900);
  }

  launchCart() {
    makeLaunchCart(this.world);
    this.sounds.pop();
  }

  buildDemo() {
    makeDemoTower(this.world, this.rng);
    this.sounds.pop();
  }

  clearAll() {
    this.world.clearParts();
    this.challenges = new ChallengeBook();
    this.banner = null;
  }

  resetScene() {
    this.world.clearParts();
    this.challenges = new ChallengeBook();
    this.score = 0;
    this.beamsBroken = 0;
    makeDemoTower(this.world, this.rng);
    makeDemoBridge(this.world);
  }

  newChallengeBook() {
    return new ChallengeBook();
  }

  showBanner(text, sub) {
    this.banner = { text, sub, life: 3, max: 3 };
  }

  handleEvents(events) {
    for (const e of events) {
      if (e.type === 'break') {
        this.beamsBroken += 1;
        this.fx.dustAt(this.rng, e.x, e.y, 8);
        this.fx.flashAt(e.x, e.y);
        this.sounds.snap();
      } else if (e.type === 'hit' && e.hard > 320) {
        const now = this.world.time;
        if (now - this.lastThudAt > 0.08) {
          this.lastThudAt = now;
          this.fx.dustAt(this.rng, e.x, e.y, 4, 40);
          this.sounds.thud(e.hard);
        }
      }
    }
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.lastFrameAt) / 1000 || 0.016);
    this.lastFrameAt = now;
    if (!this.shotMode) {
      if (!this.paused) {
        this.world.step(dt);
        this.challenges.update(this.world, dt);
        for (const id of this.challenges.justCompleted) {
          const challenge = CHALLENGES.find((c) => c.id === id);
          this.score += challenge.points;
          this.showBanner(`${challenge.name.toUpperCase()} COMPLETE!`, `+${challenge.points} points — nice building`);
          this.sounds.fanfare();
        }
      }
      this.handleEvents(this.world.takeEvents());
      this.fx.update(dt);
      if (this.banner) {
        this.banner.life -= dt;
        if (this.banner.life <= 0) this.banner = null;
      }
    }
    this.renderer.draw(this);
    this.syncStatus();
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    if (this.shotMode) {
      stageShot(SHOT, this.world, this);
      this.renderer.draw(this);
      this.syncStatus();
    } else {
      this.resetScene();
    }
    requestAnimationFrame((t) => this.frame(t));
  }
}

const game = new Game();
game.start();
