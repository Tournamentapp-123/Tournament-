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
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const stats = overview?.stats || {};
  const winRate =
    stats.matchesPlayed > 0
      ? Math.round((stats.wins / stats.matchesPlayed) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-5">
      {overview?.activeMatches?.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-emerald-700">
              Active Match In Progress
            </div>
            <div className="text-sm font-bold text-slate-900">
              You have {overview.activeMatches.length} live Ludo match(es) waiting for you.
            </div>
          </div>
          <Link
            to={`/games/ludo/play/${overview.activeMatches[0].id}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-black text-white hover:bg-emerald-700"
          >
            <Play className="h-4 w-4" />
            Reconnect Now
          </Link>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-black text-slate-900">
                <Gamepad2 className="h-6 w-6 text-blue-600" />
                Ludo Multiplayer Hub
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Online matchmaking, private friend rooms &amp; knockout brackets.
              </p>
            </div>
            <div className="rounded-xl bg-blue-50 px-3.5 py-2 text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                Skill Rating
              </div>
              <div className="text-base font-black text-slate-900">
                {stats.eloRating ?? 1000} ELO
              </div>
            </div>
          </div>

          {searchingMode ? (
            <div className="mt-5 flex flex-col items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:flex-row">
              <div className="flex items-center gap-3">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                <div>
                  <div className="text-sm font-black text-slate-900">
                    Searching {searchingMode.toUpperCase()} Match...
                  </div>
                  <div className="text-xs text-slate-600">
                    Auto-joining the board as soon as players connect.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelQueue}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                <XCircle className="h-4 w-4" />
                Cancel
              </button>
            </div>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleQuickMatch('2p')}
                className="group relative flex h-40 flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-left text-white shadow-md shadow-blue-600/20 transition hover:brightness-105"
              >
                <img
                  src="/images/ludo-1v1.jpg"
                  alt="2-Player Ludo"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-transparent" />
                <div className="relative z-10 flex w-full items-center justify-between">
                  <span className="rounded-lg bg-black/50 px-2.5 py-1 text-[10px] font-black backdrop-blur-sm">
                    1v1 DUEL
                  </span>
                  <Zap className="h-5 w-5 text-amber-300" />
                </div>
                <div className="relative z-10">
                  <div className="text-lg font-black">2-Player Quick Match</div>
                  <div className="mt-0.5 text-xs text-blue-100">
                    Head-to-head Ludo. Win +50 Free Arena Coins!
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickMatch('4p')}
                className="group relative flex h-40 flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 to-purple-700 p-5 text-left text-white shadow-md shadow-violet-600/20 transition hover:brightness-105"
              >
                <img
                  src="/images/ludo-hero.jpg"
                  alt="4-Player Ludo"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-transparent" />
                <div className="relative z-10 flex w-full items-center justify-between">
                  <span className="rounded-lg bg-black/50 px-2.5 py-1 text-[10px] font-black backdrop-blur-sm">
                    4-PLAYER
                  </span>
                  <Zap className="h-5 w-5 text-amber-300" />
                </div>
                <div className="relative z-10">
                  <div className="text-lg font-black">4-Player Quick Match</div>
                  <div className="mt-0.5 text-xs text-purple-100">
                    4-color arena battle with captures &amp; safe stars!
                  </div>
                </div>
              </button>
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Link
              to="/games/ludo/rooms"
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900 transition hover:border-blue-400"
            >
              <span className="flex items-center gap-2">
                <DoorOpen className="h-5 w-5 text-emerald-600" />
                Private Rooms
              </span>
              <span className="text-xs text-blue-600">Open &rarr;</span>
            </Link>

            <Link
              to="/games/ludo/tournaments"
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900 transition hover:border-blue-400"
            >
              <span className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-500" />
                Knockout &amp; League
              </span>
              <span className="text-xs text-blue-600">View &rarr;</span>
            </Link>

            <Link
              to="/games/ludo/history"
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900 transition hover:border-blue-400"
            >
              <span className="flex items-center gap-2">
                <History className="h-5 w-5 text-blue-600" />
                Full Match History
              </span>
              <span className="text-xs text-blue-600">Open &rarr;</span>
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700">
            <Award className="h-4 w-4 text-blue-600" />
            Your Ludo Stats
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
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
                className="rounded-xl border border-slate-100 bg-slate-50 p-3"
              >
                <div className="text-[11px] font-medium text-slate-500">{s.label}</div>
                <div className="mt-0.5 text-lg font-black text-slate-900">{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Match History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
          <History className="h-5 w-5 text-blue-600" />
          Recent Match History
        </h2>
        {overview?.history?.length ? (
          <div className="mt-3 space-y-2">
            {overview.history.map((h) => {
              const won = h.winnerId === user?.id;
              return (
                <Link
                  key={h.id}
                  to={`/games/ludo/play/${h.matchId}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 transition hover:border-blue-300"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                          won
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {won ? 'Victory' : 'Defeat'}
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {h.mode.toUpperCase()} &bull; {h.matchType}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Winner: <span className="font-semibold text-slate-700">{h.winnerName}</span>{' '}
                      &bull; {h.totalTurns} turns
                    </div>
                  </div>
                  <span className="text-xs font-bold text-blue-600">View &rarr;</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500">
            No completed matches yet. Start a Quick Match or join a Room!
          </p>
        )}
      </div>
    </div>
  );
}
