import React, { useEffect, useState } from 'react';

const PIP_POSITIONS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export default function Dice3D({
  value,
  rolling = false,
  canRoll = false,
  accentColor = '#F59E0B',
  onRoll,
}) {
  const [previewFace, setPreviewFace] = useState(value || 6);

  useEffect(() => {
    if (!rolling) {
      setPreviewFace(value || 6);
      return undefined;
    }
    const id = setInterval(() => {
      setPreviewFace((prev) => ((prev + Math.floor(Math.random() * 5)) % 6) + 1);
    }, 70);
    return () => clearInterval(id);
  }, [rolling, value]);

  const shownValue = rolling ? previewFace : value || 1;
  const activePips = new Set(PIP_POSITIONS[shownValue] || [4]);

  return (
    <div className="relative flex flex-col items-center">
      <button
        type="button"
        onClick={canRoll && !rolling ? onRoll : undefined}
        disabled={!canRoll || rolling}
        aria-label="Roll Dice"
        className={`touch-manipulation group relative flex h-16 w-16 items-center justify-center rounded-2xl border-2 bg-gradient-to-br from-white via-slate-50 to-slate-200 p-2.5 transition-all duration-150 sm:h-[74px] sm:w-[74px] ${
          rolling ? 'animate-dice-roll' : ''
        } ${
          canRoll && !rolling
            ? 'cursor-pointer hover:scale-105 active:translate-y-0.5 active:scale-95'
            : 'cursor-default opacity-80'
        }`}
        style={{
          borderColor: canRoll ? accentColor : '#64748B',
          boxShadow: canRoll
            ? `0 5px 0 #CBD5E1, 0 0 24px 1px ${accentColor}99`
            : '0 4px 0 #94A3B8, 0 6px 14px rgba(0,0,0,0.35)',
        }}
      >
        <div className="grid h-full w-full grid-cols-3 grid-rows-3 place-items-center gap-0.5">
          {Array.from({ length: 9 }).map((_, idx) => {
            const isCenterOne = shownValue === 1 && idx === 4;
            const isSixPip = shownValue === 6;
            return (
              <span
                key={idx}
                className={`rounded-full transition-transform duration-75 ${
                  isCenterOne ? 'h-3.5 w-3.5 sm:h-4 sm:w-4' : 'h-2.5 w-2.5 sm:h-3 sm:w-3'
                } ${
                  activePips.has(idx)
                    ? isCenterOne || isSixPip
                      ? 'scale-100 bg-rose-600 shadow-inner'
                      : 'scale-100 bg-slate-900 shadow-inner'
                    : 'scale-0 bg-transparent'
                }`}
              />
            );
          })}
        </div>

        {canRoll && !rolling && (
          <span
            className="absolute -bottom-2.5 rounded-full border border-white/80 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-md"
            style={{ backgroundColor: accentColor }}
          >
            ROLL
          </span>
        )}
      </button>
    </div>
  );
}
