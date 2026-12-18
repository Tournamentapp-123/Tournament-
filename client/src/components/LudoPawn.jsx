import React from 'react';
import { COLOR_META } from '@shared/ludoEngine.ts';

export default function LudoPawn({
  color = 'red',
  label = '',
  className = 'h-full w-full',
  active = false,
}) {
  const meta = COLOR_META[color] || COLOR_META.red;

  return (
    <svg
      viewBox="0 0 40 48"
      className={className}
      style={{
        filter: active
          ? 'drop-shadow(0 0 6px rgba(250, 204, 21, 0.95)) drop-shadow(0 3px 3px rgba(0,0,0,0.45))'
          : 'drop-shadow(0 3px 3px rgba(0,0,0,0.48))',
      }}
    >
      {/* Classic Teardrop Pin Body */}
      <path
        d="M20 46 C20 46 35 28.5 35 18.5 C35 9.94 28.28 3 20 3 C11.72 3 5 9.94 5 18.5 C5 28.5 20 46 20 46 Z"
        fill="#FFFFFF"
        stroke="#0F172A"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Colored Inner Head Circle */}
      <circle
        cx="20"
        cy="17.5"
        r="9.2"
        fill={meta.hex}
        stroke={meta.darkHex}
        strokeWidth="1.5"
      />
      {/* Glossy Highlight */}
      <ellipse cx="17" cy="14" rx="3" ry="1.8" fill="rgba(255,255,255,0.48)" />
      {label !== '' && (
        <text
          x="20"
          y="21"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="10"
          fontWeight="900"
          fontFamily="Inter, system-ui, sans-serif"
          style={{ textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}
        >
          {label}
        </text>
      )}
    </svg>
  );
}
