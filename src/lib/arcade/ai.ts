import type { GameId } from './rules';
export type BotObservation = { game: GameId; aimError: number; cooldown: number; danger: number; flip: boolean; desiredFlip: boolean; height: number; velocity: number; health: number; fatigue: number; charge: number; bombDistance: number; ringRisk: number; distance: number };
/** Decisions are sampled at human reaction intervals, never on every frame. */
export class ArcadeBot {
  private wait = 0.25 + Math.random() * 0.2;
  private held = false;
  constructor(private score: number) {}
  update(dt: number, state: BotObservation, input: (down: boolean) => void) {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = Math.max(0.14, 0.31 - this.score * 0.015) + Math.random() * 0.12;
    let hold = false, tap = false;
    switch (state.game) {
      case 'laser': case 'tank': case 'harpoon': tap = Math.abs(state.aimError) < 0.19 && state.cooldown <= 0; break;
      case 'gravity': tap = state.danger < 115 && state.flip !== state.desiredFlip; break;
      case 'rocket': hold = state.velocity > (state.height > 270 ? 28 : 48) || state.height > 360; break;
      case 'boxing': hold = state.fatigue < 0.72 && state.charge < 0.52 && state.cooldown <= 0 && state.distance < 180; break;
      case 'bomb': tap = state.bombDistance < 125 && state.cooldown <= 0; break;
      case 'sumo': hold = state.ringRisk < 0.84 && state.distance > 65; break;
    }
    if (tap) { input(true); input(false); }
    else if (hold !== this.held) { input(hold); this.held = hold; }
  }
}
