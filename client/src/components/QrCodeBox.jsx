import React, { useMemo } from 'react';
import { generateQrMatrix } from '../lib/qrGenerator.js';

export default function QrCodeBox({ value = '', imageUrl = '', size = 192 }) {
  const matrix = useMemo(() => {
    if (imageUrl || !value) return null;
    try {
      return generateQrMatrix(value);
    } catch {
      return null;
    }
  }, [value, imageUrl]);

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt="UPI Payment QR Code"
        style={{ width: size, height: size }}
        className="mx-auto rounded-xl border-2 border-slate-200 bg-white object-contain p-2 shadow-sm"
      />
    );
  }

  if (!matrix) return null;

  const { size: modules, grid } = matrix;
  const quiet = 2;
  const vb = modules + quiet * 2;

  return (
    <svg
      viewBox={`0 0 ${vb} ${vb}`}
      width={size}
      height={size}
      role="img"
      aria-label="UPI Payment QR Code"
      className="mx-auto rounded-xl border-2 border-slate-200 bg-white p-1.5 shadow-sm"
      shapeRendering="crispEdges"
    >
      <rect width={vb} height={vb} fill="#FFFFFF" />
      {grid.map((row, r) =>
        Array.from(row).map((cell, c) =>
          cell === 1 ? (
            <rect
              key={`${r}-${c}`}
              x={c + quiet}
              y={r + quiet}
              width={1}
              height={1}
              fill="#0F172A"
            />
          ) : null
        )
      )}
    </svg>
  );
}
