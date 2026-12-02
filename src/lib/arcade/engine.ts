import Matter, { type Body as PhysicsBody, type Engine as PhysicsEngine } from 'matter-js';
import { type GameId, type Player } from './rules';
import { ArcadeArt, type Palette } from './art';
import { ArcadeBot, type BotObservation } from './ai';
import { type Equipment } from './shop';
export { readPalette, type Palette } from './art';
const { Bodies, Body, Composite, Engine } = Matter;
const W = 1000, H = 460;
const random = (a: number, b: number) => a + Math.random() * (b - a);
type Orb = { x: number; y: number; vx: number; vy: number; owner: Player; life: number; bounce: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };
type Trap = { distance: number; floor: boolean };
type Target = { x: number; y: number; speed: number; mine: boolean };
export type BattleOptions = { bot?: boolean; score?: number; point?: number; equipment?: [Equipment, Equipment] };
export class BattleEngine {
  time = 0;
  done = false;
  held: [boolean, boolean] = [false, false];
  readonly layout = { x: [random(150, 300), random(700, 850)] as [number, number], y: [random(235, 305), random(235, 305)] as [number, number], wind: random(-45, 45), pad: random(45, 80), traps: Array.from({ length: 14 }, (_, i) => ({ distance: 280 + i * random(190, 225), floor: Math.random() > 0.5 })) };
  private cooldown: [number, number] = [0, 0];
  private charge: [number, number] = [0, 0];
  private fatigue: [number, number] = [0, 0];
  private health: [number, number] = [100, 100];
  private recoil: [number, number] = [0, 0];
  private shots: Orb[] = [];
  private sparks: Spark[] = [];
  private alive: [boolean, boolean] = [true, true];
  private flip: [boolean, boolean] = [false, false];
  private y: [number, number] = [random(70, 120), random(70, 120)];
  private velocity: [number, number] = [0, 0];
  private progress: [number, number] = [random(0, 10), random(0, 10)];
  private targets: Target[] = Array.from({ length: 7 }, (_, i) => ({ x: random(180, 820), y: 170 + i % 3 * 88, speed: random(35, 75) * (i % 2 ? 1 : -1), mine: i > 3 }));
  private shake = 0;
  private hitStop = 0;
  private finishDelay = -1;
  private result: Player | 'draw' = 'draw';
  private physics: PhysicsEngine | null = null;
  private wrestlers: PhysicsBody[] = [];
  private radius = random(190, 215);
  private meteor = { x: random(340, 660), y: -90, next: random(2, 4), warning: 0 };
  private holes: { x: number; y: number }[] = [];
  private bomb = { x: 500, y: 255, vx: random(160, 230) * (Math.random() > 0.5 ? 1 : -1), owner: (Math.random() > 0.5 ? 0 : 1) as Player, fuse: random(6, 10) };
  private art: ArcadeArt;
  private bot: ArcadeBot | null;
  private equipment: [Equipment, Equipment];
  constructor(public game: GameId, palette: Palette, private onWin: (winner: Player | 'draw') => void, private sound: (kind: 'tap' | 'hit') => void, private options: BattleOptions = {}) {
    this.art = new ArcadeArt(palette); this.bot = options.bot ? new ArcadeBot(options.score ?? 0) : null;
    this.equipment = options.equipment ?? [{ skin: 'cyber', trail: 'standard' }, { skin: 'cyber', trail: 'standard' }];
    this.layout.traps.sort((a, b) => a.distance - b.distance);
    if (game === 'sumo') {
      this.physics = Engine.create({ gravity: { x: 0, y: 0 } });
      this.wrestlers = [Bodies.circle(random(390, 430), random(215, 270), 36, { frictionAir: 0.025, restitution: 0.8 }), Bodies.circle(random(570, 610), random(215, 270), 36, { frictionAir: 0.025, restitution: 0.8 })];
      Composite.add(this.physics.world, this.wrestlers);
    }
  }
  private color(p: Player) { return this.art.trail(this.equipment[p], p, this.time); }
  private aim(player: Player, future = 0) {
    const t = this.time + future;
    if (this.game === 'tank') return player === 0 ? -0.2 - (Math.sin(t * 1.25) + 1) * 0.55 : Math.PI + 0.2 + (Math.sin(t * 1.3 + 1) + 1) * 0.55;
    if (this.game === 'harpoon') return Math.PI / 2 + Math.sin(t * 1.65 + player) * 1.15;
    return (player === 0 ? 0 : Math.PI) + Math.sin(t * (1.35 + (this.options.point ?? 0) * 0.035) + player * 0.7) * 0.68;
  }
  private characterY(p: Player) { return this.layout.y[p]; }
  input(player: Player, down: boolean) {
    if (this.done) return;
    const wasHeld = this.held[player]; this.held[player] = down;
    if (this.game === 'boxing' && !down && wasHeld && this.cooldown[player] <= 0) {
      if (this.fatigue[player] > 0.85) { this.cooldown[player] = 0.75; this.charge[player] = 0; return; }
      const opponent = player === 0 ? 1 : 0, upper = this.charge[player] > 0.35;
      const guard = this.held[opponent] && !upper;
      this.health[opponent] -= guard ? 4 : upper ? 34 : 13;
      this.fatigue[player] = Math.min(1, this.fatigue[player] + (upper ? 0.38 : 0.24)); this.cooldown[player] = upper ? 0.68 : 0.23;
      this.recoil[opponent] = upper ? 4 : 2; this.hitStop = 0.06; this.shake = upper ? 12 : 5;
      this.emit(500, 255, this.color(player), upper ? 22 : 8); this.sound('hit'); this.charge[player] = 0;
      return;
    }
    if (!down || wasHeld) return;
    if (['laser', 'tank', 'harpoon'].includes(this.game) && this.cooldown[player] <= 0) {
      const angle = this.aim(player), x = this.layout.x[player], y = this.game === 'harpoon' ? 95 : this.characterY(player) - 5;
      const speed = this.game === 'tank' ? 590 : this.game === 'harpoon' ? 480 : 830;
      this.shots.push({ x: x + Math.cos(angle) * 82, y: y + Math.sin(angle) * 82, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, owner: player, life: this.game === 'laser' ? 2 : 4, bounce: 0 });
      this.cooldown[player] = this.game === 'tank' ? 0.85 : 0.45; this.recoil[player] = 1.5; this.sound('tap');
    } else if (this.game === 'gravity' && this.cooldown[player] <= 0) { this.flip[player] = !this.flip[player]; this.cooldown[player] = 0.16; this.sound('tap'); }
    else if (this.game === 'bomb' && this.cooldown[player] <= 0 && Math.abs(this.bomb.x - this.layout.x[player]) < 160) {
      this.bomb.vx = (player === 0 ? 1 : -1) * Math.min(610, Math.abs(this.bomb.vx) + 80); this.bomb.owner = player === 0 ? 1 : 0;
      this.cooldown[player] = 0.35; this.emit(this.bomb.x, this.bomb.y, this.color(player), 12); this.sound('tap');
    }
  }
  private emit(x: number, y: number, color: string, count: number) { for (let i = 0; i < count; i++) this.sparks.push({ x, y, vx: random(-220, 220), vy: random(-230, 40), life: random(0.3, 0.9), color }); }
  private finish(winner: Player | 'draw') {
    if (this.done) return;
    this.done = true; this.result = winner; this.finishDelay = (this.options.point ?? 0) >= 4 ? 1 : 0.55; this.shake = 16; this.sound('hit');
    if (winner !== 'draw') { this.emit(this.layout.x[winner], 220, this.color(winner), 65); this.recoil[winner === 0 ? 1 : 0] = 9; }
  }
  private survival() { if (!this.alive[0] && !this.alive[1]) this.finish('draw'); else if (!this.alive[0]) this.finish(1); else if (!this.alive[1]) this.finish(0); }
  private shieldY() { return 220 + Math.sin(this.time * 1.6) * 115; }
  private rocketX(p: Player) { return (p === 0 ? 250 : 750) + Math.sin(this.time * 0.9 + p * 2) * 95; }
  private padX(p: Player) { return (p === 0 ? 250 : 750) + Math.sin(this.time * 0.65 + p * 2) * 75; }
  private nextTrap(p: Player): Trap { return this.layout.traps.find(t => t.distance > this.progress[p] - 30) ?? { distance: 4000, floor: false }; }
  private botState(): BotObservation {
    const p = 1, rival = this.wrestlers[0], body = this.wrestlers[1], trap = this.nextTrap(p), x = this.layout.x[p], y = this.characterY(p) - 5;
    let aimError = 0;
    if (this.game === 'laser') aimError = this.aim(p, 0.2) - Math.atan2(this.characterY(0) - y, this.layout.x[0] - x);
    if (this.game === 'tank') {
      const a = this.aim(p, 0.2), flight = (this.layout.x[0] - x) / (Math.cos(a) * 590);
      aimError = (y + Math.sin(a) * 590 * flight + 150 * flight * flight - this.characterY(0)) / 250;
    }
    if (this.game === 'harpoon') {
      const target = this.targets.find(t => !t.mine && t.x > 250 && t.x < 900) ?? this.targets[0];
      if (target) aimError = this.aim(p, 0.2) - Math.atan2(target.y - 95, target.x + target.speed * ((target.y - 95) / 400) - x);
    }
    aimError = Math.atan2(Math.sin(aimError), Math.cos(aimError));
    return { game: this.game, aimError, cooldown: this.cooldown[p], danger: trap.distance - this.progress[p], flip: this.flip[p], desiredFlip: trap.floor, height: this.y[p], velocity: this.velocity[p], health: this.health[p], fatigue: this.fatigue[p], charge: this.charge[p], bombDistance: Math.abs(this.bomb.x - x), ringRisk: body ? Math.hypot(body.position.x + body.velocity.x * 8 - 500, body.position.y + body.velocity.y * 8 - 245) / this.radius : 0, distance: body && rival ? Math.hypot(body.position.x - rival.position.x, body.position.y - rival.position.y) : 100 };
  }
  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 35);
    this.sparks = this.sparks.filter(s => { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 350 * dt; return s.life > 0; });
    for (const p of [0, 1] as const) this.recoil[p] = Math.max(0, this.recoil[p] - dt * 4);
    if (this.done) { if (this.finishDelay > 0) { this.finishDelay -= dt; if (this.finishDelay <= 0) this.onWin(this.result); } return; }
    if (this.hitStop > 0) { this.hitStop -= dt; return; }
    this.time += dt;
    for (const p of [0, 1] as const) this.cooldown[p] -= dt;
    this.bot?.update(dt, this.botState(), down => this.input(1, down));
    if (this.game === 'laser' || this.game === 'tank' || this.game === 'harpoon') {
      if (this.game === 'harpoon') for (const target of this.targets) { target.x += target.speed * dt; if (target.x < 80 || target.x > 920) target.speed *= -1; }
      this.shots = this.shots.filter(s => {
        const oldX = s.x;
        if (this.game === 'tank') { s.vy += 300 * dt; s.vx += this.layout.wind * dt; }
        if (this.game === 'harpoon') s.vx += this.layout.wind * dt * 0.6;
        s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
        if (this.game === 'laser') {
          if ((oldX - 500) * (s.x - 500) <= 0 && Math.abs(s.y - this.shieldY()) < 47) { this.emit(s.x, s.y, this.art.p.plasma, 9); return false; }
          if ((s.y < 25 || s.y > 370 || s.x < 10 || s.x > 990) && s.bounce === 0) { if (s.y < 25 || s.y > 370) s.vy *= -1; else s.vx *= -1; s.bounce++; s.y = Math.max(25, Math.min(370, s.y)); s.x = Math.max(10, Math.min(990, s.x)); }
        }
        if (this.game === 'tank' && s.y >= 360 - Math.sin(s.x / 150) * 15 && s.vy > 0 && s.bounce === 0) { s.y = 353 - Math.sin(s.x / 150) * 15; s.vy *= -0.72; s.vx *= 0.88; s.bounce++; this.emit(s.x, s.y, this.art.p.yellow, 5); }
        if (this.game === 'harpoon') {
          for (const target of this.targets) if (Math.hypot(s.x - target.x, s.y - target.y) < (target.mine ? 24 : 32)) { this.emit(target.x, target.y, target.mine ? this.art.p.red : this.art.p.yellow, 24); this.finish(target.mine ? s.owner === 0 ? 1 : 0 : s.owner); return false; }
        } else {
          const opponent = s.owner === 0 ? 1 : 0;
          if (Math.hypot(s.x - this.layout.x[opponent], s.y - this.characterY(opponent)) < (this.game === 'tank' ? 42 : 35)) { this.finish(s.owner); return false; }
        }
        return s.life > 0 && s.x > -25 && s.x < W + 25 && s.y > -160 && s.y < H;
      });
    } else if (this.game === 'gravity') {
      for (const p of [0, 1] as const) {
        this.progress[p] += dt * (170 + (this.options.point ?? 0) * 16);
        const target = this.flip[p] ? 75 : 175;
        this.y[p] = this.y[p] < 130 && this.time < 0.1 ? 175 : this.y[p];
        this.y[p] += Math.sign(target - this.y[p]) * Math.min(Math.abs(target - this.y[p]), dt * 520);
        for (const trap of this.layout.traps) if (Math.abs(this.progress[p] - trap.distance) < 27 && (trap.floor ? this.y[p] > 150 : this.y[p] < 100)) { this.alive[p] = false; this.emit(180, p * 215 + this.y[p], this.color(p), 18); }
      }
      this.survival();
      if (!this.done && Math.max(...this.progress) >= 3200) this.finish(this.progress[0] > this.progress[1] ? 0 : 1);
    } else if (this.game === 'rocket') {
      for (const p of [0, 1] as const) {
        this.velocity[p] += (this.held[p] ? -155 : 100) * dt;
        this.velocity[p] = Math.max(-130, Math.min(175, this.velocity[p])); this.y[p] += this.velocity[p] * dt;
        if (this.y[p] < 35) { this.y[p] = 35; this.velocity[p] = Math.max(0, this.velocity[p]); }
        if (this.y[p] >= 330) {
          if (Math.abs(this.rocketX(p) - this.padX(p)) < Math.max(20, this.layout.pad - this.time * 0.8) / 2 && this.velocity[p] < 75) this.finish(p);
          else { this.alive[p] = false; this.emit(this.rocketX(p), 330, this.art.p.fire, 40); }
        }
        for (let i = 0; i < 2; i++) { const ax = (p === 0 ? 250 : 750) + Math.sin(this.time * 0.5 + i * 3 + p) * 150, ay = 170 + i * 70; if (Math.hypot(this.rocketX(p) - ax, this.y[p] - ay) < 31) { this.alive[p] = false; this.emit(ax, ay, this.art.p.fire, 20); } }
      }
      this.survival();
    } else if (this.game === 'boxing') {
      for (const p of [0, 1] as const) { this.fatigue[p] = Math.max(0, this.fatigue[p] - dt * 0.18); if (this.held[p]) this.charge[p] += dt; if (this.health[p] <= 0) this.alive[p] = false; }
      this.survival();
    } else if (this.game === 'bomb') {
      this.bomb.fuse -= dt; this.bomb.x += this.bomb.vx * dt;
      this.bomb.y = 250 + Math.sin(this.time * 2.6) * (35 + Math.sin(this.time * 0.8) * 25);
      if (this.bomb.x <= this.layout.x[0]) { this.bomb.x = this.layout.x[0]; this.bomb.vx = 0; this.bomb.owner = 0; }
      if (this.bomb.x >= this.layout.x[1]) { this.bomb.x = this.layout.x[1]; this.bomb.vx = 0; this.bomb.owner = 1; }
      if (this.bomb.fuse <= 0) this.finish(this.bomb.owner === 0 ? 1 : 0);
    } else if (this.game === 'sumo') {
      const a = this.wrestlers[0], b = this.wrestlers[1];
      if (this.physics && a && b) {
        for (const p of [0, 1] as const) {
          const body = p === 0 ? a : b, rival = p === 0 ? b : a;
          Body.applyForce(body, body.position, { x: Math.sin(this.time * 0.8) * 0.0009, y: Math.cos(this.time) * 0.0007 });
          if (this.held[p] && this.cooldown[p] <= 0) { const angle = Math.atan2(rival.position.y - body.position.y, rival.position.x - body.position.x); Body.applyForce(body, body.position, { x: Math.cos(angle) * 0.09, y: Math.sin(angle) * 0.09 }); this.cooldown[p] = 0.28; this.emit(body.position.x, body.position.y, this.color(p), 3); }
        }
        Engine.update(this.physics, Math.min(dt * 1000, 16.667)); this.radius -= dt * 3;
        if (this.time > this.meteor.next) { this.meteor.warning += dt; if (this.meteor.warning > 0.9) { this.meteor.y += dt * 650; if (this.meteor.y > 230) { const hole = { x: this.meteor.x, y: random(175, 310) }; this.holes.push(hole); this.emit(hole.x, hole.y, this.art.p.ice, 35); this.shake = 10; this.radius -= 12; this.meteor = { x: random(335, 665), y: -90, next: this.time + random(2, 4), warning: 0 }; } } }
        for (const p of [0, 1] as const) { const body = p === 0 ? a : b; if (Math.hypot(body.position.x - 500, body.position.y - 245) > this.radius + 7 || this.holes.some(h => Math.hypot(body.position.x - h.x, body.position.y - h.y) < 24)) this.alive[p] = false; }
        this.survival();
      }
    }
    if (!this.done && this.time >= 35) {
      if (this.game === 'boxing') this.finish(this.health[0] === this.health[1] ? 'draw' : this.health[0] > this.health[1] ? 0 : 1);
      else this.finish('draw');
    }
  }
  draw(c: CanvasRenderingContext2D, preview = false, hero = false) {
    const a = this.art, p = a.p;
    c.save(); c.fillStyle = ['rocket', 'sumo', 'gravity', 'bomb'].includes(this.game) ? p.space : this.game === 'harpoon' ? p.sea : p.sky; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    const scale = Math.min(c.canvas.width / W, c.canvas.height / H); c.translate((c.canvas.width - W * scale) / 2, (c.canvas.height - H * scale) / 2); c.scale(scale, scale);
    if (this.shake > 0) c.translate(random(-this.shake, this.shake) * 0.5, random(-this.shake, this.shake) * 0.5);
    a.background(c, this.game, this.time);
    const robot = (x: number, y: number, player: Player, size = 1, angle?: number) => a.character(c, x, y, player, this.equipment[player], this.time, size, angle, this.recoil[player]);
    if (this.game === 'laser') {
      for (const player of [0, 1] as const) { const x = hero ? player === 0 ? 230 : 770 : this.layout.x[player], y = hero ? 280 : this.characterY(player); a.rect(c, x - 75, y + 66, 150, 377 - y - 66, p.metalDark, 3); a.rect(c, x - 78, y + 62, 156, 12, this.color(player), 3); robot(x, y, player, hero ? 1.25 : 1, hero ? player === 0 ? -0.17 : Math.PI + 0.17 : this.aim(player)); }
      if (hero) { a.circle(c, 500, 170, 53, p.paper); a.text(c, 'VS', 500, 190, 57, p.ink); a.line(c, 333, 241, 410, 225, p.blue, 7); a.line(c, 668, 241, 590, 225, p.red, 7); }
      else { c.globalAlpha = 0.55; c.shadowColor = p.plasma; c.shadowBlur = 20; a.rect(c, 490, this.shieldY() - 47, 20, 94, p.plasma, 10); c.shadowBlur = 0; c.globalAlpha = 1; }
    } else if (this.game === 'tank') {
      c.beginPath(); c.moveTo(0, 460); for (let x = 0; x <= 1000; x += 10) c.lineTo(x, 360 - Math.sin(x / 150) * 15); c.lineTo(1000, 460); c.closePath(); c.fillStyle = p.ground; c.fill();
      for (const player of [0, 1] as const) { const x = this.layout.x[player], y = this.characterY(player); a.rect(c, x - 67, y + 25, 134, 45, p.metalDark, 20, true); for (let i = 0; i < 5; i++) a.circle(c, x - 45 + i * 23, y + 48, 13, p.metal); a.rect(c, x - 60, y, 120, 35, this.color(player), 7, true); robot(x, y - 11, player, 0.48); const angle = this.aim(player); a.line(c, x, y + 3, x + Math.cos(angle) * 90, y + 3 + Math.sin(angle) * 90, p.metalDark, 18); a.line(c, x, y + 1, x + Math.cos(angle) * 90, y + 1 + Math.sin(angle) * 90, p.metal, 10); }
      a.text(c, `${this.layout.wind < 0 ? '←' : '→'} ${Math.abs(Math.round(this.layout.wind))}`, 500, 56, 27, p.ink);
    } else if (this.game === 'gravity') {
      for (const player of [0, 1] as const) { const base = player * 215, travel = preview ? 0 : this.progress[player]; c.globalAlpha = 0.14; a.rect(c, 30, base + 30, 940, 172, this.color(player), 4); c.globalAlpha = 1; a.line(c, 30, base + 32, 970, base + 32, p.metal, 5); a.line(c, 30, base + 201, 970, base + 201, p.metal, 5);
        for (const trap of this.layout.traps) { const x = 180 + trap.distance - travel; if (x < 30 || x > 970) continue; const y = base + (trap.floor ? 201 : 32); a.line(c, x, y, x, y + (trap.floor ? -39 : 39), p.fire, 8); a.circle(c, x, y, 10, p.metalDark); }
        for (let i = 0; i < 14; i++) { const x = i * 80 - travel % 80; if (x < 165) { c.save(); c.translate(x, base + 205 + Math.max(0, 170 - x) * 0.4); c.rotate((170 - x) * 0.003); a.rect(c, 0, 0, 70, 9, p.metalDark, 2); c.restore(); } }
        robot(180, base + (preview ? 155 : this.y[player]) - 13, player, 0.45); if (!preview) a.text(c, `${Math.min(100, Math.round(travel / 32))}%`, 900, base + 120, 27, p.white);
      }
    } else if (this.game === 'rocket') {
      for (const player of [0, 1] as const) { const x = preview ? player === 0 ? 250 : 750 : this.rocketX(player), y = preview ? 180 : this.y[player]; const pad = this.padX(player), width = Math.max(20, this.layout.pad - this.time * 0.8); a.line(c, pad, 361, pad, 408, p.metal, 7); a.rect(c, pad - width / 2, 357, width, 12, this.color(player), 4); c.setLineDash([6, 8]); a.line(c, pad - width / 2, 342, pad + width / 2, 342, p.plasma, 3); c.setLineDash([]);
        if (this.held[player] || preview) { a.line(c, x, y + 38, x, y + 70 + Math.sin(this.time * 30) * 10, p.fire, 19); a.line(c, x, y + 38, x, y + 58, p.yellow, 10); }
        a.rect(c, x - 22, y - 42, 44, 79, p.metal, 20, true); a.circle(c, x, y - 13, 13, this.color(player)); a.rect(c, x - 37, y + 15, 17, 29, this.color(player), 3, true); a.rect(c, x + 20, y + 15, 17, 29, this.color(player), 3, true);
        for (let i = 0; i < 2; i++) { const ax = (player === 0 ? 250 : 750) + Math.sin(this.time * 0.5 + i * 3 + player) * 150, ay = 170 + i * 70; a.circle(c, ax, ay, 20, p.metalDark); a.circle(c, ax - 5, ay - 6, 8, p.metal); }
        if (!preview) a.text(c, `${Math.round(this.velocity[player])} ↓`, player === 0 ? 100 : 900, 50, 23, this.velocity[player] > 75 ? p.red : p.plasma);
      }
    } else if (this.game === 'boxing') {
      const offset = Math.sin(this.time * 1.4) * 30; a.rect(c, 220 + offset, 351, 560, 26, p.metalDark, 4); a.rect(c, 225 + offset, 344, 550, 10, p.red, 2);
      for (let i = 0; i < 3; i++) a.line(c, 235 + offset, 230 + i * 36, 765 + offset, 230 + i * 36, i % 2 ? p.white : p.red, 4);
      for (const player of [0, 1] as const) { const x = (player === 0 ? 400 : 600) + offset + Math.sin(this.time * 2) * 8; robot(x, 276, player, 1.08, player === 0 ? -0.3 - this.recoil[1] * 0.12 : Math.PI + 0.3 + this.recoil[0] * 0.12); a.rect(c, player === 0 ? 80 : 650, 36, 270, 17, p.metalDark, 4); a.rect(c, player === 0 ? 83 : 653, 39, Math.max(0, this.health[player]) * 2.64, 11, this.color(player), 3); a.rect(c, x - 45, 405, 90, 7, p.paper, 3); a.rect(c, x - 45, 405, this.fatigue[player] * 90, 7, p.fire, 3); if (this.held[player]) { c.globalAlpha = 0.25; a.circle(c, x, 270, 65, this.color(player)); c.globalAlpha = 1; } }
    } else if (this.game === 'bomb') {
      for (const player of [0, 1] as const) { a.rect(c, this.layout.x[player] - 80, 350, 160, 16, p.metal, 4); robot(this.layout.x[player], 280, player); }
      const b = this.bomb; c.shadowColor = p.plasma; c.shadowBlur = 28; a.circle(c, b.x, b.y, 27, p.plasma); c.shadowBlur = 0; a.circle(c, b.x, b.y, 20, p.metalDark); a.text(c, Math.max(0, b.fuse).toFixed(1), b.x, b.y + 7, 22, p.white); a.line(c, b.x + 15, b.y - 20, b.x + 28, b.y - 34, p.yellow, 4); a.circle(c, b.x + 28, b.y - 34, 5 + Math.sin(this.time * 20) * 2, p.fire);
    } else if (this.game === 'harpoon') {
      for (const player of [0, 1] as const) { const x = this.layout.x[player], y = 88 + Math.sin(this.time * 2 + player) * 5; a.rect(c, x - 70, y, 140, 26, p.metalDark, [3, 3, 22, 22]); a.rect(c, x - 68, y - 5, 136, 9, this.color(player), 3); robot(x, y - 27, player, 0.55, this.aim(player)); }
      for (const target of this.targets) { if (target.mine) { a.circle(c, target.x, target.y, 17, p.metalDark); for (let i = 0; i < 6; i++) { const angle = i * Math.PI / 3; a.line(c, target.x + Math.cos(angle) * 13, target.y + Math.sin(angle) * 13, target.x + Math.cos(angle) * 25, target.y + Math.sin(angle) * 25, p.red, 4); } a.circle(c, target.x, target.y, 4, p.fire); } else { a.rect(c, target.x - 32, target.y - 13, 64, 26, p.yellow, 13, true); a.rect(c, target.x - 8, target.y - 21, 20, 10, p.yellow, 3); a.circle(c, target.x + 14, target.y, 8, p.sea); a.circle(c, target.x + 14, target.y, 4, p.ice); a.line(c, target.x - 42, target.y - 9, target.x - 42, target.y + 9, p.metal, 5); } }
    } else if (this.game === 'sumo') {
      const radius = preview ? 205 : this.radius; a.circle(c, 500, 252, radius + 9, p.sea); a.circle(c, 500, 245, radius, p.ice);
      c.save(); c.beginPath(); c.arc(500, 245, radius, 0, Math.PI * 2); c.clip(); for (let x = 280; x < 740; x += 55) a.line(c, x, 30, x + Math.sin(this.time) * 12, 460, p.seaLight, 1); for (let y = 30; y < 460; y += 55) a.line(c, 280, y, 740, y, p.seaLight, 1); for (const hole of this.holes) a.circle(c, hole.x, hole.y, 32, p.space); c.restore();
      for (const player of [0, 1] as const) { const body = this.wrestlers[player]; robot(preview ? 405 + player * 190 : body?.position.x ?? 400, preview ? 245 : body?.position.y ?? 245, player, 0.85); }
      if (this.meteor.warning > 0) { c.globalAlpha = 0.35 + Math.sin(this.time * 18) * 0.2; a.circle(c, this.meteor.x, 240, 40, p.red); c.globalAlpha = 1; } if (this.meteor.y > -70) { a.line(c, this.meteor.x + 30, this.meteor.y - 80, this.meteor.x, this.meteor.y, p.fire, 22); a.circle(c, this.meteor.x, this.meteor.y, 23, p.metal); }
    }
    for (const s of this.shots) { const color = this.color(s.owner); c.shadowColor = color; c.shadowBlur = 10; if (this.game === 'tank') a.circle(c, s.x, s.y, 8, p.yellow); else { if (this.game === 'harpoon') { c.globalAlpha = 0.3; a.line(c, this.layout.x[s.owner], 95, s.x, s.y, color, 2); c.globalAlpha = 1; } a.line(c, s.x, s.y, s.x - s.vx * 0.045, s.y - s.vy * 0.045, color, this.game === 'laser' ? 6 : 4); } c.shadowBlur = 0; }
    for (const spark of this.sparks) { c.globalAlpha = Math.min(1, spark.life * 2); a.rect(c, spark.x, spark.y, 5, 5, spark.color, 1); } c.globalAlpha = 1;
    c.restore();
  }
  dispose() { if (this.physics) { Composite.clear(this.physics.world, false); Engine.clear(this.physics); } }
}
