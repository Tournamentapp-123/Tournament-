import React from 'react';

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
  accentColor = '#06B6D4',
  onRoll,
}) {
  const activePips = new Set(PIP_POSITIONS[value || 1] || [4]);

  return (
    <button
      type="button"
      onClick={canRoll ? onRoll : undefined}
      disabled={!canRoll || rolling}
      aria-label="Roll Dice"
      className={`group relative flex h-16 w-16 items-center justify-center rounded-2xl border-2 bg-gradient-to-br from-white to-slate-200 p-2.5 shadow-xl transition-all duration-200 sm:h-20 sm:w-20 ${
        rolling ? 'animate-dice-roll' : ''
      } ${
        canRoll && !rolling
          ? 'cursor-pointer hover:scale-105 active:scale-95'
          : 'cursor-default opacity-85'
      }`}
      style={{
        borderColor: canRoll ? accentColor : '#475569',
        boxShadow: canRoll
          ? `0 0 24px -2px ${accentColor}88, inset 0 -4px 6px rgba(0,0,0,0.12)`
          : 'inset 0 -4px 6px rgba(0,0,0,0.12)',
      }}
    >
      <div className="grid h-full w-full grid-cols-3 grid-rows-3 place-items-center gap-0.5">
        {Array.from({ length: 9 }).map((_, idx) => (
          <span
            key={idx}
            className={`h-2.5 w-2.5 rounded-full transition-transform sm:h-3 sm:w-3 ${
              activePips.has(idx)
                ? value === 6
                  ? 'scale-100 bg-rose-600 shadow-sm'
                  : 'scale-100 bg-slate-900 shadow-sm'
                : 'scale-0 bg-transparent'
            }`}
          />
        ))}
      </div>

      {canRoll && !rolling && (
        <span
          className="absolute -bottom-2.5 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950 shadow"
          style={{ backgroundColor: accentColor }}
        >
          Roll
        </span>
      )}
    </button>
  );
}
