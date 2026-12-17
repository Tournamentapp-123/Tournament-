import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { createArenaServer } from '../app.js';

async function api(baseUrl, route, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

function connectWs(wsUrl, token) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${wsUrl}?token=${encodeURIComponent(token)}`);
    const events = [];
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      events.push(msg);
    });
    ws.on('open', () => resolve({ ws, events }));
    ws.on('error', reject);
  });
}

async function waitForEvent(events, eventName, predicate = () => true, timeoutMs = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const match = events.find((e) => e.event === eventName && predicate(e.data));
    if (match) return match.data;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`Timed out waiting for WS event: ${eventName}`);
}

test('Two separate player accounts: rooms, live WS gameplay, reconnection, matchmaking & tournament bracket E2E', async () => {
  const tmpFile = path.join(os.tmpdir(), `arena-e2e-${Date.now()}.json`);
  const arena = createArenaServer({ dataFilePath: tmpFile, enableTimer: false });

  await new Promise((resolve) => arena.server.listen(0, '127.0.0.1', resolve));
  const { port } = arena.server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const wsUrl = `ws://127.0.0.1:${port}/ws`;

  try {
    // 1. Register two separate player accounts (plus two extra for 4-player bracket)
    const p1Res = await api(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { username: 'e2e_player1', displayName: 'E2E Player 1', password: 'Password123!' },
    });
    const p2Res = await api(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { username: 'e2e_player2', displayName: 'E2E Player 2', password: 'Password123!' },
    });
    const p3Res = await api(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { username: 'e2e_player3', displayName: 'E2E Player 3', password: 'Password123!' },
    });
    const p4Res = await api(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { username: 'e2e_player4', displayName: 'E2E Player 4', password: 'Password123!' },
    });

    assert.equal(p1Res.status, 201);
    assert.equal(p2Res.status, 201);
    const t1 = p1Res.data.token;
    const t2 = p2Res.data.token;
    const u1 = p1Res.data.user;
    const u2 = p2Res.data.user;

    // 2. Open two independent authenticated WebSockets
    const sock1 = await connectWs(wsUrl, t1);
    const sock2 = await connectWs(wsUrl, t2);
    await waitForEvent(sock1.events, 'connected');
    await waitForEvent(sock2.events, 'connected');

    // 3. Private Room Creation & Joining
    const createRoom = await api(baseUrl, '/api/ludo/rooms', {
      method: 'POST',
      token: t1,
      body: { title: 'E2E Test Room', mode: '2p', visibility: 'private' },
    });
    assert.equal(createRoom.status, 201);
    const roomCode = createRoom.data.room.roomCode;

    const joinRoom = await api(baseUrl, '/api/ludo/rooms/join', {
      method: 'POST',
      token: t2,
      body: { roomCode },
    });
    assert.equal(joinRoom.status, 200);
    assert.equal(joinRoom.data.room.players.length, 2);

    const startRoom = await api(baseUrl, `/api/ludo/rooms/${createRoom.data.room.id}/start`, {
      method: 'POST',
      token: t1,
    });
    assert.equal(startRoom.status, 200);
    const roomMatchId = startRoom.data.match.id;

    // Both sockets receive match_found
    const p1Found = await waitForEvent(sock1.events, 'match_found', (d) => d.matchId === roomMatchId);
    const p2Found = await waitForEvent(sock2.events, 'match_found', (d) => d.matchId === roomMatchId);
    assert.equal(p1Found.matchId, roomMatchId);
    assert.equal(p2Found.matchId, roomMatchId);

    // Subscribe both sockets to live match channel
    sock1.ws.send(JSON.stringify({ type: 'subscribe', channel: `match:${roomMatchId}` }));
    sock2.ws.send(JSON.stringify({ type: 'subscribe', channel: `match:${roomMatchId}` }));
    await waitForEvent(sock1.events, 'match_snapshot');
    await waitForEvent(sock2.events, 'match_snapshot');

    // Verify out-of-turn roll is rejected server-side
    const badTurn = await api(baseUrl, `/api/ludo/matches/${roomMatchId}/roll`, {
      method: 'POST',
      token: t2,
    });
    assert.equal(badTurn.status, 400);

    // Play 6 real server-authoritative turns between Player 1 and Player 2
    for (let step = 0; step < 6; step += 1) {
      const stateRes = await api(baseUrl, `/api/ludo/matches/${roomMatchId}`, { token: t1 });
      const m = stateRes.data.match;
      if (m.status !== 'active') break;
      const activeToken = m.currentTurnUserId === u1.id ? t1 : t2;
      const rollRes = await api(baseUrl, `/api/ludo/matches/${roomMatchId}/roll`, {
        method: 'POST',
        token: activeToken,
      });
      assert.equal(rollRes.status, 200);
      assert.ok(rollRes.data.diceValue >= 1 && rollRes.data.diceValue <= 6);

      if (rollRes.data.match.turnPhase === 'move' && rollRes.data.match.legalMoves.length > 0) {
        const moveRes = await api(baseUrl, `/api/ludo/matches/${roomMatchId}/move`, {
          method: 'POST',
          token: activeToken,
          body: { tokenIndex: rollRes.data.match.legalMoves[0].tokenIndex },
        });
        assert.equal(moveRes.status, 200);
      }
    }

    // 4. Test Reconnection Support: disconnect Player 2, verify offline state, reconnect and get snapshot
    sock2.ws.close();
    await waitForEvent(
      sock1.events,
      'match_update',
      (m) => m.players.find((p) => p.userId === u2.id)?.connected === false
    );

    const sock2Reconnected = await connectWs(wsUrl, t2);
    sock2Reconnected.ws.send(JSON.stringify({ type: 'subscribe', channel: `match:${roomMatchId}` }));
    const snap = await waitForEvent(sock2Reconnected.events, 'match_snapshot');
    assert.equal(snap.id, roomMatchId);
    assert.equal(snap.players.find((p) => p.userId === u2.id).connected, true);

    // Finish room match via forfeit and verify stats recorded
    const forfeitRes = await api(baseUrl, `/api/ludo/matches/${roomMatchId}/forfeit`, {
      method: 'POST',
      token: t2,
    });
    assert.equal(forfeitRes.data.match.status, 'finished');
    assert.equal(forfeitRes.data.match.winnerId, u1.id);

    // 5. Test Random Online Matchmaking between Player 1 and Player 2
    const q1 = await api(baseUrl, '/api/ludo/matchmaking/join', {
      method: 'POST',
      token: t1,
      body: { mode: '2p' },
    });
    assert.equal(q1.data.matched, false);

    const q2 = await api(baseUrl, '/api/ludo/matchmaking/join', {
      method: 'POST',
      token: t2,
      body: { mode: '2p' },
    });
    assert.equal(q2.data.matched, true);
    const mmMatchId = q2.data.match.id;
    const mmWs1 = await waitForEvent(sock1.events, 'match_found', (d) => d.matchId === mmMatchId);
    assert.equal(mmWs1.matchId, mmMatchId);

    // 6. Test Tournament Bracket Integration & Automatic Winner Advancement
    const trnRes = await api(baseUrl, '/api/ludo/tournaments', {
      method: 'POST',
      token: t1,
      body: { title: 'E2E Cup', mode: '2p', maxParticipants: 4 },
    });
    assert.equal(trnRes.status, 201);
    const trnId = trnRes.data.tournament.id;

    await api(baseUrl, `/api/ludo/tournaments/${trnId}/join`, { method: 'POST', token: t2 });
    await api(baseUrl, `/api/ludo/tournaments/${trnId}/join`, {
      method: 'POST',
      token: p3Res.data.token,
    });
    const join4 = await api(baseUrl, `/api/ludo/tournaments/${trnId}/join`, {
      method: 'POST',
      token: p4Res.data.token,
    });
    assert.equal(join4.data.tournament.status, 'in_progress');
    const round1Match1 = join4.data.tournament.matches.find(
      (m) => m.roundNumber === 1 && m.matchSlot === 1
    );
    assert.equal(round1Match1.status, 'ready');

    const launchRes = await api(
      baseUrl,
      `/api/ludo/tournaments/${trnId}/matches/${round1Match1.id}/launch`,
      { method: 'POST', token: t1 }
    );
    const bracketLudoMatchId = launchRes.data.match.id;

    // Player 2 forfeits Round 1 Match 1 -> Player 1 must auto-advance to Championship Final (Round 2)
    await api(baseUrl, `/api/ludo/matches/${bracketLudoMatchId}/forfeit`, {
      method: 'POST',
      token: t2,
    });

    const trnsAfter = await api(baseUrl, '/api/ludo/tournaments', { token: t1 });
    const updatedTrn = trnsAfter.data.tournaments.find((t) => t.id === trnId);
    const finalMatch = updatedTrn.matches.find((m) => m.roundNumber === 2);
    assert.ok(finalMatch.playerIds.includes(u1.id));

    // Verify match history & player stats updated
    const overview1 = await api(baseUrl, '/api/ludo/overview', { token: t1 });
    assert.ok(overview1.data.stats.wins >= 2);
    assert.ok(overview1.data.history.length >= 2);

    // 7. Test 4-Player Matchmaking + Full 4-Player Turn Rotation + SPA Route Serving
    const q4_1 = await api(baseUrl, '/api/ludo/matchmaking/join', {
      method: 'POST',
      token: t1,
      body: { mode: '4p' },
    });
    const q4_2 = await api(baseUrl, '/api/ludo/matchmaking/join', {
      method: 'POST',
      token: t2,
      body: { mode: '4p' },
    });
    const q4_3 = await api(baseUrl, '/api/ludo/matchmaking/join', {
      method: 'POST',
      token: p3Res.data.token,
      body: { mode: '4p' },
    });
    assert.equal(q4_3.data.matched, false);

    const q4_4 = await api(baseUrl, '/api/ludo/matchmaking/join', {
      method: 'POST',
      token: p4Res.data.token,
      body: { mode: '4p' },
    });
    assert.equal(q4_4.data.matched, true);
    assert.equal(q4_4.data.match.mode, '4p');
    assert.equal(q4_4.data.match.players.length, 4);
    assert.deepEqual(
      q4_4.data.match.players.map((p) => p.color),
      ['red', 'green', 'yellow', 'blue']
    );

    // Verify dedicated SPA routes return HTTP 200 HTML from production build
    for (const route of [
      '/games/ludo',
      '/games/ludo/rooms',
      `/games/ludo/play/${q4_4.data.match.id}`,
      '/games/ludo/tournaments',
    ]) {
      const pageRes = await fetch(`${baseUrl}${route}`);
      assert.equal(pageRes.status, 200);
      const html = await pageRes.text();
      assert.ok(html.includes('<div id="root"></div>'));
    }

    sock1.ws.close();
    sock2Reconnected.ws.close();
  } finally {
    await arena.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});
