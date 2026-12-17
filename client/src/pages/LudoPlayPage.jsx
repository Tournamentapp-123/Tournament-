import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { arenaSocket } from '../lib/ws.js';
import { useAuth } from '../context/AuthContext.jsx';
import { COLOR_META } from '@shared/ludoEngine.ts';
import LudoBoard from '../components/LudoBoard.jsx';
import Dice3D from '../components/Dice3D.jsx';

export default function LudoPlayPage() {
  const { matchId } = useParams();
  const { user, refreshUser } = useAuth();

  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rolling, setRolling] = useState(false);
  const [moving, setMoving] = useState(false);
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(35);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiRequest(`/api/ludo/matches/${matchId}`);
        if (active && res.match) setMatch(res.match);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();

    // Fallback poll every 3s in case a mobile WebSocket packet drops while active
    const pollTimer = setInterval(() => {
      if (!active) return;
      apiRequest(`/api/ludo/matches/${matchId}`)
        .then((res) => {
          if (active && res?.match) {
            setMatch((prev) =>
              !prev || res.match.stateVersion >= prev.stateVersion ? res.match : prev
            );
          }
        })
        .catch(() => {});
    }, 3000);

    const channel = `match:${matchId}`;
    const unsubCh = arenaSocket.subscribe(channel);
    const unsubSnap = arenaSocket.on('match_snapshot', (data) => {
      if (data?.id === matchId) setMatch(data);
    });
    const unsubUpd = arenaSocket.on('match_update', (data) => {
      if (data?.id === matchId) {
        setMatch(data);
        if (data.status === 'finished') {
          refreshUser().catch(() => {});
        }
      }
    });

    return () => {
      active = false;
      clearInterval(pollTimer);
      unsubCh();
      unsubSnap();
      unsubUpd();
    };
  }, [matchId]);

  useEffect(() => {
    if (!match?.turnDeadlineAt || match?.status !== 'active') {
      setSecondsLeft(0);
      return;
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

  const currentPlayer = useMemo(
    () => match?.players?.find((p) => p.userId === match.currentTurnUserId) || null,
    [match]
  );

  const isMyTurn = Boolean(
    match && user && match.status === 'active' && match.currentTurnUserId === user.id
  );
  const canRoll = isMyTurn && match.turnPhase === 'roll' && !rolling;
  const canMove = isMyTurn && match.turnPhase === 'move' && !moving;

  async function handleRollDice() {
    if (!canRoll) return;
    setError('');
    setRolling(true);
    try {
      const res = await apiRequest(`/api/ludo/matches/${matchId}/roll`, { method: 'POST' });
      if (res.match) setMatch(res.match);
    } catch (err) {
      setError(err.message);
    } finally {
      setTimeout(() => setRolling(false), 260);
    }
  }

  async function handleMoveToken(tokenIndex) {
    if (!canMove) return;
    setError('');
    setMoving(true);
    try {
      const res = await apiRequest(`/api/ludo/matches/${matchId}/move`, {
        method: 'POST',
        body: { tokenIndex },
      });
      if (res.match) setMatch(res.match);
    } catch (err) {
      setError(err.message);
    } finally {
      setMoving(false);
    }
  }

  async function handleForfeit() {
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

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <p className="text-rose-600">{error || 'Match not found'}</p>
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

  return (
    <div className="mx-auto max-w-6xl px-3 py-3 sm:px-6 sm:py-5">
      {/* Top Match Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            to={match.tournamentId ? '/games/ludo/tournaments' : '/games/ludo'}
            className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-slate-900 sm:text-sm">
              {match.mode.toUpperCase()} {match.matchType} Match
            </div>
            <div className="text-[11px] text-slate-500">
              Turn #{match.turnNumber} &bull; ID:{' '}
              <span className="font-mono">{match.id.slice(-6)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {match.status === 'active' && (
            <div className="flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-black text-blue-700">
              <Clock className="h-3.5 w-3.5" />
              <span>{secondsLeft}s</span>
            </div>
          )}
          {match.status === 'active' &&
            match.players.some((p) => p.userId === user?.id && !p.forfeited) && (
              <button
                type="button"
                onClick={handleForfeit}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                  confirmForfeit
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {confirmForfeit ? 'Tap again to Forfeit' : 'Forfeit'}
              </button>
            )}
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="mb-2.5 flex flex-wrap gap-1.5 lg:hidden">
        {match.players.map((p) => {
          const meta = COLOR_META[p.color] || COLOR_META.red;
          const active = match.status === 'active' && match.currentTurnUserId === p.userId;
          return (
            <div
              key={p.userId}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                active
                  ? 'border-slate-900 bg-white text-slate-900 shadow-sm ring-2 ring-blue-500/40'
                  : 'border-slate-200 bg-white/80 text-slate-600'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: meta.hex }}
              />
              <span className="max-w-[96px] truncate">{p.displayName}</span>
              {p.userId === user?.id && (
                <span className="text-[9px] font-black text-blue-600">(YOU)</span>
              )}
            </div>
          );
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-12 lg:items-start lg:gap-5">
        <div className="lg:col-span-7">
          <LudoBoard
            match={match}
            currentUserId={user?.id}
            legalMoves={match.legalMoves || []}
            onMoveToken={handleMoveToken}
          />
        </div>

        <div className="space-y-3 lg:col-span-5 lg:space-y-4">
          {/* Active Turn & Dice Control */}
          <div
            className="rounded-2xl border-2 bg-white p-3.5 shadow-sm sm:p-5"
            style={{
              borderColor: isMyTurn ? activeColorMeta?.hex || '#2563EB' : '#E2E8F0',
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: activeColorMeta?.hex || '#64748B' }}
                  />
                  <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                    {match.status === 'finished'
                      ? 'Match Complete'
                      : isMyTurn
                        ? 'Your Turn!'
                        : `${currentPlayer?.displayName || 'Opponent'}'s Turn`}
                  </span>
                </div>
                <div className="mt-1 text-base font-black text-slate-900 sm:text-lg">
                  {match.status === 'finished'
                    ? `${match.standings?.[0]?.displayName || 'Winner'} Wins!`
                    : canRoll
                      ? 'Tap the dice to roll'
                      : canMove
                        ? `Rolled ${match.lastDiceValue} — Tap a glowing token`
                        : match.lastDiceValue
                          ? `Last roll: ${match.lastDiceValue}`
                          : 'Waiting for roll...'}
                </div>
                {latestMove && (
                  <p className="mt-1 truncate text-xs text-slate-500">{latestMove.message}</p>
                )}
              </div>

              <Dice3D
                value={match.lastDiceValue || 6}
                rolling={rolling}
                canRoll={canRoll}
                accentColor={activeColorMeta?.hex || '#2563EB'}
                onRoll={handleRollDice}
              />
            </div>

            {canMove && match.legalMoves?.length > 0 && (
              <div className="mt-3.5 border-t border-slate-100 pt-3">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  Quick Move Options
                </div>
                <div className="flex flex-wrap gap-2">
                  {match.legalMoves.map((m) => (
                    <button
                      key={m.tokenIndex}
                      type="button"
                      onClick={() => handleMoveToken(m.tokenIndex)}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-900 transition hover:bg-blue-600 hover:text-white"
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

          {/* Players HUD */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2.5 text-xs font-black uppercase tracking-wider text-slate-500">
              Players
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {match.players.map((p) => {
                const meta = COLOR_META[p.color];
                const homed = match.tokens.filter(
                  (t) => t.userId === p.userId && t.progress === 56
                ).length;
                const active = match.status === 'active' && match.currentTurnUserId === p.userId;

                return (
                  <div
                    key={p.userId}
                    className={`flex items-center justify-between rounded-xl border p-3 ${
                      active
                        ? 'border-blue-500 bg-blue-50/50'
                        : 'border-slate-100 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-black text-white shadow"
                        style={{ backgroundColor: meta.hex }}
                      >
                        {p.displayName[0]}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                          {p.displayName}
                          {p.userId === user?.id && (
                            <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-black text-blue-700">
                              YOU
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {meta.name} &bull; {homed}/4 Home
                        </div>
                      </div>
                    </div>

                    <div>
                      {p.forfeited ? (
                        <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Forfeit
                        </span>
                      ) : p.connected ? (
                        <Wifi className="h-3.5 w-3.5 text-emerald-600" title="Connected" />
                      ) : (
                        <WifiOff className="h-3.5 w-3.5 text-amber-500" title="Reconnecting" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Move Feed */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-500">
              <ScrollText className="h-4 w-4 text-blue-600" />
              Live Match Feed
            </div>
            <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {[...(match.moves || [])].reverse().slice(0, 20).map((mv) => (
                <div
                  key={mv.id}
                  className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 text-slate-700"
                >
                  <span className="mr-1.5 font-mono text-[10px] text-slate-400">
                    T{mv.turnNumber}
                  </span>
                  {mv.message}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Winner Modal */}
      {match.status === 'finished' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
                <Trophy className="h-8 w-8" />
              </div>
              <h2 className="mt-3 text-2xl font-black text-slate-900">
                {match.winnerId === user?.id ? 'VICTORY! +50 COINS' : 'MATCH FINISHED'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Match result, Arena Coins &amp; ELO rating recorded automatically.
              </p>
            </div>

            <div className="mt-5 space-y-2">
              {(match.standings || []).map((s) => (
                <div
                  key={s.userId}
                  className={`flex items-center justify-between rounded-xl border p-3 ${
                    s.placement === 1
                      ? 'border-amber-300 bg-amber-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-black text-amber-600">#{s.placement}</span>
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: COLOR_META[s.color]?.hex }}
                    />
                    <span className="text-sm font-bold text-slate-900">{s.displayName}</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-600">
                    {s.homedCount}/4 Home
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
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
