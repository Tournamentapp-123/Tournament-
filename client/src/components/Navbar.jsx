import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Swords,
  Gamepad2,
  DoorOpen,
  Trophy,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, wsStatus, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Arena Home', icon: Swords },
    { to: '/games/ludo', label: 'Ludo Hub', icon: Gamepad2 },
    { to: '/games/ludo/rooms', label: 'Rooms', icon: DoorOpen },
    { to: '/games/ludo/tournaments', label: 'Tournaments', icon: Trophy },
  ];

  function isActive(to) {
    if (to === '/') return location.pathname === '/';
    if (to === '/games/ludo') return location.pathname === '/games/ludo';
    return location.pathname.startsWith(to);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#080C17]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/20">
            <Swords className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-sm font-black tracking-wider text-white sm:text-base">
              ESPORTS <span className="text-cyan-400">ARENA</span>
            </div>
            <div className="text-[10px] font-medium uppercase tracking-widest text-slate-400">
              Skill &bull; Ranked &bull; Free Play
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1.5 md:flex">
          {navItems.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                isActive(to)
                  ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/40'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <div
                title={`WebSocket: ${wsStatus}`}
                className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:flex ${
                  wsStatus === 'connected'
                    ? 'bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/30'
                    : 'bg-amber-500/10 text-amber-400 ring-1 ring-amber-500/30'
                }`}
              >
                {wsStatus === 'connected' ? (
                  <Wifi className="h-3.5 w-3.5" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5" />
                )}
                <span>{wsStatus === 'connected' ? 'Live' : 'Syncing'}</span>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: user.avatarColor || '#3B82F6' }}
                >
                  {user.displayName?.[0]?.toUpperCase() || 'P'}
                </span>
                <div className="hidden text-left sm:block">
                  <div className="text-xs font-bold leading-none text-white">
                    {user.displayName}
                  </div>
                  <div className="mt-0.5 text-[10px] font-medium text-cyan-400">
                    {user.eloRating} ELO
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                title="Sign out"
                className="rounded-lg border border-slate-700/80 bg-slate-900 p-2 text-slate-300 transition hover:border-rose-500/50 hover:text-rose-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-sm font-bold text-slate-950 transition hover:bg-cyan-400"
            >
              <UserCheck className="h-4 w-4" />
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-200 md:hidden"
            aria-label="Toggle Menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-800 bg-[#0B1120] px-4 py-3 md:hidden">
          <div className="grid grid-cols-2 gap-2">
            {navItems.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold ${
                  isActive(to)
                    ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/40'
                    : 'bg-slate-900/70 text-slate-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
