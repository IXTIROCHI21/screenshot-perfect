import Matter, { type Body as PhysicsBody, type Engine as PhysicsEngine } from 'matter-js';
import { pumpRocket, type GameId, type Player } from './rules';

const { Bodies, Body, Composite, Engine } = Matter;

export type Palette = Record<'ink' | 'paper' | 'sky' | 'ground' | 'blue' | 'blueLight' | 'red' | 'redLight' | 'yellow' | 'muted' | 'line' | 'white', string>;
type Orb = { x: number; y: number; vx: number; vy: number; owner: Player; life: number };
type Meteor = { x: number; y: number; speed: number; lane: Player };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };
const W = 1000, H = 460;
export class BattleEngine {
  time = 0;
  done = false;
  held: [boolean, boolean] = [false, false];
  private cooldown: [number, number] = [0, 0];
  private shots: Orb[] = [];
  private sparks: Spark[] = [];
  private meteors: Meteor[] = [];
  private alive: [boolean, boolean] = [true, true];
  private flip: [boolean, boolean] = [false, false];
  private y: [number, number] = [345, 345];
  private progress: [number, number] = [0, 0];
  private side: [number, number] = [0, 0];
  private jump: [number, number] = [0, 0];
  private heat: [number, number] = [0, 0];
  private locked: [boolean, boolean] = [false, false];
  private rope = 0;
  private shake = 0;
  private nextMeteor = 0.7;
  private physics: PhysicsEngine | null = null;
  private wrestlers: PhysicsBody[] = [];
  constructor(public game: GameId, private palette: Palette, private onWin: (winner: Player | 'draw') => void, private sound: (kind: 'tap' | 'hit') => void) {
    if (game === 'sumo') {
      this.physics = Engine.create({ gravity: { x: 0, y: 0 } });
      this.wrestlers = [Bodies.circle(400, 260, 42, { frictionAir: 0.035, restitution: 0.8 }), Bodies.circle(600, 260, 42, { frictionAir: 0.035, restitution: 0.8 })];
      Composite.add(this.physics.world, this.wrestlers);
    }
  }
  input(player: Player, down: boolean) {
    this.held[player] = down;
    if (!down || this.done) return;
    if (this.game === 'laser' && this.cooldown[player] <= 0) {
      const angle = this.aim(player); const x = player === 0 ? 220 : 780;
      this.shots.push({ x: x + Math.cos(angle) * 75, y: 265 + Math.sin(angle) * 75, vx: Math.cos(angle) * 780, vy: Math.sin(angle) * 780, owner: player, life: 1.8 });
      this.cooldown[player] = 0.42; this.sound('tap');
    } else if (this.game === 'gravity') { this.flip[player] = !this.flip[player]; this.sound('tap'); }
    else if (this.game === 'meteor' && this.cooldown[player] <= 0) { this.side[player] = 1 - this.side[player]; this.jump[player] = 0.48; this.cooldown[player] = 0.3; this.sound('tap'); }
    else if (this.game === 'tug') { this.rope += player === 0 ? -15 : 15; this.emit(500 + this.rope, 290, this.color(player), 3); this.sound('tap'); }
    else if (this.game === 'rocket') {
      const result = pumpRocket(this.heat[player], this.progress[player], this.locked[player]);
      this.heat[player] = result.heat; this.progress[player] = result.altitude; this.locked[player] = result.locked;
      this.emit(player === 0 ? 280 : 720, 350 - this.progress[player] * 260, this.palette.yellow, 9); this.sound(result.locked ? 'hit' : 'tap');
    }
  }
  private color(player: Player) { return player === 0 ? this.palette.blue : this.palette.red; }
  private aim(player: Player) { return (player === 0 ? 0 : Math.PI) + Math.sin(this.time * 2.1 + player * 0.7) * 0.8; }
  private emit(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) this.sparks.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 200, life: 0.7, color });
  }
  private finish(winner: Player | 'draw') {
    if (this.done) return;
    this.done = true; this.shake = 14; this.sound('hit');
    if (winner !== 'draw') this.emit(winner === 0 ? 250 : 750, 200, this.color(winner), 55);
    this.onWin(winner);
  }
  private survival() {
    if (!this.alive[0] && !this.alive[1]) this.finish('draw');
    else if (!this.alive[0]) this.finish(1);
    else if (!this.alive[1]) this.finish(0);
  }
  update(dt: number) {
    this.sparks = this.sparks.filter(s => { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 360 * dt; return s.life > 0; });
    this.shake = Math.max(0, this.shake - dt * 30);
    if (this.done) return;
    this.time += dt;
    for (const p of [0, 1] as const) { this.cooldown[p] -= dt; this.jump[p] = Math.max(0, this.jump[p] - dt); }
    switch (this.game) {
      case 'laser':
        this.shots = this.shots.filter(s => {
          s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
          const target = s.owner === 0 ? 780 : 220;
          if (Math.hypot(s.x - target, s.y - 272) < 49) { this.emit(target, 270, this.color(s.owner === 0 ? 1 : 0), 30); this.finish(s.owner); return false; }
          return s.life > 0 && s.x > 0 && s.x < W && s.y > 0 && s.y < 390;
        });
        break;
      case 'gravity':
        for (const p of [0, 1] as const) {
          this.progress[p] += dt * 160;
          const target = this.flip[p] ? 130 : 337;
          this.y[p] += Math.sign(target - this.y[p]) * Math.min(Math.abs(target - this.y[p]), dt * 660);
          for (let i = 0; i < 12; i++) {
            const obstacle = 370 + i * 230;
            if (Math.abs(this.progress[p] - obstacle) < 32 && (i % 2 === 0 ? this.y[p] > 305 : this.y[p] < 165)) this.alive[p] = false;
          }
        }
        this.survival();
        if (!this.done && this.progress[0] >= 3100) this.finish(this.progress[0] === this.progress[1] ? 'draw' : this.progress[0] > this.progress[1] ? 0 : 1);
        break;
      case 'sumo': {
        const a = this.wrestlers[0], b = this.wrestlers[1];
        if (this.physics && a && b) {
          for (const p of [0, 1] as const) {
            const body = p === 0 ? a : b, rival = p === 0 ? b : a;
            if (this.held[p] && this.cooldown[p] <= 0) {
              const angle = Math.atan2(rival.position.y - body.position.y, rival.position.x - body.position.x);
              Body.applyForce(body, body.position, { x: Math.cos(angle) * 0.16, y: Math.sin(angle) * 0.16 + Math.sin(this.time * 1.5 + p) * 0.055 });
              this.cooldown[p] = 0.28; this.emit(body.position.x, body.position.y, this.color(p), 4);
            }
          }
          Engine.update(this.physics, dt * 1000);
          const radius = Math.max(45, 210 - this.time * 6);
          for (const p of [0, 1] as const) { const body = p === 0 ? a : b; if (Math.hypot(body.position.x - 500, body.position.y - 245) > radius + 12) this.alive[p] = false; }
          this.survival();
        }
        break;
      }
      case 'meteor':
        if (this.time >= this.nextMeteor) {
          this.nextMeteor = this.time + Math.max(0.28, 0.9 - this.time * 0.025);
          const choice = Math.random() > 0.5 ? 0 : 1;
          for (const p of [0, 1] as const) this.meteors.push({ x: (p === 0 ? 250 : 750) + (choice === 0 ? -70 : 70), y: -45, speed: 170 + this.time * 13, lane: p });
        }
        this.meteors = this.meteors.filter(m => {
          m.y += m.speed * dt;
          const x = (m.lane === 0 ? 250 : 750) + (this.side[m.lane] === 0 ? -70 : 70);
          const y = 326 - Math.sin(this.jump[m.lane] / 0.48 * Math.PI) * 65;
          if (Math.hypot(x - m.x, y - m.y) < 42) { this.alive[m.lane] = false; this.emit(x, y, this.color(m.lane), 20); return false; }
          return m.y < 410;
        }); this.survival(); break;
      case 'tug':
        if (Math.abs(this.rope) >= 170) this.finish(this.rope < 0 ? 0 : 1);
        if (this.time > 20) this.finish(Math.abs(this.rope) < 5 ? 'draw' : this.rope < 0 ? 0 : 1);
        break;
      case 'rocket':
        for (const p of [0, 1] as const) {
          this.heat[p] = Math.max(0, this.heat[p] - dt * (this.locked[p] ? 0.28 : 0.43));
          if (this.locked[p] && this.heat[p] <= 0.15) this.locked[p] = false;
          if (this.progress[p] >= 1) this.finish(p);
        } break;
    }
    if (!this.done && this.time >= 30) this.finish('draw');
  }
  private rect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, radius = 0, stroke = false) {
    c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, radius); c.fill();
    if (stroke) { c.strokeStyle = this.palette.ink; c.lineWidth = 3; c.stroke(); }
  }
  private circle(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke = false) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
    if (stroke) { c.strokeStyle = this.palette.ink; c.lineWidth = 3; c.stroke(); }
  }
  private line(c: CanvasRenderingContext2D, x: number, y: number, xx: number, yy: number, color: string, width: number) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(xx, yy); c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.stroke();
  }
  private text(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
    c.font = `900 ${size}px 'Barlow Condensed', sans-serif`; c.textAlign = 'center'; c.fillStyle = color; c.fillText(text, x, y);
  }
  private robot(c: CanvasRenderingContext2D, x: number, y: number, player: Player, scale = 1, angle?: number) {
    const p = this.palette, color = this.color(player);
    c.save(); c.translate(x, y); c.scale(scale, scale);
    this.rect(c, -32, 22, 22, 40, p.ink, 7); this.rect(c, 10, 22, 22, 40, p.ink, 7);
    this.rect(c, -41, 55, 33, 12, color, 4, true); this.rect(c, 8, 55, 33, 12, color, 4, true);
    this.rect(c, -39, -12, 78, 51, color, 12, true);
    this.rect(c, -47, -67, 94, 69, color, 15, true);
    this.line(c, 0, -67, 0, -82, p.ink, 5); this.circle(c, 0, -86, 7, p.yellow, true);
    this.rect(c, -33, -52, 66, 31, p.ink, 8);
    this.rect(c, player === 0 ? 8 : -25, -44, 17, 14, p.white, 3);
    this.rect(c, player === 0 ? -18 : 8, -44, 10, 14, p.white, 3);
    this.rect(c, -13, 6, 26, 17, p.white, 3); this.circle(c, 0, 14, 5, color);
    if (angle !== undefined) {
      const armX = Math.cos(angle) * 53, armY = Math.sin(angle) * 53;
      this.line(c, 0, -7, armX, armY - 7, p.ink, 24); this.line(c, 0, -7, armX, armY - 7, color, 17);
      c.save(); c.translate(armX, armY - 7); c.rotate(angle); this.rect(c, 0, -10, 39, 20, p.ink, 4); this.rect(c, 24, -7, 18, 14, p.yellow, 2, true); c.restore();
    } else { this.circle(c, -45, 10, 13, color, true); this.circle(c, 45, 10, 13, color, true); }
    c.restore();
  }
  private cloud(c: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
    c.save(); c.translate(x, y); c.scale(scale, scale);
    this.circle(c, 0, 0, 24, this.palette.white); this.circle(c, 25, -13, 31, this.palette.white); this.circle(c, 54, 0, 24, this.palette.white); this.rect(c, 0, 0, 55, 23, this.palette.white, 4); c.restore();
  }
  private landscape(c: CanvasRenderingContext2D) {
    const p = this.palette;
    this.rect(c, 0, 0, W, H, p.sky);
    this.circle(c, 500, 165, 110, p.yellow);
    this.cloud(c, 80, 80, 0.8); this.cloud(c, 795, 96, 1.1); this.cloud(c, 620, 50, 0.6);
    for (const [x, y, w, h] of [[25, 255, 100, 125], [140, 290, 105, 90], [755, 285, 110, 95], [880, 235, 95, 145]]) {
      if (x === undefined || y === undefined || w === undefined || h === undefined) continue;
      this.rect(c, x, y, w, h, p.ground, 8);
      for (let a = 0; a < 3; a++) this.rect(c, x + 15 + a * 23, y + 18, 10, 16, p.sky, 2);
    }
    this.rect(c, 0, 375, W, 85, p.ground);
    this.line(c, 0, 375, W, 375, p.ink, 3);
    for (let x = 20; x < W; x += 80) this.line(c, x, 397, x + 30, 397, p.line, 2);
    for (let x = 60; x < W; x += 100) this.line(c, x, 435, x + 15, 435, p.line, 2);
  }
  draw(c: CanvasRenderingContext2D, preview = false, hero = false) {
    const p = this.palette;
    c.save();
    c.fillStyle = p.sky; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    const scale = Math.min(c.canvas.width / W, c.canvas.height / H);
    c.translate((c.canvas.width - W * scale) / 2, (c.canvas.height - H * scale) / 2);
    c.scale(scale, scale);
    if (this.shake > 0) c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    this.landscape(c);
    switch (this.game) {
      case 'laser': {
        if (hero) {
          this.circle(c, 500, 184, 57, p.paper, true); this.text(c, 'VS', 500, 205, 61, p.ink);
          this.rect(c, 137, 346, 160, 29, p.blue, 5, true); this.rect(c, 703, 346, 160, 29, p.red, 5, true);
          this.robot(c, 218, 268 + Math.sin(this.time * 2) * 3, 0, 1.2, -0.19);
          this.robot(c, 782, 268 + Math.sin(this.time * 2 + 1) * 3, 1, 1.2, Math.PI + 0.19);
          this.line(c, 325, 235, 395, 219, p.blue, 7); this.line(c, 674, 235, 604, 219, p.red, 7);
          this.text(c, '✦', 392, 202, 38, p.yellow); this.text(c, '✦', 612, 202, 38, p.yellow);
        } else {
          this.robot(c, 220, 272, 0, 1, preview ? -0.2 : this.aim(0));
          this.robot(c, 780, 272, 1, 1, preview ? Math.PI + 0.2 : this.aim(1));
          for (const s of this.shots) this.line(c, s.x, s.y, s.x - s.vx * 0.045, s.y - s.vy * 0.045, this.color(s.owner), 8);
          if (preview) { this.line(c, 315, 250, 435, 230, p.blue, 10); this.line(c, 680, 250, 575, 230, p.red, 10); }
        }
        break;
      }
      case 'gravity':
        this.rect(c, 0, 0, W, H, p.sky);
        for (const player of [0, 1] as const) {
          const base = player * 205;
          this.rect(c, 35, base + 37, 930, 160, player === 0 ? p.blueLight : p.redLight, 8);
          this.line(c, 35, base + 37, 965, base + 37, p.ink, 4); this.line(c, 35, base + 197, 965, base + 197, p.ink, 4);
          const travel = preview ? 0 : this.progress[player];
          for (let i = 0; i < 15; i++) {
            const x = 180 + 370 + i * 230 - travel; if (x < 25 || x > 970) continue;
            const bottom = i % 2 === 0;
            c.beginPath(); c.moveTo(x - 28, base + (bottom ? 197 : 37)); c.lineTo(x, base + (bottom ? 157 : 77)); c.lineTo(x + 28, base + (bottom ? 197 : 37)); c.closePath(); c.fillStyle = p.ink; c.fill();
          }
          const y = preview ? base + 146 : base + 72 + (this.y[player] - 130) / 207 * 77;
          this.robot(c, 180, y, player, 0.48);
          if (!preview) { this.text(c, `${Math.min(100, Math.round(travel / 31))}%`, 900, base + 120, 26, this.color(player)); }
          if (travel > 2550) { this.line(c, 180 + 3100 - travel, base + 37, 180 + 3100 - travel, base + 197, p.yellow, 9); }
        } break;
      case 'sumo': {
        this.rect(c, 0, 0, W, H, p.redLight);
        const radius = preview ? 190 : Math.max(45, 210 - this.time * 6);
        this.circle(c, 500, 245, radius + 12, p.ink); this.circle(c, 500, 245, radius, p.paper);
        c.setLineDash([10, 12]); c.beginPath(); c.arc(500, 245, Math.max(8, radius - 25), 0, Math.PI * 2); c.strokeStyle = p.line; c.lineWidth = 3; c.stroke(); c.setLineDash([]);
        for (const player of [0, 1] as const) {
          const body = this.wrestlers[player]; const x = preview ? 425 + player * 150 : body?.position.x ?? 425 + player * 150; const y = preview ? 245 : body?.position.y ?? 245;
          this.circle(c, x, y + 9, 44, p.ink); this.circle(c, x, y, 43, this.color(player), true);
          this.rect(c, x - 27, y - 12, 54, 22, p.ink, 7); this.circle(c, x - 12, y - 1, 5, p.white); this.circle(c, x + 12, y - 1, 5, p.white);
          this.rect(c, x - 19, y + 23, 38, 12, p.white, 3);
        } break;
      }
      case 'meteor':
        this.rect(c, 0, 0, W, H, p.blueLight);
        for (let i = 0; i < 16; i++) this.circle(c, (i * 139 + 30) % W, (i * 63) % 220, 3, p.white);
        for (const player of [0, 1] as const) {
          const center = player === 0 ? 250 : 750;
          this.rect(c, center - 145, 362, 290, 33, p.ink, 8); this.rect(c, center - 145, 352, 290, 24, this.color(player), 6, true);
          this.robot(c, center + (this.side[player] === 0 ? -70 : 70), 316 - Math.sin(this.jump[player] / 0.48 * Math.PI) * 65, player, 0.57);
        }
        for (const m of preview ? [{ x: 310, y: 150, speed: 1, lane: 0 }, { x: 700, y: 100, speed: 1, lane: 1 }] : this.meteors) {
          this.line(c, m.x + 28, m.y - 70, m.x, m.y, p.yellow, 27); this.circle(c, m.x, m.y, 23, p.red, true); this.circle(c, m.x - 6, m.y - 5, 7, p.yellow);
        } break;
      case 'tug': {
        this.rect(c, 355, 375, 290, 85, p.ink); this.rect(c, 390, 405, 220, 55, p.blueLight);
        this.line(c, 150, 280, 850, 280, p.ink, 12); this.line(c, 150, 277, 850, 277, p.yellow, 7);
        this.robot(c, 225 + this.rope * 0.55, 290, 0, 0.9); this.robot(c, 775 + this.rope * 0.55, 290, 1, 0.9);
        this.line(c, 500 + this.rope, 248, 500 + this.rope, 303, p.ink, 4);
        c.beginPath(); c.moveTo(500 + this.rope, 246); c.lineTo(540 + this.rope, 261); c.lineTo(500 + this.rope, 278); c.fillStyle = p.red; c.fill();
        this.line(c, 330, 355, 330, 374, p.blue, 5); this.line(c, 670, 355, 670, 374, p.red, 5);
        break;
      }
      case 'rocket':
        this.rect(c, 0, 0, W, H, p.blueLight);
        for (let i = 0; i < 25; i++) this.circle(c, (i * 137 + 40) % W, (i * 59 + 20) % 350, 2 + i % 3, p.white);
        this.line(c, 70, 53, 930, 53, p.ink, 2); this.text(c, 'SPACE', 500, 42, 24, p.ink);
        for (const player of [0, 1] as const) {
          const x = player === 0 ? 280 : 720, y = 320 - (preview ? player * 0.2 : this.progress[player]) * 260;
          this.line(c, x, y + 40, x, y + 80 + Math.sin(this.time * 30) * 15, p.yellow, 32);
          this.rect(c, x - 27, y - 53, 54, 101, p.white, 24, true); this.circle(c, x, y - 16, 16, this.color(player), true);
          c.beginPath(); c.moveTo(x - 27, y + 13); c.lineTo(x - 50, y + 55); c.lineTo(x - 24, y + 43); c.moveTo(x + 27, y + 13); c.lineTo(x + 50, y + 55); c.lineTo(x + 24, y + 43); c.fillStyle = this.color(player); c.fill();
          this.rect(c, x - 90, 404, 180, 15, p.white, 5, true); this.rect(c, x - 87, 407, 174 * (preview ? 0.5 : this.heat[player]), 9, this.locked[player] ? p.red : this.color(player), 3);
          this.rect(c, x + 49, 404, 41, 15, p.redLight, 2); this.line(c, x + 49, 404, x + 49, 419, p.red, 2);
          if (this.locked[player]) this.text(c, 'HOT!', x, 392, 24, p.red);
        } break;
    }
    for (const s of this.sparks) this.rect(c, s.x, s.y, 6, 6, s.color, 1);
    c.restore();
  }
  dispose() { if (this.physics) { Composite.clear(this.physics.world, false); Engine.clear(this.physics); } }
}
export function readPalette(): Palette {
  const s = getComputedStyle(document.documentElement);
  const token = (name: string) => s.getPropertyValue(`--${name}`).trim();
  return { ink: token('foreground'), paper: token('background'), sky: token('arena-sky'), ground: token('arena-ground'), blue: token('player-blue'), blueLight: token('player-blue-light'), red: token('player-red'), redLight: token('player-red-light'), yellow: token('arcade-yellow'), muted: token('muted-foreground'), line: token('arena-line'), white: token('card') };
}
