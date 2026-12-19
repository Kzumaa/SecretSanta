import crypto from 'node:crypto';

const SLUG_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function generateSlug(length = 8): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SLUG_ALPHABET[crypto.randomInt(0, SLUG_ALPHABET.length)];
  }
  return out;
}

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function safeEqualHash(plain: string, expectedHexHash: string): boolean {
  const actualBuf = Buffer.from(sha256(plain), 'hex');
  const expectedBuf = Buffer.from(expectedHexHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
