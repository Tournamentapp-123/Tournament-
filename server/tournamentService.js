import crypto from 'node:crypto';
import {
  createClashSquadService,
  getApprovedTeams,
  isClashSquadTournament,
  sanitizeCsState,
} from './clashSquadService.js';

function id(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function inviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code;
}

export const GAME_FORMATS = {
  'free-fire': [
    'Full Map Solo',
    'Full Map Duo',
    'Full Map Squad',
    'Clash Squad',
    'Lone Wolf',
    'Free Match',
  ],
  bgmi: ['Solo', 'Duo', 'Squad', 'TDM', 'Custom Room'],
  ludo: [
    '1v1',
    '4 Players',
    'Private Room',
    'Random Matchmaking',
    'Ludo Knockout Tournament',
    'Ludo League Tournament',
  ],
};

export const TOURNAMENT_STATUSES = [
  'draft',
  'published',
  'registration_open',
  'registration_closed',
  'upcoming',
  'ongoing',
  'completed',
  'cancelled',
];

export function createTournamentService(store, ludoService, broadcaster) {
  function logAdmin(adminId, action, entityType, entityId, details = {}) {
    const db = store.getState();
    db.adminLogs.unshift({
      id: id('log'),
      adminId,
      action,
      entityType,
      entityId,
      details,
      createdAt: new Date().toISOString(),
    });
    if (db.adminLogs.length > 300) db.adminLogs.length = 300;
  }

  function findDuplicateTournamentUid(db, tournamentId, candidateUids, excludeTeamId = null) {
    const normalizedCandidates = candidateUids
      .map((u) => String(u || '').trim().toLowerCase())
      .filter(Boolean);
    if (!normalizedCandidates.length) return null;

    // Check internal duplicates within the submission itself
    const seen = new Set();
    for (const uid of normalizedCandidates) {
      if (seen.has(uid)) return uid;
      seen.add(uid);
    }

    const activeUids = new Set();
    for (const reg of db.registrations || []) {
      if (reg.tournamentId !== tournamentId || reg.status === 'cancelled') continue;
      if (excludeTeamId && reg.teamId === excludeTeamId) continue;
      if (reg.inGameId) activeUids.add(String(reg.inGameId).trim().toLowerCase());
    }
    for (const tm of db.teams || []) {
      if (tm.tournamentId !== tournamentId || tm.approvalStatus === 'rejected') continue;
      if (excludeTeamId && tm.id === excludeTeamId) continue;
      for (const mem of tm.members || []) {
        if (mem?.inGameId) activeUids.add(String(mem.inGameId).trim().toLowerCase());
      }
    }

    return normalizedCandidates.find((uid) => activeUids.has(uid)) || null;
  }

  function getUserPublic(userId) {
    const db = store.getState();
    const u = db.users.find((usr) => usr.id === userId);
    if (!u) return null;
    return ludoService.sanitizeUser(u);
  }

  function getGameStatsSummary() {
    const db = store.getState();
    const summary = {};
    for (const game of db.games) {
      if (game.slug === 'ludo') {
        const ludoTrns = db.tournaments || [];
        const activeMatches = (db.matches || []).filter((m) => m.status === 'active').length;
        summary.ludo = {
          ...game,
          availableTournaments: ludoTrns.length,
          ongoingMatches: activeMatches + ludoTrns.filter((t) => t.status === 'in_progress').length,
          upcomingTournaments: ludoTrns.filter((t) => t.status === 'registration').length,
          completedTournaments:
            ludoTrns.filter((t) => t.status === 'completed').length +
            (db.matchHistory || []).length,
        };
      } else {
        const list = db.arenaTournaments.filter(
          (t) => t.gameSlug === game.slug && t.status !== 'draft'
        );
        summary[game.slug] = {
          ...game,
          availableTournaments: list.length,
          ongoingMatches: list.filter((t) => t.status === 'ongoing').length,
          upcomingTournaments: list.filter((t) =>
            ['published', 'registration_open', 'registration_closed', 'upcoming'].includes(t.status)
          ).length,
          completedTournaments: list.filter((t) => t.status === 'completed').length,
        };
      }
    }
    return summary;
  }

  function getCompetitorsList(trn, db) {
    const regs = db.registrations.filter(
      (r) => r.tournamentId === trn.id && r.status !== 'cancelled'
    );
    const teams = db.teams.filter((tm) => tm.tournamentId === trn.id);
    const isTeamMode = /duo|squad|tdm/i.test(trn.matchFormat) || teams.length > 0;

    if (isTeamMode && teams.length > 0) {
      return teams.map((tm, idx) => {
        const capReg = regs.find((r) => r.userId === tm.captainId || r.teamId === tm.id);
        const capUser = getUserPublic(tm.captainId);
        return {
          competitorKey: tm.id,
          id: tm.id,
          teamId: tm.id,
          userId: tm.captainId,
          slotNumber: tm.slotNumber || idx + 1,
          name: tm.teamName,
          captainName: capReg?.inGameName || capUser?.displayName || 'Captain',
          memberCount: (tm.members || []).length,
          status: capReg?.status || 'registered',
        };
      });
    }

    return regs.map((r, idx) => {
      const usr = getUserPublic(r.userId);
      return {
        competitorKey: r.userId,
        id: r.userId,
        teamId: null,
        userId: r.userId,
        slotNumber: r.slotNumber || idx + 1,
        name: r.inGameName || usr?.displayName || r.userId,
        captainName: usr?.displayName || r.inGameName,
        memberCount: 1,
        status: r.status || 'registered',
      };
    });
  }

  function computeTournamentStandings(trn, db) {
    const competitors = getCompetitorsList(trn, db);
    const entries = Array.isArray(trn.matchEntries) ? trn.matchEntries : [];
    const byKey = new Map();

    for (const c of competitors) {
      byKey.set(c.competitorKey, {
        ...c,
        matchesPlayed: 0,
        booyahs: 0,
        kills: 0,
        placementPoints: 0,
        killPoints: 0,
        totalPoints: 0,
        matchBreakdown: [],
      });
    }

    for (const e of entries) {
      const existing = byKey.get(e.competitorKey) || {
        competitorKey: e.competitorKey,
        id: e.teamId || e.userId || e.competitorKey,
        teamId: e.teamId || null,
        userId: e.userId || null,
        slotNumber: e.slotNumber || 99,
        name: e.competitorName || 'Team',
        captainName: e.captainName || '',
        memberCount: 1,
        status: 'registered',
        matchesPlayed: 0,
        booyahs: 0,
        kills: 0,
        placementPoints: 0,
        killPoints: 0,
        totalPoints: 0,
        matchBreakdown: [],
      };
      existing.matchesPlayed += 1;
      if (Number(e.placement) === 1) existing.booyahs += 1;
      existing.kills += Number(e.kills || 0);
      existing.placementPoints += Number(e.placementPoints || 0);
      existing.killPoints += Number(e.killPoints || 0);
      existing.totalPoints += Number(e.totalPoints || 0);
      existing.matchBreakdown.push({
        id: e.id,
        matchLabel: e.matchLabel,
        placement: e.placement,
        kills: e.kills,
        totalPoints: e.totalPoints,
      });
      byKey.set(e.competitorKey, existing);
    }

    const topCutoff = Number(trn.knockoutTopCount || 6);
    const hasScores = entries.length > 0;
    const sorted = Array.from(byKey.values()).sort(
      (a, b) =>
        b.totalPoints - a.totalPoints ||
        b.booyahs - a.booyahs ||
        b.kills - a.kills ||
        a.slotNumber - b.slotNumber
    );

    return sorted.map((row, idx) => ({
      ...row,
      rank: idx + 1,
      qualified: hasScores && idx < topCutoff,
    }));
  }

  function enrichTournament(trn, viewerUser) {
    const db = store.getState();
    const regs = db.registrations.filter(
      (r) => r.tournamentId === trn.id && r.status !== 'cancelled'
    );
    const teams = db.teams.filter((tm) => tm.tournamentId === trn.id);
    const isAdmin = viewerUser?.role === 'admin';
    const activeRegs = regs.filter((r) => r.status !== 'pending_payment');
    const pendingRegs = regs.filter((r) => r.status === 'pending_payment');
    const viewerReg = viewerUser
      ? regs.find((r) => r.userId === viewerUser.id) || null
      : null;

    const rooms = db.matchRooms
      .filter((rm) => rm.tournamentId === trn.id)
      .map((rm) => {
        const released =
          rm.isReleased || new Date(rm.releaseAt).getTime() <= Date.now();
        // Strictly allow ONLY Admin-chosen users (hidden from all others, registered or not)
        const assigned = Boolean(viewerUser && (rm.assignedUserIds || []).includes(viewerUser.id));
        const paymentCleared = !viewerReg || viewerReg.status === 'registered';
        const canSeeCredentials = isAdmin || (released && assigned && paymentCleared);

        return {
          id: rm.id,
          tournamentId: rm.tournamentId,
          gameSlug: rm.gameSlug,
          roomName: rm.roomName,
          mapName: rm.mapName,
          releaseAt: rm.releaseAt,
          isReleased: released,
          status: rm.status,
          assignmentMode: 'selected',
          assignedCount: (rm.assignedUserIds || []).length,
          isAssignedViewer: assigned,
          credentialsVisible: canSeeCredentials,
          roomCodeId: canSeeCredentials ? rm.roomCodeId : null,
          roomPassword: canSeeCredentials ? rm.roomPassword : null,
          assignedUserIds: isAdmin ? rm.assignedUserIds : undefined,
        };
      });

    const results = db.matchResults
      .filter((res) => res.tournamentId === trn.id)
      .map((res) => ({
        ...res,
        player: getUserPublic(res.userId),
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints || a.placement - b.placement);

    return {
      ...trn,
      entryFeeInr: Number(trn.entryFeeInr || 0),
      firstPrizeInr: Number(trn.firstPrizeInr || 0),
      secondPrizeInr: Number(trn.secondPrizeInr || 0),
      teamLimit: Number(trn.teamLimit || 0),
      playersPerTeam: Number(trn.playersPerTeam || 0),
      stageFormat: trn.stageFormat || '',
      posterUrl: trn.posterUrl || '',
      roadmapUrl: trn.roadmapUrl || '',
      whatsappGroupUrl:
        trn.whatsappGroupUrl || db.siteSettings?.defaultWhatsappGroupUrl || '',
      knockoutTopCount: Number(trn.knockoutTopCount || 6),
      totalLeagueMatches: Number(trn.totalLeagueMatches || 12),
      tieBreakRule: trn.tieBreakRule || trn.csState?.tieBreakRule || 'head_to_head',
      fixtures: trn.fixtures || [],
      matchEntries: trn.matchEntries || [],
      standings: computeTournamentStandings(trn, db),
      csState: sanitizeCsState(trn, db, viewerUser),
      paymentUpiId: trn.paymentUpiId || db.paymentSettings?.upiId || '',
      paymentQrUrl: trn.paymentQrUrl || db.paymentSettings?.customQrUrl || '',
      paymentMerchantName: db.paymentSettings?.merchantName || 'ESPORTS ARENA',
      currentParticipants: activeRegs.length,
      pendingParticipants: pendingRegs.length,
      registeredTeamsCount: teams.length,
      isRegistered: Boolean(viewerReg),
      isPaymentApproved: Boolean(viewerReg && viewerReg.status === 'registered'),
      myRegistration: viewerReg,
      registrations: isAdmin
        ? regs.map((r) => ({ ...r, player: getUserPublic(r.userId) }))
        : regs.map((r) => ({
            id: r.id,
            userId: r.userId,
            inGameName: r.inGameName,
            teamId: r.teamId,
            status: r.status,
            paymentStatus: r.paymentStatus,
          })),
      teams: teams.map((tm, idx) => {
        const capReg = regs.find((r) => r.userId === tm.captainId || r.teamId === tm.id);
        return {
          ...tm,
          logoUrl: tm.logoUrl || '',
          captainContact: isAdmin || viewerUser?.id === tm.captainId ? tm.captainContact || '' : '',
          approvalStatus: tm.approvalStatus || (capReg?.status === 'pending_payment' ? 'pending_payment' : 'approved'),
          slotNumber: tm.slotNumber || idx + 1,
          paymentStatus: capReg?.status || 'registered',
          members: db.teams ? tm.members || [] : [],
        };
      }),
      rooms,
      results,
    };
  }

  function listTournaments({ gameSlug, status, format, includeDraft = false, viewerUser }) {
    const db = store.getState();
    let list = db.arenaTournaments;
    if (!includeDraft) {
      list = list.filter((t) => t.status !== 'draft');
    }
    if (gameSlug) {
      list = list.filter((t) => t.gameSlug === gameSlug);
    }
    if (status) {
      list = list.filter((t) => t.status === status);
    }
    if (format) {
      list = list.filter((t) => t.matchFormat === format);
    }
    return list.map((t) => enrichTournament(t, viewerUser));
  }

  function getTournamentById(tournamentId, viewerUser) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) return null;
    if (trn.status === 'draft' && viewerUser?.role !== 'admin') return null;
    return enrichTournament(trn, viewerUser);
  }

  function createTournament(adminUser, payload) {
    const {
      gameSlug,
      name,
      matchFormat,
      description,
      startDate,
      startTime,
      registrationDeadline,
      maxParticipants,
      rules,
      rewardPoints,
      status = 'registration_open',
      scoringRules,
      entryFeeInr = 0,
      firstPrizeInr = 0,
      secondPrizeInr = 0,
      teamLimit = 0,
      playersPerTeam = 0,
      stageFormat = '',
      paymentUpiId = '',
      paymentQrUrl = '',
      posterUrl = '',
      roadmapUrl = '',
      whatsappGroupUrl = '',
      knockoutTopCount = 6,
      totalLeagueMatches = 12,
      tieBreakRule = 'head_to_head',
    } = payload || {};

    if (!['free-fire', 'bgmi', 'ludo'].includes(gameSlug)) {
      throw new Error('Invalid game category');
    }
    if (!GAME_FORMATS[gameSlug].includes(matchFormat)) {
      throw new Error(`Invalid match format for ${gameSlug}`);
    }
    if (!name || String(name).trim().length < 3) {
      throw new Error('Tournament name must be at least 3 characters');
    }
    if (!TOURNAMENT_STATUSES.includes(status)) {
      throw new Error('Invalid tournament status');
    }

    const maxP = Number(maxParticipants || 32);
    if (!Number.isInteger(maxP) || maxP < 2 || maxP > 256) {
      throw new Error('Max participants must be between 2 and 256');
    }

    const db = store.getState();
    const now = new Date().toISOString();
    const gradients = {
      'free-fire': 'from-orange-500 via-red-600 to-slate-900',
      bgmi: 'from-amber-500 via-yellow-700 to-slate-900',
      ludo: 'from-blue-600 via-indigo-800 to-slate-900',
    };

    const trn = {
      id: id(`trn_${gameSlug.replace('-', '')}`),
      gameSlug,
      name: String(name).trim().slice(0, 80),
      imageTheme: gradients[gameSlug],
      matchFormat,
      description: String(description || '').trim().slice(0, 300),
      startDate: startDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      startTime: startTime || '20:00',
      registrationDeadline:
        registrationDeadline || new Date(Date.now() + 7 * 86400000).toISOString(),
      maxParticipants: maxP,
      rules: String(rules || 'Fair play rules apply. Admin decisions are final.').trim(),
      scoringRules: scoringRules || {
        pointsPerKill: 10,
        placementPoints: { 1: 100, 2: 75, 3: 55, 4: 40, 5: 30 },
      },
      rewardPoints: Math.max(0, Number(rewardPoints ?? 200)),
      entryFeeInr: Math.max(0, Number(entryFeeInr || 0)),
      firstPrizeInr: Math.max(0, Number(firstPrizeInr || 0)),
      secondPrizeInr: Math.max(0, Number(secondPrizeInr || 0)),
      teamLimit: Math.max(0, Number(teamLimit || 0)),
      playersPerTeam: Math.max(0, Number(playersPerTeam || 0)),
      stageFormat: String(stageFormat || '').trim().slice(0, 64),
      paymentUpiId: String(paymentUpiId || '').trim().slice(0, 120),
      paymentQrUrl: String(paymentQrUrl || '').trim().slice(0, 500),
      posterUrl: String(posterUrl || '').trim().slice(0, 500),
      roadmapUrl: String(roadmapUrl || '').trim().slice(0, 500),
      whatsappGroupUrl: String(
        whatsappGroupUrl || db.siteSettings?.defaultWhatsappGroupUrl || ''
      )
        .trim()
        .slice(0, 300),
      knockoutTopCount: Math.max(2, Number(knockoutTopCount || 6)),
      totalLeagueMatches: Math.max(2, Number(totalLeagueMatches || 12)),
      tieBreakRule: String(tieBreakRule || 'head_to_head'),
      fixtures: [],
      matchEntries: [],
      csState:
        gameSlug === 'free-fire' && (/clash\s*squad/i.test(matchFormat) || stageFormat === 'cs_4v4_12team')
          ? {
              matches: [],
              qualifiedTeamIds: [],
              leagueFrozen: false,
              tieBreakRule: String(tieBreakRule || 'head_to_head'),
              finalResults: null,
            }
          : null,
      status,
      createdBy: adminUser.id,
      createdAt: now,
    };

    if (trn.csState) {
      trn.teamLimit = trn.teamLimit || 12;
      trn.playersPerTeam = trn.playersPerTeam || 4;
      trn.maxParticipants = Math.max(trn.maxParticipants, trn.teamLimit * trn.playersPerTeam);
      if (!trn.stageFormat) trn.stageFormat = 'cs_4v4_12team';
    }

    db.arenaTournaments.unshift(trn);
    logAdmin(adminUser.id, 'CREATE_TOURNAMENT', 'tournament', trn.id, {
      gameSlug,
      name: trn.name,
      matchFormat,
    });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_catalog_updated', { gameSlug });
    return enrichTournament(trn, adminUser);
  }

  function updateTournament(adminUser, tournamentId, updates) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');

    if (updates.name !== undefined) trn.name = String(updates.name).trim().slice(0, 80);
    if (updates.description !== undefined)
      trn.description = String(updates.description).trim().slice(0, 300);
    if (updates.matchFormat !== undefined) {
      if (!GAME_FORMATS[trn.gameSlug].includes(updates.matchFormat)) {
        throw new Error('Invalid format for this game');
      }
      trn.matchFormat = updates.matchFormat;
    }
    if (updates.status !== undefined) {
      if (!TOURNAMENT_STATUSES.includes(updates.status)) {
        throw new Error('Invalid tournament status');
      }
      trn.status = updates.status;
      // If Admin reopens / switches from Upcoming to Registration Open after old deadline expired, auto-extend deadline
      if (
        updates.status === 'registration_open' &&
        updates.registrationDeadline === undefined &&
        (!trn.registrationDeadline || new Date(trn.registrationDeadline).getTime() <= Date.now())
      ) {
        trn.registrationDeadline = new Date(Date.now() + 7 * 86400000).toISOString();
      }
    }
    if (updates.maxParticipants !== undefined) {
      trn.maxParticipants = Math.max(2, Number(updates.maxParticipants));
    }
    if (updates.registrationDeadline !== undefined) {
      trn.registrationDeadline = updates.registrationDeadline;
    }
    if (updates.startDate !== undefined) trn.startDate = updates.startDate;
    if (updates.startTime !== undefined) trn.startTime = updates.startTime;
    if (updates.rules !== undefined) trn.rules = String(updates.rules);
    if (updates.rewardPoints !== undefined)
      trn.rewardPoints = Math.max(0, Number(updates.rewardPoints));
    if (updates.whatsappGroupUrl !== undefined)
      trn.whatsappGroupUrl = String(updates.whatsappGroupUrl).trim().slice(0, 300);
    if (updates.knockoutTopCount !== undefined)
      trn.knockoutTopCount = Math.max(2, Number(updates.knockoutTopCount || 6));
    if (updates.entryFeeInr !== undefined)
      trn.entryFeeInr = Math.max(0, Number(updates.entryFeeInr || 0));
    if (updates.firstPrizeInr !== undefined)
      trn.firstPrizeInr = Math.max(0, Number(updates.firstPrizeInr || 0));
    if (updates.secondPrizeInr !== undefined)
      trn.secondPrizeInr = Math.max(0, Number(updates.secondPrizeInr || 0));
    if (updates.teamLimit !== undefined)
      trn.teamLimit = Math.max(0, Number(updates.teamLimit || 0));
    if (updates.playersPerTeam !== undefined)
      trn.playersPerTeam = Math.max(0, Number(updates.playersPerTeam || 0));
    if (updates.totalLeagueMatches !== undefined)
      trn.totalLeagueMatches = Math.max(2, Number(updates.totalLeagueMatches || 12));
    if (updates.tieBreakRule !== undefined) {
      trn.tieBreakRule = String(updates.tieBreakRule || 'head_to_head');
      if (trn.csState) trn.csState.tieBreakRule = trn.tieBreakRule;
    }
    if (updates.stageFormat !== undefined)
      trn.stageFormat = String(updates.stageFormat || '').trim().slice(0, 64);
    if (updates.paymentUpiId !== undefined)
      trn.paymentUpiId = String(updates.paymentUpiId || '').trim().slice(0, 120);
    if (updates.posterUrl !== undefined)
      trn.posterUrl = String(updates.posterUrl || '').trim().slice(0, 500);
    if (updates.roadmapUrl !== undefined)
      trn.roadmapUrl = String(updates.roadmapUrl || '').trim().slice(0, 500);

    logAdmin(adminUser.id, 'UPDATE_TOURNAMENT', 'tournament', trn.id, updates);
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_updated', {
      tournamentId: trn.id,
      gameSlug: trn.gameSlug,
    });
    broadcaster.broadcastChannel('arena', 'tournament_catalog_updated', {
      gameSlug: trn.gameSlug,
    });
    return enrichTournament(trn, adminUser);
  }

  function registerForTournament(user, tournamentId, payload) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');

    if (trn.status !== 'registration_open') {
      throw new Error(
        trn.status === 'upcoming' || trn.status === 'published'
          ? 'Registration has not opened yet (Tournament is Upcoming)'
          : `Registration is closed (${trn.status.replace('_', ' ')})`
      );
    }
    if (new Date(trn.registrationDeadline).getTime() < Date.now()) {
      throw new Error('Registration deadline has passed');
    }

    const activeRegs = db.registrations.filter(
      (r) => r.tournamentId === tournamentId && r.status !== 'cancelled'
    );
    if (activeRegs.some((r) => r.userId === user.id)) {
      throw new Error('You are already registered for this tournament');
    }
    if (activeRegs.length >= trn.maxParticipants) {
      throw new Error('Tournament participant limit has been reached');
    }

    const {
      inGameName,
      inGameId,
      teamName,
      teamLogo = '',
      captainContact = '',
      joinInviteCode,
      members = [],
      paymentRef = '',
    } = payload || {};
    if (!inGameName || String(inGameName).trim().length < 2) {
      throw new Error('In-game name (IGN) is required');
    }
    if (!inGameId || String(inGameId).trim().length < 3) {
      throw new Error('In-game ID is required');
    }

    const isClashSquad = isClashSquadTournament(trn);
    const effectiveTeamLimit = Number(trn.teamLimit || (isClashSquad ? 12 : 0));

    // Prevent duplicate Free Fire / in-game UID within the same tournament
    const candidateUids = [
      String(inGameId).trim(),
      ...(Array.isArray(members) ? members.map((m) => m?.inGameId) : []),
    ];
    const dupUid = findDuplicateTournamentUid(db, tournamentId, candidateUids);
    if (dupUid) {
      throw new Error(`Duplicate player UID (${dupUid}) is already registered in this tournament`);
    }

    const entryFee = Number(trn.entryFeeInr || 0);
    const cleanPayRef = String(paymentRef || '').trim().slice(0, 64);
    if (entryFee > 0 && cleanPayRef.length < 4) {
      throw new Error(`Payment Transaction / UTR ID required for ₹${entryFee} entry fee`);
    }

    if (effectiveTeamLimit > 0 && !joinInviteCode) {
      const approvedCount = getApprovedTeams(db, tournamentId).length;
      if (approvedCount >= effectiveTeamLimit) {
        throw new Error(`All ${effectiveTeamLimit} approved team slots are already filled`);
      }
      const activeTeamsCount = db.teams.filter(
        (tm) => tm.tournamentId === tournamentId && tm.approvalStatus !== 'rejected'
      ).length;
      if (!isClashSquad && activeTeamsCount >= effectiveTeamLimit) {
        throw new Error(`All ${effectiveTeamLimit} team slots are currently filled`);
      }
    }

    const isTeamFormat = /duo|squad|tdm/i.test(trn.matchFormat);
    const requiresPaymentApproval = entryFee > 0;
    const requiresTeamApproval = requiresPaymentApproval || (isClashSquad && trn.requireTeamApproval !== false);
    let teamId = null;

    if (isTeamFormat) {
      if (joinInviteCode) {
        const team = db.teams.find(
          (tm) =>
            tm.tournamentId === tournamentId &&
            tm.inviteCode === String(joinInviteCode).trim().toUpperCase() &&
            tm.approvalStatus !== 'rejected'
        );
        if (!team) throw new Error('Invalid team invite code for this tournament');
        const maxTeamSize = /duo/i.test(trn.matchFormat) ? 2 : 4;
        if (team.members.length >= maxTeamSize) {
          throw new Error('This team is already full');
        }
        team.members.push({
          id: id('mem'),
          userId: user.id,
          inGameName: String(inGameName).trim(),
          inGameId: String(inGameId).trim(),
          role: 'member',
        });
        teamId = team.id;
      } else if (teamName && String(teamName).trim().length >= 2) {
        const cleanTeam = String(teamName).trim().slice(0, 32);
        if (
          db.teams.some(
            (tm) =>
              tm.tournamentId === tournamentId &&
              tm.approvalStatus !== 'rejected' &&
              tm.teamName.toLowerCase() === cleanTeam.toLowerCase()
          )
        ) {
          throw new Error('Team name already exists in this tournament');
        }

        const sanitizedExtraMembers = (Array.isArray(members) ? members : [])
          .filter((m) => m?.inGameName && m?.inGameId)
          .slice(0, 3)
          .map((m) => ({
            id: id('mem'),
            userId: null,
            inGameName: String(m.inGameName).trim(),
            inGameId: String(m.inGameId).trim(),
            role: 'member',
          }));

        if (isClashSquad && sanitizedExtraMembers.length > 3) {
          throw new Error('Maximum 4 players allowed per Clash Squad team');
        }

        const existingTournamentTeams = db.teams.filter((tm) => tm.tournamentId === tournamentId);
        const maxExistingSlot = existingTournamentTeams.reduce(
          (max, tm) => Math.max(max, Number(tm.slotNumber || 0)),
          0
        );
        const team = {
          id: id('team'),
          tournamentId,
          gameSlug: trn.gameSlug,
          teamName: cleanTeam,
          logoUrl: String(teamLogo || '').trim().slice(0, 500),
          captainContact: String(captainContact || '').trim().slice(0, 100),
          approvalStatus: requiresPaymentApproval
            ? 'pending_payment'
            : requiresTeamApproval
              ? 'pending'
              : 'approved',
          slotNumber: Math.max(existingTournamentTeams.length, maxExistingSlot) + 1,
          captainId: user.id,
          inviteCode: inviteCode(),
          members: [
            {
              id: id('mem'),
              userId: user.id,
              inGameName: String(inGameName).trim(),
              inGameId: String(inGameId).trim(),
              role: 'captain',
            },
            ...sanitizedExtraMembers,
          ],
          createdAt: new Date().toISOString(),
        };
        db.teams.push(team);
        teamId = team.id;
      } else if (isClashSquad) {
        throw new Error('Team Name is required for Clash Squad 4v4 registration');
      }
    }

    const registration = {
      id: id('reg'),
      tournamentId,
      gameSlug: trn.gameSlug,
      userId: user.id,
      teamId,
      slotNumber: activeRegs.length + 1,
      inGameName: String(inGameName).trim(),
      inGameId: String(inGameId).trim(),
      status: requiresPaymentApproval ? 'pending_payment' : requiresTeamApproval ? 'pending_approval' : 'registered',
      paymentStatus: requiresPaymentApproval ? 'pending_approval' : requiresTeamApproval ? 'pending_team_approval' : 'free',
      paymentAmountInr: entryFee,
      paymentRef: cleanPayRef,
      registeredAt: new Date().toISOString(),
    };

    db.registrations.push(registration);
    db.notifications.unshift({
      id: id('ntf'),
      userId: user.id,
      gameSlug: trn.gameSlug,
      title: requiresPaymentApproval
        ? `Payment Submitted: ${trn.name}`
        : requiresTeamApproval
          ? `Team Submitted: ${trn.name}`
          : `Registered: ${trn.name}`,
      message: requiresPaymentApproval
        ? `Entry payment ₹${entryFee} (Ref: ${cleanPayRef}) received. Waiting for Admin payment approval.`
        : requiresTeamApproval
          ? `Your 4v4 team registration has been submitted and is awaiting Admin approval.`
          : `Your registration (${trn.matchFormat}) is confirmed. Room credentials will unlock at release time.`,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    store.save();

    return {
      registration,
      tournament: enrichTournament(trn, user),
    };
  }

  function addTeamMember(user, teamId, { inGameName, inGameId }) {
    const db = store.getState();
    const team = db.teams.find((t) => t.id === teamId);
    if (!team) throw new Error('Team not found');
    if (team.captainId !== user.id && user.role !== 'admin') {
      throw new Error('Only team captain or admin can manage team members');
    }
    if (!inGameName || !inGameId) throw new Error('Member IGN and In-Game ID required');
    const dupUid = findDuplicateTournamentUid(db, team.tournamentId, [String(inGameId).trim()]);
    if (dupUid) {
      throw new Error(`Player UID (${dupUid}) is already registered in this tournament`);
    }
    const trn = db.arenaTournaments.find((t) => t.id === team.tournamentId);
    const maxTeamSize = trn && /duo/i.test(trn.matchFormat) ? 2 : 4;
    if (team.members.length >= maxTeamSize) {
      throw new Error(`Team limit (${maxTeamSize}) reached`);
    }
    team.members.push({
      id: id('mem'),
      userId: null,
      inGameName: String(inGameName).trim(),
      inGameId: String(inGameId).trim(),
      role: 'member',
    });
    store.save();
    return team;
  }

  function removeTeamMember(user, teamId, memberId) {
    const db = store.getState();
    const team = db.teams.find((t) => t.id === teamId);
    if (!team) throw new Error('Team not found');
    if (team.captainId !== user.id && user.role !== 'admin') {
      throw new Error('Only team captain or admin can remove members');
    }
    team.members = team.members.filter((m) => m.id !== memberId || m.role === 'captain');
    store.save();
    return team;
  }

  function ensureAssignedUsersRegistered(db, trn, userIds) {
    const existingSet = new Set(
      db.registrations
        .filter((r) => r.tournamentId === trn.id && r.status !== 'cancelled')
        .map((r) => r.userId)
    );
    for (const uid of userIds) {
      if (existingSet.has(uid)) continue;
      const usr = db.users.find((u) => u.id === uid);
      if (!usr) continue;
      db.registrations.push({
        id: id('reg'),
        tournamentId: trn.id,
        gameSlug: trn.gameSlug,
        userId: usr.id,
        teamId: null,
        inGameName: usr.displayName || usr.username,
        inGameId: usr.username,
        status: 'registered',
        registeredAt: new Date().toISOString(),
      });
      existingSet.add(uid);
    }
  }

  // --- ROOM MANAGEMENT ---
  function createMatchRoom(adminUser, payload) {
    const {
      tournamentId,
      roomName,
      roomCodeId,
      roomPassword,
      mapName = 'Bermuda',
      releaseAt,
      isReleased = false,
      assignmentMode,
      assignedUserIds = [],
    } = payload || {};

    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');
    if (!roomCodeId || !roomPassword) throw new Error('Room ID and password are required');

    const uniqueSelected = Array.from(
      new Set((Array.isArray(assignedUserIds) ? assignedUserIds : []).map(String))
    );

    if (uniqueSelected.length > 0) {
      ensureAssignedUsersRegistered(db, trn, uniqueSelected);
    }

    const room = {
      id: id('rm'),
      tournamentId,
      gameSlug: trn.gameSlug,
      roomName: String(roomName || `${trn.name} Room`).trim(),
      roomCodeId: String(roomCodeId).trim(),
      roomPassword: String(roomPassword).trim(),
      mapName: String(mapName).trim(),
      releaseAt: releaseAt || new Date().toISOString(),
      isReleased: Boolean(isReleased),
      assignmentMode: 'selected',
      assignedUserIds: uniqueSelected,
      status: isReleased ? 'released' : 'scheduled',
      createdAt: new Date().toISOString(),
    };

    db.matchRooms.unshift(room);
    if (room.isReleased) {
      for (const uid of room.assignedUserIds) {
        db.notifications.unshift({
          id: id('ntf'),
          userId: uid,
          gameSlug: trn.gameSlug,
          title: `Room Released: ${trn.name}`,
          message: `${room.roomName} is open! View your Room ID & Password inside ${trn.gameSlug.toUpperCase()}.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }
    }
    logAdmin(adminUser.id, 'CREATE_MATCH_ROOM', 'match_room', room.id, {
      tournamentId,
      roomName: room.roomName,
      isReleased: room.isReleased,
      assignmentMode: 'selected',
      assignedCount: room.assignedUserIds.length,
    });
    store.save();
    return room;
  }

  function updateMatchRoomPlayers(adminUser, roomId, { assignedUserIds = [] } = {}) {
    const db = store.getState();
    const room = db.matchRooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Room not found');
    const prevSet = new Set(room.assignedUserIds || []);
    const uniqueSelected = Array.from(
      new Set((Array.isArray(assignedUserIds) ? assignedUserIds : []).map(String))
    );
    const trn = db.arenaTournaments.find((t) => t.id === room.tournamentId);
    if (trn && uniqueSelected.length > 0) {
      ensureAssignedUsersRegistered(db, trn, uniqueSelected);
    }

    room.assignmentMode = 'selected';
    room.assignedUserIds = uniqueSelected;

    if (room.isReleased) {
      const notifyTargets = room.assignedUserIds.filter((uid) => !prevSet.has(uid));
      for (const uid of notifyTargets) {
        db.notifications.unshift({
          id: id('ntf'),
          userId: uid,
          gameSlug: room.gameSlug,
          title: `Selected for ${room.roomName}`,
          message: `You were selected by Admin! Open ${trn?.name || room.roomName} to view Room ID & Password.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    logAdmin(adminUser.id, 'UPDATE_ROOM_PLAYERS', 'match_room', room.id, {
      assignmentMode: 'selected',
      assignedCount: room.assignedUserIds.length,
    });
    store.save();
    return room;
  }

  function releaseMatchRoom(adminUser, roomId, releaseFlag = true) {
    const db = store.getState();
    const room = db.matchRooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Room not found');
    room.isReleased = Boolean(releaseFlag);
    room.status = room.isReleased ? 'released' : 'scheduled';
    if (room.isReleased) {
      room.releaseAt = new Date().toISOString();
      const trn = db.arenaTournaments.find((t) => t.id === room.tournamentId);
      for (const uid of room.assignedUserIds || []) {
        db.notifications.unshift({
          id: id('ntf'),
          userId: uid,
          gameSlug: room.gameSlug,
          title: `Room Credentials Released`,
          message: `Room ID & Password for ${trn?.name || room.roomName} are now unlocked.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }
    }
    logAdmin(adminUser.id, 'RELEASE_MATCH_ROOM', 'match_room', room.id, {
      isReleased: room.isReleased,
    });
    store.save();
    return room;
  }

  // --- RESULT SUBMISSION & ADMIN VERIFICATION ---
  function computePoints(trn, placement, kills) {
    const perKill = Number(trn?.scoringRules?.pointsPerKill ?? 10);
    const table = trn?.scoringRules?.placementPoints || { 1: 100, 2: 75, 3: 55, 4: 40, 5: 30 };
    const placementPoints = Number(table[String(placement)] ?? Math.max(0, 25 - placement * 2));
    const killPoints = Math.max(0, Number(kills || 0)) * perKill;
    return {
      placementPoints,
      killPoints,
      totalPoints: placementPoints + killPoints,
    };
  }

  function submitMatchResult(actorUser, payload) {
    const { tournamentId, userId, placement, kills = 0 } = payload || {};
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');

    const targetUserId = actorUser.role === 'admin' && userId ? userId : actorUser.id;
    const isReg = db.registrations.some(
      (r) => r.tournamentId === tournamentId && r.userId === targetUserId
    );
    if (!isReg && actorUser.role !== 'admin') {
      throw new Error('Only registered players can submit results for this tournament');
    }

    const pNum = Number(placement);
    const kNum = Number(kills);
    if (!Number.isInteger(pNum) || pNum < 1) throw new Error('Valid placement (>=1) required');
    if (!Number.isInteger(kNum) || kNum < 0) throw new Error('Valid kills (>=0) required');

    const pts = computePoints(trn, pNum, kNum);
    const existing = db.matchResults.find(
      (r) => r.tournamentId === tournamentId && r.userId === targetUserId
    );

    if (existing) {
      if (existing.verified && actorUser.role !== 'admin') {
        throw new Error('Verified results cannot be modified by players');
      }
      existing.placement = pNum;
      existing.kills = kNum;
      existing.placementPoints = pts.placementPoints;
      existing.killPoints = pts.killPoints;
      existing.totalPoints = pts.totalPoints;
      existing.submittedAt = new Date().toISOString();
      store.save();
      return existing;
    }

    const reg = db.registrations.find(
      (r) => r.tournamentId === tournamentId && r.userId === targetUserId
    );

    const record = {
      id: id('res'),
      matchId: `m_${tournamentId}`,
      tournamentId,
      gameSlug: trn.gameSlug,
      userId: targetUserId,
      teamId: reg?.teamId || null,
      placement: pNum,
      kills: kNum,
      placementPoints: pts.placementPoints,
      killPoints: pts.killPoints,
      totalPoints: pts.totalPoints,
      verified: false,
      verifiedBy: null,
      submittedAt: new Date().toISOString(),
      verifiedAt: null,
    };

    db.matchResults.unshift(record);
    store.save();
    return record;
  }

  function verifyMatchResult(adminUser, resultId, approve = true) {
    const db = store.getState();
    const res = db.matchResults.find((r) => r.id === resultId);
    if (!res) throw new Error('Match result not found');

    const trn = db.arenaTournaments.find((t) => t.id === res.tournamentId);
    const wasVerified = res.verified;
    res.verified = Boolean(approve);
    res.verifiedBy = adminUser.id;
    res.verifiedAt = new Date().toISOString();

    if (res.verified && !wasVerified) {
      const player = db.users.find((u) => u.id === res.userId);
      const reward = res.placement === 1 ? trn?.rewardPoints || 100 : Math.round(res.totalPoints / 2);
      if (player) {
        player.arenaCoins = (player.arenaCoins ?? 200) + reward;
        if (res.placement === 1) {
          player.trophies = (player.trophies ?? 0) + 1;
        }
      }
      db.coinTransactions.unshift({
        id: id('coin'),
        userId: res.userId,
        title: `${trn?.name || res.gameSlug.toUpperCase()} Verified Placement #${res.placement}`,
        amount: reward,
        type: 'tournament_reward',
        createdAt: new Date().toISOString(),
      });
      db.notifications.unshift({
        id: id('ntf'),
        userId: res.userId,
        gameSlug: res.gameSlug,
        title: `Result Verified: #${res.placement} (${res.totalPoints} pts)`,
        message: `You earned +${reward} virtual Arena Points in ${trn?.name || 'Tournament'}.`,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }

    logAdmin(adminUser.id, 'VERIFY_MATCH_RESULT', 'match_result', res.id, {
      tournamentId: res.tournamentId,
      userId: res.userId,
      totalPoints: res.totalPoints,
      verified: res.verified,
    });
    store.save();
    return res;
  }

  // --- COMMON LEADERBOARD (Overall, Free Fire, BGMI, Ludo + Timeframe) ---
  function getLeaderboard({ game = 'overall', period = 'all-time' } = {}) {
    const db = store.getState();
    const now = Date.now();
    const periodMs = {
      daily: 24 * 3600 * 1000,
      weekly: 7 * 24 * 3600 * 1000,
      monthly: 30 * 24 * 3600 * 1000,
      'all-time': Infinity,
    }[period] ?? Infinity;

    const withinPeriod = (iso) => {
      if (periodMs === Infinity || !iso) return true;
      return now - new Date(iso).getTime() <= periodMs;
    };

    const rows = db.users
      .filter((u) => u.role !== 'admin')
      .map((u) => {
        // Free Fire & BGMI verified results
        const ffResults = db.matchResults.filter(
          (r) =>
            r.verified &&
            r.userId === u.id &&
            r.gameSlug === 'free-fire' &&
            withinPeriod(r.verifiedAt || r.submittedAt)
        );
        const bgmiResults = db.matchResults.filter(
          (r) =>
            r.verified &&
            r.userId === u.id &&
            r.gameSlug === 'bgmi' &&
            withinPeriod(r.verifiedAt || r.submittedAt)
        );

        // Ludo verified matches
        const ludoMatches = (db.matchHistory || []).filter(
          (h) =>
            h.players.some((p) => p.userId === u.id) &&
            withinPeriod(h.finishedAt || h.createdAt)
        );
        const ludoWins = ludoMatches.filter((h) => h.winnerId === u.id).length;
        const ludoStat = db.stats[u.id];
        const ludoPoints =
          period === 'all-time' && ludoStat
            ? ludoStat.wins * 100 + ludoStat.tokensCaptured * 10
            : ludoWins * 100 + (ludoMatches.length - ludoWins) * 20;
        const ludoPlayed =
          period === 'all-time' && ludoStat
            ? Math.max(ludoMatches.length, ludoStat.matchesPlayed)
            : ludoMatches.length;
        const ludoWinTotal =
          period === 'all-time' && ludoStat
            ? Math.max(ludoWins, ludoStat.wins)
            : ludoWins;

        const ffPoints = ffResults.reduce((s, r) => s + r.totalPoints, 0);
        const ffWins = ffResults.filter((r) => r.placement === 1).length;
        const bgmiPoints = bgmiResults.reduce((s, r) => s + r.totalPoints, 0);
        const bgmiWins = bgmiResults.filter((r) => r.placement === 1).length;

        let matchesPlayed = 0;
        let wins = 0;
        let totalPoints = 0;

        if (game === 'free-fire') {
          matchesPlayed = ffResults.length;
          wins = ffWins;
          totalPoints = ffPoints;
        } else if (game === 'bgmi') {
          matchesPlayed = bgmiResults.length;
          wins = bgmiWins;
          totalPoints = bgmiPoints;
        } else if (game === 'ludo') {
          matchesPlayed = ludoPlayed;
          wins = ludoWinTotal;
          totalPoints = ludoPoints;
        } else {
          matchesPlayed = ffResults.length + bgmiResults.length + ludoPlayed;
          wins = ffWins + bgmiWins + ludoWinTotal;
          totalPoints = ffPoints + bgmiPoints + ludoPoints;
        }

        return {
          ...ludoService.sanitizeUser(u),
          matchesPlayed,
          wins,
          totalPoints,
        };
      })
      .sort((a, b) => b.totalPoints - a.totalPoints || b.wins - a.wins || b.eloRating - a.eloRating);

    return rows.map((row, idx) => ({ ...row, rank: idx + 1 }));
  }

  // --- PLAYER CONTESTS & NOTIFICATIONS ---
  function getPlayerDashboard(user) {
    const db = store.getState();
    const myRegs = db.registrations.filter(
      (r) => r.userId === user.id && r.status !== 'cancelled'
    );
    const myTrnIds = new Set(myRegs.map((r) => r.tournamentId));

    const ludoActive = ludoService.getUserActiveMatches(user.id);
    const ludoStats = ludoService.getStatsAndHistory(user.id);

    const ffBgmiOngoing = db.arenaTournaments
      .filter((t) => t.status === 'ongoing' && myTrnIds.has(t.id))
      .map((t) => ({
        kind: 'tournament',
        gameSlug: t.gameSlug,
        id: t.id,
        title: t.name,
        subtitle: `${t.matchFormat} • Live`,
        to: `/games/${t.gameSlug}`,
      }));

    const ffBgmiUpcoming = db.arenaTournaments
      .filter(
        (t) =>
          ['published', 'registration_open', 'registration_closed', 'upcoming'].includes(t.status) &&
          myTrnIds.has(t.id)
      )
      .map((t) => ({
        kind: 'tournament',
        gameSlug: t.gameSlug,
        id: t.id,
        title: t.name,
        subtitle: `${t.startDate} ${t.startTime} • ${t.matchFormat}`,
        to: `/games/${t.gameSlug}`,
      }));

    const ffBgmiResults = db.matchResults
      .filter((r) => r.userId === user.id && r.verified)
      .map((r) => {
        const trn = db.arenaTournaments.find((t) => t.id === r.tournamentId);
        return {
          kind: 'result',
          gameSlug: r.gameSlug,
          id: r.id,
          title: `${trn?.name || r.gameSlug.toUpperCase()} • #${r.placement}`,
          subtitle: `${r.kills} Kills • ${r.totalPoints} pts`,
          to: `/games/${r.gameSlug}`,
        };
      });

    const notifications = db.notifications
      .filter((n) => n.userId === null || n.userId === user.id)
      .slice(0, 25);

    const banners = db.banners.filter((b) => b.isActive);
    const announcements = db.announcements.filter((a) => a.isActive);

    return {
      user: ludoService.sanitizeUser(user),
      games: getGameStatsSummary(),
      banners,
      announcements,
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead).length,
      contests: {
        ongoing: [
          ...ludoActive.map((m) => ({
            kind: 'match',
            gameSlug: 'ludo',
            id: m.id,
            title: `Live Ludo ${m.mode.toUpperCase()} (${m.matchType})`,
            subtitle: `Turn #${m.turnNumber}`,
            to: `/games/ludo/play/${m.id}`,
          })),
          ...ffBgmiOngoing,
        ],
        upcoming: ffBgmiUpcoming,
        result: [
          ...ludoStats.history.slice(0, 10).map((h) => ({
            kind: 'match',
            gameSlug: 'ludo',
            id: h.matchId,
            title: `Ludo ${h.mode.toUpperCase()} • ${
              h.winnerId === user.id ? 'Victory (+50 Coins)' : 'Completed'
            }`,
            subtitle: `Winner: ${h.winnerName} • ${h.totalTurns} turns`,
            to: `/games/ludo/play/${h.matchId}`,
          })),
          ...ffBgmiResults,
        ],
      },
      registrations: myRegs.map((r) => ({
        ...r,
        tournament: db.arenaTournaments.find((t) => t.id === r.tournamentId) || null,
      })),
      coinTransactions: (db.coinTransactions || []).filter((tx) => tx.userId === user.id).slice(0, 30),
    };
  }

  function markNotificationsRead(userId) {
    const db = store.getState();
    for (const n of db.notifications) {
      if (n.userId === userId) n.isRead = true;
    }
    store.save();
    return { ok: true };
  }

  function verifyRegistrationPayment(adminUser, regId, { approve = true, note = '' } = {}) {
    const db = store.getState();
    const reg = db.registrations.find((r) => r.id === regId);
    if (!reg) throw new Error('Registration not found');
    const trn = db.arenaTournaments.find((t) => t.id === reg.tournamentId);
    const now = new Date().toISOString();

    if (approve) {
      if (trn && reg.teamId) {
        const team = db.teams.find((t) => t.id === reg.teamId);
        if (team) {
          const limit = Number(trn.teamLimit || (isClashSquadTournament(trn) ? 12 : 0));
          const alreadyApproved = getApprovedTeams(db, trn.id).filter((t) => t.id !== team.id).length;
          if (limit > 0 && alreadyApproved >= limit) {
            throw new Error(`Maximum ${limit} approved teams reached`);
          }
          team.approvalStatus = 'approved';
          team.approvedAt = now;
        }
      }
      reg.paymentStatus = 'approved';
      reg.status = 'registered';
      reg.approvedAt = now;
      reg.approvedBy = adminUser.id;
      reg.adminNote = String(note || '').trim();
      if (trn) {
        const limit = Number(trn.teamLimit || (isClashSquadTournament(trn) ? 12 : 0));
        if (limit > 0 && getApprovedTeams(db, trn.id).length >= limit) {
          trn.status = 'registration_closed';
        }
      }
      db.notifications.unshift({
        id: id('ntf'),
        userId: reg.userId,
        gameSlug: reg.gameSlug,
        title: `Registration Successfully Confirmed!`,
        message: `Your registration${reg.paymentAmountInr || trn?.entryFeeInr ? ` (₹${reg.paymentAmountInr || trn?.entryFeeInr}, UTR: ${reg.paymentRef || 'Verified'})` : ''} for ${trn?.name || 'Tournament'} has been approved by Admin. Registration Successfully!`,
        isRead: false,
        createdAt: now,
      });
    } else {
      reg.paymentStatus = 'rejected';
      reg.status = 'cancelled';
      reg.rejectedAt = now;
      reg.approvedBy = adminUser.id;
      reg.adminNote = String(note || '').trim();
      if (reg.teamId) {
        const tm = db.teams.find((t) => t.id === reg.teamId);
        if (tm && tm.captainId === reg.userId) {
          db.teams = db.teams.filter((t) => t.id !== reg.teamId);
        }
      }
      db.notifications.unshift({
        id: id('ntf'),
        userId: reg.userId,
        gameSlug: reg.gameSlug,
        title: `Payment Not Verified: ${trn?.name || 'Tournament'}`,
        message:
          reg.adminNote ||
          `Your payment proof (${reg.paymentRef || 'N/A'}) could not be verified. Please contact Admin.`,
        isRead: false,
        createdAt: now,
      });
    }

    logAdmin(adminUser.id, approve ? 'APPROVE_PAYMENT' : 'REJECT_PAYMENT', 'registration', regId, {
      tournamentId: reg.tournamentId,
      userId: reg.userId,
      paymentRef: reg.paymentRef,
    });
    store.save();
    return {
      ...reg,
      player: getUserPublic(reg.userId),
      tournamentName: trn?.name || reg.tournamentId,
    };
  }

  function updatePaymentSettings(adminUser, { upiId, merchantName, customQrUrl } = {}) {
    const db = store.getState();
    db.paymentSettings = {
      upiId: String(upiId ?? db.paymentSettings?.upiId ?? '').trim().slice(0, 120),
      merchantName: String(merchantName ?? db.paymentSettings?.merchantName ?? 'ESPORTS ARENA')
        .trim()
        .slice(0, 48),
      customQrUrl: String(customQrUrl ?? db.paymentSettings?.customQrUrl ?? '').trim().slice(0, 500),
    };
    logAdmin(adminUser.id, 'UPDATE_PAYMENT_SETTINGS', 'settings', 'upi', {
      upiId: db.paymentSettings.upiId,
      hasCustomQr: Boolean(db.paymentSettings.customQrUrl),
    });
    store.save();
    return db.paymentSettings;
  }

  // --- ADMIN OVERVIEW & CMS ---
  function getAdminOverview() {
    const db = store.getState();
    return {
      games: getGameStatsSummary(),
      paymentSettings: db.paymentSettings || { upiId: '', merchantName: 'ESPORTS ARENA', customQrUrl: '' },
      siteSettings: db.siteSettings || getPublicSiteInfo().siteSettings,
      supportTickets: (db.supportTickets || []).slice(0, 60),
      players: db.users.map((u) => ({
        ...ludoService.sanitizeUser(u),
        stats: db.stats[u.id] || null,
      })),
      tournaments: db.arenaTournaments.map((t) => enrichTournament(t, { role: 'admin' })),
      ludoTournaments: db.tournaments,
      ludoMatches: db.matches.slice(0, 50),
      registrations: db.registrations.map((r) => ({
        ...r,
        player: getUserPublic(r.userId),
        team: r.teamId ? db.teams.find((t) => t.id === r.teamId) || null : null,
        tournamentName:
          db.arenaTournaments.find((t) => t.id === r.tournamentId)?.name || r.tournamentId,
      })),
      rooms: db.matchRooms,
      results: db.matchResults.map((r) => ({
        ...r,
        player: getUserPublic(r.userId),
        tournamentName:
          db.arenaTournaments.find((t) => t.id === r.tournamentId)?.name || r.tournamentId,
      })),
      banners: db.banners,
      announcements: db.announcements,
      notifications: db.notifications.slice(0, 40),
      adminLogs: db.adminLogs.slice(0, 60),
    };
  }

  function createBanner(adminUser, payload) {
    const db = store.getState();
    const banner = {
      id: id('bnr'),
      gameSlug: payload.gameSlug || 'free-fire',
      badge: String(payload.badge || 'TOURNAMENT').trim(),
      title: String(payload.title || 'ESPORTS ARENA').trim(),
      highlight: String(payload.highlight || '').trim(),
      subtitle: String(payload.subtitle || '').trim(),
      ctaLabel: String(payload.ctaLabel || 'Explore').trim(),
      ctaRoute: String(payload.ctaRoute || '/').trim(),
      gradient: payload.gradient || 'from-slate-900 via-blue-950 to-indigo-900',
      isActive: true,
    };
    db.banners.unshift(banner);
    logAdmin(adminUser.id, 'CREATE_BANNER', 'banner', banner.id, { title: banner.title });
    store.save();
    return banner;
  }

  function createAnnouncement(adminUser, payload) {
    const db = store.getState();
    const ann = {
      id: id('ann'),
      gameSlug: payload.gameSlug || null,
      title: String(payload.title || 'Arena Update').trim(),
      message: String(payload.message || '').trim(),
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    db.announcements.unshift(ann);
    logAdmin(adminUser.id, 'CREATE_ANNOUNCEMENT', 'announcement', ann.id, { title: ann.title });
    store.save();
    return ann;
  }

  function sendNotification(adminUser, payload) {
    const db = store.getState();
    const ntf = {
      id: id('ntf'),
      userId: payload.userId || null,
      gameSlug: payload.gameSlug || null,
      title: String(payload.title || 'Arena Notification').trim(),
      message: String(payload.message || '').trim(),
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    db.notifications.unshift(ntf);
    logAdmin(adminUser.id, 'SEND_NOTIFICATION', 'notification', ntf.id, { title: ntf.title });
    store.save();
    return ntf;
  }

  function grantVirtualPoints(adminUser, { userId, amount, reason }) {
    const db = store.getState();
    const player = db.users.find((u) => u.id === userId);
    if (!player) throw new Error('Player not found');
    const pts = Number(amount);
    if (!Number.isInteger(pts) || pts <= 0 || pts > 5000) {
      throw new Error('Bonus amount must be between 1 and 5000 virtual points');
    }
    player.arenaCoins = (player.arenaCoins ?? 200) + pts;
    db.coinTransactions.unshift({
      id: id('coin'),
      userId,
      title: reason || 'Admin Skill Bonus Points',
      amount: pts,
      type: 'admin_grant',
      createdAt: new Date().toISOString(),
    });
    logAdmin(adminUser.id, 'GRANT_VIRTUAL_POINTS', 'user', userId, { amount: pts, reason });
    store.save();
    return ludoService.sanitizeUser(player);
  }

  // --- ADMIN DELETE OPERATIONS ---
  function deleteTournament(adminUser, tournamentId) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');
    db.arenaTournaments = db.arenaTournaments.filter((t) => t.id !== tournamentId);
    db.registrations = db.registrations.filter((r) => r.tournamentId !== tournamentId);
    db.teams = db.teams.filter((tm) => tm.tournamentId !== tournamentId);
    db.matchRooms = db.matchRooms.filter((rm) => rm.tournamentId !== tournamentId);
    db.matchResults = db.matchResults.filter((rs) => rs.tournamentId !== tournamentId);
    logAdmin(adminUser.id, 'DELETE_TOURNAMENT', 'tournament', tournamentId, { name: trn.name });
    store.save();
    broadcaster.broadcastChannel('arena', 'tournament_catalog_updated', { gameSlug: trn.gameSlug });
    return { ok: true, id: tournamentId };
  }

  function deleteMatchRoom(adminUser, roomId) {
    const db = store.getState();
    const rm = db.matchRooms.find((r) => r.id === roomId);
    if (!rm) throw new Error('Room not found');
    db.matchRooms = db.matchRooms.filter((r) => r.id !== roomId);
    logAdmin(adminUser.id, 'DELETE_MATCH_ROOM', 'match_room', roomId, { roomName: rm.roomName });
    store.save();
    return { ok: true, id: roomId };
  }

  function deleteRegistration(adminUser, regId) {
    const db = store.getState();
    const reg = db.registrations.find((r) => r.id === regId);
    if (!reg) throw new Error('Registration not found');
    db.registrations = db.registrations.filter((r) => r.id !== regId);
    if (reg.teamId) {
      const tm = db.teams.find((t) => t.id === reg.teamId);
      if (tm && tm.captainId === reg.userId) {
        db.teams = db.teams.filter((t) => t.id !== reg.teamId);
      } else if (tm) {
        tm.members = (tm.members || []).filter((m) => m.userId !== reg.userId);
      }
    }
    for (const rm of db.matchRooms) {
      if (rm.tournamentId === reg.tournamentId && Array.isArray(rm.assignedUserIds)) {
        rm.assignedUserIds = rm.assignedUserIds.filter((uid) => uid !== reg.userId);
      }
    }
    logAdmin(adminUser.id, 'DELETE_REGISTRATION', 'registration', regId, {
      tournamentId: reg.tournamentId,
      userId: reg.userId,
    });
    store.save();
    return { ok: true, id: regId };
  }

  function deleteMatchResult(adminUser, resultId) {
    const db = store.getState();
    const res = db.matchResults.find((r) => r.id === resultId);
    if (!res) throw new Error('Result not found');
    db.matchResults = db.matchResults.filter((r) => r.id !== resultId);
    logAdmin(adminUser.id, 'DELETE_RESULT', 'match_result', resultId, {
      tournamentId: res.tournamentId,
    });
    store.save();
    return { ok: true, id: resultId };
  }

  function deleteBanner(adminUser, bannerId) {
    const db = store.getState();
    if (!db.banners.some((b) => b.id === bannerId)) throw new Error('Banner not found');
    db.banners = db.banners.filter((b) => b.id !== bannerId);
    logAdmin(adminUser.id, 'DELETE_BANNER', 'banner', bannerId, {});
    store.save();
    return { ok: true, id: bannerId };
  }

  function deleteAnnouncement(adminUser, annId) {
    const db = store.getState();
    if (!db.announcements.some((a) => a.id === annId)) throw new Error('Announcement not found');
    db.announcements = db.announcements.filter((a) => a.id !== annId);
    logAdmin(adminUser.id, 'DELETE_ANNOUNCEMENT', 'announcement', annId, {});
    store.save();
    return { ok: true, id: annId };
  }

  // --- PUBLIC SITE SETTINGS, PRIVACY POLICY & HELPLINE TICKETS ---
  function getPublicSiteInfo() {
    const db = store.getState();
    const s = db.siteSettings || {};
    return {
      siteSettings: {
        publisherName: s.publisherName || 'ESPORTS ARENA India',
        appName: s.appName || 'ESPORTS ARENA',
        supportEmail: s.supportEmail || 'support@esportsarena.in',
        helplinePhone: s.helplinePhone || '+91 9827375875',
        whatsappNumber: s.whatsappNumber || '919827375875',
        defaultWhatsappGroupUrl:
          s.defaultWhatsappGroupUrl ||
          'https://chat.whatsapp.com/ICNPiLldV5K3UDhquMYiMZ?s=cl&p=a&iam=2',
        supportHours: s.supportHours || '10:00 AM - 10:00 PM IST (Daily)',
        websiteUrl: s.websiteUrl || 'https://tournament-app-v8mh.onrender.com',
        effectiveDate: s.effectiveDate || '2026-12-18',
      },
    };
  }

  function updateSiteSettings(adminUser, payload = {}) {
    const db = store.getState();
    const current = getPublicSiteInfo().siteSettings;
    const rawWa = String(payload.whatsappNumber ?? current.whatsappNumber ?? '')
      .replace(/[^0-9]/g, '')
      .slice(0, 16);
    db.siteSettings = {
      publisherName: String(payload.publisherName ?? current.publisherName)
        .trim()
        .slice(0, 80) || 'ESPORTS ARENA India',
      appName: String(payload.appName ?? current.appName)
        .trim()
        .slice(0, 60) || 'ESPORTS ARENA',
      supportEmail: String(payload.supportEmail ?? current.supportEmail)
        .trim()
        .slice(0, 120),
      helplinePhone: String(payload.helplinePhone ?? current.helplinePhone)
        .trim()
        .slice(0, 32),
      whatsappNumber: rawWa,
      defaultWhatsappGroupUrl: String(
        payload.defaultWhatsappGroupUrl ?? current.defaultWhatsappGroupUrl
      )
        .trim()
        .slice(0, 300),
      supportHours: String(payload.supportHours ?? current.supportHours)
        .trim()
        .slice(0, 80),
      websiteUrl: String(payload.websiteUrl ?? current.websiteUrl)
        .trim()
        .slice(0, 200),
      effectiveDate: String(payload.effectiveDate ?? current.effectiveDate)
        .trim()
        .slice(0, 32),
    };
    logAdmin(adminUser.id, 'UPDATE_SITE_SETTINGS', 'settings', 'site', {
      supportEmail: db.siteSettings.supportEmail,
      helplinePhone: db.siteSettings.helplinePhone,
    });
    store.save();
    return db.siteSettings;
  }

  function submitSupportTicket(user, payload = {}) {
    const db = store.getState();
    if (!Array.isArray(db.supportTickets)) db.supportTickets = [];
    const name = String(payload.name || user?.displayName || '').trim().slice(0, 80);
    const contact = String(payload.contact || '').trim().slice(0, 120);
    const category = String(payload.category || 'General Help').trim().slice(0, 48);
    const subject = String(payload.subject || '').trim().slice(0, 120);
    const message = String(payload.message || '').trim().slice(0, 1200);
    if (!name || name.length < 2) throw new Error('Please enter your name.');
    if (!contact || contact.length < 4) {
      throw new Error('Please enter your phone number, WhatsApp, or email so Admin can reply.');
    }
    if (!message || message.length < 5) {
      throw new Error('Please describe your issue or question.');
    }
    const ticket = {
      id: id('tkt'),
      userId: user?.id || null,
      username: user?.username || null,
      name,
      contact,
      category,
      subject: subject || category,
      message,
      status: 'open',
      adminNote: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.supportTickets.unshift(ticket);
    if (db.supportTickets.length > 200) db.supportTickets = db.supportTickets.slice(0, 200);
    store.save();
    return ticket;
  }

  function updateSupportTicketStatus(adminUser, ticketId, { status, adminNote } = {}) {
    const db = store.getState();
    if (!Array.isArray(db.supportTickets)) db.supportTickets = [];
    const ticket = db.supportTickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('Support ticket not found');
    const allowed = ['open', 'in_review', 'resolved'];
    if (status && allowed.includes(status)) ticket.status = status;
    if (typeof adminNote === 'string') ticket.adminNote = adminNote.trim().slice(0, 300);
    ticket.updatedAt = new Date().toISOString();
    logAdmin(adminUser.id, 'UPDATE_SUPPORT_TICKET', 'support_ticket', ticketId, {
      status: ticket.status,
    });
    store.save();
    return ticket;
  }

  function deleteSupportTicket(adminUser, ticketId) {
    const db = store.getState();
    if (!Array.isArray(db.supportTickets) || !db.supportTickets.some((t) => t.id === ticketId)) {
      throw new Error('Support ticket not found');
    }
    db.supportTickets = db.supportTickets.filter((t) => t.id !== ticketId);
    logAdmin(adminUser.id, 'DELETE_SUPPORT_TICKET', 'support_ticket', ticketId, {});
    store.save();
    return { ok: true, id: ticketId };
  }

  // --- LEAGUE SCHEDULING, TEAM VS TEAM BRACKETS & MULTI-MATCH POINT TABLE ---
  function buildRoundPairs(competitors, roundNumber = 1) {
    if (competitors.length < 2) return [];
    if (roundNumber <= 1) {
      const pairs = [];
      for (let i = 0; i < competitors.length; i += 2) {
        pairs.push([competitors[i], competitors[i + 1] || null]);
      }
      return pairs;
    }

    // Standard Circle-Method Round-Robin pairing so Round 2+ never repeats Round 1 opponents
    const pool = [...competitors];
    if (pool.length % 2 === 1) pool.push(null);
    const n = pool.length;
    const fixed = pool[0];
    const rotating = pool.slice(1);
    const shift = (roundNumber - 1) % (n - 1);
    const rotated = [
      ...rotating.slice(rotating.length - shift),
      ...rotating.slice(0, rotating.length - shift),
    ];
    const arranged = [fixed, ...rotated];
    const pairs = [];
    for (let i = 0; i < n / 2; i += 1) {
      const a = arranged[i];
      const b = arranged[n - 1 - i];
      if (!a && !b) continue;
      if (!a) pairs.push([b, null]);
      else pairs.push([a, b]);
    }
    return pairs;
  }

  function generateTournamentFixtures(adminUser, tournamentId, payload = {}) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');
    if (!Array.isArray(trn.fixtures)) trn.fixtures = [];

    const {
      mode = 'league_full_map',
      roundLabel,
      roundNumber,
      mapNames = ['Bermuda', 'Purgatory', 'Kalahari'],
      topCount = 6,
      knockoutStyle = 'full_map',
    } = payload;

    const competitors = getCompetitorsList(trn, db);
    if (competitors.length === 0) {
      throw new Error('At least 1 registered team or player is required before generating fixtures');
    }

    if (mode === 'league_full_map') {
      const maps = Array.isArray(mapNames) && mapNames.length > 0 ? mapNames : ['Bermuda', 'Purgatory', 'Kalahari'];
      const startNum = trn.fixtures.length + 1;
      maps.forEach((m, idx) => {
        trn.fixtures.push({
          id: id('fix'),
          mode: 'league_full_map',
          matchNumber: startNum + idx,
          roundLabel: `League Match ${idx + 1} (${String(m).trim()})`,
          mapName: String(m).trim(),
          participants: competitors.map((c, sIdx) => ({
            competitorKey: c.competitorKey,
            userId: c.userId,
            slotNumber: c.slotNumber || sIdx + 1,
            name: c.name,
            captainName: c.captainName,
            status: c.status,
          })),
          status: 'scheduled',
          createdAt: new Date().toISOString(),
        });
      });
    } else if (mode === 'team_vs_team') {
      if (competitors.length < 2) {
        throw new Error('At least 2 teams or players are needed for Team vs Team matchups');
      }
      const existingVsRounds = new Set(
        trn.fixtures.filter((f) => f.mode === 'team_vs_team').map((f) => f.roundLabel)
      ).size;
      const effectiveRound = Number(roundNumber) > 0 ? Number(roundNumber) : existingVsRounds + 1;
      const label = String(roundLabel || `4v4 League Round ${effectiveRound}`)
        .trim()
        .slice(0, 60);
      const baseNum = trn.fixtures.length + 1;
      const pairs = buildRoundPairs(competitors, effectiveRound);

      pairs.forEach(([teamA, teamB], idx) => {
        trn.fixtures.push({
          id: id('fix'),
          mode: 'team_vs_team',
          matchNumber: baseNum + idx,
          roundNumber: effectiveRound,
          roundLabel: label,
          mapName: 'Clash Squad 4v4',
          teamA: {
            id: teamA.competitorKey,
            userId: teamA.userId,
            slotNumber: teamA.slotNumber,
            name: teamA.name,
            captainName: teamA.captainName,
          },
          teamB: teamB
            ? {
                id: teamB.competitorKey,
                userId: teamB.userId,
                slotNumber: teamB.slotNumber,
                name: teamB.name,
                captainName: teamB.captainName,
              }
            : null,
          winnerId: teamB ? null : teamA.competitorKey,
          winnerName: teamB ? null : teamA.name,
          status: teamB ? 'scheduled' : 'completed',
          createdAt: new Date().toISOString(),
        });
      });
    } else if (mode === 'knockout_top') {
      const standings = computeTournamentStandings(trn, db);
      const count = Math.max(2, Math.min(standings.length, Number(topCount || trn.knockoutTopCount || 6)));
      trn.knockoutTopCount = count;
      const finalists = standings.slice(0, count);
      if (knockoutStyle === 'vs' && finalists.length >= 2) {
        const baseNum = trn.fixtures.length + 1;
        const stageName =
          count === 2
            ? 'Grand Final 4v4 (Top 2)'
            : count === 4
              ? '4v4 Semi-Finals (Top 4)'
              : `4v4 Knockout Bracket (Top ${count})`;
        for (let i = 0; i < Math.floor(finalists.length / 2); i += 1) {
          const a = finalists[i];
          const b = finalists[finalists.length - 1 - i];
          trn.fixtures.push({
            id: id('fix'),
            mode: 'team_vs_team',
            matchNumber: baseNum + i,
            roundLabel: String(roundLabel || stageName).trim(),
            mapName: 'Clash Squad Knockout 4v4',
            teamA: {
              id: a.competitorKey,
              userId: a.userId,
              slotNumber: a.rank,
              name: `${a.name} (#${a.rank})`,
              captainName: a.captainName,
            },
            teamB: {
              id: b.competitorKey,
              userId: b.userId,
              slotNumber: b.rank,
              name: `${b.name} (#${b.rank})`,
              captainName: b.captainName,
            },
            winnerId: null,
            winnerName: null,
            status: 'scheduled',
            createdAt: new Date().toISOString(),
          });
        }
      } else {
        trn.fixtures.push({
          id: id('fix'),
          mode: 'knockout_top',
          matchNumber: trn.fixtures.length + 1,
          roundLabel: String(roundLabel || `Grand Final Knockout (Top ${count} Teams)`).trim(),
          mapName: 'Bermuda / Kalahari Final',
          participants: finalists.map((f, idx) => ({
            competitorKey: f.competitorKey,
            userId: f.userId,
            slotNumber: idx + 1,
            name: f.name,
            captainName: f.captainName,
            leagueRank: f.rank,
            leaguePoints: f.totalPoints,
          })),
          status: 'scheduled',
          createdAt: new Date().toISOString(),
        });
      }
    } else {
      throw new Error('Invalid fixture generation mode');
    }

    logAdmin(adminUser.id, 'GENERATE_FIXTURES', 'tournament', tournamentId, { mode });
    store.save();
    return enrichTournament(trn, adminUser);
  }

  function setFixtureWinner(adminUser, tournamentId, fixtureId, { winnerId } = {}) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');
    const fixture = (trn.fixtures || []).find((f) => f.id === fixtureId);
    if (!fixture || fixture.mode !== 'team_vs_team') {
      throw new Error('Team vs Team fixture not found');
    }
    const chosen =
      fixture.teamA?.id === winnerId
        ? fixture.teamA
        : fixture.teamB?.id === winnerId
          ? fixture.teamB
          : null;
    if (!chosen) throw new Error('Selected winner must belong to this match');

    fixture.winnerId = chosen.id;
    fixture.winnerName = chosen.name;
    fixture.status = 'completed';

    if (!Array.isArray(trn.matchEntries)) trn.matchEntries = [];
    const label = `${fixture.roundLabel} #${fixture.matchNumber}`;
    const existing = trn.matchEntries.find(
      (e) => e.matchLabel === label && e.competitorKey === chosen.id
    );
    const pts = computePoints(trn, 1, 0);
    if (!existing) {
      trn.matchEntries.push({
        id: id('mpt'),
        matchLabel: label,
        competitorKey: chosen.id,
        teamId: chosen.id.startsWith('team_') ? chosen.id : null,
        userId: chosen.id.startsWith('team_') ? null : chosen.id,
        competitorName: chosen.name,
        captainName: chosen.captainName || '',
        slotNumber: chosen.slotNumber || 1,
        placement: 1,
        kills: 0,
        placementPoints: pts.placementPoints,
        killPoints: 0,
        totalPoints: pts.totalPoints,
        updatedAt: new Date().toISOString(),
      });
    }

    logAdmin(adminUser.id, 'SET_FIXTURE_WINNER', 'fixture', fixtureId, {
      tournamentId,
      winnerName: chosen.name,
    });
    store.save();
    return enrichTournament(trn, adminUser);
  }

  function deleteTournamentFixture(adminUser, tournamentId, fixtureId) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');
    if (!Array.isArray(trn.fixtures) || !trn.fixtures.some((f) => f.id === fixtureId)) {
      throw new Error('Fixture not found');
    }
    trn.fixtures = trn.fixtures.filter((f) => f.id !== fixtureId);
    logAdmin(adminUser.id, 'DELETE_FIXTURE', 'fixture', fixtureId, { tournamentId });
    store.save();
    return enrichTournament(trn, adminUser);
  }

  function recordTournamentMatchPoint(
    adminUser,
    tournamentId,
    { matchLabel = 'Match 1 - Bermuda', competitorId, placement, kills = 0 } = {}
  ) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');
    const cleanLabel = String(matchLabel || 'Match 1').trim().slice(0, 64);
    const competitors = getCompetitorsList(trn, db);
    const target = competitors.find(
      (c) => c.competitorKey === competitorId || c.userId === competitorId || c.teamId === competitorId
    );
    if (!target) throw new Error('Selected team or player is not registered in this tournament');

    const pNum = Number(placement);
    const kNum = Number(kills || 0);
    if (!Number.isInteger(pNum) || pNum < 1) throw new Error('Placement must be >= 1');
    if (!Number.isInteger(kNum) || kNum < 0) throw new Error('Kills must be >= 0');

    const pts = computePoints(trn, pNum, kNum);
    if (!Array.isArray(trn.matchEntries)) trn.matchEntries = [];
    const existing = trn.matchEntries.find(
      (e) => e.matchLabel === cleanLabel && e.competitorKey === target.competitorKey
    );

    if (existing) {
      existing.placement = pNum;
      existing.kills = kNum;
      existing.placementPoints = pts.placementPoints;
      existing.killPoints = pts.killPoints;
      existing.totalPoints = pts.totalPoints;
      existing.updatedAt = new Date().toISOString();
    } else {
      trn.matchEntries.push({
        id: id('mpt'),
        matchLabel: cleanLabel,
        competitorKey: target.competitorKey,
        teamId: target.teamId,
        userId: target.userId,
        competitorName: target.name,
        captainName: target.captainName,
        slotNumber: target.slotNumber,
        placement: pNum,
        kills: kNum,
        placementPoints: pts.placementPoints,
        killPoints: pts.killPoints,
        totalPoints: pts.totalPoints,
        updatedAt: new Date().toISOString(),
      });
    }

    logAdmin(adminUser.id, 'RECORD_POINT_ENTRY', 'tournament', tournamentId, {
      matchLabel: cleanLabel,
      team: target.name,
      placement: pNum,
      kills: kNum,
      totalPoints: pts.totalPoints,
    });
    store.save();
    return enrichTournament(trn, adminUser);
  }

  function deleteTournamentPointEntry(adminUser, tournamentId, entryId) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');
    if (!Array.isArray(trn.matchEntries) || !trn.matchEntries.some((e) => e.id === entryId)) {
      throw new Error('Point entry not found');
    }
    trn.matchEntries = trn.matchEntries.filter((e) => e.id !== entryId);
    logAdmin(adminUser.id, 'DELETE_POINT_ENTRY', 'point_entry', entryId, { tournamentId });
    store.save();
    return enrichTournament(trn, adminUser);
  }

  function recordBulkMatchPoints(adminUser, tournamentId, { matchLabel, rows = [] } = {}) {
    const db = store.getState();
    const trn = db.arenaTournaments.find((t) => t.id === tournamentId);
    if (!trn) throw new Error('Tournament not found');
    const cleanLabel = String(matchLabel || 'League Match 1').trim().slice(0, 64);
    const competitors = getCompetitorsList(trn, db);
    if (!Array.isArray(trn.matchEntries)) trn.matchEntries = [];
    let updatedCount = 0;

    for (const row of Array.isArray(rows) ? rows : []) {
      const target = competitors.find(
        (c) =>
          c.competitorKey === row.competitorId ||
          c.userId === row.competitorId ||
          c.teamId === row.competitorId
      );
      if (!target) continue;
      const pNum = Number(row.placement);
      const kNum = Number(row.kills || 0);
      if (!Number.isInteger(pNum) || pNum < 1 || !Number.isInteger(kNum) || kNum < 0) continue;

      const pts = computePoints(trn, pNum, kNum);
      const existing = trn.matchEntries.find(
        (e) => e.matchLabel === cleanLabel && e.competitorKey === target.competitorKey
      );
      if (existing) {
        existing.placement = pNum;
        existing.kills = kNum;
        existing.placementPoints = pts.placementPoints;
        existing.killPoints = pts.killPoints;
        existing.totalPoints = pts.totalPoints;
        existing.updatedAt = new Date().toISOString();
      } else {
        trn.matchEntries.push({
          id: id('mpt'),
          matchLabel: cleanLabel,
          competitorKey: target.competitorKey,
          teamId: target.teamId,
          userId: target.userId,
          competitorName: target.name,
          captainName: target.captainName,
          slotNumber: target.slotNumber,
          placement: pNum,
          kills: kNum,
          placementPoints: pts.placementPoints,
          killPoints: pts.killPoints,
          totalPoints: pts.totalPoints,
          updatedAt: new Date().toISOString(),
        });
      }
      updatedCount += 1;
    }

    if (updatedCount === 0) {
      throw new Error('Enter at least one valid team Rank (>=1) to save bulk scores');
    }
    logAdmin(adminUser.id, 'RECORD_BULK_POINTS', 'tournament', tournamentId, {
      matchLabel: cleanLabel,
      updatedCount,
    });
    store.save();
    return enrichTournament(trn, adminUser);
  }

  const clashSquad = createClashSquadService(store, broadcaster, logAdmin, enrichTournament);

  return {
    getGameStatsSummary,
    listTournaments,
    getTournamentById,
    createTournament,
    updateTournament,
    deleteTournament,
    registerForTournament,
    verifyRegistrationPayment,
    deleteRegistration,
    updatePaymentSettings,
    getPublicSiteInfo,
    updateSiteSettings,
    submitSupportTicket,
    updateSupportTicketStatus,
    deleteSupportTicket,
    generateTournamentFixtures,
    setFixtureWinner,
    deleteTournamentFixture,
    recordTournamentMatchPoint,
    recordBulkMatchPoints,
    deleteTournamentPointEntry,
    addTeamMember,
    removeTeamMember,
    createMatchRoom,
    updateMatchRoomPlayers,
    releaseMatchRoom,
    deleteMatchRoom,
    submitMatchResult,
    verifyMatchResult,
    deleteMatchResult,
    getLeaderboard,
    getPlayerDashboard,
    markNotificationsRead,
    getAdminOverview,
    createBanner,
    deleteBanner,
    createAnnouncement,
    deleteAnnouncement,
    sendNotification,
    grantVirtualPoints,
    clashSquad,
  };
}
