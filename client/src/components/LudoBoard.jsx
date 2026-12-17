import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Star,
  ArrowRight,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Crown,
} from 'lucide-react';
import {
  COLOR_META,
  getTokenCoordinates,
  getTokenStepProgressPath,
} from '@shared/ludoEngine.ts';
import { ludoAudio } from '../lib/ludoAudio.js';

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
  if (r <= 5 && c <= 5) return { type: 'yard', color: 'red' };
  if (r <= 5 && c >= 9) return { type: 'yard', color: 'blue' };
  if (r >= 9 && c >= 9) return { type: 'yard', color: 'yellow' };
  if (r >= 9 && c <= 5) return { type: 'yard', color: 'green' };
  if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return { type: 'center' };

  // Start squares (clockwise: Red TL -> Blue TR -> Yellow BR -> Green BL)
  if (r === 6 && c === 1) return { type: 'redStart', icon: 'right' };
  if (r === 1 && c === 8) return { type: 'blueStart', icon: 'down' };
  if (r === 8 && c === 13) return { type: 'yellowStart', icon: 'left' };
  if (r === 13 && c === 6) return { type: 'greenStart', icon: 'up' };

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

function renderYardBlock(color, gridColumn, gridRow, activeTurnColor) {
  const isTurn = activeTurnColor === color;
  const hex = YARD_COLORS[color];

  return (
    <div
      key={`yard-${color}`}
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
            ? 'ring-4 ring-white shadow-[0_0_24px_rgba(255,255,255,0.95)]'
            : 'shadow-sm'
        }`}
      >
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

const StaticLudoTrackCells = React.memo(function StaticLudoTrackCells() {
  return (
    <>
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
        <div className="pointer-events-none absolute left-1/2 top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-slate-900/75 shadow sm:h-8 sm:w-8">
          <Crown className="h-3.5 w-3.5 text-amber-300 sm:h-4 sm:w-4" />
        </div>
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
                <Star className="h-[62%] w-[62%] text-slate-600" strokeWidth={1.9} />
              )}
              {cell.icon === 'right' && (
                <ArrowRight className="h-[58%] w-[58%] text-white/90" strokeWidth={2.5} />
              )}
              {cell.icon === 'down' && (
                <ArrowDown className="h-[58%] w-[58%] text-white/90" strokeWidth={2.5} />
              )}
              {cell.icon === 'left' && (
                <ArrowLeft className="h-[58%] w-[58%] text-white/90" strokeWidth={2.5} />
              )}
              {cell.icon === 'up' && (
                <ArrowUp className="h-[58%] w-[58%] text-white/90" strokeWidth={2.5} />
              )}
            </div>
          );
        })
      )}
    </>
  );
});

export default function LudoBoard({
  match,
  currentUserId,
  legalMoves = [],
  moving = false,
  onMoveToken,
}) {
  const [animProgressMap, setAnimProgressMap] = useState({});
  const [hoppingKey, setHoppingKey] = useState(null);
  const [selectedKey, setSelectedKey] = useState(null);
  const [bursts, setBursts] = useState([]);

  const prevMatchIdRef = useRef(null);
  const prevTokensRef = useRef(new Map());
  const timersRef = useRef([]);

  function clearAnimTimers(resetState = true) {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
    if (resetState) {
      setAnimProgressMap({});
      setHoppingKey(null);
    }
  }

  // Cell-by-cell forward stepping + capture/home effects on token updates
  useEffect(() => {
    if (!match?.tokens) return undefined;

    const currentMap = new Map();
    for (const t of match.tokens) {
      currentMap.set(`${t.userId}-${t.tokenIndex}`, t);
    }

    if (prevMatchIdRef.current !== match.id || prevTokensRef.current.size === 0) {
      clearAnimTimers(true);
      prevMatchIdRef.current = match.id;
      prevTokensRef.current = new Map(
        match.tokens.map((t) => [`${t.userId}-${t.tokenIndex}`, { ...t }])
      );
      return undefined;
    }

    // Only touch running animations if at least one token progress actually changed
    let anyTokenChanged = false;
    for (const [key, nextTok] of currentMap.entries()) {
      const prevTok = prevTokensRef.current.get(key);
      if (prevTok && prevTok.progress !== nextTok.progress) {
        anyTokenChanged = true;
        break;
      }
    }
    if (!anyTokenChanged) {
      return undefined;
    }

    clearAnimTimers(true);

    // Detect forward movements and captures
    for (const [key, nextTok] of currentMap.entries()) {
      const prevTok = prevTokensRef.current.get(key);
      if (!prevTok) continue;

      if (prevTok.progress !== nextTok.progress) {
        if (nextTok.progress === -1 && prevTok.progress >= 0) {
          // Captured opponent token: flash burst at previous location
          const [r, c] = getTokenCoordinates(prevTok.color, prevTok.tokenIndex, prevTok.progress);
          const burstId = `${key}-${Date.now()}`;
          setBursts((b) => [
            ...b,
            {
              id: burstId,
              topPct: ((r + 0.5) / 15) * 100,
              leftPct: ((c + 0.5) / 15) * 100,
              color: '#F43F5E',
            },
          ]);
          ludoAudio.playCapture();
          timersRef.current.push(
            setTimeout(() => {
              setBursts((b) => b.filter((item) => item.id !== burstId));
            }, 600)
          );
        } else if (nextTok.progress > prevTok.progress) {
          const steps = getTokenStepProgressPath(prevTok.progress, nextTok.progress);
          const isDeploy = prevTok.progress === -1 && nextTok.progress === 0;
          if (isDeploy) {
            ludoAudio.playTokenDeploy();
          }

          if (steps.length > 1) {
            // Animate step by step every 110ms
            steps.forEach((stepProgress, idx) => {
              const tId = setTimeout(() => {
                setHoppingKey(key);
                ludoAudio.playTokenStep(idx);
                setAnimProgressMap((prev) => {
                  const copy = { ...prev };
                  if (idx === steps.length - 1) {
                    delete copy[key];
                  } else {
                    copy[key] = stepProgress;
                  }
                  return copy;
                });

                if (idx === steps.length - 1) {
                  if (nextTok.progress === 56) {
                    ludoAudio.playTokenHome();
                    const [hr, hc] = getTokenCoordinates(nextTok.color, nextTok.tokenIndex, 56);
                    const homeId = `home-${key}-${Date.now()}`;
                    setBursts((b) => [
                      ...b,
                      {
                        id: homeId,
                        topPct: ((hr + 0.5) / 15) * 100,
                        leftPct: ((hc + 0.5) / 15) * 100,
                        color: '#FACC15',
                      },
                    ]);
                    setTimeout(() => {
                      setBursts((b) => b.filter((item) => item.id !== homeId));
                    }, 600);
                  }
                  setTimeout(() => {
                    setHoppingKey((hk) => (hk === key ? null : hk));
                  }, 140);
                }
              }, idx * 110);
              timersRef.current.push(tId);
            });
          } else {
            setHoppingKey(key);
            if (nextTok.progress === 56) ludoAudio.playTokenHome();
            timersRef.current.push(
              setTimeout(() => {
                setHoppingKey((hk) => (hk === key ? null : hk));
              }, 200)
            );
          }
        }
      }
    }

    prevTokensRef.current = new Map(
      match.tokens.map((t) => [`${t.userId}-${t.tokenIndex}`, { ...t }])
    );

    return undefined;
  }, [match?.id, match?.stateVersion]);

  useEffect(() => () => clearAnimTimers(false), []);

  const legalTokenIndices = useMemo(() => {
    if (
      !match ||
      moving ||
      match.currentTurnUserId !== currentUserId ||
      match.turnPhase !== 'move'
    ) {
      return new Set();
    }
    return new Set(legalMoves.map((m) => m.tokenIndex));
  }, [match, currentUserId, legalMoves, moving]);

  const positionedTokens = useMemo(() => {
    if (!match?.tokens) return [];
    const groups = new Map();

    for (const token of match.tokens) {
      const tokenKey = `${token.userId}-${token.tokenIndex}`;
      const effectiveProgress =
        animProgressMap[tokenKey] !== undefined ? animProgressMap[tokenKey] : token.progress;
      const [row, col] = getTokenCoordinates(token.color, token.tokenIndex, effectiveProgress);
      const key = `${row.toFixed(2)}_${col.toFixed(2)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ ...token, tokenKey, effectiveProgress, row, col });
    }

    const result = [];
    for (const group of groups.values()) {
      const count = group.length;
      group.forEach((t, idx) => {
        const offset =
          count === 1 ? [0, 0] : STACK_OFFSETS[(idx % (STACK_OFFSETS.length - 1)) + 1];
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
  }, [match?.tokens, animProgressMap]);

  const activeTurnColor = useMemo(() => {
    if (!match || match.status !== 'active') return null;
    return match.players?.find((p) => p.userId === match.currentTurnUserId)?.color || null;
  }, [match]);

  function handleTokenTap(token) {
    if (!onMoveToken || moving) return;
    setSelectedKey(token.tokenKey);
    setTimeout(() => setSelectedKey(null), 220);
    onMoveToken(token.tokenIndex);
  }

  return (
    <div
      style={{ borderColor: '#4A3528' }}
      className="relative mx-auto aspect-square w-full max-w-[min(540px,94vw,60dvh)] select-none overflow-hidden rounded-xl border-[3px] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.6)] lg:max-w-[540px]"
    >
      {/* 15x15 Classic Ludo Grid */}
      <div
        className="grid h-full w-full"
        style={{
          gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
        }}
      >
        {renderYardBlock('red', '1 / 7', '1 / 7', activeTurnColor)}
        {renderYardBlock('blue', '10 / 16', '1 / 7', activeTurnColor)}
        {renderYardBlock('yellow', '10 / 16', '10 / 16', activeTurnColor)}
        {renderYardBlock('green', '1 / 7', '10 / 16', activeTurnColor)}
        <StaticLudoTrackCells />
      </div>

      {/* Capture / Home Bursts */}
      <div className="pointer-events-none absolute inset-0 z-20">
        {bursts.map((burst) => (
          <span
            key={burst.id}
            style={{
              top: `${burst.topPct}%`,
              left: `${burst.leftPct}%`,
              borderColor: burst.color,
              backgroundColor: `${burst.color}40`,
            }}
            className="animate-capture-burst absolute h-8 w-8 rounded-full border-4"
          />
        ))}
      </div>

      {/* Interactive Tokens Overlay */}
      <div className="pointer-events-none absolute inset-0">
        {positionedTokens.map((token) => {
          const isMovable =
            token.userId === currentUserId && legalTokenIndices.has(token.tokenIndex);
          const meta = COLOR_META[token.color] || COLOR_META.red;
          const isHopping = hoppingKey === token.tokenKey;
          const isSelected = selectedKey === token.tokenKey;

          const scale = isSelected
            ? 1.32
            : isHopping
              ? 1.28
              : isMovable
                ? 1.18
                : token.stacked
                  ? 0.78
                  : 1;

          return (
            <button
              key={token.tokenKey}
              type="button"
              onClick={() => {
                if (isMovable) {
                  handleTokenTap(token);
                }
              }}
              disabled={!isMovable}
              title={`${meta.name} #${token.tokenIndex + 1}`}
              style={{
                top: `${token.topPct}%`,
                left: `${token.leftPct}%`,
                backgroundColor: meta.hex,
                borderColor: '#FFFFFF',
                transform: `translate(-50%, -50%) scale(${scale})`,
              }}
              className={`touch-manipulation absolute flex h-[5.9%] w-[5.9%] min-h-[20px] min-w-[20px] items-center justify-center rounded-full border-2 shadow-[0_3px_8px_rgba(0,0,0,0.48)] transition-all duration-100 ease-out ${
                isMovable
                  ? 'pointer-events-auto z-30 cursor-pointer ring-2 ring-amber-300 token-movable hover:scale-125'
                  : isHopping
                    ? 'pointer-events-none z-30'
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
