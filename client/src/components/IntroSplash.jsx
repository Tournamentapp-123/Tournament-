import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

const INTRO_SESSION_KEY = 'arena_intro_played_v1';

const PARTICLES = [
  { left: '10%', bottom: '8%', size: 4, delay: '0.1s', color: '#38BDF8' },
  { left: '18%', bottom: '16%', size: 5, delay: '0.4s', color: '#A855F7' },
  { left: '27%', bottom: '5%', size: 3, delay: '0.2s', color: '#FACC15' },
  { left: '36%', bottom: '12%', size: 6, delay: '0.7s', color: '#38BDF8' },
  { left: '46%', bottom: '10%', size: 4, delay: '0.3s', color: '#FACC15' },
  { left: '55%', bottom: '18%', size: 5, delay: '0.5s', color: '#C084FC' },
  { left: '64%', bottom: '7%', size: 3, delay: '0.8s', color: '#38BDF8' },
  { left: '74%', bottom: '14%', size: 6, delay: '0.25s', color: '#A855F7' },
  { left: '83%', bottom: '9%', size: 4, delay: '0.6s', color: '#FACC15' },
  { left: '91%', bottom: '15%', size: 4, delay: '0.15s', color: '#38BDF8' },
  { left: '22%', bottom: '28%', size: 3, delay: '1.0s', color: '#FACC15' },
  { left: '78%', bottom: '26%', size: 4, delay: '0.9s', color: '#C084FC' },
];

export default function IntroSplash() {
  const location = useLocation();
  const [visible, setVisible] = useState(() => {
    try {
      if (typeof window === 'undefined') return false;
      if (window.location.pathname.startsWith('/games/ludo/play/')) return false;
      return sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
    } catch {
      return false;
    }
  });

  // Scenes:
  // 1: 0–1.0s Dark Opening + stadium neon
  // 2: 1.0–2.0s Energy Reveal (waves, glowing ring, lightning streaks)
  // 3: 2.0–3.5s Logo Entrance (zoom-in + 3D depth + golden trophy glow)
  // 4: 3.5–4.5s Title & Subtitle Entrance
  // 5: 4.5–5.5s Pulse + Smooth Fade Out to Home
  const [scene, setScene] = useState(1);
  const [exiting, setExiting] = useState(false);

  function finishIntro() {
    setExiting(true);
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setTimeout(() => {
      setVisible(false);
    }, 520);
  }

  useEffect(() => {
    if (!visible) return undefined;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      setScene(4);
      const t = setTimeout(finishIntro, 1200);
      return () => clearTimeout(t);
    }

    const t2 = setTimeout(() => setScene(2), 950);
    const t3 = setTimeout(() => setScene(3), 1950);
    const t4 = setTimeout(() => setScene(4), 3450);
    const t5 = setTimeout(() => setScene(5), 4500);
    const tEnd = setTimeout(finishIntro, 5200);

    return () => {
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
      clearTimeout(tEnd);
    };
  }, [visible]);

  // Ensure navigation to an active Ludo game dismisses splash immediately
  useEffect(() => {
    if (visible && location.pathname.startsWith('/games/ludo/play/')) {
      finishIntro();
    }
  }, [location.pathname, visible]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="ESPORTS ARENA Intro"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#03050C] text-white transition-all duration-500 ease-out ${
        exiting ? 'pointer-events-none scale-105 opacity-0' : 'opacity-100'
      }`}
    >
      {/* Scene 1: Dark Futuristic Stadium Atmosphere + Electric Blue & Neon Purple Lighting */}
      <div className="intro-stadium-glow pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(37,99,235,0.28) 0%, rgba(126,34,206,0.18) 38%, rgba(3,5,12,0.96) 75%)',
          }}
        />
        {/* Left Electric Blue Floodlight */}
        <div
          className="absolute -left-24 -top-24 h-96 w-96 rounded-full opacity-70 blur-3xl sm:h-[32rem] sm:w-[32rem]"
          style={{
            background: 'radial-gradient(circle, rgba(14,165,233,0.5) 0%, transparent 70%)',
          }}
        />
        {/* Right Neon Purple Floodlight */}
        <div
          className="absolute -right-24 -top-24 h-96 w-96 rounded-full opacity-70 blur-3xl sm:h-[32rem] sm:w-[32rem]"
          style={{
            background: 'radial-gradient(circle, rgba(168,85,247,0.48) 0%, transparent 70%)',
          }}
        />
        {/* Subtle Perspective Stadium Grid Floor */}
        <div
          className="absolute bottom-0 left-[-20%] right-[-20%] h-[42vh] opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(56,189,248,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(168,85,247,0.25) 1px, transparent 1px)',
            backgroundSize: '42px 42px',
            transform: 'perspective(460px) rotateX(62deg)',
            transformOrigin: 'bottom center',
            maskImage: 'linear-gradient(to top, rgba(0,0,0,1), transparent)',
            WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,1), transparent)',
          }}
        />
      </div>

      {/* Floating Stadium Light Particles */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="intro-particle absolute rounded-full"
            style={{
              left: p.left,
              bottom: p.bottom,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.color,
              boxShadow: `0 0 10px ${p.color}`,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      {/* Scene 2+: Energy Waves, Neon Circular Ring & Subtle Lightning Streaks */}
      {scene >= 2 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          {/* Sweeping Blue & Purple Energy Waves */}
          <div
            className="intro-wave absolute h-16 w-[65%] bg-gradient-to-r from-transparent via-cyan-400/35 to-transparent blur-xl"
            style={{ top: '34%' }}
          />
          <div
            className="intro-wave absolute h-20 w-[70%] bg-gradient-to-r from-transparent via-purple-500/35 to-transparent blur-xl"
            style={{ top: '54%', animationDelay: '0.18s' }}
          />

          {/* Glowing Circular Energy Ring */}
          <div
            className="intro-ring absolute h-72 w-72 rounded-full border-2 border-cyan-400/50 sm:h-96 sm:w-96"
            style={{
              background:
                'conic-gradient(from 0deg, rgba(14,165,233,0.45), rgba(168,85,247,0.5), rgba(250,204,21,0.45), rgba(14,165,233,0.45))',
              maskImage: 'radial-gradient(circle, transparent 64%, black 67%, transparent 72%)',
              WebkitMaskImage:
                'radial-gradient(circle, transparent 64%, black 67%, transparent 72%)',
              boxShadow: '0 0 40px rgba(56,189,248,0.45)',
            }}
          />

          {/* Subtle Lightning / Light Streaks SVG */}
          <svg
            viewBox="0 0 400 400"
            className="intro-lightning absolute h-80 w-80 opacity-80 sm:h-[26rem] sm:w-[26rem]"
          >
            <path
              d="M35 120 L120 155 L95 190 L185 215"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="2.5"
              strokeLinecap="round"
              filter="drop-shadow(0 0 8px #38BDF8)"
            />
            <path
              d="M365 110 L285 160 L310 195 L220 225"
              fill="none"
              stroke="#C084FC"
              strokeWidth="2.5"
              strokeLinecap="round"
              filter="drop-shadow(0 0 8px #C084FC)"
            />
            <line
              x1="60"
              y1="310"
              x2="175"
              y2="245"
              stroke="#FACC15"
              strokeWidth="1.5"
              strokeOpacity="0.7"
            />
            <line
              x1="340"
              y1="305"
              x2="225"
              y2="245"
              stroke="#38BDF8"
              strokeWidth="1.5"
              strokeOpacity="0.7"
            />
          </svg>
        </div>
      )}

      {/* Scene 3–5: Center Stage Logo + Golden Trophy Glow + Title */}
      <div className="relative z-10 flex w-full max-w-md flex-col items-center px-6 text-center">
        {/* Scene 3+: Uploaded ESPORTS ARENA Logo Entrance */}
        {scene >= 3 && (
          <div className={`relative ${scene >= 5 ? 'intro-logo-pulse' : 'intro-logo-enter'}`}>
            {/* Golden Crown & Trophy Radiant Glow */}
            <div
              className="pointer-events-none absolute -inset-6 rounded-full opacity-90 blur-2xl"
              style={{
                background:
                  'radial-gradient(circle at 50% 34%, rgba(250,204,21,0.58) 0%, rgba(168,85,247,0.35) 52%, transparent 76%)',
              }}
            />

            {/* Crisp Rounded Frame Preserving Original Logo Aspect, Colors, Characters & Text */}
            <div className="relative overflow-hidden rounded-[2rem] border-2 border-amber-400/55 bg-slate-950 shadow-[0_0_50px_rgba(37,99,235,0.55),0_0_30px_rgba(250,204,21,0.35)]">
              <img
                src="/images/esports-arena-logo.jpg"
                alt="ESPORTS ARENA Logo"
                className="block h-52 w-52 object-contain sm:h-64 sm:w-64"
              />
              {/* Subtle Neon Edge Shine */}
              <div
                className="pointer-events-none absolute inset-0 rounded-[2rem]"
                style={{
                  boxShadow:
                    'inset 0 0 22px rgba(56,189,248,0.28), inset 0 1px 0 rgba(255,255,255,0.35)',
                }}
              />
            </div>
          </div>
        )}

        {/* Scene 4+: Title & Tagline */}
        <div className="mt-6 min-h-[82px]">
          {scene >= 4 && (
            <div className="intro-title-enter space-y-2">
              <h1
                className="bg-gradient-to-r from-cyan-300 via-white to-amber-300 bg-clip-text text-3xl font-black tracking-[0.14em] text-transparent sm:text-4xl"
                style={{
                  filter:
                    'drop-shadow(0 0 18px rgba(56,189,248,0.6)) drop-shadow(0 0 28px rgba(168,85,247,0.45))',
                }}
              >
                ESPORTS ARENA
              </h1>

              <div className="flex items-center justify-center gap-2.5">
                <span className="h-[1px] w-7 bg-gradient-to-r from-transparent to-amber-400" />
                <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-amber-300 sm:text-xs">
                  YOUR GAME. YOUR ARENA. YOUR VICTORY.
                </p>
                <span className="h-[1px] w-7 bg-gradient-to-l from-transparent to-amber-400" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Skip Intro Button (always accessible, never blocks navigation) */}
      <button
        type="button"
        onClick={finishIntro}
        className="touch-manipulation absolute right-4 top-4 z-20 inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11px] font-bold tracking-wide text-slate-200 backdrop-blur-md transition hover:bg-white/20 active:scale-95 sm:right-6 sm:top-6"
      >
        Skip Intro
        <ChevronRight className="h-3.5 w-3.5" />
      </button>

      {/* Bottom Progress Bar Indicator */}
      <div className="pointer-events-none absolute bottom-7 left-1/2 w-36 -translate-x-1/2 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-1 rounded-full bg-gradient-to-r from-cyan-400 via-purple-500 to-amber-400 transition-all duration-700"
          style={{ width: `${Math.min(100, scene * 20)}%` }}
        />
      </div>
    </div>
  );
}
