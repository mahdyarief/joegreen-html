// QR version 3-L, byte mode, mask 0. Bundle codes are limited to 52 characters.
const SIZE = 29;
const DATA_WORDS = 55;
const ECC_WORDS = 15;

function multiply(a, b) {
  let result = 0;
  while (b) {
    if (b & 1) result ^= a;
    a = (a << 1) ^ ((a & 128) ? 0x11d : 0);
    b >>>= 1;
  }
  return result;
}

function errorCorrection(data) {
  let generator = [1];
  let root = 1;
  for (let i = 0; i < ECC_WORDS; i++) {
    const next = [...generator, 0];
    generator.forEach((coefficient, j) => { next[j + 1] ^= multiply(coefficient, root); });
    generator = next;
    root = multiply(root, 2);
  }
  const remainder = [...data, ...Array(ECC_WORDS).fill(0)];
  data.forEach((_, index) => {
    const factor = remainder[index];
    generator.forEach((coefficient, offset) => { remainder[index + offset] ^= multiply(coefficient, factor); });
  });
  return remainder.slice(data.length);
}

export function bundleQrMatrix(code) {
  const bytes = new TextEncoder().encode(code);
  if (!bytes.length || bytes.length > 53) throw new Error("Bundle code cannot be encoded.");
  const bits = [];
  const append = (value, count) => {
    for (let i = count - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  append(4, 4);
  append(bytes.length, 8);
  bytes.forEach(byte => append(byte, 8));
  append(0, Math.min(4, DATA_WORDS * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((word, bit) => word * 2 + bit, 0));
  }
  for (let i = 0; data.length < DATA_WORDS; i++) data.push(i % 2 ? 0x11 : 0xec);
  const codewords = [...data, ...errorCorrection(data)];
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  const set = (x, y, dark) => { if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) grid[y][x] = dark; };
  for (let i = 0; i < SIZE; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [SIZE - 4, 3], [3, SIZE - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const ring = Math.max(Math.abs(dx), Math.abs(dy));
      set(cx + dx, cy + dy, ring !== 2 && ring !== 4);
    }
  }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    set(22 + dx, 22 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // Precomputed BCH format information for error correction level L and mask 0.
  const format = 0x77c4;
  const formatBit = i => Boolean((format >>> i) & 1);
  for (let i = 0; i <= 5; i++) set(8, i, formatBit(i));
  set(8, 7, formatBit(6));
  set(8, 8, formatBit(7));
  set(7, 8, formatBit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, formatBit(i));
  for (let i = 0; i < 8; i++) set(SIZE - 1 - i, 8, formatBit(i));
  for (let i = 8; i < 15; i++) set(8, SIZE - 15 + i, formatBit(i));
  set(8, SIZE - 8, true);

  let bit = 0;
  for (let right = SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let row = 0; row < SIZE; row++) {
      const y = upward ? SIZE - 1 - row : row;
      for (const x of [right, right - 1]) {
        if (grid[y][x] !== null) continue;
        const dark = (codewords[bit >>> 3] ?? 0) >>> (7 - bit % 8) & 1;
        grid[y][x] = Boolean(dark ^ ((x + y) % 2 === 0));
        bit++;
      }
    }
  }
  return grid;
}
