import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialTokens,
  getGlobalTrackIndex,
  getLegalMoves,
  getTokenCoordinates,
  getTokenStepProgressPath,
  applyDiceRoll,
  applyTokenMove,
  pickBestBotMove,
  SAFE_TRACK_INDICES,
} from '../../shared/ludoEngine.ts';

function makeMatch(mode = '2p') {
  const players =
    mode === '2p'
      ? [
          { userId: 'u1', username: 'p1', displayName: 'P1', color: 'red', seatIndex: 0, forfeited: false },
          { userId: 'u2', username: 'p2', displayName: 'P2', color: 'yellow', seatIndex: 1, forfeited: false },
        ]
      : [
          { userId: 'u1', username: 'p1', displayName: 'P1', color: 'red', seatIndex: 0, forfeited: false },
          { userId: 'u2', username: 'p2', displayName: 'P2', color: 'green', seatIndex: 1, forfeited: false },
          { userId: 'u3', username: 'p3', displayName: 'P3', color: 'yellow', seatIndex: 2, forfeited: false },
          { userId: 'u4', username: 'p4', displayName: 'P4', color: 'blue', seatIndex: 3, forfeited: false },
        ];
  return {
    id: 'm1',
    mode,
    status: 'active',
    players,
    tokens: createInitialTokens(players),
    currentTurnUserId: 'u1',
    turnPhase: 'roll',
    turnNumber: 1,
    consecutiveSixes: 0,
    lastDiceValue: null,
    winnerId: null,
    standings: null,
    stateVersion: 1,
  };
}

test('exiting yard requires a 6 and places token at progress 0', () => {
  const match = makeMatch('2p');
  const roll3 = applyDiceRoll(match, 'u1', 3);
  assert.equal(roll3.event, 'no_legal_moves');
  assert.equal(roll3.state.currentTurnUserId, 'u2');

  const roll6 = applyDiceRoll(roll3.state, 'u2', 6);
  assert.equal(roll6.event, 'rolled');
  assert.equal(roll6.legalMoves.length, 4);

  const moved = applyTokenMove(roll6.state, 'u2', 0);
  const p2Token0 = moved.state.tokens.find((t) => t.userId === 'u2' && t.tokenIndex === 0);
  assert.equal(p2Token0.progress, 0);
  assert.equal(moved.bonusTurn, true);
  assert.equal(moved.state.currentTurnUserId, 'u2');
});

test('three consecutive sixes forfeit the turn', () => {
  let state = makeMatch('2p');
  state = applyDiceRoll(state, 'u1', 6).state;
  state = applyTokenMove(state, 'u1', 0).state;
  state = applyDiceRoll(state, 'u1', 6).state;
  state = applyTokenMove(state, 'u1', 0).state;

  const third = applyDiceRoll(state, 'u1', 6);
  assert.equal(third.event, 'three_sixes_forfeit');
  assert.equal(third.state.currentTurnUserId, 'u2');
  assert.equal(third.state.consecutiveSixes, 0);
});

test('capture on non-safe square resets opponent token and grants bonus roll; safe squares protect', () => {
  const match = makeMatch('2p');
  // Red (offset 0) at progress 28 -> global 28 (NOT safe). Yellow (offset 26) at progress 2 -> global 28.
  match.tokens.find((t) => t.userId === 'u1' && t.tokenIndex === 0).progress = 23;
  match.tokens.find((t) => t.userId === 'u2' && t.tokenIndex === 0).progress = 2;

  const rolled = applyDiceRoll(match, 'u1', 5);
  const moved = applyTokenMove(rolled.state, 'u1', 0);
  assert.equal(moved.capturedTokens.length, 1);
  assert.equal(moved.bonusTurn, true);
  assert.equal(
    moved.state.tokens.find((t) => t.userId === 'u2' && t.tokenIndex === 0).progress,
    -1
  );

  // Safe square check: Yellow at progress 8 -> global 34 (STAR safe square). Red at progress 30 + 4 = 34.
  const safeMatch = makeMatch('2p');
  safeMatch.tokens.find((t) => t.userId === 'u1' && t.tokenIndex === 0).progress = 30;
  safeMatch.tokens.find((t) => t.userId === 'u2' && t.tokenIndex === 0).progress = 8;
  assert.equal(SAFE_TRACK_INDICES.has(getGlobalTrackIndex('yellow', 8)), true);

  const safeRoll = applyDiceRoll(safeMatch, 'u1', 4);
  const safeMove = applyTokenMove(safeRoll.state, 'u1', 0);
  assert.equal(safeMove.capturedTokens.length, 0);
  assert.equal(safeMove.bonusTurn, false);
  assert.equal(
    safeMove.state.tokens.find((t) => t.userId === 'u2' && t.tokenIndex === 0).progress,
    8
  );
});

test('exact roll required for home (56) and winner detected when all 4 tokens home', () => {
  const match = makeMatch('2p');
  const u1Tokens = match.tokens.filter((t) => t.userId === 'u1');
  u1Tokens[0].progress = 56;
  u1Tokens[1].progress = 56;
  u1Tokens[2].progress = 56;
  u1Tokens[3].progress = 53;

  // Rolling 5 cannot move token 3 (53 + 5 = 58 > 56)
  const legal5 = getLegalMoves(match.tokens, 'red', 5);
  assert.equal(legal5.length, 0);

  // Rolling 3 finishes token 3 -> match won!
  const roll3 = applyDiceRoll(match, 'u1', 3);
  const winMove = applyTokenMove(roll3.state, 'u1', 3);
  assert.equal(winMove.matchFinished, true);
  assert.equal(winMove.state.status, 'finished');
  assert.equal(winMove.state.winnerId, 'u1');
  assert.equal(winMove.state.standings[0].userId, 'u1');
  assert.equal(winMove.state.standings[0].placement, 1);
});

test('cell-by-cell route coordinates, configurable rules, 3p colors & smart CPU AI', () => {
  // Cell-by-cell stepping path & route coordinates accuracy (Red TL start [6,1] -> [6,5] -> home)
  assert.deepEqual(getTokenStepProgressPath(-1, 0), [0]);
  assert.deepEqual(getTokenStepProgressPath(10, 14), [11, 12, 13, 14]);
  assert.deepEqual(getTokenCoordinates('red', 0, 0), [6, 1]);
  assert.deepEqual(getTokenCoordinates('blue', 0, 0), [1, 8]);
  assert.deepEqual(getTokenCoordinates('yellow', 0, 0), [8, 13]);
  assert.deepEqual(getTokenCoordinates('green', 0, 0), [13, 6]);

  // Configurable rules: disable threeSixesForfeit & bonusTurnOnSix
  const custom = makeMatch('2p');
  custom.rules = {
    threeSixesForfeit: false,
    bonusTurnOnSix: false,
    bonusTurnOnCapture: true,
    bonusTurnOnHome: true,
    safeSquaresEnabled: true,
    exactHomeRequired: true,
    turnDurationSec: 35,
  };
  let s = applyDiceRoll(custom, 'u1', 6).state;
  const mv = applyTokenMove(s, 'u1', 0);
  assert.equal(mv.bonusTurn, false);
  assert.equal(mv.state.currentTurnUserId, 'u2');

  // Smart bot prefers capturing opponent over ordinary step
  const aiMatch = makeMatch('2p');
  aiMatch.tokens.find((t) => t.userId === 'u1' && t.tokenIndex === 0).progress = 10;
  aiMatch.tokens.find((t) => t.userId === 'u1' && t.tokenIndex === 1).progress = 23; // +5 -> global 28 captures Yellow at 2
  aiMatch.tokens.find((t) => t.userId === 'u2' && t.tokenIndex === 0).progress = 2;
  const best = pickBestBotMove(aiMatch.tokens, 'red', 5);
  assert.equal(best.tokenIndex, 1);

  // Invalid turn / move assertions
  assert.throws(() => applyDiceRoll(custom, 'u2', 4), /Not your turn/);
  assert.throws(() => applyTokenMove(custom, 'u1', 0), /Roll the dice before moving/);
});
