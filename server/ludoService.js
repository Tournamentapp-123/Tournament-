import crypto from 'node:crypto';
import {
  MODE_COLORS,
  normalizeLudoRules,
  pickBestBotMove,
  createInitialTokens,
  getLegalMoves,
  applyDiceRoll,
  applyTokenMove,
  computeStandings,
  getNextTurnUserId,
} from '../shared/ludoEngine.ts';

const TURN_DURATION_MS = 35000;
const BOT_ACTION_DELAY_MS = 750;
const BOT_PROFILES = [
  { username: 'cpu_blaster', displayName: 'Titan Bot (CPU)', avatarColor: '#FFB000' },
  { username: 'cpu_striker', displayName: 'Nova Bot (CPU)', avatarColor: '#008CFF' },
  { username: 'cpu_shadow', displayName: 'Viper Bot (CPU)', avatarColor: '#13C600' },
];

function generateId(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function generateRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return code;
}

export function createLudoService(store, broadcaster) {
  // broadcaster: { broadcastChannel(channel, event, data), sendToUser(userId, event, data), isUserOnlineInMatch(userId, matchId) }

  function sanitizeUser(u) {
    if (!u) return null;
    return {
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      role: u.role || 'player',
      avatarColor: u.avatarColor,
      eloRating: u.eloRating,
      arenaCoins: u.arenaCoins ?? 200,
      trophies: u.trophies,
      lastDailyClaimAt: u.lastDailyClaimAt ?? null,
    };
  }

  function getTurnDurationMs(match) {
    const sec = Number(match?.rules?.turnDurationSec);
    return Number.isFinite(sec) && sec >= 15 && sec <= 90 ? sec * 1000 : TURN_DURATION_MS;
  }

  function getMatchLegalMovesForCurrent(match) {
    if (match.status !== 'active' || match.turnPhase !== 'move') return [];
    const current = match.players.find((p) => p.userId === match.currentTurnUserId);
    if (!current) return [];
    return getLegalMoves(match.tokens, current.color, match.lastDiceValue, match.rules);
  }

  function enrichMatch(match) {
    if (!match) return null;
    return {
      ...match,
      rules: normalizeLudoRules(match.rules),
      legalMoves: getMatchLegalMovesForCurrent(match),
      serverTime: new Date().toISOString(),
    };
  }

  function createMatchFromPlayers({
    playersInfo,
    mode,
    matchType,
    rules = null,
    roomId = null,
    tournamentId = null,
    tournamentMatchId = null,
  }) {
    const db = store.getState();
    const normalizedRules = normalizeLudoRules(rules);
    const colors =
      mode === '4p' && playersInfo.length === 2
        ? ['red', 'yellow']
        : MODE_COLORS[mode].slice(0, playersInfo.length);

    const players = playersInfo.map((u, idx) => ({
      userId: u.id,
      username: u.username,
      displayName: u.displayName,
      avatarColor: u.avatarColor,
      eloRating: u.eloRating,
      seatIndex: idx,
      color: colors[idx],
      isBot: Boolean(u.isBot),
      connected: true,
      forfeited: false,
      missedTurns: 0,
      lastSeenAt: new Date().toISOString(),
    }));

    const tokens = createInitialTokens(players);
    const now = new Date();
    const match = {
      id: generateId('match'),
      roomId,
      tournamentId,
      tournamentMatchId,
      mode,
      matchType,
      rules: normalizedRules,
      status: 'active',
      players,
      tokens,
      currentTurnUserId: players[0].userId,
      turnPhase: 'roll',
      turnNumber: 1,
      consecutiveSixes: 0,
      lastDiceValue: null,
      lastEvent: 'match_started',
      turnDeadlineAt: new Date(now.getTime() + normalizedRules.turnDurationSec * 1000).toISOString(),
      botNextActionAt: players[0].isBot ? now.getTime() + BOT_ACTION_DELAY_MS : null,
      winnerId: null,
      standings: null,
      stateVersion: 1,
      moves: [
        {
          id: generateId('mv'),
          turnNumber: 1,
          userId: players[0].userId,
          actionType: 'match_started',
          message: `Match started (${mode.toUpperCase()}). ${players[0].displayName} rolls first!`,
          createdAt: now.toISOString(),
        },
      ],
      createdAt: now.toISOString(),
      finishedAt: null,
    };

    db.matches.unshift(match);
    store.save();
    return match;
  }

  function startComputerMatch(user, { mode = '2p', rules = null } = {}) {
    if (!['2p', '3p', '4p'].includes(mode)) throw new Error('Invalid mode');
    const botCount = mode === '4p' ? 3 : mode === '3p' ? 2 : 1;
    const bots = Array.from({ length: botCount }).map((_, idx) => {
      const profile = BOT_PROFILES[idx % BOT_PROFILES.length];
      return {
        id: `bot_${crypto.randomBytes(4).toString('hex')}`,
        username: `${profile.username}_${idx + 1}`,
        displayName: profile.displayName,
        avatarColor: profile.avatarColor,
        eloRating: 1000,
        isBot: true,
      };
    });

    const match = createMatchFromPlayers({
      playersInfo: [user, ...bots],
      mode,
      matchType: 'computer',
      rules,
    });
    return enrichMatch(match);
  }

  function recordMatchResult(match) {
    const db = store.getState();
    if (match.resultRecorded) return;
    match.resultRecorded = true;

    const winnerId = match.winnerId;
    const now = new Date().toISOString();
    const isPracticeComputer = match.matchType === 'computer';

    if (!isPracticeComputer) {
      for (const p of match.players) {
        if (p.isBot) continue;
        if (!db.stats[p.userId]) {
          db.stats[p.userId] = {
            userId: p.userId,
            matchesPlayed: 0,
            wins: 0,
            losses: 0,
            tokensCaptured: 0,
            tokensHomed: 0,
            sixesRolled: 0,
            eloRating: 1000,
            winStreak: 0,
            bestStreak: 0,
            updatedAt: now,
          };
        }
        const st = db.stats[p.userId];
        const userObj = db.users.find((u) => u.id === p.userId);
        st.matchesPlayed += 1;
        if (p.userId === winnerId) {
          st.wins += 1;
          st.winStreak += 1;
          st.bestStreak = Math.max(st.bestStreak, st.winStreak);
          st.eloRating += 25;
          if (userObj) {
            userObj.eloRating = st.eloRating;
            userObj.arenaCoins = (userObj.arenaCoins ?? 200) + 50;
          }
          if (!db.coinTransactions) db.coinTransactions = [];
          db.coinTransactions.unshift({
            id: generateId('coin'),
            userId: p.userId,
            title: `Ludo ${match.mode.toUpperCase()} Victory Reward`,
            amount: 50,
            type: 'match_win',
            createdAt: now,
          });
        } else {
          st.losses += 1;
          st.winStreak = 0;
          st.eloRating = Math.max(500, st.eloRating - 15);
          if (userObj) userObj.eloRating = st.eloRating;
        }
        st.updatedAt = now;
      }
    }

    const winnerPlayer = match.players.find((p) => p.userId === winnerId);
    db.matchHistory.unshift({
      id: generateId('hist'),
      matchId: match.id,
      mode: match.mode,
      matchType: match.matchType,
      tournamentId: match.tournamentId,
      winnerId,
      winnerName: winnerPlayer?.displayName || 'Winner',
      players: match.players.map((p) => ({
        userId: p.userId,
        username: p.username,
        displayName: p.displayName,
        color: p.color,
        isBot: Boolean(p.isBot),
      })),
      standings: match.standings,
      totalTurns: match.turnNumber,
      createdAt: match.createdAt,
      finishedAt: match.finishedAt || now,
    });
    if (db.matchHistory.length > 200) {
      db.matchHistory.length = 200;
    }

    if (match.roomId) {
      const room = db.rooms.find((r) => r.id === match.roomId);
      if (room) {
        room.status = 'finished';
        room.finishedAt = now;
        broadcaster.broadcastChannel('rooms', 'room_updated', room);
      }
    }

    if (match.tournamentId && match.tournamentMatchId) {
      advanceTournamentBracket(match.tournamentId, match.tournamentMatchId, winnerId);
    }

    store.save();
  }

  function advanceTournamentBracket(tournamentId, tMatchId, winnerId) {
    const db = store.getState();
    const tournament = db.tournaments.find((t) => t.id === tournamentId);
    if (!tournament) return;

    const tMatch = tournament.matches.find((m) => m.id === tMatchId);
    if (!tMatch || tMatch.status === 'completed') return;

    tMatch.winnerId = winnerId;
    tMatch.status = 'completed';

    for (const pid of tMatch.playerIds) {
      if (pid !== winnerId) {
        const part = tournament.participants.find((pt) => pt.userId === pid);
        if (part) {
          part.eliminated = true;
        }
      }
    }

    if (tMatch.nextTournamentMatchId) {
      const nextMatch = tournament.matches.find((m) => m.id === tMatch.nextTournamentMatchId);
      if (nextMatch) {
        if (!nextMatch.playerIds.includes(winnerId)) {
          nextMatch.playerIds.push(winnerId);
        }
        const requiredPlayers = tournament.mode === '4p' ? 4 : 2;
        if (nextMatch.playerIds.length >= requiredPlayers) {
          nextMatch.status = 'ready';
        }
      }
    } else {
      tournament.winnerId = winnerId;
      tournament.status = 'completed';
      tournament.completedAt = new Date().toISOString();

      const champPart = tournament.participants.find((pt) => pt.userId === winnerId);
      if (champPart) champPart.placement = 1;

      const champUser = db.users.find((u) => u.id === winnerId);
      if (champUser) {
        champUser.trophies = (champUser.trophies || 0) + 1;
      }
    }

    broadcaster.broadcastChannel('tournaments', 'tournament_updated', tournament);
    broadcaster.broadcastChannel(`tournament:${tournamentId}`, 'tournament_updated', tournament);
  }

  // --- ROOMS ---
  function listRooms() {
    const db = store.getState();
    return db.rooms.filter((r) => r.status === 'waiting' || r.status === 'playing').slice(0, 50);
  }

  function createRoom(user, { title, mode = '2p', visibility = 'private', rules = null }) {
    if (!['2p', '3p', '4p'].includes(mode)) throw new Error('Invalid mode');
    if (!['private', 'public'].includes(visibility)) throw new Error('Invalid visibility');

    const db = store.getState();
    let roomCode = generateRoomCode();
    while (db.rooms.some((r) => r.roomCode === roomCode && r.status === 'waiting')) {
      roomCode = generateRoomCode();
    }

    const now = new Date().toISOString();
    const room = {
      id: generateId('room'),
      roomCode,
      title: (title || `${user.displayName}'s Ludo Room`).trim().slice(0, 48),
      hostId: user.id,
      mode,
      visibility,
      rules: normalizeLudoRules(rules),
      status: 'waiting',
      maxPlayers: mode === '4p' ? 4 : mode === '3p' ? 3 : 2,
      matchId: null,
      players: [
        {
          userId: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarColor: user.avatarColor,
          eloRating: user.eloRating,
          seatIndex: 0,
          color: MODE_COLORS[mode][0],
          isReady: true,
          joinedAt: now,
        },
      ],
      createdAt: now,
    };

    db.rooms.unshift(room);
    store.save();
    broadcaster.broadcastChannel('rooms', 'room_created', room);
    return room;
  }

  function joinRoom(user, { roomId, roomCode }) {
    const db = store.getState();
    const room = db.rooms.find((r) =>
      roomId ? r.id === roomId : r.roomCode === String(roomCode || '').trim().toUpperCase()
    );
    if (!room) throw new Error('Room not found');

    const existing = room.players.find((p) => p.userId === user.id);
    if (existing) {
      return room;
    }

    if (room.status !== 'waiting') {
      throw new Error('Room has already started or finished');
    }
    if (room.players.length >= room.maxPlayers) {
      throw new Error('Room is full');
    }

    const takenSeats = new Set(room.players.map((p) => p.seatIndex));
    let seatIndex = 0;
    while (takenSeats.has(seatIndex)) seatIndex += 1;

    room.players.push({
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarColor: user.avatarColor,
      eloRating: user.eloRating,
      seatIndex,
      color: MODE_COLORS[room.mode][seatIndex],
      isReady: true,
      joinedAt: new Date().toISOString(),
    });
    room.players.sort((a, b) => a.seatIndex - b.seatIndex);

    store.save();
    broadcaster.broadcastChannel('rooms', 'room_updated', room);
    broadcaster.broadcastChannel(`room:${room.id}`, 'room_updated', room);
    return room;
  }

  function toggleRoomReady(user, roomId) {
    const db = store.getState();
    const room = db.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Room not found');
    const player = room.players.find((p) => p.userId === user.id);
    if (!player) throw new Error('Not in this room');
    player.isReady = !player.isReady;
    store.save();
    broadcaster.broadcastChannel('rooms', 'room_updated', room);
    broadcaster.broadcastChannel(`room:${room.id}`, 'room_updated', room);
    return room;
  }

  function leaveRoom(user, roomId) {
    const db = store.getState();
    const room = db.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Room not found');
    if (room.status !== 'waiting') {
      return room;
    }

    room.players = room.players.filter((p) => p.userId !== user.id);
    if (room.players.length === 0) {
      room.status = 'cancelled';
    } else if (room.hostId === user.id) {
      room.hostId = room.players[0].userId;
    }

    store.save();
    broadcaster.broadcastChannel('rooms', 'room_updated', room);
    broadcaster.broadcastChannel(`room:${room.id}`, 'room_updated', room);
    return room;
  }

  function startRoomMatch(user, roomId) {
    const db = store.getState();
    const room = db.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Room not found');
    if (room.hostId !== user.id) throw new Error('Only the room host can start the match');
    if (room.status === 'playing' && room.matchId) {
      return { room, match: enrichMatch(db.matches.find((m) => m.id === room.matchId)) };
    }
    if (room.status !== 'waiting') throw new Error('Room is not in waiting state');
    if (room.players.length < 2) throw new Error('Need at least 2 players to start');
    if (room.mode === '2p' && room.players.length !== 2) {
      throw new Error('2-Player room requires 2 players');
    }

    const playersInfo = room.players.map((rp) => {
      const u = db.users.find((usr) => usr.id === rp.userId);
      return u || {
        id: rp.userId,
        username: rp.username,
        displayName: rp.displayName,
        avatarColor: rp.avatarColor,
        eloRating: rp.eloRating,
      };
    });

    const match = createMatchFromPlayers({
      playersInfo,
      mode: room.mode,
      matchType: 'room',
      rules: room.rules,
      roomId: room.id,
    });

    room.status = 'playing';
    room.matchId = match.id;
    room.startedAt = new Date().toISOString();
    store.save();

    broadcaster.broadcastChannel('rooms', 'room_updated', room);
    broadcaster.broadcastChannel(`room:${room.id}`, 'room_started', { room, matchId: match.id });
    for (const p of room.players) {
      broadcaster.sendToUser(p.userId, 'match_found', {
        matchId: match.id,
        roomId: room.id,
        mode: match.mode,
      });
    }

    return { room, match: enrichMatch(match) };
  }

  // --- ONLINE MATCHMAKING ---
  function joinMatchmaking(user, mode = '2p') {
    if (!['2p', '3p', '4p'].includes(mode)) throw new Error('Invalid mode');
    const db = store.getState();

    // Clean any existing queue entry for this user
    db.matchmakingQueue = db.matchmakingQueue.filter((q) => q.userId !== user.id);

    const needed = mode === '4p' ? 4 : mode === '3p' ? 3 : 2;
    const waitingSameMode = db.matchmakingQueue.filter((q) => q.mode === mode);

    if (waitingSameMode.length >= needed - 1) {
      const selected = waitingSameMode.slice(0, needed - 1);
      const selectedIds = new Set(selected.map((s) => s.userId));
      db.matchmakingQueue = db.matchmakingQueue.filter((q) => !selectedIds.has(q.userId));

      const playersInfo = [
        ...selected.map((s) => db.users.find((u) => u.id === s.userId)).filter(Boolean),
        user,
      ];

      const match = createMatchFromPlayers({
        playersInfo,
        mode,
        matchType: 'matchmaking',
      });

      for (const p of playersInfo) {
        broadcaster.sendToUser(p.id, 'match_found', {
          matchId: match.id,
          mode: match.mode,
          matchType: 'matchmaking',
        });
      }

      return { matched: true, match: enrichMatch(match) };
    }

    const entry = {
      id: generateId('q'),
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      eloRating: user.eloRating,
      mode,
      createdAt: new Date().toISOString(),
    };
    db.matchmakingQueue.push(entry);
    store.save();

    return {
      matched: false,
      queueEntry: entry,
      searchingCount: db.matchmakingQueue.filter((q) => q.mode === mode).length,
    };
  }

  function leaveMatchmaking(user) {
    const db = store.getState();
    db.matchmakingQueue = db.matchmakingQueue.filter((q) => q.userId !== user.id);
    store.save();
    return { left: true };
  }

  function getMatchmakingStatus(user) {
    const db = store.getState();
    const entry = db.matchmakingQueue.find((q) => q.userId === user.id) || null;
    return {
      inQueue: Boolean(entry),
      entry,
      counts: {
        '2p': db.matchmakingQueue.filter((q) => q.mode === '2p').length,
        '3p': db.matchmakingQueue.filter((q) => q.mode === '3p').length,
        '4p': db.matchmakingQueue.filter((q) => q.mode === '4p').length,
      },
    };
  }

  // --- MATCH GAMEPLAY ---
  function getMatch(matchId) {
    const db = store.getState();
    const match = db.matches.find((m) => m.id === matchId);
    if (!match) return null;
    return enrichMatch(match);
  }

  function getUserActiveMatches(userId) {
    const db = store.getState();
    return db.matches
      .filter(
        (m) =>
          m.status === 'active' &&
          m.players.some((p) => p.userId === userId && !p.forfeited)
      )
      .map(enrichMatch);
  }

  function scheduleNextBotIfNeeded(match) {
    if (match.status !== 'active') {
      match.botNextActionAt = null;
      return;
    }
    const nextPlayer = match.players.find((p) => p.userId === match.currentTurnUserId);
    match.botNextActionAt = nextPlayer?.isBot ? Date.now() + BOT_ACTION_DELAY_MS : null;
  }

  function rollDice(userId, matchId, opts = {}) {
    const db = store.getState();
    const idx = db.matches.findIndex((m) => m.id === matchId);
    if (idx === -1) throw new Error('Match not found');

    const current = db.matches[idx];
    if (
      opts?.expectedVersion !== undefined &&
      opts.expectedVersion !== null &&
      Number(opts.expectedVersion) !== current.stateVersion
    ) {
      throw new Error('Duplicate or stale request ignored');
    }

    // Cryptographically secure dice roll 1..6
    const diceValue = crypto.randomInt(1, 7);

    const result = applyDiceRoll(current, userId, diceValue);
    const updated = {
      ...result.state,
      lastEvent: result.event,
      turnDeadlineAt: new Date(Date.now() + getTurnDurationMs(current)).toISOString(),
      moves: [...current.moves],
      resultRecorded: current.resultRecorded,
    };
    scheduleNextBotIfNeeded(updated);

    const player = updated.players.find((p) => p.userId === userId);
    if (player) {
      player.missedTurns = 0;
      player.lastSeenAt = new Date().toISOString();
    }

    if (diceValue === 6 && db.stats[userId] && !player?.isBot) {
      db.stats[userId].sixesRolled += 1;
    }

    let msg = `${player?.displayName || 'Player'} rolled a ${diceValue}`;
    if (result.event === 'three_sixes_forfeit') {
      msg = `${player?.displayName || 'Player'} rolled three 6s in a row! Turn forfeited.`;
    } else if (result.event === 'no_legal_moves') {
      msg = `${player?.displayName || 'Player'} rolled ${diceValue} — no legal moves.`;
    }

    updated.moves.push({
      id: generateId('mv'),
      turnNumber: current.turnNumber,
      userId,
      actionType: result.event,
      diceValue,
      message: msg,
      createdAt: new Date().toISOString(),
    });
    if (updated.moves.length > 150) {
      updated.moves = updated.moves.slice(-150);
    }

    db.matches[idx] = updated;
    store.save();

    const payload = enrichMatch(updated);
    broadcaster.broadcastChannel(`match:${matchId}`, 'match_update', payload);
    return { diceValue, event: result.event, match: payload };
  }

  function moveToken(userId, matchId, tokenIndex, opts = {}) {
    const db = store.getState();
    const idx = db.matches.findIndex((m) => m.id === matchId);
    if (idx === -1) throw new Error('Match not found');

    const current = db.matches[idx];
    if (
      opts?.expectedVersion !== undefined &&
      opts.expectedVersion !== null &&
      Number(opts.expectedVersion) !== current.stateVersion
    ) {
      throw new Error('Duplicate or stale move ignored');
    }

    const result = applyTokenMove(current, userId, Number(tokenIndex));
    const updated = {
      ...result.state,
      lastEvent: result.matchFinished
        ? 'match_finished'
        : result.capturedTokens.length > 0
          ? 'token_captured'
          : result.move.willReachHome
            ? 'token_homed'
            : 'token_moved',
      turnDeadlineAt: result.matchFinished
        ? null
        : new Date(Date.now() + getTurnDurationMs(current)).toISOString(),
      moves: [...current.moves],
      resultRecorded: current.resultRecorded,
    };
    scheduleNextBotIfNeeded(updated);

    const player = updated.players.find((p) => p.userId === userId);
    if (player) {
      player.missedTurns = 0;
      player.lastSeenAt = new Date().toISOString();
    }

    if (db.stats[userId] && !player?.isBot) {
      if (result.capturedTokens.length > 0) {
        db.stats[userId].tokensCaptured += result.capturedTokens.length;
      }
      if (result.move.toProgress === 56) {
        db.stats[userId].tokensHomed += 1;
      }
    }

    let msg = `${player?.displayName || 'Player'} moved token #${Number(tokenIndex) + 1}`;
    if (result.move.isExitYard) {
      msg = `${player?.displayName || 'Player'} deployed token #${Number(tokenIndex) + 1} onto the board!`;
    } else if (result.move.toProgress === 56) {
      msg = `${player?.displayName || 'Player'} got token #${Number(tokenIndex) + 1} HOME!`;
    }
    if (result.capturedTokens.length > 0) {
      msg += ` Captured ${result.capturedTokens.length} opponent token!`;
    }
    if (result.matchFinished) {
      msg = `${player?.displayName || 'Player'} won the match!`;
    }

    updated.moves.push({
      id: generateId('mv'),
      turnNumber: current.turnNumber,
      userId,
      actionType: 'move',
      diceValue: current.lastDiceValue,
      tokenIndex: Number(tokenIndex),
      fromProgress: result.move.fromProgress,
      toProgress: result.move.toProgress,
      capturedTokens: result.capturedTokens,
      message: msg,
      createdAt: new Date().toISOString(),
    });
    if (updated.moves.length > 150) {
      updated.moves = updated.moves.slice(-150);
    }

    db.matches[idx] = updated;

    if (result.matchFinished) {
      recordMatchResult(updated);
    } else {
      store.save();
    }

    const payload = enrichMatch(updated);
    broadcaster.broadcastChannel(`match:${matchId}`, 'match_update', payload);
    return { ...result, match: payload };
  }

  function forfeitMatch(userId, matchId) {
    const db = store.getState();
    const match = db.matches.find((m) => m.id === matchId);
    if (!match) throw new Error('Match not found');
    if (match.status !== 'active') return enrichMatch(match);

    const player = match.players.find((p) => p.userId === userId);
    if (!player) throw new Error('Not a participant');
    player.forfeited = true;

    const remaining = match.players.filter((p) => !p.forfeited);
    match.stateVersion += 1;
    match.moves.push({
      id: generateId('mv'),
      turnNumber: match.turnNumber,
      userId,
      actionType: 'forfeit',
      message: `${player.displayName} forfeited the match.`,
      createdAt: new Date().toISOString(),
    });

    if (remaining.length <= 1) {
      const winner = remaining[0] || match.players[0];
      match.status = 'finished';
      match.turnPhase = 'finished';
      match.winnerId = winner.userId;
      match.lastEvent = 'match_finished';
      match.finishedAt = new Date().toISOString();
      match.turnDeadlineAt = null;
      match.standings = computeStandings(match.players, match.tokens, winner.userId);
      recordMatchResult(match);
    } else {
      if (match.currentTurnUserId === userId) {
        match.currentTurnUserId = getNextTurnUserId(match.players, userId);
        match.turnPhase = 'roll';
        match.consecutiveSixes = 0;
        match.turnNumber += 1;
        match.turnDeadlineAt = new Date(Date.now() + TURN_DURATION_MS).toISOString();
      }
      store.save();
    }

    const payload = enrichMatch(match);
    broadcaster.broadcastChannel(`match:${matchId}`, 'match_update', payload);
    return payload;
  }

  function setPlayerPresence(userId, matchId, connected) {
    const db = store.getState();
    const match = db.matches.find((m) => m.id === matchId);
    if (!match) return;
    const player = match.players.find((p) => p.userId === userId);
    if (!player) return;
    if (player.connected === connected) return;
    player.connected = connected;
    player.lastSeenAt = new Date().toISOString();
    store.save();
    broadcaster.broadcastChannel(`match:${matchId}`, 'match_update', enrichMatch(match));
  }

  function processTurnTimeouts() {
    const db = store.getState();
    const nowMs = Date.now();
    for (const match of db.matches) {
      if (match.status !== 'active' || !match.turnDeadlineAt) continue;
      if (new Date(match.turnDeadlineAt).getTime() > nowMs) continue;

      const currentPlayer = match.players.find((p) => p.userId === match.currentTurnUserId);
      if (!currentPlayer) continue;

      currentPlayer.missedTurns = (currentPlayer.missedTurns || 0) + 1;

      if (currentPlayer.missedTurns >= 3) {
        forfeitMatch(currentPlayer.userId, match.id);
        continue;
      }

      if (match.turnPhase === 'move') {
        const legal = getLegalMoves(
          match.tokens,
          currentPlayer.color,
          match.lastDiceValue,
          match.rules
        );
        if (legal.length > 0) {
          moveToken(currentPlayer.userId, match.id, legal[0].tokenIndex);
          continue;
        }
      }

      // Skip turn on roll timeout
      match.stateVersion += 1;
      match.turnPhase = 'roll';
      match.consecutiveSixes = 0;
      match.turnNumber += 1;
      match.lastEvent = 'timeout_skip';
      match.currentTurnUserId = getNextTurnUserId(match.players, currentPlayer.userId);
      match.turnDeadlineAt = new Date(nowMs + getTurnDurationMs(match)).toISOString();
      scheduleNextBotIfNeeded(match);
      match.moves.push({
        id: generateId('mv'),
        turnNumber: match.turnNumber,
        userId: currentPlayer.userId,
        actionType: 'timeout_skip',
        message: `${currentPlayer.displayName} ran out of time — turn skipped.`,
        createdAt: new Date().toISOString(),
      });
      store.save();
      broadcaster.broadcastChannel(`match:${match.id}`, 'match_update', enrichMatch(match));
    }
  }

  function processBotTurns(forceNow = false) {
    const db = store.getState();
    const nowMs = Date.now();
    for (const match of db.matches) {
      if (match.status !== 'active') continue;
      const currentPlayer = match.players.find((p) => p.userId === match.currentTurnUserId);
      if (!currentPlayer?.isBot) continue;
      if (!forceNow && match.botNextActionAt && nowMs < match.botNextActionAt) continue;

      if (match.turnPhase === 'roll') {
        rollDice(currentPlayer.userId, match.id);
      } else if (match.turnPhase === 'move') {
        const bestMove = pickBestBotMove(
          match.tokens,
          currentPlayer.color,
          match.lastDiceValue,
          match.rules
        );
        if (bestMove) {
          moveToken(currentPlayer.userId, match.id, bestMove.tokenIndex);
        }
      }
    }
  }

  // --- TOURNAMENTS & BRACKETS ---
  function listTournaments() {
    const db = store.getState();
    return db.tournaments;
  }

  function getTournament(tournamentId) {
    const db = store.getState();
    return db.tournaments.find((t) => t.id === tournamentId) || null;
  }

  function createTournament(
    user,
    { title, description, mode = '2p', formatType = 'knockout', maxParticipants = 4 }
  ) {
    if (!['2p', '4p'].includes(mode)) throw new Error('Invalid tournament mode');
    if (!['knockout', 'league'].includes(formatType)) throw new Error('Invalid tournament format');
    const maxP = Number(maxParticipants);
    if (![4, 8].includes(maxP)) throw new Error('Bracket size must be 4 or 8');

    const db = store.getState();
    const tournament = {
      id: generateId('trn'),
      title: (title || 'Ludo Knockout Cup').trim().slice(0, 64),
      description: (description || 'Single-elimination esports bracket').trim().slice(0, 160),
      formatType,
      mode,
      maxParticipants: maxP,
      status: 'registration',
      createdBy: user.id,
      winnerId: null,
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      participants: [
        {
          userId: user.id,
          username: user.username,
          displayName: user.displayName,
          seed: 1,
          eliminated: false,
          placement: null,
          joinedAt: new Date().toISOString(),
        },
      ],
      matches: [],
    };

    db.tournaments.unshift(tournament);
    store.save();
    broadcaster.broadcastChannel('tournaments', 'tournament_created', tournament);
    return tournament;
  }

  function generateBracket(tournament) {
    const participants = [...tournament.participants];
    const now = new Date().toISOString();

    if (tournament.mode === '4p') {
      // 4p single table or 2 heats + final if 8 players
      if (participants.length <= 4) {
        const finalMatch = {
          id: generateId('tm'),
          tournamentId: tournament.id,
          roundNumber: 1,
          matchSlot: 1,
          playerIds: participants.map((p) => p.userId),
          ludoMatchId: null,
          winnerId: null,
          status: participants.length >= 2 ? 'ready' : 'pending',
          nextTournamentMatchId: null,
        };
        tournament.matches = [finalMatch];
      } else {
        const finalMatch = {
          id: generateId('tm'),
          tournamentId: tournament.id,
          roundNumber: 2,
          matchSlot: 1,
          playerIds: [],
          ludoMatchId: null,
          winnerId: null,
          status: 'pending',
          nextTournamentMatchId: null,
        };
        const heat1 = {
          id: generateId('tm'),
          tournamentId: tournament.id,
          roundNumber: 1,
          matchSlot: 1,
          playerIds: participants.slice(0, 4).map((p) => p.userId),
          ludoMatchId: null,
          winnerId: null,
          status: 'ready',
          nextTournamentMatchId: finalMatch.id,
        };
        const heat2 = {
          id: generateId('tm'),
          tournamentId: tournament.id,
          roundNumber: 1,
          matchSlot: 2,
          playerIds: participants.slice(4, 8).map((p) => p.userId),
          ludoMatchId: null,
          winnerId: null,
          status: 'ready',
          nextTournamentMatchId: finalMatch.id,
        };
        tournament.matches = [heat1, heat2, finalMatch];
      }
    } else {
      // 2p Single-elimination knockout bracket (4 or 8 slots)
      const bracketSize = participants.length <= 4 ? 4 : 8;
      const totalRounds = Math.log2(bracketSize);
      const rounds = [];

      // Create matches from final backward so nextTournamentMatchId links cleanly
      for (let r = totalRounds; r >= 1; r -= 1) {
        const count = Math.pow(2, totalRounds - r);
        const roundMatches = [];
        for (let slot = 1; slot <= count; slot += 1) {
          const nextRound = rounds[0];
          const nextMatch = nextRound ? nextRound[Math.floor((slot - 1) / 2)] : null;
          roundMatches.push({
            id: generateId('tm'),
            tournamentId: tournament.id,
            roundNumber: r,
            matchSlot: slot,
            playerIds: [],
            ludoMatchId: null,
            winnerId: null,
            status: 'pending',
            nextTournamentMatchId: nextMatch ? nextMatch.id : null,
          });
        }
        rounds.unshift(roundMatches);
      }

      // Seed round 1
      const round1 = rounds[0];
      for (let i = 0; i < round1.length; i += 1) {
        const p1 = participants[i * 2];
        const p2 = participants[i * 2 + 1];
        if (p1) round1[i].playerIds.push(p1.userId);
        if (p2) round1[i].playerIds.push(p2.userId);
        if (round1[i].playerIds.length === 2) {
          round1[i].status = 'ready';
        } else if (round1[i].playerIds.length === 1) {
          // Automatic BYE advance
          const byeWinner = round1[i].playerIds[0];
          round1[i].winnerId = byeWinner;
          round1[i].status = 'completed';
          const nextMatch = rounds[1]?.[Math.floor(i / 2)];
          if (nextMatch) {
            nextMatch.playerIds.push(byeWinner);
            if (nextMatch.playerIds.length === 2) nextMatch.status = 'ready';
          }
        }
      }

      tournament.matches = rounds.flat();
    }

    tournament.status = 'in_progress';
    tournament.startedAt = now;
  }

  function joinTournament(user, tournamentId) {
    const db = store.getState();
    const tournament = db.tournaments.find((t) => t.id === tournamentId);
    if (!tournament) throw new Error('Tournament not found');
    if (tournament.status !== 'registration') throw new Error('Registration closed');
    if (tournament.participants.some((p) => p.userId === user.id)) {
      return tournament;
    }
    if (tournament.participants.length >= tournament.maxParticipants) {
      throw new Error('Tournament is full');
    }

    tournament.participants.push({
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      seed: tournament.participants.length + 1,
      eliminated: false,
      placement: null,
      joinedAt: new Date().toISOString(),
    });

    if (tournament.participants.length >= tournament.maxParticipants) {
      generateBracket(tournament);
    }

    store.save();
    broadcaster.broadcastChannel('tournaments', 'tournament_updated', tournament);
    broadcaster.broadcastChannel(`tournament:${tournamentId}`, 'tournament_updated', tournament);
    return tournament;
  }

  function startTournament(user, tournamentId) {
    const db = store.getState();
    const tournament = db.tournaments.find((t) => t.id === tournamentId);
    if (!tournament) throw new Error('Tournament not found');
    if (tournament.createdBy !== user.id) {
      throw new Error('Only tournament creator can start early');
    }
    if (tournament.status !== 'registration') return tournament;
    if (tournament.participants.length < 2) {
      throw new Error('Need at least 2 participants to start');
    }
    generateBracket(tournament);
    store.save();
    broadcaster.broadcastChannel('tournaments', 'tournament_updated', tournament);
    broadcaster.broadcastChannel(`tournament:${tournamentId}`, 'tournament_updated', tournament);
    return tournament;
  }

  function launchTournamentMatch(user, tournamentId, tMatchId) {
    const db = store.getState();
    const tournament = db.tournaments.find((t) => t.id === tournamentId);
    if (!tournament) throw new Error('Tournament not found');
    const tMatch = tournament.matches.find((m) => m.id === tMatchId);
    if (!tMatch) throw new Error('Bracket match not found');

    if (tMatch.ludoMatchId) {
      return {
        tournament,
        match: enrichMatch(db.matches.find((m) => m.id === tMatch.ludoMatchId)),
      };
    }

    if (!tMatch.playerIds.includes(user.id)) {
      throw new Error('You are not assigned to this bracket match');
    }
    if (tMatch.status !== 'ready') {
      throw new Error('Match is waiting for opponent from previous round');
    }

    const playersInfo = tMatch.playerIds
      .map((pid) => db.users.find((u) => u.id === pid))
      .filter(Boolean);

    const match = createMatchFromPlayers({
      playersInfo,
      mode: tournament.mode,
      matchType: 'tournament',
      tournamentId: tournament.id,
      tournamentMatchId: tMatch.id,
    });

    tMatch.ludoMatchId = match.id;
    tMatch.status = 'active';
    store.save();

    broadcaster.broadcastChannel('tournaments', 'tournament_updated', tournament);
    broadcaster.broadcastChannel(`tournament:${tournamentId}`, 'tournament_updated', tournament);
    for (const pid of tMatch.playerIds) {
      broadcaster.sendToUser(pid, 'match_found', {
        matchId: match.id,
        tournamentId: tournament.id,
        tournamentMatchId: tMatch.id,
        mode: match.mode,
      });
    }

    return { tournament, match: enrichMatch(match) };
  }

  // --- STATS & HISTORY ---
  function getStatsAndHistory(userId) {
    const db = store.getState();
    const playerStats = db.stats[userId] || {
      userId,
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      tokensCaptured: 0,
      tokensHomed: 0,
      sixesRolled: 0,
      eloRating: 1000,
      winStreak: 0,
      bestStreak: 0,
    };

    const history = db.matchHistory
      .filter((h) => h.players.some((p) => p.userId === userId))
      .slice(0, 30);

    const leaderboard = db.users
      .map((u) => ({
        ...sanitizeUser(u),
        stats: db.stats[u.id] || null,
      }))
      .sort((a, b) => (b.eloRating || 0) - (a.eloRating || 0))
      .slice(0, 20);

    return {
      stats: playerStats,
      history,
      recentArenaMatches: db.matchHistory.slice(0, 15),
      leaderboard,
    };
  }

  function getLudoHistory(userId) {
    const db = store.getState();
    const myMatches = db.matchHistory.filter((h) => h.players.some((p) => p.userId === userId));
    const allMatches = db.matchHistory.slice(0, 50);
    return { myMatches, allMatches };
  }

  function deleteTournament(tournamentId) {
    const db = store.getState();
    if (!db.tournaments.some((t) => t.id === tournamentId)) {
      throw new Error('Ludo tournament not found');
    }
    db.tournaments = db.tournaments.filter((t) => t.id !== tournamentId);
    store.save();
    broadcaster.broadcastChannel('tournaments', 'tournament_deleted', { id: tournamentId });
    return { ok: true, id: tournamentId };
  }

  return {
    sanitizeUser,
    listRooms,
    createRoom,
    joinRoom,
    toggleRoomReady,
    leaveRoom,
    startRoomMatch,
    startComputerMatch,
    joinMatchmaking,
    leaveMatchmaking,
    getMatchmakingStatus,
    getMatch,
    getUserActiveMatches,
    rollDice,
    moveToken,
    forfeitMatch,
    setPlayerPresence,
    processTurnTimeouts,
    processBotTurns,
    listTournaments,
    getTournament,
    createTournament,
    deleteTournament,
    joinTournament,
    startTournament,
    launchTournamentMatch,
    getStatsAndHistory,
    getLudoHistory,
  };
}
