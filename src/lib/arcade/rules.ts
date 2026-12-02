export type Player = 0 | 1;
export type GameId = 'laser' | 'gravity' | 'sumo' | 'meteor' | 'tug' | 'rocket';
export type Language = 'en' | 'ru';
export const WIN_TARGET = 5;
export const GAME_IDS: GameId[] = ['laser', 'gravity', 'sumo', 'meteor', 'tug', 'rocket'];
export const games = [
  { id: 'laser', icon: 'crosshair', name: ['Laser Duel', 'Лазерная дуэль'], instruction: ['Time your shot. One hit wins!', 'Лови момент. Одно попадание — победа!'], action: ['FIRE', 'ОГОНЬ'], category: ['TIMING', 'РЕАКЦИЯ'] },
  { id: 'gravity', icon: 'arrows', name: ['Gravity Flip', 'Смена гравитации'], instruction: ['Flip gravity. Avoid the spikes!', 'Меняй гравитацию. Избегай шипов!'], action: ['FLIP', 'СМЕНА'], category: ['RACING', 'ГОНКА'] },
  { id: 'sumo', icon: 'circles', name: ['Sumo Push', 'Сумо'], instruction: ['Hold to dash. Push your rival out!', 'Удерживай кнопку. Вытолкни соперника!'], action: ['PUSH', 'ТОЛКАЙ'], category: ['PHYSICS', 'ФИЗИКА'] },
  { id: 'meteor', icon: 'meteor', name: ['Meteor Dodge', 'Метеориты'], instruction: ['Switch sides. Dodge the meteors!', 'Меняй сторону. Уклоняйся от метеоритов!'], action: ['DODGE', 'ПРЫЖОК'], category: ['SURVIVAL', 'ВЫЖИВАНИЕ'] },
  { id: 'tug', icon: 'rope', name: ['Tug of War', 'Перетягивание'], instruction: ['Tap fast. Pull the flag to your side!', 'Жми быстрее. Перетяни флаг на свою сторону!'], action: ['PULL', 'ТЯНИ'], category: ['TAPPING', 'СКОРОСТЬ'] },
  { id: 'rocket', icon: 'rocket', name: ['Rocket Launch', 'Запуск ракет'], instruction: ['Tap in rhythm. Don’t overheat!', 'Жми ритмично. Не перегрей ракету!'], action: ['BOOST', 'РАЗГОН'], category: ['RHYTHM', 'РИТМ'] },
] as const;
export function gameInfo(id: GameId) { return games.find(g => g.id === id) ?? games[0]; }
export function matchWinner(scores: readonly [number, number]): Player | null {
  if (scores[0] >= WIN_TARGET) return 0;
  if (scores[1] >= WIN_TARGET) return 1;
  return null;
}
export function keyPlayer(key: string): Player | null {
  if (key.toLowerCase() === 'w') return 0;
  if (key === 'ArrowUp' || key === ' ' || key === 'Enter') return 1;
  return null;
}
export function pumpRocket(heat: number, altitude: number, locked: boolean) {
  if (locked) return { heat, altitude, locked };
  const nextHeat = Math.min(1, heat + 0.19);
  return { heat: nextHeat, altitude: nextHeat >= 1 ? altitude : altitude + 0.055, locked: nextHeat >= 1 };
}
export function nextScores(scores: readonly [number, number], winner: Player | 'draw'): [number, number] {
  return winner === 'draw' ? [...scores] : [scores[0] + (winner === 0 ? 1 : 0), scores[1] + (winner === 1 ? 1 : 0)];
}
