import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { BattleEngine, readPalette } from '@/lib/arcade/engine';
import { gameInfo, keyPlayer, type GameId, type Language, type Player } from '@/lib/arcade/rules';

type Props = { game: GameId; round: number; active: boolean; paused: boolean; hero?: boolean; language: Language; onWin: (winner: Player | 'draw') => void; sound: (kind: 'tap' | 'hit') => void };
export function Arena(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<BattleEngine | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [held, setHeld] = useState<[boolean, boolean]>([false, false]);
  const pointers = useRef(new Map<number, Player>());
  const input = (player: Player, down: boolean) => {
    if (!latest.current.active || latest.current.paused) return;
    engine.current?.input(player, down);
    setHeld(previous => player === 0 ? [down, previous[1]] : [previous[0], down]);
  };
  useEffect(() => {
    const element = canvas.current; const ctx = element?.getContext('2d');
    if (!element || !ctx) return;
    const battle = new BattleEngine(props.game, readPalette(), winner => latest.current.onWin(winner), kind => latest.current.sound(kind));
    engine.current = battle;
    let frame = 0, last = 0;
    const animate = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.033) : 0; last = now;
      const state = latest.current;
      if (!state.paused) {
        if (state.active || battle.done) battle.update(dt);
        else if (state.hero) battle.time += dt;
      }
      const size = element.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(size.width * ratio), height = Math.round(size.height * ratio);
      if (element.width !== width || element.height !== height) { element.width = width; element.height = height; }
      battle.draw(ctx, !state.active && !battle.done, state.hero);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => { cancelAnimationFrame(frame); battle.dispose(); engine.current = null; };
  }, [props.game, props.round, props.hero]);
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      const player = keyPlayer(event.key);
      if (player !== null) {
        event.preventDefault();
        if (!event.repeat) input(player, event.type === 'keydown');
      }
    };
    const release = () => { engine.current?.input(0, false); engine.current?.input(1, false); setHeld([false, false]); pointers.current.clear(); };
    window.addEventListener('keydown', handle); window.addEventListener('keyup', handle); window.addEventListener('blur', release);
    return () => { window.removeEventListener('keydown', handle); window.removeEventListener('keyup', handle); window.removeEventListener('blur', release); };
  }, []);
  useEffect(() => { if (!props.active || props.paused) { engine.current?.input(0, false); engine.current?.input(1, false); setHeld([false, false]); } }, [props.active, props.paused]);
  const l = props.language === 'ru' ? 1 : 0;
  const info = gameInfo(props.game);
  return <>
    <div className="arena-wrap">
      <canvas ref={canvas} width={1000} height={460} className="arena-canvas" aria-label={props.language === 'ru' ? 'Игровая арена: синяя зона слева, красная справа' : 'Game arena: blue touch zone on the left, red on the right'}
        onPointerDown={event => {
          event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId);
          const bounds = event.currentTarget.getBoundingClientRect(); const p = event.clientX < bounds.left + bounds.width / 2 ? 0 : 1;
          pointers.current.set(event.pointerId, p); input(p, true);
        }}
        onPointerUp={event => { const p = pointers.current.get(event.pointerId); if (p !== undefined) input(p, false); pointers.current.delete(event.pointerId); }}
        onPointerCancel={event => { const p = pointers.current.get(event.pointerId); if (p !== undefined) input(p, false); pointers.current.delete(event.pointerId); }} />
      {props.hero && <div className="arena-labels"><div className="player-label blue"><span className="keycap">W</span>{l ? 'СИНИЙ' : 'PLAYER 1'}</div><div className="player-label red">{l ? 'КРАСНЫЙ' : 'PLAYER 2'}<span className="keycap">↑</span></div></div>}
    </div>
    {!props.hero && <div className="round-controls">
      {([0, 1] as const).map(player => <Button key={player} variant={player === 0 ? 'blue' : 'red'} className={held[player] ? 'is-held' : ''} aria-label={`${player === 0 ? 'Blue' : 'Red'} ${info.action[0]}`} aria-pressed={held[player]} disabled={!props.active || props.paused}
        onPointerDown={event => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); input(player, true); }}
        onPointerUp={() => input(player, false)} onPointerCancel={() => input(player, false)}
      ><span className="keycap">{player === 0 ? 'W' : '↑'}</span><span className="control-text"><span className="control-player-name">{l ? (player === 0 ? 'СИНИЙ ИГРОК' : 'КРАСНЫЙ ИГРОК') : `PLAYER ${player + 1}`}</span>{info.action[l]}</span></Button>)}
    </div>}
  </>;
}
export function GameArt({ game }: { game: GameId }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d'); if (!ctx) return;
    const battle = new BattleEngine(game, readPalette(), () => {}, () => {}); battle.draw(ctx, true); battle.dispose();
  }, [game]);
  return <canvas ref={canvas} className="game-art" width={400} height={250} aria-hidden="true" />;
}
