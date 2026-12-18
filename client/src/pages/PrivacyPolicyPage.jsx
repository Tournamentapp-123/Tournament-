import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, Smartphone, Trash2, Headphones, Mail, Phone } from 'lucide-react';
import { useSiteSettings } from '../lib/siteInfo.js';

export default function PrivacyPolicyPage() {
  const site = useSiteSettings();
  const cleanWa = String(site.whatsappNumber || '').replace(/[^0-9]/g, '');

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      {/* Header Banner */}
      <div className="liquid-glass rounded-3xl border border-white/80 p-6 shadow-sm">
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-extrabold text-blue-700">
          <ShieldCheck className="h-4 w-4" />
          Official Privacy Policy
        </div>
        <h1 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">
          {site.appName} — Privacy Policy
        </h1>
        <p className="mt-2 text-xs font-semibold text-slate-500">
          Published by <strong className="text-slate-800">{site.publisherName}</strong> &bull;
          Effective Date: <strong className="text-slate-800">{site.effectiveDate}</strong> &bull;
          App Version 1.4.0 (Android &amp; Web)
        </p>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {site.publisherName} operates the <strong>{site.appName}</strong> mobile application
          (package <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">com.esportsarena.app</code>)
          and website (<span className="font-semibold text-blue-700">{site.websiteUrl}</span>). This
          Privacy Policy explains what limited information we collect, why we collect it, how we keep
          it secure, and how players can contact our Helpline or request data deletion.
        </p>
      </div>

      {/* Sections */}
      <div className="space-y-4 rounded-3xl border border-slate-200 bg-white/95 p-6 text-sm leading-relaxed text-slate-700 shadow-sm">
        <section>
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            <Lock className="h-4 w-4 text-blue-600" />
            1. Information We Collect
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs sm:text-sm">
            <li>
              <strong>Account Details:</strong> Username, display name, avatar color, and salted/hashed
              password (we never store plain-text passwords).
            </li>
            <li>
              <strong>Tournament &amp; Game Profile Data:</strong> Optional Free Fire or BGMI in-game
              names (IGN) and numeric player UIDs submitted by you when registering for tournaments or
              forming squads.
            </li>
            <li>
              <strong>Multiplayer Ludo &amp; Leaderboard Activity:</strong> Online match states,
              turns, dice rolls (generated server-side), win/loss statistics, ELO rating, and
              non-redeemable virtual Arena Coins.
            </li>
            <li>
              <strong>Manual Entry Fee Verification (If Applicable):</strong> When joining a paid
              community tournament, players submit a UPI Transaction ID / UTR reference string so
              the tournament administrator can verify registration. We do <strong>not</strong> collect
              or store bank passwords, UPI PINs, or credit/debit card numbers.
            </li>
            <li>
              <strong>Helpline &amp; Support Inquiries:</strong> Contact details and messages you
              voluntarily submit via the Helpline &amp; Support form.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            <Smartphone className="h-4 w-4 text-indigo-600" />
            2. Android Permissions &amp; Zero Invasive Tracking
          </h2>
          <p className="mt-2 text-xs sm:text-sm">
            The {site.appName} Android app requests only the minimum permissions required to connect
            to tournament servers:
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs sm:text-sm">
            <li>
              <code className="rounded bg-slate-100 px-1 text-xs">INTERNET</code> — Connects to
              HTTPS APIs and real-time WebSocket multiplayer rooms.
            </li>
            <li>
              <code className="rounded bg-slate-100 px-1 text-xs">ACCESS_NETWORK_STATE</code> —
              Detects offline states to show friendly connection retry &amp; Ludo reconnection options.
            </li>
          </ul>
          <p className="mt-2 text-xs font-semibold text-emerald-700 sm:text-sm">
            We do NOT access Contacts, SMS, Call Logs, Camera, Microphone, Fine Location (GPS), or
            third-party advertising SDK trackers.
          </p>
        </section>

        <section>
          <h2 className="text-base font-black text-slate-900">
            3. Fair Play, Skill Gaming &amp; Non-Gambling Policy
          </h2>
          <p className="mt-2 text-xs sm:text-sm">
            {site.appName} is a skill-based esports tournament organizer for Free Fire, BGMI, and
            built-in multiplayer Ludo. Virtual <strong>Arena Coins</strong> are strictly
            non-redeemable points for rankings and community rewards. We do not offer automated
            gambling, casino games, or instant real-money wagering inside Ludo matches.
          </p>
        </section>

        <section>
          <h2 className="text-base font-black text-slate-900">
            4. Data Sharing, Storage &amp; Security
          </h2>
          <p className="mt-2 text-xs sm:text-sm">
            All traffic between your device and our servers is encrypted over{' '}
            <strong>HTTPS / TLS</strong>. Match room IDs and passwords for Free Fire/BGMI custom
            rooms remain hidden from unauthorized users and are revealed strictly to players
            approved by the tournament Admin. We never sell or rent user data to third parties or
            marketers.
          </p>
        </section>

        <section>
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            <Trash2 className="h-4 w-4 text-rose-600" />
            5. Your Rights &amp; Account Deletion
          </h2>
          <p className="mt-2 text-xs sm:text-sm">
            You can edit your display name anytime in your Profile. To request complete deletion of
            your account, tournament history, or support records, please submit a request through
            our{' '}
            <Link to="/contact" className="font-bold text-blue-600 underline">
              Helpline &amp; Contact Page
            </Link>{' '}
            or email{' '}
            <a href={`mailto:${site.supportEmail}`} className="font-bold text-blue-600 underline">
              {site.supportEmail}
            </a>
            . Deletion requests are processed within 72 hours.
          </p>
        </section>

        <section>
          <h2 className="text-base font-black text-slate-900">6. Age Suitability</h2>
          <p className="mt-2 text-xs sm:text-sm">
            {site.appName} is intended for users aged 13 and above (or with parental/guardian consent
            under applicable local laws). If a parent believes a child submitted personal details
            without consent, please contact us immediately for removal.
          </p>
        </section>

        <section className="rounded-2xl border border-blue-100 bg-blue-50/80 p-4">
          <h2 className="flex items-center gap-2 text-sm font-black text-slate-900">
            <Headphones className="h-4 w-4 text-blue-600" />
            7. Privacy Officer &amp; Helpline Contact
          </h2>
          <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
            <div>
              <span className="font-bold text-slate-600">Publisher:</span>{' '}
              <span className="font-black text-slate-900">{site.publisherName}</span>
            </div>
            <div>
              <span className="font-bold text-slate-600">Hours:</span>{' '}
              <span className="font-semibold text-slate-800">{site.supportHours}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-blue-600" />
              <span className="font-bold text-slate-900">{site.helplinePhone}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-blue-600" />
              <span className="font-bold text-slate-900">{site.supportEmail}</span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              to="/contact"
              className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-blue-700"
            >
              Open Helpline &amp; Contact Form
            </Link>
            {cleanWa && (
              <a
                href={`https://wa.me/${cleanWa}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700"
              >
                WhatsApp Support
              </a>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
