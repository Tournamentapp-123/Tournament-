import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Megaphone, Gift, Users, Check, Copy } from 'lucide-react';

export default function PromotionsPage() {
  const [copied, setCopied] = useState(false);
  const inviteUrl = `${window.location.origin}/games/ludo/rooms`;

  function copyInvite() {
    navigator.clipboard?.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Announcement Strip matching Screenshot 3 */}
      <div className="bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center gap-2 overflow-hidden whitespace-nowrap">
          <Megaphone className="h-4 w-4 shrink-0" />
          <span className="truncate">
            Welcome to ESPORTS ARENA! Play 100% Free Ludo Matches &amp; Knockout Tournaments to
            earn Arena Coins &amp; Trophies!
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-5xl space-y-5 px-4">
        {/* Official Game Banners */}
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { img: '/images/banner-free-fire.jpg', title: 'Free Fire India 2026', to: '/games/free-fire' },
            { img: '/images/banner-bgmi.jpg', title: 'BGMI India 2026', to: '/games/bgmi' },
            { img: '/images/banner-ludo.jpg', title: 'Ludo Online Multiplayer', to: '/games/ludo' },
          ].map((b) => (
            <Link
              key={b.to}
              to={b.to}
              className="group overflow-hidden rounded-2xl border border-white/70 bg-slate-950 shadow-md transition hover:-translate-y-0.5 hover:shadow-xl"
            >
              <div className="aspect-[2/1] w-full overflow-hidden">
                <img
                  src={b.img}
                  alt={b.title}
                  className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
                />
              </div>
            </Link>
          ))}
        </div>

        {/* Main Event Banner */}
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900 p-6 text-white shadow-lg">
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-black uppercase text-emerald-300">
            FREE ENTRY &bull; DAILY SKILL REWARDS
          </span>
          <h1 className="mt-2 text-2xl font-black">
            LUDO ARENA <span className="text-amber-400">FREE MATCHES</span>
          </h1>
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">
            Win +50 Virtual Arena Coins per Ludo victory and climb the Daily Leaderboard! Zero
            entry fees, zero deposits.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/games/ludo"
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-blue-500"
            >
              Play Free Ludo
            </Link>
            <Link
              to="/rewards"
              className="rounded-xl bg-white/15 px-4 py-2 text-xs font-extrabold text-white hover:bg-white/25"
            >
              Claim Daily +100 Coins
            </Link>
          </div>
        </div>

        {/* Refer & Play Together Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                <Users className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">
                  INVITE FRIENDS TO PRIVATE LUDO ROOMS
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Share a room code with friends to play 2-player or 4-player live Ludo together
                  across Android, iPhone, and Desktop.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={copyInvite}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-violet-600 px-4 py-2.5 text-xs font-extrabold text-white shadow transition hover:bg-violet-700"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Link Copied!' : 'Copy Invite Link'}
            </button>
          </div>
        </div>

        {/* Daily Bonus Promo Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Gift className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">
                  DAILY ARENA CHECK-IN BONUS
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Collect +100 free virtual Arena Coins every day from the Coins tab.
                </p>
              </div>
            </div>
            <Link
              to="/rewards"
              className="inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700"
            >
              Go to Coins
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
