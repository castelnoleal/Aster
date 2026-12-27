import {Buffer} from 'buffer';

import {fromBase64Url, sha256, toHex} from '../../utils/sha256';

export interface IdTokenClaims {
  sub: string;
  iss: string;
  aud: string | string[];
  exp: number;
  nonce?: string;
  email?: string;
  name?: string;
}

interface Jwk {
  kid?: string;
  kty: string;
  n?: string;
  e?: string;
}

const toBigInt = (text: string) => BigInt(`0x${toHex(fromBase64Url(text))}`);

function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
  let result = BigInt(1);
  let b = base % modulus;
  let e = exponent;
  const zero = BigInt(0);
  const one = BigInt(1);
  while (e > zero) {
    if ((e & one) === one) {
      result = (result * b) % modulus;
    }
    b = (b * b) % modulus;
    e >>= one;
  }
  return result;
}

/** DER prefix of a SHA-256 DigestInfo (RFC 8017, section 9.2). */
const SHA256_PREFIX = '3031300d060960864801650304020105000420';

function hasValidSignature(signed: string, signature: string, key: Jwk) {
  if (key.kty !== 'RSA' || !key.n || !key.e) {
    return false;
  }
  const modulus = toBigInt(key.n);
  const size = fromBase64Url(key.n).length;
  const digest = SHA256_PREFIX + toHex(sha256(signed));
  const expected = `0001${'ff'.repeat(size - 3 - digest.length / 2)}00${digest}`;
  const actual = modPow(toBigInt(signature), toBigInt(key.e), modulus)
    .toString(16)
    .padStart(size * 2, '0');
  return actual === expected;
}

/** Checks a sign-in token the way OpenID Connect asks, or throws. */
export function verifyIdToken(
  token: string,
  keys: Jwk[],
  expected: {issuer: string; audience: string; nonce: string},
  nowSeconds = Date.now() / 1000,
): IdTokenClaims {
  const [header64, payload64, signature] = token.split('.');
  if (!header64 || !payload64 || !signature) {
    throw new Error('Malformed ID token');
  }
  const read = (part: string) =>
    JSON.parse(Buffer.from(fromBase64Url(part)).toString('utf8'));
  const header = read(header64);
  if (header.alg !== 'RS256') {
    throw new Error('Unexpected ID token algorithm');
  }
  const candidates = keys.filter(k => !header.kid || k.kid === header.kid);
  if (
    !candidates.some(k =>
      hasValidSignature(`${header64}.${payload64}`, signature, k),
    )
  ) {
    throw new Error('ID token signature is not valid');
  }
  const claims: IdTokenClaims = read(payload64);
  const audiences = ([] as string[]).concat(claims.aud);
  if (
    claims.iss.replace(/\/$/, '') !== expected.issuer ||
    !audiences.includes(expected.audience) ||
    claims.nonce !== expected.nonce ||
    !claims.sub ||
    !(claims.exp > nowSeconds - 60)
  ) {
    throw new Error('ID token does not belong to this sign-in');
  }
  return claims;
}
