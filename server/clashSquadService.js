import crypto from 'node:crypto';

function id(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function isClashSquadTournament(trn) {
  if (!trn || trn.gameSlug !== 'free-fire') return false;
  return /clash\s*squad/i.test(trn.matchFormat || '') || trn.stageFormat === 'cs_4v4_12team';
}

export function getApprovedTeams(db, tournamentId) {
  const teams = db.teams.filter((tm) => tm.tournamentId === tournamentId);
  const regs = db.registrations.filter((r) => r.tournamentId === tournamentId);
  return teams
    .filter((tm) => {
      if (tm.approvalStatus === 'rejected') return false;
      if (tm.approvalStatus === 'approved') return true;
      const capReg = regs.find((r) => r.teamId === tm.id && r.userId === tm.captainId);
      if (tm.approvalStatus === 'pending' || tm.approvalStatus === 'pending_payment') return false;
      return capReg ? capReg.status === 'registered' : false;
    })
    .sort((a, b) => Number(a.slotNumber || 999) - Number(b.slotNumber || 999));
}

export function getTeamMemberUserIds(team, db) {
  const ids = new Set();
  if (!team) return [];
  if (team.captainId) ids.add(team.captainId);
  for (const mem of team.members || []) {
    if (mem?.userId) ids.add(mem.userId);
  }
  for (const reg of db.registrations || []) {
    if (reg.teamId === team.id && reg.userId && reg.status === 'registered') {
      ids.add(reg.userId);
    }
  }
  return Array.from(ids);
}

function snapshotTeam(team, fallbackRank = null) {
  if (!team) return null;
  return {
    teamId: team.id,
    userId: team.captainId || null,
    teamName: team.teamName,
    logoUrl: team.logoUrl || '',
    slotNumber: Number(team.slotNumber || 0),
    leagueRank: fallbackRank,
    captainContact: team.captainContact || '',
    players: (team.members || []).map((m) => ({
      id: m.id,
      userId: m.userId || null,
      inGameName: m.inGameName,
      inGameId: m.inGameId,
      role: m.role || 'member',
    })),
  };
}

function getHeadToHeadWinner(matches, teamAId, teamBId) {
  for (const m of matches) {
    if (m.status !== 'completed' || !m.winnerTeamId) continue;
    const a = m.teamA?.teamId;
    const b = m.teamB?.teamId;
    if ((a === teamAId && b === teamBId) || (a === teamBId && b === teamAId)) {
      return m.winnerTeamId;
    }
  }
  return null;
}

export function computeCsLeagueStandings(trn, db) {
  const cs = trn.csState || {};
  const qualifiedSet = new Set(cs.qualifiedTeamIds || []);

  if (cs.leagueFrozen && Array.isArray(cs.frozenStandings) && cs.frozenStandings.length > 0) {
    return cs.frozenStandings.map((row) => ({
      ...row,
      isQualified: qualifiedSet.has(row.teamId),
    }));
  }

  const approvedTeams = getApprovedTeams(db, trn.id);
  const leagueMatches = (cs.matches || []).filter(
    (m) => m.stage === 'round_1' || m.stage === 'round_2'
  );

  const byTeam = new Map();
  for (const tm of approvedTeams) {
    byTeam.set(tm.id, {
      teamId: tm.id,
      teamName: tm.teamName,
      logoUrl: tm.logoUrl || '',
      slotNumber: Number(tm.slotNumber || 0),
      played: 0,
      wins: 0,
      losses: 0,
      points: 0,
      isQualified: qualifiedSet.has(tm.id),
    });
  }

  for (const m of leagueMatches) {
    if (m.status !== 'completed' || !m.winnerTeamId) continue;
    const winRow = byTeam.get(m.winnerTeamId);
    const loseId =
      m.loserTeamId ||
      (m.teamA?.teamId === m.winnerTeamId ? m.teamB?.teamId : m.teamA?.teamId);
    const loseRow = loseId ? byTeam.get(loseId) : null;
    if (winRow) {
      winRow.played += 1;
      winRow.wins += 1;
      winRow.points = Math.min(200, winRow.points + 100);
    }
    if (loseRow) {
      loseRow.played += 1;
      loseRow.losses += 1;
    }
  }

  const manualOrder = Array.isArray(cs.tieBreakOrder) ? cs.tieBreakOrder : [];
  const rows = Array.from(byTeam.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;

    if ((trn.tieBreakRule || 'head_to_head') === 'head_to_head') {
      const h2h = getHeadToHeadWinner(leagueMatches, a.teamId, b.teamId);
      if (h2h === a.teamId) return -1;
      if (h2h === b.teamId) return 1;
    }

    if (manualOrder.length > 0) {
      const idxA = manualOrder.indexOf(a.teamId);
      const idxB = manualOrder.indexOf(b.teamId);
      if (idxA !== -1 && idxB !== -1 && idxA !== idxB) return idxA - idxB;
    }

    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.slotNumber - b.slotNumber;
  });

  return rows.map((row, idx) => ({
    ...row,
    rank: idx + 1,
    isQualified: qualifiedSet.has(row.teamId),
  }));
}

/**
 * Finds a random valid Round 2 pairing where every team plays once and
 * no team repeats its Round 1 opponent.
 */
function pairRound2WithoutRepeats(teams, r1Matches) {
  const forbidden = new Map();
  for (const m of r1Matches) {
    const a = m.teamA?.teamId;
    const b = m.teamB?.teamId;
    if (a && b) {
      forbidden.set(a, b);
      forbidden.set(b, a);
    }
  }

  // Shuffle randomly via crypto.randomInt so opponents rotate fairly
  const pool = [...teams];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const used = new Set();
  const pairs = [];

  function backtrack(idx) {
    while (idx < pool.length && used.has(pool[idx].id)) {
      idx += 1;
    }
    if (idx >= pool.length) return true;

    const first = pool[idx];
    used.add(first.id);

    for (let j = idx + 1; j < pool.length; j += 1) {
      const second = pool[j];
      if (used.has(second.id)) continue;
      if (forbidden.get(first.id) === second.id) continue;

      used.add(second.id);
      pairs.push([first, second]);
      if (backtrack(idx + 1)) return true;
      pairs.pop();
      used.delete(second.id);
    }

    used.delete(first.id);
    return false;
  }

  if (!backtrack(0)) {
    throw new Error('Could not compute unique Round 2 pairings without repeats');
  }
  return pairs;
}

export function buildCsProgressStages(trn, approvedCount, cs, targetTeams) {
  const matches = cs.matches || [];
  const r1 = matches.filter((m) => m.stage === 'round_1');
  const r2 = matches.filter((m) => m.stage === 'round_2');
  const q1 = matches.find((m) => m.stage === 'qualifier_1');
  const q2 = matches.find((m) => m.stage === 'qualifier_2');
  const gf = matches.find((m) => m.stage === 'grand_final');

  const expectedMatchesPerRound = Math.max(2, Math.floor(targetTeams / 2));
  const regDone = trn.status === 'registration_closed' && approvedCount >= targetTeams;
  const r1Done = r1.length === expectedMatchesPerRound && r1.every((m) => m.status === 'completed');
  const r2Done = r2.length === expectedMatchesPerRound && r2.every((m) => m.status === 'completed');
  const top4Done = Boolean(cs.leagueFrozen && (cs.qualifiedTeamIds || []).length === 4);
  const q1Done = q1?.status === 'completed';
  const q2Done = q2?.status === 'completed';
  const gfDone = gf?.status === 'completed' && Boolean(cs.finalResults?.championTeamId);

  const rawStages = [
    { key: 'registration', title: 'Team Registration', detail: `${approvedCount}/${targetTeams} Teams`, done: regDone },
    { key: 'round_1', title: 'League Round 1', detail: `${r1.filter((m) => m.status === 'completed').length}/${expectedMatchesPerRound} Matches`, done: r1Done },
    { key: 'round_2', title: 'League Round 2', detail: `${r2.filter((m) => m.status === 'completed').length}/${expectedMatchesPerRound} Matches`, done: r2Done },
    { key: 'top4', title: 'Final Point Table', detail: top4Done ? 'Top 4 Qualified' : 'Top 4 Cutoff', done: top4Done },
    { key: 'qualifier_1', title: 'Qualifier 1 (#1 vs #4)', detail: q1Done ? q1.winnerName : 'Match 13', done: q1Done },
    { key: 'qualifier_2', title: 'Qualifier 2 (#2 vs #3)', detail: q2Done ? q2.winnerName : 'Match 14', done: q2Done },
    { key: 'grand_final', title: 'Grand Final (Match 15)', detail: gfDone ? gf.winnerName : 'Finals', done: gfDone },
    { key: 'champion', title: 'Champion Announcement', detail: cs.finalResults?.championName || `₹${trn.firstPrizeInr || 2500} Cup`, done: gfDone },
  ];

  let foundActive = false;
  const stages = rawStages.map((s) => {
    if (s.done) return { ...s, state: 'completed' };
    if (!foundActive) {
      foundActive = true;
      return { ...s, state: 'active' };
    }
    return { ...s, state: 'upcoming' };
  });

  const totalMatchesPlanned = expectedMatchesPerRound * 2 + 3;
  const completedMatchesCount = matches.filter((m) => m.status === 'completed').length;

  return {
    stages,
    completedMatchesCount,
    remainingMatchesCount: Math.max(0, totalMatchesPlanned - completedMatchesCount),
    totalMatchesPlanned,
    expectedMatchesPerRound,
    regDone,
    r1Created: r1.length > 0,
    r1Done,
    r2Created: r2.length > 0,
    r2Done,
    top4Done,
    qualifiersCreated: Boolean(q1 && q2),
    qualifiersDone: Boolean(q1Done && q2Done),
    grandFinalCreated: Boolean(gf),
    grandFinalDone: Boolean(gfDone),
  };
}

export function sanitizeCsState(trn, db, viewerUser) {
  if (!isClashSquadTournament(trn)) return null;
  const cs = trn.csState || {};
  const isAdmin = viewerUser?.role === 'admin';
  const targetTeams = Number(trn.teamLimit || 12);
  const approvedTeams = getApprovedTeams(db, trn.id);
  const pendingTeamsCount = db.teams.filter(
    (tm) =>
      tm.tournamentId === trn.id &&
      (tm.approvalStatus === 'pending' || tm.approvalStatus === 'pending_payment')
  ).length;
  const standings = computeCsLeagueStandings(trn, db);
  const progress = buildCsProgressStages(trn, approvedTeams.length, cs, targetTeams);

  const sanitizedMatches = (cs.matches || []).map((m) => {
    const room = m.roomId ? (db.matchRooms || []).find((rm) => rm.id === m.roomId) : null;
    const liveTeamA = db.teams.find((t) => t.id === m.teamA?.teamId);
    const liveTeamB = db.teams.find((t) => t.id === m.teamB?.teamId);
    const allowedUserIds = new Set([
      ...(room?.assignedUserIds || []),
      ...getTeamMemberUserIds(liveTeamA, db),
      ...getTeamMemberUserIds(liveTeamB, db),
    ]);
    const isParticipant = Boolean(viewerUser && allowedUserIds.has(viewerUser.id));
    const roomReleased = Boolean(
      room && (room.isReleased || new Date(room.releaseAt).getTime() <= Date.now())
    );
    const credentialsVisible = Boolean(room && (isAdmin || (roomReleased && isParticipant)));

    return {
      ...m,
      roomStatus: !room ? 'not_created' : roomReleased ? 'released' : 'scheduled',
      room: room
        ? {
            id: room.id,
            roomName: room.roomName,
            isReleased: roomReleased,
            isParticipant,
            credentialsVisible,
            roomCodeId: credentialsVisible ? room.roomCodeId : null,
            roomPassword: credentialsVisible ? room.roomPassword : null,
            instructions: credentialsVisible ? room.instructions || '' : null,
          }
        : null,
    };
  });

  return {
    isClashSquad: true,
    targetTeams,
    playersPerTeam: Number(trn.playersPerTeam || 4),
    totalLeagueMatches: Number(trn.totalLeagueMatches || progress.expectedMatchesPerRound * 2),
    approvedTeamsCount: approvedTeams.length,
    pendingTeamsCount,
    leagueFrozen: Boolean(cs.leagueFrozen),
    qualifiedTeamIds: cs.qualifiedTeamIds || [],
    qualifiedTeams: (cs.qualifiedTeamIds || [])
      .map((tid) => standings.find((s) => s.teamId === tid))
      .filter(Boolean),
    tieBreakRule: trn.tieBreakRule || 'head_to_head',
    standings,
    matches: sanitizedMatches,
    finalResults: cs.finalResults || null,
    ...progress,
  };
}

export function createClashSquadService(store, broadcaster, logAdmin, enrichTournament) {
  function getTournamentOrThrow(db, tournamentId) {
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');
    if (!isClashSquadTournament(trn)) {
      throw new Error('This operation is only available for Free Fire Clash Squad 4v4 tournaments');
    }
    if (!trn.csState) {
      trn.csState = {
        matches: [],
        leagueFrozen: false,
        frozenStandings: [],
        qualifiedTeamIds: [],
        tieBreakOrder: [],
        finalResults: null,
      };
    }
    return trn;
  }

  function approveOrRejectTeam(adminUser, tournamentId, teamId, { approve = true } = {}) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');
    const team = db.teams.find((tm) => tm.id === teamId && tm.tournamentId === tournamentId);
    if (!team) throw new Error('Team not found in this tournament');

    const regs = db.registrations.filter(
      (r) => r.tournamentId === tournamentId && r.teamId === teamId
    );

    if (approve) {
      const targetLimit = Number(trn.teamLimit || 12);
      const currentlyApproved = getApprovedTeams(db, tournamentId).filter((t) => t.id !== teamId);
      if (targetLimit > 0 && currentlyApproved.length >= targetLimit) {
        throw new Error(`Maximum ${targetLimit} approved teams already reached`);
      }
      team.approvalStatus = 'approved';
      if (!team.slotNumber) {
        team.slotNumber = currentlyApproved.length + 1;
      }
      for (const r of regs) {
        r.status = 'registered';
        if (r.paymentAmountInr > 0) r.paymentStatus = 'approved';
      }

      const newApprovedCount = getApprovedTeams(db, tournamentId).length;
      if (targetLimit > 0 && newApprovedCount >= targetLimit) {
        trn.status = 'registration_closed';
      }
    } else {
      team.approvalStatus = 'rejected';
      for (const r of regs) {
        r.status = 'cancelled';
        if (r.paymentAmountInr > 0) r.paymentStatus = 'rejected';
      }
    }

    logAdmin(adminUser.id, approve ? 'APPROVE_TEAM' : 'REJECT_TEAM', 'team', teamId, {
      tournamentId,
      teamName: team.teamName,
    });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', { tournamentId });
    return enrichTournament(trn, adminUser);
  }

  function generateLeagueRound1(adminUser, tournamentId) {
    const db = store.getState();
    const trn = getTournamentOrThrow(db, tournamentId);
    const cs = trn.csState;

    const approvedTeams = getApprovedTeams(db, tournamentId);
    const targetTeams = Number(trn.teamLimit || 12);
    if (approvedTeams.length < targetTeams) {
      throw new Error(
        `Exact ${targetTeams} approved teams required before Round 1 (currently ${approvedTeams.length})`
      );
    }
    if (trn.status !== 'registration_closed') {
      throw new Error('Close registration first (or approve all 12 teams) before starting Round 1');
    }
    if ((cs.matches || []).some((m) => m.stage === 'round_1')) {
      throw new Error('League Round 1 matches have already been generated');
    }

    const r1Teams = approvedTeams.slice(0, targetTeams);
    for (let i = 0; i < r1Teams.length; i += 2) {
      const matchNumber = Math.floor(i / 2) + 1;
      cs.matches.push({
        id: id('csm'),
        matchNumber,
        stage: 'round_1',
        stageLabel: 'League Round 1',
        teamA: snapshotTeam(r1Teams[i]),
        teamB: snapshotTeam(r1Teams[i + 1]),
        winnerTeamId: null,
        loserTeamId: null,
        winnerName: null,
        status: 'scheduled',
        roomId: null,
        createdAt: new Date().toISOString(),
        completedAt: null,
      });
    }

    trn.status = 'ongoing';
    logAdmin(adminUser.id, 'CS_GENERATE_ROUND_1', 'tournament', tournamentId, {
      matchesCount: r1Teams.length / 2,
    });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', { tournamentId });
    return enrichTournament(trn, adminUser);
  }

  function generateLeagueRound2(adminUser, tournamentId) {
    const db = store.getState();
    const trn = getTournamentOrThrow(db, tournamentId);
    const cs = trn.csState;

    const r1 = (cs.matches || []).filter((m) => m.stage === 'round_1');
    const targetTeams = Number(trn.teamLimit || 12);
    const expected = Math.floor(targetTeams / 2);
    if (r1.length !== expected || !r1.every((m) => m.status === 'completed' && m.winnerTeamId)) {
      throw new Error('All League Round 1 matches must be completed before generating Round 2');
    }
    if ((cs.matches || []).some((m) => m.stage === 'round_2')) {
      throw new Error('League Round 2 matches have already been generated');
    }

    const approvedTeams = getApprovedTeams(db, tournamentId).slice(0, targetTeams);
    const pairs = pairRound2WithoutRepeats(approvedTeams, r1);
    const startNum = r1.length + 1;

    pairs.forEach(([teamA, teamB], idx) => {
      cs.matches.push({
        id: id('csm'),
        matchNumber: startNum + idx,
        stage: 'round_2',
        stageLabel: 'League Round 2',
        teamA: snapshotTeam(teamA),
        teamB: snapshotTeam(teamB),
        winnerTeamId: null,
        loserTeamId: null,
        winnerName: null,
        status: 'scheduled',
        roomId: null,
        createdAt: new Date().toISOString(),
        completedAt: null,
      });
    });

    logAdmin(adminUser.id, 'CS_GENERATE_ROUND_2', 'tournament', tournamentId, {
      matchesCount: pairs.length,
    });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', { tournamentId });
    return enrichTournament(trn, adminUser);
  }

  function createOrUpdateMatchRoom(
    adminUser,
    tournamentId,
    matchId,
    { roomCodeId, roomPassword, instructions = '', releaseNow = true } = {}
  ) {
    const db = store.getState();
    const trn = getTournamentOrThrow(db, tournamentId);
    const match = (trn.csState.matches || []).find((m) => m.id === matchId);
    if (!match) throw new Error('Match not found');
    if (!roomCodeId || !String(roomCodeId).trim()) throw new Error('Room ID is required');
    if (!roomPassword || !String(roomPassword).trim()) throw new Error('Room Password is required');

    const teamA = db.teams.find((t) => t.id === match.teamA?.teamId);
    const teamB = db.teams.find((t) => t.id === match.teamB?.teamId);
    const assignedUserIds = Array.from(
      new Set([...getTeamMemberUserIds(teamA, db), ...getTeamMemberUserIds(teamB, db)])
    );

    const existingRoom = match.roomId
      ? (db.matchRooms || []).find((rm) => rm.id === match.roomId)
      : null;

    let room;
    if (existingRoom) {
      existingRoom.roomCodeId = String(roomCodeId).trim();
      existingRoom.roomPassword = String(roomPassword).trim();
      existingRoom.instructions = String(instructions || '').trim().slice(0, 400);
      existingRoom.assignedUserIds = assignedUserIds;
      existingRoom.isReleased = Boolean(releaseNow);
      existingRoom.status = existingRoom.isReleased ? 'released' : 'scheduled';
      if (existingRoom.isReleased) existingRoom.releaseAt = new Date().toISOString();
      room = existingRoom;
    } else {
      room = {
        id: id('rm'),
        tournamentId,
        gameSlug: 'free-fire',
        csMatchId: match.id,
        teamAId: match.teamA?.teamId || null,
        teamBId: match.teamB?.teamId || null,
        roomName: `Match #${match.matchNumber}: ${match.teamA?.teamName} vs ${match.teamB?.teamName}`,
        roomCodeId: String(roomCodeId).trim(),
        roomPassword: String(roomPassword).trim(),
        instructions: String(instructions || '').trim().slice(0, 400),
        mapName: 'Clash Squad 4v4',
        releaseAt: new Date().toISOString(),
        isReleased: Boolean(releaseNow),
        assignmentMode: 'selected',
        assignedUserIds,
        status: releaseNow ? 'released' : 'scheduled',
        createdAt: new Date().toISOString(),
      };
      db.matchRooms.unshift(room);
      match.roomId = room.id;
    }

    if (room.isReleased) {
      for (const uid of assignedUserIds) {
        db.notifications.unshift({
          id: id('ntf'),
          userId: uid,
          gameSlug: 'free-fire',
          title: `4v4 Room Ready: Match #${match.matchNumber}`,
          message: `${match.teamA?.teamName} vs ${match.teamB?.teamName} Room ID & Password unlocked exclusively for your team.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    logAdmin(adminUser.id, 'CS_SET_MATCH_ROOM', 'match_room', room.id, {
      tournamentId,
      matchNumber: match.matchNumber,
      isReleased: room.isReleased,
      participantCount: assignedUserIds.length,
    });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', { tournamentId });
    return enrichTournament(trn, adminUser);
  }

  function toggleMatchRoomRelease(adminUser, tournamentId, matchId, releaseFlag = true) {
    const db = store.getState();
    const trn = getTournamentOrThrow(db, tournamentId);
    const match = (trn.csState.matches || []).find((m) => m.id === matchId);
    if (!match || !match.roomId) throw new Error('Room not created for this match yet');
    const room = db.matchRooms.find((r) => r.id === match.roomId);
    if (!room) throw new Error('Room record not found');
    room.isReleased = Boolean(releaseFlag);
    room.status = room.isReleased ? 'released' : 'scheduled';
    logAdmin(adminUser.id, releaseFlag ? 'CS_RELEASE_ROOM' : 'CS_REVOKE_ROOM', 'match_room', room.id, {
      tournamentId,
      matchNumber: match.matchNumber,
    });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', { tournamentId });
    return enrichTournament(trn, adminUser);
  }

  function setMatchWinner(adminUser, tournamentId, matchId, { winnerTeamId, reason = '' } = {}) {
    const db = store.getState();
    const trn = getTournamentOrThrow(db, tournamentId);
    const cs = trn.csState;
    const match = (cs.matches || []).find((m) => m.id === matchId);
    if (!match) throw new Error('Match not found');

    const isLeagueMatch = match.stage === 'round_1' || match.stage === 'round_2';
    if (isLeagueMatch && cs.leagueFrozen) {
      throw new Error('League standings are frozen after Top 4 qualification. Reopen standings to edit league results.');
    }

    const isA = match.teamA?.teamId === winnerTeamId;
    const isB = match.teamB?.teamId === winnerTeamId;
    if (!isA && !isB) throw new Error('Winner must be Team A or Team B of this match');

    const winnerTeam = isA ? match.teamA : match.teamB;
    const loserTeam = isA ? match.teamB : match.teamA;
    const isCorrection = Boolean(match.winnerTeamId && match.winnerTeamId !== winnerTeamId);

    match.winnerTeamId = winnerTeam.teamId;
    match.loserTeamId = loserTeam.teamId;
    match.winnerName = winnerTeam.teamName;
    match.status = 'completed';
    match.completedAt = new Date().toISOString();

    if (match.stage === 'grand_final') {
      cs.finalResults = {
        championTeamId: winnerTeam.teamId,
        championName: winnerTeam.teamName,
        championLogo: winnerTeam.logoUrl || '',
        championPrizeInr: Number(trn.firstPrizeInr ?? 2500),
        runnerUpTeamId: loserTeam.teamId,
        runnerUpName: loserTeam.teamName,
        runnerUpLogo: loserTeam.logoUrl || '',
        runnerUpPrizeInr: Number(trn.secondPrizeInr ?? 1500),
        announcedBy: adminUser.id,
        announcedAt: new Date().toISOString(),
      };
      trn.status = 'completed';
    }

    logAdmin(
      adminUser.id,
      isCorrection ? 'CS_CORRECT_MATCH_WINNER' : 'CS_SET_MATCH_WINNER',
      'cs_match',
      match.id,
      {
        tournamentId,
        matchNumber: match.matchNumber,
        stage: match.stage,
        winnerTeamId: winnerTeam.teamId,
        winnerName: winnerTeam.teamName,
        reason: String(reason || '').trim(),
      }
    );

    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', { tournamentId });
    return enrichTournament(trn, adminUser);
  }

  function qualifyTop4Teams(adminUser, tournamentId) {
    const db = store.getState();
    const trn = getTournamentOrThrow(db, tournamentId);
    const cs = trn.csState;

    const targetTeams = Number(trn.teamLimit || 12);
    const expectedR = Math.floor(targetTeams / 2);
    const r1 = (cs.matches || []).filter((m) => m.stage === 'round_1');
    const r2 = (cs.matches || []).filter((m) => m.stage === 'round_2');
    if (
      r1.length !== expectedR ||
      r2.length !== expectedR ||
      !r1.every((m) => m.status === 'completed') ||
      !r2.every((m) => m.status === 'completed')
    ) {
      throw new Error('All 12 league matches (Round 1 + Round 2) must finish before qualifying Top 4');
    }
    if (cs.leagueFrozen && (cs.qualifiedTeamIds || []).length === 4) {
      throw new Error('Top 4 teams are already qualified');
    }

    const standings = computeCsLeagueStandings(trn, db);
    if (standings.length < 4) throw new Error('At least 4 teams are required to qualify Top 4');

    const top4 = standings.slice(0, 4);
    const top4Ids = top4.map((t) => t.teamId);
    cs.qualifiedTeamIds = top4Ids;
    cs.leagueFrozen = true;
    cs.frozenStandings = standings.map((row) => ({
      ...row,
      isQualified: top4Ids.includes(row.teamId),
    }));

    for (const tm of db.teams) {
      if (tm.tournamentId === tournamentId) {
        tm.isQualified = top4Ids.includes(tm.id);
      }
    }

    logAdmin(adminUser.id, 'CS_QUALIFY_TOP_4', 'tournament', tournamentId, {
      qualifiedTeams: top4.map((t) => ({ rank: t.rank, teamName: t.teamName, points: t.points })),
    });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', { tournamentId });
    return enrichTournament(trn, adminUser);
  }

  function reopenLeagueStandings(adminUser, tournamentId, { reason = 'Admin correction' } = {}) {
    const db = store.getState();
    const trn = getTournamentOrThrow(db, tournamentId);
    const cs = trn.csState;

    if (!cs.leagueFrozen) throw new Error('League standings are not frozen');
    if ((cs.matches || []).some((m) => m.stage === 'grand_final' && m.status === 'completed')) {
      throw new Error('Cannot reopen league standings after Grand Final is completed');
    }

    cs.leagueFrozen = false;
    cs.frozenStandings = [];
    cs.qualifiedTeamIds = [];
    cs.matches = (cs.matches || []).filter(
      (m) => m.stage === 'round_1' || m.stage === 'round_2'
    );
    for (const tm of db.teams) {
      if (tm.tournamentId === tournamentId) tm.isQualified = false;
    }

    logAdmin(adminUser.id, 'CS_REOPEN_LEAGUE_STANDINGS', 'tournament', tournamentId, {
      reason: String(reason || 'Admin correction').trim(),
    });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', { tournamentId });
    return enrichTournament(trn, adminUser);
  }

  function generateQualifiers(adminUser, tournamentId) {
    const db = store.getState();
    const trn = getTournamentOrThrow(db, tournamentId);
    const cs = trn.csState;

    if (!cs.leagueFrozen || (cs.qualifiedTeamIds || []).length !== 4) {
      throw new Error('Qualify Top 4 Teams before generating Qualifier matches');
    }
    if ((cs.matches || []).some((m) => m.stage === 'qualifier_1' || m.stage === 'qualifier_2')) {
      throw new Error('Qualifier matches have already been generated');
    }

    const standings = computeCsLeagueStandings(trn, db);
    const [r1, r2, r3, r4] = standings.slice(0, 4).map((row, i) => {
      const tm = db.teams.find((t) => t.id === row.teamId);
      return snapshotTeam(tm, i + 1);
    });

    const baseNum = (cs.matches || []).length + 1;
    cs.matches.push(
      {
        id: id('csm'),
        matchNumber: baseNum,
        stage: 'qualifier_1',
        stageLabel: 'Qualifier 1 (Rank #1 vs Rank #4)',
        teamA: r1,
        teamB: r4,
        winnerTeamId: null,
        loserTeamId: null,
        winnerName: null,
        status: 'scheduled',
        roomId: null,
        createdAt: new Date().toISOString(),
        completedAt: null,
      },
      {
        id: id('csm'),
        matchNumber: baseNum + 1,
        stage: 'qualifier_2',
        stageLabel: 'Qualifier 2 (Rank #2 vs Rank #3)',
        teamA: r2,
        teamB: r3,
        winnerTeamId: null,
        loserTeamId: null,
        winnerName: null,
        status: 'scheduled',
        roomId: null,
        createdAt: new Date().toISOString(),
        completedAt: null,
      }
    );

    logAdmin(adminUser.id, 'CS_GENERATE_QUALIFIERS', 'tournament', tournamentId, {
      q1: `${r1.teamName} vs ${r4.teamName}`,
      q2: `${r2.teamName} vs ${r3.teamName}`,
    });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', { tournamentId });
    return enrichTournament(trn, adminUser);
  }

  function generateGrandFinal(adminUser, tournamentId) {
    const db = store.getState();
    const trn = getTournamentOrThrow(db, tournamentId);
    const cs = trn.csState;

    const q1 = (cs.matches || []).find((m) => m.stage === 'qualifier_1');
    const q2 = (cs.matches || []).find((m) => m.stage === 'qualifier_2');
    if (!q1 || !q2 || q1.status !== 'completed' || q2.status !== 'completed' || !q1.winnerTeamId || !q2.winnerTeamId) {
      throw new Error('Both Qualifier 1 and Qualifier 2 winners must be confirmed before Grand Final');
    }
    if ((cs.matches || []).some((m) => m.stage === 'grand_final')) {
      throw new Error('Grand Final Match 15 has already been generated');
    }

    const q1WinTeam = db.teams.find((t) => t.id === q1.winnerTeamId);
    const q2WinTeam = db.teams.find((t) => t.id === q2.winnerTeamId);
    const gfNum = (cs.matches || []).length + 1;

    cs.matches.push({
      id: id('csm'),
      matchNumber: gfNum,
      stage: 'grand_final',
      stageLabel: 'Grand Final — Championship Match',
      teamA: snapshotTeam(q1WinTeam),
      teamB: snapshotTeam(q2WinTeam),
      winnerTeamId: null,
      loserTeamId: null,
      winnerName: null,
      status: 'scheduled',
      roomId: null,
      createdAt: new Date().toISOString(),
      completedAt: null,
    });

    logAdmin(adminUser.id, 'CS_GENERATE_GRAND_FINAL', 'tournament', tournamentId, {
      teamA: q1WinTeam?.teamName,
      teamB: q2WinTeam?.teamName,
    });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', { tournamentId });
    return enrichTournament(trn, adminUser);
  }

  return {
    approveOrRejectTeam,
    generateLeagueRound1,
    generateLeagueRound2,
    createOrUpdateMatchRoom,
    toggleMatchRoomRelease,
    setMatchWinner,
    qualifyTop4Teams,
    reopenLeagueStandings,
    generateQualifiers,
    generateGrandFinal,
  };
}
