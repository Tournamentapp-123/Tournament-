import React from 'react';
import { Link } from 'react-router-dom';
import {
  Swords,
  Gamepad2,
  Trophy,
  DoorOpen,
  ShieldCheck,
  Zap,
  Users,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function ArenaHomePage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/25 bg-gradient-to-br from-[#0F172A] via-[#111827] to-[#0B132B] p-6 shadow-2xl sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-cyan-300">
              <Zap className="h-3.5 w-3.5" />
              Competitive Skill Arena &bull; Zero Gambling
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">
              ESPORTS ARENA <span className="text-cyan-400">LUDO</span> CHAMPIONSHIP
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Real-time server-authoritative online multiplayer Ludo. Compete in 2-player duels,
              4-player battles, private friend rooms, and automated knockout tournament brackets
              across Android, iPhone, tablet, and desktop.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/games/ludo"
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-black text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:bg-cyan-400"
              >
                <Gamepad2 className="h-4 w-4" />
                Enter Ludo Arena
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/games/ludo/tournaments"
                className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-3 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20"
              >
                <Trophy className="h-4 w-4" />
                View Tournaments
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-700"
                >
                  Sign In / Demo Accounts
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            {[
              { label: 'Game Modes', value: '2P & 4P', sub: 'Ranked & Casual' },
              { label: 'Dice Security', value: 'CSPRNG', sub: 'Server-Verified' },
              { label: 'Reconnection', value: 'Instant', sub: 'Live State Sync' },
              { label: 'Entry Cost', value: 'FREE', sub: 'Skill ELO Only' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 backdrop-blur"
              >
                <div className="text-xs font-semibold text-slate-400">{item.label}</div>
                <div className="mt-1 text-xl font-black text-white">{item.value}</div>
                <div className="mt-0.5 text-[11px] font-medium text-cyan-400">{item.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Arena Modules */}
      <section className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          to="/games/ludo"
          className="group rounded-2xl border border-slate-800 bg-[#111827] p-6 transition hover:border-cyan-500/50 hover:bg-[#141E33]"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
            <Users className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-white group-hover:text-cyan-300">
            Quick Online Matchmaking
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Queue up for instant 2-player 1v1 duels or 4-player arena showdowns with live ELO
            tracking and match history.
          </p>
        </Link>

        <Link
          to="/games/ludo/rooms"
          className="group rounded-2xl border border-slate-800 bg-[#111827] p-6 transition hover:border-emerald-500/50 hover:bg-[#141E33]"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <DoorOpen className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-white group-hover:text-emerald-300">
            Private & Public Rooms
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Create a 6-character invite room code for friends or join open lobbies in seconds.
          </p>
        </Link>

        <Link
          to="/games/ludo/tournaments"
          className="group rounded-2xl border border-slate-800 bg-[#111827] p-6 transition hover:border-amber-500/50 hover:bg-[#141E33] sm:col-span-2 lg:col-span-1"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Trophy className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-white group-hover:text-amber-300">
            Knockout Tournaments
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Enter 4 or 8-player brackets. Winners advance automatically when matches conclude and
            earn championship trophies.
          </p>
        </Link>
      </section>

      {/* Fair Play Notice */}
      <section className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" />
          <div>
            <h3 className="text-sm font-bold text-white">
              Server-Authoritative Fair Play Engine
            </h3>
            <p className="text-xs text-slate-400">
              All dice rolls are cryptographically generated on the server. Every move, safe-square
              rule, capture, and winner calculation is strictly validated server-side.
            </p>
          </div>
        </div>
        <Link
          to="/games/ludo"
          className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-700"
        >
          Play Now
        </Link>
      </section>
    </div>
  );
}
