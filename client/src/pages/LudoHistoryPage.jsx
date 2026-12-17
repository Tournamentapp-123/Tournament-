import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, ArrowLeft, Trophy, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function LudoHistoryPage() {
  const { user } = useAuth();
  const [data, setData] = useState({ myMatches: [], allMatches: [] });
  const [tab, setTab] = useState('mine');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/ludo/history')
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const list = tab === 'mine' ? data.myMatches : data.allMatches;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/games/ludo"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="flex items-center gap-2 text-xl font-black text-slate-900">
              <History className="h-5 w-5 text-blue-600" />
              Ludo Match History
            </h1>
            <p className="text-xs text-slate-500">
              Verified match outcomes, standings &amp; replays
            </p>
          </div>
        </div>

        <div className="flex gap-1.5 rounded-xl bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              tab === 'mine' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            My Matches
          </button>
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              tab === 'all' ? 'bg-blue-600 text-white' : 'text-slate-600'
            }`}
          >
            All Arena
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No recorded Ludo matches yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {list.map((h) => {
            const won = h.winnerId === user?.id;
            return (
              <Link
                key={h.id}
                to={`/games/ludo/play/${h.matchId}`}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-400 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                        won
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {h.mode.toUpperCase()} &bull; {h.matchType}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-600">
                      <Trophy className="h-3.5 w-3.5" /> Winner: {h.winnerName}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] text-slate-500">
                    <span>{h.players.map((p) => p.displayName).join(' vs ')}</span>
                    <span>&bull;</span>
                    <span>{h.totalTurns} turns</span>
                  </div>
                </div>
                <span className="text-xs font-extrabold text-blue-600">View Board &rarr;</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
