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

  function createSeedState() {
    const now = new Date().toISOString();
    const demoUsers = [
      {
        id: 'usr_alpha_striker',
        username: 'alpha_striker',
        displayName: 'Alpha Striker',
        avatarColor: '#EF4444',
        passwordHash: hashPassword('ArenaPass123!'),
        eloRating: 1180,
        trophies: 3,
        createdAt: now,
      },
      {
        id: 'usr_nova_queen',
        username: 'nova_queen',
        displayName: 'Nova Queen',
        avatarColor: '#F59E0B',
        passwordHash: hashPassword('ArenaPass123!'),
        eloRating: 1150,
        trophies: 2,
        createdAt: now,
      },
      {
        id: 'usr_crimson_ace',
        username: 'crimson_ace',
        displayName: 'Crimson Ace',
        avatarColor: '#10B981',
        passwordHash: hashPassword('ArenaPass123!'),
        eloRating: 1090,
        trophies: 1,
        createdAt: now,
      },
      {
        id: 'usr_cyber_wolf',
        username: 'cyber_wolf',
        displayName: 'Cyber Wolf',
        avatarColor: '#3B82F6',
        passwordHash: hashPassword('ArenaPass123!'),
        eloRating: 1040,
        trophies: 0,
        createdAt: now,
      },
    ];

    const stats = {};
    for (const u of demoUsers) {
      stats[u.id] = {
        userId: u.id,
        matchesPlayed: 4,
        wins: u.trophies,
        losses: 4 - u.trophies,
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
    ];

    return {
      users: demoUsers,
      stats,
      rooms: [],
      matches: [],
      matchHistory: [],
      matchmakingQueue: [],
      tournaments,
    };
  }

  let state;

  function load() {
    ensureDir();
    if (!fs.existsSync(resolvedPath)) {
      state = createSeedState();
      save();
      return state;
    }
    try {
      const raw = fs.readFileSync(resolvedPath, 'utf8');
      state = JSON.parse(raw);
      return state;
    } catch {
      state = createSeedState();
      save();
      return state;
    }
  }

  function save() {
    ensureDir();
    const tmpPath = `${resolvedPath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, resolvedPath);
  }

  load();

  return {
    getState: () => state,
    save,
    reload: load,
  };
}
