import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DoorOpen,
  Plus,
  Copy,
  Check,
  Play,
  LogOut,
  Users,
  Lock,
  Globe,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { arenaSocket } from '../lib/ws.js';
import { useAuth } from '../context/AuthContext.jsx';
import { COLOR_META } from '@shared/ludoEngine.js';

export default function LudoRoomsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState('2p');
  const [visibility, setVisibility] = useState('private');
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function fetchRooms() {
    try {
      const res = await apiRequest('/api/ludo/rooms');
      setRooms(res.rooms || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    fetchRooms();
    const unsubCh = arenaSocket.subscribe('rooms');
    const unsubCreated = arenaSocket.on('room_created', fetchRooms);
    const unsubUpdated = arenaSocket.on('room_updated', (updated) => {
      setRooms((prev) => {
        const exists = prev.some((r) => r.id === updated.id);
        if (!exists) return [updated, ...prev];
        return prev.map((r) => (r.id === updated.id ? updated : r));
      });
    });
    const unsubFound = arenaSocket.on('match_found', (payload) => {
      if (payload?.matchId) {
        navigate(`/games/ludo/play/${payload.matchId}`);
      }
    });

    return () => {
      unsubCh();
      unsubCreated();
      unsubUpdated();
      unsubFound();
    };
  }, [navigate]);

  async function handleCreateRoom(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/ludo/rooms', {
        method: 'POST',
        body: { title, mode, visibility },
      });
      setTitle('');
      setRooms((prev) => [res.room, ...prev.filter((r) => r.id !== res.room.id)]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinByCode(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/ludo/rooms/join', {
        method: 'POST',
        body: { roomCode: joinCode.trim().toUpperCase() },
      });
      setJoinCode('');
      setRooms((prev) => [res.room, ...prev.filter((r) => r.id !== res.room.id)]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinRoomId(roomId) {
    setError('');
    try {
      const res = await apiRequest('/api/ludo/rooms/join', {
        method: 'POST',
        body: { roomId },
      });
      setRooms((prev) => prev.map((r) => (r.id === res.room.id ? res.room : r)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStartRoom(roomId) {
    setError('');
    try {
      const res = await apiRequest(`/api/ludo/rooms/${roomId}/start`, {
        method: 'POST',
      });
      if (res.match?.id) {
        navigate(`/games/ludo/play/${res.match.id}`);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLeaveRoom(roomId) {
    setError('');
    try {
      await apiRequest(`/api/ludo/rooms/${roomId}/leave`, { method: 'POST' });
      fetchRooms();
    } catch (err) {
      setError(err.message);
    }
  }

  function copyCode(code) {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 1500);
  }

  const myActiveRoom = rooms.find(
    (r) => r.status === 'waiting' && r.players.some((p) => p.userId === user?.id)
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black text-white">
            <DoorOpen className="h-6 w-6 text-emerald-400" />
            Ludo Private & Public Rooms
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Create a room code to invite friends or join an open arena table.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Active Waiting Room Banner */}
      {myActiveRoom && (
        <div className="rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-[#0F172A] to-[#13203A] p-5 shadow-xl">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-black uppercase text-cyan-300">
                  Your Active Lobby &bull; {myActiveRoom.mode.toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={() => copyCode(myActiveRoom.roomCode)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs font-mono font-bold text-amber-300 hover:border-amber-400"
                >
                  Code: {myActiveRoom.roomCode}
                  {copiedCode === myActiveRoom.roomCode ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
              <h2 className="mt-2 text-lg font-black text-white">{myActiveRoom.title}</h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {myActiveRoom.hostId === user?.id && (
                <button
                  type="button"
                  onClick={() => handleStartRoom(myActiveRoom.id)}
                  disabled={
                    myActiveRoom.players.length < 2 ||
                    (myActiveRoom.mode === '2p' && myActiveRoom.players.length !== 2)
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-black text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Play className="h-4 w-4" />
                  Start Match
                </button>
              )}
              <button
                type="button"
                onClick={() => handleLeaveRoom(myActiveRoom.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
              >
                <LogOut className="h-4 w-4" />
                Leave
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: myActiveRoom.maxPlayers }).map((_, idx) => {
              const p = myActiveRoom.players.find((pl) => pl.seatIndex === idx);
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-3"
                >
                  {p ? (
                    <>
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: COLOR_META[p.color].hex }}
                        />
                        <div>
                          <div className="text-xs font-bold text-white">{p.displayName}</div>
                          <div className="text-[10px] text-slate-400">
                            {COLOR_META[p.color].name}
                          </div>
                        </div>
                      </div>
                      <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        {p.userId === myActiveRoom.hostId ? 'HOST' : 'READY'}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-slate-500">Waiting for player...</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Room + Join by Code */}
      <div className="grid gap-5 lg:grid-cols-2">
        <form
          onSubmit={handleCreateRoom}
          className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-4"
        >
          <h2 className="flex items-center gap-2 text-base font-black text-white">
            <Plus className="h-5 w-5 text-cyan-400" />
            Create New Room
          </h2>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Room Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`${user?.displayName || 'Arena'}'s Ludo Match`}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="2p">2 Players (1v1)</option>
                <option value="4p">4 Players</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Visibility
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="private">Private (Code)</option>
                <option value="public">Public Lobby</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-cyan-500 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
          >
            Create Room
          </button>
        </form>

        <form
          onSubmit={handleJoinByCode}
          className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-4"
        >
          <div>
            <h2 className="flex items-center gap-2 text-base font-black text-white">
              <Lock className="h-5 w-5 text-amber-400" />
              Join With Room Code
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Enter the 6-character code shared by the room host.
            </p>
            <input
              type="text"
              required
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="e.g. AR7K2P"
              className="mt-4 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-center font-mono text-lg font-black tracking-[0.35em] text-amber-300 placeholder-slate-600 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy || joinCode.trim().length < 6}
            className="w-full rounded-xl bg-amber-400 py-3 text-sm font-black text-slate-950 transition hover:bg-amber-300 disabled:opacity-40"
          >
            Join Private Room
          </button>
        </form>
      </div>

      {/* Open / Active Rooms List */}
      <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
        <h2 className="flex items-center gap-2 text-base font-black text-white">
          <Users className="h-5 w-5 text-emerald-400" />
          Open & Active Rooms
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.filter((r) => r.visibility === 'public' || r.players.some((p) => p.userId === user?.id)).length === 0 ? (
            <p className="text-sm text-slate-400 sm:col-span-2 lg:col-span-3">
              No public lobbies open right now. Create one or join by private code!
            </p>
          ) : (
            rooms
              .filter(
                (r) =>
                  r.visibility === 'public' ||
                  r.players.some((p) => p.userId === user?.id)
              )
              .map((room) => {
                const isMember = room.players.some((p) => p.userId === user?.id);
                return (
                  <div
                    key={room.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                          {room.visibility === 'private' ? (
                            <Lock className="h-3 w-3 text-amber-400" />
                          ) : (
                            <Globe className="h-3 w-3 text-emerald-400" />
                          )}
                          {room.mode.toUpperCase()} &bull; {room.status}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-400">
                          {room.players.length}/{room.maxPlayers}
                        </span>
                      </div>
                      <h3 className="mt-2 font-bold text-white">{room.title}</h3>
                      <div className="mt-1 text-xs text-slate-400">
                        Code: <span className="font-mono text-amber-300">{room.roomCode}</span>
                      </div>
                    </div>

                    <div className="mt-4">
                      {room.status === 'playing' && room.matchId && isMember ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/games/ludo/play/${room.matchId}`)}
                          className="w-full rounded-lg bg-emerald-500 py-2 text-xs font-black text-slate-950"
                        >
                          Enter Match
                        </button>
                      ) : isMember ? (
                        <span className="block w-full rounded-lg border border-cyan-500/30 bg-cyan-500/10 py-2 text-center text-xs font-bold text-cyan-300">
                          Joined (In Lobby)
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={room.status !== 'waiting' || room.players.length >= room.maxPlayers}
                          onClick={() => handleJoinRoomId(room.id)}
                          className="w-full rounded-lg bg-slate-800 py-2 text-xs font-bold text-white hover:bg-cyan-500 hover:text-slate-950 disabled:opacity-40"
                        >
                          Join Lobby
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
          )}
        </div>
      </div>
    </div>
  );
}
