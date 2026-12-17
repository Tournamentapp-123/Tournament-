import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Gamepad2,
  DoorOpen,
  Trophy,
  Zap,
  History,
  Award,
  Loader2,
  Play,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { arenaSocket } from '../lib/ws.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function LudoHubPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [searchingMode, setSearchingMode] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadOverview() {
    try {
      const data = await apiRequest('/api/ludo/overview');
      setOverview(data);
      if (data.matchmaking?.inQueue) {
        setSearchingMode(data.matchmaking.entry.mode);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
    refreshUser().catch(() => {});

    const unsubMatchFound = arenaSocket.on('match_found', (payload) => {
      if (payload?.matchId) {
        setSearchingMode(null);
        navigate(`/games/ludo/play/${payload.matchId}`);
      }
    });

    return () => {
      unsubMatchFound();
    };
  }, [navigate]);

  async function handleQuickMatch(mode) {
    setError('');
    try {
      const res = await apiRequest('/api/ludo/matchmaking/join', {
        method: 'POST',
        body: { mode },
      });
      if (res.matched && res.match?.id) {
        navigate(`/games/ludo/play/${res.match.id}`);
      } else {
        setSearchingMode(mode);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCancelQueue() {
    try {
      await apiRequest('/api/ludo/matchmaking/leave', { method: 'POST' });
      setSearchingMode(null);
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
      </div>
    );
  }

  const stats = overview?.stats || {};
  const winRate =
    stats.matchesPlayed > 0
      ? Math.round((stats.wins / stats.matchesPlayed) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Reconnect Banner if active match exists */}
      {overview?.activeMatches?.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-emerald-300">
              Active Match In Progress
            </div>
            <div className="text-sm font-semibold text-white">
              You have {overview.activeMatches.length} live Ludo match(es) waiting for you.
            </div>
          </div>
          <Link
            to={`/games/ludo/play/${overview.activeMatches[0].id}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-black text-slate-950 transition hover:bg-emerald-400"
          >
            <Play className="h-4 w-4" />
            Reconnect Now
          </Link>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Play Modes Header */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Matchmaking Card */}
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-black text-white">
                <Gamepad2 className="h-6 w-6 text-cyan-400" />
                Ludo Arena Hub
              </h1>
              <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                Welcome back, <span className="font-bold text-white">{user?.displayName}</span>.
                Choose a competitive mode or jump into a private lobby.
              </p>
            </div>
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2 text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Arena Rating
              </div>
              <div className="text-lg font-black text-white">{stats.eloRating ?? 1000} ELO</div>
            </div>
          </div>

          {searchingMode ? (
            <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl border border-cyan-500/40 bg-cyan-500/10 p-5 sm:flex-row">
              <div className="flex items-center gap-3">
                <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
                <div>
                  <div className="text-sm font-black text-white">
                    Searching {searchingMode.toUpperCase()} Ranked Match...
                  </div>
                  <div className="text-xs text-cyan-200">
                    You will automatically enter the board once opponents join.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelQueue}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/20 px-4 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/30"
              >
                <XCircle className="h-4 w-4" />
                Cancel Queue
              </button>
            </div>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleQuickMatch('2p')}
                className="group flex flex-col justify-between rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-cyan-500/15 to-blue-600/10 p-5 text-left transition hover:border-cyan-400"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-cyan-500/20 px-2.5 py-1 text-xs font-black text-cyan-300">
                    1v1 DUEL
                  </span>
                  <Zap className="h-5 w-5 text-cyan-400 transition group-hover:scale-110" />
                </div>
                <div className="mt-4">
                  <div className="text-lg font-black text-white">2-Player Quick Match</div>
                  <div className="mt-1 text-xs text-slate-300">
                    Fast head-to-head Ludo on opposite corners (Red vs Gold).
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickMatch('4p')}
                className="group flex flex-col justify-between rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 to-rose-500/10 p-5 text-left transition hover:border-amber-400"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-black text-amber-300">
                    4-PLAYER BATTLE
                  </span>
                  <Zap className="h-5 w-5 text-amber-400 transition group-hover:scale-110" />
                </div>
                <div className="mt-4">
                  <div className="text-lg font-black text-white">4-Player Quick Match</div>
                  <div className="mt-1 text-xs text-slate-300">
                    Full 4-color chaos with captures, safe stars, and ELO rewards.
                  </div>
                </div>
              </button>
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Link
              to="/games/ludo/rooms"
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3.5 text-sm font-bold text-white transition hover:border-emerald-500/50"
            >
              <span className="flex items-center gap-2.5">
                <DoorOpen className="h-5 w-5 text-emerald-400" />
                Create / Join Private Room
              </span>
              <span className="text-xs text-emerald-400">Open &rarr;</span>
            </Link>

            <Link
              to="/games/ludo/tournaments"
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3.5 text-sm font-bold text-white transition hover:border-amber-500/50"
            >
              <span className="flex items-center gap-2.5">
                <Trophy className="h-5 w-5 text-amber-400" />
                Tournament Brackets
              </span>
              <span className="text-xs text-amber-400">View &rarr;</span>
            </Link>
          </div>
        </div>

        {/* Player Stats Summary */}
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
          <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-300">
            <Award className="h-4 w-4 text-cyan-400" />
            Your Ludo Statistics
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[
              { label: 'Matches', value: stats.matchesPlayed ?? 0 },
              { label: 'Wins', value: stats.wins ?? 0 },
              { label: 'Win Rate', value: `${winRate}%` },
              { label: 'Captures', value: stats.tokensCaptured ?? 0 },
              { label: 'Tokens Home', value: stats.tokensHomed ?? 0 },
              { label: 'Best Streak', value: stats.bestStreak ?? 0 },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3"
              >
                <div className="text-[11px] font-medium text-slate-400">{s.label}</div>
                <div className="mt-0.5 text-lg font-black text-white">{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Match History & Leaderboard */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
          <h2 className="flex items-center gap-2 text-base font-black text-white">
            <History className="h-5 w-5 text-cyan-400" />
            Your Match History
          </h2>
          {overview?.history?.length ? (
            <div className="mt-4 space-y-2.5">
              {overview.history.map((h) => {
                const won = h.winnerId === user?.id;
                return (
                  <Link
                    key={h.id}
                    to={`/games/ludo/play/${h.matchId}`}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 transition hover:border-slate-600"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                            won
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {won ? 'Victory' : 'Defeat'}
                        </span>
                        <span className="text-xs font-bold text-white">
                          {h.mode.toUpperCase()} &bull; {h.matchType}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        Winner: <span className="text-slate-200">{h.winnerName}</span> &bull;{' '}
                        {h.totalTurns} turns
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-cyan-400">Replay &rarr;</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-400">
              No completed matches yet. Start a Quick Match or join a Room!
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
          <h2 className="flex items-center gap-2 text-base font-black text-white">
            <Trophy className="h-5 w-5 text-amber-400" />
            Arena ELO Leaderboard
          </h2>
          <div className="mt-4 space-y-2">
            {(overview?.leaderboard || []).slice(0, 8).map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/60 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <span className="w-5 text-xs font-black text-slate-400">#{idx + 1}</span>
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: p.avatarColor }}
                  >
                    {p.displayName[0]}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-white">{p.displayName}</div>
                    <div className="text-[10px] text-slate-400">
                      {p.stats?.wins ?? 0}W / {p.stats?.losses ?? 0}L &bull; {p.trophies ?? 0}{' '}
                      Trophies
                    </div>
                  </div>
                </div>
                <span className="text-xs font-black text-cyan-300">{p.eloRating} ELO</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
