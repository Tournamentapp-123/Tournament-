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
      ['red', 'blue', 'yellow', 'green']
    );

    // Verify duplicate/stale stateVersion roll is blocked with 409
    const staleVersion = q4_4.data.match.stateVersion;
    const validRoll = await api(baseUrl, `/api/ludo/matches/${q4_4.data.match.id}/roll`, {
      method: 'POST',
      token: t1,
      body: { expectedVersion: staleVersion },
    });
    assert.equal(validRoll.status, 200);
    const dupRoll = await api(baseUrl, `/api/ludo/matches/${q4_4.data.match.id}/roll`, {
      method: 'POST',
      token: t1,
      body: { expectedVersion: staleVersion },
    });
    assert.equal(dupRoll.status, 409);

    // 7b. Test 3-Player Mode + Play vs Computer (CPU Bot Server Authoritative Turn)
    const cpuRes = await api(baseUrl, '/api/ludo/computer', {
      method: 'POST',
      token: t1,
      body: { mode: '3p', rules: { threeSixesForfeit: true, bonusTurnOnCapture: true } },
    });
    assert.equal(cpuRes.status, 201);
    assert.equal(cpuRes.data.match.mode, '3p');
    assert.equal(cpuRes.data.match.matchType, 'computer');
    assert.equal(cpuRes.data.match.players.length, 3);
    assert.deepEqual(
      cpuRes.data.match.players.map((p) => p.color),
      ['red', 'blue', 'yellow']
    );
    assert.equal(cpuRes.data.match.players[1].isBot, true);
    assert.equal(cpuRes.data.match.players[2].isBot, true);

    // Human rolls and completes move if legal (or advances to Bot 1); then run server bot ticks until turn rotates
    let cpuMatch = cpuRes.data.match;
    for (let k = 0; k < 5 && cpuMatch.currentTurnUserId === u1.id; k += 1) {
      const r = await api(baseUrl, `/api/ludo/matches/${cpuMatch.id}/roll`, {
        method: 'POST',
        token: t1,
        body: { expectedVersion: cpuMatch.stateVersion },
      });
      cpuMatch = r.data.match;
      if (cpuMatch.turnPhase === 'move' && cpuMatch.legalMoves.length > 0) {
        const mv = await api(baseUrl, `/api/ludo/matches/${cpuMatch.id}/move`, {
          method: 'POST',
          token: t1,
          body: {
            tokenIndex: cpuMatch.legalMoves[0].tokenIndex,
            expectedVersion: cpuMatch.stateVersion,
          },
        });
        cpuMatch = mv.data.match;
      }
    }
    if (cpuMatch.currentTurnUserId !== u1.id) {
      arena.ludoService.processBotTurns(true);
      arena.ludoService.processBotTurns(true);
      const afterBot = await api(baseUrl, `/api/ludo/matches/${cpuMatch.id}`, { token: t1 });
      assert.ok(afterBot.data.match.stateVersion > cpuMatch.stateVersion);
    }

    // 8. Verify Arena Dashboard, Daily Bonus Coins, Leaderboard & Profile Rename
    const dashRes = await api(baseUrl, '/api/arena/dashboard', { token: t1 });
    assert.equal(dashRes.status, 200);
    assert.ok(Array.isArray(dashRes.data.contests.ongoing));
    assert.ok(Array.isArray(dashRes.data.contests.result));

    const claimRes = await api(baseUrl, '/api/arena/claim-daily-coins', {
      method: 'POST',
      token: t1,
    });
    assert.equal(claimRes.status, 200);
    assert.equal(claimRes.data.claimed, 100);

    const renameRes = await api(baseUrl, '/api/arena/profile', {
      method: 'PATCH',
      token: t1,
      body: { displayName: 'Raja Pro' },
    });
    assert.equal(renameRes.status, 200);
    assert.equal(renameRes.data.user.displayName, 'Raja Pro');

    const lbRes = await api(baseUrl, '/api/arena/leaderboard?game=overall&period=all-time');
    assert.equal(lbRes.status, 200);
    assert.ok(lbRes.data.leaderboard.length >= 4);

    // 9. Verify Admin Authorization + Free Fire + BGMI Tournament Systems End-to-End
    const unauthAdmin = await api(baseUrl, '/api/admin/overview', { token: t1 });
    assert.equal(unauthAdmin.status, 403);

    const adminLogin = await api(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'arena_admin', password: 'ArenaAdmin123!' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    // Free Fire Squad Tournament Creation -> Team Reg -> Locked/Released Room -> Result Verify
    const ffTrn = await api(baseUrl, '/api/admin/tournaments', {
      method: 'POST',
      token: adminToken,
      body: {
        gameSlug: 'free-fire',
        name: 'E2E Free Fire Squad Cup',
        matchFormat: 'Full Map Squad',
        maxParticipants: 12,
        rewardPoints: 300,
      },
    });
    assert.equal(ffTrn.status, 201);
    const ffId = ffTrn.data.tournament.id;

    const ffReg1 = await api(baseUrl, `/api/tournaments/${ffId}/register`, {
      method: 'POST',
      token: t1,
      body: {
        inGameName: 'RajaFF',
        inGameId: '111222333',
        teamName: 'Team Raja',
      },
    });
    assert.equal(ffReg1.status, 201);
    const inviteCode = ffReg1.data.tournament.teams[0].inviteCode;

    // Duplicate registration prevented
    const ffDup = await api(baseUrl, `/api/tournaments/${ffId}/register`, {
      method: 'POST',
      token: t1,
      body: { inGameName: 'RajaFF', inGameId: '111222333' },
    });
    assert.equal(ffDup.status, 400);

    // Player 2 joins Team Raja via invite code
    const ffReg2 = await api(baseUrl, `/api/tournaments/${ffId}/register`, {
      method: 'POST',
      token: t2,
      body: {
        inGameName: 'NovaFF',
        inGameId: '444555666',
        joinInviteCode: inviteCode,
      },
    });
    assert.equal(ffReg2.status, 201);

    // Admin creates locked room -> Player cannot see credentials yet
    const futureRelease = new Date(Date.now() + 3600000).toISOString();
    const ffRoom = await api(baseUrl, '/api/admin/rooms', {
      method: 'POST',
      token: adminToken,
      body: {
        tournamentId: ffId,
        roomName: 'FF E2E Lobby',
        roomCodeId: 'FF-999111',
        roomPassword: 'SECRET',
        releaseAt: futureRelease,
        isReleased: false,
      },
    });
    assert.equal(ffRoom.status, 201);

    const ffLockedView = await api(baseUrl, `/api/tournaments/${ffId}`, { token: t1 });
    assert.equal(ffLockedView.data.tournament.rooms[0].credentialsVisible, false);
    assert.equal(ffLockedView.data.tournament.rooms[0].roomCodeId, null);

    // Admin releases room with NO players selected yet -> still hidden from EVERYONE (registered u1, u2 & stranger p3)
    await api(baseUrl, `/api/admin/rooms/${ffRoom.data.room.id}/release`, {
      method: 'POST',
      token: adminToken,
      body: { release: true },
    });
    const ffNoOneSelectedView = await api(baseUrl, `/api/tournaments/${ffId}`, { token: t1 });
    assert.equal(ffNoOneSelectedView.data.tournament.rooms[0].credentialsVisible, false);
    assert.equal(ffNoOneSelectedView.data.tournament.rooms[0].roomCodeId, null);
    assert.equal(ffNoOneSelectedView.data.tournament.rooms[0].roomPassword, null);

    // Admin selects ONLY u1 -> u1 sees Room ID & Password; registered u2 & stranger p3 stay hidden
    const restrictRes = await api(baseUrl, `/api/admin/rooms/${ffRoom.data.room.id}/players`, {
      method: 'PATCH',
      token: adminToken,
      body: { assignedUserIds: [u1.id] },
    });
    assert.equal(restrictRes.status, 200);
    const ffU1View = await api(baseUrl, `/api/tournaments/${ffId}`, { token: t1 });
    assert.equal(ffU1View.data.tournament.rooms[0].credentialsVisible, true);
    assert.equal(ffU1View.data.tournament.rooms[0].roomCodeId, 'FF-999111');
    const ffU2BlockedView = await api(baseUrl, `/api/tournaments/${ffId}`, { token: t2 });
    assert.equal(ffU2BlockedView.data.tournament.rooms[0].credentialsVisible, false);
    assert.equal(ffU2BlockedView.data.tournament.rooms[0].isAssignedViewer, false);
    assert.equal(ffU2BlockedView.data.tournament.rooms[0].roomCodeId, null);
    assert.equal(ffU2BlockedView.data.tournament.rooms[0].roomPassword, null);

    const ffStrangerView = await api(baseUrl, `/api/tournaments/${ffId}`, {
      token: p3Res.data.token,
    });
    assert.equal(ffStrangerView.data.tournament.rooms[0].credentialsVisible, false);
    assert.equal(ffStrangerView.data.tournament.rooms[0].roomCodeId, null);
    assert.equal(ffStrangerView.data.tournament.rooms[0].roomPassword, null);

    // Admin adds u2 to selected list -> u2 now sees credentials
    await api(baseUrl, `/api/admin/rooms/${ffRoom.data.room.id}/players`, {
      method: 'PATCH',
      token: adminToken,
      body: { assignedUserIds: [u1.id, u2.id] },
    });
    const ffU2AllowedView = await api(baseUrl, `/api/tournaments/${ffId}`, { token: t2 });
    assert.equal(ffU2AllowedView.data.tournament.rooms[0].credentialsVisible, true);
    assert.equal(ffU2AllowedView.data.tournament.rooms[0].roomCodeId, 'FF-999111');

    // Player submits Free Fire result -> Admin verifies -> Leaderboard updates
    const ffSubmit = await api(baseUrl, `/api/tournaments/${ffId}/results`, {
      method: 'POST',
      token: t1,
      body: { placement: 1, kills: 6 },
    });
    assert.equal(ffSubmit.status, 201);
    assert.equal(ffSubmit.data.result.totalPoints, 160);

    const ffVerify = await api(
      baseUrl,
      `/api/admin/results/${ffSubmit.data.result.id}/verify`,
      { method: 'POST', token: adminToken, body: { approve: true } }
    );
    assert.equal(ffVerify.status, 200);
    assert.equal(ffVerify.data.result.verified, true);

    const ffLb = await api(baseUrl, '/api/arena/leaderboard?game=free-fire&period=all-time');
    assert.ok(ffLb.data.leaderboard.some((r) => r.id === u1.id && r.totalPoints >= 160));

    // BGMI Tournament Creation -> Registration -> Result Verification
    const bgmiTrn = await api(baseUrl, '/api/admin/tournaments', {
      method: 'POST',
      token: adminToken,
      body: {
        gameSlug: 'bgmi',
        name: 'E2E BGMI Solo Cup',
        matchFormat: 'Solo',
        maxParticipants: 20,
        rewardPoints: 250,
      },
    });
    assert.equal(bgmiTrn.status, 201);
    const bgmiId = bgmiTrn.data.tournament.id;

    const bgmiReg = await api(baseUrl, `/api/tournaments/${bgmiId}/register`, {
      method: 'POST',
      token: t2,
      body: { inGameName: 'P2BGMI', inGameId: '777888999' },
    });
    assert.equal(bgmiReg.status, 201);

    const bgmiSubmit = await api(baseUrl, `/api/tournaments/${bgmiId}/results`, {
      method: 'POST',
      token: t2,
      body: { placement: 1, kills: 4 },
    });
    await api(baseUrl, `/api/admin/results/${bgmiSubmit.data.result.id}/verify`, {
      method: 'POST',
      token: adminToken,
      body: { approve: true },
    });
    const bgmiLb = await api(baseUrl, '/api/arena/leaderboard?game=bgmi&period=all-time');
    assert.ok(bgmiLb.data.leaderboard.some((r) => r.id === u2.id && r.totalPoints >= 140));

    // 10. Test Free Fire ₹400 Squad Cup UPI QR Payment + Admin Approval Workflow
    const payCfg = await api(baseUrl, '/api/admin/payment-settings', {
      method: 'PATCH',
      token: adminToken,
      body: { upiId: 'arena@upi', merchantName: 'ESPORTS ARENA' },
    });
    assert.equal(payCfg.status, 200);
    assert.equal(payCfg.data.paymentSettings.upiId, 'arena@upi');

    const paidCup = await api(baseUrl, '/api/admin/tournaments', {
      method: 'POST',
      token: adminToken,
      body: {
        gameSlug: 'free-fire',
        name: '12-Team Full Map Squad Cup',
        matchFormat: 'Full Map Squad',
        maxParticipants: 48,
        teamLimit: 12,
        playersPerTeam: 4,
        entryFeeInr: 400,
        firstPrizeInr: 2500,
        secondPrizeInr: 1500,
      },
    });
    assert.equal(paidCup.status, 201);
    const paidCupId = paidCup.data.tournament.id;
    assert.equal(paidCup.data.tournament.paymentUpiId, 'arena@upi');

    // Without UTR paymentRef -> blocked
    const noUtrReg = await api(baseUrl, `/api/tournaments/${paidCupId}/register`, {
      method: 'POST',
      token: t1,
      body: { inGameName: 'KingFF', inGameId: '101010', teamName: 'Alpha4' },
    });
    assert.equal(noUtrReg.status, 400);

    // With UTR paymentRef -> pending_payment until Admin approves
    const utrReg = await api(baseUrl, `/api/tournaments/${paidCupId}/register`, {
      method: 'POST',
      token: t1,
      body: {
        inGameName: 'KingFF',
        inGameId: '101010',
        teamName: 'Alpha4',
        paymentRef: 'UTR435219084712',
        members: [
          { inGameName: 'P2', inGameId: '202020' },
          { inGameName: 'P3', inGameId: '303030' },
          { inGameName: 'P4', inGameId: '404040' },
        ],
      },
    });
    assert.equal(utrReg.status, 201);
    assert.equal(utrReg.data.registration.status, 'pending_payment');
    assert.equal(utrReg.data.tournament.isPaymentApproved, false);

    // Admin approves payment -> player sees Registration Successfully Confirmed!
    const approvePay = await api(
      baseUrl,
      `/api/admin/registrations/${utrReg.data.registration.id}/verify-payment`,
      { method: 'POST', token: adminToken, body: { approve: true } }
    );
    assert.equal(approvePay.status, 200);
    assert.equal(approvePay.data.registration.status, 'registered');
    assert.equal(approvePay.data.registration.paymentStatus, 'approved');

    const afterApproveView = await api(baseUrl, `/api/tournaments/${paidCupId}`, { token: t1 });
    assert.equal(afterApproveView.data.tournament.isPaymentApproved, true);

    // 11. Test Admin Delete (Role Guard + Room Delete + Cascading Tournament Delete)
    const nonAdminDel = await api(baseUrl, `/api/admin/tournaments/${paidCupId}`, {
      method: 'DELETE',
      token: t1,
    });
    assert.equal(nonAdminDel.status, 403);

    const delRoomRes = await api(baseUrl, `/api/admin/rooms/${ffRoom.data.room.id}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delRoomRes.status, 200);
    assert.equal(delRoomRes.data.ok, true);

    const delCupRes = await api(baseUrl, `/api/admin/tournaments/${paidCupId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delCupRes.status, 200);
    assert.equal(delCupRes.data.ok, true);

    const deletedCupView = await api(baseUrl, `/api/tournaments/${paidCupId}`, { token: t1 });
    assert.equal(deletedCupView.status, 404);

    // 12. Test Public Privacy Policy / Helpline Contact Settings & Support Tickets
    const siteInfoRes = await api(baseUrl, '/api/public/site-info');
    assert.equal(siteInfoRes.status, 200);
    assert.equal(siteInfoRes.data.siteSettings.publisherName, 'ESPORTS ARENA India');
    assert.ok(siteInfoRes.data.siteSettings.helplinePhone.includes('9827375875'));

    const updateSiteRes = await api(baseUrl, '/api/admin/site-settings', {
      method: 'PATCH',
      token: adminToken,
      body: { supportEmail: 'help@esportsarena.in' },
    });
    assert.equal(updateSiteRes.status, 200);
    assert.equal(updateSiteRes.data.siteSettings.supportEmail, 'help@esportsarena.in');

    const submitTicketRes = await api(baseUrl, '/api/public/support-tickets', {
      method: 'POST',
      body: {
        name: 'Squad Captain',
        contact: '9827375875',
        category: 'UPI Payment / UTR Approval',
        subject: 'Verify my squad payment',
        message: 'UTR 435219084712 paid for Free Fire Cup.',
      },
    });
    assert.equal(submitTicketRes.status, 201);
    const ticketId = submitTicketRes.data.ticket.id;

    const resolveTicketRes = await api(baseUrl, `/api/admin/support-tickets/${ticketId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'resolved' },
    });
    assert.equal(resolveTicketRes.status, 200);
    assert.equal(resolveTicketRes.data.ticket.status, 'resolved');

    const delTicketRes = await api(baseUrl, `/api/admin/support-tickets/${ticketId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delTicketRes.status, 200);
    assert.equal(delTicketRes.data.ok, true);

    // 13. Test Free Squad Tournament, WhatsApp Group Link, League & VS Fixtures + Multi-Match Point Table
    const freeLeague = await api(baseUrl, '/api/admin/tournaments', {
      method: 'POST',
      token: adminToken,
      body: {
        gameSlug: 'free-fire',
        name: 'Free 12-Team League Cup',
        matchFormat: 'Full Map Squad',
        maxParticipants: 48,
        teamLimit: 12,
        playersPerTeam: 4,
        entryFeeInr: 0,
      },
    });
    assert.equal(freeLeague.status, 201);
    const leagueId = freeLeague.data.tournament.id;
    assert.ok(freeLeague.data.tournament.whatsappGroupUrl.includes('chat.whatsapp.com'));

    const team1Reg = await api(baseUrl, `/api/tournaments/${leagueId}/register`, {
      method: 'POST',
      token: t1,
      body: {
        inGameName: 'AlphaCap',
        inGameId: '111001',
        teamName: 'Team Alpha',
        members: [{ inGameName: 'Alpha2', inGameId: '111002' }],
      },
    });
    assert.equal(team1Reg.status, 201);
    assert.equal(team1Reg.data.registration.status, 'registered');
    assert.equal(team1Reg.data.tournament.teams[0].slotNumber, 1);

    const team2Reg = await api(baseUrl, `/api/tournaments/${leagueId}/register`, {
      method: 'POST',
      token: t2,
      body: {
        inGameName: 'BravoCap',
        inGameId: '222001',
        teamName: 'Team Bravo',
      },
    });
    assert.equal(team2Reg.status, 201);
    assert.equal(team2Reg.data.tournament.teams[1].slotNumber, 2);

    const genLeagueFx = await api(baseUrl, `/api/admin/tournaments/${leagueId}/fixtures/generate`, {
      method: 'POST',
      token: adminToken,
      body: { mode: 'league_full_map' },
    });
    assert.equal(genLeagueFx.status, 200);
    assert.equal(genLeagueFx.data.tournament.fixtures.length, 3);

    const genVsFx = await api(baseUrl, `/api/admin/tournaments/${leagueId}/fixtures/generate`, {
      method: 'POST',
      token: adminToken,
      body: { mode: 'team_vs_team' },
    });
    assert.equal(genVsFx.status, 200);
    const vsFx = genVsFx.data.tournament.fixtures.find((f) => f.mode === 'team_vs_team');
    assert.ok(vsFx);

    // Record Match 1 + Match 2 scores -> Point Table accumulates both matches
    const teamAId = vsFx.teamA.id;
    const pt1 = await api(baseUrl, `/api/admin/tournaments/${leagueId}/point-entry`, {
      method: 'POST',
      token: adminToken,
      body: { matchLabel: 'League Match 1 (Bermuda)', competitorId: teamAId, placement: 1, kills: 5 },
    });
    assert.equal(pt1.status, 200);

    const pt2 = await api(baseUrl, `/api/admin/tournaments/${leagueId}/point-entry`, {
      method: 'POST',
      token: adminToken,
      body: { matchLabel: 'League Match 2 (Purgatory)', competitorId: teamAId, placement: 2, kills: 3 },
    });
    assert.equal(pt2.status, 200);
    const topStanding = pt2.data.tournament.standings[0];
    assert.equal(topStanding.matchesPlayed, 2);
    assert.equal(topStanding.booyahs, 1);
    assert.equal(topStanding.kills, 8);
    assert.equal(topStanding.totalPoints, 255); // (100+50) + (75+30)

    const koRes = await api(baseUrl, `/api/admin/tournaments/${leagueId}/fixtures/generate`, {
      method: 'POST',
      token: adminToken,
      body: { mode: 'knockout_top', topCount: 2 },
    });
    assert.equal(koRes.status, 200);
    assert.ok(koRes.data.tournament.fixtures.some((f) => f.mode === 'knockout_top'));

    // Verify 4v4 Round 2 rotation, 4v4 VS Knockout & Bulk Score Save
    const round2Res = await api(baseUrl, `/api/admin/tournaments/${leagueId}/fixtures/generate`, {
      method: 'POST',
      token: adminToken,
      body: { mode: 'team_vs_team' },
    });
    assert.equal(round2Res.status, 200);
    assert.ok(
      round2Res.data.tournament.fixtures.some(
        (f) => f.roundLabel === '4v4 League Round 2' && Boolean(f.teamA?.userId)
      )
    );

    const vsKoRes = await api(baseUrl, `/api/admin/tournaments/${leagueId}/fixtures/generate`, {
      method: 'POST',
      token: adminToken,
      body: { mode: 'knockout_top', topCount: 2, knockoutStyle: 'vs' },
    });
    assert.equal(vsKoRes.status, 200);
    assert.ok(
      vsKoRes.data.tournament.fixtures.some((f) => f.roundLabel.includes('Grand Final 4v4'))
    );

    const bulkRes = await api(baseUrl, `/api/admin/tournaments/${leagueId}/point-entry/bulk`, {
      method: 'POST',
      token: adminToken,
      body: {
        matchLabel: 'League Match 3 (Kalahari)',
        rows: [
          { competitorId: vsFx.teamA.id, placement: 1, kills: 4 },
          { competitorId: vsFx.teamB.id, placement: 2, kills: 2 },
        ],
      },
    });
    assert.equal(bulkRes.status, 200);
    assert.equal(bulkRes.data.tournament.standings[0].matchesPlayed, 3);

    // Verify all dedicated SPA routes return HTTP 200 HTML from production build
    for (const route of [
      '/',
      '/privacy-policy',
      '/terms',
      '/contact',
      '/support',
      '/games/free-fire',
      '/games/bgmi',
      '/promotions',
      '/leaderboard',
      '/rewards',
      '/profile',
      '/admin',
      '/games/ludo',
      '/games/ludo/rooms',
      `/games/ludo/play/${q4_4.data.match.id}`,
      '/games/ludo/tournaments',
      '/games/ludo/history',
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
