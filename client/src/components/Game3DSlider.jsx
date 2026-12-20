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
    image: '/images/banner-free-fire.jpg',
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
    image: '/images/banner-bgmi.jpg',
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
    image: '/images/banner-ludo.jpg',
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
  const [dragDeltaX, setDragDeltaX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartRef = useRef(null);
  const rafRef = useRef(null);
  const latestDeltaRef = useRef(0);
  const didSwipeRef = useRef(false);

  useEffect(() => {
    if (paused || isDragging) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % GAMES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused, isDragging]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  function goPrev() {
    setActiveIndex((prev) => (prev - 1 + GAMES.length) % GAMES.length);
  }

  function goNext() {
    setActiveIndex((prev) => (prev + 1) % GAMES.length);
  }

  function handleTouchStart(e) {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, lock: null };
    latestDeltaRef.current = 0;
    didSwipeRef.current = false;
  }

  function handleTouchMove(e) {
    if (!touchStartRef.current) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;

    if (!touchStartRef.current.lock) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      touchStartRef.current.lock = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (touchStartRef.current.lock !== 'x') return;

    setIsDragging(true);
    setPaused(true);
    didSwipeRef.current = true;
    latestDeltaRef.current = Math.max(-240, Math.min(240, dx));

    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(() => {
        setDragDeltaX(latestDeltaRef.current);
        rafRef.current = null;
      });
    }
  }

  function handleTouchEnd(e) {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!touchStartRef.current) return;
    const delta = e.changedTouches[0].clientX - touchStartRef.current.x;
    const wasHoriz = touchStartRef.current.lock === 'x' || Math.abs(delta) > 32;
    touchStartRef.current = null;
    setIsDragging(false);
    setDragDeltaX(0);

    if (wasHoriz && delta > 32) {
      setPaused(true);
      goPrev();
    } else if (wasHoriz && delta < -32) {
      setPaused(true);
      goNext();
    }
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
        <div className="flex gap-1.5 rounded-full border border-white/80 bg-white/90 p-1 shadow-sm">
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
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="perspective-3d-stage relative mt-4 h-[435px] w-full select-none touch-pan-y overflow-hidden sm:h-[455px]"
      >
        {GAMES.map((g, idx) => {
          const Icon = g.icon;
          const summary = gamesSummary[g.slug] || {};

          // Circular relative offset in [-1, 0, 1] for 3 cards + smooth live drag interpolation
          let offset = idx - activeIndex;
          if (offset > 1) offset -= GAMES.length;
          if (offset < -1) offset += GAMES.length;

          const dragFraction = dragDeltaX / 240;
          const liveOffset = offset + dragFraction;
          const absDist = Math.min(1.3, Math.abs(liveOffset));
          const isCenter = offset === 0;
          const translateX = liveOffset * 62;
          const rotateY = liveOffset * -24;
          const scale = Math.max(0.78, 1 - absDist * 0.18);
          const zIndex = absDist < 0.45 ? 30 : 15;
          const opacity = Math.max(0.58, 1 - absDist * 0.28);

          return (
            <div
              key={g.slug}
              onClick={() => {
                if (didSwipeRef.current) return;
                if (!isCenter) setActiveIndex(idx);
              }}
              style={{
                transform: `translate3d(-50%, -50%, 0) translateX(${translateX}%) rotateY(${rotateY}deg) scale(${scale})`,
                zIndex,
                opacity,
                willChange: 'transform, opacity',
                transition: isDragging
                  ? 'none'
                  : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out',
              }}
              className={`liquid-glass absolute left-1/2 top-1/2 w-[78%] max-w-[340px] overflow-hidden rounded-3xl sm:w-[340px] ${
                isCenter ? 'cursor-default shadow-xl' : 'cursor-pointer hover:opacity-95'
              }`}
            >
              {/* Glossy 3D Card Header Artwork (Full Clean Banner Image) */}
              <div className={`relative aspect-[2/1] w-full overflow-hidden bg-gradient-to-br ${g.gradient}`}>
                <img
                  src={g.image}
                  alt={g.name}
                  decoding="async"
                  draggable={false}
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-xl border border-white/30 bg-slate-950/65 shadow-inner">
                  <Icon className="h-4 w-4 text-white" />
                </div>
              </div>

              {/* Clean Game Title & Modes Strip */}
              <div className="flex items-center justify-between gap-2 border-b border-white/60 px-4 pt-3 pb-2">
                <div className="min-w-0">
                  <h3 className="text-base font-black tracking-tight text-slate-900">{g.name}</h3>
                  <p className="truncate text-[10px] font-semibold text-slate-500">{g.modesLabel}</p>
                </div>
                <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-black text-blue-700">
                  {g.badge}
                </span>
              </div>

              {/* Liquid Stats Grid */}
              <div className="grid grid-cols-2 gap-2 px-4 py-3 text-xs">
                <div className="rounded-2xl border border-white/80 bg-white/85 p-2.5">
                  <div className="text-[10px] font-semibold text-slate-500">Available</div>
                  <div className="text-base font-black text-slate-900">
                    {summary.availableTournaments ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/80 bg-white/85 p-2.5">
                  <div className="text-[10px] font-semibold text-slate-500">Ongoing</div>
                  <div className="text-base font-black text-emerald-600">
                    {summary.ongoingMatches ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/80 bg-white/85 p-2.5">
                  <div className="text-[10px] font-semibold text-slate-500">Upcoming</div>
                  <div className="text-base font-black text-blue-600">
                    {summary.upcomingTournaments ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/80 bg-white/85 p-2.5">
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
                    if (!isCenter || didSwipeRef.current) e.preventDefault();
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
