import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PlayCircle,
  History,
  CheckCircle2,
  Gamepad2,
  Trophy,
  DoorOpen,
  Swords,
  Shield,
  Flame,
  Users,
  Zap,
  Crosshair,
  ChevronLeft,
  ChevronRight,
  Download,
  Smartphone,
  QrCode,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSiteSettings } from '../lib/siteInfo.js';
import { GAME_HERO_IMAGES, GAME_BANNER_IMAGES } from '../lib/gameImages.js';
import Game3DSlider from '../components/Game3DSlider.jsx';
import QrCodeBox from '../components/QrCodeBox.jsx';

const OFFICIAL_BANNERS = [
  {
    id: 'official_ff_2026',
    gameSlug: 'free-fire',
    image: GAME_BANNER_IMAGES['free-fire'],
    badge: 'FREE FIRE INDIA 2026',
    title: 'FREE FIRE INDIA 2026',
    ctaLabel: 'Explore Free Fire',
    ctaRoute: '/games/free-fire',
    isGraphicBanner: true,
  },
  {
    id: 'official_bgmi_2026',
    gameSlug: 'bgmi',
    image: GAME_BANNER_IMAGES.bgmi,
    badge: 'BATTLEGROUNDS MOBILE INDIA',
    title: 'BGMI TOURNAMENTS 2026',
    ctaLabel: 'Explore BGMI',
    ctaRoute: '/games/bgmi',
    isGraphicBanner: true,
  },
  {
    id: 'official_ludo_2026',
    gameSlug: 'ludo',
    image: GAME_BANNER_IMAGES.ludo,
    badge: 'LIVE ONLINE MULTIPLAYER',
    title: 'LUDO ARENA LIVE',
    ctaLabel: 'Play Ludo Now',
    ctaRoute: '/games/ludo',
    isGraphicBanner: true,
  },
];

const EXCLUSIVE_CARDS = [
  { title: 'FF FULL MAP SOLO', to: '/games/free-fire', image: '/images/ff-solo.jpg', bg: 'from-orange-600 via-red-700 to-slate-900', tag: 'FF' },
  { title: 'FF CLASH SQUAD', to: '/games/free-fire', image: '/images/ff-clash.jpg', bg: 'from-cyan-500 via-blue-700 to-slate-900', tag: '4V4' },
  { title: 'FF LONE WOLF', to: '/games/free-fire', image: '/images/ff-lonewolf.jpg', bg: 'from-rose-500 via-purple-800 to-slate-900', tag: '1V1' },
  { title: 'BGMI SQUAD CUP', to: '/games/bgmi', image: '/images/bgmi-squad.jpg', bg: 'from-amber-500 via-yellow-700 to-slate-900', tag: 'BGMI' },
  { title: 'BGMI TDM 4V4', to: '/games/bgmi', image: '/images/bgmi-tdm.jpg', bg: 'from-emerald-500 via-teal-800 to-slate-900', tag: 'TDM' },
  { title: 'BGMI DUO CLASH', to: '/games/bgmi', image: '/images/bgmi-duo.jpg', bg: 'from-sky-500 via-indigo-800 to-slate-900', tag: 'DUO' },
  { title: 'LUDO 1VS1', to: '/games/ludo', image: '/images/ludo-1v1.jpg', bg: 'from-blue-600 via-indigo-800 to-slate-900', tag: 'LIVE' },
  { title: 'LUDO ROOMS', to: '/games/ludo/rooms', image: '/images/ludo-rooms.jpg', bg: 'from-teal-500 via-emerald-800 to-slate-900', tag: 'CODE' },
  { title: 'LUDO BRACKETS', to: '/games/ludo/tournaments', image: '/images/ludo-brackets.jpg', bg: 'from-violet-600 via-purple-800 to-slate-900', tag: 'CUP' },
];

export default function ArenaHomePage() {
  const { user } = useAuth();
  const site = useSiteSettings();
  const navigate = useNavigate();
  const apkDownloadUrl = `${
    (site?.websiteUrl || '').replace(/\/$/, '') || 'https://tournament-app-v8mh.onrender.com'
  }/downloads/ESPORTS-ARENA.apk`;

  const [banners, setBanners] = useState([]);
  const [gamesSummary, setGamesSummary] = useState({});
  const [bannerIdx, setBannerIdx] = useState(0);
  const [bannerDragX, setBannerDragX] = useState(0);
  const [bannerDragging, setBannerDragging] = useState(false);
  const bannerTouchRef = useRef(null);
  const bannerRafRef = useRef(null);
  const bannerDidSwipeRef = useRef(false);
  const [contestTab, setContestTab] = useState('ongoing');
  const [gameFilter, setGameFilter] = useState('all');
  const [contests, setContests] = useState({ ongoing: [], upcoming: [], result: [] });

  useEffect(() => {
    apiRequest('/api/arena/home')
      .then((res) => {
        if (res.banners?.length) setBanners(res.banners);
        if (res.games) setGamesSummary(res.games);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    apiRequest('/api/arena/dashboard')
      .then((res) => {
        if (res.contests) setContests(res.contests);
        if (res.games) setGamesSummary(res.games);
      })
      .catch(() => {});
  }, [user]);

  const slideList = banners.length > 0 ? banners : OFFICIAL_BANNERS;

  useEffect(() => {
    if (slideList.length <= 1 || bannerDragging) return undefined;
    const timer = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % slideList.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [slideList.length, bannerDragging]);

  useEffect(() => {
    return () => {
      if (bannerRafRef.current) cancelAnimationFrame(bannerRafRef.current);
    };
  }, []);

  function onBannerTouchStart(e) {
    const t = e.touches[0];
    bannerTouchRef.current = { x: t.clientX, y: t.clientY, lock: null };
    bannerDidSwipeRef.current = false;
  }

  function onBannerTouchMove(e) {
    if (!bannerTouchRef.current || slideList.length <= 1) return;
    const t = e.touches[0];
    const dx = t.clientX - bannerTouchRef.current.x;
    const dy = t.clientY - bannerTouchRef.current.y;
    if (!bannerTouchRef.current.lock) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      bannerTouchRef.current.lock = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (bannerTouchRef.current.lock !== 'x') return;
    setBannerDragging(true);
    bannerDidSwipeRef.current = true;
    const clamped = Math.max(-180, Math.min(180, dx));
    if (!bannerRafRef.current) {
      bannerRafRef.current = requestAnimationFrame(() => {
        setBannerDragX(clamped);
        bannerRafRef.current = null;
      });
    }
  }

  function onBannerTouchEnd(e) {
    if (bannerRafRef.current) {
      cancelAnimationFrame(bannerRafRef.current);
      bannerRafRef.current = null;
    }
    if (!bannerTouchRef.current) return;
    const dx = e.changedTouches[0].clientX - bannerTouchRef.current.x;
    const wasHoriz = bannerTouchRef.current.lock === 'x' || Math.abs(dx) > 32;
    bannerTouchRef.current = null;
    setBannerDragging(false);
    setBannerDragX(0);
    if (wasHoriz && dx > 32) {
      setBannerIdx((prev) => (prev - 1 + slideList.length) % slideList.length);
    } else if (wasHoriz && dx < -32) {
      setBannerIdx((prev) => (prev + 1) % slideList.length);
    }
  }

  const activeBanner = slideList[bannerIdx % slideList.length];
  const bannerImageUrl = activeBanner.image || GAME_BANNER_IMAGES[activeBanner.gameSlug];

  const currentList = (contests[contestTab] || []).filter(
    (item) => gameFilter === 'all' || item.gameSlug === gameFilter
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-4">
      {/* Promotional Banner Slider (120fps Touch-Swipeable) */}
      <section
        onTouchStart={onBannerTouchStart}
        onTouchMove={onBannerTouchMove}
        onTouchEnd={onBannerTouchEnd}
        onTouchCancel={onBannerTouchEnd}
        className="touch-pan-y select-none"
      >
        {activeBanner.isGraphicBanner && bannerImageUrl ? (
          <div className="relative overflow-hidden rounded-2xl border border-white/60 bg-slate-950 shadow-xl">
            <div
              onClick={() => {
                if (!bannerDidSwipeRef.current) navigate(activeBanner.ctaRoute || '/');
              }}
              style={{
                transform: `translate3d(${bannerDragX}px, 0, 0)`,
                transition: bannerDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="relative aspect-[2/1] w-full cursor-pointer sm:aspect-[21/9]"
            >
              <img
                src={bannerImageUrl}
                alt={activeBanner.title}
                decoding="async"
                fetchPriority="high"
                draggable={false}
                className="h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-3 right-3 z-10 sm:bottom-4 sm:right-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-1.5 text-[11px] font-black text-white shadow-lg transition hover:bg-blue-500 sm:text-xs">
                  {activeBanner.ctaLabel || 'Explore'} &rarr;
                </span>
              </div>
            </div>

            {slideList.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setBannerIdx((prev) => (prev - 1 + slideList.length) % slideList.length);
                  }}
                  aria-label="Previous Banner"
                  className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-slate-950/75 p-1.5 text-white transition hover:bg-slate-950"
                >
                  <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setBannerIdx((prev) => (prev + 1) % slideList.length);
                  }}
                  aria-label="Next Banner"
                  className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-slate-950/75 p-1.5 text-white transition hover:bg-slate-950"
                >
                  <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>
              </>
            )}
          </div>
        ) : (
          <div
            onClick={() => navigate(activeBanner.ctaRoute || '/')}
            className={`relative cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-br ${
              activeBanner.gradient || 'from-slate-900 via-blue-950 to-indigo-900'
            } p-5 text-white shadow-lg transition-all sm:p-7`}
          >
            {(bannerImageUrl || GAME_HERO_IMAGES[activeBanner.gameSlug]) && (
              <img
                src={bannerImageUrl || GAME_HERO_IMAGES[activeBanner.gameSlug]}
                alt={activeBanner.title}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/35 to-transparent" />
            <div className="relative z-10">
              <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                {activeBanner.badge}
              </span>
              <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
                {activeBanner.title}{' '}
                <span className="text-amber-400">{activeBanner.highlight}</span>
              </h1>
              <p className="mt-1 max-w-xl text-xs text-slate-200 sm:text-sm">
                {activeBanner.subtitle}
              </p>
              <div className="mt-4">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow">
                  {activeBanner.ctaLabel || 'Explore'} &rarr;
                </span>
              </div>
            </div>
          </div>
        )}

        {slideList.length > 1 && (
          <div className="mt-2.5 flex justify-center gap-1.5">
            {slideList.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBannerIdx(idx)}
                aria-label={`Banner ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === bannerIdx ? 'w-6 bg-blue-600' : 'w-2 bg-slate-300'
                }`}
              />
            ))}
          </div>
        )}
      </section>

      {/* 1. 3D ONE-BY-ONE GAME SLIDER (FREE FIRE, BGMI, LUDO) */}
      <Game3DSlider gamesSummary={gamesSummary} />

      {/* My Contests with Game-Specific Filters */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">My Contests</h2>
            <p className="text-xs font-medium text-slate-500">
              Your Registrations &amp; Match History
            </p>
          </div>

          <div className="flex gap-1.5">
            {[
              { key: 'all', label: 'All' },
              { key: 'free-fire', label: 'Free Fire' },
              { key: 'bgmi', label: 'BGMI' },
              { key: 'ludo', label: 'Ludo' },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setGameFilter(f.key)}
                className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                  gameFilter === f.key
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-3">
          {[
            { key: 'ongoing', label: 'ONGOING', icon: PlayCircle },
            { key: 'upcoming', label: 'UPCOMING', icon: History },
            { key: 'result', label: 'RESULTS', icon: CheckCircle2 },
          ].map(({ key, label, icon: Icon }) => {
            const selected = contestTab === key;
            const filteredCount = (contests[key] || []).filter(
              (item) => gameFilter === 'all' || item.gameSlug === gameFilter
            ).length;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setContestTab(key)}
                className={`liquid-glass flex flex-col items-center justify-center rounded-2xl py-3.5 transition ${
                  selected
                    ? 'ring-2 ring-blue-600/70'
                    : 'hover:ring-1 hover:ring-blue-400/50'
                }`}
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="mt-1.5 text-[11px] font-extrabold tracking-wide text-slate-800">
                  {label}
                </span>
                {user && filteredCount > 0 && (
                  <span className="mt-0.5 rounded-full bg-blue-100 px-2 text-[10px] font-bold text-blue-700">
                    {filteredCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="liquid-glass mt-3 rounded-2xl p-3.5">
          {!user ? (
            <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
              <span>Sign in to track your Free Fire, BGMI &amp; Ludo contests.</span>
              <Link
                to="/login"
                className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white"
              >
                Sign In
              </Link>
            </div>
          ) : currentList.length === 0 ? (
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span>No {contestTab} entries for this filter.</span>
              <Link to="/games/free-fire" className="font-bold text-blue-600 hover:underline">
                Browse Tournaments &rarr;
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {currentList.slice(0, 5).map((item) => (
                <Link
                  key={`${item.kind}-${item.id}`}
                  to={item.to}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 transition hover:border-blue-300"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-black uppercase text-blue-700">
                        {item.gameSlug}
                      </span>
                      <span className="text-xs font-extrabold text-slate-900">{item.title}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{item.subtitle}</div>
                  </div>
                  <span className="rounded-lg bg-blue-600 px-2.5 py-1 text-[10px] font-bold text-white">
                    Open
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Exclusive Tournaments 3-Column Grid across all 3 games */}
      <section>
        <h2 className="text-lg font-extrabold text-slate-900">Exclusive Tournaments</h2>
        <p className="text-xs font-medium text-slate-500">
          Free Fire &bull; BGMI &bull; Ludo Quick Modes
        </p>

        <div className="mt-3 grid grid-cols-3 gap-3 sm:gap-4">
          {EXCLUSIVE_CARDS.map((card) => (
            <Link
              key={card.title}
              to={card.to}
              className="liquid-glass group overflow-hidden rounded-2xl transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.96]"
            >
              <div
                className={`relative aspect-square overflow-hidden bg-gradient-to-br ${card.bg}`}
              >
                <img
                  src={card.image}
                  alt={card.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full transform-gpu object-cover object-center transition-transform duration-150 group-hover:scale-105"
                />
                <span className="absolute right-1.5 top-1.5 rounded-md bg-slate-950/75 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-amber-300">
                  {card.tag}
                </span>
              </div>
              <div className="bg-blue-600 px-1.5 py-2 text-center text-[10px] font-black tracking-wide text-white sm:text-xs">
                {card.title}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Official Android APK QR & Direct Download Card */}
      <section className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-5 text-white shadow-lg">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-between">
          <div className="space-y-2 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-amber-300">
              <Smartphone className="h-3.5 w-3.5" /> Official Android App (APK)
            </div>
            <h2 className="text-lg font-black text-white sm:text-xl">
              Download ESPORTS ARENA App
            </h2>
            <p className="max-w-md text-xs text-slate-300">
              Scan this QR code with your phone camera or tap below to download &amp; install{' '}
              <strong className="text-white">ESPORTS-ARENA.apk</strong> directly on Android.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1 sm:justify-start">
              <a
                href="/downloads/ESPORTS-ARENA.apk"
                download="ESPORTS-ARENA.apk"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-2.5 text-xs font-black text-slate-950 shadow transition hover:from-orange-400 hover:to-amber-400"
              >
                <Download className="h-4 w-4" />
                Download APK (697 KB)
              </a>
              <a
                href="/downloads/ESPORTS-ARENA-APK-QR.png"
                download="ESPORTS-ARENA-APK-QR.png"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
              >
                <QrCode className="h-4 w-4 text-sky-300" />
                Save QR Poster PNG
              </a>
            </div>
          </div>

          <div className="shrink-0 rounded-2xl border border-sky-400/30 bg-white/5 p-3 text-center">
            <QrCodeBox value={apkDownloadUrl} size={148} />
            <div className="mt-1.5 text-[10px] font-bold text-sky-300">
              Scan to Download APK
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
