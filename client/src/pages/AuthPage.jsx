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
      navigate('/', { replace: true });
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
      let signedUser;
      if (mode === 'login') {
        signedUser = await login(username, password);
      } else {
        signedUser = await register(username, displayName || username, password);
      }
      navigate(signedUser?.role === 'admin' ? '/admin' : '/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function quickDemoSignIn(acc) {
    setError('');
    setSubmitting(true);
    try {
      const demoPass = acc.role === 'admin' ? 'ArenaAdmin123!' : 'ArenaPass123!';
      const signedUser = await login(acc.username, demoPass);
      navigate(signedUser?.role === 'admin' ? '/admin' : '/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-6 lg:flex-row lg:py-10">
      <div className="flex-1 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Swords className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900">
              {mode === 'login' ? 'Sign In to ESPORTS ARENA' : 'Create Arena Account'}
            </h1>
            <p className="text-xs text-slate-500">
              Play multiplayer Ludo &amp; skill tournaments
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              mode === 'login' ? 'bg-blue-600 text-white shadow' : 'text-slate-600'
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
              mode === 'register' ? 'bg-blue-600 text-white shadow' : 'text-slate-600'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Username</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. shadow_knight"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Raja"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-black text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 disabled:opacity-50"
          >
            {mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>

      {demoAccounts.length > 0 && (
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:w-80">
          <div className="flex items-center gap-2 text-blue-600">
            <Sparkles className="h-4 w-4" />
            <h2 className="text-xs font-black uppercase tracking-wider">Quick Test Accounts</h2>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Use two tabs with different accounts below to test real-time multiplayer Ludo.
          </p>

          <div className="mt-4 space-y-2.5">
            {demoAccounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                disabled={submitting}
                onClick={() => quickDemoSignIn(acc)}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-blue-500 hover:bg-blue-50/50"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-black text-white"
                    style={{ backgroundColor: acc.avatarColor }}
                  >
                    {acc.displayName[0]}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-slate-900">{acc.displayName}</div>
                    <div className="text-[11px] text-slate-500">@{acc.username}</div>
                  </div>
                </div>
                <span
                  className={`rounded-md px-2 py-1 text-[11px] font-bold ${
                    acc.role === 'admin'
                      ? 'bg-slate-900 text-white'
                      : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  {acc.role === 'admin' ? 'ADMIN' : `${acc.eloRating} ELO`}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
