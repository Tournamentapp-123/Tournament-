import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, ShieldAlert, Scale, Trophy, Headphones } from 'lucide-react';
import { useSiteSettings } from '../lib/siteInfo.js';

export default function TermsPage() {
  const site = useSiteSettings();

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <div className="liquid-glass rounded-3xl border border-white/80 p-6 shadow-sm">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-700">
          <FileText className="h-4 w-4" />
          Terms &amp; Fair Play Rules
        </div>
        <h1 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">
          {site.appName} — Terms of Service
        </h1>
        <p className="mt-2 text-xs font-semibold text-slate-500">
          Operated by <strong className="text-slate-800">{site.publisherName}</strong> &bull; Last
          Updated: {site.effectiveDate}
        </p>
      </div>

      <div className="space-y-4 rounded-3xl border border-slate-200 bg-white/95 p-6 text-sm leading-relaxed text-slate-700 shadow-sm">
        <section>
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            <Scale className="h-4 w-4 text-blue-600" />
            1. Platform Usage &amp; Eligibility
          </h2>
          <p className="mt-2 text-xs sm:text-sm">
            By registering or playing on {site.appName}, you agree to follow fair play guidelines,
            provide accurate in-game player IDs for Free Fire and BGMI tournaments, and maintain
            respectful sportsmanship with opponents and moderators.
          </p>
        </section>

        <section>
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            <ShieldAlert className="h-4 w-4 text-rose-600" />
            2. Strict Anti-Cheat &amp; Room Confidentiality
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs sm:text-sm">
            <li>
              Custom Room IDs and Passwords are visible only to Admin-selected participants. Sharing
              or leaking room credentials to unregistered players results in immediate
              disqualification.
            </li>
            <li>
              Hacks, scripts, emulators (where prohibited), teaming in Solo matches, or fake UTR
              payment proofs will result in account suspension.
            </li>
            <li>
              Built-in Ludo matches use server-authoritative cryptographic dice rolls and move
              validation. Disconnected players can use Reconnect within their turn window.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            <Trophy className="h-4 w-4 text-amber-600" />
            3. Tournament Verification &amp; Disputes
          </h2>
          <p className="mt-2 text-xs sm:text-sm">
            Results submitted for Free Fire or BGMI matches are verified by tournament admins
            against match logs/screenshots before leaderboard points or prizes are finalized. Paid
            tournament registrations become confirmed only after Admin verification of the submitted
            UTR reference. If a scheduled match is cancelled by Admin, participants may contact our
            Helpline for resolution.
          </p>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="text-xs text-slate-600">
            Need help with rules, payments, or a match dispute?
          </div>
          <div className="flex gap-2">
            <Link
              to="/privacy-policy"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Privacy Policy
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-blue-700"
            >
              <Headphones className="h-3.5 w-3.5" />
              Contact Helpline
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
