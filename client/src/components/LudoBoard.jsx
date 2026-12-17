import React, { useMemo } from 'react';
import { Star, Trophy, ArrowRight, ArrowDown, ArrowLeft, ArrowUp } from 'lucide-react';
import {
  COLOR_META,
  getTokenCoordinates,
} from '@shared/ludoEngine.ts';

const CELL_STYLES = {
  redStart: 'bg-red-500 text-white',
  greenStart: 'bg-emerald-500 text-white',
  yellowStart: 'bg-amber-400 text-slate-950',
  blueStart: 'bg-blue-500 text-white',
  redHome: 'bg-red-500/85',
  greenHome: 'bg-emerald-500/85',
  yellowHome: 'bg-amber-400/90',
  blueHome: 'bg-blue-500/85',
  safe: 'bg-slate-200 text-slate-700',
  track: 'bg-slate-50 text-slate-800',
};

function classifyCell(r, c) {
  // 4 corner yards handled separately
  if (r <= 5 && c <= 5) return { type: 'yard', color: 'red' };
  if (r <= 5 && c >= 9) return { type: 'yard', color: 'green' };
  if (r >= 9 && c >= 9) return { type: 'yard', color: 'yellow' };
  if (r >= 9 && c <= 5) return { type: 'yard', color: 'blue' };
  if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return { type: 'center' };

  // Start squares
  if (r === 6 && c === 1) return { type: 'redStart', icon: 'arrowRight' };
  if (r === 1 && c === 8) return { type: 'greenStart', icon: 'arrowDown' };
  if (r === 8 && c === 13) return { type: 'yellowStart', icon: 'arrowLeft' };
  if (r === 13 && c === 6) return { type: 'blueStart', icon: 'arrowUp' };

  // Star safe squares
  if (
    (r === 2 && c === 6) ||
    (r === 6 && c === 12) ||
    (r === 12 && c === 8) ||
    (r === 8 && c === 2)
  ) {
    return { type: 'safe', icon: 'star' };
  }

  // Home stretches
  if (r === 7 && c >= 1 && c <= 5) return { type: 'redHome' };
  if (c === 7 && r >= 1 && r <= 5) return { type: 'greenHome' };
  if (r === 7 && c >= 9 && c <= 13) return { type: 'yellowHome' };
  if (c === 7 && r >= 9 && r <= 13) return { type: 'blueHome' };

  return { type: 'track' };
}

const STACK_OFFSETS = [
  [0, 0],
  [-1.35, -1.15],
  [1.35, -1.15],
  [-1.35, 1.15],
  [1.35, 1.15],
  [0, -1.5],
  [0, 1.5],
];

export default function LudoBoard({
  match,
  currentUserId,
  legalMoves = [],
  onMoveToken,
}) {
  const legalTokenIndices = useMemo(() => {
    if (!match || match.currentTurnUserId !== currentUserId || match.turnPhase !== 'move') {
      return new Set();
    }
    return new Set(legalMoves.map((m) => m.tokenIndex));
  }, [match, currentUserId, legalMoves]);

  // Group tokens by rendered coordinate key so overlapping tokens fan out cleanly
  const positionedTokens = useMemo(() => {
    if (!match?.tokens) return [];
    const groups = new Map();

    for (const token of match.tokens) {
      const [row, col] = getTokenCoordinates(
        token.color,
        token.tokenIndex,
        token.progress
      );
      const key = `${row.toFixed(2)}_${col.toFixed(2)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ ...token, row, col });
    }

    const result = [];
    for (const group of groups.values()) {
      const count = group.length;
      group.forEach((t, idx) => {
        const offset =
          count === 1
            ? [0, 0]
            : STACK_OFFSETS[(idx % (STACK_OFFSETS.length - 1)) + 1];
        const topPct = ((t.row + 0.5) / 15) * 100 + offset[1];
        const leftPct = ((t.col + 0.5) / 15) * 100 + offset[0];
        result.push({
          ...t,
          topPct,
          leftPct,
          stacked: count > 1,
        });
      });
    }
    return result;
  }, [match?.tokens]);

  const playersByColor = useMemo(() => {
    const map = {};
    for (const p of match?.players || []) {
      map[p.color] = p;
    }
    return map;
  }, [match?.players]);

  function renderYard(color, gridAreaClass, bgClass, borderClass) {
    const player = playersByColor[color];
    const isTurn = player && match?.currentTurnUserId === player.userId && match?.status === 'active';

    return (
      <div
        className={`${gridAreaClass} relative flex flex-col items-center justify-center p-2.5 sm:p-3.5 ${bgClass} border border-slate-900/40 transition-all`}
      >
        <div
          className={`relative h-full w-full rounded-2xl bg-white/95 shadow-inner ring-4 ${
            isTurn ? 'ring-white animate-pulse' : borderClass
          }`}
        >
          {/* 4 circular yard pads matching YARD_SLOTS */}
          <div className="grid h-full w-full grid-cols-2 grid-rows-2 place-items-center p-2 sm:p-3">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className={`h-7 w-7 rounded-full border-2 sm:h-9 sm:w-9 ${borderClass} bg-slate-100/80 shadow-inner`}
              />
            ))}
          </div>
        </div>
        {player && (
          <div
            className={`absolute bottom-1 left-2 right-2 truncate rounded-md px-1.5 py-0.5 text-center text-[10px] font-extrabold tracking-wide shadow sm:text-[11px] ${
              isTurn
                ? 'bg-slate-950 text-white ring-1 ring-white'
                : 'bg-slate-950/80 text-slate-200'
            }`}
          >
            {player.displayName}
            {!player.connected ? ' (Offline)' : ''}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[540px] select-none overflow-hidden rounded-2xl border-4 border-slate-700/90 bg-slate-900 shadow-2xl shadow-cyan-950/40">
      {/* 15x15 Base Grid */}
      <div className="grid h-full w-full grid-cols-15 grid-rows-15" style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))', gridTemplateRows: 'repeat(15, minmax(0, 1fr))' }}>
        {/* 4 Corner Yards */}
        {renderYard(
          'red',
          'col-start-1 col-end-7 row-start-1 row-end-7',
          'bg-red-600',
          'ring-red-300 border-red-400'
        )}
        {renderYard(
          'green',
          'col-start-10 col-end-16 row-start-1 row-end-7',
          'bg-emerald-600',
          'ring-emerald-300 border-emerald-400'
        )}
        {renderYard(
          'yellow',
          'col-start-10 col-end-16 row-start-10 row-end-16',
          'bg-amber-500',
          'ring-amber-200 border-amber-400'
        )}
        {renderYard(
          'blue',
          'col-start-1 col-end-7 row-start-10 row-end-16',
          'bg-blue-600',
          'ring-blue-300 border-blue-400'
        )}

        {/* Center Home 3x3 */}
        <div
          style={{ gridColumn: '7 / 10', gridRow: '7 / 10' }}
          className="relative overflow-hidden border border-slate-800 bg-slate-900"
        >
          <svg viewBox="0 0 100 100" className="h-full w-full">
            <polygon points="0,0 50,50 0,100" fill="#EF4444" stroke="#0F172A" strokeWidth="1.5" />
            <polygon points="0,0 100,0 50,50" fill="#10B981" stroke="#0F172A" strokeWidth="1.5" />
            <polygon points="100,0 100,100 50,50" fill="#F59E0B" stroke="#0F172A" strokeWidth="1.5" />
            <polygon points="0,100 100,100 50,50" fill="#3B82F6" stroke="#0F172A" strokeWidth="1.5" />
            <circle cx="50" cy="50" r="17" fill="#0F172A" stroke="#F8FAFC" strokeWidth="2" />
          </svg>
          <Trophy className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 text-amber-400 sm:h-5 sm:w-5" />
        </div>

        {/* Remaining Track & Home Stretch Cells */}
        {Array.from({ length: 15 }).map((_, r) =>
          Array.from({ length: 15 }).map((__, c) => {
            const cell = classifyCell(r, c);
            if (cell.type === 'yard' || cell.type === 'center') return null;

            return (
              <div
                key={`${r}-${c}`}
                style={{ gridColumn: `${c + 1} / ${c + 2}`, gridRow: `${r + 1} / ${r + 2}` }}
                className={`flex items-center justify-center border-[0.5px] border-slate-300/90 ${
                  CELL_STYLES[cell.type]
                }`}
              >
                {cell.icon === 'star' && <Star className="h-3 w-3 stroke-[2.5] sm:h-3.5 sm:w-3.5" />}
                {cell.icon === 'arrowRight' && <ArrowRight className="h-3 w-3 stroke-[2.5] sm:h-3.5 sm:w-3.5" />}
                {cell.icon === 'arrowDown' && <ArrowDown className="h-3 w-3 stroke-[2.5] sm:h-3.5 sm:w-3.5" />}
                {cell.icon === 'arrowLeft' && <ArrowLeft className="h-3 w-3 stroke-[2.5] sm:h-3.5 sm:w-3.5" />}
                {cell.icon === 'arrowUp' && <ArrowUp className="h-3 w-3 stroke-[2.5] sm:h-3.5 sm:w-3.5" />}
              </div>
            );
          })
        )}
      </div>

      {/* Interactive Tokens Overlay */}
      <div className="pointer-events-none absolute inset-0">
        {positionedTokens.map((token) => {
          const isMovable =
            token.userId === currentUserId && legalTokenIndices.has(token.tokenIndex);
          const meta = COLOR_META[token.color];

          return (
            <button
              key={`${token.userId}-${token.tokenIndex}`}
              type="button"
              onClick={() => {
                if (isMovable && onMoveToken) {
                  onMoveToken(token.tokenIndex);
                }
              }}
              disabled={!isMovable}
              title={`${meta.name} #${token.tokenIndex + 1}`}
              style={{
                top: `${token.topPct}%`,
                left: `${token.leftPct}%`,
                backgroundColor: meta.hex,
                borderColor: '#FFFFFF',
                transform: `translate(-50%, -50%) scale(${
                  isMovable ? 1.15 : token.stacked ? 0.78 : 1
                })`,
              }}
              className={`absolute flex h-[5.3%] w-[5.3%] min-h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 shadow-lg transition-all duration-300 ease-out ${
                isMovable
                  ? 'pointer-events-auto z-30 cursor-pointer token-movable hover:scale-125'
                  : 'pointer-events-none z-20'
              }`}
            >
              <span
                className="flex h-[58%] w-[58%] items-center justify-center rounded-full text-[8px] font-black text-white sm:text-[10px]"
                style={{ backgroundColor: meta.darkHex }}
              >
                {token.tokenIndex + 1}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
