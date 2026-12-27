import 'react-native-get-random-values';
import {Buffer} from 'buffer';
/** SHA-256 for sign-in proofs. React Native has no WebCrypto. */

const K = new Uint32Array(64);
const INITIAL = new Uint32Array(8);

(() => {
  const fraction = (value: number) =>
    ((value - Math.floor(value)) * 2 ** 32) | 0;
  let found = 0;
  for (let n = 2; found < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) {
      if (n % d === 0) {
        prime = false;
        break;
      }
    }
    if (prime) {
      if (found < 8) {
        INITIAL[found] = fraction(Math.sqrt(n));
      }
      K[found++] = fraction(Math.cbrt(n));
    }
  }
})();

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(input: Uint8Array | string): Uint8Array {
  const data =
    typeof input === 'string'
      ? Uint8Array.from(Buffer.from(input, 'utf8'))
      : input;
  const padded = new Uint8Array((((data.length + 8) >> 6) + 1) << 6);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(data.length / 2 ** 29));
  view.setUint32(padded.length - 4, (data.length << 3) >>> 0);

  const h = Uint32Array.from(INITIAL);
  const w = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) {
        w[i] = view.getUint32(offset + i * 4);
      } else {
        const a = w[i - 15];
        const b = w[i - 2];
        w[i] =
          w[i - 16] +
          (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) +
          w[i - 7] +
          (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10));
      }
    }
    const s = Uint32Array.from(h);
    for (let i = 0; i < 64; i++) {
      const t1 =
        (s[7] +
          (rotr(s[4], 6) ^ rotr(s[4], 11) ^ rotr(s[4], 25)) +
          ((s[4] & s[5]) ^ (~s[4] & s[6])) +
          K[i] +
          w[i]) |
        0;
      const t2 =
        ((rotr(s[0], 2) ^ rotr(s[0], 13) ^ rotr(s[0], 22)) +
          ((s[0] & s[1]) ^ (s[0] & s[2]) ^ (s[1] & s[2]))) |
        0;
      s.copyWithin(1, 0, 7);
      s[4] += t1;
      s[0] = t1 + t2;
    }
    for (let i = 0; i < 8; i++) {
      h[i] += s[i];
    }
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  h.forEach((word, i) => outView.setUint32(i * 4, word));
  return out;
}

export const toHex = (bytes: Uint8Array): string =>
  Buffer.from(bytes).toString('hex');

export const toBase64Url = (bytes: Uint8Array | string): string =>
  Buffer.from(bytes as any)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export const fromBase64Url = (text: string): Uint8Array =>
  Uint8Array.from(
    Buffer.from(text.replace(/-/g, '+').replace(/_/g, '/'), 'base64'),
  );

export const randomBytes = (length: number): Uint8Array =>
  (globalThis as any).crypto.getRandomValues(new Uint8Array(length));
