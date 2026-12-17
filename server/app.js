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

  // Healthcheck
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, service: 'esports-arena-ludo', now: new Date().toISOString() });
  });

  // --- AUTH ROUTES ---
  app.get('/api/auth/demo-accounts', (req, res) => {
    const db = store.getState();
    const demos = db.users
      .filter((u) =>
        ['alpha_striker', 'nova_queen', 'crimson_ace', 'cyber_wolf'].includes(u.username)
      )
      .map(ludoService.sanitizeUser);
    res.json({ accounts: demos });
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
        trophies: 0,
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

  // --- LIVE MATCHES ---
  app.get('/api/ludo/matches/:matchId', requireAuth, (req, res) => {
    const match = ludoService.getMatch(req.params.matchId);
    if (!match) return res.status(404).json({ error: 'Match not found' });
    res.json({ match });
  });

  app.post('/api/ludo/matches/:matchId/roll', requireAuth, (req, res) => {
    try {
      const result = ludoService.rollDice(req.user.id, req.params.matchId);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/ludo/matches/:matchId/move', requireAuth, (req, res) => {
    try {
      const { tokenIndex } = req.body || {};
      const result = ludoService.moveToken(req.user.id, req.params.matchId, tokenIndex);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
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

  // Serve client build in production
  const distDir = path.resolve(process.cwd(), 'client', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  let timerHandle = null;
  if (enableTimer) {
    timerHandle = setInterval(() => {
      try {
        ludoService.processTurnTimeouts();
      } catch {
        // Keep loop resilient
      }
    }, 1000);
  }

  async function close() {
    if (timerHandle) clearInterval(timerHandle);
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
