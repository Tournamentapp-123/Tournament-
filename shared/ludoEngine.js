export const COLORS = ['red', 'green', 'yellow', 'blue'];

export const MODE_COLORS = {
  '2p': ['red', 'yellow'],
  '4p': ['red', 'green', 'yellow', 'blue'],
};

export const COLOR_META = {
  red: {
    name: 'Crimson Red',
    short: 'RED',
    startOffset: 0,
    hex: '#EF4444',
    darkHex: '#991B1B',
    lightHex: '#FCA5A5',
  },
  green: {
    name: 'Emerald Green',
    short: 'GRN',
    startOffset: 13,
    hex: '#10B981',
    darkHex: '#065F46',
    lightHex: '#6EE7B7',
  },
  yellow: {
    name: 'Solar Gold',
    short: 'YLW',
    startOffset: 26,
    hex: '#F59E0B',
    darkHex: '#92400E',
    lightHex: '#FDE68A',
  },
  blue: {
    name: 'Cyber Blue',
    short: 'BLU',
    startOffset: 39,
    hex: '#3B82F6',
    darkHex: '#1E40AF',
    lightHex: '#93C5FD',
  },
};

// 52 outer track squares in clockwise order [row, col] on a 15x15 grid (0..14)
export const MAIN_TRACK = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],       // 0..4 (0 = Red start)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], // 5..10 (8 = Safe star)
  [0, 7], [0, 8],                                // 11..12
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],       // 13..17 (13 = Green start)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], // 18..23 (21 = Safe star)
  [7, 14], [8, 14],                              // 24..25
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],   // 26..30 (26 = Yellow start)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], // 31..36 (34 = Safe star)
  [14, 7], [14, 6],                              // 37..38
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],   // 39..43 (39 = Blue start)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], // 44..49 (47 = Safe star)
  [7, 0], [6, 0],                                // 50..51
];

export const HOME_STRETCH = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

export const HOME_FINISH_CELL = {
  red: [7, 6.25],
  green: [6.25, 7],
  yellow: [7, 7.75],
  blue: [7.75, 7],
};

export const YARD_SLOTS = {
  red: [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]],
  green: [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]],
  yellow: [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]],
  blue: [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]],
};

export const START_TRACK_INDICES = new Set([0, 13, 26, 39]);
export const STAR_TRACK_INDICES = new Set([8, 21, 34, 47]);
export const SAFE_TRACK_INDICES = new Set([...START_TRACK_INDICES, ...STAR_TRACK_INDICES]);

export function getGlobalTrackIndex(color, progress) {
  if (progress < 0 || progress > 50) return null;
  const offset = COLOR_META[color]?.startOffset;
  if (offset === undefined) return null;
  return (offset + progress) % 52;
}

export function getTokenCoordinates(color, tokenIndex, progress) {
  if (progress < 0) {
    return YARD_SLOTS[color][tokenIndex];
  }
  if (progress <= 50) {
    const idx = getGlobalTrackIndex(color, progress);
    return MAIN_TRACK[idx];
  }
  if (progress <= 55) {
    return HOME_STRETCH[color][progress - 51];
  }
  return HOME_FINISH_CELL[color];
}

export function createInitialTokens(players) {
  const tokens = [];
  for (const player of players) {
    for (let i = 0; i < 4; i += 1) {
      tokens.push({
        userId: player.userId,
        color: player.color,
        tokenIndex: i,
        progress: -1,
      });
    }
  }
  return tokens;
}

export function getLegalMoves(tokens, playerColor, diceValue) {
  if (!Number.isInteger(diceValue) || diceValue < 1 || diceValue > 6) {
    return [];
  }

  const playerTokens = tokens.filter((t) => t.color === playerColor);
  const moves = [];

  for (const token of playerTokens) {
    if (token.progress === 56) continue;

    if (token.progress === -1) {
      if (diceValue === 6) {
        const targetProgress = 0;
        const globalSquare = getGlobalTrackIndex(playerColor, targetProgress);
        moves.push({
          tokenIndex: token.tokenIndex,
          fromProgress: -1,
          toProgress: targetProgress,
          globalSquare,
          isExitYard: true,
          willReachHome: false,
          willCapture: [],
        });
      }
      continue;
    }

    const targetProgress = token.progress + diceValue;
    if (targetProgress > 56) continue;

    const globalSquare = getGlobalTrackIndex(playerColor, targetProgress);
    const willCapture = [];

    if (globalSquare !== null && !SAFE_TRACK_INDICES.has(globalSquare)) {
      for (const other of tokens) {
        if (other.color === playerColor) continue;
        const otherGlobal = getGlobalTrackIndex(other.color, other.progress);
        if (otherGlobal === globalSquare) {
          willCapture.push({
            userId: other.userId,
            color: other.color,
            tokenIndex: other.tokenIndex,
          });
        }
      }
    }

    moves.push({
      tokenIndex: token.tokenIndex,
      fromProgress: token.progress,
      toProgress: targetProgress,
      globalSquare,
      isExitYard: false,
      willReachHome: targetProgress === 56,
      willCapture,
    });
  }

  return moves;
}

export function getNextTurnUserId(players, currentTurnUserId) {
  const activePlayers = players.filter((p) => !p.forfeited);
  if (activePlayers.length === 0) return null;
  const idx = activePlayers.findIndex((p) => p.userId === currentTurnUserId);
  if (idx === -1) return activePlayers[0].userId;
  return activePlayers[(idx + 1) % activePlayers.length].userId;
}

export function computeStandings(players, tokens, winnerId) {
  const ranked = players.map((p) => {
    const pTokens = tokens.filter((t) => t.userId === p.userId);
    const homedCount = pTokens.filter((t) => t.progress === 56).length;
    const totalProgress = pTokens.reduce((sum, t) => sum + Math.max(0, t.progress + 1), 0);
    const isWinner = p.userId === winnerId;
    const score = isWinner
      ? 1000000
      : p.forfeited
        ? -1
        : homedCount * 1000 + totalProgress;
    return {
      userId: p.userId,
      username: p.username,
      displayName: p.displayName,
      color: p.color,
      homedCount,
      totalProgress,
      forfeited: Boolean(p.forfeited),
      score,
    };
  });

  ranked.sort((a, b) => b.score - a.score);
  return ranked.map((entry, idx) => ({
    ...entry,
    placement: idx + 1,
  }));
}

export function cloneMatchState(match) {
  return {
    ...match,
    players: match.players.map((p) => ({ ...p })),
    tokens: match.tokens.map((t) => ({ ...t })),
    standings: match.standings ? match.standings.map((s) => ({ ...s })) : null,
  };
}

export function applyDiceRoll(match, userId, diceValue) {
  if (match.status !== 'active') {
    throw new Error('Match is not active');
  }
  if (match.currentTurnUserId !== userId) {
    throw new Error('Not your turn');
  }
  if (match.turnPhase !== 'roll') {
    throw new Error('You must move a token before rolling again');
  }
  if (!Number.isInteger(diceValue) || diceValue < 1 || diceValue > 6) {
    throw new Error('Invalid dice value');
  }

  const next = cloneMatchState(match);
  const currentPlayer = next.players.find((p) => p.userId === userId);
  if (!currentPlayer) {
    throw new Error('Player not in match');
  }

  next.lastDiceValue = diceValue;
  next.stateVersion += 1;

  const newConsecutiveSixes = diceValue === 6 ? next.consecutiveSixes + 1 : 0;

  if (newConsecutiveSixes >= 3) {
    next.consecutiveSixes = 0;
    next.turnPhase = 'roll';
    next.turnNumber += 1;
    next.currentTurnUserId = getNextTurnUserId(next.players, userId);
    return {
      state: next,
      event: 'three_sixes_forfeit',
      legalMoves: [],
    };
  }

  const legalMoves = getLegalMoves(next.tokens, currentPlayer.color, diceValue);

  if (legalMoves.length === 0) {
    next.consecutiveSixes = 0;
    next.turnPhase = 'roll';
    next.turnNumber += 1;
    next.currentTurnUserId = getNextTurnUserId(next.players, userId);
    return {
      state: next,
      event: 'no_legal_moves',
      legalMoves: [],
    };
  }

  next.consecutiveSixes = newConsecutiveSixes;
  next.turnPhase = 'move';
  return {
    state: next,
    event: 'rolled',
    legalMoves,
  };
}

export function applyTokenMove(match, userId, tokenIndex) {
  if (match.status !== 'active') {
    throw new Error('Match is not active');
  }
  if (match.currentTurnUserId !== userId) {
    throw new Error('Not your turn');
  }
  if (match.turnPhase !== 'move') {
    throw new Error('Roll the dice before moving a token');
  }

  const next = cloneMatchState(match);
  const currentPlayer = next.players.find((p) => p.userId === userId);
  if (!currentPlayer) {
    throw new Error('Player not in match');
  }

  const legalMoves = getLegalMoves(next.tokens, currentPlayer.color, next.lastDiceValue);
  const move = legalMoves.find((m) => m.tokenIndex === tokenIndex);
  if (!move) {
    throw new Error('Illegal token move');
  }

  const token = next.tokens.find(
    (t) => t.userId === userId && t.tokenIndex === tokenIndex
  );
  token.progress = move.toProgress;

  const capturedTokens = [];
  if (move.globalSquare !== null && !SAFE_TRACK_INDICES.has(move.globalSquare)) {
    for (const other of next.tokens) {
      if (other.userId === userId) continue;
      const otherGlobal = getGlobalTrackIndex(other.color, other.progress);
      if (otherGlobal === move.globalSquare) {
        capturedTokens.push({
          userId: other.userId,
          color: other.color,
          tokenIndex: other.tokenIndex,
          fromProgress: other.progress,
        });
        other.progress = -1;
      }
    }
  }

  const allHomed = next.tokens
    .filter((t) => t.userId === userId)
    .every((t) => t.progress === 56);

  next.stateVersion += 1;

  if (allHomed) {
    next.status = 'finished';
    next.turnPhase = 'finished';
    next.winnerId = userId;
    next.finishedAt = new Date().toISOString();
    next.standings = computeStandings(next.players, next.tokens, userId);
    return {
      state: next,
      move,
      capturedTokens,
      bonusTurn: false,
      matchFinished: true,
    };
  }

  const bonusTurn =
    next.lastDiceValue === 6 ||
    capturedTokens.length > 0 ||
    move.toProgress === 56;

  next.turnPhase = 'roll';
  next.turnNumber += 1;
  if (bonusTurn) {
    next.currentTurnUserId = userId;
    if (next.lastDiceValue !== 6) {
      next.consecutiveSixes = 0;
    }
  } else {
    next.consecutiveSixes = 0;
    next.currentTurnUserId = getNextTurnUserId(next.players, userId);
  }

  return {
    state: next,
    move,
    capturedTokens,
    bonusTurn,
    matchFinished: false,
  };
}
