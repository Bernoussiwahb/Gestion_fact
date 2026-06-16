// ============================================
// src/services/qrService.js
// QR Code minimal: version 4, correction L, mode byte ASCII.
// Suffisant pour encoder les informations courtes d'une facture.
// ============================================

const VERSION = 4;
const SIZE = 17 + VERSION * 4;
const DATA_CODEWORDS = 80;
const ECC_CODEWORDS = 20;
const FORMAT_BITS_L_MASK_0 = 0x77c4;

const toAscii = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .slice(0, 72);

class BitBuffer {
  constructor() {
    this.bits = [];
  }

  append(value, length) {
    for (let i = length - 1; i >= 0; i -= 1) {
      this.bits.push((value >>> i) & 1);
    }
  }

  toBytes() {
    const bytes = [];
    for (let i = 0; i < this.bits.length; i += 8) {
      let value = 0;
      for (let j = 0; j < 8; j += 1) {
        value = (value << 1) | (this.bits[i + j] || 0);
      }
      bytes.push(value);
    }
    return bytes;
  }
}

const makeGfTables = () => {
  const exp = new Array(512);
  const log = new Array(256);
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    exp[i] = value;
    log[value] = i;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) exp[i] = exp[i - 255];
  return { exp, log };
};

const GF = makeGfTables();

const gfMul = (a, b) => {
  if (a === 0 || b === 0) return 0;
  return GF.exp[GF.log[a] + GF.log[b]];
};

const polyMultiply = (a, b) => {
  const result = new Array(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i += 1) {
    for (let j = 0; j < b.length; j += 1) {
      result[i + j] ^= gfMul(a[i], b[j]);
    }
  }
  return result;
};

const rsGenerator = (degree) => {
  let generator = [1];
  for (let i = 0; i < degree; i += 1) {
    generator = polyMultiply(generator, [1, GF.exp[i]]);
  }
  return generator;
};

const reedSolomonRemainder = (data, degree) => {
  const generator = rsGenerator(degree).slice(1);
  const result = new Array(degree).fill(0);

  data.forEach((byte) => {
    const factor = byte ^ result.shift();
    result.push(0);
    if (factor !== 0) {
      for (let i = 0; i < generator.length; i += 1) {
        result[i] ^= gfMul(generator[i], factor);
      }
    }
  });

  return result;
};

const encodeData = (text) => {
  const payload = toAscii(text);
  const bytes = Array.from(payload).map((char) => char.charCodeAt(0));
  const buffer = new BitBuffer();

  buffer.append(0b0100, 4); // byte mode
  buffer.append(bytes.length, 8);
  bytes.forEach((byte) => buffer.append(byte, 8));

  const capacityBits = DATA_CODEWORDS * 8;
  const terminator = Math.min(4, capacityBits - buffer.bits.length);
  if (terminator > 0) buffer.append(0, terminator);
  while (buffer.bits.length % 8 !== 0) buffer.append(0, 1);

  const data = buffer.toBytes();
  const pads = [0xec, 0x11];
  let padIndex = 0;
  while (data.length < DATA_CODEWORDS) {
    data.push(pads[padIndex % 2]);
    padIndex += 1;
  }

  return data;
};

const createMatrix = () => {
  const modules = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
  const reserved = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));

  const set = (row, col, value, reserve = true) => {
    if (row < 0 || col < 0 || row >= SIZE || col >= SIZE) return;
    modules[row][col] = Boolean(value);
    if (reserve) reserved[row][col] = true;
  };

  const drawFinder = (row, col) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE) continue;
        const inFinder = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark = inFinder && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        set(rr, cc, dark);
      }
    }
  };

  const drawAlignment = (centerRow, centerCol) => {
    for (let r = -2; r <= 2; r += 1) {
      for (let c = -2; c <= 2; c += 1) {
        const dark = Math.max(Math.abs(r), Math.abs(c)) !== 1;
        set(centerRow + r, centerCol + c, dark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, SIZE - 7);
  drawFinder(SIZE - 7, 0);
  drawAlignment(26, 26);

  for (let i = 8; i < SIZE - 8; i += 1) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }

  set(4 * VERSION + 9, 8, true);

  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = SIZE - 8; i < SIZE; i += 1) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }

  return { modules, reserved, set };
};

const placeData = ({ modules, reserved }, codewords) => {
  const bits = [];
  codewords.forEach((byte) => {
    for (let i = 7; i >= 0; i -= 1) bits.push((byte >>> i) & 1);
  });

  let bitIndex = 0;
  let upward = true;
  for (let col = SIZE - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let i = 0; i < SIZE; i += 1) {
      const row = upward ? SIZE - 1 - i : i;
      for (let offset = 0; offset < 2; offset += 1) {
        const c = col - offset;
        if (reserved[row][c]) continue;
        const rawBit = bits[bitIndex] || 0;
        const maskedBit = rawBit ^ (((row + c) % 2 === 0) ? 1 : 0);
        modules[row][c] = Boolean(maskedBit);
        bitIndex += 1;
      }
    }
    upward = !upward;
  }
};

const placeFormatBits = ({ set }) => {
  const bit = (i) => ((FORMAT_BITS_L_MASK_0 >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i += 1) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i += 1) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i += 1) set(SIZE - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i += 1) set(8, SIZE - 15 + i, bit(i));
};

export const createInvoiceQrPayload = (facture = {}, client = {}, devise = 'MAD') => {
  const amount = Number(facture.total_ttc || 0).toFixed(2);
  return toAscii([
    `FAC:${facture.numero || 'APERCU'}`,
    `CLIENT:${client.nom || facture.client_nom || ''}`,
    `TTC:${amount} ${devise}`,
    `DATE:${facture.date_creation ? new Date(facture.date_creation).toISOString().slice(0, 10) : ''}`,
  ].join('|'));
};

export const createQrMatrix = (text) => {
  const data = encodeData(text);
  const ecc = reedSolomonRemainder(data, ECC_CODEWORDS);
  const matrix = createMatrix();
  placeData(matrix, [...data, ...ecc]);
  placeFormatBits(matrix);
  return matrix.modules;
};

export default {
  createInvoiceQrPayload,
  createQrMatrix,
};
