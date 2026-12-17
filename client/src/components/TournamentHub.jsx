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
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { GAME_HERO_IMAGES, getTournamentImage } from '../lib/gameImages.js';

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
  const [joinInviteCode, setJoinInviteCode] = useState('');

  // Team member management state
  const [memberIgn, setMemberIgn] = useState('');
  const [memberIgId, setMemberIgId] = useState('');

  // Result submission state
  const [placement, setPlacement] = useState(1);
  const [kills, setKills] = useState(0);

  async function loadAll() {
    setLoading(true);
    try {
      const [trnRes, lbRes] = await Promise.all([
        apiRequest(`/api/tournaments?game=${gameSlug}`),
        apiRequest(`/api/arena/leaderboard?game=${gameSlug}&period=all-time`),
      ]);
      const list = trnRes.tournaments || [];
      setTournaments(list);
      setLeaderboard(lbRes.leaderboard || []);
      if (selectedTournament) {
        const refreshed = list.find((t) => t.id === selectedTournament.id);
        if (refreshed) setSelectedTournament(refreshed);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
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
        else body.teamName = teamName || `${inGameName}'s Squad`;
      }
      const res = await apiRequest(`/api/tournaments/${selectedTournament.id}/register`, {
        method: 'POST',
        body,
      });
      setSelectedTournament(res.tournament);
      setNotice('Registration confirmed!');
      setInGameName('');
      setInGameId('');
      setTeamName('');
      setJoinInviteCode('');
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
      <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${accentGradient} p-6 text-white shadow-lg`}>
        {GAME_HERO_IMAGES[gameSlug] && (
          <img
            src={GAME_HERO_IMAGES[gameSlug]}
            alt={gameName}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/35 to-transparent" />
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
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
      </div>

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
                          <span className="rounded bg-black/55 px-2 py-0.5 backdrop-blur-sm">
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
                      {trn.isRegistered ? 'Registered • View' : 'View & Join'}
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
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-bold text-blue-700">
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
                          <div>
                            <div className="text-[10px] font-bold text-slate-400">ROOM ID</div>
                            <div className="font-mono font-black text-slate-900">
                              {rm.roomCodeId}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-bold text-slate-400">PASSWORD</div>
                            <div className="font-mono font-black text-blue-700">
                              {rm.roomPassword}
                            </div>
                          </div>
                        </div>
                      ) : selectedTournament.isRegistered && rm.isReleased && rm.isAssignedViewer === false ? (
                        <p className="mt-1 text-[11px] font-semibold text-amber-700">
                          Selected Players Only — Only Admin-selected registered players for this lobby can see the Room ID &amp; Password.
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] text-slate-500">
                          Register for this tournament to access Room ID &amp; Password once
                          released ({new Date(rm.releaseAt).toLocaleString()}).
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
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="flex items-center gap-2 text-xs font-black text-emerald-800">
                    <ShieldCheck className="h-4 w-4" />
                    Registered as {selectedTournament.myRegistration?.inGameName} (ID:{' '}
                    {selectedTournament.myRegistration?.inGameId})
                  </div>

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
              ) : ['registration_open', 'published', 'upcoming'].includes(selectedTournament.status) ? (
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
                        <input
                          type="text"
                          value={teamName}
                          onChange={(e) => setTeamName(e.target.value)}
                          placeholder="Team / Squad Name"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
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

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-black text-white shadow hover:bg-blue-700"
                  >
                    Confirm Registration
                  </button>
                </form>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center text-xs font-bold text-amber-800">
                  Registration status: {selectedTournament.status.replace('_', ' ')} (Ask Admin to set status to "Registration Open" or select you in Room Management)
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
