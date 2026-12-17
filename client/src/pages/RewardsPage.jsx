import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coins, Gift, Gamepad2, Trophy, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function RewardsPage() {
  const { user, refreshUser } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [claiming, setClaiming] = useState(false);

  async function loadData() {
    try {
      const res = await apiRequest('/api/arena/dashboard');
      setTransactions(res.coinTransactions || []);
      setStats(res.stats || null);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleClaimDaily() {
    setMessage('');
    setError('');
    setClaiming(true);
    try {
      const res = await apiRequest('/api/arena/claim-daily-coins', { method: 'POST' });
      setMessage(`Claimed +${res.claimed} free Arena Coins!`);
      await refreshUser();
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-5">
      {/* Blue Balance Card inspired by Screenshot 5 (Free Skill Coins Only) */}
      <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-center text-white shadow-lg shadow-blue-600/20">
        <div className="text-[11px] font-bold uppercase tracking-widest text-blue-100">
          TOTAL ARENA COINS (FREE PLAY)
        </div>
        <div className="mt-2 flex items-center justify-center gap-2 text-4xl font-black">
          <Coins className="h-8 w-8 text-amber-300" />
          <span>{Number(user?.arenaCoins ?? 200).toFixed(2)}</span>
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 text-xs font-semibold text-blue-100">
          <span>ELO Rating: {user?.eloRating ?? 1000}</span>
          <span>|</span>
          <span className="inline-flex items-center gap-1">
            <Trophy className="h-3.5 w-3.5 text-amber-300" />
            Trophies: {user?.trophies ?? 0}
          </span>
        </div>
      </div>

      {/* Two Action Buttons matching Screenshot 5 */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleClaimDaily}
          disabled={claiming}
          className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-xs font-extrabold text-white shadow transition hover:bg-emerald-700 disabled:opacity-60 sm:text-sm"
        >
          <Gift className="h-4 w-4" />
          {claiming ? 'Claiming...' : 'Claim +100 Bonus'}
        </button>

        <Link
          to="/games/ludo"
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-xs font-extrabold text-white shadow transition hover:bg-blue-700 sm:text-sm"
        >
          <Gamepad2 className="h-4 w-4" />
          Win +50 in Ludo
        </Link>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs text-blue-800">
        <span className="font-bold">Skill-Based Virtual Points Only:</span> Arena Coins &amp;
        Trophies are free gameplay rewards. No real-money deposits, betting, or cash withdrawals
        are supported.
      </div>

      {/* Recent Coin Activity */}
      <div>
        <h2 className="text-base font-extrabold text-slate-900">Recent Coin Rewards</h2>
        {transactions.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white py-10 text-center text-sm font-medium text-slate-500">
            No coin transactions yet. Claim your Daily Bonus or win a Ludo match!
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">{tx.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {new Date(tx.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
                <span className="text-sm font-black text-emerald-600">+{tx.amount}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-center">
            <div className="text-[11px] font-semibold text-slate-500">Matches</div>
            <div className="text-lg font-black text-slate-900">{stats.matchesPlayed}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-center">
            <div className="text-[11px] font-semibold text-slate-500">Wins</div>
            <div className="text-lg font-black text-emerald-600">{stats.wins}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-center">
            <div className="text-[11px] font-semibold text-slate-500">Captures</div>
            <div className="text-lg font-black text-blue-600">{stats.tokensCaptured}</div>
          </div>
        </div>
      )}
    </div>
  );
}
