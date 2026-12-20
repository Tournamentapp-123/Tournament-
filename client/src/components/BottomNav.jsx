import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Megaphone, Trophy, Coins, User } from 'lucide-react';

export default function BottomNav() {
  const location = useLocation();

  // Hide bottom nav during active full-focus Ludo match play
  if (location.pathname.startsWith('/games/ludo/play/')) {
    return null;
  }

  const tabs = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/promotions', label: 'Promotion', icon: Megaphone },
    { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    { to: '/rewards', label: 'Coins', icon: Coins },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  function isActive(to) {
    if (to === '/') {
      return location.pathname === '/' || location.pathname.startsWith('/games/ludo');
    }
    return location.pathname.startsWith(to);
  }

  return (
    <nav className="liquid-nav fixed bottom-0 left-0 right-0 z-40 border-t border-white/80 pb-safe">
      <div className="mx-auto grid max-w-5xl grid-cols-5">
        {tabs.map(({ to, label, icon: Icon }) => {
          const active = isActive(to);
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-col items-center justify-center py-2.5 text-[11px] font-bold transition-transform duration-100 active:scale-90 ${
                active ? 'text-blue-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
              <span className="mt-1">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
