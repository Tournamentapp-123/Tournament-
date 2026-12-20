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
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { arenaSocket } from '../lib/ws.js';
import { useAuth } from '../context/AuthContext.jsx';
import { COLOR_META } from '@shared/ludoEngine.ts';
import { ludoAudio } from '../lib/ludoAudio.js';
import LudoBoard from '../components/LudoBoard.jsx';
import Dice3D from '../components/Dice3D.jsx';
import LudoPawn from '../components/LudoPawn.jsx';

const TILTED_BOARD_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220' viewBox='0 0 220 220'%3E%3Cg transform='rotate(-24 110 110)' opacity='0.14'%3E%3Crect x='15' y='15' width='190' height='190' fill='none' stroke='%2393C5FD' stroke-width='2'/%3E%3Crect x='15' y='15' width='74' height='74' fill='%23F21E1E' stroke='%23FFFFFF' stroke-width='1.5'/%3E%3Crect x='131' y='15' width='74' height='74' fill='%23008CFF' stroke='%23FFFFFF' stroke-width='1.5'/%3E%3Crect x='131' y='131' width='74' height='74' fill='%23FFB000' stroke='%23FFFFFF' stroke-width='1.5'/%3E%3Crect x='15' y='131' width='74' height='74' fill='%2313C600' stroke='%23FFFFFF' stroke-width='1.5'/%3E%3Crect x='29' y='29' width='46' height='46' fill='%23FFFFFF'/%3E%3Crect x='145' y='29' width='46' height='46' fill='%23FFFFFF'/%3E%3Crect x='145' y='145' width='46' height='46' fill='%23FFFFFF'/%3E%3Crect x='29' y='145' width='46' height='46' fill='%23FFFFFF'/%3E%3C/g%3E%3C/svg%3E")`;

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
  const [showLogDrawer, setShowLogDrawer] = useState(false);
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
        // Fallback overlay fullscreen works everywhere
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
      <div className="flex min-h-screen items-center justify-center bg-[#06233E] text-white">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#06233E] px-4 py-12 text-center text-white">
        <p className="text-rose-300">{error || 'Match not found'}</p>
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

  // Put viewer ("You") on Left of bottom bar if seated, primary opponent on Right
  const mySeat = match.players?.find((p) => p.userId === user?.id) || match.players?.[0];
  const otherSeats = (match.players || []).filter((p) => p.userId !== mySeat?.userId);
  const rightSeat = otherSeats[0] || match.players?.[1];
  const extraSeats = otherSeats.slice(1);

  function shortLabel(p) {
    if (!p) return '';
    if (p.userId === user?.id) return 'You';
    if (p.isBot) return 'Com';
    return p.displayName;
  }

  function seatStats(p) {
    if (!p) return { homed: 0, active: false, meta: COLOR_META.red };
    return {
      homed: match.tokens.filter((t) => t.userId === p.userId && t.progress === 56).length,
      active: match.status === 'active' && match.currentTurnUserId === p.userId,
      meta: COLOR_META[p.color] || COLOR_META.red,
    };
  }

  const leftInfo = seatStats(mySeat);
  const rightInfo = seatStats(rightSeat);

  return (
    <div
      ref={stageRef}
      style={{
        backgroundColor: '#06233E',
        backgroundImage: `${TILTED_BOARD_BG}, radial-gradient(circle at 50% 45%, #0D4A7A 0%, #07294A 52%, #031526 100%)`,
        backgroundSize: '220px 220px, cover',
      }}
      className={`${
        isFullscreen ? 'fixed inset-0 z-50' : 'h-[100dvh]'
      } flex flex-col justify-between overflow-hidden px-2.5 py-2 text-white sm:px-5 sm:py-3`}
    >
      {/* Top Minimal Floating Gaming Controls Bar */}
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            to={match.tournamentId ? '/games/ludo/tournaments' : '/games/ludo'}
            onClick={() => ludoAudio.playClick()}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/50 bg-[#0A3055]/90 text-white shadow hover:bg-[#12487A]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="rounded-xl border border-white/15 bg-[#0A3055]/85 px-2.5 py-1 backdrop-blur">
            <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
              {match.mode.toUpperCase()} {match.matchType === 'computer' ? 'VS CPU' : match.matchType}
            </div>
            <div className="text-[10px] text-slate-200">
              Turn #{match.turnNumber} &bull; #{match.id.slice(-5)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {match.status === 'active' && (
            <div
              className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-black ${
                secondsLeft <= 8
                  ? 'border-rose-400 bg-rose-600/80 text-white animate-pulse'
                  : 'border-amber-400/40 bg-[#0A3055]/90 text-amber-300'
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
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0A3055]/90 text-slate-100 hover:bg-[#12487A]"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            title={soundOn ? 'Sound On' : 'Sound Muted'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
              soundOn
                ? 'border-emerald-400/50 bg-emerald-600/30 text-emerald-300'
                : 'border-white/15 bg-[#0A3055]/90 text-slate-400'
            }`}
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
            className="hidden h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0A3055]/90 text-slate-100 hover:bg-[#12487A] sm:flex"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          {match.status === 'active' &&
            match.players.some((p) => p.userId === user?.id && !p.forfeited) && (
              <button
                type="button"
                onClick={handleForfeit}
                className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-black transition ${
                  confirmForfeit
                    ? 'border-rose-400 bg-rose-600 text-white'
                    : 'border-rose-400/40 bg-rose-950/60 text-rose-200 hover:bg-rose-800/70'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {confirmForfeit ? 'Confirm?' : 'Quit'}
              </button>
            )}
        </div>
      </div>

      {/* Collapsible Active Rules Strip */}
      {showRulesModal && (
        <div className="mx-auto mt-2 flex w-full max-w-3xl flex-wrap items-center gap-1.5 rounded-xl border border-amber-400/40 bg-[#0A3055]/95 px-3 py-2 text-[11px] text-slate-100">
          <span className="font-black text-amber-300">Rules:</span>
          <span className="rounded bg-black/30 px-2 py-0.5">Timer {rules.turnDurationSec || 35}s</span>
          <span className="rounded bg-black/30 px-2 py-0.5">
            3×6 Forfeit: {rules.threeSixesForfeit !== false ? 'ON' : 'OFF'}
          </span>
          <span className="rounded bg-black/30 px-2 py-0.5">
            Capture Bonus: {rules.bonusTurnOnCapture !== false ? 'ON' : 'OFF'}
          </span>
          <span className="rounded bg-black/30 px-2 py-0.5">
            Exact Home: {rules.exactHomeRequired !== false ? 'ON' : 'OFF'}
          </span>
        </div>
      )}

      {error && (
        <div className="pointer-events-none fixed left-3 right-3 top-14 z-40 mx-auto max-w-md rounded-xl border border-rose-400/60 bg-rose-950/95 px-3 py-1.5 text-center text-xs font-bold text-rose-200 shadow-lg">
          {error}
        </div>
      )}

      {/* Center Stage: Extra Seats (for 3P/4P) + Fixed Classic Square Ludo Board */}
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center overflow-hidden py-1">
        {extraSeats.length > 0 && (
          <div className="mb-1.5 flex w-full max-w-[540px] shrink-0 gap-2">
            {extraSeats.map((p) => {
              const info = seatStats(p);
              return (
                <div
                  key={p.userId}
                  style={{ borderColor: info.active ? info.meta.hex : 'rgba(250,204,21,0.35)' }}
                  className={`flex flex-1 items-center justify-between rounded-xl border-2 bg-[#0D3C6B]/90 px-2.5 py-1.5 ${
                    info.active ? 'ring-2 ring-amber-300' : 'opacity-85'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="h-6 w-5 shrink-0">
                      <LudoPawn color={p.color} active={info.active} />
                    </div>
                    <span className="truncate text-xs font-black text-amber-300">
                      {shortLabel(p)}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-white/90">{info.homed}/4</span>
                </div>
              );
            })}
          </div>
        )}

        <div
          className={`w-full shrink-0 ${
            extraSeats.length > 0
              ? 'max-w-[min(94vw,520px,calc(100dvh-285px))]'
              : 'max-w-[min(94vw,520px,calc(100dvh-245px))]'
          }`}
        >
          <LudoBoard
            match={match}
            currentUserId={user?.id}
            legalMoves={match.legalMoves || []}
            moving={moving}
            onMoveToken={handleMoveToken}
          />
        </div>

        {/* Fixed-Height Slot for Quick Move Token Chips (prevents Ludo board jumping up/down!) */}
        <div className="mt-1.5 flex h-8 w-full max-w-[540px] shrink-0 items-center justify-center gap-1.5 overflow-x-auto whitespace-nowrap px-1">
          {canMove && match.legalMoves?.length > 0 ? (
            match.legalMoves.map((m) => (
              <button
                key={m.tokenIndex}
                type="button"
                disabled={moving}
                onClick={() => handleMoveToken(m.tokenIndex)}
                className="touch-manipulation shrink-0 rounded-full border border-amber-300 bg-amber-400 px-3 py-1 text-[11px] font-black text-slate-950 shadow transition-transform duration-100 hover:bg-amber-300 active:scale-95 disabled:opacity-50"
              >
                Pawn #{m.tokenIndex + 1}{' '}
                {m.isExitYard
                  ? 'Deploy'
                  : m.willReachHome
                    ? 'HOME!'
                    : m.willCapture?.length
                      ? 'CAPTURE!'
                      : `+${match.lastDiceValue}`}
              </button>
            ))
          ) : (
            <span className="text-[10px] font-bold tracking-wide text-cyan-200/70">
              {rolling
                ? 'Rolling dice...'
                : canRoll
                  ? 'Tap dice below to roll'
                  : 'Classic Ludo Arena'}
            </span>
          )}
        </div>
      </div>

      {/* Bottom Classic Golden-Bordered [Pawn | You | DICE | Opponent | Pawn] Dock Bar */}
      <div className="mx-auto w-full max-w-[540px] shrink-0 space-y-1.5">
        <div className="flex h-8 items-center justify-between px-1">
          <button
            type="button"
            onClick={() => {
              ludoAudio.playClick();
              setShowLogDrawer(true);
            }}
            title="Live Move Log"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-amber-400 bg-[#0D3C6B] text-amber-300 shadow-lg hover:bg-[#15528D]"
          >
            <ScrollText className="h-4 w-4" />
          </button>

          <div className="h-5 flex-1 truncate px-2 text-center text-[11px] font-extrabold leading-5 text-amber-200 drop-shadow">
            {match.status === 'finished'
              ? `${match.standings?.[0]?.displayName || 'Winner'} Wins!`
              : canRoll
                ? 'Your Turn — Tap Dice!'
                : canMove
                  ? `Rolled ${match.lastDiceValue} — Tap a glowing pawn`
                  : currentPlayer?.isBot
                    ? 'Computer rolling...'
                    : latestMove?.message || `${currentPlayer?.displayName || 'Opponent'}'s Turn`}
          </div>

          <div className="w-8 text-right">
            {rightSeat && !rightSeat.isBot && (
              rightSeat.connected ? (
                <Wifi className="ml-auto h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="ml-auto h-3.5 w-3.5 text-amber-400" />
              )
            )}
          </div>
        </div>

        {/* Classic Mobile Ludo Dock Bar matching Image 2 */}
        <div className="relative flex items-center justify-between rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-[#1E64B5] via-[#12488C] to-[#0B2D5C] px-2.5 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.65)] sm:px-4">
          {/* Left Player Slot (You) */}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div
              className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 bg-[#09244A] p-1.5 transition-all ${
                leftInfo.active
                  ? 'border-amber-300 ring-2 ring-white shadow-[0_0_16px_rgba(255,255,255,0.8)]'
                  : 'border-white/30'
              }`}
            >
              {mySeat && (
                <LudoPawn color={mySeat.color} active={leftInfo.active} />
              )}
            </div>
            <div className="min-w-0">
              <div
                className="truncate text-base font-black tracking-wide text-amber-400 sm:text-lg"
                style={{ textShadow: '0 2px 3px rgba(0,0,0,0.85)' }}
              >
                {shortLabel(mySeat)}
              </div>
              <div className="text-[10px] font-bold text-cyan-100">
                {leftInfo.homed}/4 Home
              </div>
            </div>
          </div>

          {/* Center Interactive Dice Pedestal */}
          <div
            className="mx-2 flex shrink-0 items-center justify-center rounded-2xl border-2 p-1 shadow-inner transition-colors"
            style={{
              backgroundColor: activeColorMeta?.hex || '#13C600',
              borderColor: canRoll ? '#FDE047' : '#0F172A',
              boxShadow: canRoll ? `0 0 22px ${activeColorMeta?.hex || '#13C600'}` : undefined,
            }}
          >
            <Dice3D
              value={match.lastDiceValue || 6}
              rolling={rolling}
              canRoll={canRoll}
              accentColor={activeColorMeta?.hex || '#FACC15'}
              onRoll={handleRollDice}
            />
          </div>

          {/* Right Player Slot (Opponent / Computer) */}
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
            {rightSeat && (
              <>
                <div className="min-w-0">
                  <div
                    className="truncate text-base font-black tracking-wide text-amber-400 sm:text-lg"
                    style={{ textShadow: '0 2px 3px rgba(0,0,0,0.85)' }}
                  >
                    {shortLabel(rightSeat)}
                  </div>
                  <div className="text-[10px] font-bold text-cyan-100">
                    {rightInfo.homed}/4 Home
                  </div>
                </div>
                <div
                  className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 bg-[#09244A] p-1.5 transition-all ${
                    rightInfo.active
                      ? 'border-amber-300 ring-2 ring-white shadow-[0_0_16px_rgba(255,255,255,0.8)]'
                      : 'border-white/30'
                  }`}
                >
                  <LudoPawn color={rightSeat.color} active={rightInfo.active} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Live Move Log Modal Drawer */}
      {showLogDrawer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#0A2547] p-4 text-white shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                <ScrollText className="h-4 w-4" />
                Live Match Feed ({match.moves?.length || 0})
              </div>
              <button
                type="button"
                onClick={() => setShowLogDrawer(false)}
                className="rounded-lg bg-white/10 p-1 text-slate-200 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {[...(match.moves || [])].reverse().slice(0, 25).map((mv) => (
                <div
                  key={mv.id}
                  className="rounded-lg border border-white/10 bg-black/25 px-3 py-1.5 text-slate-100"
                >
                  <span className="mr-1.5 font-mono text-[10px] text-amber-300">
                    T{mv.turnNumber}
                  </span>
                  {mv.message}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Victory Celebration Modal */}
      {match.status === 'finished' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-3xl border border-amber-400/50 bg-gradient-to-b from-[#0C356A] to-[#051B38] p-6 text-white shadow-[0_0_50px_rgba(245,158,11,0.35)]">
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
              <p className="mt-1 text-xs text-slate-200">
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
                      ? 'border-amber-400/70 bg-amber-500/20'
                      : 'border-white/15 bg-black/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-black text-amber-300">#{s.placement}</span>
                    <div className="h-6 w-5">
                      <LudoPawn color={s.color} />
                    </div>
                    <span className="text-sm font-bold text-white">{s.displayName}</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-200">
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
