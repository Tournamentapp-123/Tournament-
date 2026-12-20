import React, { useEffect, useRef, useState } from 'react';

const PIP_POSITIONS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// Target Euler rotations so the rolled face turns cleanly toward the player
const FACE_ORIENTATIONS = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: -90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
  5: { x: 0, y: 90 },
  6: { x: 0, y: 180 },
};

const CUBE_FACES = [
  { num: 1, transform: 'rotateY(0deg) translateZ(var(--dice-half))' },
  { num: 6, transform: 'rotateY(180deg) translateZ(var(--dice-half))' },
  { num: 2, transform: 'rotateY(90deg) translateZ(var(--dice-half))' },
  { num: 5, transform: 'rotateY(-90deg) translateZ(var(--dice-half))' },
  { num: 3, transform: 'rotateX(90deg) translateZ(var(--dice-half))' },
  { num: 4, transform: 'rotateX(-90deg) translateZ(var(--dice-half))' },
];

function DiceFacePips({ num }) {
  const activePips = new Set(PIP_POSITIONS[num] || [4]);
  return (
    <div className="grid h-full w-full grid-cols-3 grid-rows-3 place-items-center gap-[1px] p-1.5">
      {Array.from({ length: 9 }).map((_, idx) => {
        const isOneCenter = num === 1 && idx === 4;
        const isSixPip = num === 6;
        const active = activePips.has(idx);
        return (
          <span
            key={idx}
            className={`rounded-full ${
              isOneCenter
                ? 'h-3.5 w-3.5 sm:h-4 sm:w-4'
                : 'h-2.5 w-2.5 sm:h-[11px] sm:w-[11px]'
            } ${
              active
                ? isOneCenter || isSixPip
                  ? 'bg-gradient-to-b from-rose-500 to-rose-700 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]'
                  : 'bg-gradient-to-b from-slate-800 to-slate-950 shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)]'
                : 'bg-transparent'
            }`}
          />
        );
      })}
    </div>
  );
}

export default function Dice3D({
  value,
  rolling = false,
  canRoll = false,
  accentColor = '#EF4444',
  onRoll,
}) {
  const settledValue = Math.min(6, Math.max(1, Number(value) || 3));
  const [spinTurns, setSpinTurns] = useState(0);
  const wasRollingRef = useRef(false);

  useEffect(() => {
    if (rolling && !wasRollingRef.current) {
      setSpinTurns((t) => t + 1);
    }
    wasRollingRef.current = rolling;
  }, [rolling]);

  const target = FACE_ORIENTATIONS[settledValue] || FACE_ORIENTATIONS[1];
  // Slight isometric 3D bevel when at rest so rounded cube edges stay visibly 3D
  const rotX = target.x + spinTurns * 360 - 7;
  const rotY = target.y + spinTurns * 360 + 8;

  return (
    <div className="relative flex flex-col items-center">
      <button
        type="button"
        onClick={canRoll && !rolling ? onRoll : undefined}
        disabled={!canRoll || rolling}
        aria-label="Roll Dice"
        className={`touch-manipulation group relative flex h-[64px] w-[64px] items-center justify-center rounded-[18px] p-1.5 transition-transform duration-150 sm:h-[74px] sm:w-[74px] ${
          canRoll && !rolling
            ? 'cursor-pointer hover:scale-105 active:translate-y-0.5 active:scale-95'
            : 'cursor-default opacity-90'
        }`}
        style={{
          background: 'linear-gradient(160deg, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.18) 100%)',
          boxShadow: canRoll
            ? `0 4px 0 rgba(0,0,0,0.28), 0 0 18px ${accentColor}99`
            : '0 3px 0 rgba(0,0,0,0.25)',
        }}
      >
        {/* True 3D Rounded 6-Face Cube */}
        <div className="dice-3d-scene flex h-[50px] w-[50px] items-center justify-center sm:h-[56px] sm:w-[56px]">
          <div
            className={`dice-3d-cube relative h-full w-full ${
              rolling
                ? 'animate-dice-roll'
                : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1.28,0.36,1)]'
            }`}
            style={
              rolling
                ? undefined
                : {
                    transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
                  }
            }
          >
            {/* Solid Inner Core Planes (prevents corner gaps on rounded 3D rotation) */}
            <div
              className="pointer-events-none absolute inset-[2px] rounded-xl bg-slate-200"
              style={{ transform: 'translateZ(0px)' }}
            />
            <div
              className="pointer-events-none absolute inset-[2px] rounded-xl bg-slate-300"
              style={{ transform: 'rotateY(90deg)' }}
            />
            <div
              className="pointer-events-none absolute inset-[2px] rounded-xl bg-slate-300"
              style={{ transform: 'rotateX(90deg)' }}
            />

            {/* 6 Glossy Rounded Dice Faces */}
            {CUBE_FACES.map(({ num, transform }) => (
              <div
                key={num}
                style={{
                  transform,
                  background:
                    'radial-gradient(circle at 30% 25%, #FFFFFF 0%, #F8FAFC 62%, #E2E8F0 100%)',
                  boxShadow:
                    'inset 0 0 0 1.5px rgba(255,255,255,0.95), inset 0 -3px 5px rgba(148,163,184,0.45)',
                }}
                className="dice-3d-face absolute inset-0 rounded-[13px] border border-slate-300/90"
              >
                <DiceFacePips num={num} />
              </div>
            ))}
          </div>
        </div>

        {/* Classic Bottom ROLL Pill matching Reference */}
        {canRoll && !rolling && (
          <span
            className="pointer-events-none absolute -bottom-2.5 z-20 rounded-full border-2 border-white px-3 py-0.5 text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-md"
            style={{ backgroundColor: accentColor }}
          >
            ROLL
          </span>
        )}
      </button>
    </div>
  );
}
