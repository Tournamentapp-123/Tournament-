import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Unlock,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { arenaSocket } from '../lib/ws.js';

function drawTeamLogoPlaceholder(ctx, x, y, size, name) {
  ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, size, size);
  ctx.fillStyle = '#FED7AA';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(name || 'TM').slice(0, 2).toUpperCase(), x + size / 2, y + size / 2 + 5);
}

export function downloadClashSquadTeamListPng(tournament, approvedTeams) {
  const teams = (approvedTeams || []).slice(0, 12);
  const totalSlots = Math.max(Number(tournament?.teamLimit || 12), teams.length, 12);
  const cols = 3;
  const rows = Math.ceil(totalSlots / cols);
  const width = 1200;
  const headerH = 290;
  const cardW = 360;
  const cardH = 230;
  const gapX = 24;
  const gapY = 22;
  const footerH = 95;
  const height = headerH + rows * (cardH + gapY) + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Dark Esports Backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#05070E');
  bg.addColorStop(0.5, '#0D1326');
  bg.addColorStop(1, '#060812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle Neon Glows
  ctx.fillStyle = 'rgba(234, 88, 12, 0.14)';
  ctx.beginPath();
  ctx.arc(170, 110, 220, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(37, 99, 235, 0.15)';
  ctx.beginPath();
  ctx.arc(width - 170, 150, 240, 0, Math.PI * 2);
  ctx.fill();

  // Branding Header
  ctx.fillStyle = '#FACC15';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ESPORTS ARENA • OFFICIAL PARTICIPATING TEAMS', width / 2, 58);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px sans-serif';
  ctx.fillText(String(tournament?.name || 'CLASH SQUAD 4V4').slice(0, 36).toUpperCase(), width / 2, 116);

  ctx.fillStyle = '#FB923C';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('FREE FIRE CLASH SQUAD 4V4', width / 2, 160);

  // Date & Prize Ribbon
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(90, 186, width - 180, 66);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(90, 186, width - 180, 66);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 21px sans-serif';
  const feeText = Number(tournament?.entryFeeInr || 0) > 0 ? `Entry ₹${tournament.entryFeeInr}` : 'FREE ENTRY';
  const firstPrize = Number(tournament?.firstPrizeInr || 2500);
  const secondPrize = Number(tournament?.secondPrizeInr || 1500);
  ctx.fillText(
    `Date: ${tournament?.startDate || 'TBA'} ${tournament?.startTime || ''}  •  ${feeText}  •  1st ₹${firstPrize}  |  2nd ₹${secondPrize}  •  Teams: ${teams.length}/${totalSlots}`,
    width / 2,
    226
  );

  // 12 Team Roster Cards (3 columns x 4 rows)
  const startX = (width - (cols * cardW + (cols - 1) * gapX)) / 2;
  for (let i = 0; i < totalSlots; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cardW + gapX);
    const y = headerH + row * (cardH + gapY);
    const team = teams[i];

    ctx.fillStyle = team ? 'rgba(15, 23, 42, 0.92)' : 'rgba(15, 23, 42, 0.45)';
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = team ? 'rgba(249, 115, 22, 0.65)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cardW, cardH);

    // Top Team Header Strip
    ctx.fillStyle = team ? 'rgba(249, 115, 22, 0.18)' : 'rgba(30, 41, 59, 0.35)';
    ctx.fillRect(x + 2, y + 2, cardW - 4, 54);

    drawTeamLogoPlaceholder(ctx, x + 12, y + 12, 34, team?.teamName || `T${i + 1}`);

    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`TEAM #${i + 1}`, x + 56, y + 24);

    ctx.fillStyle = team ? '#FFFFFF' : '#64748B';
    ctx.font = '900 20px sans-serif';
    ctx.fillText(
      String(team?.teamName || 'OPEN APPROVED SLOT').slice(0, 22),
      x + 56,
      y + 46
    );

    // 4 Players under each team
    const players = (team?.players || team?.members || []).slice(0, 4);
    for (let pIdx = 0; pIdx < 4; pIdx += 1) {
      const py = y + 76 + pIdx * 36;
      const player = players[pIdx];
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.fillRect(x + 12, py, cardW - 24, 28);

      ctx.fillStyle = pIdx === 0 ? '#FDBA74' : '#94A3B8';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(pIdx === 0 ? 'P1 (C)' : `P${pIdx + 1}`, x + 22, py + 19);

      ctx.fillStyle = player ? '#F8FAFC' : '#475569';
      ctx.font = '600 14px sans-serif';
      const label = player
        ? `${String(player.inGameName || 'Player').slice(0, 16)} (${String(player.inGameId || '-').slice(0, 12)})`
        : 'Pending Roster Slot';
      ctx.fillText(label, x + 78, py + 19);
    }
  }

  // Footer
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'ESPORTS ARENA • Verified 12 Teams × 4 Players (48 Players) • Fair Play Enforced',
    width / 2,
    height - 36
  );

  const link = document.createElement('a');
  link.download = `${String(tournament?.name || 'Clash-Squad-4v4').replace(/\s+/g, '-')}-Teams.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function TeamAvatar({ team, size = 'md' }) {
  const dim = size === 'sm' ? 'h-8 w-8 text-[10px]' : 'h-10 w-10 text-xs';
  if (team?.logoUrl) {
    return (
      <img
        src={team.logoUrl}
        alt={team.teamName}
        className={`${dim} rounded-lg object-cover border border-orange-400/40 shrink-0 bg-slate-900`}
      />
    );
  }
  const initials = String(team?.teamName || 'TM').slice(0, 2).toUpperCase();
  return (
    <div
      className={`${dim} rounded-lg bg-gradient-to-br from-orange-500/30 to-red-600/30 border border-orange-400/40 flex items-center justify-center font-black text-orange-200 shrink-0`}
    >
      {initials}
    </div>
  );
}

function MatchCard({
  match,
  isAdmin,
  busyId,
  onOpenRoomModal,
  onToggleRoomRelease,
  onOpenWinnerModal,
  onCopy,
  copiedKey,
}) {
  const isCompleted = match.status === 'completed';
  const room = match.room;
  const stageColors = {
    round_1: 'border-sky-500/30 bg-slate-950/80',
    round_2: 'border-indigo-500/30 bg-slate-950/80',
    qualifier_1: 'border-amber-500/45 bg-amber-950/15',
    qualifier_2: 'border-amber-500/45 bg-amber-950/15',
    grand_final: 'border-yellow-400/60 bg-gradient-to-b from-yellow-950/30 via-slate-950/90 to-slate-950',
  };

  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${stageColors[match.stage] || 'border-white/10 bg-slate-950/80'}`}
    >
      {/* Match Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-orange-500/20 border border-orange-400/30 text-orange-200 font-black text-xs">
            MATCH #{match.matchNumber}
          </span>
          <span className="text-xs font-semibold text-slate-300">{match.stageLabel}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {room ? (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                room.isReleased
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                  : 'bg-amber-500/20 text-amber-300 border-amber-400/30'
              }`}
            >
              {room.isReleased ? 'Room Live' : 'Room Hidden'}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/5 text-slate-400 border border-white/10">
              No Room Yet
            </span>
          )}
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
              isCompleted
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
            }`}
          >
            {isCompleted ? 'Completed' : 'Scheduled'}
          </span>
        </div>
      </div>

      {/* Teams VS Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-stretch">
        {[
          { side: 'A', team: match.teamA },
          { side: 'VS', team: null },
          { side: 'B', team: match.teamB },
        ].map((item) => {
          if (item.side === 'VS') {
            return (
              <div key="vs" className="sm:col-span-1 flex items-center justify-center">
                <div className="h-8 w-8 rounded-full bg-red-600/25 border border-red-500/40 flex items-center justify-center text-[11px] font-black text-red-200">
                  VS
                </div>
              </div>
            );
          }

          const tm = item.team;
          const isWinner = isCompleted && match.winnerTeamId === tm?.teamId;
          const isLoser = isCompleted && match.loserTeamId === tm?.teamId;

          return (
            <div
              key={item.side}
              className={`sm:col-span-5 rounded-xl p-3 border ${
                isWinner
                  ? 'border-emerald-400/60 bg-emerald-500/10'
                  : isLoser
                    ? 'border-white/5 bg-slate-900/50 opacity-75'
                    : 'border-white/10 bg-slate-900/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <TeamAvatar team={tm} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white truncate">
                      {tm?.teamName || 'TBD'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {tm?.leagueRank ? `Seed #${tm.leagueRank}` : `Slot #${tm?.slotNumber || '-'}`}
                    </div>
                  </div>
                </div>
                {isWinner && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-slate-950 font-black text-[10px] shrink-0">
                    WINNER
                  </span>
                )}
              </div>

              {/* 4 Players */}
              <div className="space-y-1">
                {(tm?.players || []).slice(0, 4).map((p, idx) => (
                  <div
                    key={p.id || idx}
                    className="flex items-center justify-between text-[11px] bg-black/30 rounded px-2 py-1"
                  >
                    <span className="text-slate-200 truncate">
                      {idx === 0 ? '★ ' : ''}
                      {p.inGameName}
                    </span>
                    <span className="text-slate-400 font-mono text-[10px] shrink-0 ml-2">
                      {p.inGameId}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Private Room Credentials Box (ONLY visible to Admin or the 2 Participating Teams) */}
      {room && room.credentialsVisible && room.roomCodeId ? (
        <div className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-950/25 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" /> Private 4v4 Custom Room Credentials
            </span>
            <span className="text-[10px] text-emerald-200/80">
              Only for {match.teamA?.teamName} & {match.teamB?.teamName}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => onCopy(room.roomCodeId, `${match.id}-id`)}
              className="flex items-center justify-between rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-left hover:border-emerald-400/50"
            >
              <span>
                <span className="text-slate-400 block text-[10px]">ROOM ID</span>
                <strong className="font-mono text-white">{room.roomCodeId}</strong>
              </span>
              <Copy className="w-3.5 h-3.5 text-emerald-300" />
            </button>
            <button
              type="button"
              onClick={() => onCopy(room.roomPassword, `${match.id}-pw`)}
              className="flex items-center justify-between rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-left hover:border-emerald-400/50"
            >
              <span>
                <span className="text-slate-400 block text-[10px]">PASSWORD</span>
                <strong className="font-mono text-white">{room.roomPassword}</strong>
              </span>
              <Copy className="w-3.5 h-3.5 text-emerald-300" />
            </button>
          </div>
          {copiedKey?.startsWith(match.id) && (
            <div className="text-[10px] text-emerald-300 mt-1">Copied to clipboard!</div>
          )}
          {room.instructions && (
            <div className="mt-2 text-[11px] text-slate-300 bg-black/30 rounded px-2.5 py-1.5">
              {room.instructions}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 rounded-xl border border-white/5 bg-black/30 px-3 py-2 flex items-center gap-2 text-[11px] text-slate-400">
          <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span>
            {room
              ? 'Room password is private & restricted strictly to participating team rosters.'
              : 'Custom 4v4 room details will appear exclusively for participating players once Admin creates & releases them.'}
          </span>
        </div>
      )}

      {/* Admin Controls */}
      {isAdmin && (
        <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busyId === match.id}
            onClick={() => onOpenRoomModal(match)}
            className="px-3 py-1.5 rounded-lg bg-indigo-600/80 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {room ? 'EDIT 4V4 ROOM' : 'CREATE 4V4 ROOM FOR THIS MATCH'}
          </button>

          {room && (
            <button
              type="button"
              disabled={busyId === match.id}
              onClick={() => onToggleRoomRelease(match, !room.isReleased)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 ${
                room.isReleased
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/30'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {room.isReleased ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {room.isReleased ? 'REVOKE ROOM' : 'RELEASE ROOM DETAILS'}
            </button>
          )}

          <button
            type="button"
            disabled={busyId === match.id}
            onClick={() => onOpenWinnerModal(match)}
            className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-50 ml-auto"
          >
            <Trophy className="w-3.5 h-3.5" />
            {isCompleted
              ? 'CORRECT RESULT'
              : match.stage === 'grand_final'
                ? 'SET FINAL WINNER'
                : 'SET WINNER'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function FreeFireClashSquadPanel({ tournament, isAdmin = false, onUpdated }) {
  const [subTab, setSubTab] = useState('matches');
  const [busyAction, setBusyAction] = useState('');
  const [busyMatchId, setBusyMatchId] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  // Room Modal State
  const [roomModalMatch, setRoomModalMatch] = useState(null);
  const [roomForm, setRoomForm] = useState({
    roomCodeId: '',
    roomPassword: '',
    instructions: '',
    releaseNow: true,
  });

  // Winner Modal State
  const [winnerModalMatch, setWinnerModalMatch] = useState(null);
  const [selectedWinnerTeamId, setSelectedWinnerTeamId] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');

  // Reopen Modal State
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  const cs = tournament?.csState;

  useEffect(() => {
    const unsub = arenaSocket.subscribe('arena');
    const offUpdate = arenaSocket.on('tournament_updated', (payload) => {
      if (!payload?.tournamentId || payload.tournamentId === tournament?.id) {
        onUpdated?.();
      }
    });
    return () => {
      unsub?.();
      offUpdate?.();
    };
  }, [tournament?.id, onUpdated]);

  if (!cs || !cs.isClashSquad) return null;

  const approvedTeams = (tournament.teams || []).filter(
    (tm) => tm.approvalStatus !== 'rejected' && tm.approvalStatus !== 'pending' && tm.approvalStatus !== 'pending_payment'
  );
  const pendingTeams = (tournament.teams || []).filter(
    (tm) => tm.approvalStatus === 'pending' || tm.approvalStatus === 'pending_payment'
  );

  const showMsg = (type, text) => {
    setFeedback({ type, text });
  };

  const handleCopy = (val, key) => {
    navigator.clipboard?.writeText(String(val || ''));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const runStagePost = async (actionKey, endpoint, body = {}, successText = 'Updated!') => {
    setBusyAction(actionKey);
    setFeedback(null);
    try {
      await apiRequest(endpoint, { method: 'POST', body });
      showMsg('success', successText);
      await onUpdated?.();
    } catch (err) {
      showMsg('error', err.message || 'Operation failed');
    } finally {
      setBusyAction('');
    }
  };

  const handleApproveRejectTeam = async (teamId, approve) => {
    setBusyAction(`team_${teamId}`);
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/tournaments/${tournament.id}/teams/${teamId}/approve`, {
        method: 'POST',
        body: { approve },
      });
      showMsg('success', approve ? 'Team approved!' : 'Team rejected!');
      await onUpdated?.();
    } catch (err) {
      showMsg('error', err.message || 'Failed to update team approval');
    } finally {
      setBusyAction('');
    }
  };

  const openRoomModal = (match) => {
    setRoomModalMatch(match);
    setRoomForm({
      roomCodeId: match.room?.roomCodeId || '',
      roomPassword: match.room?.roomPassword || '',
      instructions: match.room?.instructions || 'Join 10 mins before match. Standard CS 4v4 rules.',
      releaseNow: match.room ? Boolean(match.room.isReleased) : true,
    });
  };

  const submitRoomModal = async (e) => {
    e.preventDefault();
    if (!roomModalMatch) return;
    setBusyMatchId(roomModalMatch.id);
    setFeedback(null);
    try {
      await apiRequest(
        `/api/admin/tournaments/${tournament.id}/cs/matches/${roomModalMatch.id}/room`,
        {
          method: 'POST',
          body: roomForm,
        }
      );
      showMsg(
        'success',
        roomForm.releaseNow
          ? `Room released exclusively to ${roomModalMatch.teamA?.teamName} & ${roomModalMatch.teamB?.teamName}!`
          : `Room saved (hidden) for Match #${roomModalMatch.matchNumber}.`
      );
      setRoomModalMatch(null);
      await onUpdated?.();
    } catch (err) {
      showMsg('error', err.message || 'Failed to save match room');
    } finally {
      setBusyMatchId('');
    }
  };

  const handleToggleRoomRelease = async (match, releaseFlag) => {
    setBusyMatchId(match.id);
    setFeedback(null);
    try {
      await apiRequest(
        `/api/admin/tournaments/${tournament.id}/cs/matches/${match.id}/release`,
        {
          method: 'POST',
          body: { releaseFlag },
        }
      );
      showMsg('success', releaseFlag ? 'Room details released!' : 'Room details revoked/hidden.');
      await onUpdated?.();
    } catch (err) {
      showMsg('error', err.message || 'Failed to update room status');
    } finally {
      setBusyMatchId('');
    }
  };

  const openWinnerModal = (match) => {
    setWinnerModalMatch(match);
    setSelectedWinnerTeamId(match.winnerTeamId || match.teamA?.teamId || '');
    setCorrectionReason('');
  };

  const submitWinnerModal = async (e) => {
    e.preventDefault();
    if (!winnerModalMatch || !selectedWinnerTeamId) return;
    setBusyMatchId(winnerModalMatch.id);
    setFeedback(null);
    try {
      await apiRequest(
        `/api/admin/tournaments/${tournament.id}/cs/matches/${winnerModalMatch.id}/winner`,
        {
          method: 'POST',
          body: {
            winnerTeamId: selectedWinnerTeamId,
            reason: correctionReason,
          },
        }
      );
      showMsg('success', `Match #${winnerModalMatch.matchNumber} winner confirmed!`);
      setWinnerModalMatch(null);
      await onUpdated?.();
    } catch (err) {
      showMsg('error', err.message || 'Failed to confirm match winner');
    } finally {
      setBusyMatchId('');
    }
  };

  const r1Matches = (cs.matches || []).filter((m) => m.stage === 'round_1');
  const r2Matches = (cs.matches || []).filter((m) => m.stage === 'round_2');
  const qualMatches = (cs.matches || []).filter(
    (m) => m.stage === 'qualifier_1' || m.stage === 'qualifier_2'
  );
  const gfMatch = (cs.matches || []).find((m) => m.stage === 'grand_final');

  return (
    <div className="space-y-5 text-slate-100">
      {/* Top Clash Squad Banner Summary */}
      <div className="rounded-2xl border border-orange-500/35 bg-gradient-to-br from-slate-950 via-slate-900 to-orange-950/30 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-500/15 border border-orange-400/30 text-orange-300 text-[11px] font-black mb-2">
              <Swords className="w-3.5 h-3.5" /> FREE FIRE • CLASH SQUAD 4V4 • 15-MATCH CUP
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white">{tournament.name}</h3>
            <p className="text-xs text-slate-300 mt-1">
              {cs.targetTeams} Teams × {cs.playersPerTeam} Players (Max {cs.targetTeams * cs.playersPerTeam} Players) •{' '}
              {cs.totalLeagueMatches} League Matches • Entry:{' '}
              <strong className="text-white">
                {Number(tournament.entryFeeInr || 0) > 0 ? `₹${tournament.entryFeeInr}` : 'Free (₹0)'}
              </strong>{' '}
              • 1st: <strong className="text-yellow-300">₹{tournament.firstPrizeInr || 2500}</strong> • 2nd:{' '}
              <strong className="text-slate-200">₹{tournament.secondPrizeInr || 1500}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadClashSquadTeamListPng(tournament, approvedTeams)}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg shadow-orange-500/20"
            >
              <Download className="w-4 h-4" /> DOWNLOAD TEAM LIST PNG
            </button>
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
          <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-bold">Approved Teams</div>
            <div className="text-lg font-black text-white">
              {cs.approvedTeamsCount} / {cs.targetTeams}
            </div>
          </div>
          <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-bold">Matches Completed</div>
            <div className="text-lg font-black text-emerald-300">
              {cs.completedMatchesCount} / {cs.totalMatchesPlanned}
            </div>
          </div>
          <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-bold">Matches Remaining</div>
            <div className="text-lg font-black text-amber-300">{cs.remainingMatchesCount}</div>
          </div>
          <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-bold">Standings Status</div>
            <div className="text-sm font-black mt-0.5 text-sky-300">
              {cs.leagueFrozen ? 'Top 4 Qualified (Frozen)' : 'Live League Scoring'}
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold border ${
            feedback.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-red-500/15 border-red-400/40 text-red-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Champion Announcement */}
      {cs.finalResults && (
        <div className="rounded-2xl border-2 border-yellow-400/70 bg-gradient-to-r from-yellow-950/60 via-slate-950 to-amber-950/50 p-5 shadow-xl shadow-yellow-500/10">
          <div className="flex items-center gap-2 text-yellow-300 font-black text-xs uppercase mb-3">
            <Crown className="w-4 h-4" /> TOURNAMENT CHAMPIONS CROWNED
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-yellow-500/15 border border-yellow-400/50 p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TeamAvatar
                  team={{
                    teamName: cs.finalResults.championName,
                    logoUrl: cs.finalResults.championLogo,
                  }}
                />
                <div>
                  <div className="text-[11px] font-black text-yellow-300">🏆 1ST PLACE — CHAMPION</div>
                  <div className="text-lg font-black text-white">{cs.finalResults.championName}</div>
                </div>
              </div>
              <div className="text-xl font-black text-yellow-300">
                ₹{cs.finalResults.championPrizeInr || 2500}
              </div>
            </div>
            <div className="rounded-xl bg-slate-800/70 border border-slate-400/30 p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TeamAvatar
                  team={{
                    teamName: cs.finalResults.runnerUpName,
                    logoUrl: cs.finalResults.runnerUpLogo,
                  }}
                />
                <div>
                  <div className="text-[11px] font-black text-slate-300">🥈 2ND PLACE — RUNNER-UP</div>
                  <div className="text-lg font-black text-white">{cs.finalResults.runnerUpName}</div>
                </div>
              </div>
              <div className="text-xl font-black text-slate-200">
                ₹{cs.finalResults.runnerUpPrizeInr || 1500}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8-Stage Tournament Progression Tracker */}
      <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-orange-400" /> 8-Stage Tournament Progression Roadmap
          </h4>
          <span className="text-[11px] text-slate-400">
            {cs.stages.filter((s) => s.state === 'completed').length} / 8 Stages Complete
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {cs.stages.map((st, idx) => {
            const cls =
              st.state === 'completed'
                ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-200'
                : st.state === 'active'
                  ? 'border-orange-400/70 bg-orange-500/15 text-orange-200 ring-1 ring-orange-400/30'
                  : 'border-white/10 bg-white/[0.02] text-slate-400';
            return (
              <div key={st.key || idx} className={`rounded-xl border p-2.5 ${cls}`}>
                <div className="flex items-center justify-between text-[10px] font-black mb-1">
                  <span>STAGE {idx + 1}</span>
                  <span className="uppercase">{st.state}</span>
                </div>
                <div className="text-xs font-bold leading-tight">{st.title}</div>
                <div className="text-[10px] opacity-80 mt-0.5">{st.detail}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Admin Stage Automation Controls */}
      {isAdmin && (
        <div className="rounded-2xl border border-orange-500/30 bg-slate-950/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-orange-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Clash Squad 4v4 Admin Stage Controls
            </h4>
            <span className="text-[11px] text-slate-400">Strict server-enforced progression</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!cs.regDone || cs.r1Created || busyAction === 'r1'}
              onClick={() =>
                runStagePost(
                  'r1',
                  `/api/admin/tournaments/${tournament.id}/cs/generate-round-1`,
                  {},
                  'League Round 1 (6 Matches) generated!'
                )
              }
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busyAction === 'r1' ? 'Generating...' : 'GENERATE LEAGUE ROUND 1'}
            </button>

            <button
              type="button"
              disabled={!cs.r1Done || cs.r2Created || busyAction === 'r2'}
              onClick={() =>
                runStagePost(
                  'r2',
                  `/api/admin/tournaments/${tournament.id}/cs/generate-round-2`,
                  {},
                  'League Round 2 (6 unique non-repeating matches) generated!'
                )
              }
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busyAction === 'r2' ? 'Generating...' : 'GENERATE LEAGUE ROUND 2'}
            </button>

            <button
              type="button"
              disabled={!cs.r2Done || cs.top4Done || busyAction === 'top4'}
              onClick={() =>
                runStagePost(
                  'top4',
                  `/api/admin/tournaments/${tournament.id}/cs/qualify-top-4`,
                  {},
                  'Top 4 teams qualified & League standings frozen!'
                )
              }
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busyAction === 'top4' ? 'Processing...' : 'QUALIFY TOP 4 TEAMS'}
            </button>

            <button
              type="button"
              disabled={!cs.top4Done || cs.qualifiersCreated || busyAction === 'qual'}
              onClick={() =>
                runStagePost(
                  'qual',
                  `/api/admin/tournaments/${tournament.id}/cs/generate-qualifiers`,
                  {},
                  'Qualifier 1 (Rank 1 vs 4) & Qualifier 2 (Rank 2 vs 3) generated!'
                )
              }
              className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-black disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busyAction === 'qual' ? 'Generating...' : 'GENERATE QUALIFIER MATCHES'}
            </button>

            <button
              type="button"
              disabled={!cs.qualifiersDone || cs.grandFinalCreated || busyAction === 'gf'}
              onClick={() =>
                runStagePost(
                  'gf',
                  `/api/admin/tournaments/${tournament.id}/cs/generate-grand-final`,
                  {},
                  'Grand Final (Match #15) generated!'
                )
              }
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-yellow-400 to-orange-500 text-slate-950 text-xs font-black disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busyAction === 'gf' ? 'Generating...' : 'GENERATE GRAND FINAL'}
            </button>

            {cs.leagueFrozen && !cs.qualifiersCreated && (
              <button
                type="button"
                onClick={() => setShowReopenModal(true)}
                className="px-3 py-2 rounded-xl border border-red-400/40 bg-red-500/15 hover:bg-red-500/25 text-red-200 text-xs font-bold flex items-center gap-1.5"
              >
                <Unlock className="w-3.5 h-3.5" /> Reopen League Standings
              </button>
            )}
          </div>

          {/* Pending Approvals quick box for Admin inside Matches */}
          {pendingTeams.length > 0 && (
            <div className="pt-3 border-t border-white/10">
              <div className="text-xs font-bold text-amber-300 mb-2">
                Pending Team Approvals ({pendingTeams.length}) — Approve 12 Teams to Auto-Close Registration:
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {pendingTeams.map((tm) => (
                  <div
                    key={tm.id}
                    className="rounded-xl bg-black/40 border border-white/10 p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white truncate">{tm.teamName}</div>
                      <div className="text-[10px] text-slate-400">
                        {(tm.members || []).length} players •{' '}
                        {tm.approvalStatus === 'pending_payment' ? 'Paid UTR Review' : 'Free Entry'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busyAction === `team_${tm.id}`}
                        onClick={() => handleApproveRejectTeam(tm.id, true)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === `team_${tm.id}`}
                        onClick={() => handleApproveRejectTeam(tm.id, false)}
                        className="px-2.5 py-1 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-[11px] font-bold"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top 4 Qualification Announcement */}
      {cs.qualifiedTeams && cs.qualifiedTeams.length > 0 && (
        <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-br from-amber-950/35 via-slate-950 to-slate-950 p-4">
          <div className="text-xs font-black text-amber-300 uppercase mb-3 flex items-center gap-1.5">
            <Trophy className="w-4 h-4" /> TOP 4 QUALIFIED FOR KNOCKOUT STAGE (LEAGUE STANDINGS FROZEN)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {cs.qualifiedTeams.map((qt) => (
              <div
                key={qt.teamId}
                className="rounded-xl border border-amber-400/30 bg-black/40 p-3 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-6 w-6 rounded-full bg-amber-500 text-slate-950 text-xs font-black flex items-center justify-center shrink-0">
                    #{qt.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate">{qt.teamName}</div>
                    <div className="text-[10px] text-amber-200">{qt.points} Pts • {qt.wins}W-{qt.losses}L</div>
                  </div>
                </div>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Inner View Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'matches', label: `Matches (${cs.matches.length}/${cs.totalMatchesPlanned})` },
          { id: 'leaderboard', label: 'League Point Table' },
          { id: 'teams', label: `Approved Teams (${approvedTeams.length}/${cs.targetTeams})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all ${
              subTab === t.id
                ? 'bg-orange-500 text-slate-950 border-orange-400'
                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* MATCHES TAB */}
      {subTab === 'matches' && (
        <div className="space-y-5">
          {cs.matches.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
              {cs.regDone
                ? 'All 12 teams approved! Admin can now click GENERATE LEAGUE ROUND 1.'
                : `Waiting for ${cs.targetTeams} approved teams (${cs.approvedTeamsCount}/${cs.targetTeams} approved) before League Round 1 begins.`}
            </div>
          ) : (
            <>
              {gfMatch && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-black text-yellow-300 uppercase tracking-wide flex items-center gap-1.5">
                    <Crown className="w-4 h-4" /> Match 15 — Grand Final
                  </h4>
                  <MatchCard
                    match={gfMatch}
                    isAdmin={isAdmin}
                    busyId={busyMatchId}
                    onOpenRoomModal={openRoomModal}
                    onToggleRoomRelease={handleToggleRoomRelease}
                    onOpenWinnerModal={openWinnerModal}
                    onCopy={handleCopy}
                    copiedKey={copiedKey}
                  />
                </div>
              )}

              {qualMatches.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-black text-amber-300 uppercase tracking-wide">
                    Knockout Qualifiers (Matches 13–14)
                  </h4>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {qualMatches.map((m) => (
                      <MatchCard
                        key={m.id}
                        match={m}
                        isAdmin={isAdmin}
                        busyId={busyMatchId}
                        onOpenRoomModal={openRoomModal}
                        onToggleRoomRelease={handleToggleRoomRelease}
                        onOpenWinnerModal={openWinnerModal}
                        onCopy={handleCopy}
                        copiedKey={copiedKey}
                      />
                    ))}
                  </div>
                </div>
              )}

              {r2Matches.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-black text-indigo-300 uppercase tracking-wide">
                    League Round 2 (6 Matches — Unique Opponents)
                  </h4>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {r2Matches.map((m) => (
                      <MatchCard
                        key={m.id}
                        match={m}
                        isAdmin={isAdmin}
                        busyId={busyMatchId}
                        onOpenRoomModal={openRoomModal}
                        onToggleRoomRelease={handleToggleRoomRelease}
                        onOpenWinnerModal={openWinnerModal}
                        onCopy={handleCopy}
                        copiedKey={copiedKey}
                      />
                    ))}
                  </div>
                </div>
              )}

              {r1Matches.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-sm font-black text-sky-300 uppercase tracking-wide">
                    League Round 1 (6 Matches)
                  </h4>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {r1Matches.map((m) => (
                      <MatchCard
                        key={m.id}
                        match={m}
                        isAdmin={isAdmin}
                        busyId={busyMatchId}
                        onOpenRoomModal={openRoomModal}
                        onToggleRoomRelease={handleToggleRoomRelease}
                        onOpenWinnerModal={openWinnerModal}
                        onCopy={handleCopy}
                        copiedKey={copiedKey}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* POINT TABLE TAB */}
      {subTab === 'leaderboard' && (
        <div className="rounded-2xl border border-white/10 bg-slate-950/85 overflow-hidden">
          <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-white">Automatic Clash Squad League Point Table</h4>
              <p className="text-[11px] text-slate-400">
                Win = +100 pts • Loss = 0 pts • Max 200 league pts • Top 4 qualify for Knockouts
              </p>
            </div>
            <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300">
              Tie-Break: {cs.tieBreakRule === 'slot_order' ? 'Points → H2H → Slot Seed' : 'Points → Head-to-Head'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.04] text-slate-300 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Team Name</th>
                  <th className="px-3 py-3 text-center">Played</th>
                  <th className="px-3 py-3 text-center">Wins</th>
                  <th className="px-3 py-3 text-center">Losses</th>
                  <th className="px-4 py-3 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {cs.standings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                      No approved teams yet.
                    </td>
                  </tr>
                ) : (
                  cs.standings.map((row) => (
                    <tr
                      key={row.teamId}
                      className={row.rank <= 4 ? 'bg-emerald-500/[0.06]' : 'hover:bg-white/[0.02]'}
                    >
                      <td className="px-4 py-3 font-black">
                        <span
                          className={`inline-flex items-center justify-center h-6 w-6 rounded-full text-[11px] ${
                            row.rank <= 4
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {row.rank}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <TeamAvatar team={row} size="sm" />
                          <div>
                            <div className="font-bold text-white flex items-center gap-1.5">
                              {row.teamName}
                              {row.isQualified && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-black">
                                  TOP 4 Q
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center font-semibold">{row.played}</td>
                      <td className="px-3 py-3 text-center font-bold text-emerald-300">{row.wins}</td>
                      <td className="px-3 py-3 text-center font-bold text-rose-300">{row.losses}</td>
                      <td className="px-4 py-3 text-right font-black text-amber-300 text-sm">
                        {row.points}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* APPROVED TEAMS TAB */}
      {subTab === 'teams' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {approvedTeams.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-white/10 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
              No approved Clash Squad teams yet.
            </div>
          ) : (
            approvedTeams.map((tm, idx) => (
              <div
                key={tm.id}
                className="rounded-2xl border border-white/10 bg-slate-950/80 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamAvatar team={tm} size="sm" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-orange-300">TEAM #{idx + 1}</div>
                      <div className="text-sm font-black text-white truncate">{tm.teamName}</div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                    Approved
                  </span>
                </div>
                <div className="space-y-1">
                  {(tm.members || []).slice(0, 4).map((m, mIdx) => (
                    <div
                      key={m.id || mIdx}
                      className="flex items-center justify-between text-xs bg-black/35 rounded px-2.5 py-1.5"
                    >
                      <span className="text-slate-200 truncate">
                        {mIdx === 0 ? '★ ' : ''}
                        {m.inGameName}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{m.inGameId}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ROOM CREATION MODAL */}
      {roomModalMatch && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={submitRoomModal}
            className="w-full max-w-md rounded-2xl border border-indigo-400/40 bg-slate-950 p-5 space-y-4"
          >
            <div>
              <div className="text-[11px] font-black text-indigo-300 uppercase">
                Private 4v4 Custom Room • Match #{roomModalMatch.matchNumber}
              </div>
              <h4 className="text-lg font-black text-white mt-0.5">
                {roomModalMatch.teamA?.teamName} vs {roomModalMatch.teamB?.teamName}
              </h4>
              <p className="text-[11px] text-slate-400 mt-1">
                Strictly restricted: Only registered players in these two teams will see Room ID & Password.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Custom Room ID</label>
                <input
                  required
                  value={roomForm.roomCodeId}
                  onChange={(e) => setRoomForm({ ...roomForm, roomCodeId: e.target.value })}
                  placeholder="e.g. 99482710"
                  className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Room Password</label>
                <input
                  required
                  value={roomForm.roomPassword}
                  onChange={(e) => setRoomForm({ ...roomForm, roomPassword: e.target.value })}
                  placeholder="e.g. ARENA44"
                  className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Match Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  value={roomForm.instructions}
                  onChange={(e) => setRoomForm({ ...roomForm, instructions: e.target.value })}
                  className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={roomForm.releaseNow}
                  onChange={(e) => setRoomForm({ ...roomForm, releaseNow: e.target.checked })}
                />
                Release room credentials immediately to participating teams
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoomModalMatch(null)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyMatchId === roomModalMatch.id}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
              >
                {roomForm.releaseNow ? 'RELEASE ROOM DETAILS' : 'SAVE PRIVATE ROOM'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SET WINNER MODAL */}
      {winnerModalMatch && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={submitWinnerModal}
            className="w-full max-w-md rounded-2xl border border-orange-400/40 bg-slate-950 p-5 space-y-4"
          >
            <div>
              <div className="text-[11px] font-black text-orange-300 uppercase">
                {winnerModalMatch.stage === 'grand_final'
                  ? 'Grand Final Winner Confirmation'
                  : `Set Winner • Match #${winnerModalMatch.matchNumber}`}
              </div>
              <h4 className="text-lg font-black text-white mt-0.5">
                {winnerModalMatch.teamA?.teamName} vs {winnerModalMatch.teamB?.teamName}
              </h4>
            </div>

            <div className="space-y-2">
              {[
                { label: 'Team A Winner', team: winnerModalMatch.teamA },
                { label: 'Team B Winner', team: winnerModalMatch.teamB },
              ].map(({ label, team }) => (
                <button
                  key={team?.teamId}
                  type="button"
                  onClick={() => setSelectedWinnerTeamId(team?.teamId || '')}
                  className={`w-full rounded-xl p-3 border text-left flex items-center justify-between ${
                    selectedWinnerTeamId === team?.teamId
                      ? 'border-emerald-400 bg-emerald-500/15'
                      : 'border-white/10 bg-black/40 hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="text-[10px] font-bold text-slate-400">{label}</div>
                    <div className="text-sm font-black text-white">{team?.teamName}</div>
                  </div>
                  {selectedWinnerTeamId === team?.teamId && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  )}
                </button>
              ))}
            </div>

            {winnerModalMatch.status === 'completed' && (
              <div>
                <label className="block text-xs font-bold text-amber-300 mb-1">
                  Audit Reason for Result Correction
                </label>
                <input
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="e.g. Verified match screenshot"
                  className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setWinnerModalMatch(null)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyMatchId === winnerModalMatch.id || !selectedWinnerTeamId}
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-black"
              >
                CONFIRM WINNER
              </button>
            </div>
          </form>
        </div>
      )}

      {/* REOPEN STANDINGS MODAL */}
      {showReopenModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-400/40 bg-slate-950 p-5 space-y-4">
            <h4 className="text-base font-black text-white flex items-center gap-2">
              <Unlock className="w-4 h-4 text-red-400" /> Reopen Frozen League Standings
            </h4>
            <p className="text-xs text-slate-300">
              This will unlock league match result corrections and clear the Top 4 qualification lock with an audit log entry.
            </p>
            <input
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="Audit reason (optional)"
              className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReopenModal(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await runStagePost(
                    'reopen',
                    `/api/admin/tournaments/${tournament.id}/cs/reopen-standings`,
                    { reason: reopenReason },
                    'League standings unlocked for audited corrections.'
                  );
                  setShowReopenModal(false);
                  setReopenReason('');
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black"
              >
                Confirm Reopen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
