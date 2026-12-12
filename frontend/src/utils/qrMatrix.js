// Minimal QR Code Version 2-L (25x25, byte mode, up to 32 bytes)
const SIZE = 25;
const DATA_CW = 34;
const EC_CW = 10;

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function computeEcBytes(data) {
  let gen = [1];
  for (let i = 0; i < EC_CW; i++) {
    const next = new Array(gen.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], factor);
    }
    gen = next;
  }

  const msg = new Array(data.length + EC_CW).fill(0);
  for (let i = 0; i < data.length; i++) msg[i] = data[i];
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef === 0) continue;
    for (let j = 0; j < gen.length; j++) {
      msg[i + j] ^= gfMul(gen[j], coef);
    }
  }
  return msg.slice(data.length);
}

function encodeBytes(text) {
  const raw = new TextEncoder().encode(text).slice(0, 32);
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(raw.length, 8);
  for (const b of raw) pushBits(b, 8);

  const maxBits = DATA_CW * 8;
  pushBits(0, Math.min(4, maxBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }
  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < DATA_CW) {
    codewords.push(pads[padIdx % 2]);
    padIdx++;
  }
  return codewords.concat(computeEcBytes(codewords));
}

export function buildQrMatrix(text) {
  const grid = Array.from({ length: SIZE }, () => new Array(SIZE).fill(null));
  const reserved = Array.from({ length: SIZE }, () => new Array(SIZE).fill(false));

  const setModule = (r, c, val, lock = true) => {
    if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) return;
    grid[r][c] = val ? 1 : 0;
    if (lock) reserved[r][c] = true;
  };

  const placeFinder = (top, left) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark =
          inBox &&
          (r === 0 ||
            r === 6 ||
            c === 0 ||
            c === 6 ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setModule(top + r, left + c, dark);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, SIZE - 7);
  placeFinder(SIZE - 7, 0);

  // Alignment pattern for Version 2 at (18, 18)
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
      setModule(18 + r, 18 + c, dark);
    }
  }

  // Timing patterns
  for (let i = 8; i < SIZE - 8; i++) {
    setModule(6, i, i % 2 === 0);
    setModule(i, 6, i % 2 === 0);
  }

  // Dark module & reserve format info areas
  setModule(SIZE - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][SIZE - 1 - i] = true;
    reserved[SIZE - 1 - i][8] = true;
  }

  // Place data + EC bits with mask 0 ((r + c) % 2 === 0)
  const stream = encodeBytes(text);
  let bitIdx = 0;
  let dir = -1;
  for (let col = SIZE - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < SIZE; step++) {
      const r = dir === -1 ? SIZE - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (reserved[r][c]) continue;
        const byteIdx = bitIdx >> 3;
        const bitOffset = 7 - (bitIdx & 7);
        const bit = byteIdx < stream.length ? (stream[byteIdx] >> bitOffset) & 1 : 0;
        const masked = (r + c) % 2 === 0 ? bit ^ 1 : bit;
        grid[r][c] = masked;
        bitIdx++;
      }
    }
    dir *= -1;
  }

  // Format info for ECC Level L (01) + Mask 0 (000) -> 15-bit BCH: 0b111011111000100
  const fmt = 0b111011111000100;
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >> (14 - i)) & 1;
    if (i < 6) setModule(8, i, bit, false);
    else if (i < 8) setModule(8, i + 1, bit, false);
    else setModule(8, SIZE - 15 + i, bit, false);

    if (i < 8) setModule(SIZE - 1 - i, 8, bit, false);
    else if (i === 8) setModule(7, 8, bit, false);
    else setModule(14 - i, 8, bit, false);
  }

  return grid;
}
