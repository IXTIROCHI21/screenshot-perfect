import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, ArrowUp, AudioLines, Bot, CircleHelp, Crosshair, Crown, Flag, Home, Keyboard, Maximize, Pause, Play, Rocket, Shuffle, Sparkles, Swords, Trophy, Users, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Arena, GameArt } from '@/components/arcade/arena';
import { ArcadeAudio } from '@/lib/arcade/audio';
import { GAME_IDS, WIN_TARGET, gameInfo, games, matchWinner, nextScores, type GameId, type Language, type Player } from '@/lib/arcade/rules';
import { gameplay, initYandex, sdkLanguage, showAd } from '@/lib/arcade/yandex';

export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'Button Battles — The one-button two-player arcade' },
    { name: 'description', content: 'Play six original mini-games with a friend on one screen. Lasers, rockets, sumo and more. First to five wins the trophy!' },
    { property: 'og:title', content: 'Button Battles — One screen. Two rivals.' },
    { property: 'og:description', content: 'Six mini-games. Two players. One button each. Challenge your friend in this colorful local arcade.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Index,
});
type Phase = 'menu' | 'roulette' | 'instructions' | 'playing' | 'round' | 'victory';
function GameIcon({ game }: { game: GameId }) {
  if (game === 'laser') return <Crosshair />;
  if (game === 'gravity') return <ArrowUp />;
  if (game === 'sumo') return <Swords />;
  if (game === 'meteor') return <Sparkles />;
  if (game === 'tug') return <Flag />;
  return <Rocket />;
}
function Index() {
  const [language, setLanguage] = useState<Language>('en');
  const manualLanguage = useRef(false);
  const [sound, setSound] = useState(true);
  const audio = useRef<ArcadeAudio | null>(null);
  const [sdk, setSdk] = useState<Awaited<ReturnType<typeof initYandex>>>(null);
  const [phase, setPhase] = useState<Phase>('menu');
  const [selected, setSelected] = useState<GameId>('laser');
  const [round, setRound] = useState(1);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [roundWinner, setRoundWinner] = useState<Player | 'draw'>(0);
  const [manualPause, setManualPause] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [adPaused, setAdPaused] = useState(false);
  const [countdown, setCountdown] = useState(2);
  const [showHelp, setShowHelp] = useState(false);
  const [crowns, setCrowns] = useState(0);
  const [rewarded, setRewarded] = useState(false);
  const [rewardBusy, setRewardBusy] = useState(false);
  const [rewardUnavailable, setRewardUnavailable] = useState(false);
  const adShown = useRef(false);
  const paused = hidden || manualPause || adPaused || showHelp;
  const pauseRef = useRef(paused); pauseRef.current = paused;
  const l = language === 'ru' ? 1 : 0;
  const t = (en: string, ru: string) => l ? ru : en;
  const info = gameInfo(selected);
  const winner = matchWinner(scores);
  const playSound = (kind: 'tap' | 'hit') => audio.current?.play(kind);
  useEffect(() => {
    const synth = new ArcadeAudio(); audio.current = synth;
    let alive = true;
    void initYandex().then(result => { if (!alive) return; setSdk(result); if (!manualLanguage.current) setLanguage(sdkLanguage(result)); });
    const visibility = () => setHidden(document.hidden);
    const context = (event: Event) => event.preventDefault();
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setManualPause(value => !value); };
    document.addEventListener('visibilitychange', visibility); document.addEventListener('contextmenu', context); window.addEventListener('keydown', escape);
    return () => { alive = false; synth.dispose(); document.removeEventListener('visibilitychange', visibility); document.removeEventListener('contextmenu', context); window.removeEventListener('keydown', escape); };
  }, []);
  useEffect(() => { audio.current?.setEnabled(sound); }, [sound]);
  useEffect(() => { audio.current?.setPaused(paused); gameplay(sdk, phase === 'playing' && !paused); }, [paused, phase, sdk]);
  useEffect(() => {
    if (phase !== 'roulette' && phase !== 'instructions') return;
    let elapsed = 0, last = performance.now(), slot = -1;
    const timer = window.setInterval(() => {
      const now = performance.now(), dt = now - last; last = now;
      if (pauseRef.current) return;
      elapsed += dt;
      if (phase === 'roulette') {
        const nextSlot = Math.floor(elapsed / 110);
        if (slot !== nextSlot) { slot = nextSlot; setSelected(GAME_IDS[Math.floor(Math.random() * GAME_IDS.length)] ?? 'laser'); audio.current?.play('tick'); }
        if (elapsed >= 2100) { setCountdown(2); setPhase('instructions'); }
      } else {
        setCountdown(Math.max(1, Math.ceil((2000 - elapsed) / 1000)));
        if (elapsed >= 2000) { setPhase('playing'); audio.current?.play('start'); }
      }
    }, 40);
    return () => clearInterval(timer);
  }, [phase, round]);
  useEffect(() => {
    if (phase !== 'victory' || adShown.current) return;
    adShown.current = true;
    void showAd(sdk, false, setAdPaused);
  }, [phase, sdk]);
  const start = () => {
    audio.current?.unlock(); audio.current?.play('start');
    setScores([0, 0]); setRound(1); setManualPause(false); setShowHelp(false); setRewarded(false); setRewardUnavailable(false); adShown.current = false; setPhase('roulette');
  };
  const onWin = (result: Player | 'draw') => {
    const updated = nextScores(scores, result); setScores(updated); setRoundWinner(result);
    if (matchWinner(updated) !== null) { setCrowns(value => value + 10); setPhase('victory'); audio.current?.play('win'); }
    else { setPhase('round'); audio.current?.play(result === 'draw' ? 'hit' : 'win'); }
  };
  const next = () => { audio.current?.unlock(); setRound(value => value + 1); setPhase('roulette'); };
  const reward = async () => {
    audio.current?.unlock(); setRewardBusy(true);
    const earned = await showAd(sdk, true, setAdPaused);
    if (earned) { setRewarded(true); setCrowns(value => value + 10); audio.current?.play('win'); }
    else setRewardUnavailable(true);
    setRewardBusy(false);
  };
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const leave = () => { setPhase('menu'); setManualPause(false); setShowHelp(false); };
  return <div className="arcade-app">
    <header className="app-header">
      <div className="brand"><span className="brand-mark"><Swords /></span>BUTTON BATTLES</div>
      <div className="header-right"><span className="local-badge">{t('LOCAL MULTIPLAYER', 'ИГРА ВДВОЁМ')}</span><div className="header-tools">
        <Button variant="tool" title={t(sound ? 'Mute sound' : 'Enable sound', sound ? 'Выключить звук' : 'Включить звук')} aria-label={sound ? 'Mute sound' : 'Enable sound'} onClick={() => { audio.current?.unlock(); setSound(value => !value); }}>{sound ? <Volume2 /> : <VolumeX />}</Button>
        <Button variant="tool" title={t('Switch language', 'Сменить язык')} aria-label="Switch language" onClick={() => { manualLanguage.current = true; setLanguage(value => value === 'en' ? 'ru' : 'en'); }}>{language.toUpperCase()}</Button>
        <Button variant="tool" title={t('Fullscreen', 'Полный экран')} aria-label="Fullscreen" onClick={fullscreen}><Maximize /></Button>
      </div></div>
    </header>
    {phase === 'menu' ? <main className="main-menu">
      <section className="menu-heading"><span className="eyebrow">{t('ONE SCREEN. TWO PLAYERS. ZERO MERCY.', 'ОДИН ЭКРАН. ДВА ИГРОКА. НИКАКОЙ ПОЩАДЫ.')}</span>
        <h1 className="game-title"><span className="title-blue">BUTTON</span><span className="title-red">BATTLES</span></h1>
        <p className="tagline">{t('A little competition never hurt.', 'Немного соперничества не повредит.')} <strong>{t('Grab a friend. Settle the score.', 'Зови друга. Выясни, кто лучше.')}</strong></p>
      </section>
      <section className="menu-arena" aria-label={t('Battle preview', 'Предпросмотр игры')}><Arena game={selected} round={0} active={false} paused={paused} hero language={language} onWin={() => {}} sound={playSound} /></section>
      <div className="menu-play"><Button variant="play" onClick={start}><Play />{t('LET’S PLAY', 'ИГРАТЬ')}<ArrowRight /></Button><p className="play-caption"><Trophy />{t('First to 5 wins. Bragging rights included.', 'Первый до 5 побед. Есть чем похвастаться.')}</p></div>
      <section className="game-collection"><div className="collection-heading"><h2>{t('THE LITTLE BATTLES', 'МИНИ-БАТТЛЫ')}<span>06</span></h2><p><Shuffle />{t('New round. Random game.', 'Новый раунд. Случайная игра.')}</p></div>
        <div className="game-grid">{games.map(game => <Button variant="ghost" key={game.id} className={`game-tile${selected === game.id ? ' selected' : ''}`} aria-label={`${t('Preview', 'Предпросмотр')}: ${game.name[l]}`} aria-pressed={selected === game.id} onClick={() => { audio.current?.unlock(); setSelected(game.id); audio.current?.play('tick'); }}><GameArt game={game.id} /><span className="tile-info"><span className="tile-name">{game.name[l]}</span><span className="tile-category">{game.category[l]}</span></span></Button>)}</div>
      </section>
      <footer className="menu-footer"><div className="footer-controls"><span className="footer-control"><Keyboard /><span className="footer-key">W</span>{t('vs', 'и')}<span className="footer-key">↑</span>{t('on desktop', 'на компьютере')}</span><span className="footer-control"><Users />{t('Tap your side on mobile', 'Жми на свою сторону на телефоне')}</span></div><span>{t('Made for friendly rivalries.', 'Для дружеского соперничества.')} ✦</span></footer>
    </main> : <main className="match-main">
      <div className="scoreboard"><div className="score-player"><div className="score-avatar"><Bot /></div><div><div className="score-name winner-blue">{t('BLUE', 'СИНИЙ')}</div><div className="score-dots" aria-label={`Blue ${scores[0]} of 5`}>{Array.from({ length: WIN_TARGET }, (_, i) => <i key={i} className={`score-dot${i < scores[0] ? ' filled blue' : ''}`} />)}</div></div></div>
        <div className="match-center"><span className="round-number">{t('ROUND', 'РАУНД')} {round}</span><h2>{info.name[l]}</h2><span className="target">{t('FIRST TO 5', 'ДО 5 ПОБЕД')}</span></div>
        <div className="score-player player-two"><div><div className="score-name winner-red">{t('RED', 'КРАСНЫЙ')}</div><div className="score-dots" aria-label={`Red ${scores[1]} of 5`}>{Array.from({ length: WIN_TARGET }, (_, i) => <i key={i} className={`score-dot${i < scores[1] ? ' filled red' : ''}`} />)}</div></div><div className="score-avatar"><Bot /></div></div>
      </div>
      <div className="match-arena"><Arena game={selected} round={round} active={phase === 'playing'} paused={paused} language={language} onWin={onWin} sound={playSound} />
        {(phase === 'roulette' || phase === 'instructions') && <div className="round-overlay"><span className="eyebrow">{phase === 'roulette' ? t('LET FATE DECIDE', 'ПУСТЬ РЕШИТ СУДЬБА') : t('GET READY, RIVALS', 'СОПЕРНИКИ, ПРИГОТОВЬТЕСЬ')} </span><div className={`overlay-icon${phase === 'roulette' ? ' roulette-icon' : ''}`}><GameIcon game={selected} /></div><h2>{info.name[l]}</h2><p>{phase === 'roulette' ? t('Picking your next battle…', 'Выбираем следующий баттл…') : info.instruction[l]}</p>{phase === 'instructions' && <span className="countdown">{countdown}</span>}</div>}
        {phase === 'round' && <div className="round-overlay"><div className="overlay-icon">{roundWinner === 'draw' ? <Swords /> : <Flag />}</div><span className="eyebrow">{t('ROUND COMPLETE', 'РАУНД ЗАВЕРШЁН')}</span><h2 className={roundWinner === 0 ? 'winner-blue' : roundWinner === 1 ? 'winner-red' : ''}>{roundWinner === 'draw' ? t('IT’S A DRAW!', 'НИЧЬЯ!') : roundWinner === 0 ? t('BLUE WINS!', 'СИНИЙ ПОБЕДИЛ!') : t('RED WINS!', 'КРАСНЫЙ ПОБЕДИЛ!')}</h2><p>{scores[0]} — {scores[1]} · {t('First to 5 takes the trophy.', 'Первый до 5 забирает кубок.')}</p><Button variant="play" onClick={next}>{t('NEXT BATTLE', 'ДАЛЬШЕ')}<ArrowRight /></Button></div>}
        {phase === 'victory' && <div className="round-overlay"><div className="confetti">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div><div className="overlay-icon"><Trophy /></div><span className="eyebrow">{t('WE HAVE A CHAMPION', 'У НАС ЕСТЬ ЧЕМПИОН')}</span><h2 className={winner === 0 ? 'winner-blue' : 'winner-red'}>{winner === 0 ? t('BLUE REIGNS!', 'СИНИЙ — ЧЕМПИОН!') : t('RED REIGNS!', 'КРАСНЫЙ — ЧЕМПИОН!')}</h2><p>{scores[0]} — {scores[1]} · {t('One trophy. Endless bragging rights.', 'Один кубок. Бесконечная слава.')}</p><div className="overlay-actions"><Button variant="play" onClick={start}><Play />{t('REMATCH', 'РЕВАНШ')}</Button><Button variant="arcade" disabled={rewarded || rewardBusy || adPaused} onClick={() => void reward()}><Crown />{rewarded ? t('2× CROWNS UNLOCKED', '2× КОРОНЫ ПОЛУЧЕНЫ') : rewardBusy ? t('LOADING…', 'ЗАГРУЗКА…') : t('WATCH AD · 2× CROWNS', 'СМОТРЕТЬ · 2× КОРОНЫ')}</Button><span className="reward-note">{rewardUnavailable ? t('Rewarded ads are available on Yandex Games.', 'Реклама с наградой доступна на Яндекс Играх.') : t(`+${rewarded ? 20 : 10} crowns this match · ${crowns} this session`, `+${rewarded ? 20 : 10} корон за матч · ${crowns} за сеанс`)}</span></div></div>}
        {paused && <div className="round-overlay"><div className="overlay-icon">{showHelp ? <CircleHelp /> : <Pause />}</div><h2>{showHelp ? t('ONE BUTTON EACH', 'ПО ОДНОЙ КНОПКЕ') : adPaused ? t('AD BREAK', 'РЕКЛАМА') : t('TIME OUT', 'ПАУЗА')}</h2><p>{showHelp ? t('Blue: W. Red: ↑, Space or Enter. On touch screens, use your half of the arena or your colored button. First to five round wins takes the trophy.', 'Синий: W. Красный: ↑, пробел или Enter. На телефоне жми на свою половину арены или цветную кнопку. Первый до пяти побед забирает кубок.') : t('Your rivalry can wait a moment.', 'Ваше соперничество может подождать.')}</p>{!adPaused && <Button variant="play" onClick={() => { audio.current?.unlock(); setManualPause(false); setShowHelp(false); }}><Play />{t('RESUME', 'ПРОДОЛЖИТЬ')}</Button>}</div>}
      </div>
      <div className="match-bottom"><p className="match-hint"><AudioLines />{info.instruction[l]}</p><div className="match-tools"><Button variant="tool" aria-label="How to play" title={t('How to play', 'Как играть')} onClick={() => setShowHelp(true)}><CircleHelp /></Button><Button variant="tool" aria-label="Pause game" title={t('Pause', 'Пауза')} onClick={() => setManualPause(true)}><Pause /></Button><Button variant="tool" aria-label="Back to menu" title={t('Back to menu', 'В меню')} onClick={leave}><Home /></Button></div></div>
    </main>}
  </div>;
}
