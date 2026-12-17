export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';
export type LudoMode = '2p' | '3p' | '4p';
export type TurnPhase = 'roll' | 'move' | 'finished';
export type MatchStatus = 'active' | 'finished' | 'abandoned';

export interface LudoRulesConfig {
  threeSixesForfeit: boolean;
  bonusTurnOnSix: boolean;
  bonusTurnOnCapture: boolean;
  bonusTurnOnHome: boolean;
  safeSquaresEnabled: boolean;
  exactHomeRequired: boolean;
  turnDurationSec: number;
}

export const DEFAULT_LUDO_RULES: LudoRulesConfig = {
  threeSixesForfeit: true,
  bonusTurnOnSix: true,
  bonusTurnOnCapture: true,
  bonusTurnOnHome: true,
  safeSquaresEnabled: true,
  exactHomeRequired: true,
  turnDurationSec: 35,
};

export function normalizeLudoRules(rules?: Partial<LudoRulesConfig> | null): LudoRulesConfig {
  const sec = Number(rules?.turnDurationSec);
  return {
    threeSixesForfeit: rules?.threeSixesForfeit ?? DEFAULT_LUDO_RULES.threeSixesForfeit,
    bonusTurnOnSix: rules?.bonusTurnOnSix ?? DEFAULT_LUDO_RULES.bonusTurnOnSix,
    bonusTurnOnCapture: rules?.bonusTurnOnCapture ?? DEFAULT_LUDO_RULES.bonusTurnOnCapture,
    bonusTurnOnHome: rules?.bonusTurnOnHome ?? DEFAULT_LUDO_RULES.bonusTurnOnHome,
    safeSquaresEnabled: rules?.safeSquaresEnabled ?? DEFAULT_LUDO_RULES.safeSquaresEnabled,
    exactHomeRequired: rules?.exactHomeRequired ?? DEFAULT_LUDO_RULES.exactHomeRequired,
    turnDurationSec: Number.isFinite(sec) && sec >= 15 && sec <= 90 ? Math.round(sec) : 35,
  };
}

export interface LudoPlayer {
  userId: string;
  username: string;
  displayName: string;
  avatarColor?: string;
  eloRating?: number;
  seatIndex: number;
  color: LudoColor;
  isBot?: boolean;
  connected?: boolean;
  forfeited?: boolean;
  missedTurns?: number;
  lastSeenAt?: string;
}

export interface LudoToken {
  userId: string;
  color: LudoColor;
  tokenIndex: number;
  progress: number;
}

export interface CapturedTokenInfo {
  userId: string;
  color: LudoColor;
  tokenIndex: number;
  fromProgress?: number;
}

export interface LegalMove {
  tokenIndex: number;
  fromProgress: number;
  toProgress: number;
  globalSquare: number | null;
  isExitYard: boolean;
  willReachHome: boolean;
  willCapture: CapturedTokenInfo[];
}

export interface StandingEntry {
  userId: string;
  username: string;
  displayName: string;
  color: LudoColor;
  isBot?: boolean;
  homedCount: number;
  totalProgress: number;
  forfeited: boolean;
  score: number;
  placement: number;
}

export interface LudoMatchState {
  id: string;
  mode: LudoMode;
  status: MatchStatus;
  rules?: LudoRulesConfig;
  players: LudoPlayer[];
  tokens: LudoToken[];
  currentTurnUserId: string | null;
  turnPhase: TurnPhase;
  turnNumber: number;
  consecutiveSixes: number;
  lastDiceValue: number | null;
  winnerId: string | null;
  standings: StandingEntry[] | null;
  stateVersion: number;
  finishedAt?: string | null;
}

export const COLORS: LudoColor[] = ['red', 'blue', 'yellow', 'green'];

export const MODE_COLORS: Record<LudoMode, LudoColor[]> = {
  '2p': ['red', 'yellow'],
  '3p': ['red', 'blue', 'yellow'],
  '4p': ['red', 'blue', 'yellow', 'green'],
};

export const COLOR_META: Record<
  LudoColor,
  { name: string; short: string; startOffset: number; hex: string; darkHex: string; lightHex: string }
> = {
  red: {
    name: 'Crimson Red',
    short: 'RED',
    startOffset: 0,
    hex: '#F21E1E',
    darkHex: '#B91C1C',
    lightHex: '#FCA5A5',
  },
  blue: {
    name: 'Sky Blue',
    short: 'BLU',
    startOffset: 13,
    hex: '#008CFF',
    darkHex: '#0369A1',
    lightHex: '#7DD3FC',
  },
  yellow: {
    name: 'Golden Yellow',
    short: 'YLW',
    startOffset: 26,
    hex: '#FFB000',
    darkHex: '#B45309',
    lightHex: '#FDE68A',
  },
  green: {
    name: 'Emerald Green',
    short: 'GRN',
    startOffset: 39,
    hex: '#13C600',
    darkHex: '#15803D',
    lightHex: '#86EFAC',
  },
};

export const MAIN_TRACK: [number, number][] = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

export const HOME_STRETCH: Record<LudoColor, [number, number][]> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  blue: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  green: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

export const HOME_FINISH_CELL: Record<LudoColor, [number, number]> = {
  red: [7, 6.25],
  blue: [6.25, 7],
  yellow: [7, 7.75],
  green: [7.75, 7],
};

export const YARD_SLOTS: Record<LudoColor, [number, number][]> = {
  red: [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]],
  blue: [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]],
  yellow: [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]],
  green: [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]],
};

export const START_TRACK_INDICES = new Set<number>([0, 13, 26, 39]);
export const STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);
export const SAFE_TRACK_INDICES = new Set<number>([...START_TRACK_INDICES, ...STAR_TRACK_INDICES]);

export function getGlobalTrackIndex(color: LudoColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  const offset = COLOR_META[color]?.startOffset;
  if (offset === undefined) return null;
  return (offset + progress) % 52;
}

export function getTokenCoordinates(
  color: LudoColor,
  tokenIndex: number,
  progress: number
): [number, number] {
  if (progress < 0) return YARD_SLOTS[color][tokenIndex];
  if (progress <= 50) {
    const idx = getGlobalTrackIndex(color, progress)!;
    return MAIN_TRACK[idx];
  }
  if (progress <= 55) return HOME_STRETCH[color][progress - 51];
  return HOME_FINISH_CELL[color];
}

export function createInitialTokens(players: LudoPlayer[]): LudoToken[] {
  const tokens: LudoToken[] = [];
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

export function getTokenStepProgressPath(fromProgress: number, toProgress: number): number[] {
  if (fromProgress < 0 && toProgress >= 0) {
    const steps: number[] = [0];
    for (let p = 1; p <= toProgress; p += 1) steps.push(p);
    return steps;
  }
  if (toProgress > fromProgress) {
    const steps: number[] = [];
    for (let p = fromProgress + 1; p <= toProgress; p += 1) steps.push(p);
    return steps;
  }
  return [toProgress];
}

export function getLegalMoves(
  tokens: LudoToken[],
  playerColor: LudoColor,
  diceValue: number | null,
  rulesInput?: Partial<LudoRulesConfig> | null
): LegalMove[] {
  if (diceValue === null || !Number.isInteger(diceValue) || diceValue < 1 || diceValue > 6) {
    return [];
  }

  const rules = normalizeLudoRules(rulesInput);
  const playerTokens = tokens.filter((t) => t.color === playerColor);
  const moves: LegalMove[] = [];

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

    const rawTarget = token.progress + diceValue;
    if (rules.exactHomeRequired && rawTarget > 56) continue;
    const targetProgress = Math.min(56, rawTarget);

    const globalSquare = getGlobalTrackIndex(playerColor, targetProgress);
    const willCapture: CapturedTokenInfo[] = [];
    const isProtected = rules.safeSquaresEnabled && globalSquare !== null && SAFE_TRACK_INDICES.has(globalSquare);

    if (globalSquare !== null && !isProtected) {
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

export function pickBestBotMove(
  tokens: LudoToken[],
  botColor: LudoColor,
  diceValue: number | null,
  rulesInput?: Partial<LudoRulesConfig> | null
): LegalMove | null {
  const legal = getLegalMoves(tokens, botColor, diceValue, rulesInput);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  const rules = normalizeLudoRules(rulesInput);
  let best = legal[0];
  let bestScore = -Infinity;

  for (const move of legal) {
    let score = move.toProgress;
    if (move.willCapture.length > 0) score += 500 * move.willCapture.length;
    if (move.willReachHome) score += 400;
    if (move.isExitYard) score += 180;
    if (
      rules.safeSquaresEnabled &&
      move.globalSquare !== null &&
      SAFE_TRACK_INDICES.has(move.globalSquare)
    ) {
      score += 130;
    }
    if (move.toProgress >= 51 && move.toProgress < 56) score += 110;
    const fromGlobal = getGlobalTrackIndex(botColor, move.fromProgress);
    if (
      rules.safeSquaresEnabled &&
      fromGlobal !== null &&
      SAFE_TRACK_INDICES.has(fromGlobal) &&
      move.willCapture.length === 0
    ) {
      score -= 45;
    }
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

export function getNextTurnUserId(
  players: LudoPlayer[],
  currentTurnUserId: string | null
): string | null {
  const activePlayers = players.filter((p) => !p.forfeited);
  if (activePlayers.length === 0) return null;
  const idx = activePlayers.findIndex((p) => p.userId === currentTurnUserId);
  if (idx === -1) return activePlayers[0].userId;
  return activePlayers[(idx + 1) % activePlayers.length].userId;
}

export function computeStandings(
  players: LudoPlayer[],
  tokens: LudoToken[],
  winnerId: string
): StandingEntry[] {
  const ranked = players.map((p) => {
    const pTokens = tokens.filter((t) => t.userId === p.userId);
    const homedCount = pTokens.filter((t) => t.progress === 56).length;
    const totalProgress = pTokens.reduce((sum, t) => sum + Math.max(0, t.progress + 1), 0);
    const isWinner = p.userId === winnerId;
    const score = isWinner ? 1000000 : p.forfeited ? -1 : homedCount * 1000 + totalProgress;
    return {
      userId: p.userId,
      username: p.username,
      displayName: p.displayName,
      color: p.color,
      isBot: Boolean(p.isBot),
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

export function cloneMatchState<T extends LudoMatchState>(match: T): T {
  return {
    ...match,
    rules: match.rules ? normalizeLudoRules(match.rules) : undefined,
    players: match.players.map((p) => ({ ...p })),
    tokens: match.tokens.map((t) => ({ ...t })),
    standings: match.standings ? match.standings.map((s) => ({ ...s })) : null,
  };
}

export function applyDiceRoll<T extends LudoMatchState>(
  match: T,
  userId: string,
  diceValue: number
): { state: T; event: 'rolled' | 'no_legal_moves' | 'three_sixes_forfeit'; legalMoves: LegalMove[] } {
  if (match.status !== 'active') throw new Error('Match is not active');
  if (match.currentTurnUserId !== userId) throw new Error('Not your turn');
  if (match.turnPhase !== 'roll') throw new Error('You must move a token before rolling again');
  if (!Number.isInteger(diceValue) || diceValue < 1 || diceValue > 6) {
    throw new Error('Invalid dice value');
  }

  const next = cloneMatchState(match);
  const rules = normalizeLudoRules(next.rules);
  const currentPlayer = next.players.find((p) => p.userId === userId);
  if (!currentPlayer) throw new Error('Player not in match');

  next.lastDiceValue = diceValue;
  next.stateVersion += 1;

  const newConsecutiveSixes = diceValue === 6 ? next.consecutiveSixes + 1 : 0;

  if (rules.threeSixesForfeit && newConsecutiveSixes >= 3) {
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

  const legalMoves = getLegalMoves(next.tokens, currentPlayer.color, diceValue, rules);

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

export function applyTokenMove<T extends LudoMatchState>(
  match: T,
  userId: string,
  tokenIndex: number
): {
  state: T;
  move: LegalMove;
  capturedTokens: CapturedTokenInfo[];
  bonusTurn: boolean;
  matchFinished: boolean;
} {
  if (match.status !== 'active') throw new Error('Match is not active');
  if (match.currentTurnUserId !== userId) throw new Error('Not your turn');
  if (match.turnPhase !== 'move') throw new Error('Roll the dice before moving a token');

  const next = cloneMatchState(match);
  const rules = normalizeLudoRules(next.rules);
  const currentPlayer = next.players.find((p) => p.userId === userId);
  if (!currentPlayer) throw new Error('Player not in match');

  const legalMoves = getLegalMoves(next.tokens, currentPlayer.color, next.lastDiceValue, rules);
  const move = legalMoves.find((m) => m.tokenIndex === tokenIndex);
  if (!move) throw new Error('Illegal token move');

  const token = next.tokens.find((t) => t.userId === userId && t.tokenIndex === tokenIndex)!;
  token.progress = move.toProgress;

  const capturedTokens: CapturedTokenInfo[] = [];
  const isProtected =
    rules.safeSquaresEnabled && move.globalSquare !== null && SAFE_TRACK_INDICES.has(move.globalSquare);
  if (move.globalSquare !== null && !isProtected) {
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
    (rules.bonusTurnOnSix && next.lastDiceValue === 6) ||
    (rules.bonusTurnOnCapture && capturedTokens.length > 0) ||
    (rules.bonusTurnOnHome && move.toProgress === 56);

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
