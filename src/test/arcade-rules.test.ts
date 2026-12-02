import { describe, expect, it } from 'vitest';
import { GAME_IDS, keyPlayer, matchWinner, nextScores, pumpRocket } from '@/lib/arcade/rules';
import { BattleEngine, type Palette } from '@/lib/arcade/engine';
const palette = Object.fromEntries(['ink', 'paper', 'sky', 'ground', 'blue', 'blueLight', 'red', 'redLight', 'yellow', 'muted', 'line', 'white'].map(key => [key, 'transparent'])) as Palette;
describe('one-button match rules', () => {
  it('requires five round wins for the trophy', () => { expect(matchWinner([4, 4])).toBe(null); expect(matchWinner([5, 4])).toBe(0); expect(matchWinner([2, 5])).toBe(1); });
  it('assigns W to Blue and Up, Space, Enter to Red without conflicts', () => { expect(keyPlayer('w')).toBe(0); expect(keyPlayer('W')).toBe(0); expect(keyPlayer('ArrowUp')).toBe(1); expect(keyPlayer(' ')).toBe(1); expect(keyPlayer('Enter')).toBe(1); expect(keyPlayer('ArrowDown')).toBe(null); });
  it('awards exactly one round point and no point for a draw', () => { expect(nextScores([2, 3], 0)).toEqual([3, 3]); expect(nextScores([2, 3], 1)).toEqual([2, 4]); expect(nextScores([2, 3], 'draw')).toEqual([2, 3]); });
  it('provides six distinct games for the roulette', () => { expect(new Set(GAME_IDS).size).toBe(6); expect(GAME_IDS).toEqual(['laser', 'gravity', 'sumo', 'meteor', 'tug', 'rocket']); });
  it('locks an overheated rocket and does not reward spam while locked', () => { const hot = pumpRocket(0.85, 0.2, false); expect(hot).toEqual({ heat: 1, altitude: 0.2, locked: true }); expect(pumpRocket(0.7, 0.2, true)).toEqual({ heat: 0.7, altitude: 0.2, locked: true }); });
  it('adds fuel when the rocket is not overheated', () => { expect(pumpRocket(0.1, 0.2, false)).toEqual({ heat: 0.29000000000000004, altitude: 0.255, locked: false }); });
});
describe('playable rounds', () => {
  it('lets Blue win tug of war by pulling the flag left', () => { let winner: unknown = null; const battle = new BattleEngine('tug', palette, result => { winner = result; }, () => {}); for (let i = 0; i < 12; i++) { battle.input(0, true); battle.input(0, false); } battle.update(0.016); expect(winner).toBe(0); });
  it('lets Red launch a rocket by tapping rhythmically without overheating', () => { let winner: unknown = null; const battle = new BattleEngine('rocket', palette, result => { winner = result; }, () => {}); for (let i = 0; i < 19; i++) { battle.input(1, true); battle.input(1, false); for (let frame = 0; frame < 30; frame++) battle.update(1 / 60); } expect(winner).toBe(1); });
  it('finishes a laser round when a well-timed shot hits the opponent', () => { let winner: unknown = null; const battle = new BattleEngine('laser', palette, result => { winner = result; }, () => {}); battle.input(0, true); for (let i = 0; i < 80; i++) battle.update(1 / 60); expect(winner).toBe(0); });
  it('replays a tied round instead of giving a random player a point', () => { let winner: unknown = null; const battle = new BattleEngine('tug', palette, result => { winner = result; }, () => {}); for (let i = 0; i < 1300; i++) battle.update(1 / 60); expect(winner).toBe('draw'); });
  it('lets the gravity-flipping player survive the first floor spikes', () => { let winner: unknown = null; const battle = new BattleEngine('gravity', palette, result => { winner = result; }, () => {}); for (let i = 0; i < 100; i++) battle.update(1 / 60); battle.input(0, true); for (let i = 0; i < 60; i++) battle.update(1 / 60); expect(winner).toBe(0); });
  it('ends sumo when the shrinking ring ejects a wrestler', () => { let winner: unknown = null; const battle = new BattleEngine('sumo', palette, result => { winner = result; }, () => {}); battle.input(0, true); for (let i = 0; i < 1800; i++) battle.update(1 / 60); expect(winner).not.toBe(null); expect(battle.done).toBe(true); battle.dispose(); });
});
