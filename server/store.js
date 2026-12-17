import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { hashPassword } from './auth.js';

export function createStore(dataFilePath) {
  const resolvedPath =
    dataFilePath || path.resolve(process.cwd(), 'data', 'arena-db.json');

  function ensureDir() {
    const dir = path.dirname(resolvedPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  function createGamesCatalog(now) {
    return [
      {
        id: 'game_free_fire',
        slug: 'free-fire',
        name: 'FREE FIRE',
        tagline: 'Battle Royale, Clash Squad & Lone Wolf Cups',
        modes: [
          'Full Map Solo',
          'Full Map Duo',
          'Full Map Squad',
          'Clash Squad',
          'Lone Wolf',
          'Free Match',
        ],
        isActive: true,
        createdAt: now,
      },
      {
        id: 'game_bgmi',
        slug: 'bgmi',
        name: 'BGMI',
        tagline: 'Battlegrounds Mobile India Competitive Scrims & Cups',
        modes: ['Solo', 'Duo', 'Squad', 'TDM', 'Custom Room'],
        isActive: true,
        createdAt: now,
      },
      {
        id: 'game_ludo',
        slug: 'ludo',
        name: 'LUDO',
        tagline: 'Built-in Online Multiplayer & Knockout/League Cups',
        modes: [
          '1v1',
          '4 Players',
          'Private Room',
          'Random Matchmaking',
          'Ludo Knockout Tournament',
          'Ludo League Tournament',
        ],
        isActive: true,
        createdAt: now,
      },
    ];
  }

  function createDefaultArenaData(now) {
    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    const tomorrowDate = tomorrow.slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString();
    const yesterdayDate = yesterday.slice(0, 10);
    const inTwoHours = new Date(Date.now() + 2 * 3600000).toISOString();
    const pastHour = new Date(Date.now() - 3600000).toISOString();

    const arenaTournaments = [
      // FREE FIRE
      {
        id: 'trn_ff_bermuda_solo',
        gameSlug: 'free-fire',
        name: 'FF Bermuda Solo Cup',
        imageTheme: 'from-orange-500 via-red-600 to-slate-900',
        matchFormat: 'Full Map Solo',
        description: '48-player Bermuda Battle Royale Solo tournament. Skill & survival points.',
        startDate: tomorrowDate,
        startTime: '20:00',
        registrationDeadline: tomorrow,
        maxParticipants: 48,
        rules: 'No emulators or third-party tools. Screenshot required for verification.',
        scoringRules: {
          pointsPerKill: 10,
          placementPoints: { 1: 100, 2: 75, 3: 55, 4: 40, 5: 30, 6: 20 },
        },
        rewardPoints: 250,
        status: 'registration_open',
        createdBy: 'usr_arena_admin',
        createdAt: now,
      },
      {
        id: 'trn_ff_clash_squad',
        gameSlug: 'free-fire',
        name: 'FF Clash Squad 4v4 Showdown',
        imageTheme: 'from-cyan-500 via-blue-700 to-slate-900',
        matchFormat: 'Clash Squad',
        description: 'Fast-paced 4v4 Clash Squad rooms. Room IDs released 15 min before match.',
        startDate: now.slice(0, 10),
        startTime: '21:30',
        registrationDeadline: tomorrow,
        maxParticipants: 16,
        rules: 'Standard Clash Squad loadout. No grenade spam in round 1.',
        scoringRules: {
          pointsPerKill: 15,
          placementPoints: { 1: 120, 2: 60 },
        },
        rewardPoints: 300,
        status: 'ongoing',
        createdBy: 'usr_arena_admin',
        createdAt: now,
      },
      {
        id: 'trn_ff_lone_wolf',
        gameSlug: 'free-fire',
        name: 'FF Lone Wolf 1v1 Masters',
        imageTheme: 'from-rose-600 via-purple-800 to-slate-900',
        matchFormat: 'Lone Wolf',
        description: 'Pure 1v1 aim duel in Iron Cage. Best of 5 rounds.',
        startDate: tomorrowDate,
        startTime: '18:00',
        registrationDeadline: tomorrow,
        maxParticipants: 32,
        rules: '1v1 Lone Wolf official arena rules.',
        scoringRules: {
          pointsPerKill: 10,
          placementPoints: { 1: 100, 2: 50 },
        },
        rewardPoints: 180,
        status: 'upcoming',
        createdBy: 'usr_arena_admin',
        createdAt: now,
      },
      {
        id: 'trn_ff_completed_1',
        gameSlug: 'free-fire',
        name: 'FF Weekend Squad Open #1',
        imageTheme: 'from-amber-500 via-orange-700 to-slate-900',
        matchFormat: 'Full Map Squad',
        description: 'Completed Free Fire Squad showcase with verified rankings.',
        startDate: yesterdayDate,
        startTime: '19:00',
        registrationDeadline: yesterday,
        maxParticipants: 48,
        rules: '4-player squads on Bermuda.',
        scoringRules: {
          pointsPerKill: 10,
          placementPoints: { 1: 100, 2: 75, 3: 55, 4: 40 },
        },
        rewardPoints: 300,
        status: 'completed',
        createdBy: 'usr_arena_admin',
        createdAt: yesterday,
      },

      // BGMI
      {
        id: 'trn_bgmi_erangel_squad',
        gameSlug: 'bgmi',
        name: 'BGMI Erangel Squad Championship',
        imageTheme: 'from-amber-500 via-yellow-700 to-slate-900',
        matchFormat: 'Squad',
        description: 'Classic 4-player Erangel TPP custom room championship.',
        startDate: tomorrowDate,
        startTime: '20:30',
        registrationDeadline: tomorrow,
        maxParticipants: 64,
        rules: 'Mobile devices only. Level 30+ BGMI ID required.',
        scoringRules: {
          pointsPerKill: 10,
          placementPoints: { 1: 120, 2: 90, 3: 70, 4: 50, 5: 35 },
        },
        rewardPoints: 400,
        status: 'registration_open',
        createdBy: 'usr_arena_admin',
        createdAt: now,
      },
      {
        id: 'trn_bgmi_tdm',
        gameSlug: 'bgmi',
        name: 'BGMI TDM Warehouse 4v4',
        imageTheme: 'from-emerald-500 via-teal-800 to-slate-900',
        matchFormat: 'TDM',
        description: 'High-intensity Warehouse TDM room battles.',
        startDate: now.slice(0, 10),
        startTime: '22:00',
        registrationDeadline: tomorrow,
        maxParticipants: 16,
        rules: 'M416 / AKM allowed. No slide glitches.',
        scoringRules: {
          pointsPerKill: 5,
          placementPoints: { 1: 100, 2: 50 },
        },
        rewardPoints: 200,
        status: 'ongoing',
        createdBy: 'usr_arena_admin',
        createdAt: now,
      },
      {
        id: 'trn_bgmi_duo',
        gameSlug: 'bgmi',
        name: 'BGMI Miramar Duo Clash',
        imageTheme: 'from-sky-500 via-indigo-800 to-slate-900',
        matchFormat: 'Duo',
        description: 'Tactical Duo custom room series on Miramar.',
        startDate: tomorrowDate,
        startTime: '17:30',
        registrationDeadline: tomorrow,
        maxParticipants: 40,
        rules: '2-player teams. Join room 10 minutes before start.',
        scoringRules: {
          pointsPerKill: 10,
          placementPoints: { 1: 100, 2: 75, 3: 55 },
        },
        rewardPoints: 220,
        status: 'upcoming',
        createdBy: 'usr_arena_admin',
        createdAt: now,
      },
      {
        id: 'trn_bgmi_completed_1',
        gameSlug: 'bgmi',
        name: 'BGMI Solo Scrims #1',
        imageTheme: 'from-violet-600 via-slate-800 to-slate-950',
        matchFormat: 'Solo',
        description: 'Completed BGMI Solo scrims with verified kill & placement standings.',
        startDate: yesterdayDate,
        startTime: '19:30',
        registrationDeadline: yesterday,
        maxParticipants: 50,
        rules: 'Erangel Solo TPP.',
        scoringRules: {
          pointsPerKill: 10,
          placementPoints: { 1: 100, 2: 75, 3: 55 },
        },
        rewardPoints: 250,
        status: 'completed',
        createdBy: 'usr_arena_admin',
        createdAt: yesterday,
      },
    ];

    const matchRooms = [
      {
        id: 'rm_ff_clash_1',
        tournamentId: 'trn_ff_clash_squad',
        gameSlug: 'free-fire',
        roomName: 'FF Clash Room #A1',
        roomCodeId: 'FF-884210',
        roomPassword: 'ARENA99',
        mapName: 'Bermuda Clash',
        releaseAt: pastHour,
        isReleased: true,
        assignedUserIds: ['usr_alpha_striker', 'usr_nova_queen'],
        status: 'live',
        createdAt: now,
      },
      {
        id: 'rm_ff_solo_1',
        tournamentId: 'trn_ff_bermuda_solo',
        gameSlug: 'free-fire',
        roomName: 'FF Bermuda Main Lobby',
        roomCodeId: 'FF-551902',
        roomPassword: 'SOLO2026',
        mapName: 'Bermuda',
        releaseAt: inTwoHours,
        isReleased: false,
        assignedUserIds: [],
        status: 'scheduled',
        createdAt: now,
      },
      {
        id: 'rm_bgmi_tdm_1',
        tournamentId: 'trn_bgmi_tdm',
        gameSlug: 'bgmi',
        roomName: 'BGMI Warehouse Room #1',
        roomCodeId: 'BG-772341',
        roomPassword: 'TDM44',
        mapName: 'Warehouse',
        releaseAt: pastHour,
        isReleased: true,
        assignedUserIds: ['usr_alpha_striker', 'usr_crimson_ace'],
        status: 'live',
        createdAt: now,
      },
    ];

    const registrations = [
      {
        id: 'reg_ff_1',
        tournamentId: 'trn_ff_clash_squad',
        gameSlug: 'free-fire',
        userId: 'usr_alpha_striker',
        teamId: null,
        inGameName: 'AlphaFF',
        inGameId: '284719201',
        status: 'registered',
        registeredAt: now,
      },
      {
        id: 'reg_bgmi_1',
        tournamentId: 'trn_bgmi_tdm',
        gameSlug: 'bgmi',
        userId: 'usr_alpha_striker',
        teamId: null,
        inGameName: 'AlphaBGMI',
        inGameId: '5192038471',
        status: 'registered',
        registeredAt: now,
      },
    ];

    const matchResults = [
      {
        id: 'res_ff_1',
        matchId: 'm_ff_completed_1',
        tournamentId: 'trn_ff_completed_1',
        gameSlug: 'free-fire',
        userId: 'usr_alpha_striker',
        teamId: null,
        placement: 1,
        kills: 8,
        placementPoints: 100,
        killPoints: 80,
        totalPoints: 180,
        verified: true,
        verifiedBy: 'usr_arena_admin',
        submittedAt: yesterday,
        verifiedAt: yesterday,
      },
      {
        id: 'res_ff_2',
        matchId: 'm_ff_completed_1',
        tournamentId: 'trn_ff_completed_1',
        gameSlug: 'free-fire',
        userId: 'usr_nova_queen',
        teamId: null,
        placement: 2,
        kills: 5,
        placementPoints: 75,
        killPoints: 50,
        totalPoints: 125,
        verified: true,
        verifiedBy: 'usr_arena_admin',
        submittedAt: yesterday,
        verifiedAt: yesterday,
      },
      {
        id: 'res_bgmi_1',
        matchId: 'm_bgmi_completed_1',
        tournamentId: 'trn_bgmi_completed_1',
        gameSlug: 'bgmi',
        userId: 'usr_nova_queen',
        teamId: null,
        placement: 1,
        kills: 9,
        placementPoints: 100,
        killPoints: 90,
        totalPoints: 190,
        verified: true,
        verifiedBy: 'usr_arena_admin',
        submittedAt: yesterday,
        verifiedAt: yesterday,
      },
      {
        id: 'res_bgmi_2',
        matchId: 'm_bgmi_completed_1',
        tournamentId: 'trn_bgmi_completed_1',
        gameSlug: 'bgmi',
        userId: 'usr_crimson_ace',
        teamId: null,
        placement: 2,
        kills: 6,
        placementPoints: 75,
        killPoints: 60,
        totalPoints: 135,
        verified: true,
        verifiedBy: 'usr_arena_admin',
        submittedAt: yesterday,
        verifiedAt: yesterday,
      },
    ];

    const banners = [
      {
        id: 'bnr_ff',
        gameSlug: 'free-fire',
        badge: 'FREE FIRE • SKILL ARENA',
        title: 'FF BERMUDA',
        highlight: 'SOLO & CLASH SQUAD',
        subtitle: 'Register now, receive custom Room ID & Password, win free Arena Points!',
        ctaLabel: 'Explore Free Fire',
        ctaRoute: '/games/free-fire',
        gradient: 'from-orange-950 via-red-900 to-slate-900',
        isActive: true,
      },
      {
        id: 'bnr_bgmi',
        gameSlug: 'bgmi',
        badge: 'BGMI • CUSTOM SCRIMS',
        title: 'BGMI ERANGEL',
        highlight: 'SQUAD & TDM CUPS',
        subtitle: 'Build your Duo/Squad roster and climb the verified BGMI leaderboard!',
        ctaLabel: 'Explore BGMI',
        ctaRoute: '/games/bgmi',
        gradient: 'from-amber-950 via-yellow-900 to-slate-900',
        isActive: true,
      },
      {
        id: 'bnr_ludo',
        gameSlug: 'ludo',
        badge: 'BUILT-IN MULTIPLAYER',
        title: 'LIVE ONLINE LUDO',
        highlight: '2P & 4P BRACKETS',
        subtitle: 'Real-time board with server-verified dice, private rooms & knockout cups!',
        ctaLabel: 'Play Ludo Now',
        ctaRoute: '/games/ludo',
        gradient: 'from-slate-900 via-blue-950 to-indigo-900',
        isActive: true,
      },
    ];

    const announcements = [
      {
        id: 'ann_1',
        gameSlug: null,
        title: 'Welcome to ESPORTS ARENA Multi-Game Platform!',
        message:
          'Play Free Fire, BGMI & Live Multiplayer Ludo tournaments. Purely skill-based virtual points — zero gambling.',
        isActive: true,
        createdAt: now,
      },
    ];

    const notifications = [
      {
        id: 'ntf_1',
        userId: null,
        gameSlug: 'free-fire',
        title: 'FF Clash Squad Room Live',
        message: 'Registered players for FF Clash Squad 4v4 can now view Room #A1 credentials.',
        isRead: false,
        createdAt: now,
      },
      {
        id: 'ntf_2',
        userId: null,
        gameSlug: 'bgmi',
        title: 'BGMI Erangel Squad Registration Open',
        message: 'Create your Squad and register before the deadline to secure your slot.',
        isRead: false,
        createdAt: now,
      },
    ];

    return {
      games: createGamesCatalog(now),
      arenaTournaments,
      teams: [],
      registrations,
      matchRooms,
      commonMatches: [],
      matchResults,
      banners,
      announcements,
      notifications,
      adminLogs: [
        {
          id: 'log_seed_1',
          adminId: 'usr_arena_admin',
          action: 'PLATFORM_INIT',
          entityType: 'system',
          entityId: 'esports_arena',
          details: { games: ['free-fire', 'bgmi', 'ludo'] },
          createdAt: now,
        },
      ],
    };
  }

  function createSeedState() {
    const now = new Date().toISOString();
    const demoUsers = [
      {
        id: 'usr_arena_admin',
        username: 'arena_admin',
        displayName: 'Arena Admin',
        role: 'admin',
        avatarColor: '#2563EB',
        passwordHash: hashPassword('ArenaAdmin123!'),
        eloRating: 1300,
        arenaCoins: 1000,
        trophies: 5,
        lastDailyClaimAt: null,
        createdAt: now,
      },
      {
        id: 'usr_alpha_striker',
        username: 'alpha_striker',
        displayName: 'Alpha Striker',
        role: 'player',
        avatarColor: '#EF4444',
        passwordHash: hashPassword('ArenaPass123!'),
        eloRating: 1180,
        arenaCoins: 576,
        trophies: 3,
        lastDailyClaimAt: null,
        createdAt: now,
      },
      {
        id: 'usr_nova_queen',
        username: 'nova_queen',
        displayName: 'Nova Queen',
        role: 'player',
        avatarColor: '#F59E0B',
        passwordHash: hashPassword('ArenaPass123!'),
        eloRating: 1150,
        arenaCoins: 544,
        trophies: 2,
        lastDailyClaimAt: null,
        createdAt: now,
      },
      {
        id: 'usr_crimson_ace',
        username: 'crimson_ace',
        displayName: 'Crimson Ace',
        role: 'player',
        avatarColor: '#10B981',
        passwordHash: hashPassword('ArenaPass123!'),
        eloRating: 1090,
        arenaCoins: 463,
        trophies: 1,
        lastDailyClaimAt: null,
        createdAt: now,
      },
      {
        id: 'usr_cyber_wolf',
        username: 'cyber_wolf',
        displayName: 'Cyber Wolf',
        role: 'player',
        avatarColor: '#3B82F6',
        passwordHash: hashPassword('ArenaPass123!'),
        eloRating: 1040,
        arenaCoins: 398,
        trophies: 0,
        lastDailyClaimAt: null,
        createdAt: now,
      },
    ];

    const stats = {};
    for (const u of demoUsers) {
      stats[u.id] = {
        userId: u.id,
        matchesPlayed: 4,
        wins: u.trophies,
        losses: Math.max(0, 4 - u.trophies),
        tokensCaptured: u.trophies * 3 + 2,
        tokensHomed: u.trophies * 4 + 5,
        sixesRolled: 18,
        eloRating: u.eloRating,
        winStreak: u.trophies > 0 ? 1 : 0,
        bestStreak: Math.max(1, u.trophies),
        updatedAt: now,
      };
    }

    const tournamentId = 'trn_arena_open_1';
    const tournaments = [
      {
        id: tournamentId,
        title: 'Esports Arena Ludo Open #1',
        description: '4-Player 1v1 Knockout Bracket — Skill & ELO Trophy Event',
        formatType: 'knockout',
        mode: '2p',
        maxParticipants: 4,
        status: 'registration',
        createdBy: 'usr_alpha_striker',
        winnerId: null,
        createdAt: now,
        startedAt: null,
        completedAt: null,
        participants: [
          {
            userId: 'usr_crimson_ace',
            username: 'crimson_ace',
            displayName: 'Crimson Ace',
            seed: 1,
            eliminated: false,
            placement: null,
            joinedAt: now,
          },
          {
            userId: 'usr_cyber_wolf',
            username: 'cyber_wolf',
            displayName: 'Cyber Wolf',
            seed: 2,
            eliminated: false,
            placement: null,
            joinedAt: now,
          },
        ],
        matches: [],
      },
      {
        id: 'trn_ludo_league_1',
        title: 'Ludo 4-Player League Cup',
        description: 'Ludo League Tournament — Points & Bracket Competition',
        formatType: 'league',
        mode: '4p',
        maxParticipants: 4,
        status: 'registration',
        createdBy: 'usr_arena_admin',
        winnerId: null,
        createdAt: now,
        startedAt: null,
        completedAt: null,
        participants: [
          {
            userId: 'usr_alpha_striker',
            username: 'alpha_striker',
            displayName: 'Alpha Striker',
            seed: 1,
            eliminated: false,
            placement: null,
            joinedAt: now,
          },
        ],
        matches: [],
      },
    ];

    return {
      users: demoUsers,
      stats,
      rooms: [],
      matches: [],
      matchHistory: [],
      matchmakingQueue: [],
      tournaments,
      coinTransactions: [],
      ...createDefaultArenaData(now),
    };
  }

  function migrateState(loaded) {
    const now = new Date().toISOString();
    const defaults = createDefaultArenaData(now);

    if (!loaded.users.some((u) => u.role === 'admin')) {
      loaded.users.unshift({
        id: 'usr_arena_admin',
        username: 'arena_admin',
        displayName: 'Arena Admin',
        role: 'admin',
        avatarColor: '#2563EB',
        passwordHash: hashPassword('ArenaAdmin123!'),
        eloRating: 1300,
        arenaCoins: 1000,
        trophies: 5,
        lastDailyClaimAt: null,
        createdAt: now,
      });
    }
    for (const u of loaded.users) {
      if (!u.role) u.role = 'player';
    }
    if (!loaded.games) loaded.games = defaults.games;
    if (!loaded.arenaTournaments) loaded.arenaTournaments = defaults.arenaTournaments;
    if (!loaded.teams) loaded.teams = defaults.teams;
    if (!loaded.registrations) loaded.registrations = defaults.registrations;
    if (!loaded.matchRooms) loaded.matchRooms = defaults.matchRooms;
    if (!loaded.commonMatches) loaded.commonMatches = defaults.commonMatches;
    if (!loaded.matchResults) loaded.matchResults = defaults.matchResults;
    if (!loaded.banners) loaded.banners = defaults.banners;
    if (!loaded.announcements) loaded.announcements = defaults.announcements;
    if (!loaded.notifications) loaded.notifications = defaults.notifications;
    if (!loaded.adminLogs) loaded.adminLogs = defaults.adminLogs;
    if (!loaded.coinTransactions) loaded.coinTransactions = [];
    return loaded;
  }

  function syncEnvAdmin(targetState) {
    const envUser = String(process.env.ADMIN_USERNAME || '').trim().toLowerCase();
    const envPass = String(process.env.ADMIN_PASSWORD || '');
    const envDisplay = String(process.env.ADMIN_DISPLAY_NAME || 'Arena Admin').trim();
    if (!envUser || !envPass) return targetState;

    const now = new Date().toISOString();
    if (process.env.NODE_ENV === 'production' && envUser !== 'arena_admin') {
      targetState.users = targetState.users.filter((u) => u.username !== 'arena_admin');
    }

    const existing = targetState.users.find((u) => u.username.toLowerCase() === envUser);
    if (existing) {
      existing.role = 'admin';
      existing.displayName = envDisplay || existing.displayName;
      existing.passwordHash = hashPassword(envPass);
    } else {
      const adminId = `usr_admin_${crypto.createHash('sha1').update(envUser).digest('hex').slice(0, 8)}`;
      targetState.users.unshift({
        id: adminId,
        username: envUser,
        displayName: envDisplay,
        role: 'admin',
        avatarColor: '#2563EB',
        passwordHash: hashPassword(envPass),
        eloRating: 1300,
        arenaCoins: 1000,
        trophies: 5,
        lastDailyClaimAt: null,
        createdAt: now,
      });
      if (!targetState.stats[adminId]) {
        targetState.stats[adminId] = {
          userId: adminId,
          matchesPlayed: 0,
          wins: 0,
          losses: 0,
          tokensCaptured: 0,
          tokensHomed: 0,
          sixesRolled: 0,
          eloRating: 1300,
          winStreak: 0,
          bestStreak: 0,
          updatedAt: now,
        };
      }
    }
    return targetState;
  }

  let state;
  const supabaseEnabled = Boolean(
    !dataFilePath &&
      process.env.SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  let supabaseSyncChain = Promise.resolve();
  let supabaseReady = false;

  async function pushStateToSupabase(snapshot) {
    if (!supabaseEnabled) return;
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const res = await fetch(`${url}/rest/v1/arena_app_state`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id: 'main',
        state_json: snapshot,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Supabase state sync failed (${res.status}): ${txt}`);
    }
  }

  function scheduleSupabaseSync() {
    if (!supabaseEnabled || !supabaseReady) return;
    const snapshot = JSON.parse(JSON.stringify(state));
    supabaseSyncChain = supabaseSyncChain
      .then(() => pushStateToSupabase(snapshot))
      .catch((err) => {
        console.warn('[Supabase Sync]', err.message);
      });
  }

  async function initPersistence() {
    if (!supabaseEnabled) return false;
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    try {
      const res = await fetch(
        `${url}/rest/v1/arena_app_state?id=eq.main&select=state_json`,
        {
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
          },
        }
      );
      if (!res.ok) {
        const txt = await res.text();
        console.warn(
          `[Supabase] Persistent table not ready (${res.status}). Run 005_arena_persistence_and_admin.sql if needed: ${txt}`
        );
        return false;
      }
      const rows = await res.json();
      supabaseReady = true;
      if (Array.isArray(rows) && rows.length > 0 && rows[0]?.state_json) {
        state = syncEnvAdmin(migrateState(rows[0].state_json));
        saveLocalOnly();
        await pushStateToSupabase(state);
        console.log('[Supabase] Loaded authoritative state from arena_app_state');
      } else {
        state = syncEnvAdmin(state);
        saveLocalOnly();
        await pushStateToSupabase(state);
        console.log('[Supabase] Seeded initial state into arena_app_state');
      }
      return true;
    } catch (err) {
      console.warn('[Supabase] Startup sync warning:', err.message);
      return false;
    }
  }

  function load() {
    ensureDir();
    if (!fs.existsSync(resolvedPath)) {
      state = syncEnvAdmin(createSeedState());
      saveLocalOnly();
      return state;
    }
    try {
      const raw = fs.readFileSync(resolvedPath, 'utf8');
      state = syncEnvAdmin(migrateState(JSON.parse(raw)));
      saveLocalOnly();
      return state;
    } catch {
      state = syncEnvAdmin(createSeedState());
      saveLocalOnly();
      return state;
    }
  }

  function saveLocalOnly() {
    ensureDir();
    const tmpPath = `${resolvedPath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, resolvedPath);
  }

  function save() {
    saveLocalOnly();
    scheduleSupabaseSync();
  }

  load();

  return {
    getState: () => state,
    save,
    reload: load,
    initPersistence,
  };
}
