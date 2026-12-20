import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import {
  extractBearerToken,
  hashPassword,
  signToken,
  verifyPassword,
  verifyToken,
} from './auth.js';
import { createStore } from './store.js';
import { createLudoService } from './ludoService.js';
import { createTournamentService, GAME_FORMATS } from './tournamentService.js';

export function createArenaServer({ dataFilePath, enableTimer = true } = {}) {
  const store = createStore(dataFilePath);
  const app = express();
  app.use(cors());
  app.use(express.json());

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  // Track sockets: socket -> { userId, channels: Set<string> }
  const clientMeta = new Map();

  function sendJson(ws, event, data) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify({ event, data }));
    }
  }

  const broadcaster = {
    broadcastChannel(channel, event, data) {
      for (const [ws, meta] of clientMeta.entries()) {
        if (meta.channels.has(channel)) {
          sendJson(ws, event, data);
        }
      }
    },
    sendToUser(userId, event, data) {
      for (const [ws, meta] of clientMeta.entries()) {
        if (meta.userId === userId) {
          sendJson(ws, event, data);
        }
      }
    },
  };

  const ludoService = createLudoService(store, broadcaster);
  const tournamentService = createTournamentService(store, ludoService, broadcaster);

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/', 'http://localhost');
    const token = url.searchParams.get('token');
    const payload = verifyToken(token);
    if (!payload?.userId) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const meta = {
      userId: payload.userId,
      channels: new Set(),
    };
    clientMeta.set(ws, meta);
    sendJson(ws, 'connected', { userId: payload.userId });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'subscribe' && typeof msg.channel === 'string') {
          meta.channels.add(msg.channel);
          if (msg.channel.startsWith('match:')) {
            const matchId = msg.channel.slice(6);
            ludoService.setPlayerPresence(meta.userId, matchId, true);
            const match = ludoService.getMatch(matchId);
            if (match) {
              sendJson(ws, 'match_snapshot', match);
            }
          }
        } else if (msg.type === 'unsubscribe' && typeof msg.channel === 'string') {
          meta.channels.delete(msg.channel);
          if (msg.channel.startsWith('match:')) {
            const matchId = msg.channel.slice(6);
            const stillInMatch = Array.from(clientMeta.values()).some(
              (m) => m.userId === meta.userId && m.channels.has(msg.channel)
            );
            if (!stillInMatch) {
              ludoService.setPlayerPresence(meta.userId, matchId, false);
            }
          }
        } else if (msg.type === 'ping') {
          sendJson(ws, 'pong', { t: Date.now() });
        }
      } catch {
        // Ignore malformed WS payloads
      }
    });

    ws.on('close', () => {
      const channels = Array.from(meta.channels);
      const userId = meta.userId;
      clientMeta.delete(ws);

      for (const ch of channels) {
        if (ch.startsWith('match:')) {
          const matchId = ch.slice(6);
          const stillConnected = Array.from(clientMeta.values()).some(
            (m) => m.userId === userId && m.channels.has(ch)
          );
          if (!stillConnected) {
            ludoService.setPlayerPresence(userId, matchId, false);
          }
        }
      }
    });
  });

  function optionalAuth(req, res, next) {
    const token = extractBearerToken(req);
    const payload = verifyToken(token);
    if (payload?.userId) {
      const db = store.getState();
      const user = db.users.find((u) => u.id === payload.userId);
      if (user) req.user = user;
    }
    next();
  }

  function requireAuth(req, res, next) {
    const token = extractBearerToken(req);
    const payload = verifyToken(token);
    if (!payload?.userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const db = store.getState();
    const user = db.users.find((u) => u.id === payload.userId);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }
    req.user = user;
    next();
  }

  function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin authorization required' });
    }
    next();
  }

  // Healthcheck
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, service: 'esports-arena-multi-game', now: new Date().toISOString() });
  });

  // --- AUTH ROUTES ---
  app.get('/api/auth/demo-accounts', (req, res) => {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.ENABLE_DEMO_ACCOUNTS !== 'true'
    ) {
      return res.json({ accounts: [], productionMode: true });
    }
    const db = store.getState();
    const demos = db.users
      .filter((u) =>
        ['arena_admin', 'alpha_striker', 'nova_queen', 'crimson_ace', 'cyber_wolf'].includes(
          u.username
        )
      )
      .map(ludoService.sanitizeUser);
    res.json({ accounts: demos, productionMode: false });
  });

  app.post('/api/auth/register', (req, res) => {
    try {
      const { username, displayName, password } = req.body || {};
      const cleanUser = String(username || '').trim().toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(cleanUser)) {
        return res.status(400).json({
          error: 'Username must be 3-24 characters (letters, numbers, underscores)',
        });
      }
      if (!password || String(password).length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }

      const db = store.getState();
      if (db.users.some((u) => u.username.toLowerCase() === cleanUser)) {
        return res.status(409).json({ error: 'Username already taken' });
      }

      const palette = ['#EF4444', '#10B981', '#F59E0B', '#3B82F6', '#8B5CF6', '#EC4899'];
      const now = new Date().toISOString();
      const newUser = {
        id: `usr_${crypto.randomBytes(6).toString('hex')}`,
        username: cleanUser,
        displayName: (displayName || cleanUser).trim().slice(0, 32),
        avatarColor: palette[crypto.randomInt(0, palette.length)],
        passwordHash: hashPassword(String(password)),
        eloRating: 1000,
        arenaCoins: 200,
        trophies: 0,
        lastDailyClaimAt: null,
        createdAt: now,
      };
      db.users.push(newUser);
      db.stats[newUser.id] = {
        userId: newUser.id,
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
      store.save();

      const token = signToken({ userId: newUser.id, username: newUser.username });
      res.status(201).json({ token, user: ludoService.sanitizeUser(newUser) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body || {};
    const cleanUser = String(username || '').trim().toLowerCase();
    const db = store.getState();
    const user = db.users.find((u) => u.username.toLowerCase() === cleanUser);
    if (!user || !verifyPassword(String(password || ''), user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    const token = signToken({ userId: user.id, username: user.username });
    res.json({ token, user: ludoService.sanitizeUser(user) });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: ludoService.sanitizeUser(req.user) });
  });

  // --- ESPORTS ARENA PUBLIC & PLAYER DASHBOARD ENDPOINTS ---
  app.get('/api/arena/home', optionalAuth, (req, res) => {
    const db = store.getState();
    res.json({
      games: tournamentService.getGameStatsSummary(),
      banners: db.banners.filter((b) => b.isActive),
      announcements: db.announcements.filter((a) => a.isActive),
      featuredTournaments: tournamentService.listTournaments({ viewerUser: req.user }).slice(0, 9),
    });
  });

  app.get('/api/arena/dashboard', requireAuth, (req, res) => {
    res.json(tournamentService.getPlayerDashboard(req.user));
  });

  app.post('/api/arena/notifications/read', requireAuth, (req, res) => {
    res.json(tournamentService.markNotificationsRead(req.user.id));
  });

  app.get('/api/arena/leaderboard', (req, res) => {
    const game = String(req.query.game || 'overall');
    const period = String(req.query.period || 'all-time');
    res.json({ leaderboard: tournamentService.getLeaderboard({ game, period }) });
  });

  app.post('/api/arena/claim-daily-coins', requireAuth, (req, res) => {
    const db = store.getState();
    const today = new Date().toISOString().slice(0, 10);
    if (req.user.lastDailyClaimAt && req.user.lastDailyClaimAt.slice(0, 10) === today) {
      return res.status(400).json({ error: 'Daily bonus already claimed today! Come back tomorrow.' });
    }
    const now = new Date().toISOString();
    req.user.arenaCoins = (req.user.arenaCoins ?? 200) + 100;
    req.user.lastDailyClaimAt = now;
    if (!db.coinTransactions) db.coinTransactions = [];
    db.coinTransactions.unshift({
      id: `coin_${crypto.randomBytes(6).toString('hex')}`,
      userId: req.user.id,
      title: 'Daily Arena Check-In Bonus',
      amount: 100,
      type: 'bonus',
      createdAt: now,
    });
    store.save();
    res.json({ user: ludoService.sanitizeUser(req.user), claimed: 100 });
  });

  app.patch('/api/arena/profile', requireAuth, (req, res) => {
    const name = String(req.body?.displayName || '').trim().slice(0, 32);
    if (name.length < 2) {
      return res.status(400).json({ error: 'Display name must be at least 2 characters' });
    }
    req.user.displayName = name;
    store.save();
    res.json({ user: ludoService.sanitizeUser(req.user) });
  });

  // --- LUDO OVERVIEW & STATS ---
  app.get('/api/ludo/overview', requireAuth, (req, res) => {
    const activeMatches = ludoService.getUserActiveMatches(req.user.id);
    const statsData = ludoService.getStatsAndHistory(req.user.id);
    const matchmaking = ludoService.getMatchmakingStatus(req.user);
    res.json({
      activeMatches,
      ...statsData,
      matchmaking,
    });
  });

  // --- ROOMS ---
  app.get('/api/ludo/rooms', requireAuth, (req, res) => {
    res.json({ rooms: ludoService.listRooms() });
  });

  app.post('/api/ludo/rooms', requireAuth, (req, res) => {
    try {
      const room = ludoService.createRoom(req.user, req.body || {});
      res.status(201).json({ room });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/ludo/rooms/join', requireAuth, (req, res) => {
    try {
      const room = ludoService.joinRoom(req.user, req.body || {});
      res.json({ room });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/ludo/rooms/:roomId/ready', requireAuth, (req, res) => {
    try {
      const room = ludoService.toggleRoomReady(req.user, req.params.roomId);
      res.json({ room });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/ludo/rooms/:roomId/leave', requireAuth, (req, res) => {
    try {
      const room = ludoService.leaveRoom(req.user, req.params.roomId);
      res.json({ room });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/ludo/rooms/:roomId/start', requireAuth, (req, res) => {
    try {
      const result = ludoService.startRoomMatch(req.user, req.params.roomId);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- MATCHMAKING ---
  app.post('/api/ludo/matchmaking/join', requireAuth, (req, res) => {
    try {
      const result = ludoService.joinMatchmaking(req.user, req.body?.mode || '2p');
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/ludo/matchmaking/leave', requireAuth, (req, res) => {
    res.json(ludoService.leaveMatchmaking(req.user));
  });

  app.get('/api/ludo/matchmaking/status', requireAuth, (req, res) => {
    res.json(ludoService.getMatchmakingStatus(req.user));
  });

  // --- PLAY VS COMPUTER (CPU AI) ---
  app.post('/api/ludo/computer', requireAuth, (req, res) => {
    try {
      const match = ludoService.startComputerMatch(req.user, req.body || {});
      res.status(201).json({ match });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- LIVE MATCHES ---
  app.get('/api/ludo/matches/:matchId', requireAuth, (req, res) => {
    const match = ludoService.getMatch(req.params.matchId);
    if (!match) return res.status(404).json({ error: 'Match not found' });
    res.json({ match });
  });

  app.post('/api/ludo/matches/:matchId/roll', requireAuth, (req, res) => {
    try {
      const expectedVersion = req.body?.expectedVersion;
      const result = ludoService.rollDice(req.user.id, req.params.matchId, { expectedVersion });
      res.json(result);
    } catch (err) {
      const status = err.message?.includes('Duplicate') ? 409 : 400;
      res.status(status).json({ error: err.message });
    }
  });

  app.post('/api/ludo/matches/:matchId/move', requireAuth, (req, res) => {
    try {
      const { tokenIndex, expectedVersion } = req.body || {};
      const result = ludoService.moveToken(req.user.id, req.params.matchId, tokenIndex, {
        expectedVersion,
      });
      res.json(result);
    } catch (err) {
      const status = err.message?.includes('Duplicate') ? 409 : 400;
      res.status(status).json({ error: err.message });
    }
  });

  app.post('/api/ludo/matches/:matchId/forfeit', requireAuth, (req, res) => {
    try {
      const match = ludoService.forfeitMatch(req.user.id, req.params.matchId);
      res.json({ match });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- TOURNAMENTS ---
  app.get('/api/ludo/tournaments', requireAuth, (req, res) => {
    const db = store.getState();
    const usersById = Object.fromEntries(
      db.users.map((u) => [u.id, ludoService.sanitizeUser(u)])
    );
    res.json({ tournaments: ludoService.listTournaments(), usersById });
  });

  app.post('/api/ludo/tournaments', requireAuth, (req, res) => {
    try {
      const tournament = ludoService.createTournament(req.user, req.body || {});
      res.status(201).json({ tournament });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/ludo/tournaments/:id/join', requireAuth, (req, res) => {
    try {
      const tournament = ludoService.joinTournament(req.user, req.params.id);
      res.json({ tournament });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/ludo/tournaments/:id/start', requireAuth, (req, res) => {
    try {
      const tournament = ludoService.startTournament(req.user, req.params.id);
      res.json({ tournament });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/ludo/tournaments/:id/matches/:tMatchId/launch', requireAuth, (req, res) => {
    try {
      const result = ludoService.launchTournamentMatch(
        req.user,
        req.params.id,
        req.params.tMatchId
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get('/api/ludo/history', requireAuth, (req, res) => {
    res.json(ludoService.getLudoHistory(req.user.id));
  });

  // --- PUBLIC SITE SETTINGS & HELPLINE SUPPORT ---
  app.get('/api/public/site-info', (_req, res) => {
    res.json(tournamentService.getPublicSiteInfo());
  });

  app.post('/api/public/support-tickets', optionalAuth, (req, res) => {
    try {
      const ticket = tournamentService.submitSupportTicket(req.user || null, req.body || {});
      res.status(201).json({ ticket });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- COMMON TOURNAMENT SYSTEM (FREE FIRE, BGMI, LUDO) ---
  app.get('/api/tournaments', optionalAuth, (req, res) => {
    const gameSlug = req.query.game || undefined;
    const status = req.query.status || undefined;
    const format = req.query.format || undefined;
    res.json({
      tournaments: tournamentService.listTournaments({
        gameSlug,
        status,
        format,
        includeDraft: req.user?.role === 'admin',
        viewerUser: req.user,
      }),
      formats: GAME_FORMATS,
    });
  });

  app.get('/api/tournaments/:id', optionalAuth, (req, res) => {
    const trn = tournamentService.getTournamentById(req.params.id, req.user);
    if (!trn) return res.status(404).json({ error: 'Tournament not found' });
    res.json({ tournament: trn });
  });

  app.post('/api/tournaments/:id/register', requireAuth, (req, res) => {
    try {
      const result = tournamentService.registerForTournament(
        req.user,
        req.params.id,
        req.body || {}
      );
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/teams/:teamId/members', requireAuth, (req, res) => {
    try {
      const team = tournamentService.addTeamMember(
        req.user,
        req.params.teamId,
        req.body || {}
      );
      res.status(201).json({ team });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/teams/:teamId/members/:memberId', requireAuth, (req, res) => {
    try {
      const team = tournamentService.removeTeamMember(
        req.user,
        req.params.teamId,
        req.params.memberId
      );
      res.json({ team });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/tournaments/:id/results', requireAuth, (req, res) => {
    try {
      const result = tournamentService.submitMatchResult(req.user, {
        ...(req.body || {}),
        tournamentId: req.params.id,
      });
      res.status(201).json({ result });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- ADMIN DASHBOARD API (Server-Side Admin Authorization) ---
  app.get('/api/admin/overview', requireAuth, requireAdmin, (req, res) => {
    res.json(tournamentService.getAdminOverview());
  });

  app.post('/api/admin/tournaments', requireAuth, requireAdmin, (req, res) => {
    try {
      const tournament = tournamentService.createTournament(req.user, req.body || {});
      res.status(201).json({ tournament });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.patch('/api/admin/tournaments/:id', requireAuth, requireAdmin, (req, res) => {
    try {
      const tournament = tournamentService.updateTournament(
        req.user,
        req.params.id,
        req.body || {}
      );
      res.json({ tournament });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/admin/rooms', requireAuth, requireAdmin, (req, res) => {
    try {
      const room = tournamentService.createMatchRoom(req.user, req.body || {});
      res.status(201).json({ room });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/admin/rooms/:roomId/release', requireAuth, requireAdmin, (req, res) => {
    try {
      const room = tournamentService.releaseMatchRoom(
        req.user,
        req.params.roomId,
        req.body?.release ?? true
      );
      res.json({ room });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.patch('/api/admin/rooms/:roomId/players', requireAuth, requireAdmin, (req, res) => {
    try {
      const room = tournamentService.updateMatchRoomPlayers(
        req.user,
        req.params.roomId,
        req.body || {}
      );
      res.json({ room });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/admin/registrations/:regId/verify-payment', requireAuth, requireAdmin, (req, res) => {
    try {
      const registration = tournamentService.verifyRegistrationPayment(
        req.user,
        req.params.regId,
        req.body || {}
      );
      res.json({ registration });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.patch('/api/admin/payment-settings', requireAuth, requireAdmin, (req, res) => {
    try {
      const paymentSettings = tournamentService.updatePaymentSettings(req.user, req.body || {});
      res.json({ paymentSettings });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.patch('/api/admin/site-settings', requireAuth, requireAdmin, (req, res) => {
    try {
      const siteSettings = tournamentService.updateSiteSettings(req.user, req.body || {});
      res.json({ siteSettings });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.patch('/api/admin/support-tickets/:id', requireAuth, requireAdmin, (req, res) => {
    try {
      const ticket = tournamentService.updateSupportTicketStatus(
        req.user,
        req.params.id,
        req.body || {}
      );
      res.json({ ticket });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/admin/support-tickets/:id', requireAuth, requireAdmin, (req, res) => {
    try {
      res.json(tournamentService.deleteSupportTicket(req.user, req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/admin/tournaments/:id/fixtures/generate', requireAuth, requireAdmin, (req, res) => {
    try {
      const tournament = tournamentService.generateTournamentFixtures(
        req.user,
        req.params.id,
        req.body || {}
      );
      res.json({ tournament });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post(
    '/api/admin/tournaments/:id/fixtures/:fixtureId/winner',
    requireAuth,
    requireAdmin,
    (req, res) => {
      try {
        const tournament = tournamentService.setFixtureWinner(
          req.user,
          req.params.id,
          req.params.fixtureId,
          req.body || {}
        );
        res.json({ tournament });
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    }
  );

  app.delete(
    '/api/admin/tournaments/:id/fixtures/:fixtureId',
    requireAuth,
    requireAdmin,
    (req, res) => {
      try {
        const tournament = tournamentService.deleteTournamentFixture(
          req.user,
          req.params.id,
          req.params.fixtureId
        );
        res.json({ tournament });
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    }
  );

  app.post('/api/admin/tournaments/:id/point-entry', requireAuth, requireAdmin, (req, res) => {
    try {
      const tournament = tournamentService.recordTournamentMatchPoint(
        req.user,
        req.params.id,
        req.body || {}
      );
      res.json({ tournament });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/admin/tournaments/:id/point-entry/bulk', requireAuth, requireAdmin, (req, res) => {
    try {
      const tournament = tournamentService.recordBulkMatchPoints(
        req.user,
        req.params.id,
        req.body || {}
      );
      res.json({ tournament });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete(
    '/api/admin/tournaments/:id/point-entry/:entryId',
    requireAuth,
    requireAdmin,
    (req, res) => {
      try {
        const tournament = tournamentService.deleteTournamentPointEntry(
          req.user,
          req.params.id,
          req.params.entryId
        );
        res.json({ tournament });
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    }
  );

  // --- FREE FIRE CLASH SQUAD 4V4 AUTOMATED TOURNAMENT ROUTES ---
  const csRoute = (path, handler) => {
    app.post(path, requireAuth, requireAdmin, (req, res) => {
      try {
        const tournament = handler(req);
        res.json({ tournament });
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    });
  };

  csRoute('/api/admin/tournaments/:id/teams/:teamId/approve', (req) =>
    tournamentService.clashSquad.approveOrRejectTeam(
      req.user,
      req.params.id,
      req.params.teamId,
      req.body || {}
    )
  );
  csRoute('/api/admin/tournaments/:id/cs/generate-round-1', (req) =>
    tournamentService.clashSquad.generateLeagueRound1(req.user, req.params.id)
  );
  csRoute('/api/admin/tournaments/:id/cs/generate-round-2', (req) =>
    tournamentService.clashSquad.generateLeagueRound2(req.user, req.params.id)
  );
  csRoute('/api/admin/tournaments/:id/cs/matches/:matchId/room', (req) =>
    tournamentService.clashSquad.createOrUpdateMatchRoom(
      req.user,
      req.params.id,
      req.params.matchId,
      req.body || {}
    )
  );
  csRoute('/api/admin/tournaments/:id/cs/matches/:matchId/release', (req) =>
    tournamentService.clashSquad.toggleMatchRoomRelease(
      req.user,
      req.params.id,
      req.params.matchId,
      req.body?.releaseFlag ?? true
    )
  );
  csRoute('/api/admin/tournaments/:id/cs/matches/:matchId/winner', (req) =>
    tournamentService.clashSquad.setMatchWinner(
      req.user,
      req.params.id,
      req.params.matchId,
      req.body || {}
    )
  );
  csRoute('/api/admin/tournaments/:id/cs/qualify-top-4', (req) =>
    tournamentService.clashSquad.qualifyTop4Teams(req.user, req.params.id)
  );
  csRoute('/api/admin/tournaments/:id/cs/reopen-standings', (req) =>
    tournamentService.clashSquad.reopenLeagueStandings(req.user, req.params.id, req.body || {})
  );
  csRoute('/api/admin/tournaments/:id/cs/generate-qualifiers', (req) =>
    tournamentService.clashSquad.generateQualifiers(req.user, req.params.id)
  );
  csRoute('/api/admin/tournaments/:id/cs/generate-grand-final', (req) =>
    tournamentService.clashSquad.generateGrandFinal(req.user, req.params.id)
  );

  app.delete('/api/admin/tournaments/:id', requireAuth, requireAdmin, (req, res) => {
    try {
      res.json(tournamentService.deleteTournament(req.user, req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/admin/rooms/:roomId', requireAuth, requireAdmin, (req, res) => {
    try {
      res.json(tournamentService.deleteMatchRoom(req.user, req.params.roomId));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/admin/registrations/:regId', requireAuth, requireAdmin, (req, res) => {
    try {
      res.json(tournamentService.deleteRegistration(req.user, req.params.regId));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/admin/results/:resultId', requireAuth, requireAdmin, (req, res) => {
    try {
      res.json(tournamentService.deleteMatchResult(req.user, req.params.resultId));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/admin/banners/:id', requireAuth, requireAdmin, (req, res) => {
    try {
      res.json(tournamentService.deleteBanner(req.user, req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/admin/announcements/:id', requireAuth, requireAdmin, (req, res) => {
    try {
      res.json(tournamentService.deleteAnnouncement(req.user, req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/admin/ludo-tournaments/:id', requireAuth, requireAdmin, (req, res) => {
    try {
      res.json(ludoService.deleteTournament(req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/admin/results/:resultId/verify', requireAuth, requireAdmin, (req, res) => {
    try {
      const result = tournamentService.verifyMatchResult(
        req.user,
        req.params.resultId,
        req.body?.approve ?? true
      );
      res.json({ result });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/admin/banners', requireAuth, requireAdmin, (req, res) => {
    try {
      const banner = tournamentService.createBanner(req.user, req.body || {});
      res.status(201).json({ banner });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/admin/announcements', requireAuth, requireAdmin, (req, res) => {
    try {
      const announcement = tournamentService.createAnnouncement(req.user, req.body || {});
      res.status(201).json({ announcement });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/admin/notifications', requireAuth, requireAdmin, (req, res) => {
    try {
      const notification = tournamentService.sendNotification(req.user, req.body || {});
      res.status(201).json({ notification });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/admin/virtual-points', requireAuth, requireAdmin, (req, res) => {
    try {
      const player = tournamentService.grantVirtualPoints(req.user, req.body || {});
      res.json({ player });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Direct Android APK download with proper MIME & attachment headers
  app.get('/downloads/ESPORTS-ARENA.apk', (req, res) => {
    const candidates = [
      path.resolve(process.cwd(), 'client', 'dist', 'downloads', 'ESPORTS-ARENA.apk'),
      path.resolve(process.cwd(), 'client', 'public', 'downloads', 'ESPORTS-ARENA.apk'),
    ];
    const apkPath = candidates.find((p) => fs.existsSync(p));
    if (!apkPath) {
      return res.status(404).json({ error: 'APK package not found' });
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="ESPORTS-ARENA.apk"');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.sendFile(apkPath);
  });

  // Serve client build in production (never cache index.html so WebViews/browsers always get fresh builds)
  const distDir = path.resolve(process.cwd(), 'client', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=604800');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  let timerHandle = null;
  let botTimerHandle = null;
  if (enableTimer) {
    timerHandle = setInterval(() => {
      try {
        ludoService.processTurnTimeouts();
      } catch {
        // Keep loop resilient
      }
    }, 1000);
    botTimerHandle = setInterval(() => {
      try {
        ludoService.processBotTurns();
      } catch {
        // Keep loop resilient
      }
    }, 650);
  }

  async function close() {
    if (timerHandle) clearInterval(timerHandle);
    if (botTimerHandle) clearInterval(botTimerHandle);
    for (const ws of wss.clients) {
      ws.terminate();
    }
    await new Promise((resolve) => wss.close(resolve));
    await new Promise((resolve) => server.close(resolve));
  }

  return {
    app,
    server,
    wss,
    store,
    ludoService,
    close,
  };
}
