import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Gamepad2,
  Flame,
  Crosshair,
  Dice5,
  ClipboardList,
  Swords,
  KeyRound,
  Monitor,
  CheckSquare,
  Trophy,
  Image,
  Megaphone,
  Bell,
  Coins,
  Settings,
  ScrollText,
  Menu,
  X,
  Plus,
  Unlock,
  CheckCircle2,
  Loader2,
  Trash2,
  Headphones,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { GAME_FORMATS } from '../lib/formats.js';
import TeamRosterBanner from '../components/TeamRosterBanner.jsx';
import FreeFireClashSquadPanel from '../components/FreeFireClashSquadPanel.jsx';

const SIDEBAR_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'players', label: 'Players', icon: Users },
  { key: 'games', label: 'Games', icon: Gamepad2 },
  { key: 'ff_tournaments', label: 'Free Fire Tournaments', icon: Flame },
  { key: 'bgmi_tournaments', label: 'BGMI Tournaments', icon: Crosshair },
  { key: 'ludo_tournaments', label: 'Ludo Tournaments', icon: Dice5 },
  { key: 'registrations', label: 'Registrations', icon: ClipboardList },
  { key: 'matches', label: 'Matches', icon: Swords },
  { key: 'rooms', label: 'Room Management', icon: KeyRound },
  { key: 'ludo_monitor', label: 'Ludo Match Monitoring', icon: Monitor },
  { key: 'results', label: 'Results', icon: CheckSquare },
  { key: 'leaderboards', label: 'Leaderboards', icon: Trophy },
  { key: 'banners', label: 'Banners', icon: Image },
  { key: 'announcements', label: 'Announcements', icon: Megaphone },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'support_tickets', label: 'Helpline Tickets', icon: Headphones },
  { key: 'virtual_points', label: 'Virtual Points', icon: Coins },
  { key: 'settings', label: 'Settings', icon: Settings },
  { key: 'logs', label: 'Admin Logs', icon: ScrollText },
];

export default function AdminDashboardPage() {
  const [section, setSection] = useState('dashboard');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [data, setData] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState('');

  // Create Tournament form
  const [trnGame, setTrnGame] = useState('free-fire');
  const [trnName, setTrnName] = useState('');
  const [trnFormat, setTrnFormat] = useState('Full Map Squad');
  const [trnMax, setTrnMax] = useState(48);
  const [trnReward, setTrnReward] = useState(250);
  const [trnEntryFee, setTrnEntryFee] = useState(0);
  const [trnFirstPrize, setTrnFirstPrize] = useState(0);
  const [trnSecondPrize, setTrnSecondPrize] = useState(0);
  const [trnTeamLimit, setTrnTeamLimit] = useState(0);
  const [trnStatus, setTrnStatus] = useState('registration_open');
  const [trnUpiId, setTrnUpiId] = useState('');
  const [trnWhatsappUrl, setTrnWhatsappUrl] = useState(
    'https://chat.whatsapp.com/ICNPiLldV5K3UDhquMYiMZ?s=cl&p=a&iam=2'
  );
  const [trnDesc, setTrnDesc] = useState('');

  // UPI Payment Settings
  const [cfgUpiId, setCfgUpiId] = useState('');
  const [cfgMerchant, setCfgMerchant] = useState('ESPORTS ARENA');
  const [cfgQrUrl, setCfgQrUrl] = useState('');

  // Public Helpline & Uptodown Policy Settings
  const [sitePublisher, setSitePublisher] = useState('ESPORTS ARENA India');
  const [siteEmail, setSiteEmail] = useState('support@esportsarena.in');
  const [sitePhone, setSitePhone] = useState('+91 9827375875');
  const [siteWhatsapp, setSiteWhatsapp] = useState('919827375875');
  const [siteDefaultWaGroup, setSiteDefaultWaGroup] = useState(
    'https://chat.whatsapp.com/ICNPiLldV5K3UDhquMYiMZ?s=cl&p=a&iam=2'
  );
  const [siteHours, setSiteHours] = useState('10:00 AM - 10:00 PM IST (Daily)');

  // Fixtures, Team vs Team & Multi-Match Point Table state
  const [fixtureTrnId, setFixtureTrnId] = useState('');
  const [ptMatchLabel, setPtMatchLabel] = useState('League Match 1 (Bermuda)');
  const [ptCompetitorId, setPtCompetitorId] = useState('');
  const [ptPlacement, setPtPlacement] = useState(1);
  const [ptKills, setPtKills] = useState(0);
  const [topKnockoutCount, setTopKnockoutCount] = useState(6);
  const [bulkScores, setBulkScores] = useState({});

  // Create Ludo Bracket Tournament
  const [ludoTitle, setLudoTitle] = useState('');
  const [ludoMode, setLudoMode] = useState('2p');
  const [ludoFormatType, setLudoFormatType] = useState('knockout');

  // Room form
  const [roomTrnId, setRoomTrnId] = useState('');
  const [roomName, setRoomName] = useState('');
  const [roomCodeId, setRoomCodeId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [roomMap, setRoomMap] = useState('Bermuda');
  const [roomReleaseNow, setRoomReleaseNow] = useState(true);
  const [roomSelectedUserIds, setRoomSelectedUserIds] = useState([]);
  const [roomPlayerSearch, setRoomPlayerSearch] = useState('');
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [editRoomUserIds, setEditRoomUserIds] = useState([]);
  const [editingTrn, setEditingTrn] = useState(null);

  // CMS / Points forms
  const [bnrTitle, setBnrTitle] = useState('');
  const [bnrSub, setBnrSub] = useState('');
  const [bnrGame, setBnrGame] = useState('free-fire');
  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');
  const [ntfTitle, setNtfTitle] = useState('');
  const [ntfMsg, setNtfMsg] = useState('');
  const [ptsUserId, setPtsUserId] = useState('');
  const [ptsAmount, setPtsAmount] = useState(100);
  const [ptsReason, setPtsReason] = useState('Skill Event Bonus');

  async function loadAdmin() {
    try {
      const [adm, lb] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/arena/leaderboard?game=overall&period=all-time'),
      ]);
      setData(adm);
      setLeaderboard(lb.leaderboard || []);
      if (!roomTrnId && adm.tournaments?.[0]) setRoomTrnId(adm.tournaments[0].id);
      if (!fixtureTrnId && adm.tournaments?.[0]) setFixtureTrnId(adm.tournaments[0].id);
      if (!ptsUserId && adm.players?.[0]) setPtsUserId(adm.players[0].id);
      if (adm.paymentSettings) {
        setCfgUpiId((prev) => prev || adm.paymentSettings.upiId || '');
        setCfgMerchant((prev) => adm.paymentSettings.merchantName || prev || 'ESPORTS ARENA');
        setCfgQrUrl((prev) => prev || adm.paymentSettings.customQrUrl || '');
      }
      if (adm.siteSettings) {
        setSitePublisher(adm.siteSettings.publisherName || 'ESPORTS ARENA India');
        setSiteEmail(adm.siteSettings.supportEmail || 'support@esportsarena.in');
        setSitePhone(adm.siteSettings.helplinePhone || '+91 9827375875');
        setSiteWhatsapp(adm.siteSettings.whatsappNumber || '919827375875');
        setSiteDefaultWaGroup(
          adm.siteSettings.defaultWhatsappGroupUrl ||
            'https://chat.whatsapp.com/ICNPiLldV5K3UDhquMYiMZ?s=cl&p=a&iam=2'
        );
        setSiteHours(adm.siteSettings.supportHours || '10:00 AM - 10:00 PM IST (Daily)');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdmin();
  }, []);

  function syncGameSelection(nextGame) {
    setTrnGame(nextGame);
    setTrnFormat(GAME_FORMATS[nextGame][0]);
  }

  async function handleCreateTournament(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/admin/tournaments', {
        method: 'POST',
        body: {
          gameSlug: trnGame,
          name: trnName,
          matchFormat: trnFormat,
          maxParticipants: Number(trnMax),
          rewardPoints: Number(trnReward),
          entryFeeInr: Number(trnEntryFee || 0),
          firstPrizeInr: Number(trnFirstPrize || 0),
          secondPrizeInr: Number(trnSecondPrize || 0),
          teamLimit: Number(trnTeamLimit || 0),
          playersPerTeam: Number(trnTeamLimit || 0) > 0 ? 4 : 0,
          paymentUpiId: trnUpiId.trim() || cfgUpiId.trim(),
          whatsappGroupUrl: trnWhatsappUrl.trim() || siteDefaultWaGroup.trim(),
          description: trnDesc,
          status: trnStatus,
        },
      });
      setTrnName('');
      setTrnDesc('');
      setNotice('Tournament created and published!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  function applySquadCupPreset() {
    setTrnGame('free-fire');
    setTrnFormat('Full Map Squad');
    setTrnName('Free Fire 12-Team Full Map Squad Cup');
    setTrnMax(48);
    setTrnTeamLimit(12);
    setTrnEntryFee(400);
    setTrnFirstPrize(2500);
    setTrnSecondPrize(1500);
    setTrnReward(250);
    setTrnDesc(
      '12 Teams Only (4 Players/Team = 48 Players). Stage 1: 3 Full-Map League Matches (Bermuda, Purgatory, Kalahari) -> Point Table Top 6 advance to Knockout Grand Finals! Entry ₹400/Team • 1st ₹2,500 • 2nd ₹1,500.'
    );
  }

  function applyClashSquad4v4Preset(feeInr = 400) {
    setTrnGame('free-fire');
    setTrnFormat('Clash Squad');
    setTrnName(
      feeInr > 0
        ? 'ESPORTS ARENA • Clash Squad 4v4 Cup'
        : 'ESPORTS ARENA • Clash Squad 4v4 Free Cup'
    );
    setTrnMax(48);
    setTrnTeamLimit(12);
    setTrnEntryFee(feeInr);
    setTrnFirstPrize(2500);
    setTrnSecondPrize(1500);
    setTrnReward(300);
    setTrnDesc(
      `Free Fire Clash Squad 4v4 • 12 Teams (48 Players) • 12 League Matches (2 Rounds) -> Top 4 Qualifiers -> Grand Final Match #15. Entry: ${feeInr > 0 ? `₹${feeInr}/Team` : 'Free (₹0)'} • 1st ₹2,500 • 2nd ₹1,500.`
    );
  }

  async function handleSaveEditTournament(e) {
    e.preventDefault();
    if (!editingTrn) return;
    setError('');
    try {
      await apiRequest(`/api/admin/tournaments/${editingTrn.id}`, {
        method: 'PATCH',
        body: {
          name: editingTrn.name,
          status: editingTrn.status,
          entryFeeInr: Number(editingTrn.entryFeeInr || 0),
          firstPrizeInr: Number(editingTrn.firstPrizeInr || 0),
          secondPrizeInr: Number(editingTrn.secondPrizeInr || 0),
          teamLimit: Number(editingTrn.teamLimit || 0),
          playersPerTeam: Number(editingTrn.playersPerTeam || 4),
          maxParticipants:
            Number(editingTrn.teamLimit || 0) > 0
              ? Math.max(2, Number(editingTrn.teamLimit) * Number(editingTrn.playersPerTeam || 4))
              : Number(editingTrn.maxParticipants || 32),
          registrationDeadline: editingTrn.registrationDeadline
            ? new Date(editingTrn.registrationDeadline).toISOString()
            : undefined,
          tieBreakRule: editingTrn.tieBreakRule || 'head_to_head',
        },
      });
      setEditingTrn(null);
      setNotice('Tournament settings updated!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVerifyPayment(regId, approve) {
    setError('');
    try {
      await apiRequest(`/api/admin/registrations/${regId}/verify-payment`, {
        method: 'POST',
        body: { approve },
      });
      setNotice(
        approve
          ? 'Payment approved! Player now sees Registration Successfully.'
          : 'Registration payment rejected.'
      );
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSavePaymentSettings(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/payment-settings', {
        method: 'PATCH',
        body: { upiId: cfgUpiId, merchantName: cfgMerchant, customQrUrl: cfgQrUrl },
      });
      setNotice('UPI QR Payment settings saved!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveSiteSettings(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/site-settings', {
        method: 'PATCH',
        body: {
          publisherName: sitePublisher,
          supportEmail: siteEmail,
          helplinePhone: sitePhone,
          whatsappNumber: siteWhatsapp,
          defaultWhatsappGroupUrl: siteDefaultWaGroup,
          supportHours: siteHours,
        },
      });
      setNotice('Helpline & Privacy Policy contact settings saved!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleGenerateFixtures(mode, knockoutStyle = 'full_map', explicitRound) {
    const targetId = fixtureTrnId || data?.tournaments?.[0]?.id;
    if (!targetId) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/tournaments/${targetId}/fixtures/generate`, {
        method: 'POST',
        body: {
          mode,
          roundNumber: explicitRound,
          topCount: Number(topKnockoutCount || 6),
          knockoutStyle,
        },
      });
      setNotice(
        mode === 'league_full_map'
          ? '3 League Matches generated with Room Slots!'
          : mode === 'team_vs_team'
            ? '4v4 Team vs Team matchups generated (auto-rotated opponents)!'
            : `Top ${topKnockoutCount} teams advanced to Knockout Finals!`
      );
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleBulkSaveScores(activeTrn) {
    if (!activeTrn) return;
    const rows = Object.entries(bulkScores)
      .filter(([, v]) => Number(v?.placement) >= 1)
      .map(([competitorId, v]) => ({
        competitorId,
        placement: Number(v.placement),
        kills: Number(v.kills || 0),
      }));
    if (rows.length === 0) {
      setError('Enter Rank (#1-#12) for at least one team in the grid.');
      return;
    }
    setError('');
    try {
      await apiRequest(`/api/admin/tournaments/${activeTrn.id}/point-entry/bulk`, {
        method: 'POST',
        body: { matchLabel: ptMatchLabel, rows },
      });
      setBulkScores({});
      setNotice(`Saved ${rows.length} team scores for ${ptMatchLabel}!`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  function jumpToCreateFixtureRoom(activeTrn, fx) {
    const userIds = [];
    if (fx.teamA?.userId) userIds.push(fx.teamA.userId);
    if (fx.teamB?.userId) userIds.push(fx.teamB.userId);
    setRoomTrnId(activeTrn.id);
    setRoomName(
      `Match #${fx.matchNumber}: ${fx.teamA?.name || 'Team A'} vs ${fx.teamB?.name || 'BYE'}`
    );
    setRoomMap(fx.mapName || 'Clash Squad 4v4');
    setRoomSelectedUserIds(userIds);
    setSection('rooms');
    setNotice('Room form pre-filled with both team captains! Enter Room ID & Password.');
  }

  async function handleSetFixtureWinner(fixtureId, winnerId) {
    if (!fixtureTrnId) return;
    setError('');
    try {
      await apiRequest(`/api/admin/tournaments/${fixtureTrnId}/fixtures/${fixtureId}/winner`, {
        method: 'POST',
        body: { winnerId },
      });
      setNotice('Match winner saved & Point Table updated!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRecordPointEntry(e) {
    e.preventDefault();
    if (!fixtureTrnId || !ptCompetitorId) return;
    setError('');
    try {
      await apiRequest(`/api/admin/tournaments/${fixtureTrnId}/point-entry`, {
        method: 'POST',
        body: {
          matchLabel: ptMatchLabel,
          competitorId: ptCompetitorId,
          placement: Number(ptPlacement),
          kills: Number(ptKills),
        },
      });
      setNotice(`Point Table updated for ${ptMatchLabel}!`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateTicket(ticketId, status) {
    setError('');
    try {
      await apiRequest(`/api/admin/support-tickets/${ticketId}`, {
        method: 'PATCH',
        body: { status },
      });
      setNotice(`Support ticket marked as ${status}.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateStatus(trnId, status) {
    setError('');
    try {
      await apiRequest(`/api/admin/tournaments/${trnId}`, {
        method: 'PATCH',
        body: { status },
      });
      setNotice(`Tournament status updated to ${status}`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteItem(deleteKey, endpoint, label) {
    if (confirmDeleteKey !== deleteKey) {
      setConfirmDeleteKey(deleteKey);
      setTimeout(() => {
        setConfirmDeleteKey((cur) => (cur === deleteKey ? '' : cur));
      }, 4000);
      return;
    }
    setConfirmDeleteKey('');
    setError('');
    try {
      await apiRequest(endpoint, { method: 'DELETE' });
      setNotice(`${label} deleted.`);
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  function renderDeleteBtn(deleteKey, endpoint, label) {
    const armed = confirmDeleteKey === deleteKey;
    return (
      <button
        type="button"
        onClick={() => handleDeleteItem(deleteKey, endpoint, label)}
        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
          armed
            ? 'bg-rose-600 text-white'
            : 'border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
        }`}
      >
        <Trash2 className="h-3.5 w-3.5" />
        {armed ? 'Confirm Delete?' : 'Delete'}
      </button>
    );
  }

  async function handleCreateLudoTournament(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/ludo/tournaments', {
        method: 'POST',
        body: {
          title: ludoTitle,
          mode: ludoMode,
          formatType: ludoFormatType,
          maxParticipants: 4,
        },
      });
      setLudoTitle('');
      setNotice('Ludo Tournament created!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateRoom(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/rooms', {
        method: 'POST',
        body: {
          tournamentId: roomTrnId,
          roomName,
          roomCodeId,
          roomPassword,
          mapName: roomMap,
          isReleased: roomReleaseNow,
          assignedUserIds: roomSelectedUserIds,
        },
      });
      setRoomName('');
      setRoomCodeId('');
      setRoomPassword('');
      setRoomSelectedUserIds([]);
      setNotice('Match room saved — visible ONLY to selected players!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveRoomPlayers(roomId) {
    setError('');
    try {
      await apiRequest(`/api/admin/rooms/${roomId}/players`, {
        method: 'PATCH',
        body: {
          assignedUserIds: editRoomUserIds,
        },
      });
      setEditingRoomId(null);
      setNotice('Selected room players updated!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReleaseRoom(roomId, release) {
    setError('');
    try {
      await apiRequest(`/api/admin/rooms/${roomId}/release`, {
        method: 'POST',
        body: { release },
      });
      setNotice(release ? 'Room credentials released to registered players!' : 'Room locked.');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVerifyResult(resultId) {
    setError('');
    try {
      await apiRequest(`/api/admin/results/${resultId}/verify`, {
        method: 'POST',
        body: { approve: true },
      });
      setNotice('Result verified and rankings/points updated!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateBanner(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/banners', {
        method: 'POST',
        body: {
          gameSlug: bnrGame,
          title: bnrTitle,
          subtitle: bnrSub,
          ctaRoute: `/games/${bnrGame}`,
        },
      });
      setBnrTitle('');
      setBnrSub('');
      setNotice('Banner published!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateAnnouncement(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/announcements', {
        method: 'POST',
        body: { title: annTitle, message: annMsg },
      });
      setAnnTitle('');
      setAnnMsg('');
      setNotice('Announcement published!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSendNotification(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/notifications', {
        method: 'POST',
        body: { title: ntfTitle, message: ntfMsg },
      });
      setNtfTitle('');
      setNtfMsg('');
      setNotice('Notification broadcast sent!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleGrantPoints(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/virtual-points', {
        method: 'POST',
        body: { userId: ptsUserId, amount: Number(ptsAmount), reason: ptsReason },
      });
      setNotice('Virtual skill points awarded!');
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  function renderTournamentSection(gameFilter) {
    const filtered = (data?.tournaments || []).filter((t) => t.gameSlug === gameFilter);
    return (
      <div className="space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreateTournament(e);
          }}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
              <Plus className="h-5 w-5 text-blue-600" />
              Create {gameFilter.toUpperCase()} Tournament
            </h2>
            <div className="flex flex-wrap gap-2">
              {gameFilter === 'free-fire' && (
                <>
                  <button
                    type="button"
                    onClick={() => applyClashSquad4v4Preset(400)}
                    className="rounded-lg bg-orange-600 px-3 py-1 text-[11px] font-black text-white hover:bg-orange-700"
                  >
                    CS 4v4 12-Team Cup (₹400)
                  </button>
                  <button
                    type="button"
                    onClick={() => applyClashSquad4v4Preset(0)}
                    className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-black text-white hover:bg-emerald-700"
                  >
                    CS 4v4 12-Team Free (₹0)
                  </button>
                  <button
                    type="button"
                    onClick={applySquadCupPreset}
                    className="rounded-lg bg-amber-100 px-3 py-1 text-[11px] font-black text-amber-800 hover:bg-amber-200"
                  >
                    Full Map 12-Team Preset
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => syncGameSelection(gameFilter)}
                className="text-xs font-bold text-blue-600"
              >
                Load {gameFilter.toUpperCase()} Formats
              </button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Tournament Name
              </label>
              <input
                type="text"
                required
                value={trnName}
                onChange={(e) => {
                  if (trnGame !== gameFilter) syncGameSelection(gameFilter);
                  setTrnName(e.target.value);
                }}
                placeholder="e.g. Bermuda Squad Cup"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Match Format
              </label>
              <select
                value={trnGame === gameFilter ? trnFormat : GAME_FORMATS[gameFilter][0]}
                onChange={(e) => {
                  setTrnGame(gameFilter);
                  setTrnFormat(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                {GAME_FORMATS[gameFilter].map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Max Players (12×4=48)
              </label>
              <input
                type="number"
                min={2}
                value={trnMax}
                onChange={(e) => setTrnMax(e.target.value)}
                placeholder="e.g. 48"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Team Limit (0 = Unlimited)
              </label>
              <input
                type="number"
                min={0}
                value={trnTeamLimit}
                onChange={(e) => setTrnTeamLimit(e.target.value)}
                placeholder="e.g. 12"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Initial Status
              </label>
              <select
                value={trnStatus}
                onChange={(e) => setTrnStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="registration_open">Registration Open</option>
                <option value="upcoming">Upcoming (Form Hidden)</option>
                <option value="registration_closed">Registration Closed</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Entry Fee / Team (₹)
              </label>
              <input
                type="number"
                min={0}
                value={trnEntryFee}
                onChange={(e) => setTrnEntryFee(e.target.value)}
                placeholder="e.g. 400"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                1st Winner Prize (₹)
              </label>
              <input
                type="number"
                min={0}
                value={trnFirstPrize}
                onChange={(e) => setTrnFirstPrize(e.target.value)}
                placeholder="e.g. 2500"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                2nd Winner Prize (₹)
              </label>
              <input
                type="number"
                min={0}
                value={trnSecondPrize}
                onChange={(e) => setTrnSecondPrize(e.target.value)}
                placeholder="e.g. 1500"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Payment UPI ID (for QR)
              </label>
              <input
                type="text"
                value={trnUpiId}
                onChange={(e) => setTrnUpiId(e.target.value)}
                placeholder={cfgUpiId || 'yourname@upi'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                WhatsApp Group Invite Link (Players tap to join after registering)
              </label>
              <input
                type="text"
                value={trnWhatsappUrl}
                onChange={(e) => setTrnWhatsappUrl(e.target.value)}
                placeholder="https://chat.whatsapp.com/..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={trnDesc}
              onChange={(e) => setTrnDesc(e.target.value)}
              placeholder="Description & schedule notes"
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              onClick={() => setTrnGame(gameFilter)}
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700"
            >
              Create
            </button>
          </div>
        </form>

        <div className="space-y-2.5">
          {filtered.map((t) => (
            <div
              key={t.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div>
                <div className="text-xs font-bold text-blue-600">
                  {t.matchFormat} &bull; {t.currentParticipants}/{t.maxParticipants} Registered
                </div>
                <div className="text-sm font-black text-slate-900">{t.name}</div>
                {t.currentParticipants === 0 && t.status !== 'registration_open' && (
                  <div className="mt-0.5 text-[10px] font-semibold text-amber-600">
                    Tip: Set status to &quot;registration open&quot; so players can register.
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={t.status}
                  onChange={(e) => handleUpdateStatus(t.id, e.target.value)}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold"
                >
                  {[
                    'draft',
                    'published',
                    'registration_open',
                    'registration_closed',
                    'upcoming',
                    'ongoing',
                    'completed',
                    'cancelled',
                  ].map((st) => (
                    <option key={st} value={st}>
                      {st.replace('_', ' ')}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setEditingTrn({
                      id: t.id,
                      name: t.name,
                      status: t.status,
                      entryFeeInr: t.entryFeeInr ?? 0,
                      firstPrizeInr: t.firstPrizeInr ?? 2500,
                      secondPrizeInr: t.secondPrizeInr ?? 1500,
                      teamLimit: t.teamLimit ?? 12,
                      playersPerTeam: t.playersPerTeam || 4,
                      maxParticipants: t.maxParticipants || 48,
                      registrationDeadline: t.registrationDeadline
                        ? new Date(
                            new Date(t.registrationDeadline).getTime() -
                              new Date().getTimezoneOffset() * 60000
                          )
                            .toISOString()
                            .slice(0, 16)
                        : '',
                      tieBreakRule: t.tieBreakRule || 'head_to_head',
                    })
                  }
                  className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFixtureTrnId(t.id);
                    setSection('matches');
                  }}
                  className="rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-700 hover:bg-indigo-100"
                >
                  {t.csState?.isClashSquad ? 'CS 4v4 Matches' : 'Slots & Point Table'}
                </button>
                {renderDeleteBtn(`trn-${t.id}`, `/api/admin/tournaments/${t.id}`, t.name)}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 lg:flex-row">
      {/* Mobile Sidebar Toggle */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3 lg:hidden">
        <span className="text-sm font-black text-slate-900">
          Admin: {SIDEBAR_ITEMS.find((i) => i.key === section)?.label}
        </span>
        <button
          type="button"
          onClick={() => setMobileMenu((v) => !v)}
          className="rounded-xl bg-slate-100 p-2 text-slate-700"
        >
          {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Admin Sidebar (18 Sections) */}
      <aside
        className={`w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:block lg:w-64 ${
          mobileMenu ? 'block' : 'hidden'
        }`}
      >
        <div className="mb-2 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-slate-400">
          Admin Control Center
        </div>
        <div className="space-y-1">
          {SIDEBAR_ITEMS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSection(key);
                setMobileMenu(false);
                if (key === 'ff_tournaments') syncGameSelection('free-fire');
                if (key === 'bgmi_tournaments') syncGameSelection('bgmi');
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                section === key
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <div className="min-w-0 flex-1 space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700">
            {notice}
          </div>
        )}

        {section === 'dashboard' && (
          <div className="space-y-5">
            <h1 className="text-xl font-black text-slate-900">
              Platform Overview (Free Fire &bull; BGMI &bull; Ludo)
            </h1>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Total Players', value: data.players.length },
                { label: 'FF / BGMI Tournaments', value: data.tournaments.length },
                { label: 'Ludo Tournaments', value: data.ludoTournaments.length },
                { label: 'Total Registrations', value: data.registrations.length },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="text-xs font-semibold text-slate-500">{kpi.label}</div>
                  <div className="mt-1 text-2xl font-black text-slate-900">{kpi.value}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'players' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-black text-slate-900">Registered Players</h2>
            <div className="mt-3 space-y-2">
              {data.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-black text-slate-900">{p.displayName}</span>{' '}
                    <span className="text-slate-500">(@{p.username})</span>
                    <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-blue-700">
                      {p.role}
                    </span>
                  </div>
                  <div className="font-bold text-slate-700">
                    {p.arenaCoins} Coins &bull; {p.eloRating} ELO
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'games' && (
          <div className="grid gap-4 sm:grid-cols-3">
            {Object.values(data.games || {}).map((g) => (
              <div
                key={g.slug}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="text-base font-black text-slate-900">{g.name}</div>
                <p className="mt-1 text-xs text-slate-500">{g.tagline}</p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {(g.modes || []).map((m) => (
                    <span
                      key={m}
                      className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'ff_tournaments' && renderTournamentSection('free-fire')}
        {section === 'bgmi_tournaments' && renderTournamentSection('bgmi')}

        {section === 'ludo_tournaments' && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateLudoTournament}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-base font-black text-slate-900">
                Create Ludo Tournament (1v1 / 4-Player / Knockout / League)
              </h2>
              <div className="grid gap-3 sm:grid-cols-4">
                <input
                  type="text"
                  required
                  value={ludoTitle}
                  onChange={(e) => setLudoTitle(e.target.value)}
                  placeholder="Ludo Cup Title"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={ludoMode}
                  onChange={(e) => setLudoMode(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="2p">1v1 (2 Players)</option>
                  <option value="4p">4 Players</option>
                </select>
                <select
                  value={ludoFormatType}
                  onChange={(e) => setLudoFormatType(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="knockout">Ludo Knockout Tournament</option>
                  <option value="league">Ludo League Tournament</option>
                </select>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 py-2 text-xs font-black text-white"
                >
                  Create Ludo Cup
                </button>
              </div>
            </form>
            <div className="space-y-2">
              {data.ludoTournaments.map((lt) => (
                <div
                  key={lt.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-xs"
                >
                  <div>
                    <span className="font-black text-slate-900">{lt.title}</span>
                    <span className="ml-2 text-slate-500">
                      ({lt.mode.toUpperCase()} &bull; {lt.formatType || 'knockout'})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to="/games/ludo/tournaments"
                      className="rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white"
                    >
                      Manage Bracket
                    </Link>
                    {renderDeleteBtn(
                      `ludo-${lt.id}`,
                      `/api/admin/ludo-tournaments/${lt.id}`,
                      lt.title
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'registrations' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black text-slate-900">
                Registrations &amp; Payment Verification
              </h2>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-black text-amber-800">
                Pending Approvals:{' '}
                {
                  data.registrations.filter(
                    (r) => r.status === 'pending_payment' || r.status === 'pending_approval'
                  ).length
                }
              </span>
            </div>
            <div className="mt-3 space-y-2.5">
              {data.registrations.length === 0 ? (
                <p className="text-xs text-slate-500">No tournament registrations yet.</p>
              ) : (
                data.registrations.map((r) => (
                  <div
                    key={r.id}
                    className={`flex flex-col justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:flex-row sm:items-center ${
                      r.status === 'pending_payment' || r.status === 'pending_approval'
                        ? 'border-amber-300 bg-amber-50/70'
                        : r.status === 'cancelled'
                          ? 'border-rose-200 bg-rose-50/50'
                          : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-black uppercase text-blue-700">
                          {r.gameSlug}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                            r.status === 'pending_payment' || r.status === 'pending_approval'
                              ? 'bg-amber-200 text-amber-900'
                              : r.status === 'cancelled'
                                ? 'bg-rose-200 text-rose-800'
                                : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {r.status === 'pending_payment'
                            ? 'PENDING PAYMENT'
                            : r.status === 'pending_approval'
                              ? 'PENDING APPROVAL'
                              : r.status === 'cancelled'
                                ? 'REJECTED'
                                : 'APPROVED'}
                        </span>
                        <strong>{r.player?.displayName || r.userId}</strong> &bull; {r.tournamentName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-600">
                        IGN: {r.inGameName} ({r.inGameId})
                        {r.team ? ` • Squad: ${r.team.teamName} (${r.team.members?.length || 1} players)` : ''}
                      </div>
                      {Number(r.paymentAmountInr || 0) > 0 && (
                        <div className="font-mono text-[11px] font-bold text-slate-800">
                          Entry Fee: ₹{r.paymentAmountInr} &bull; UTR / Ref: {r.paymentRef || '—'}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      {(r.status === 'pending_payment' || r.status === 'pending_approval') && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleVerifyPayment(r.id, true)}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-black text-white hover:bg-emerald-700"
                          >
                            {r.status === 'pending_payment' ? 'Approve Payment' : 'Approve Team'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyPayment(r.id, false)}
                            className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {renderDeleteBtn(
                        `reg-${r.id}`,
                        `/api/admin/registrations/${r.id}`,
                        `Registration (${r.inGameName})`
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {section === 'matches' && (() => {
          const activeTrn =
            data.tournaments.find((t) => t.id === fixtureTrnId) || data.tournaments[0] || null;
          const standings = activeTrn?.standings || [];
          const fixtures = activeTrn?.fixtures || [];
          const entries = activeTrn?.matchEntries || [];
          const competitors = standings.map((s) => ({
            id: s.competitorKey,
            label: `Slot #${s.slotNumber} • ${s.name} (${s.captainName})`,
          }));
          const effectiveCompId = competitors.some((c) => c.id === ptCompetitorId)
            ? ptCompetitorId
            : competitors[0]?.id || '';

          return (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-black text-slate-900">
                  Team Slots, League / VS Fixtures &amp; Live Point Table Manager
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Select a tournament to download its 12-Team Slot Banner PNG, generate Full-Map
                  League Matches or Team-vs-Team Brackets, record Match 1/2/3 points, and advance
                  Top teams to Knockout Finals.
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select
                    value={activeTrn?.id || ''}
                    onChange={(e) => setFixtureTrnId(e.target.value)}
                    className="min-w-[240px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold"
                  >
                    {data.tournaments.length === 0 ? (
                      <option value="">No tournaments created yet</option>
                    ) : (
                      data.tournaments.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.gameSlug.toUpperCase()} • {t.matchFormat})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {activeTrn && !activeTrn.csState?.isClashSquad && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleGenerateFixtures('league_full_map')}
                      className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-black text-white hover:bg-blue-700"
                    >
                      + Generate 3 Full-Map League Matches (Bermuda/Purgatory/Kalahari)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateFixtures('team_vs_team')}
                      className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-black text-white hover:bg-indigo-700"
                    >
                      + Generate Next 4v4 League Round (Rotated VS Pairs)
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1">
                      <span className="text-[11px] font-bold text-amber-900">Top</span>
                      <input
                        type="number"
                        min={2}
                        max={24}
                        value={topKnockoutCount}
                        onChange={(e) => setTopKnockoutCount(e.target.value)}
                        className="w-12 rounded-lg border border-amber-300 bg-white px-2 py-1 text-center text-xs font-black"
                      />
                      <button
                        type="button"
                        onClick={() => handleGenerateFixtures('knockout_top', 'full_map')}
                        className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-black text-white hover:bg-amber-700"
                      >
                        Full-Map Grand Final
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGenerateFixtures('knockout_top', 'vs')}
                        className="rounded-lg bg-purple-600 px-3 py-1 text-xs font-black text-white hover:bg-purple-700"
                      >
                        4v4 VS Knockouts (#1 vs #4)
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {activeTrn?.csState?.isClashSquad && (
                <div className="rounded-2xl bg-slate-950 p-3 sm:p-5">
                  <FreeFireClashSquadPanel
                    tournament={activeTrn}
                    isAdmin={true}
                    onUpdated={loadAdmin}
                  />
                </div>
              )}

              {activeTrn && !activeTrn.csState?.isClashSquad && <TeamRosterBanner tournament={activeTrn} />}

              {activeTrn && !activeTrn.csState?.isClashSquad && (
                <form
                  onSubmit={(e) => {
                    if (!ptCompetitorId && effectiveCompId) {
                      e.preventDefault();
                      apiRequest(`/api/admin/tournaments/${activeTrn.id}/point-entry`, {
                        method: 'POST',
                        body: {
                          matchLabel: ptMatchLabel,
                          competitorId: effectiveCompId,
                          placement: Number(ptPlacement),
                          kills: Number(ptKills),
                        },
                      })
                        .then(() => {
                          setNotice(`Point Table updated for ${ptMatchLabel}!`);
                          return loadAdmin();
                        })
                        .catch((err) => setError(err.message));
                      return;
                    }
                    handleRecordPointEntry(e);
                  }}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm text-xs"
                >
                  <h3 className="text-sm font-black text-slate-900">
                    Record Match Score into Multi-Match Point Table
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-slate-500">
                        Match Stage
                      </label>
                      <input
                        type="text"
                        value={ptMatchLabel}
                        onChange={(e) => setPtMatchLabel(e.target.value)}
                        placeholder="League Match 1 (Bermuda)"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-slate-500">
                        Select Team / Player
                      </label>
                      <select
                        value={effectiveCompId}
                        onChange={(e) => setPtCompetitorId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                      >
                        {competitors.length === 0 ? (
                          <option value="">No registered teams yet</option>
                        ) : (
                          competitors.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-slate-500">
                        Match Rank / Placement (#1..#12)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={ptPlacement}
                        onChange={(e) => setPtPlacement(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-slate-500">
                        Team Kills
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={ptKills}
                        onChange={(e) => setPtKills(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {['League Match 1 (Bermuda)', 'League Match 2 (Purgatory)', 'League Match 3 (Kalahari)', 'Grand Final Knockout'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setPtMatchLabel(preset)}
                        className={`rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                          ptMatchLabel === preset
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    <button
                      type="submit"
                      disabled={competitors.length === 0}
                      className="ml-auto rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
                    >
                      Save Match Score to Point Table
                    </button>
                  </div>

                  {/* Quick All-Teams Bulk Score Grid */}
                  {standings.length > 1 && (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-black text-slate-800">
                          Or Enter All {standings.length} Teams Together for &quot;{ptMatchLabel}&quot;
                        </span>
                        <button
                          type="button"
                          onClick={() => handleBulkSaveScores(activeTrn)}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-black text-white hover:bg-blue-700"
                        >
                          Save All Entered Scores (1 Tap)
                        </button>
                      </div>
                      <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                        {standings.map((row) => {
                          const cur = bulkScores[row.competitorKey] || {};
                          return (
                            <div
                              key={row.competitorKey}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                            >
                              <span className="truncate text-[11px] font-bold text-slate-800">
                                #{row.slotNumber} {row.name}
                              </span>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min={1}
                                  placeholder="Rank"
                                  value={cur.placement ?? ''}
                                  onChange={(e) =>
                                    setBulkScores((prev) => ({
                                      ...prev,
                                      [row.competitorKey]: {
                                        ...prev[row.competitorKey],
                                        placement: e.target.value,
                                      },
                                    }))
                                  }
                                  className="w-14 rounded border border-slate-300 px-1.5 py-1 text-center text-[11px] font-bold"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  placeholder="Kills"
                                  value={cur.kills ?? ''}
                                  onChange={(e) =>
                                    setBulkScores((prev) => ({
                                      ...prev,
                                      [row.competitorKey]: {
                                        ...prev[row.competitorKey],
                                        kills: e.target.value,
                                      },
                                    }))
                                  }
                                  className="w-14 rounded border border-slate-300 px-1.5 py-1 text-center text-[11px] font-bold"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </form>
              )}

              {/* Live Calculated Standings */}
              {activeTrn && !activeTrn.csState?.isClashSquad && standings.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-black text-slate-900">
                    Live Point Table Standings ({activeTrn.name})
                  </h3>
                  <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-900 text-white">
                        <tr>
                          <th className="px-3 py-2">Rank</th>
                          <th className="px-3 py-2">Slot &amp; Team</th>
                          <th className="px-3 py-2 text-center">Matches</th>
                          <th className="px-3 py-2 text-center">Booyah</th>
                          <th className="px-3 py-2 text-center">Kills</th>
                          <th className="px-3 py-2 text-right">Total Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {standings.map((row) => (
                          <tr
                            key={row.competitorKey}
                            className={row.qualified ? 'bg-emerald-50/70' : ''}
                          >
                            <td className="px-3 py-2 font-black text-blue-700">#{row.rank}</td>
                            <td className="px-3 py-2">
                              <span className="font-black text-slate-900">{row.name}</span>{' '}
                              <span className="text-[10px] text-slate-500">
                                (Slot #{row.slotNumber})
                              </span>
                              {row.qualified && (
                                <span className="ml-1.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                                  TOP {activeTrn.knockoutTopCount || 6}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-center font-bold">{row.matchesPlayed}</td>
                            <td className="px-3 py-2 text-center font-bold text-amber-600">
                              {row.booyahs}
                            </td>
                            <td className="px-3 py-2 text-center font-bold">{row.kills}</td>
                            <td className="px-3 py-2 text-right font-black">{row.totalPoints}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {entries.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      <div className="text-[11px] font-black uppercase text-slate-500">
                        Recorded Match Score Entries
                      </div>
                      {entries.map((e) => (
                        <div
                          key={e.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                        >
                          <span>
                            <strong>{e.matchLabel}</strong> &bull; {e.competitorName} &bull; Rank #
                            {e.placement} &bull; {e.kills} Kills &bull;{' '}
                            <strong className="text-blue-700">{e.totalPoints} pts</strong>
                          </span>
                          {renderDeleteBtn(
                            `pt_${e.id}`,
                            `/api/admin/tournaments/${activeTrn.id}/point-entry/${e.id}`,
                            `${e.matchLabel} score`
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Fixtures List (VS Winner Selector + Delete) */}
              {activeTrn && !activeTrn.csState?.isClashSquad && fixtures.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-black text-slate-900">
                    Generated League &amp; VS Fixtures ({fixtures.length})
                  </h3>
                  <div className="mt-3 space-y-2.5">
                    {fixtures.map((fx) => (
                      <div
                        key={fx.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-black text-slate-900">
                            Match #{fx.matchNumber} &bull; {fx.roundLabel}
                          </span>
                          {renderDeleteBtn(
                            `fix_${fx.id}`,
                            `/api/admin/tournaments/${activeTrn.id}/fixtures/${fx.id}`,
                            `Match #${fx.matchNumber}`
                          )}
                        </div>
                        {fx.mode === 'team_vs_team' ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleSetFixtureWinner(fx.id, fx.teamA.id)}
                              className={`rounded-lg px-3 py-1.5 font-bold ${
                                fx.winnerId === fx.teamA.id
                                  ? 'bg-emerald-600 text-white'
                                  : 'border border-slate-300 bg-white text-slate-800 hover:bg-emerald-50'
                              }`}
                            >
                              {fx.winnerId === fx.teamA.id ? '✓ Winner: ' : 'Set Winner: '}
                              {fx.teamA.name}
                            </button>
                            <span className="font-black text-slate-400">VS</span>
                            {fx.teamB ? (
                              <button
                                type="button"
                                onClick={() => handleSetFixtureWinner(fx.id, fx.teamB.id)}
                                className={`rounded-lg px-3 py-1.5 font-bold ${
                                  fx.winnerId === fx.teamB.id
                                    ? 'bg-emerald-600 text-white'
                                    : 'border border-slate-300 bg-white text-slate-800 hover:bg-emerald-50'
                                }`}
                              >
                                {fx.winnerId === fx.teamB.id ? '✓ Winner: ' : 'Set Winner: '}
                                {fx.teamB.name}
                              </button>
                            ) : (
                              <span className="rounded bg-emerald-100 px-2 py-1 font-bold text-emerald-700">
                                BYE
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => jumpToCreateFixtureRoom(activeTrn, fx)}
                              className="ml-auto rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-black text-white hover:bg-blue-700"
                            >
                              Create 4v4 Room for This Match
                            </button>
                          </div>
                        ) : (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {(fx.participants || []).map((p) => (
                              <span
                                key={p.competitorKey}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold"
                              >
                                Slot #{p.slotNumber}: {p.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {section === 'rooms' && (() => {
          function buildCandidates(tournamentId, searchQuery) {
            const regs = data.registrations.filter(
              (r) => r.tournamentId === tournamentId && r.status !== 'cancelled'
            );
            const regUserIds = new Set(regs.map((r) => r.userId));
            const merged = [
              ...regs.map((r) => ({
                userId: r.userId,
                primaryName: r.inGameName || r.player?.displayName || r.userId,
                subText: `@${r.player?.username || 'player'} • UID: ${r.inGameId}`,
                isRegistered: true,
              })),
              ...(data.players || [])
                .filter((u) => !regUserIds.has(u.id))
                .map((u) => ({
                  userId: u.id,
                  primaryName: u.displayName || u.username,
                  subText: `@${u.username} • Account User (Auto-Register on Select)`,
                  isRegistered: false,
                })),
            ];
            const q = String(searchQuery || '').trim().toLowerCase();
            if (!q) return { regs, list: merged };
            return {
              regs,
              list: merged.filter(
                (item) =>
                  item.primaryName.toLowerCase().includes(q) ||
                  item.subText.toLowerCase().includes(q)
              ),
            };
          }

          const { regs: activeRegs, list: candidatePlayers } = buildCandidates(
            roomTrnId,
            roomPlayerSearch
          );

          function toggleRoomPlayer(uid) {
            setRoomSelectedUserIds((prev) =>
              prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
            );
          }

          return (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateRoom}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <h2 className="text-base font-black text-slate-900">
                  Assign Custom Room ID &amp; Password (Free Fire / BGMI)
                </h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                      Select Tournament
                    </label>
                    <select
                      required
                      value={roomTrnId}
                      onChange={(e) => {
                        setRoomTrnId(e.target.value);
                        setRoomSelectedUserIds([]);
                      }}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    >
                      {data.tournaments.length === 0 ? (
                        <option value="">No tournaments created yet</option>
                      ) : (
                        data.tournaments.map((t) => (
                          <option key={t.id} value={t.id}>
                            [{t.gameSlug.toUpperCase()}] {t.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                      Room Name
                    </label>
                    <input
                      type="text"
                      required
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="e.g. Lobby #1"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600">Map</label>
                    <input
                      type="text"
                      value={roomMap}
                      onChange={(e) => setRoomMap(e.target.value)}
                      placeholder="Bermuda / Erangel"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                      Game Room ID
                    </label>
                    <input
                      type="text"
                      required
                      value={roomCodeId}
                      onChange={(e) => setRoomCodeId(e.target.value)}
                      placeholder="e.g. 12345678"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                      Game Room Password
                    </label>
                    <input
                      type="text"
                      required
                      value={roomPassword}
                      onChange={(e) => setRoomPassword(e.target.value)}
                      placeholder="Room Password"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <label className="flex items-center gap-2 pt-4 text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={roomReleaseNow}
                      onChange={(e) => setRoomReleaseNow(e.target.checked)}
                    />
                    Release immediately to chosen players
                  </label>
                </div>

                {/* Strict Admin-Selected Players Access */}
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-slate-900">
                        Choose Players Who Can View ID &amp; Password ({roomSelectedUserIds.length} Selected)
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Room ID &amp; Password stays strictly hidden from everyone else (registered or logged-in) unless checked here.
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={roomPlayerSearch}
                        onChange={(e) => setRoomPlayerSearch(e.target.value)}
                        placeholder="Search player name / @username / UID..."
                        className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setRoomSelectedUserIds(activeRegs.map((c) => c.userId))
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Select Registered ({activeRegs.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRoomSelectedUserIds(
                            (activeRegs.length > 0 ? activeRegs : candidatePlayers)
                              .slice(0, 12)
                              .map((c) => c.userId)
                          )
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                      >
                        First 12
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRoomSelectedUserIds(
                            activeRegs.filter((c) => c.status === 'registered').map((c) => c.userId)
                          )
                        }
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                      >
                        Approved Only ({activeRegs.filter((c) => c.status === 'registered').length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const trnObj = data.tournaments.find((t) => t.id === roomTrnId);
                          const qualIds = (trnObj?.standings || [])
                            .filter((s) => s.qualified && s.userId)
                            .map((s) => s.userId);
                          if (qualIds.length > 0) setRoomSelectedUserIds(qualIds);
                        }}
                        className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                      >
                        Top Qualified
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoomSelectedUserIds([])}
                        className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                      >
                        Clear
                      </button>
                    </div>

                    {candidatePlayers.length === 0 ? (
                      <p className="rounded-lg bg-white p-2.5 text-[11px] text-slate-500">
                        No matching players found.
                      </p>
                    ) : (
                      <div className="grid max-h-52 gap-1.5 overflow-y-auto sm:grid-cols-2">
                        {candidatePlayers.map((cand) => {
                          const checked = roomSelectedUserIds.includes(cand.userId);
                          return (
                            <label
                              key={cand.userId}
                              className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                                checked
                                  ? 'border-blue-500 bg-blue-50'
                                  : 'border-slate-200 bg-white'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleRoomPlayer(cand.userId)}
                                  className="accent-blue-600"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 font-bold text-slate-900">
                                    <span className="truncate">{cand.primaryName}</span>
                                    <span
                                      className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-black ${
                                        cand.isRegistered
                                          ? 'bg-emerald-100 text-emerald-700'
                                          : 'bg-slate-100 text-slate-600'
                                      }`}
                                    >
                                      {cand.isRegistered ? 'REGISTERED' : 'USER'}
                                    </span>
                                  </div>
                                  <div className="truncate text-[10px] text-slate-500">
                                    {cand.subText}
                                  </div>
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!roomTrnId}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-black text-white disabled:opacity-40"
                >
                  Create Match Room
                </button>
              </form>

              <div className="space-y-2.5">
                {data.rooms.map((rm) => {
                  const { regs: roomRegs, list: editCandidates } = buildCandidates(
                    rm.tournamentId,
                    ''
                  );
                  const isEditing = editingRoomId === rm.id;

                  return (
                    <div
                      key={rm.id}
                      className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-black text-slate-900">
                            [{rm.gameSlug.toUpperCase()}] {rm.roomName} ({rm.mapName})
                          </div>
                          <div className="font-mono text-slate-600">
                            ID: {rm.roomCodeId} &bull; PASS: {rm.roomPassword}
                          </div>
                          <div className="mt-1 text-[11px] font-bold text-blue-700">
                            Strict Selected-Only: {rm.assignedUserIds?.length || 0} / {roomRegs.length} players allowed (Hidden from others)
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingRoomId(null);
                              } else {
                                setEditingRoomId(rm.id);
                                setEditRoomUserIds(rm.assignedUserIds || []);
                              }
                            }}
                            className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-bold text-blue-700"
                          >
                            {isEditing ? 'Cancel Edit' : 'Edit Selected Players'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReleaseRoom(rm.id, !rm.isReleased)}
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold text-white ${
                              rm.isReleased ? 'bg-slate-600' : 'bg-emerald-600'
                            }`}
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            {rm.isReleased ? 'Lock Room' : 'Release Now'}
                          </button>
                          {renderDeleteBtn(
                            `rm-${rm.id}`,
                            `/api/admin/rooms/${rm.id}`,
                            rm.roomName
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-black text-slate-800">
                              Selected Players ({editRoomUserIds.length}) — Hidden from all others
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSaveRoomPlayers(rm.id)}
                              className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-black text-white"
                            >
                              Save Selected Players
                            </button>
                          </div>

                          <div className="grid max-h-48 gap-1.5 overflow-y-auto sm:grid-cols-2">
                            {editCandidates.map((cand) => {
                              const checked = editRoomUserIds.includes(cand.userId);
                              return (
                                <label
                                  key={cand.userId}
                                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                                    checked
                                      ? 'border-blue-500 bg-blue-50'
                                      : 'border-slate-200 bg-white'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setEditRoomUserIds((prev) =>
                                        prev.includes(cand.userId)
                                          ? prev.filter((id) => id !== cand.userId)
                                          : [...prev, cand.userId]
                                      )
                                    }
                                    className="accent-blue-600"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1 font-bold text-slate-800">
                                      <span className="truncate">{cand.primaryName}</span>
                                      <span
                                        className={`rounded px-1 text-[9px] font-black ${
                                          cand.isRegistered
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {cand.isRegistered ? 'REG' : 'USER'}
                                      </span>
                                    </div>
                                    <div className="truncate text-[10px] text-slate-500">
                                      {cand.subText}
                                    </div>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {section === 'ludo_monitor' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-black text-slate-900">Live Ludo Match Monitoring</h2>
            <div className="mt-3 space-y-2">
              {data.ludoMatches.length === 0 ? (
                <p className="text-xs text-slate-500">No Ludo matches recorded yet.</p>
              ) : (
                data.ludoMatches.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-black text-slate-900">
                        {m.mode.toUpperCase()} ({m.status})
                      </span>{' '}
                      &bull; Turn #{m.turnNumber} &bull;{' '}
                      {m.players.map((p) => p.displayName).join(' vs ')}
                    </div>
                    <Link
                      to={`/games/ludo/play/${m.id}`}
                      className="rounded-lg bg-blue-600 px-3 py-1 font-bold text-white"
                    >
                      Monitor Board
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {section === 'results' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-black text-slate-900">
              Match Results &amp; Admin Verification
            </h2>
            <div className="mt-3 space-y-2">
              {data.results.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs"
                >
                  <div>
                    <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-black uppercase text-blue-700">
                      {r.gameSlug}
                    </span>{' '}
                    <strong>{r.player?.displayName || r.userId}</strong> &bull; {r.tournamentName}{' '}
                    &bull; #{r.placement} ({r.kills} Kills = {r.totalPoints} pts)
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {r.verified ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2.5 py-1 font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleVerifyResult(r.id)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-black text-white hover:bg-emerald-700"
                      >
                        Verify &amp; Publish
                      </button>
                    )}
                    {renderDeleteBtn(
                      `res-${r.id}`,
                      `/api/admin/results/${r.id}`,
                      'Match Result'
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'leaderboards' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-black text-slate-900">Overall Arena Leaderboard</h2>
            <div className="mt-3 space-y-2">
              {leaderboard.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5 text-xs"
                >
                  <span>
                    <strong>#{row.rank}</strong> {row.displayName} ({row.wins} Wins)
                  </span>
                  <span className="font-black text-blue-700">{row.totalPoints} pts</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'banners' && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateBanner}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-base font-black text-slate-900">Publish Promotional Banner</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  value={bnrGame}
                  onChange={(e) => setBnrGame(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="free-fire">Free Fire</option>
                  <option value="bgmi">BGMI</option>
                  <option value="ludo">Ludo</option>
                </select>
                <input
                  type="text"
                  required
                  value={bnrTitle}
                  onChange={(e) => setBnrTitle(e.target.value)}
                  placeholder="Banner Title"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={bnrSub}
                  onChange={(e) => setBnrSub(e.target.value)}
                  placeholder="Banner Subtitle"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white"
              >
                Add Banner
              </button>
            </form>
            <div className="space-y-2">
              {(data.banners || []).map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs"
                >
                  <div>
                    <div className="font-black text-slate-900">
                      [{b.gameSlug?.toUpperCase()}] {b.title}
                    </div>
                    <div className="text-slate-500">{b.subtitle}</div>
                  </div>
                  {renderDeleteBtn(`bnr-${b.id}`, `/api/admin/banners/${b.id}`, b.title)}
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'announcements' && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateAnnouncement}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-base font-black text-slate-900">Publish Platform Announcement</h2>
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement Headline"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={annMsg}
                onChange={(e) => setAnnMsg(e.target.value)}
                placeholder="Announcement Details"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white"
              >
                Publish Announcement
              </button>
            </form>
            <div className="space-y-2">
              {(data.announcements || []).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs"
                >
                  <div>
                    <div className="font-black text-slate-900">{a.title}</div>
                    <div className="text-slate-500">{a.message}</div>
                  </div>
                  {renderDeleteBtn(`ann-${a.id}`, `/api/admin/announcements/${a.id}`, a.title)}
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'notifications' && (
          <form
            onSubmit={handleSendNotification}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-base font-black text-slate-900">Broadcast Player Notification</h2>
            <input
              type="text"
              required
              value={ntfTitle}
              onChange={(e) => setNtfTitle(e.target.value)}
              placeholder="Notification Title"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={ntfMsg}
              onChange={(e) => setNtfMsg(e.target.value)}
              placeholder="Message"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white"
            >
              Send Broadcast
            </button>
          </form>
        )}

        {section === 'virtual_points' && (
          <form
            onSubmit={handleGrantPoints}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-base font-black text-slate-900">
              Grant Non-Redeemable Virtual Skill Points
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={ptsUserId}
                onChange={(e) => setPtsUserId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                {data.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName} (@{p.username})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={5000}
                value={ptsAmount}
                onChange={(e) => setPtsAmount(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={ptsReason}
                onChange={(e) => setPtsReason(e.target.value)}
                placeholder="Reason"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-black text-white"
            >
              Grant Skill Points
            </button>
          </form>
        )}

        {section === 'support_tickets' && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-black text-slate-900">
              Helpline &amp; Player Support Tickets ({(data.supportTickets || []).length})
            </h2>
            {(data.supportTickets || []).length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                No support tickets yet. Requests submitted on /contact appear here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.supportTickets.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-black text-slate-900">{t.name}</span>{' '}
                        <span className="text-slate-500">&bull; {t.contact}</span>
                        <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          {t.category}
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                          t.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <div className="mt-1.5 font-bold text-slate-800">{t.subject}</div>
                    <div className="mt-1 text-slate-600">{t.message}</div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {t.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateTicket(t.id, 'resolved')}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white"
                        >
                          Mark Resolved
                        </button>
                      )}
                      {renderDeleteBtn(
                        `tkt_${t.id}`,
                        `/api/admin/support-tickets/${t.id}`,
                        `Ticket from ${t.name}`
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === 'settings' && (
          <div className="space-y-4">
            <form
              onSubmit={handleSaveSiteSettings}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm text-xs"
            >
              <h2 className="text-base font-black text-slate-900">
                Uptodown Store, Privacy Policy &amp; Helpline Contact Settings
              </h2>
              <p className="text-slate-500">
                These details are shown publicly on{' '}
                <a href="/privacy-policy" target="_blank" rel="noreferrer" className="font-bold text-blue-600 underline">
                  /privacy-policy
                </a>
                ,{' '}
                <a href="/terms" target="_blank" rel="noreferrer" className="font-bold text-blue-600 underline">
                  /terms
                </a>
                , and{' '}
                <a href="/contact" target="_blank" rel="noreferrer" className="font-bold text-blue-600 underline">
                  /contact
                </a>
                . Update your custom Support Email or Helpline Number here anytime without rebuilding the APK.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Developer / Publisher Name
                  </label>
                  <input
                    type="text"
                    value={sitePublisher}
                    onChange={(e) => setSitePublisher(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Official Support Email (For Uptodown &amp; Privacy Policy)
                  </label>
                  <input
                    type="email"
                    value={siteEmail}
                    onChange={(e) => setSiteEmail(e.target.value)}
                    placeholder="yourgmail@gmail.com"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Helpline Phone Number
                  </label>
                  <input
                    type="text"
                    value={sitePhone}
                    onChange={(e) => setSitePhone(e.target.value)}
                    placeholder="+91 9827375875"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    WhatsApp Number (Country code + digits, e.g. 919827375875)
                  </label>
                  <input
                    type="text"
                    value={siteWhatsapp}
                    onChange={(e) => setSiteWhatsapp(e.target.value)}
                    placeholder="919827375875"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Official WhatsApp Group Invite Link (Shown to Registered Teams)
                </label>
                <input
                  type="text"
                  value={siteDefaultWaGroup}
                  onChange={(e) => setSiteDefaultWaGroup(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Support Hours
                </label>
                <input
                  type="text"
                  value={siteHours}
                  onChange={(e) => setSiteHours(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-black text-white"
              >
                Save Helpline &amp; Policy Info
              </button>
            </form>

            <form
              onSubmit={handleSavePaymentSettings}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm text-xs"
            >
              <h2 className="text-base font-black text-slate-900">
                UPI QR Code Payment Settings
              </h2>
              <p className="text-slate-500">
                Set your UPI ID (e.g. <code>yourname@okicici</code> or <code>9876543210@ybl</code>) or custom QR image URL. Whenever you open a paid tournament (like ₹400 Free Fire Squad Cup), players automatically see this QR code and submit UTR proof for your approval.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Admin UPI ID
                  </label>
                  <input
                    type="text"
                    value={cfgUpiId}
                    onChange={(e) => setCfgUpiId(e.target.value)}
                    placeholder="yourname@upi"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Receiver / Display Name
                  </label>
                  <input
                    type="text"
                    value={cfgMerchant}
                    onChange={(e) => setCfgMerchant(e.target.value)}
                    placeholder="ESPORTS ARENA"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Optional Custom QR Image URL
                  </label>
                  <input
                    type="text"
                    value={cfgQrUrl}
                    onChange={(e) => setCfgQrUrl(e.target.value)}
                    placeholder="Leave empty for auto-generated UPI QR"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white"
              >
                Save UPI Settings
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm text-xs space-y-2">
              <h2 className="text-base font-black text-slate-900">Platform Settings &amp; Policy</h2>
              <p className="text-slate-600">
                &bull; <strong>Fair Play Policy:</strong> Server-authoritative Ludo dice rolls (CSPRNG)
                &amp; strict Admin-selected room credentials.
              </p>
              <p className="text-slate-600">
                &bull; <strong>Tournament Payment Verification:</strong> Team entry fees submitted via UPI UTR require explicit Admin approval before confirmation.
              </p>
            </div>
          </div>
        )}

        {section === 'logs' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-black text-slate-900">Admin Audit Logs</h2>
            <div className="mt-3 space-y-1.5">
              {data.adminLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                >
                  <span>
                    <strong className="text-blue-700">{log.action}</strong> &bull; {log.entityType}{' '}
                    ({log.entityId})
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {editingTrn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEditTournament}
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-black text-slate-900">Edit Tournament Details</h3>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Tournament Name</label>
              <input
                type="text"
                required
                value={editingTrn.name}
                onChange={(e) => setEditingTrn({ ...editingTrn, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">Status</label>
                <select
                  value={editingTrn.status}
                  onChange={(e) => setEditingTrn({ ...editingTrn, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  {[
                    'draft',
                    'published',
                    'registration_open',
                    'registration_closed',
                    'upcoming',
                    'ongoing',
                    'completed',
                    'cancelled',
                  ].map((st) => (
                    <option key={st} value={st}>
                      {st.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">Max Teams (0 = Solo/Open)</label>
                <input
                  type="number"
                  min={0}
                  value={editingTrn.teamLimit}
                  onChange={(e) => setEditingTrn({ ...editingTrn, teamLimit: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Registration Deadline
                </label>
                <input
                  type="datetime-local"
                  value={editingTrn.registrationDeadline || ''}
                  onChange={(e) =>
                    setEditingTrn({ ...editingTrn, registrationDeadline: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">Entry Fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={editingTrn.entryFeeInr}
                  onChange={(e) => setEditingTrn({ ...editingTrn, entryFeeInr: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">1st Prize (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={editingTrn.firstPrizeInr}
                  onChange={(e) => setEditingTrn({ ...editingTrn, firstPrizeInr: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">2nd Prize (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={editingTrn.secondPrizeInr}
                  onChange={(e) => setEditingTrn({ ...editingTrn, secondPrizeInr: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">Tie-Break Rule</label>
                <select
                  value={editingTrn.tieBreakRule || 'head_to_head'}
                  onChange={(e) => setEditingTrn({ ...editingTrn, tieBreakRule: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="head_to_head">Head-to-Head</option>
                  <option value="slot_order">Seed Slot Order</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTrn(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-black text-white"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
