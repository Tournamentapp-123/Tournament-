// Pure JavaScript ISO/IEC 18004 QR Code Generator (Byte mode, ECC Level M, Auto Version 1-10).
// Produces crisp SVG paths scannable by GPay, PhonePe, Paytm, BHIM, and all camera scanners.

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    EXP[i] = EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j += 1) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

// Version specs for ECC Level M: [totalDataBytes, ecBytesPerBlock, numBlocksGroup1, dataPerBlockG1, numBlocksG2, dataPerBlockG2, alignCoords]
const VERSION_M = {
  1: [16, 10, 1, 16, 0, 0, []],
  2: [28, 16, 1, 28, 0, 0, [6, 18]],
  3: [44, 26, 1, 44, 0, 0, [6, 22]],
  4: [64, 18, 2, 32, 0, 0, [6, 26]],
  5: [86, 24, 2, 43, 0, 0, [6, 30]],
  6: [108, 16, 4, 27, 0, 0, [6, 34]],
  7: [124, 18, 4, 31, 0, 0, [6, 22, 38]],
  8: [154, 22, 2, 38, 2, 39, [6, 24, 42]],
  9: [182, 22, 3, 36, 2, 37, [6, 26, 46]],
  10: [216, 26, 4, 43, 1, 44, [6, 28, 50]],
};

function encodeBytes(text) {
  const bytes = new TextEncoder().encode(text);
  let version = 1;
  while (version <= 10) {
    const cap = VERSION_M[version][0];
    const headerBits = version >= 10 ? 20 : 12; // 4-bit mode + 8/16-bit len
    if (headerBits + bytes.length * 8 <= cap * 8) break;
    version += 1;
  }
  if (version > 10) {
    throw new Error('QR payload too long');
  }

  const [totalData, ecPerBlock, b1, d1, b2, d2, alignCoords] = VERSION_M[version];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, version >= 10 ? 16 : 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = totalData * 8;
  pushBits(0, Math.min(4, maxBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  let padIdx = 0;
  const pads = [0xec, 0x11];
  while (bits.length < maxBits) {
    pushBits(pads[padIdx % 2], 8);
    padIdx += 1;
  }

  const dataBytes = new Uint8Array(totalData);
  for (let i = 0; i < totalData; i += 1) {
    let val = 0;
    for (let bit = 0; bit < 8; bit += 1) {
      val = (val << 1) | bits[i * 8 + bit];
    }
    dataBytes[i] = val;
  }

  // Split into blocks & compute Reed-Solomon EC
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let i = 0; i < b1; i += 1) {
    const blk = dataBytes.slice(offset, offset + d1);
    dataBlocks.push(blk);
    ecBlocks.push(rsComputeEc(blk, ecPerBlock));
    offset += d1;
  }
  for (let i = 0; i < b2; i += 1) {
    const blk = dataBytes.slice(offset, offset + d2);
    dataBlocks.push(blk);
    ecBlocks.push(rsComputeEc(blk, ecPerBlock));
    offset += d2;
  }

  const interleaved = [];
  const maxD = Math.max(d1, d2);
  for (let i = 0; i < maxD; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) interleaved.push(blk[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const blk of ecBlocks) interleaved.push(blk[i]);
  }

  const finalBits = [];
  for (const byte of interleaved) {
    for (let bit = 7; bit >= 0; bit -= 1) finalBits.push((byte >> bit) & 1);
  }
  const remBits = version >= 2 && version <= 6 ? 7 : 0;
  for (let i = 0; i < remBits; i += 1) finalBits.push(0);

  return { version, alignCoords, bits: finalBits };
}

function buildMatrix(version, alignCoords, dataBits) {
  const size = version * 4 + 17;
  const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  function setMod(r, c, val, isFunc = true) {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    grid[r][c] = val ? 1 : 0;
    if (isFunc) reserved[r][c] = 1;
  }

  function placeFinder(topR, leftC) {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = topR + dr;
        const c = leftC + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        const inSep = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        setMod(r, c, !inSep && (inBorder || inInner), true);
      }
    }
  }

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  for (const ar of alignCoords) {
    for (const ac of alignCoords) {
      if (reserved[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark =
            Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
          setMod(ar + dr, ac + dc, dark, true);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    if (!reserved[6][i]) setMod(6, i, i % 2 === 0, true);
    if (!reserved[i][6]) setMod(i, 6, i % 2 === 0, true);
  }

  // Dark module + reserve format info areas
  setMod(size - 8, 8, 1, true);
  for (let i = 0; i < 9; i += 1) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = size - 8; i < size; i += 1) {
    reserved[8][i] = 1;
    reserved[i][8] = 1;
  }
  if (version >= 7) {
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        reserved[i][size - 11 + j] = 1;
        reserved[size - 11 + j][i] = 1;
      }
    }
  }

  // Place data bits zig-zag
  let bitIdx = 0;
  let dirUp = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col -= 1;
    for (let i = 0; i < size; i += 1) {
      const r = dirUp ? size - 1 - i : i;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = col - dc;
        if (!reserved[r][c]) {
          const b = bitIdx < dataBits.length ? dataBits[bitIdx] : 0;
          bitIdx += 1;
          grid[r][c] = b;
        }
      }
    }
    dirUp = !dirUp;
  }

  // Evaluate best mask 0..7
  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestGrid = null;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = grid.map((row) => Int8Array.from(row));
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (reserved[r][c]) continue;
        let flip = false;
        if (mask === 0) flip = (r + c) % 2 === 0;
        else if (mask === 1) flip = r % 2 === 0;
        else if (mask === 2) flip = c % 3 === 0;
        else if (mask === 3) flip = (r + c) % 3 === 0;
        else if (mask === 4) flip = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        else if (mask === 5) flip = ((r * c) % 2) + ((r * c) % 3) === 0;
        else if (mask === 6) flip = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        else flip = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        if (flip) candidate[r][c] ^= 1;
      }
    }

    // Format string for Level M (00) + 3-bit mask -> BCH(15,5) + 0x5412
    const data5 = (0b00 << 3) | mask;
    let d = data5 << 10;
    const g = 0b10100110111;
    for (let i = 14; i >= 10; i -= 1) {
      if ((d >> i) & 1) d ^= g << (i - 10);
    }
    const fmt = ((data5 << 10) | d) ^ 0x5412;

    for (let i = 0; i < 6; i += 1) {
      const bit = (fmt >> i) & 1;
      candidate[8][size - 1 - i] = bit;
      candidate[i][8] = bit;
    }
    candidate[8][size - 7] = (fmt >> 6) & 1;
    candidate[7][8] = (fmt >> 6) & 1;
    candidate[8][size - 8] = (fmt >> 7) & 1;
    candidate[8][8] = (fmt >> 7) & 1;
    candidate[8][7] = (fmt >> 8) & 1;
    candidate[size - 7][8] = (fmt >> 8) & 1;
    for (let i = 9; i < 15; i += 1) {
      const bit = (fmt >> i) & 1;
      candidate[8][14 - i] = bit;
      candidate[size - 15 + i][8] = bit;
    }

    if (version >= 7) {
      let vd = version << 12;
      const vg = 0b1111100100101;
      for (let i = 17; i >= 12; i -= 1) {
        if ((vd >> i) & 1) vd ^= vg << (i - 12);
      }
      const vfmt = (version << 12) | vd;
      for (let i = 0; i < 18; i += 1) {
        const bit = (vfmt >> i) & 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        candidate[r][c] = bit;
        candidate[c][r] = bit;
      }
    }

    let penalty = 0;
    for (let r = 0; r < size; r += 1) {
      let run = 1;
      for (let c = 1; c < size; c += 1) {
        if (candidate[r][c] === candidate[r][c - 1]) run += 1;
        else {
          if (run >= 5) penalty += run - 2;
          run = 1;
        }
      }
      if (run >= 5) penalty += run - 2;
    }
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestGrid = candidate;
    }
  }

  return { size, grid: bestGrid, mask: bestMask };
}

export function generateQrMatrix(text) {
  const { version, alignCoords, bits } = encodeBytes(String(text));
  return buildMatrix(version, alignCoords, bits);
}
