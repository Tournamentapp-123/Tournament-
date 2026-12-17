import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Crosshair,
  Dice5,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

const GAMES = [
  {
    slug: 'free-fire',
    name: 'FREE FIRE',
    to: '/games/free-fire',
    image: '/images/free-fire-hero.jpg',
    gradient: 'from-orange-500 via-red-600 to-rose-900',
    glow: 'rgba(239, 68, 68, 0.35)',
    icon: Flame,
    badge: 'BATTLE ROYALE & CS',
    modesLabel: 'Solo • Duo • Squad • Clash Squad • Lone Wolf',
  },
  {
    slug: 'bgmi',
    name: 'BGMI',
    to: '/games/bgmi',
    image: '/images/bgmi-hero.jpg',
    gradient: 'from-amber-500 via-yellow-600 to-slate-900',
    glow: 'rgba(245, 158, 11, 0.35)',
    icon: Crosshair,
    badge: 'SOLO • DUO • SQUAD • TDM',
    modesLabel: 'Erangel • Miramar • TDM Warehouse • Custom Room',
  },
  {
    slug: 'ludo',
    name: 'LUDO',
    to: '/games/ludo',
    image: '/images/ludo-hero.jpg',
    gradient: 'from-blue-600 via-indigo-600 to-violet-900',
    glow: 'rgba(37, 99, 235, 0.35)',
    icon: Dice5,
    badge: 'LIVE ONLINE MULTIPLAYER',
    modesLabel: '1v1 • 4 Players • Private Rooms • Knockout & League',
  },
];

export default function Game3DSlider({ gamesSummary = {} }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(null);

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % GAMES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused]);

  function goPrev() {
    setActiveIndex((prev) => (prev - 1 + GAMES.length) % GAMES.length);
  }

  function goNext() {
    setActiveIndex((prev) => (prev + 1) % GAMES.length);
  }

  function handleTouchStart(e) {
    setPaused(true);
    touchStartX.current = e.touches[0].clientX;
  }

  function handleTouchEnd(e) {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (delta > 40) goPrev();
    else if (delta < -40) goNext();
    touchStartX.current = null;
  }

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-lg font-black text-slate-900 sm:text-xl">
            <Sparkles className="h-5 w-5 text-blue-600" />
            Select Game Arena
          </h2>
          <p className="text-xs font-medium text-slate-500">
            Swipe or tap to switch 3D cards one by one
          </p>
        </div>

        {/* One-tap Game Selector Pills */}
        <div className="flex gap-1.5 rounded-full border border-white/80 bg-white/70 p-1 shadow-sm backdrop-blur-md">
          {GAMES.map((g, idx) => (
            <button
              key={g.slug}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`rounded-full px-3 py-1 text-[11px] font-black transition-all ${
                activeIndex === idx
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      </div>

      {/* 3D Coverflow Stage */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="perspective-3d-stage relative mt-4 h-[395px] w-full overflow-hidden sm:h-[415px]"
      >
        {GAMES.map((g, idx) => {
          const Icon = g.icon;
          const summary = gamesSummary[g.slug] || {};

          // Circular relative offset in [-1, 0, 1] for 3 cards
          let offset = idx - activeIndex;
          if (offset > 1) offset -= GAMES.length;
          if (offset < -1) offset += GAMES.length;

          const isCenter = offset === 0;
          const translateX = offset * 62;
          const rotateY = offset * -24;
          const scale = isCenter ? 1 : 0.82;
          const zIndex = isCenter ? 30 : 15;
          const opacity = isCenter ? 1 : 0.72;

          return (
            <div
              key={g.slug}
              onClick={() => {
                if (!isCenter) setActiveIndex(idx);
              }}
              style={{
                transform: `translate(-50%, -50%) translateX(${translateX}%) rotateY(${rotateY}deg) scale(${scale})`,
                zIndex,
                opacity,
                boxShadow: isCenter ? `0 24px 48px -12px ${g.glow}` : undefined,
              }}
              className={`liquid-glass absolute left-1/2 top-1/2 w-[78%] max-w-[340px] overflow-hidden rounded-3xl transition-all duration-500 ease-out sm:w-[340px] ${
                isCenter ? 'cursor-default' : 'cursor-pointer hover:opacity-95'
              }`}
            >
              {/* Glossy 3D Card Header Artwork */}
              <div className={`relative h-40 overflow-hidden bg-gradient-to-br ${g.gradient} p-4 text-white`}>
                <img
                  src={g.image}
                  alt={g.name}
                  className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />
                <div className="relative z-10 flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full border border-white/25 bg-black/45 px-2.5 py-0.5 text-[9px] font-black tracking-wider text-amber-200 backdrop-blur-sm">
                      {g.badge}
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/30 bg-black/40 shadow-inner backdrop-blur-md">
                      <Icon className="h-5 w-5 text-white" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-2xl font-black tracking-tight drop-shadow">{g.name}</h3>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-white/90 drop-shadow">
                      {g.modesLabel}
                    </p>
                  </div>
                </div>
              </div>

              {/* Liquid Stats Grid */}
              <div className="grid grid-cols-2 gap-2 p-4 text-xs">
                <div className="rounded-2xl border border-white/80 bg-white/65 p-2.5 backdrop-blur-sm">
                  <div className="text-[10px] font-semibold text-slate-500">Available</div>
                  <div className="text-base font-black text-slate-900">
                    {summary.availableTournaments ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/80 bg-white/65 p-2.5 backdrop-blur-sm">
                  <div className="text-[10px] font-semibold text-slate-500">Ongoing</div>
                  <div className="text-base font-black text-emerald-600">
                    {summary.ongoingMatches ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/80 bg-white/65 p-2.5 backdrop-blur-sm">
                  <div className="text-[10px] font-semibold text-slate-500">Upcoming</div>
                  <div className="text-base font-black text-blue-600">
                    {summary.upcomingTournaments ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/80 bg-white/65 p-2.5 backdrop-blur-sm">
                  <div className="text-[10px] font-semibold text-slate-500">Completed</div>
                  <div className="text-base font-black text-slate-700">
                    {summary.completedTournaments ?? 0}
                  </div>
                </div>
              </div>

              <div className="px-4 pb-4">
                <Link
                  to={g.to}
                  onClick={(e) => {
                    if (!isCenter) e.preventDefault();
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-xs font-black text-white shadow-lg shadow-blue-600/25 transition hover:brightness-110"
                >
                  Explore Tournaments
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          );
        })}

        {/* Left / Right 3D Navigation Buttons */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous Game"
          className="liquid-glass absolute left-1 top-1/2 z-40 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-slate-800 transition hover:scale-110 sm:left-3"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={goNext}
          aria-label="Next Game"
          className="liquid-glass absolute right-1 top-1/2 z-40 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-slate-800 transition hover:scale-110 sm:right-3"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Indicator Dots */}
      <div className="mt-1 flex items-center justify-center gap-2">
        {GAMES.map((g, idx) => (
          <button
            key={g.slug}
            type="button"
            onClick={() => setActiveIndex(idx)}
            aria-label={`Select ${g.name}`}
            className={`h-2.5 rounded-full transition-all duration-300 ${
              activeIndex === idx ? 'w-7 bg-blue-600 shadow-sm shadow-blue-600/40' : 'w-2.5 bg-slate-300'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
