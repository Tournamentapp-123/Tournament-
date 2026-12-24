import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Users,
  ShieldCheck,
  Lock,
  Unlock,
  Trophy,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Award,
  Copy,
  Map as MapIcon,
  QrCode,
  Check,
  MessageCircle,
  Swords,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { arenaSocket } from '../lib/ws.js';
import { useAuth } from '../context/AuthContext.jsx';
import { GAME_BANNER_IMAGES, getTournamentImage } from '../lib/gameImages.js';
import FreeFireClashSquadPanel from './FreeFireClashSquadPanel.jsx';

function getRegistrationState(trn) {
  if (!trn) return { open: false, label: 'Closed', message: '' };
  if (trn.status === 'upcoming' || trn.status === 'published') {
    return {
      open: false,
      label: 'Upcoming',
      message: 'Tournament is Upcoming — Registration form is hidden until Admin opens registration.',
    };
  }
  if (trn.status !== 'registration_open') {
    return {
      open: false,
      label: 'Registration Closed',
      message: `Registration Closed (${trn.status.replace('_', ' ')}).`,
    };
  }
  if (trn.registrationDeadline && new Date(trn.registrationDeadline).getTime() < Date.now()) {
    return {
      open: false,
      label: 'Registration Closed',
      message: 'Registration Closed — Registration deadline has passed.',
    };
  }
  if (trn.maxParticipants > 0 && Number(trn.currentParticipants || 0) >= Number(trn.maxParticipants)) {
    return {
      open: false,
      label: 'Slots Full',
      message: 'Registration Closed — Maximum participant slots filled.',
    };
  }
  return { open: true, label: 'Registration Open', message: '' };
}
import QrCodeBox from './QrCodeBox.jsx';
import TeamRosterBanner from './TeamRosterBanner.jsx';

export default function TournamentHub({
  gameSlug,
  gameName,
  tagline,
  accentGradient,
  modes,
}) {
  const { user } = useAuth();
  const [tournaments, setTournaments] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [selectedMode, setSelectedMode] = useState('all');
  const [activeTab, setActiveTab] = useState('all');
  const [selectedTournament, setSelectedTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Registration form state
  const [inGameName, setInGameName] = useState('');
  const [inGameId, setInGameId] = useState('');
  const [teamMode, setTeamMode] = useState('create');
  const [teamName, setTeamName] = useState('');
  const [teamLogo, setTeamLogo] = useState('');
  const [captainContact, setCaptainContact] = useState('');
  const [joinInviteCode, setJoinInviteCode] = useState('');
  const [squadMembers, setSquadMembers] = useState([
    { inGameName: '', inGameId: '' },
    { inGameName: '', inGameId: '' },
    { inGameName: '', inGameId: '' },
  ]);
  const [paymentRef, setPaymentRef] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [showFfRoadmap, setShowFfRoadmap] = useState(false);

  // Team member management state
  const [memberIgn, setMemberIgn] = useState('');
  const [memberIgId, setMemberIgId] = useState('');

  // Result submission state
  const [placement, setPlacement] = useState(1);
  const [kills, setKills] = useState(0);

  async function loadAll(silent = false) {
    if (!silent) setLoading(true);
    try {
      const [trnRes, lbRes] = await Promise.all([
        apiRequest(`/api/tournaments?game=${gameSlug}`),
        apiRequest(`/api/arena/leaderboard?game=${gameSlug}&period=all-time`),
      ]);
      const list = trnRes.tournaments || [];
      setTournaments(list);
      setLeaderboard(lbRes.leaderboard || []);
      setSelectedTournament((prev) => {
        if (!prev) return null;
        return list.find((t) => t.id === prev.id) || prev;
      });
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    const unsub = arenaSocket.subscribe('arena');
    const offTrn = arenaSocket.on('tournament_updated', () => loadAll(true));
    const offCat = arenaSocket.on('tournament_catalog_updated', () => loadAll(true));
    return () => {
      unsub?.();
      offTrn?.();
      offCat?.();
    };
  }, [gameSlug]);

  async function openDetails(trnId) {
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/tournaments/${trnId}`);
      setSelectedTournament(res.tournament);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    if (!selectedTournament) return;
    setError('');
    setNotice('');
    try {
      const isTeamFormat = /duo|squad|tdm/i.test(selectedTournament.matchFormat);
      const body = {
        inGameName,
        inGameId,
      };
      if (isTeamFormat) {
        if (teamMode === 'join') body.joinInviteCode = joinInviteCode;
        else {
          body.teamName = teamName || `${inGameName}'s Squad`;
          if (teamLogo) body.teamLogo = teamLogo;
          if (captainContact) body.captainContact = captainContact;
          body.members = squadMembers.filter(
            (m) => m.inGameName.trim() && m.inGameId.trim()
          );
        }
      }
      if (Number(selectedTournament.entryFeeInr || 0) > 0) {
        body.paymentRef = paymentRef;
      }
      const res = await apiRequest(`/api/tournaments/${selectedTournament.id}/register`, {
        method: 'POST',
        body,
      });
      setSelectedTournament(res.tournament);
      setNotice(
        Number(selectedTournament.entryFeeInr || 0) > 0
          ? 'Payment proof submitted! Waiting for Admin approval.'
          : selectedTournament.csState?.isClashSquad
            ? '4v4 Team submitted! Waiting for Admin approval.'
            : 'Registration Successfully Confirmed!'
      );
      setInGameName('');
      setInGameId('');
      setTeamName('');
      setTeamLogo('');
      setCaptainContact('');
      setJoinInviteCode('');
      setPaymentRef('');
      setSquadMembers([
        { inGameName: '', inGameId: '' },
        { inGameName: '', inGameId: '' },
        { inGameName: '', inGameId: '' },
      ]);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddMember(teamId) {
    setError('');
    try {
      await apiRequest(`/api/teams/${teamId}/members`, {
        method: 'POST',
        body: { inGameName: memberIgn, inGameId: memberIgId },
      });
      setMemberIgn('');
      setMemberIgId('');
      await openDetails(selectedTournament.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRemoveMember(teamId, memberId) {
    setError('');
    try {
      await apiRequest(`/api/teams/${teamId}/members/${memberId}`, {
        method: 'DELETE',
      });
      await openDetails(selectedTournament.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSubmitResult(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/tournaments/${selectedTournament.id}/results`, {
        method: 'POST',
        body: { placement: Number(placement), kills: Number(kills) },
      });
      setNotice('Match result submitted for Admin verification!');
      await openDetails(selectedTournament.id);
    } catch (err) {
      setError(err.message);
    }
  }

  const filteredTournaments = tournaments.filter((t) => {
    if (selectedMode !== 'all' && t.matchFormat !== selectedMode) return false;
    if (activeTab === 'upcoming') {
      return ['published', 'registration_open', 'registration_closed', 'upcoming'].includes(
        t.status
      );
    }
    if (activeTab === 'ongoing') return t.status === 'ongoing';
    if (activeTab === 'completed') return t.status === 'completed';
    if (activeTab === 'my') return t.isRegistered;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5">
      {/* Game Header Banner */}
      <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${accentGradient} text-white shadow-lg`}>
        {GAME_BANNER_IMAGES[gameSlug] ? (
          <div className="relative aspect-[2/1] w-full sm:aspect-[21/9]">
            <img
              src={GAME_BANNER_IMAGES[gameSlug]}
              alt={`${gameName} Official Banner`}
              className="h-full w-full object-cover object-center"
            />
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="absolute bottom-3 right-3 z-10 rounded-xl bg-white/95 px-3.5 py-2 text-xs font-black text-slate-900 shadow-lg backdrop-blur-sm hover:bg-white"
              >
                Manage in Admin Panel
              </Link>
            )}
          </div>
        ) : (
          <div className="relative z-10 flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
                SKILL TOURNAMENT ARENA &bull; FREE ENTRY
              </span>
              <h1 className="mt-2 text-2xl font-black sm:text-3xl">{gameName} TOURNAMENTS</h1>
              <p className="mt-1 text-xs text-slate-200 sm:text-sm">{tagline}</p>
            </div>
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="shrink-0 rounded-xl bg-white px-4 py-2 text-xs font-black text-slate-900 shadow hover:bg-slate-100"
              >
                Manage in Admin Panel
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Free Fire 12-Team Full Map League + Knockout Roadmap & Official Poster Showcase */}
      {gameSlug === 'free-fire' && (
        <div className="liquid-glass rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider text-orange-600">
                OFFICIAL SQUAD CHAMPIONSHIP FORMAT
              </div>
              <h2 className="text-base font-black text-slate-900 sm:text-lg">
                12 Teams (48 Players) &bull; Entry ₹400 &bull; 1st ₹2,500 &bull; 2nd ₹1,500
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowFfRoadmap((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-black text-white shadow hover:bg-blue-700"
            >
              <MapIcon className="h-4 w-4" />
              {showFfRoadmap ? 'Hide Poster & Map' : 'View Poster & Full-Map Roadmap'}
            </button>
          </div>

          {showFfRoadmap && (
            <div className="mt-4 grid gap-4 md:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 md:col-span-5">
                <img
                  src="/images/ff-squad-poster.jpg"
                  alt="Free Fire Full Map Squad Cup Poster"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-col justify-between gap-3 md:col-span-7">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
                  <img
                    src="/images/ff-fullmap-roadmap.jpg"
                    alt="Free Fire Full Map League & Knockout Roadmap"
                    className="w-full object-cover"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                  <div className="rounded-xl bg-white p-3 shadow-sm">
                    <div className="text-[10px] font-bold text-slate-500">STAGE 1 (LEAGUE)</div>
                    <div className="font-black text-slate-900">12 Teams • 3 Maps</div>
                    <div className="text-[10px] text-slate-600">Bermuda, Purgatory, Kalahari</div>
                  </div>
                  <div className="rounded-xl bg-white p-3 shadow-sm">
                    <div className="text-[10px] font-bold text-slate-500">POINT TABLE</div>
                    <div className="font-black text-slate-900">#1 +100 • 10/Kill</div>
                    <div className="text-[10px] text-slate-600">Top 6 Teams Advance</div>
                  </div>
                  <div className="col-span-2 rounded-xl bg-white p-3 shadow-sm sm:col-span-1">
                    <div className="text-[10px] font-bold text-slate-500">KNOCKOUT FINAL</div>
                    <div className="font-black text-emerald-700">1st ₹2,500 • 2nd ₹1,500</div>
                    <div className="text-[10px] text-slate-600">2 Final Deciders</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mode Filter Chips */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedMode('all')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
            selectedMode === 'all'
              ? 'bg-blue-600 text-white shadow'
              : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-300'
          }`}
        >
          All Modes
        </button>
        {modes.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setSelectedMode(m)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
              selectedMode === m
                ? 'bg-blue-600 text-white shadow'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-300'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Player Dashboard Tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2">
        {[
          { key: 'all', label: 'All Tournaments' },
          { key: 'upcoming', label: `Upcoming ${gameName}` },
          { key: 'ongoing', label: `Ongoing ${gameName}` },
          { key: 'completed', label: `Completed ${gameName}` },
          { key: 'my', label: 'My Registrations' },
          { key: 'leaderboard', label: `${gameName} Leaderboard` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
              activeTab === tab.key
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* Leaderboard Tab */}
      {activeTab === 'leaderboard' ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            <Trophy className="h-5 w-5 text-amber-500" />
            {gameName} Verified Rankings
          </h2>
          <div className="mt-4 space-y-2">
            {leaderboard.map((row) => (
              <div
                key={row.id}
                className={`flex items-center justify-between rounded-xl px-4 py-3 ${
                  row.rank <= 3
                    ? 'bg-gradient-to-r from-violet-700 to-indigo-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 text-sm font-black">#{row.rank}</span>
                  <div>
                    <div className="text-sm font-bold">{row.displayName}</div>
                    <div
                      className={`text-[11px] ${
                        row.rank <= 3 ? 'text-purple-100' : 'text-slate-500'
                      }`}
                    >
                      {row.matchesPlayed} Matches &bull; {row.wins} Wins
                    </div>
                  </div>
                </div>
                <span className="text-sm font-black">{row.totalPoints} PTS</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Tournament Cards List */}
          <div
            className={`space-y-3 ${
              selectedTournament ? 'lg:col-span-6' : 'lg:col-span-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-4 space-y-0'
            }`}
          >
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading...</div>
            ) : filteredTournaments.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 sm:col-span-2 lg:col-span-3">
                No tournaments found for this filter.
              </div>
            ) : (
              filteredTournaments.map((trn) => (
                <div
                  key={trn.id}
                  className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-sm transition ${
                    selectedTournament?.id === trn.id
                      ? 'border-blue-600 ring-2 ring-blue-600/20'
                      : 'border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <div>
                    <div
                      className={`relative h-32 overflow-hidden bg-gradient-to-br ${
                        trn.imageTheme || accentGradient
                      } p-4 text-white`}
                    >
                      <img
                        src={getTournamentImage(trn.gameSlug, trn.matchFormat)}
                        alt={trn.name}
                        className="absolute inset-0 h-full w-full object-cover object-top"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />
                      <div className="relative z-10 flex h-full flex-col justify-between">
                        <div className="flex items-center justify-between text-[10px] font-black uppercase">
                          <span className="rounded bg-slate-950/75 px-2 py-0.5">
                            {trn.matchFormat}
                          </span>
                          <span className="rounded bg-blue-600/85 px-2 py-0.5">
                            {trn.status.replace('_', ' ')}
                          </span>
                        </div>
                        <h3 className="text-base font-black drop-shadow">{trn.name}</h3>
                      </div>
                    </div>

                    <div className="space-y-2 p-4 text-xs text-slate-600">
                      <p className="line-clamp-2">{trn.description}</p>
                      <div className="flex flex-wrap gap-3 pt-1 text-[11px] font-semibold text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-blue-600" />
                          {trn.startDate}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-blue-600" />
                          {trn.startTime}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-blue-600" />
                          {trn.currentParticipants}/{trn.maxParticipants}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-700">
                      <Award className="h-4 w-4" />+{trn.rewardPoints} Arena Pts
                    </span>
                    <button
                      type="button"
                      onClick={() => openDetails(trn.id)}
                      className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-black text-white hover:bg-blue-700"
                    >
                      {trn.isRegistered
                        ? 'Registered • View'
                        : getRegistrationState(trn).open
                          ? 'View & Join'
                          : 'View Details'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Tournament Details & Management Panel */}
          {selectedTournament && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-md lg:col-span-6">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-black uppercase text-blue-700">
                    {selectedTournament.matchFormat} &bull;{' '}
                    {selectedTournament.status.replace('_', ' ')}
                  </span>
                  <h2 className="mt-1.5 text-xl font-black text-slate-900">
                    {selectedTournament.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTournament(null)}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200"
                >
                  Close
                </button>
              </div>

              <p className="text-xs text-slate-600">{selectedTournament.description}</p>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="font-black text-slate-800">Tournament Rules &amp; Scoring</div>
                <p className="mt-1 text-slate-600">{selectedTournament.rules}</p>
                {(selectedTournament.entryFeeInr > 0 || selectedTournament.firstPrizeInr > 0) && (
                  <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-center">
                    <div>
                      <div className="text-[9px] font-bold uppercase text-slate-500">Entry / Team</div>
                      <div className="text-xs font-black text-slate-900">
                        ₹{selectedTournament.entryFeeInr}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] font-bold uppercase text-amber-700">1st Winner</div>
                      <div className="text-xs font-black text-emerald-700">
                        ₹{selectedTournament.firstPrizeInr}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] font-bold uppercase text-slate-500">2nd Winner</div>
                      <div className="text-xs font-black text-blue-700">
                        ₹{selectedTournament.secondPrizeInr}
                      </div>
                    </div>
                  </div>
                )}
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-bold text-blue-700">
                  {selectedTournament.teamLimit > 0 && (
                    <>
                      <span>
                        Teams: {selectedTournament.registeredTeamsCount || 0}/
                        {selectedTournament.teamLimit} (4 Players/Team)
                      </span>
                      <span>&bull;</span>
                    </>
                  )}
                  <span>
                    +{selectedTournament.scoringRules?.pointsPerKill ?? 10} pts / Kill
                  </span>
                  <span>&bull;</span>
                  <span>
                    #1 Placement: +{selectedTournament.scoringRules?.placementPoints?.[1] ?? 100}{' '}
                    pts
                  </span>
                  <span>&bull;</span>
                  <span>
                    Deadline: {new Date(selectedTournament.registrationDeadline).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Match Room Credentials (Locked until release time & registered) */}
              <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-700">
                  <KeyRound className="h-4 w-4 text-blue-600" />
                  Custom Match Room Details
                </h3>
                {selectedTournament.rooms?.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Room ID &amp; Password will be assigned by Admin before match start.
                  </p>
                ) : (
                  selectedTournament.rooms.map((rm) => (
                    <div
                      key={rm.id}
                      className={`rounded-xl border p-3 ${
                        rm.credentialsVisible
                          ? 'border-emerald-300 bg-emerald-50'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-900">
                          {rm.roomName} ({rm.mapName})
                        </span>
                        {rm.credentialsVisible ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <Unlock className="h-3.5 w-3.5" /> Unlocked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Lock className="h-3.5 w-3.5" /> Locked
                          </span>
                        )}
                      </div>
                      {rm.credentialsVisible ? (
                        <div className="mt-2 grid grid-cols-2 gap-2 rounded-lg bg-white p-2.5 text-xs">
                          <div className="flex items-center justify-between gap-1">
                            <div>
                              <div className="text-[10px] font-bold text-slate-400">ROOM ID</div>
                              <div className="font-mono font-black text-slate-900">
                                {rm.roomCodeId}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => navigator.clipboard?.writeText(rm.roomCodeId)}
                              className="rounded bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-200"
                            >
                              Copy
                            </button>
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <div>
                              <div className="text-[10px] font-bold text-slate-400">PASSWORD</div>
                              <div className="font-mono font-black text-blue-700">
                                {rm.roomPassword}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => navigator.clipboard?.writeText(rm.roomPassword)}
                              className="rounded bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100"
                            >
                              Copy
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1 text-[11px] font-semibold text-slate-600">
                          Locked — Room ID &amp; Password are hidden. Only players chosen by Admin can view credentials.
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Registration or Team Management */}
              {!user ? (
                <Link
                  to="/login"
                  className="block w-full rounded-xl bg-blue-600 py-3 text-center text-xs font-black text-white"
                >
                  Sign In to Register
                </Link>
              ) : selectedTournament.isRegistered ? (
                <div
                  className={`space-y-3 rounded-xl border p-4 ${
                    selectedTournament.myRegistration?.status === 'pending_payment' ||
                    selectedTournament.myRegistration?.status === 'pending_approval'
                      ? 'border-amber-300 bg-amber-50/90'
                      : 'border-emerald-300 bg-emerald-50/80'
                  }`}
                >
                  {selectedTournament.myRegistration?.status === 'pending_payment' ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-black text-amber-800">
                        <Clock className="h-4 w-4" />
                        Payment Submitted — Waiting for Admin Approval
                      </div>
                      <p className="text-[11px] text-amber-700">
                        Entry ₹{selectedTournament.myRegistration?.paymentAmountInr} &bull; Ref/UTR:{' '}
                        <span className="font-mono font-black">
                          {selectedTournament.myRegistration?.paymentRef}
                        </span>
                        . Once Admin approves from Admin Panel, you will see &quot;Registration Successfully&quot;.
                      </p>
                    </div>
                  ) : selectedTournament.myRegistration?.status === 'pending_approval' ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-black text-amber-800">
                        <Clock className="h-4 w-4" />
                        Team Submitted — Waiting for Admin Approval
                      </div>
                      <p className="text-[11px] text-amber-700">
                        Your 4v4 Clash Squad roster ({selectedTournament.myRegistration?.inGameName}) is pending Admin review. Once 12 teams are approved, League Round 1 will begin.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-black text-emerald-800">
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        Registration Successfully!
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                        <ShieldCheck className="h-4 w-4" />
                        Approved Spot: {selectedTournament.myRegistration?.inGameName} (ID:{' '}
                        {selectedTournament.myRegistration?.inGameId})
                        {selectedTournament.myRegistration?.paymentRef
                          ? ` • Paid UTR: ${selectedTournament.myRegistration.paymentRef}`
                          : ''}
                      </div>
                    </div>
                  )}

                  {selectedTournament.whatsappGroupUrl && (
                    <a
                      href={selectedTournament.whatsappGroupUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Join Official Tournament WhatsApp Group (Slot &amp; Room Updates)
                    </a>
                  )}

                  {/* Team Roster Management if Duo/Squad/TDM */}
                  {selectedTournament.myRegistration?.teamId &&
                    (() => {
                      const myTeam = selectedTournament.teams?.find(
                        (tm) => tm.id === selectedTournament.myRegistration.teamId
                      );
                      if (!myTeam) return null;
                      return (
                        <div className="space-y-2 rounded-xl bg-white p-3">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-900">Team: {myTeam.teamName}</span>
                            <span className="rounded bg-blue-100 px-2 py-0.5 font-mono text-[11px] text-blue-700">
                              Invite: {myTeam.inviteCode}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {myTeam.members.map((mem) => (
                              <div
                                key={mem.id}
                                className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                              >
                                <span>
                                  <strong>{mem.inGameName}</strong> ({mem.inGameId}) &bull;{' '}
                                  {mem.role}
                                </span>
                                {mem.role !== 'captain' && myTeam.captainId === user.id && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveMember(myTeam.id, mem.id)}
                                    className="text-rose-600 hover:text-rose-800"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>

                          {myTeam.captainId === user.id && (
                            <div className="flex gap-1.5 pt-1">
                              <input
                                type="text"
                                value={memberIgn}
                                onChange={(e) => setMemberIgn(e.target.value)}
                                placeholder="Teammate IGN"
                                className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="text"
                                value={memberIgId}
                                onChange={(e) => setMemberIgId(e.target.value)}
                                placeholder="In-Game ID"
                                className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddMember(myTeam.id)}
                                className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white"
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                  {/* Player Result Submission */}
                  <form onSubmit={handleSubmitResult} className="space-y-2 border-t border-emerald-200 pt-3">
                    <div className="text-xs font-black text-slate-800">
                      Submit Match Result (Admin Verified)
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500">
                          Placement
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={placement}
                          onChange={(e) => setPlacement(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500">
                          Kills
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={kills}
                          onChange={(e) => setKills(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                        />
                      </div>
                      <button
                        type="submit"
                        className="self-end rounded-lg bg-emerald-600 py-2 text-xs font-black text-white hover:bg-emerald-700"
                      >
                        Submit
                      </button>
                    </div>
                  </form>
                </div>
              ) : getRegistrationState(selectedTournament).open ? (
                <form
                  onSubmit={handleRegister}
                  className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4"
                >
                  <div className="text-xs font-black text-blue-900">
                    Register for {selectedTournament.name}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={inGameName}
                      onChange={(e) => setInGameName(e.target.value)}
                      placeholder="Your In-Game Name"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={inGameId}
                      onChange={(e) => setInGameId(e.target.value)}
                      placeholder="Your In-Game ID"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>

                  {/duo|squad|tdm/i.test(selectedTournament.matchFormat) && (
                    <div className="space-y-2">
                      <div className="flex gap-2 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setTeamMode('create')}
                          className={`flex-1 rounded-lg py-1.5 ${
                            teamMode === 'create'
                              ? 'bg-blue-600 text-white'
                              : 'bg-white text-slate-600'
                          }`}
                        >
                          Create Team
                        </button>
                        <button
                          type="button"
                          onClick={() => setTeamMode('join')}
                          className={`flex-1 rounded-lg py-1.5 ${
                            teamMode === 'join'
                              ? 'bg-blue-600 text-white'
                              : 'bg-white text-slate-600'
                          }`}
                        >
                          Join by Invite Code
                        </button>
                      </div>
                      {teamMode === 'create' ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            required={Boolean(selectedTournament.csState?.isClashSquad)}
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
                            placeholder="Team / Squad Name"
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                          {selectedTournament.csState?.isClashSquad && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              <input
                                type="url"
                                value={teamLogo}
                                onChange={(e) => setTeamLogo(e.target.value)}
                                placeholder="Team Logo Image URL (optional)"
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                              />
                              <input
                                type="text"
                                required
                                value={captainContact}
                                onChange={(e) => setCaptainContact(e.target.value)}
                                placeholder="Captain WhatsApp / Contact No."
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                              />
                            </div>
                          )}
                          <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-2.5">
                            <div className="text-[10px] font-black uppercase text-slate-600">
                              Add Teammates ({/duo/i.test(selectedTournament.matchFormat) ? 'Player 2' : 'Max 4 Players Total in Squad'}) — Optional if joining by code
                            </div>
                            {(/duo/i.test(selectedTournament.matchFormat)
                              ? squadMembers.slice(0, 1)
                              : squadMembers
                            ).map((mem, idx) => (
                              <div key={idx} className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  value={mem.inGameName}
                                  onChange={(e) =>
                                    setSquadMembers((prev) =>
                                      prev.map((m, i) =>
                                        i === idx ? { ...m, inGameName: e.target.value } : m
                                      )
                                    )
                                  }
                                  placeholder={`Player ${idx + 2} IGN`}
                                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px]"
                                />
                                <input
                                  type="text"
                                  value={mem.inGameId}
                                  onChange={(e) =>
                                    setSquadMembers((prev) =>
                                      prev.map((m, i) =>
                                        i === idx ? { ...m, inGameId: e.target.value } : m
                                      )
                                    )
                                  }
                                  placeholder={`Player ${idx + 2} UID`}
                                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px]"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={joinInviteCode}
                          onChange={(e) => setJoinInviteCode(e.target.value.toUpperCase())}
                          placeholder="6-Char Team Invite Code"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs uppercase"
                        />
                      )}
                    </div>
                  )}

                  {/* UPI QR Payment Section (only when tournament has Entry Fee ₹) */}
                  {Number(selectedTournament.entryFeeInr || 0) > 0 && (() => {
                    const upiId = selectedTournament.paymentUpiId || 'esportsarena@upi';
                    const amount = Number(selectedTournament.entryFeeInr);
                    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
                      selectedTournament.paymentMerchantName || 'ESPORTS ARENA'
                    )}&am=${amount}&cu=INR&tn=${encodeURIComponent(selectedTournament.name)}`;

                    return (
                      <div className="space-y-3 rounded-xl border-2 border-blue-300 bg-white p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5 text-xs font-black text-slate-900">
                          <QrCode className="h-4 w-4 text-blue-600" />
                          Scan QR Code &amp; Pay Entry Fee: ₹{amount}
                        </div>

                        <QrCodeBox
                          value={upiUri}
                          imageUrl={selectedTournament.paymentQrUrl || ''}
                          size={184}
                        />

                        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono font-bold text-slate-800">
                            UPI: {upiId}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(upiId);
                              setCopiedUpi(true);
                              setTimeout(() => setCopiedUpi(false), 1500);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-bold text-slate-700"
                          >
                            {copiedUpi ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                            {copiedUpi ? 'Copied' : 'Copy UPI'}
                          </button>
                          <a
                            href={upiUri}
                            className="rounded-lg bg-emerald-600 px-3 py-1 font-black text-white"
                          >
                            Pay via UPI App
                          </a>
                        </div>

                        <div className="text-left">
                          <label className="mb-1 block text-[11px] font-bold text-slate-700">
                            Enter UPI Transaction ID / UTR Number (After Paying ₹{amount})
                          </label>
                          <input
                            type="text"
                            required
                            value={paymentRef}
                            onChange={(e) => setPaymentRef(e.target.value)}
                            placeholder="e.g. 435219084712 (12-digit UTR)"
                            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs"
                          />
                        </div>
                      </div>
                    );
                  })()}

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-black text-white shadow hover:bg-blue-700"
                  >
                    {Number(selectedTournament.entryFeeInr || 0) > 0
                      ? `Submit ₹${selectedTournament.entryFeeInr} Payment & Register`
                      : 'Confirm Registration'}
                  </button>
                </form>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center text-xs font-bold text-amber-800">
                  {getRegistrationState(selectedTournament).message}
                </div>
              )}

              {/* Clash Squad 4v4 Automated 15-Match Hub (Free Fire Only) */}
              {gameSlug === 'free-fire' && selectedTournament.csState?.isClashSquad ? (
                <div className="rounded-2xl bg-slate-950 p-3 sm:p-4">
                  <FreeFireClashSquadPanel
                    tournament={selectedTournament}
                    isAdmin={false}
                    onUpdated={() => openDetails(selectedTournament.id)}
                  />
                </div>
              ) : (
                <>
                  {/* Registered Team Slots & Downloadable Team List Banner */}
                  <TeamRosterBanner tournament={selectedTournament} />
                </>
              )}

              {/* WhatsApp Group Quick Invite Button */}
              {selectedTournament.whatsappGroupUrl && !selectedTournament.isRegistered && (
                <a
                  href={selectedTournament.whatsappGroupUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-black text-emerald-800 transition hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  Join Official WhatsApp Group for Match Schedules &amp; Room Help
                </a>
              )}

              {/* League Schedule / Team vs Team Fixtures / Knockout Finals */}
              {!selectedTournament.csState?.isClashSquad && selectedTournament.fixtures?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-700">
                    <Swords className="h-4 w-4 text-blue-600" />
                    League Matches &amp; Knockout Fixtures
                  </h3>
                  <div className="space-y-2">
                    {selectedTournament.fixtures.map((fx) => (
                      <div
                        key={fx.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-black text-slate-900">
                            Match #{fx.matchNumber} &bull; {fx.roundLabel}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase ${
                              fx.status === 'completed'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-blue-100 text-blue-700'
                            }`}
                          >
                            {fx.status}
                          </span>
                        </div>
                        {fx.mode === 'team_vs_team' ? (
                          <div className="mt-2 flex items-center justify-between rounded-lg bg-white px-3 py-2 font-bold">
                            <span className={fx.winnerId === fx.teamA?.id ? 'text-emerald-700' : 'text-slate-800'}>
                              {fx.teamA?.name}
                            </span>
                            <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-black text-amber-400">
                              VS
                            </span>
                            <span className={fx.winnerId && fx.winnerId === fx.teamB?.id ? 'text-emerald-700' : 'text-slate-800'}>
                              {fx.teamB ? fx.teamB.name : 'BYE (Auto Advance)'}
                            </span>
                          </div>
                        ) : (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {(fx.participants || []).map((p) => (
                              <span
                                key={p.competitorKey}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700"
                              >
                                Slot #{p.slotNumber}: {p.name}
                              </span>
                            ))}
                          </div>
                        )}
                        {fx.winnerName && (
                          <div className="mt-1.5 text-[11px] font-black text-emerald-700">
                            Winner: {fx.winnerName}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Multi-Match League Point Table */}
              {!selectedTournament.csState?.isClashSquad &&
                selectedTournament.standings?.some((s) => s.matchesPlayed > 0) && (
                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-700">
                    <Trophy className="h-4 w-4 text-amber-500" />
                    Official Point Table (Top {selectedTournament.knockoutTopCount || 6} Advance to Knockout)
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-900 text-white">
                        <tr>
                          <th className="px-2.5 py-2">#</th>
                          <th className="px-2.5 py-2">Team / Slot</th>
                          <th className="px-2 py-2 text-center">M</th>
                          <th className="px-2 py-2 text-center">Booyah</th>
                          <th className="px-2 py-2 text-center">Kills</th>
                          <th className="px-2 py-2 text-right">Total Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {selectedTournament.standings.map((row) => (
                          <tr
                            key={row.competitorKey}
                            className={row.qualified ? 'bg-emerald-50/70 font-bold' : ''}
                          >
                            <td className="px-2.5 py-2 font-black text-blue-700">#{row.rank}</td>
                            <td className="px-2.5 py-2">
                              <div className="font-black text-slate-900">{row.name}</div>
                              <div className="text-[9px] text-slate-500">
                                Slot #{row.slotNumber}
                                {row.qualified && (
                                  <span className="ml-1.5 rounded bg-emerald-600 px-1 py-0.5 font-black text-white">
                                    QUALIFIED
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-2.5 py-2 text-center font-bold">{row.matchesPlayed}</td>
                            <td className="px-2.5 py-2 text-center font-bold text-amber-600">
                              {row.booyahs}
                            </td>
                            <td className="px-2.5 py-2 text-center font-bold">{row.kills}</td>
                            <td className="px-2.5 py-2 text-right font-black text-slate-900">
                              {row.totalPoints}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Results & Standings Table */}
              {selectedTournament.results?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                    Tournament Results &amp; Standings
                  </h3>
                  <div className="space-y-1.5">
                    {selectedTournament.results.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-black text-blue-700">#{r.placement}</span>{' '}
                          <span className="font-bold text-slate-900">
                            {r.player?.displayName || r.userId}
                          </span>
                          <span className="ml-2 text-[10px] text-slate-500">
                            ({r.kills} Kills)
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-slate-900">{r.totalPoints} pts</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                              r.verified
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {r.verified ? 'Verified' : 'Pending'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
