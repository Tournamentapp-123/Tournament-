import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Trophy,
  Clock,
  Flag,
  Wifi,
  WifiOff,
  Loader2,
  ArrowLeft,
  Sparkles,
  ScrollText,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Bot,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { arenaSocket } from '../lib/ws.js';
import { useAuth } from '../context/AuthContext.jsx';
import { COLOR_META } from '@shared/ludoEngine.ts';
import { ludoAudio } from '../lib/ludoAudio.js';
import LudoBoard from '../components/LudoBoard.jsx';
import Dice3D from '../components/Dice3D.jsx';

export default function LudoPlayPage() {
  const { matchId } = useParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();

  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rolling, setRolling] = useState(false);
  const [moving, setMoving] = useState(false);
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showFeedMobile, setShowFeedMobile] = useState(false);
  const [soundOn, setSoundOn] = useState(() => ludoAudio.isEnabled());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rematchBusy, setRematchBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(35);

  const stageRef = useRef(null);
  const actionLockRef = useRef(false);
  const prevTurnKeyRef = useRef('');
  const prevStatusRef = useRef('');

  useEffect(() => {
    setLoading(true);
    setError('');
    actionLockRef.current = false;
    prevTurnKeyRef.current = '';
    prevStatusRef.current = '';

    function mergeServerMatch(nextMatch) {
      if (!nextMatch || nextMatch.id !== matchId) return;
      setMatch((prev) => {
        if (!prev || prev.id !== nextMatch.id) return nextMatch;
        if (nextMatch.stateVersion > prev.stateVersion) return nextMatch;
        const prevConn = prev.players?.map((p) => `${p.userId}:${p.connected}:${p.forfeited}`).join(',');
        const nextConn = nextMatch.players?.map((p) => `${p.userId}:${p.connected}:${p.forfeited}`).join(',');
        if (nextConn !== prevConn && nextMatch.stateVersion === prev.stateVersion) return nextMatch;
        return prev;
      });
    }

    let active = true;
    async function load() {
      try {
        const res = await apiRequest(`/api/ludo/matches/${matchId}`);
        if (active && res.match) mergeServerMatch(res.match);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();

    const channel = `match:${matchId}`;
    const unsubCh = arenaSocket.subscribe(channel);
    const unsubSnap = arenaSocket.on('match_snapshot', (data) => {
      mergeServerMatch(data);
    });
    const unsubUpd = arenaSocket.on('match_update', (data) => {
      mergeServerMatch(data);
      if (data?.id === matchId && data.status === 'finished') {
        refreshUser().catch(() => {});
      }
    });

    return () => {
      active = false;
      unsubCh();
      unsubSnap();
      unsubUpd();
    };
  }, [matchId]);

  // Fallback sync poll (faster when Computer turn or mobile cellular)
  useEffect(() => {
    if (!matchId || match?.status === 'finished') return undefined;
    const intervalMs = match?.matchType === 'computer' ? 1200 : 2800;
    const timer = setInterval(() => {
      apiRequest(`/api/ludo/matches/${matchId}`)
        .then((res) => {
          if (res?.match) {
            setMatch((prev) =>
              !prev || res.match.stateVersion > prev.stateVersion ? res.match : prev
            );
          }
        })
        .catch(() => {});
    }, intervalMs);
    return () => clearInterval(timer);
  }, [matchId, match?.status, match?.matchType]);

  // Sound cues on turn change & victory
  useEffect(() => {
    if (!match) return;
    const turnKey = `${match.stateVersion}-${match.currentTurnUserId}-${match.turnPhase}`;
    if (
      prevTurnKeyRef.current &&
      prevTurnKeyRef.current !== turnKey &&
      match.status === 'active' &&
      match.currentTurnUserId === user?.id &&
      match.turnPhase === 'roll'
    ) {
      ludoAudio.playTurnBell();
    }
    prevTurnKeyRef.current = turnKey;

    if (prevStatusRef.current && prevStatusRef.current !== 'finished' && match.status === 'finished') {
      ludoAudio.playWinFanfare();
    }
    prevStatusRef.current = match.status;
  }, [match, user?.id]);

  // Turn countdown timer
  useEffect(() => {
    if (!match?.turnDeadlineAt || match?.status !== 'active') {
      setSecondsLeft(0);
      return undefined;
    }
    function tick() {
      const diff = Math.max(
        0,
        Math.ceil((new Date(match.turnDeadlineAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    }
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [match?.turnDeadlineAt, match?.status]);

  // Sync browser fullscreen exit via Escape/hardware back
  useEffect(() => {
    function onFsChange() {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    }
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const currentPlayer = useMemo(
    () => match?.players?.find((p) => p.userId === match.currentTurnUserId) || null,
    [match]
  );

  const isMyTurn = Boolean(
    match && user && match.status === 'active' && match.currentTurnUserId === user.id
  );
  const canRoll = isMyTurn && match.turnPhase === 'roll' && !rolling && !moving;
  const canMove = isMyTurn && match.turnPhase === 'move' && !moving && !rolling;

  function handleToggleSound() {
    const next = ludoAudio.toggle();
    setSoundOn(next);
  }

  async function handleToggleFullscreen() {
    ludoAudio.playClick();
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (stageRef.current?.requestFullscreen) {
          await stageRef.current.requestFullscreen();
        }
      } catch {
        // Overlay fullscreen CSS fallback works even if browser/WebView denies native API
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore
      }
    }
  }

  async function handleRollDice() {
    if (!canRoll || actionLockRef.current) return;
    actionLockRef.current = true;
    setError('');
    setRolling(true);
    ludoAudio.playDiceRoll();
    try {
      const res = await apiRequest(`/api/ludo/matches/${matchId}/roll`, {
        method: 'POST',
        body: { expectedVersion: match.stateVersion },
      });
      if (res.match) setMatch(res.match);
    } catch (err) {
      if (!String(err.message || '').includes('Duplicate')) {
        setError(err.message);
      }
    } finally {
      setTimeout(() => {
        setRolling(false);
        actionLockRef.current = false;
      }, 320);
    }
  }

  async function handleMoveToken(tokenIndex) {
    if (!canMove || actionLockRef.current) return;
    actionLockRef.current = true;
    setError('');
    setMoving(true);
    try {
      const res = await apiRequest(`/api/ludo/matches/${matchId}/move`, {
        method: 'POST',
        body: { tokenIndex, expectedVersion: match.stateVersion },
      });
      if (res.match) setMatch(res.match);
    } catch (err) {
      if (!String(err.message || '').includes('Duplicate')) {
        setError(err.message);
      }
    } finally {
      setTimeout(() => {
        setMoving(false);
        actionLockRef.current = false;
      }, 280);
    }
  }

  async function handleForfeit() {
    ludoAudio.playClick();
    if (!confirmForfeit) {
      setConfirmForfeit(true);
      setTimeout(() => setConfirmForfeit(false), 4000);
      return;
    }
    setConfirmForfeit(false);
    try {
      const res = await apiRequest(`/api/ludo/matches/${matchId}/forfeit`, { method: 'POST' });
      if (res.match) setMatch(res.match);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRematchComputer() {
    if (!match || rematchBusy) return;
    ludoAudio.playClick();
    setRematchBusy(true);
    try {
      const res = await apiRequest('/api/ludo/computer', {
        method: 'POST',
        body: { mode: match.mode, rules: match.rules },
      });
      if (res.match?.id) {
        navigate(`/games/ludo/play/${res.match.id}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setRematchBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[75vh] items-center justify-center bg-slate-950 text-white">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="flex min-h-[75vh] flex-col items-center justify-center bg-slate-950 px-4 py-12 text-center text-white">
        <p className="text-rose-400">{error || 'Match not found'}</p>
        <Link
          to="/games/ludo"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Ludo Hub
        </Link>
      </div>
    );
  }

  const activeColorMeta = currentPlayer ? COLOR_META[currentPlayer.color] : null;
  const latestMove = match.moves?.[match.moves.length - 1];
  const rules = match.rules || {};

  // Group players into top seats (Red TL, Blue TR) and bottom seats (Green BL, Yellow BR)
  const playerByColor = Object.fromEntries((match.players || []).map((p) => [p.color, p]));
  const topPair = ['red', 'blue'].map((c) => playerByColor[c]).filter(Boolean);
  const bottomPair = ['green', 'yellow'].map((c) => playerByColor[c]).filter(Boolean);

  function renderCornerSeatCard(p) {
    const meta = COLOR_META[p.color] || COLOR_META.red;
    const active = match.status === 'active' && match.currentTurnUserId === p.userId;
    const homed = match.tokens.filter((t) => t.userId === p.userId && t.progress === 56).length;

    return (
      <div
        key={p.userId}
        style={{
          borderColor: active ? meta.hex : 'rgba(148, 163, 184, 0.2)',
          boxShadow: active ? `0 0 18px -2px ${meta.hex}75` : undefined,
        }}
        className={`flex flex-1 items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-2 transition-all duration-200 ${
          active ? 'bg-slate-800/95' : 'bg-slate-900/80 opacity-85'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/70 text-[11px] font-black text-white shadow"
            style={{ backgroundColor: meta.hex }}
          >
            {p.isBot ? <Bot className="h-3.5 w-3.5" /> : p.displayName[0]}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 truncate text-xs font-extrabold text-white">
              <span className="truncate">{p.displayName}</span>
              {p.userId === user?.id && (
                <span className="rounded bg-amber-400 px-1 py-0.2 text-[8px] font-black text-slate-950">
                  YOU
                </span>
              )}
            </div>
            <div className="text-[10px] font-semibold text-slate-300">
              {homed}/4 Home
            </div>
          </div>
        </div>

        <div className="shrink-0">
          {p.forfeited ? (
            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold text-rose-300">
              Out
            </span>
          ) : p.isBot ? (
            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-bold text-cyan-300">
              CPU
            </span>
          ) : p.connected ? (
            <Wifi className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-amber-400" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-50 overflow-y-auto bg-gradient-to-b from-slate-950 via-[#0B132B] to-slate-950 px-2.5 py-2.5 sm:px-6'
          : 'min-h-[calc(100vh-56px)] bg-gradient-to-b from-slate-950 via-[#0B132B] to-slate-950 px-2.5 py-3 sm:px-6 sm:py-5'
      } text-white`}
    >
      <div className="mx-auto max-w-6xl">
        {/* Top Gaming Header */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 px-3 py-2 shadow-lg backdrop-blur">
          <div className="flex items-center gap-2.5">
            <Link
              to={match.tournamentId ? '/games/ludo/tournaments' : '/games/ludo'}
              onClick={() => ludoAudio.playClick()}
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-white sm:text-sm">
                <span>
                  {match.mode.toUpperCase()}{' '}
                  {match.matchType === 'computer' ? 'VS COMPUTER' : match.matchType}
                </span>
              </div>
              <div className="text-[10px] text-slate-400">
                Turn #{match.turnNumber} &bull; #{match.id.slice(-6)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {match.status === 'active' && (
              <div
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-black ${
                  secondsLeft <= 8
                    ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40 animate-pulse'
                    : 'bg-slate-800 text-amber-300'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>{secondsLeft}s</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                ludoAudio.playClick();
                setShowRulesModal((s) => !s);
              }}
              title="Match Rules"
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              title={soundOn ? 'Sound On' : 'Sound Muted'}
              className={`rounded-lg border p-1.5 transition ${
                soundOn
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-800 text-slate-400'
              }`}
            >
              {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>

            {match.status === 'active' &&
              match.players.some((p) => p.userId === user?.id && !p.forfeited) && (
                <button
                  type="button"
                  onClick={handleForfeit}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                    confirmForfeit
                      ? 'border-rose-500 bg-rose-600 text-white'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {confirmForfeit ? 'Confirm?' : 'Quit'}
                </button>
              )}
          </div>
        </div>

        {showRulesModal && (
          <div className="mb-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] text-slate-200">
            <span className="font-black text-amber-300">Active Rules:</span>
            <span className="rounded bg-slate-800 px-2 py-0.5">
              Timer: {rules.turnDurationSec || 35}s
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5">
              Three-6s Forfeit: {rules.threeSixesForfeit !== false ? 'ON' : 'OFF'}
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5">
              Bonus Turn on 6: {rules.bonusTurnOnSix !== false ? 'ON' : 'OFF'}
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5">
              Bonus Turn on Capture: {rules.bonusTurnOnCapture !== false ? 'ON' : 'OFF'}
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5">
              Safe Stars: {rules.safeSquaresEnabled !== false ? 'ON' : 'OFF'}
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5">
              Exact Home Roll: {rules.exactHomeRequired !== false ? 'ON' : 'OFF'}
            </span>
          </div>
        )}

        {error && (
          <div className="mb-2.5 rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-2 text-xs font-semibold text-rose-200">
            {error}
          </div>
        )}

        {/* Main Ludo Arena Layout */}
        <div className="grid gap-3 lg:grid-cols-12 lg:items-start lg:gap-5">
          {/* Board Column + Mobile Ludo King Corner HUD */}
          <div className="space-y-2 lg:col-span-7">
            {topPair.length > 0 && (
              <div className="flex gap-2">{topPair.map(renderCornerSeatCard)}</div>
            )}

            <LudoBoard
              match={match}
              currentUserId={user?.id}
              legalMoves={match.legalMoves || []}
              moving={moving}
              onMoveToken={handleMoveToken}
            />

            {bottomPair.length > 0 && (
              <div className="flex gap-2">{bottomPair.map(renderCornerSeatCard)}</div>
            )}
          </div>

          {/* Dice Dock, Quick Move Bar & Feed */}
          <div className="space-y-3 lg:col-span-5">
            {/* Active Turn & Dice Control */}
            <div
              className="rounded-2xl border-2 bg-slate-900/95 p-3.5 shadow-xl transition-all sm:p-5"
              style={{
                borderColor: isMyTurn ? activeColorMeta?.hex || '#F59E0B' : '#1E293B',
                boxShadow: isMyTurn
                  ? `0 0 28px -8px ${activeColorMeta?.hex || '#F59E0B'}99`
                  : undefined,
              }}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full shadow"
                      style={{ backgroundColor: activeColorMeta?.hex || '#64748B' }}
                    />
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                      {match.status === 'finished'
                        ? 'Match Complete'
                        : isMyTurn
                          ? 'Your Turn!'
                          : `${currentPlayer?.displayName || 'Opponent'}'s Turn`}
                    </span>
                  </div>
                  <div className="mt-1 text-base font-black text-white sm:text-lg">
                    {match.status === 'finished'
                      ? `${match.standings?.[0]?.displayName || 'Winner'} Wins!`
                      : canRoll
                        ? 'Tap Dice to Roll'
                        : canMove
                          ? `Rolled ${match.lastDiceValue} — Tap a glowing token`
                          : currentPlayer?.isBot
                            ? 'CPU is thinking...'
                            : match.lastDiceValue
                              ? `Last roll: ${match.lastDiceValue}`
                              : 'Waiting for roll...'}
                  </div>
                  {latestMove && (
                    <p className="mt-1 truncate text-xs text-slate-300">{latestMove.message}</p>
                  )}
                </div>

                <Dice3D
                  value={match.lastDiceValue || 6}
                  rolling={rolling}
                  canRoll={canRoll}
                  accentColor={activeColorMeta?.hex || '#F59E0B'}
                  onRoll={handleRollDice}
                />
              </div>

              {canMove && match.legalMoves?.length > 0 && (
                <div className="mt-3.5 border-t border-slate-800 pt-3">
                  <div className="mb-2 text-[10px] font-black uppercase tracking-wider text-amber-300">
                    Select Token To Move
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {match.legalMoves.map((m) => (
                      <button
                        key={m.tokenIndex}
                        type="button"
                        disabled={moving}
                        onClick={() => handleMoveToken(m.tokenIndex)}
                        className="touch-manipulation rounded-xl border border-amber-400/50 bg-amber-400/15 px-3 py-1.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400 hover:text-slate-950 active:scale-95 disabled:opacity-50"
                      >
                        Token #{m.tokenIndex + 1}{' '}
                        {m.isExitYard
                          ? '(Deploy)'
                          : m.willReachHome
                            ? '(HOME!)'
                            : m.willCapture?.length
                              ? '(CAPTURE!)'
                              : `(${m.fromProgress}→${m.toProgress})`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Live Match Feed (Toggleable on small phones so board stays clean) */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg">
              <button
                type="button"
                onClick={() => setShowFeedMobile((s) => !s)}
                className="flex w-full items-center justify-between text-xs font-black uppercase tracking-wider text-slate-300 lg:cursor-default"
              >
                <span className="flex items-center gap-2">
                  <ScrollText className="h-4 w-4 text-amber-400" />
                  Live Move Log ({match.moves?.length || 0})
                </span>
                <span className="text-[10px] text-amber-300 lg:hidden">
                  {showFeedMobile ? 'Hide' : 'Show'}
                </span>
              </button>
              <div
                className={`${
                  showFeedMobile ? 'mt-2.5 block' : 'hidden lg:mt-2.5 lg:block'
                } max-h-44 space-y-1.5 overflow-y-auto pr-1 text-xs`}
              >
                {[...(match.moves || [])].reverse().slice(0, 20).map((mv) => (
                  <div
                    key={mv.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-slate-200"
                  >
                    <span className="mr-1.5 font-mono text-[10px] text-slate-500">
                      T{mv.turnNumber}
                    </span>
                    {mv.message}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Victory Celebration Modal */}
      {match.status === 'finished' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-3xl border border-amber-400/40 bg-gradient-to-b from-slate-900 to-slate-950 p-6 text-white shadow-[0_0_50px_rgba(245,158,11,0.3)]">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-lg">
                <Trophy className="h-9 w-9" />
              </div>
              <h2 className="mt-3 text-2xl font-black tracking-tight text-white">
                {match.winnerId === user?.id
                  ? match.matchType === 'computer'
                    ? 'YOU DEFEATED CPU!'
                    : 'VICTORY! +50 COINS'
                  : 'MATCH FINISHED'}
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                {match.matchType === 'computer'
                  ? 'Practice match completed and saved to your history.'
                  : 'Match result, Arena Coins & ELO rating recorded automatically.'}
              </p>
            </div>

            <div className="mt-5 space-y-2">
              {(match.standings || []).map((s) => (
                <div
                  key={s.userId}
                  className={`flex items-center justify-between rounded-xl border p-3 ${
                    s.placement === 1
                      ? 'border-amber-400/60 bg-amber-500/15'
                      : 'border-slate-800 bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-black text-amber-400">#{s.placement}</span>
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: COLOR_META[s.color]?.hex }}
                    />
                    <span className="text-sm font-bold text-white">{s.displayName}</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-300">
                    {s.homedCount}/4 Home
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              {match.matchType === 'computer' && (
                <button
                  type="button"
                  onClick={handleRematchComputer}
                  disabled={rematchBusy}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-xs font-black text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Play Again
                </button>
              )}

              {match.tournamentId ? (
                <Link
                  to="/games/ludo/tournaments"
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-xs font-black text-white hover:bg-blue-700"
                >
                  <Sparkles className="h-4 w-4" />
                  View Updated Bracket
                </Link>
              ) : (
                <Link
                  to="/games/ludo"
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-xs font-black text-white hover:bg-blue-700"
                >
                  Back to Ludo Hub
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
