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
  const [formatType, setFormatType] = useState('knockout');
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
        body: { title, description, mode, formatType, maxParticipants },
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
      await apiRequest(`/api/ludo/tournaments/${tournamentId}/join`, { method: 'POST' });
      await loadTournaments();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStartEarly(tournamentId) {
    setError('');
    try {
      await apiRequest(`/api/ludo/tournaments/${tournamentId}/start`, { method: 'POST' });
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
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-black text-slate-900 sm:text-2xl">
          <Trophy className="h-6 w-6 text-amber-500" />
          Ludo Knockout Tournaments
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Free skill-based brackets. Match winners advance automatically to the Final.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
          <Plus className="h-5 w-5 text-blue-600" />
          Host New Tournament Bracket
        </h2>
        <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tournament Title"
            className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <select
            value={formatType}
            onChange={(e) => setFormatType(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="knockout">Ludo Knockout Tournament</option>
            <option value="league">Ludo League Tournament</option>
          </select>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="2p">1v1 Format (2P)</option>
            <option value="4p">4-Player Format (4P)</option>
          </select>
          <div className="flex gap-2">
            <select
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(Number(e.target.value))}
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value={4}>4 Players</option>
              <option value={8}>8 Players</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-black text-white shadow hover:bg-blue-700 disabled:opacity-50"
            >
              Create
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-4">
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
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                        trn.status === 'completed'
                          ? 'bg-amber-100 text-amber-800'
                          : trn.status === 'in_progress'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {trn.status.replace('_', ' ')}
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      {trn.mode.toUpperCase()} Bracket &bull; {trn.participants.length}/
                      {trn.maxParticipants} Players
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-lg font-black text-slate-900">{trn.title}</h3>
                  {trn.description && (
                    <p className="text-xs text-slate-500">{trn.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {trn.winnerId && (
                    <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 px-3.5 py-2 text-xs font-black text-amber-800">
                      <Crown className="h-4 w-4" />
                      Champion: {playerName(trn.winnerId)}
                    </div>
                  )}

                  {trn.status === 'registration' && !isJoined && (
                    <button
                      type="button"
                      onClick={() => handleJoin(trn.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-black text-white hover:bg-blue-700"
                    >
                      <Users className="h-4 w-4" />
                      Register &amp; Join
                    </button>
                  )}

                  {trn.status === 'registration' && isJoined && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-700">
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
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white hover:bg-emerald-700"
                      >
                        <Play className="h-4 w-4" />
                        Start Bracket
                      </button>
                    )}
                </div>
              </div>

              {trn.status === 'registration' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {trn.participants.map((pt) => (
                    <span
                      key={pt.userId}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                    >
                      #{pt.seed} {pt.displayName}
                    </span>
                  ))}
                </div>
              )}

              {rounds.length > 0 && (
                <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {rounds.map(([roundNum, matches]) => (
                    <div key={roundNum} className="space-y-2.5">
                      <div className="text-xs font-black uppercase tracking-wider text-blue-600">
                        {roundNum === rounds.length
                          ? 'Championship Final'
                          : `Round ${roundNum}`}
                      </div>
                      {matches.map((tm) => {
                        const isParticipant = tm.playerIds.includes(user?.id);
                        return (
                          <div
                            key={tm.id}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                          >
                            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase text-slate-500">
                              <span>Match #{tm.matchSlot}</span>
                              <span>{tm.status}</span>
                            </div>

                            <div className="space-y-1.5">
                              {tm.playerIds.length === 0 ? (
                                <div className="text-xs italic text-slate-400">
                                  Awaiting previous round...
                                </div>
                              ) : (
                                tm.playerIds.map((pid) => (
                                  <div
                                    key={pid}
                                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                                      tm.winnerId === pid
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-white text-slate-800'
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
                                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 py-2 text-xs font-black text-white hover:bg-blue-700"
                                >
                                  <Play className="h-3.5 w-3.5" />
                                  {tm.ludoMatchId ? 'Enter Live Match' : 'Start Match'}
                                </button>
                              )}

                            {tm.ludoMatchId && !isParticipant && (
                              <button
                                type="button"
                                onClick={() => navigate(`/games/ludo/play/${tm.ludoMatchId}`)}
                                className="mt-3 w-full rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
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
