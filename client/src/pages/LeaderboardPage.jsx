import React, { useEffect, useState } from 'react';
import { Crown, Trophy, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api.js';

export default function LeaderboardPage() {
  const [game, setGame] = useState('overall');
  const [period, setPeriod] = useState('all-time');
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/api/arena/leaderboard?game=${game}&period=${period}`)
      .then((res) => setPlayers(res.leaderboard || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [game, period]);

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-5">
      <h1 className="text-center text-xl font-black tracking-widest text-blue-600 sm:text-2xl">
        ARENA LEADERBOARD
      </h1>

      {/* 4 Game Sections */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {[
          { key: 'overall', label: 'Overall' },
          { key: 'free-fire', label: 'Free Fire' },
          { key: 'bgmi', label: 'BGMI' },
          { key: 'ludo', label: 'Ludo' },
        ].map((g) => (
          <button
            key={g.key}
            type="button"
            onClick={() => setGame(g.key)}
            className={`rounded-xl py-2 text-xs font-extrabold transition ${
              game === g.key ? 'bg-blue-600 text-white shadow' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      {/* Timeframe Filters */}
      <div className="flex justify-center gap-2">
        {[
          { key: 'daily', label: 'Daily' },
          { key: 'weekly', label: 'Weekly' },
          { key: 'monthly', label: 'Monthly' },
          { key: 'all-time', label: 'All-Time' },
        ].map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setPeriod(p.key)}
            className={`rounded-full px-3.5 py-1 text-[11px] font-bold transition ${
              period === p.key
                ? 'bg-violet-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">
        <div className="flex items-center gap-6">
          <span>RANK</span>
          <span>PLAYER</span>
        </div>
        <span>MATCHES / WINS / POINTS</span>
      </div>

      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="space-y-2">
          {players.map((p) => {
            const isTop3 = p.rank <= 3;

            return (
              <div
                key={p.id}
                className={`relative flex items-center justify-between rounded-xl px-4 py-3.5 shadow-sm transition ${
                  isTop3
                    ? 'bg-gradient-to-r from-violet-700 via-purple-600 to-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="relative w-7 text-sm font-black">
                    {p.rank === 1 && (
                      <Crown className="absolute -top-3.5 left-0 h-3.5 w-3.5 text-amber-300" />
                    )}
                    #{p.rank}
                  </div>
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-black text-white ring-2 ring-white/40"
                    style={{ backgroundColor: p.avatarColor }}
                  >
                    {p.displayName?.[0]?.toUpperCase() || 'P'}
                  </div>
                  <div>
                    <div className="text-sm font-bold">{p.displayName}</div>
                    <div
                      className={`text-[10px] font-medium ${
                        isTop3 ? 'text-purple-100' : 'text-slate-500'
                      }`}
                    >
                      {p.matchesPlayed} Matches &bull; {p.wins} Wins
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-sm font-extrabold">
                  <Trophy className="h-4 w-4 text-amber-300" />
                  <span>{p.totalPoints} pts</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
