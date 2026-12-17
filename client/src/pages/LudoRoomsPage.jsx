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
import { COLOR_META } from '@shared/ludoEngine.ts';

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
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-black text-slate-900 sm:text-2xl">
          <DoorOpen className="h-6 w-6 text-blue-600" />
          Ludo Private &amp; Public Rooms
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Create a 6-character code to invite friends or join open lobbies.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {myActiveRoom && (
        <div className="rounded-2xl border-2 border-blue-500 bg-white p-5 shadow-md">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-black uppercase text-blue-700">
                  Active Lobby &bull; {myActiveRoom.mode.toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={() => copyCode(myActiveRoom.roomCode)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-black text-slate-900 hover:border-blue-400"
                >
                  Code: {myActiveRoom.roomCode}
                  {copiedCode === myActiveRoom.roomCode ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3 text-slate-500" />
                  )}
                </button>
              </div>
              <h2 className="mt-1.5 text-lg font-black text-slate-900">
                {myActiveRoom.title}
              </h2>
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-black text-white shadow transition hover:bg-emerald-700 disabled:opacity-40"
                >
                  <Play className="h-4 w-4" />
                  Start Match
                </button>
              )}
              <button
                type="button"
                onClick={() => handleLeaveRoom(myActiveRoom.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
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
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  {p ? (
                    <>
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: COLOR_META[p.color].hex }}
                        />
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            {p.displayName}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {COLOR_META[p.color].name}
                          </div>
                        </div>
                      </div>
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {p.userId === myActiveRoom.hostId ? 'HOST' : 'READY'}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-slate-400">Waiting for player...</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <form
          onSubmit={handleCreateRoom}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            <Plus className="h-5 w-5 text-blue-600" />
            Create New Room
          </h2>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Room Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`${user?.displayName || 'Arena'}'s Ludo Match`}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="2p">2 Players (1v1)</option>
                <option value="3p">3 Players</option>
                <option value="4p">4 Players</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Visibility</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="private">Private (Code)</option>
                <option value="public">Public Lobby</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-black text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-50"
          >
            Create Room
          </button>
        </form>

        <form
          onSubmit={handleJoinByCode}
          className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div>
            <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
              <Lock className="h-5 w-5 text-violet-600" />
              Join With Room Code
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Enter the 6-character code shared by your friend.
            </p>
            <input
              type="text"
              required
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="AR7K2P"
              className="mt-4 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-center font-mono text-lg font-black tracking-[0.35em] text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy || joinCode.trim().length < 6}
            className="w-full rounded-xl bg-violet-600 py-3 text-sm font-black text-white shadow-md shadow-violet-600/20 hover:bg-violet-700 disabled:opacity-40"
          >
            Join Private Room
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
          <Users className="h-5 w-5 text-blue-600" />
          Open &amp; Active Rooms
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.filter(
            (r) =>
              r.visibility === 'public' || r.players.some((p) => p.userId === user?.id)
          ).length === 0 ? (
            <p className="text-sm text-slate-500 sm:col-span-2 lg:col-span-3">
              No public lobbies open right now. Create one or join by private code!
            </p>
          ) : (
            rooms
              .filter(
                (r) =>
                  r.visibility === 'public' || r.players.some((p) => p.userId === user?.id)
              )
              .map((room) => {
                const isMember = room.players.some((p) => p.userId === user?.id);
                return (
                  <div
                    key={room.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700 shadow-sm">
                          {room.visibility === 'private' ? (
                            <Lock className="h-3 w-3 text-violet-600" />
                          ) : (
                            <Globe className="h-3 w-3 text-emerald-600" />
                          )}
                          {room.mode.toUpperCase()} &bull; {room.status}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-500">
                          {room.players.length}/{room.maxPlayers}
                        </span>
                      </div>
                      <h3 className="mt-2 font-bold text-slate-900">{room.title}</h3>
                      <div className="mt-1 text-xs text-slate-500">
                        Code:{' '}
                        <span className="font-mono font-bold text-blue-700">
                          {room.roomCode}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4">
                      {room.status === 'playing' && room.matchId && isMember ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/games/ludo/play/${room.matchId}`)}
                          className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-black text-white"
                        >
                          Enter Match
                        </button>
                      ) : isMember ? (
                        <span className="block w-full rounded-lg border border-blue-200 bg-blue-50 py-2 text-center text-xs font-bold text-blue-700">
                          Joined (In Lobby)
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            room.status !== 'waiting' ||
                            room.players.length >= room.maxPlayers
                          }
                          onClick={() => handleJoinRoomId(room.id)}
                          className="w-full rounded-lg bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-40"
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
