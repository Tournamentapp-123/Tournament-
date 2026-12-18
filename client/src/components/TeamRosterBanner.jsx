import React, { useState } from 'react';
import { Download, Trophy, Users, ShieldCheck, CheckCircle2 } from 'lucide-react';

/**
 * Generates an official ESPORTS ARENA Team List / Slot Allocation Banner PNG
 * and triggers download so Admin can post it directly in WhatsApp Group.
 */
function downloadSlotBannerPng(tournament, slots) {
  const totalSlots = Math.max(Number(tournament.teamLimit || 0), slots.length, 12);
  const width = 1080;
  const height = 430 + Math.ceil(totalSlots / 2) * 112 + 130;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep Esports Arena Dark Navy Gradient Backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#070B19');
  bg.addColorStop(0.5, '#111936');
  bg.addColorStop(1, '#090E1D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Accent Glow Orbs
  ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
  ctx.beginPath();
  ctx.arc(160, 140, 240, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(37, 99, 235, 0.18)';
  ctx.beginPath();
  ctx.arc(width - 140, 220, 260, 0, Math.PI * 2);
  ctx.fill();

  // Header Badge
  ctx.fillStyle = '#FACC15';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ESPORTS ARENA • OFFICIAL TEAM SLOT LIST', width / 2, 74);

  // Tournament Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px sans-serif';
  ctx.fillText(String(tournament.name || 'FREE FIRE TOURNAMENT').slice(0, 34), width / 2, 134);

  // Subtitle Meta
  ctx.fillStyle = '#93C5FD';
  ctx.font = 'bold 24px sans-serif';
  const feeText =
    Number(tournament.entryFeeInr || 0) > 0 ? `Entry ₹${tournament.entryFeeInr}` : 'FREE ENTRY';
  const prizeText =
    Number(tournament.firstPrizeInr || 0) > 0
      ? ` • 1st ₹${tournament.firstPrizeInr} • 2nd ₹${tournament.secondPrizeInr || 0}`
      : '';
  ctx.fillText(
    `${tournament.matchFormat || 'Squad'} • ${feeText}${prizeText}`,
    width / 2,
    182
  );

  // Date & Schedule pill
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(140, 210, width - 280, 56);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(140, 210, width - 280, 56);
  ctx.fillStyle = '#FDE047';
  ctx.font = 'bold 23px sans-serif';
  ctx.fillText(
    `Match Date: ${tournament.startDate || 'TBA'}  |  Time: ${tournament.startTime || '20:00'}  |  Teams: ${slots.length}/${totalSlots}`,
    width / 2,
    246
  );

  // Two-column Slot Cards (Slot 1..totalSlots)
  const colWidth = 468;
  const startY = 305;
  for (let i = 0; i < totalSlots; i += 1) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = col === 0 ? 54 : 558;
    const y = startY + row * 112;
    const team = slots[i];

    ctx.fillStyle = team ? 'rgba(30, 58, 138, 0.42)' : 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(x, y, colWidth, 94);
    ctx.strokeStyle = team ? 'rgba(96, 165, 250, 0.65)' : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, colWidth, 94);

    // Slot pill
    ctx.fillStyle = team ? '#F97316' : '#334155';
    ctx.fillRect(x + 14, y + 18, 98, 56);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = '900 22px sans-serif';
    ctx.fillText(`SLOT ${i + 1}`, x + 63, y + 54);

    ctx.textAlign = 'left';
    if (team) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(String(team.teamName || team.name || 'Team').slice(0, 22), x + 130, y + 45);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '18px sans-serif';
      ctx.fillText(
        `Cap: ${String(team.captainName || 'Captain').slice(0, 16)} • ${(team.members?.length || 1)} Players`,
        x + 130,
        y + 74
      );
    } else {
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('OPEN SLOT - JOIN NOW', x + 130, y + 54);
    }
  }

  // Footer WhatsApp & Website Callout
  ctx.textAlign = 'center';
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 23px sans-serif';
  ctx.fillText(
    'Join Official WhatsApp Group on ESPORTS ARENA for Room ID & Password!',
    width / 2,
    height - 56
  );

  const link = document.createElement('a');
  link.download = `${String(tournament.name || 'tournament')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}-team-list-banner.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export default function TeamRosterBanner({ tournament }) {
  const [downloaded, setDownloaded] = useState(false);
  if (!tournament) return null;

  const teams = tournament.teams || [];
  const regs = tournament.registrations || [];
  const isTeamMode = /duo|squad|tdm/i.test(tournament.matchFormat || '') || teams.length > 0;

  const slots = isTeamMode
    ? teams.map((tm, idx) => {
        const cap = (tm.members || []).find((m) => m.role === 'captain') || tm.members?.[0];
        return {
          id: tm.id,
          slotNumber: tm.slotNumber || idx + 1,
          teamName: tm.teamName,
          captainName: cap?.inGameName || 'Captain',
          members: tm.members || [],
          status: tm.paymentStatus || 'registered',
        };
      })
    : regs.map((r, idx) => ({
        id: r.id,
        slotNumber: r.slotNumber || idx + 1,
        teamName: r.inGameName,
        captainName: r.player?.displayName || r.inGameName,
        members: [],
        status: r.status || 'registered',
      }));

  const maxSlots =
    Number(tournament.teamLimit || 0) > 0
      ? Number(tournament.teamLimit)
      : Math.max(slots.length, 12);

  function handleDownload() {
    downloadSlotBannerPng(tournament, slots);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-950 via-[#101936] to-slate-900 p-4 text-white shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-400">
            <Trophy className="h-3.5 w-3.5" />
            Official Team List &amp; Room Slots ({slots.length}/{maxSlots})
          </div>
          <h3 className="mt-0.5 text-sm font-black text-white">{tournament.name}</h3>
        </div>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-3 py-1.5 text-[11px] font-black text-white shadow transition hover:opacity-95"
        >
          {downloaded ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" /> Banner Downloaded!
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5" /> Download Team List Banner (PNG)
            </>
          )}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {Array.from({ length: maxSlots }).map((_, idx) => {
          const item = slots[idx];
          return (
            <div
              key={idx}
              className={`rounded-xl border px-2.5 py-2 text-left transition ${
                item
                  ? 'border-blue-500/40 bg-blue-950/50'
                  : 'border-white/10 bg-white/[0.03]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                    item ? 'bg-orange-500 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  Slot #{idx + 1}
                </span>
                {item && (
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-400">
                    <ShieldCheck className="h-3 w-3" />
                    {item.status === 'pending_payment' ? 'Pending' : 'Ready'}
                  </span>
                )}
              </div>
              {item ? (
                <>
                  <div className="mt-1 truncate text-xs font-black text-white">{item.teamName}</div>
                  <div className="truncate text-[10px] text-slate-300">
                    {item.captainName}
                    {item.members?.length > 1 ? ` • ${item.members.length}P` : ''}
                  </div>
                </>
              ) : (
                <div className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-slate-500">
                  <Users className="h-3 w-3" /> Open Slot
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
