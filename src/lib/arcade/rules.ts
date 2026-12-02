export type Player = 0 | 1;
export type GameId = 'laser' | 'tank' | 'rocket' | 'boxing' | 'gravity' | 'bomb' | 'harpoon' | 'sumo';
export type Language = 'en' | 'ru';
export type Mode = 'solo' | 'local';
export const WIN_TARGET = 5;
export const GAME_IDS: GameId[] = ['laser', 'tank', 'rocket', 'boxing', 'gravity', 'bomb', 'harpoon', 'sumo'];
export const games = [
  { id: 'laser', name: ['Laser Sniper Duel', 'Лазерная дуэль'], instruction: ['Time your aim. Lasers bounce once; shields block shots.', 'Лови прицел. Лазер отражается один раз; щиты блокируют выстрелы.'], action: ['FIRE', 'ОГОНЬ'], category: ['PRECISION', 'ТОЧНОСТЬ'] },
  { id: 'tank', name: ['Tank Ricochet Battle', 'Танковый бой'], instruction: ['Fire at the right angle. Watch the wind and bouncing shells.', 'Выбирай угол. Учитывай ветер и рикошеты.'], action: ['FIRE', 'ОГОНЬ'], category: ['BALLISTICS', 'БАЛЛИСТИКА'] },
  { id: 'rocket', name: ['Space Rocket Docking', 'Космическая стыковка'], instruction: ['Hold for thrust. Release to land gently on the moving pad.', 'Удерживай для тяги. Отпусти и мягко сядь на платформу.'], action: ['THRUST', 'ТЯГА'], category: ['FLIGHT', 'ПОЛЁТ'] },
  { id: 'boxing', name: ['Cyber Boxing', 'Кибербокс'], instruction: ['Tap to jab. Hold, then release for an uppercut. Don’t exhaust yourself.', 'Жми для джеба. Удерживай и отпускай для апперкота. Береги силы.'], action: ['PUNCH / HOLD', 'УДАР / ДЕРЖИ'], category: ['COMBAT', 'БОЙ'] },
  { id: 'gravity', name: ['Gravity Spike Gauntlet', 'Гравитационная гонка'], instruction: ['Flip between floor and ceiling. Survive the collapsing bridge.', 'Меняй пол и потолок. Переживи обрушение моста.'], action: ['FLIP', 'СМЕНА'], category: ['SURVIVAL', 'ВЫЖИВАНИЕ'] },
  { id: 'bomb', name: ['Plasma Hot Potato', 'Плазменная бомба'], instruction: ['Blast the bomb back when it reaches you. Don’t hold it at detonation!', 'Отбей бомбу, когда она рядом. Не держи её при взрыве!'], action: ['DEFLECT', 'ОТБЕЙ'], category: ['REACTION', 'РЕАКЦИЯ'] },
  { id: 'harpoon', name: ['Deep Sea Harpoon', 'Глубоководный гарпун'], instruction: ['Aim ahead of golden submarines. Currents drift your hook; avoid mines.', 'Целься перед золотой подлодкой. Учитывай течение и мины.'], action: ['HOOK', 'ГАРПУН'], category: ['HUNTING', 'ОХОТА'] },
  { id: 'sumo', name: ['Sumo Meteor Ring', 'Метеоритное сумо'], instruction: ['Hold to charge. Stay on the icy ring as meteors shatter its edge.', 'Удерживай для рывка. Не упади с ледяного кольца под метеоритами.'], action: ['CHARGE', 'РЫВОК'], category: ['PHYSICS', 'ФИЗИКА'] },
] as const;
export function gameInfo(id: GameId) { return games.find(g => g.id === id) ?? games[0]; }
export function matchWinner(scores: readonly [number, number]): Player | null {
  if (scores[0] >= WIN_TARGET) return 0;
  if (scores[1] >= WIN_TARGET) return 1;
  return null;
}
export function keyPlayer(key: string, mode: Mode = 'local'): Player | null {
  if (key.toLowerCase() === 'w') return 0;
  if (key === 'ArrowUp' || key === ' ' || key === 'Enter') return mode === 'solo' ? 0 : 1;
  return null;
}
export function nextScores(scores: readonly [number, number], winner: Player | 'draw'): [number, number] {
  return winner === 'draw' ? [...scores] : [scores[0] + (winner === 0 ? 1 : 0), scores[1] + (winner === 1 ? 1 : 0)];
}
export const COIN_REWARDS = { point: 10, trophy: 100, championship: 500, ad: 100 } as const;
export type MatchState = { points: [number, number]; trophies: [number, number] };
export function scorePoint(state: MatchState, winner: Player | 'draw') {
  const points = nextScores(state.points, winner);
  const trophyWinner = matchWinner(points);
  const trophies = trophyWinner === null ? [...state.trophies] as [number, number] : nextScores(state.trophies, trophyWinner);
  const champion = matchWinner(trophies);
  return { points, trophies, trophyWinner, champion, coins: winner === 0 ? COIN_REWARDS.point + (trophyWinner === 0 ? COIN_REWARDS.trophy : 0) + (champion === 0 ? COIN_REWARDS.championship : 0) : 0 };
}