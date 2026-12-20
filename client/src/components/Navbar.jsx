import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Coins, Plus, Bell, Shield, Swords, LogIn } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, wsStatus } = useAuth();
  const location = useLocation();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastFetchedRef = useRef({ userId: null, at: 0 });

  useEffect(() => {
    if (!user) return;
    const now = Date.now();
    if (
      lastFetchedRef.current.userId === user.id &&
      now - lastFetchedRef.current.at < 30000
    ) {
      return;
    }
    lastFetchedRef.current = { userId: user.id, at: now };
    apiRequest('/api/arena/dashboard')
      .then((res) => {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
      })
      .catch(() => {});
  }, [user, location.pathname]);

  async function toggleNotif() {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && unreadCount > 0) {
      try {
        await apiRequest('/api/arena/notifications/read', { method: 'POST' });
        setUnreadCount(0);
      } catch {
        // ignore
      }
    }
  }

  const desktopLinks = [
    { to: '/', label: 'Home' },
    { to: '/games/free-fire', label: 'Free Fire' },
    { to: '/games/bgmi', label: 'BGMI' },
    { to: '/games/ludo', label: 'Ludo' },
    { to: '/leaderboard', label: 'Leaderboard' },
  ];

  return (
    <div className="sticky top-0 z-40 px-3 pt-2.5 sm:px-4">
      <header className="liquid-glass mx-auto flex max-w-6xl items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 sm:px-5">
        {/* Brand Emblem */}
        <Link to="/" className="flex items-center gap-2.5">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 text-white shadow-md shadow-blue-600/25 sm:h-10 sm:w-10">
            <Swords className="h-5 w-5" />
            {user && wsStatus === 'connected' && (
              <span
                title="Live Multiplayer Connected"
                className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500"
              />
            )}
          </div>
          <div>
            <div className="text-sm font-black tracking-wider text-slate-900 sm:text-base">
              ESPORTS <span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">ARENA</span>
            </div>
            <div className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500">
              FF &bull; BGMI &bull; LUDO
            </div>
          </div>
        </Link>

        {/* Desktop Pill Navigation */}
        <nav className="hidden items-center gap-1 rounded-full border border-white/80 bg-white/60 p-1 backdrop-blur-md md:flex">
          {desktopLinks.map(({ to, label }) => {
            const active =
              to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'
                }`}
              >
                {label}
              </Link>
            );
          })}
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                location.pathname.startsWith('/admin')
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
            >
              <Shield className="h-3.5 w-3.5 text-blue-500" />
              Admin
            </Link>
          )}
        </nav>

        {/* Right Controls */}
        <div className="relative flex items-center gap-2">
          {user ? (
            <>
              <button
                type="button"
                onClick={toggleNotif}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-white/70 text-slate-700 shadow-sm transition hover:bg-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[9px] font-black text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <Link
                to="/rewards"
                className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 py-1 pl-2.5 pr-1 text-white shadow-md shadow-blue-600/25 transition hover:brightness-110"
              >
                <Coins className="h-3.5 w-3.5 text-amber-300" />
                <span className="text-xs font-extrabold tracking-tight sm:text-sm">
                  {Number(user.arenaCoins ?? 200).toFixed(0)}
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/25">
                  <Plus className="h-3.5 w-3.5 stroke-[3]" />
                </span>
              </Link>

              <Link
                to="/profile"
                title={user.displayName}
                className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-xs font-black text-white shadow-md"
                style={{ backgroundColor: user.avatarColor || '#2563EB' }}
              >
                {user.displayName?.[0]?.toUpperCase() || 'P'}
              </Link>
            </>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 px-4 py-2 text-xs font-black text-white shadow-md shadow-blue-600/25 transition hover:brightness-110"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Link>
          )}

          {notifOpen && (
            <div className="liquid-glass absolute right-0 top-12 z-50 w-80 rounded-2xl p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between border-b border-slate-200/70 pb-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                  Notifications
                </span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-xs font-bold text-blue-600"
                >
                  Close
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">No notifications yet.</p>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {notifications.slice(0, 8).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-white/80 bg-white/75 p-2.5"
                    >
                      <div className="text-xs font-bold text-slate-900">{n.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-600">{n.message}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </header>
    </div>
  );
}
