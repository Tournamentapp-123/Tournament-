import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trophy, Plus, Users, Play, Crown, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { arenaSocket } from '../lib/ws.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function LudoTournamentsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [tournaments, setTournaments] = useState([]);
  const [usersById, setUsersById] = useState({});
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState('2p');
  const [maxParticipants, setMaxParticipants] = useState(4);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadTournaments() {
    try {
      const res = await apiRequest('/api/ludo/tournaments');
      setTournaments(res.tournaments || []);
      setUsersById(res.usersById || {});
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadTournaments();
    const unsubCh = arenaSocket.subscribe('tournaments');
    const unsubCreated = arenaSocket.on('tournament_created', loadTournaments);
    const unsubUpdated = arenaSocket.on('tournament_updated', loadTournaments);
    const unsubMatch = arenaSocket.on('match_found', (payload) => {
      if (payload?.tournamentId && payload?.matchId) {
        navigate(`/games/ludo/play/${payload.matchId}`);
      }
    });

    return () => {
      unsubCh();
      unsubCreated();
      unsubUpdated();
      unsubMatch();
    };
  }, [navigate]);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiRequest('/api/ludo/tournaments', {
        method: 'POST',
        body: { title, description, mode, maxParticipants },
      });
      setTitle('');
      setDescription('');
      await loadTournaments();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(tournamentId) {
    setError('');
    try {
      await apiRequest(`/api/ludo/tournaments/${tournamentId}/join`, {
        method: 'POST',
      });
      await loadTournaments();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStartEarly(tournamentId) {
    setError('');
    try {
      await apiRequest(`/api/ludo/tournaments/${tournamentId}/start`, {
        method: 'POST',
      });
      await loadTournaments();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLaunchMatch(tournamentId, tMatchId) {
    setError('');
    try {
      const res = await apiRequest(
        `/api/ludo/tournaments/${tournamentId}/matches/${tMatchId}/launch`,
        { method: 'POST' }
      );
      if (res.match?.id) {
        navigate(`/games/ludo/play/${res.match.id}`);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function playerName(pid) {
    return usersById[pid]?.displayName || pid;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-black text-white">
          <Trophy className="h-6 w-6 text-amber-400" />
          Ludo Knockout Tournaments
        </h1>
        <p className="mt-1 text-xs text-slate-400 sm:text-sm">
          Free skill-based esports brackets. Match winners advance automatically to the next round.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Create Tournament Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-800 bg-[#111827] p-6"
      >
        <h2 className="flex items-center gap-2 text-base font-black text-white">
          <Plus className="h-5 w-5 text-amber-400" />
          Host New Tournament Bracket
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tournament Title"
            className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description (optional)"
            className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
          />
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="2p">1v1 Knockout (2P Tables)</option>
            <option value="4p">4-Player Heats (4P Tables)</option>
          </select>
          <div className="flex gap-2">
            <select
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(Number(e.target.value))}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            >
              <option value={4}>4 Players</option>
              <option value={8}>8 Players</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-black text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              Create
            </button>
          </div>
        </div>
      </form>

      {/* Tournaments List & Brackets */}
      <div className="space-y-5">
        {tournaments.map((trn) => {
          const isJoined = trn.participants.some((p) => p.userId === user?.id);
          const roundsMap = new Map();
          for (const m of trn.matches || []) {
            if (!roundsMap.has(m.roundNumber)) roundsMap.set(m.roundNumber, []);
            roundsMap.get(m.roundNumber).push(m);
          }
          const rounds = Array.from(roundsMap.entries()).sort((a, b) => a[0] - b[0]);

          return (
            <div
              key={trn.id}
              className="rounded-2xl border border-slate-800 bg-[#111827] p-5 sm:p-6"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                        trn.status === 'completed'
                          ? 'bg-amber-500/20 text-amber-300'
                          : trn.status === 'in_progress'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-cyan-500/20 text-cyan-300'
                      }`}
                    >
                      {trn.status.replace('_', ' ')}
                    </span>
                    <span className="text-xs font-bold text-slate-400">
                      {trn.mode.toUpperCase()} Bracket &bull; {trn.participants.length}/
                      {trn.maxParticipants} Players
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-lg font-black text-white">{trn.title}</h3>
                  {trn.description && (
                    <p className="text-xs text-slate-400">{trn.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {trn.winnerId && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-black text-amber-300">
                      <Crown className="h-4 w-4" />
                      Champion: {playerName(trn.winnerId)}
                    </div>
                  )}

                  {trn.status === 'registration' && !isJoined && (
                    <button
                      type="button"
                      onClick={() => handleJoin(trn.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-cyan-400"
                    >
                      <Users className="h-4 w-4" />
                      Register & Join
                    </button>
                  )}

                  {trn.status === 'registration' && isJoined && (
                    <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      Registered
                    </span>
                  )}

                  {trn.status === 'registration' &&
                    trn.createdBy === user?.id &&
                    trn.participants.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => handleStartEarly(trn.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400"
                      >
                        <Play className="h-4 w-4" />
                        Start Bracket Now
                      </button>
                    )}
                </div>
              </div>

              {/* Registered Roster */}
              {trn.status === 'registration' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {trn.participants.map((pt) => (
                    <span
                      key={pt.userId}
                      className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200"
                    >
                      #{pt.seed} {pt.displayName}
                    </span>
                  ))}
                </div>
              )}

              {/* Bracket Tree Grid */}
              {rounds.length > 0 && (
                <div className="mt-5 grid gap-4 overflow-x-auto md:grid-cols-2 lg:grid-cols-3">
                  {rounds.map(([roundNum, matches]) => (
                    <div key={roundNum} className="space-y-3">
                      <div className="text-xs font-black uppercase tracking-wider text-cyan-400">
                        {roundNum === rounds.length
                          ? 'Championship Final'
                          : `Round ${roundNum}`}
                      </div>
                      {matches.map((tm) => {
                        const isParticipant = tm.playerIds.includes(user?.id);
                        return (
                          <div
                            key={tm.id}
                            className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5"
                          >
                            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
                              <span>Match #{tm.matchSlot}</span>
                              <span>{tm.status}</span>
                            </div>

                            <div className="space-y-1.5">
                              {tm.playerIds.length === 0 ? (
                                <div className="text-xs italic text-slate-500">
                                  Awaiting previous round...
                                </div>
                              ) : (
                                tm.playerIds.map((pid) => (
                                  <div
                                    key={pid}
                                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                                      tm.winnerId === pid
                                        ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                                        : 'bg-slate-800/80 text-slate-200'
                                    }`}
                                  >
                                    <span>{playerName(pid)}</span>
                                    {tm.winnerId === pid && <span>WIN</span>}
                                  </div>
                                ))
                              )}
                            </div>

                            {(tm.status === 'ready' || tm.status === 'active') &&
                              isParticipant && (
                                <button
                                  type="button"
                                  onClick={() => handleLaunchMatch(trn.id, tm.id)}
                                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
                                >
                                  <Play className="h-3.5 w-3.5" />
                                  {tm.ludoMatchId ? 'Enter Live Match' : 'Start Bracket Match'}
                                </button>
                              )}

                            {tm.ludoMatchId && !isParticipant && (
                              <button
                                type="button"
                                onClick={() => navigate(`/games/ludo/play/${tm.ludoMatchId}`)}
                                className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-800 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
                              >
                                Spectate Match
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
