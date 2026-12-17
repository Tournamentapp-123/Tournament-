import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Swords, UserPlus, LogIn, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState([]);

  useEffect(() => {
    if (user) {
      navigate('/games/ludo', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    apiRequest('/api/auth/demo-accounts')
      .then((res) => setDemoAccounts(res.accounts || []))
      .catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(username, password);
      } else {
        await register(username, displayName || username, password);
      }
      navigate('/games/ludo');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function quickDemoSignIn(demoUsername) {
    setError('');
    setSubmitting(true);
    try {
      await login(demoUsername, 'ArenaPass123!');
      navigate('/games/ludo');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:py-14">
      {/* Main Form */}
      <div className="flex-1 rounded-2xl border border-slate-800 bg-[#111827] p-6 shadow-2xl sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
            <Swords className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white">
              {mode === 'login' ? 'Sign In to ESPORTS ARENA' : 'Create Arena Account'}
            </h1>
            <p className="text-xs text-slate-400">
              Compete in online multiplayer Ludo & knockout brackets
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              mode === 'login' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              mode === 'register' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. shadow_knight"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Shadow Knight"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
          >
            {mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>

      {/* Quick Demo Player Switcher for 2-Player Testing */}
      <div className="w-full rounded-2xl border border-slate-800 bg-[#111827] p-6 lg:w-80">
        <div className="flex items-center gap-2 text-cyan-400">
          <Sparkles className="h-4 w-4" />
          <h2 className="text-sm font-black uppercase tracking-wider">Quick Test Accounts</h2>
        </div>
        <p className="mt-1.5 text-xs text-slate-400">
          Open two browser windows or tabs and sign in with two different accounts below to play live
          multiplayer immediately.
        </p>

        <div className="mt-4 space-y-2.5">
          {demoAccounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              disabled={submitting}
              onClick={() => quickDemoSignIn(acc.username)}
              className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-left transition hover:border-cyan-500/50 hover:bg-slate-800"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-black text-white"
                  style={{ backgroundColor: acc.avatarColor }}
                >
                  {acc.displayName[0]}
                </span>
                <div>
                  <div className="text-xs font-bold text-white">{acc.displayName}</div>
                  <div className="text-[11px] text-slate-400">@{acc.username}</div>
                </div>
              </div>
              <span className="rounded-md bg-cyan-500/15 px-2 py-1 text-[11px] font-bold text-cyan-300">
                {acc.eloRating} ELO
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
