import React, { useMemo } from 'react';
import { Star } from 'lucide-react';
import { COLOR_META, getTokenCoordinates } from '@shared/ludoEngine.ts';

const YARD_COLORS = {
  red: '#F21E1E',
  blue: '#008CFF',
  yellow: '#FFB000',
  green: '#13C600',
};

const CELL_BG = {
  redStart: '#F21E1E',
  blueStart: '#008CFF',
  yellowStart: '#FFB000',
  greenStart: '#13C600',
  redHome: '#F21E1E',
  blueHome: '#008CFF',
  yellowHome: '#FFB000',
  greenHome: '#13C600',
  safe: '#FFFFFF',
  track: '#FFFFFF',
};

function classifyCell(r, c) {
  // 4 corner 6x6 yards handled as spanned blocks
  if (r <= 5 && c <= 5) return { type: 'yard', color: 'red' };
  if (r <= 5 && c >= 9) return { type: 'yard', color: 'blue' };
  if (r >= 9 && c >= 9) return { type: 'yard', color: 'yellow' };
  if (r >= 9 && c <= 5) return { type: 'yard', color: 'green' };
  if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return { type: 'center' };

  // Start squares (clockwise: Red TL -> Blue TR -> Yellow BR -> Green BL)
  if (r === 6 && c === 1) return { type: 'redStart' };
  if (r === 1 && c === 8) return { type: 'blueStart' };
  if (r === 8 && c === 13) return { type: 'yellowStart' };
  if (r === 13 && c === 6) return { type: 'greenStart' };

  // Outlined star safe squares
  if (
    (r === 2 && c === 6) ||
    (r === 6 && c === 12) ||
    (r === 12 && c === 8) ||
    (r === 8 && c === 2)
  ) {
    return { type: 'safe', icon: 'star' };
  }

  // Colored home stretches leading into center
  if (r === 7 && c >= 1 && c <= 5) return { type: 'redHome' };
  if (c === 7 && r >= 1 && r <= 5) return { type: 'blueHome' };
  if (r === 7 && c >= 9 && c <= 13) return { type: 'yellowHome' };
  if (c === 7 && r >= 9 && r <= 13) return { type: 'greenHome' };

  return { type: 'track' };
}

const STACK_OFFSETS = [
  [0, 0],
  [-1.25, -1.05],
  [1.25, -1.05],
  [-1.25, 1.05],
  [1.25, 1.05],
  [0, -1.4],
  [0, 1.4],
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

  // Group tokens by rendered coordinate key so stacked tokens fan out cleanly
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

  function renderYard(color, gridColumn, gridRow) {
    const player = playersByColor[color];
    const isTurn =
      player && match?.currentTurnUserId === player.userId && match?.status === 'active';
    const hex = YARD_COLORS[color];

    return (
      <div
        style={{
          gridColumn,
          gridRow,
          backgroundColor: hex,
          padding: '16.6667%',
          borderColor: '#5B3E2B',
        }}
        className="relative flex items-center justify-center border"
      >
        <div
          className={`h-full w-full rounded-[16%] bg-white transition-all duration-300 ${
            isTurn
              ? 'ring-4 ring-white/95 shadow-[0_0_20px_rgba(255,255,255,0.95)] animate-pulse'
              : 'shadow-sm'
          }`}
        >
          {/* 4 circular base pads aligned with YARD_SLOTS */}
          <div className="grid h-full w-full grid-cols-2 grid-rows-2 place-items-center">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                style={{ backgroundColor: hex }}
                className="h-[54%] w-[54%] rounded-full shadow-inner"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ borderColor: '#4A3528' }}
      className="relative mx-auto aspect-square w-full max-w-[540px] select-none overflow-hidden rounded-xl border-2 bg-white shadow-xl"
    >
      {/* 15x15 Classic Ludo Grid */}
      <div
        className="grid h-full w-full"
        style={{
          gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
        }}
      >
        {/* 4 Corner Yards: Explicit inline grid placement (Tailwind v3 only goes up to 13) */}
        {renderYard('red', '1 / 7', '1 / 7')}
        {renderYard('blue', '10 / 16', '1 / 7')}
        {renderYard('yellow', '10 / 16', '10 / 16')}
        {renderYard('green', '1 / 7', '10 / 16')}

        {/* Center 3x3 Finish Triangles */}
        <div
          style={{ gridColumn: '7 / 10', gridRow: '7 / 10', borderColor: '#5B3E2B' }}
          className="relative overflow-hidden border bg-white"
        >
          <svg viewBox="0 0 100 100" className="block h-full w-full">
            <polygon
              points="0,0 50,50 0,100"
              fill={YARD_COLORS.red}
              stroke="#5B3E2B"
              strokeWidth="1.4"
            />
            <polygon
              points="0,0 100,0 50,50"
              fill={YARD_COLORS.blue}
              stroke="#5B3E2B"
              strokeWidth="1.4"
            />
            <polygon
              points="100,0 100,100 50,50"
              fill={YARD_COLORS.yellow}
              stroke="#5B3E2B"
              strokeWidth="1.4"
            />
            <polygon
              points="0,100 100,100 50,50"
              fill={YARD_COLORS.green}
              stroke="#5B3E2B"
              strokeWidth="1.4"
            />
          </svg>
        </div>

        {/* Track & Home Stretch Cells */}
        {Array.from({ length: 15 }).map((_, r) =>
          Array.from({ length: 15 }).map((__, c) => {
            const cell = classifyCell(r, c);
            if (cell.type === 'yard' || cell.type === 'center') return null;

            return (
              <div
                key={`${r}-${c}`}
                style={{
                  gridColumn: `${c + 1} / ${c + 2}`,
                  gridRow: `${r + 1} / ${r + 2}`,
                  backgroundColor: CELL_BG[cell.type] || '#FFFFFF',
                  borderColor: '#6E4F3A',
                }}
                className="flex items-center justify-center border-[0.5px]"
              >
                {cell.icon === 'star' && (
                  <Star
                    className="h-[64%] w-[64%] text-slate-600"
                    strokeWidth={1.85}
                  />
                )}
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
          const meta = COLOR_META[token.color] || COLOR_META.red;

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
                  isMovable ? 1.18 : token.stacked ? 0.78 : 1
                })`,
              }}
              className={`touch-manipulation absolute flex h-[5.7%] w-[5.7%] min-h-[19px] min-w-[19px] items-center justify-center rounded-full border-2 shadow-[0_2px_6px_rgba(0,0,0,0.45)] transition-all duration-300 ease-out ${
                isMovable
                  ? 'pointer-events-auto z-30 cursor-pointer ring-2 ring-slate-900/90 token-movable hover:scale-125'
                  : 'pointer-events-none z-20'
              }`}
            >
              <span
                className="flex h-[58%] w-[58%] items-center justify-center rounded-full text-[8px] font-black text-white shadow-inner sm:text-[10px]"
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
