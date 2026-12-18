import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Headphones,
  Phone,
  Mail,
  MessageCircle,
  Clock,
  Send,
  CheckCircle2,
  Copy,
  Check,
  ShieldCheck,
  HelpCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useSiteSettings } from '../lib/siteInfo.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ContactSupportPage() {
  const site = useSiteSettings();
  const { user } = useAuth();

  const [name, setName] = useState(user?.displayName || '');
  const [contact, setContact] = useState('');
  const [category, setCategory] = useState('Tournament & Room Help');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [ticketResult, setTicketResult] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  const cleanWa = String(site.whatsappNumber || '').replace(/[^0-9]/g, '');
  const telHref = `tel:${String(site.helplinePhone || '').replace(/\s+/g, '')}`;

  function copyValue(key, value) {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(''), 2000);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/api/public/support-tickets', {
        method: 'POST',
        body: {
          name: name.trim() || user?.displayName || 'Player',
          contact,
          category,
          subject,
          message,
        },
      });
      setTicketResult(res.ticket);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err.message || 'Could not submit request.');
    } finally {
      setSubmitting(false);
    }
  }

  const faqs = [
    {
      q: 'Why can I not see the Free Fire / BGMI Room ID & Password yet?',
      a: 'Room ID & Password remain locked until you register (and payment is approved if paid) AND the tournament Admin selects you into the match room.',
    },
    {
      q: 'How long does UPI QR payment approval take?',
      a: 'Once you submit your 12-digit UTR reference after paying via UPI QR, the Admin verifies and approves it — usually within a few minutes before match start.',
    },
    {
      q: 'What if I disconnect during an online Ludo match?',
      a: 'Reopen ESPORTS ARENA and tap "Reconnect Now" in the Ludo Hub to jump straight back into your live turn.',
    },
    {
      q: 'How do I delete my account or request data removal?',
      a: 'Submit a ticket below selecting "Account / Data Deletion" or email/WhatsApp our Helpline directly with your @username.',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      {/* Helpline Header */}
      <div className="liquid-glass rounded-3xl border border-white/80 p-6 shadow-sm">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700">
          <Headphones className="h-4 w-4" />
          Official Helpline &amp; Player Support
        </div>
        <h1 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">
          {site.appName} Helpline Center
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Operated by <strong>{site.publisherName}</strong>. Need help with Free Fire, BGMI, Ludo
          multiplayer, UPI payment approval, or account support? Reach us directly below.
        </p>

        {/* Quick Contact Cards */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Phone className="h-4 w-4" />
              </div>
              <button
                type="button"
                onClick={() => copyValue('phone', site.helplinePhone)}
                className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200"
              >
                {copiedField === 'phone' ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <Check className="h-3 w-3" /> Copied
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Copy className="h-3 w-3" /> Copy
                  </span>
                )}
              </button>
            </div>
            <div className="mt-2.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Helpline Number
            </div>
            <div className="mt-0.5 text-sm font-black text-slate-900">{site.helplinePhone}</div>
            <a
              href={telHref}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 text-xs font-extrabold text-white hover:bg-blue-700"
            >
              <Phone className="h-3.5 w-3.5" />
              Call Helpline
            </a>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <MessageCircle className="h-4 w-4" />
              </div>
              <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                Fast Reply
              </span>
            </div>
            <div className="mt-2.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              WhatsApp Support
            </div>
            <div className="mt-0.5 text-sm font-black text-slate-900">{site.helplinePhone}</div>
            <a
              href={`https://wa.me/${cleanWa}?text=${encodeURIComponent(
                `Hello ${site.appName} Helpline, I need assistance.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Chat on WhatsApp
            </a>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Mail className="h-4 w-4" />
              </div>
              <button
                type="button"
                onClick={() => copyValue('email', site.supportEmail)}
                className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200"
              >
                {copiedField === 'email' ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <Check className="h-3 w-3" /> Copied
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Copy className="h-3 w-3" /> Copy
                  </span>
                )}
              </button>
            </div>
            <div className="mt-2.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Email Support
            </div>
            <div className="mt-0.5 truncate text-xs font-black text-slate-900">
              {site.supportEmail}
            </div>
            <a
              href={`mailto:${site.supportEmail}?subject=${encodeURIComponent(
                `${site.appName} Support Request`
              )}`}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2 text-xs font-extrabold text-white hover:bg-slate-800"
            >
              <Mail className="h-3.5 w-3.5" />
              Send Email
            </a>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-900/5 px-4 py-2.5 text-xs font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-blue-600" />
            Support Hours: <strong>{site.supportHours}</strong>
          </span>
          <Link
            to="/privacy-policy"
            className="inline-flex items-center gap-1 font-extrabold text-blue-700 hover:underline"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Read Privacy Policy
          </Link>
        </div>

        {site.defaultWhatsappGroupUrl && (
          <a
            href={site.defaultWhatsappGroupUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-xs font-black text-white shadow-sm transition hover:opacity-95"
          >
            <MessageCircle className="h-4 w-4" />
            Join Official ESPORTS ARENA Players WhatsApp Group
          </a>
        )}
      </div>

      {/* Live Support Ticket Form */}
      <div className="grid gap-5 md:grid-cols-5">
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:col-span-3"
        >
          <div className="text-base font-black text-slate-900">Submit Helpline Ticket</div>
          <p className="text-xs text-slate-500">
            Message goes directly to the ESPORTS ARENA Admin Dashboard for fast resolution.
          </p>

          {ticketResult && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <div className="flex items-center gap-1.5 font-black">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Ticket Received! ID: {ticketResult.id}
              </div>
              <div className="mt-1">
                Our helpline team will reply via your contact info ({ticketResult.contact}) soon.
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">Your Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Player or Team Name"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Phone / WhatsApp / Email *</label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="9876543210 or email"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">Issue Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option>Tournament & Room Help</option>
                <option>UPI Payment / UTR Approval</option>
                <option>Ludo Multiplayer Issue</option>
                <option>Report Cheater / Dispute</option>
                <option>Account / Data Deletion</option>
                <option>Other</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Subject (Optional)</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Squad UTR verification"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Message / Details *</label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your tournament name, username, UTR number, or issue details..."
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? 'Submitting...' : 'Send Support Request'}
          </button>
        </form>

        {/* Quick FAQ */}
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:col-span-2">
          <div className="flex items-center gap-2 text-base font-black text-slate-900">
            <HelpCircle className="h-4 w-4 text-blue-600" />
            Quick Helpline FAQs
          </div>
          <div className="space-y-3">
            {faqs.map((item) => (
              <div key={item.q} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                <div className="text-xs font-extrabold text-slate-900">{item.q}</div>
                <div className="mt-1 text-[11px] leading-relaxed text-slate-600">{item.a}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
