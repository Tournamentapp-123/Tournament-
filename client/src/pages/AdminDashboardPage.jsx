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
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { GAME_FORMATS } from '../lib/formats.js';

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

  // Create Tournament form
  const [trnGame, setTrnGame] = useState('free-fire');
  const [trnName, setTrnName] = useState('');
  const [trnFormat, setTrnFormat] = useState('Full Map Solo');
  const [trnMax, setTrnMax] = useState(48);
  const [trnReward, setTrnReward] = useState(250);
  const [trnDesc, setTrnDesc] = useState('');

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
  const [roomAssignmentMode, setRoomAssignmentMode] = useState('selected');
  const [roomSelectedUserIds, setRoomSelectedUserIds] = useState([]);
  const [roomPlayerSearch, setRoomPlayerSearch] = useState('');
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [editRoomMode, setEditRoomMode] = useState('selected');
  const [editRoomUserIds, setEditRoomUserIds] = useState([]);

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
      if (!ptsUserId && adm.players?.[0]) setPtsUserId(adm.players[0].id);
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
          description: trnDesc,
          status: 'registration_open',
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
          assignmentMode: roomAssignmentMode,
          assignedUserIds: roomAssignmentMode === 'selected' ? roomSelectedUserIds : [],
        },
      });
      setRoomName('');
      setRoomCodeId('');
      setRoomPassword('');
      setRoomSelectedUserIds([]);
      setNotice('Match room saved with selected player access!');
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
          assignmentMode: editRoomMode,
          assignedUserIds: editRoomMode === 'selected' ? editRoomUserIds : [],
        },
      });
      setEditingRoomId(null);
      setNotice('Room player selection updated!');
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
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
              <Plus className="h-5 w-5 text-blue-600" />
              Create {gameFilter.toUpperCase()} Tournament
            </h2>
            <button
              type="button"
              onClick={() => syncGameSelection(gameFilter)}
              className="text-xs font-bold text-blue-600"
            >
              Load {gameFilter.toUpperCase()} Formats
            </button>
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
                placeholder="e.g. Bermuda Solo Cup"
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
                Max Players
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
                Winner Reward Coins
              </label>
              <input
                type="number"
                min={0}
                value={trnReward}
                onChange={(e) => setTrnReward(e.target.value)}
                placeholder="e.g. 250"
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
                  <Link
                    to="/games/ludo/tournaments"
                    className="rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white"
                  >
                    Manage Bracket
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'registrations' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-black text-slate-900">All Tournament Registrations</h2>
            <div className="mt-3 space-y-2">
              {data.registrations.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-black uppercase text-blue-700">
                      {r.gameSlug}
                    </span>{' '}
                    <strong>{r.player?.displayName || r.userId}</strong> &bull; {r.tournamentName}
                  </div>
                  <span className="font-mono text-slate-600">
                    IGN: {r.inGameName} ({r.inGameId})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'matches' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-black text-slate-900">Scheduled &amp; Active Matches</h2>
            <div className="mt-3 space-y-2">
              {data.tournaments.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5 text-xs"
                >
                  <div>
                    <strong className="text-slate-900">{t.name}</strong> ({t.gameSlug})
                  </div>
                  <span className="font-bold text-slate-600">
                    {t.startDate} {t.startTime} &bull; {t.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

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

                {/* Choose Registered or Website Players Who Can View ID & Password */}
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-slate-900">
                        Who Can View Room ID &amp; Password?
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Select specific registered players or search any user account (auto-registers selected users).
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRoomAssignmentMode('selected')}
                        className={`rounded-lg px-3 py-1 text-[11px] font-black transition ${
                          roomAssignmentMode === 'selected'
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        Only Selected ({roomSelectedUserIds.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoomAssignmentMode('all')}
                        className={`rounded-lg px-3 py-1 text-[11px] font-black transition ${
                          roomAssignmentMode === 'all'
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        All Registered ({activeRegs.length})
                      </button>
                    </div>
                  </div>

                  {roomAssignmentMode === 'selected' ? (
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
                            setRoomSelectedUserIds(candidatePlayers.map((c) => c.userId))
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                        >
                          Select All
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
                              (activeRegs.length > 0 ? activeRegs : candidatePlayers)
                                .slice(0, 24)
                                .map((c) => c.userId)
                            )
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                        >
                          First 24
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
                  ) : (
                    <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                      <div className="font-black">
                        All Registered Mode ({activeRegs.length} players currently registered)
                      </div>
                      <p className="mt-0.5 text-[11px] text-emerald-700">
                        {activeRegs.length > 0
                          ? `Every registered player (${activeRegs
                              .map((r) => r.inGameName || r.player?.displayName)
                              .join(', ')}) will see Room ID & Password.`
                          : 'No players have joined this tournament yet. Open registration or switch to "Only Selected" to pick specific user accounts.'}
                      </p>
                    </div>
                  )}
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
                  const mode =
                    rm.assignmentMode || (rm.assignedUserIds?.length > 0 ? 'selected' : 'all');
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
                            {mode === 'selected'
                              ? `Selected Players Only: ${rm.assignedUserIds?.length || 0} / ${roomRegs.length} registered`
                              : `All Registered Players (${roomRegs.length})`}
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
                                setEditRoomMode(mode);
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
                        </div>
                      </div>

                      {isEditing && (
                        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditRoomMode('selected')}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-black ${
                                  editRoomMode === 'selected'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-white text-slate-600'
                                }`}
                              >
                                Only Selected ({editRoomUserIds.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditRoomMode('all')}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-black ${
                                  editRoomMode === 'all'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-white text-slate-600'
                                }`}
                              >
                                All Registered ({roomRegs.length})
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleSaveRoomPlayers(rm.id)}
                              className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-black text-white"
                            >
                              Save Selected Players
                            </button>
                          </div>

                          {editRoomMode === 'selected' ? (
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
                          ) : (
                            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-semibold text-emerald-800">
                              All Registered mode active ({roomRegs.length} players registered). Click &quot;Save Selected Players&quot; to apply.
                            </div>
                          )}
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
        )}

        {section === 'announcements' && (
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

        {section === 'settings' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm text-xs space-y-2">
            <h2 className="text-base font-black text-slate-900">Platform Settings &amp; Policy</h2>
            <p className="text-slate-600">
              &bull; <strong>Fair Play Policy:</strong> Server-authoritative Ludo dice rolls (CSPRNG)
              &amp; protected Battle Royale room release timers.
            </p>
            <p className="text-slate-600">
              &bull; <strong>Virtual Points Policy:</strong> Strictly non-redeemable skill points
              only. Real-money deposits, betting, and cash withdrawals are disabled platform-wide.
            </p>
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
    </div>
  );
}
