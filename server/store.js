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
    return {
      games: createGamesCatalog(now),
      arenaTournaments: [],
      teams: [],
      registrations: [],
      matchRooms: [],
      commonMatches: [],
      matchResults: [],
      banners: [],
      announcements: [],
      notifications: [],
      adminLogs: [],
      paymentSettings: {
        upiId: process.env.UPI_ID || '',
        merchantName: 'ESPORTS ARENA',
        customQrUrl: '',
      },
      siteSettings: {
        publisherName: 'ESPORTS ARENA India',
        appName: 'ESPORTS ARENA',
        supportEmail: process.env.SUPPORT_EMAIL || 'support@esportsarena.in',
        helplinePhone: process.env.HELPLINE_PHONE || '+91 9827375875',
        whatsappNumber: process.env.WHATSAPP_NUMBER || '919827375875',
        defaultWhatsappGroupUrl:
          process.env.WHATSAPP_GROUP_URL ||
          'https://chat.whatsapp.com/ICNPiLldV5K3UDhquMYiMZ?s=cl&p=a&iam=2',
        supportHours: '10:00 AM - 10:00 PM IST (Daily)',
        websiteUrl: 'https://tournament-app-v8mh.onrender.com',
        effectiveDate: '2026-12-18',
      },
      supportTickets: [],
    };
  }

  function createSeedState() {
    const now = new Date().toISOString();
    const includeTestAdmin =
      process.env.NODE_ENV !== 'production' && !process.env.ADMIN_USERNAME;

    const users = includeTestAdmin
      ? [
          {
            id: 'usr_arena_admin',
            username: 'arena_admin',
            displayName: 'Arena Admin',
            role: 'admin',
            avatarColor: '#2563EB',
            passwordHash: hashPassword('ArenaAdmin123!'),
            eloRating: 1300,
            arenaCoins: 1000,
            trophies: 0,
            lastDailyClaimAt: null,
            createdAt: now,
          },
        ]
      : [];

    return {
      users,
      stats: {},
      rooms: [],
      matches: [],
      matchHistory: [],
      matchmakingQueue: [],
      tournaments: [],
      coinTransactions: [],
      demoPurged: true,
      ...createDefaultArenaData(now),
    };
  }

  function purgeDemoData(loaded) {
    if (loaded.demoPurged) return loaded;

    const demoUserIds = new Set([
      'usr_alpha_striker',
      'usr_nova_queen',
      'usr_crimson_ace',
      'usr_cyber_wolf',
    ]);
    const demoArenaTrnIds = new Set([
      'trn_ff_bermuda_solo',
      'trn_ff_clash_squad',
      'trn_ff_lone_wolf',
      'trn_ff_completed_1',
      'trn_bgmi_erangel_squad',
      'trn_bgmi_tdm',
      'trn_bgmi_duo',
      'trn_bgmi_completed_1',
    ]);
    const demoLudoTrnIds = new Set(['trn_arena_open_1', 'trn_ludo_league_1']);
    const demoRoomIds = new Set(['rm_ff_clash_1', 'rm_ff_solo_1', 'rm_bgmi_tdm_1']);
    const demoRegIds = new Set(['reg_ff_1', 'reg_bgmi_1']);
    const demoResultIds = new Set(['res_ff_1', 'res_ff_2', 'res_bgmi_1', 'res_bgmi_2']);
    const demoBannerIds = new Set(['bnr_ff', 'bnr_bgmi', 'bnr_ludo']);
    const demoAnnIds = new Set(['ann_1']);
    const demoNotifIds = new Set(['ntf_1', 'ntf_2']);
    const demoLogIds = new Set(['log_seed_1']);

    loaded.users = (loaded.users || []).filter((u) => !demoUserIds.has(u.id));
    if (loaded.stats) {
      for (const uid of demoUserIds) {
        delete loaded.stats[uid];
      }
      delete loaded.stats.usr_arena_admin;
    }
    loaded.tournaments = (loaded.tournaments || []).filter((t) => !demoLudoTrnIds.has(t.id));
    loaded.arenaTournaments = (loaded.arenaTournaments || []).filter(
      (t) => !demoArenaTrnIds.has(t.id)
    );
    loaded.matchRooms = (loaded.matchRooms || []).filter((r) => !demoRoomIds.has(r.id));
    loaded.registrations = (loaded.registrations || []).filter((r) => !demoRegIds.has(r.id));
    loaded.matchResults = (loaded.matchResults || []).filter((r) => !demoResultIds.has(r.id));
    loaded.banners = (loaded.banners || []).filter((b) => !demoBannerIds.has(b.id));
    loaded.announcements = (loaded.announcements || []).filter((a) => !demoAnnIds.has(a.id));
    loaded.notifications = (loaded.notifications || []).filter((n) => !demoNotifIds.has(n.id));
    loaded.adminLogs = (loaded.adminLogs || []).filter((l) => !demoLogIds.has(l.id));
    loaded.demoPurged = true;
    return loaded;
  }

  function migrateState(loaded) {
    const now = new Date().toISOString();
    const defaults = createDefaultArenaData(now);

    if (
      process.env.NODE_ENV !== 'production' &&
      !process.env.ADMIN_USERNAME &&
      !loaded.users.some((u) => u.role === 'admin')
    ) {
      loaded.users.unshift({
        id: 'usr_arena_admin',
        username: 'arena_admin',
        displayName: 'Arena Admin',
        role: 'admin',
        avatarColor: '#2563EB',
        passwordHash: hashPassword('ArenaAdmin123!'),
        eloRating: 1300,
        arenaCoins: 1000,
        trophies: 0,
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
    if (!loaded.paymentSettings) loaded.paymentSettings = defaults.paymentSettings;
    if (!loaded.siteSettings) {
      loaded.siteSettings = defaults.siteSettings;
    } else {
      loaded.siteSettings = { ...defaults.siteSettings, ...loaded.siteSettings };
    }
    if (!loaded.supportTickets) loaded.supportTickets = defaults.supportTickets;
    return purgeDemoData(loaded);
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
      signal: AbortSignal.timeout(10000),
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
          signal: AbortSignal.timeout(8000),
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
