import type { GameId, Player } from './rules';
import type { Equipment } from './shop';
export type Palette = Record<'ink' | 'paper' | 'sky' | 'ground' | 'blue' | 'blueLight' | 'red' | 'redLight' | 'yellow' | 'muted' | 'line' | 'white' | 'space' | 'spaceLight' | 'sea' | 'seaLight' | 'plasma' | 'fire' | 'metal' | 'metalDark' | 'ice' | 'lava', string>;
export function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const tokens: Record<keyof Palette, string> = { ink: 'foreground', paper: 'background', sky: 'arena-sky', ground: 'arena-ground', blue: 'player-blue', blueLight: 'player-blue-light', red: 'player-red', redLight: 'player-red-light', yellow: 'arcade-yellow', muted: 'muted-foreground', line: 'arena-line', white: 'card', space: 'scene-space', spaceLight: 'scene-space-light', sea: 'scene-sea', seaLight: 'scene-sea-light', plasma: 'effect-plasma', fire: 'effect-fire', metal: 'armor-metal', metalDark: 'armor-dark', ice: 'scene-ice', lava: 'scene-lava' };
  return Object.fromEntries(Object.entries(tokens).map(([key, token]) => [key, style.getPropertyValue(`--${token}`).trim()])) as Palette;
}
export class ArcadeArt {
  constructor(public p: Palette) {}
  rect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, radius = 0, stroke = false) {
    c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, Math.max(0, w), Math.max(0, h), radius); c.fill();
    if (stroke) { c.strokeStyle = this.p.ink; c.lineWidth = 2; c.stroke(); }
  }
  circle(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }
  line(c: CanvasRenderingContext2D, x: number, y: number, xx: number, yy: number, color: string, width: number) { c.beginPath(); c.moveTo(x, y); c.lineTo(xx, yy); c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.stroke(); }
  text(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) { c.font = `800 ${size}px 'Barlow Condensed', sans-serif`; c.textAlign = 'center'; c.fillStyle = color; c.fillText(text, x, y); }
  color(player: Player) { return player === 0 ? this.p.blue : this.p.red; }
  trail(e: Equipment, player: Player, time: number) { return e.trail === 'plasma' ? this.p.plasma : e.trail === 'fire' ? this.p.fire : e.trail === 'rainbow' ? [this.p.blue, this.p.red, this.p.yellow, this.p.plasma][Math.floor(time * 8) % 4] ?? this.p.blue : this.color(player); }
  character(c: CanvasRenderingContext2D, x: number, y: number, player: Player, equipment: Equipment, time = 0, scale = 1, angle?: number, recoil = 0) {
    const p = this.p, skin = equipment.skin;
    const color = skin === 'golden' ? p.yellow : skin === 'ninja' ? p.metalDark : skin === 'samurai' ? p.plasma : this.color(player);
    c.save(); c.translate(x, y); c.scale(scale, scale); c.rotate(recoil * (player === 0 ? -0.035 : 0.035));
    const armor = c.createLinearGradient(-40, -60, 45, 40); armor.addColorStop(0, p.white); armor.addColorStop(0.16, color); armor.addColorStop(0.65, color); armor.addColorStop(1, p.metalDark);
    const metal = c.createLinearGradient(-20, 0, 20, 35); metal.addColorStop(0, p.metal); metal.addColorStop(1, p.metalDark);
    c.globalAlpha = 0.16; this.circle(c, 0, 68, 43, p.ink); c.globalAlpha = 1;
    for (const side of [-1, 1]) {
      const stride = Math.sin(time * 4 + side) * 4;
      this.line(c, side * 18, 23, side * 23 + stride, 49, p.ink, 24);
      this.line(c, side * 18, 23, side * 23 + stride, 49, p.metal, 17);
      this.circle(c, side * 23 + stride, 44, 10, p.metalDark);
      this.rect(c, side * 23 - 13 + stride, 48, 28, 19, armor, 4, true);
      this.line(c, side * 23 - 7 + stride, 53, side * 23 + 6 + stride, 53, p.white, 2);
    }
    this.rect(c, -33, -16, 66, 53, armor, [8, 8, 17, 17], true);
    this.rect(c, -25, -7, 50, 24, metal, 5, true);
    this.circle(c, 0, 6, 8, this.trail(equipment, player, time));
    c.shadowColor = this.trail(equipment, player, time); c.shadowBlur = 13; this.circle(c, 0, 6, 4, p.white); c.shadowBlur = 0;
    this.line(c, -26, 25, 26, 25, p.ink, 5);
    this.rect(c, -36, -68, 72, 55, armor, skin === 'astronaut' ? 25 : 10, true);
    this.rect(c, -29, -55, 58, 24, p.ink, skin === 'astronaut' ? 12 : 4);
    c.shadowColor = this.color(player); c.shadowBlur = 12;
    this.line(c, -20, -43, 20, -43, skin === 'ninja' ? p.red : p.ice, 5); c.shadowBlur = 0;
    this.line(c, -25, -64, 22, -64, p.white, 2);
    if (skin === 'cyber' || skin === 'golden') { this.rect(c, -11, -80, 22, 14, metal, 3, true); this.circle(c, 0, -81, 4, p.yellow); }
    if (skin === 'ninja') { this.line(c, -38, -58, 36, -58, this.color(player), 7); this.line(c, 34, -58, 56, -46 + Math.sin(time * 6) * 9, this.color(player), 6); }
    if (skin === 'viking') { this.line(c, -29, -65, -46, -81, p.yellow, 9); this.line(c, 29, -65, 46, -81, p.yellow, 9); this.rect(c, -22, -29, 44, 22, p.metal, 4); }
    if (skin === 'samurai') { this.line(c, -32, -67, -54, -83, p.plasma, 7); this.line(c, 32, -67, 54, -83, p.plasma, 7); this.line(c, 0, -66, 0, -87, p.yellow, 5); }
    if (skin === 'astronaut') { this.rect(c, -44, -7, 13, 40, p.white, 4, true); this.rect(c, 31, -7, 13, 40, p.white, 4, true); }
    for (const side of [-1, 1]) {
      const a = angle !== undefined && side === (player === 0 ? 1 : -1) ? angle : side === -1 ? 2.1 : 1.05;
      const ex = side * 35 + Math.cos(a) * 24, ey = -4 + Math.sin(a) * 24;
      const hx = side * 35 + Math.cos(a) * (48 - recoil * 4), hy = -4 + Math.sin(a) * 48;
      this.circle(c, side * 35, -8, 14, armor); this.line(c, side * 35, -4, ex, ey, p.ink, 20); this.line(c, side * 35, -4, ex, ey, p.metal, 14);
      this.circle(c, ex, ey, 10, p.metalDark); this.line(c, ex, ey, hx, hy, color, 16); this.circle(c, hx, hy, 11, armor);
      if (angle !== undefined && side === (player === 0 ? 1 : -1)) { c.save(); c.translate(hx, hy); c.rotate(a); this.rect(c, -7, -10, 46, 20, metal, 3, true); this.rect(c, 31, -6, 20, 12, this.trail(equipment, player, time), 2); c.restore(); }
    }
    c.restore();
  }
  background(c: CanvasRenderingContext2D, game: GameId, time: number) {
    const p = this.p, cosmic = game === 'rocket' || game === 'sumo' || game === 'bomb' || game === 'gravity';
    const ocean = game === 'harpoon';
    const gradient = c.createLinearGradient(0, 0, 0, 460); gradient.addColorStop(0, ocean ? p.seaLight : cosmic ? p.space : p.sky); gradient.addColorStop(1, ocean ? p.sea : cosmic ? p.spaceLight : p.ground);
    this.rect(c, 0, 0, 1000, 460, gradient);
    if (cosmic) {
      for (let i = 0; i < 60; i++) { c.globalAlpha = 0.35 + Math.sin(time + i) * 0.25; this.circle(c, (i * 137 + time * (i % 3 + 1) * 3) % 1000, i * 79 % 460, 1 + i % 2, p.white); } c.globalAlpha = 1;
      this.circle(c, 830, 100, 64, p.seaLight); this.circle(c, 811, 87, 10, p.sea); this.circle(c, 850, 115, 17, p.sea);
      const ship = (time * 22 + 180) % 1200 - 100; this.line(c, ship - 40, 65, ship + 35, 65, p.metal, 7); this.line(c, ship - 20, 65, ship - 58, 65, p.plasma, 3);
    } else if (!ocean) {
      this.circle(c, 530, 110, 65, p.yellow);
      for (let i = 0; i < 6; i++) { const x = (i * 220 + time * 7) % 1200 - 100, y = 50 + i % 3 * 28; c.globalAlpha = 0.65; this.circle(c, x, y, 20, p.white); this.circle(c, x + 23, y - 9, 29, p.white); this.rect(c, x, y, 55, 20, p.white, 8); c.globalAlpha = 1; }
      for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 14; i++) { const x = i * 87 - (time * (layer + 1) * 2) % 87, height = 60 + (i * 47 % 120); c.globalAlpha = layer ? 0.7 : 0.25; this.rect(c, x, 350 - height + layer * 35, 65, height, p.line, 3); for (let j = 0; j < 4; j++) this.rect(c, x + 10 + j * 12, 370 - height + layer * 35, 5, 9, (j + i) % 3 ? p.sky : p.yellow, 1); } c.globalAlpha = 1;
      this.rect(c, 0, 377, 1000, 83, p.ground); this.line(c, 0, 377, 1000, 377, p.ink, 3);
    }
    if (ocean) {
      this.rect(c, 0, 0, 1000, 100, p.sky);
      for (let i = 0; i < 26; i++) { const x = i * 43; this.line(c, x, 100 + Math.sin(time * 2 + i) * 5, x + 33, 100 + Math.sin(time * 2 + i + 1) * 5, p.ice, 3); }
      for (let i = 0; i < 22; i++) { const x = i * 49, sway = Math.sin(time * 1.5 + i) * 15; c.beginPath(); c.moveTo(x, 460); c.quadraticCurveTo(x + sway, 385, x - sway, 320 + i % 4 * 20); c.strokeStyle = p.plasma; c.globalAlpha = 0.35; c.lineWidth = 5; c.stroke(); } c.globalAlpha = 1;
      for (let i = 0; i < 22; i++) { c.globalAlpha = 0.2; this.circle(c, i * 79 % 1000, 460 - (time * 20 + i * 53) % 360, 3 + i % 4, p.ice); } c.globalAlpha = 1;
    }
    if (game === 'boxing') for (let i = 0; i < 30; i++) { const x = i * 36; this.circle(c, x, 320 + Math.sin(time * 3 + i) * 4, 9, i % 2 ? p.blue : p.red); this.rect(c, x - 11, 328, 22, 35, p.metalDark, 6); }
    if (game === 'bomb' || game === 'gravity') for (let i = 0; i < 20; i++) { const x = (i * 89 + time * 12) % 1000, y = 460 - (time * 45 + i * 31) % 100; this.circle(c, x, y, 2 + i % 3, p.fire); }
  }
}
