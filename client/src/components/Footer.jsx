import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, FileText, Headphones } from 'lucide-react';
import { useSiteSettings } from '../lib/siteInfo.js';

export default function Footer() {
  const site = useSiteSettings();

  return (
    <footer className="mx-auto mt-8 max-w-6xl px-4 pb-6">
      <div className="liquid-glass rounded-2xl border border-white/80 px-4 py-4 shadow-sm">
        <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
          <div>
            <div className="text-xs font-black tracking-wide text-slate-900">
              {site.appName} &bull; <span className="text-blue-600">{site.publisherName}</span>
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-slate-500">
              Helpline: <span className="font-bold text-slate-700">{site.helplinePhone}</span> &bull;{' '}
              <span className="font-bold text-slate-700">{site.supportEmail}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
            <Link
              to="/privacy-policy"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white/80 px-3 py-1.5 text-slate-700 transition hover:bg-white hover:text-blue-600"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white/80 px-3 py-1.5 text-slate-700 transition hover:bg-white hover:text-blue-600"
            >
              <FileText className="h-3.5 w-3.5 text-indigo-600" />
              Terms &amp; Fair Play
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-white shadow-sm transition hover:bg-blue-700"
            >
              <Headphones className="h-3.5 w-3.5" />
              Helpline &amp; Contact
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
