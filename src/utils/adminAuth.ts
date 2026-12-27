import crypto from 'crypto';
import { cookies } from 'next/headers';

/**
 * Modul autentikasi admin.
 *
 * Token ditandatangani dengan HMAC-SHA256 menggunakan secret di server
 * (ADMIN_SESSION_SECRET), berisi waktu kedaluwarsa + signature, serta
 * diverifikasi dengan timingSafeEqual agar tahan timing attack.
 */

const SESSION_DURATION_MS = 60 * 60 * 1000; // 1 jam, selaras dengan maxAge cookie

function getSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) {
    throw new Error(
      'ADMIN_SESSION_SECRET belum di-set di environment variables. ' +
        'Tambahkan nilai acak yang panjang (misal hasil `openssl rand -hex 32`).'
    );
  }
  return secret;
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', getSecret()).update(payload).digest('hex');
}

/** Membuat session token admin yang baru dan valid selama SESSION_DURATION_MS. */
export function createSessionToken(): string {
  const expiry = Date.now() + SESSION_DURATION_MS;
  const payload = String(expiry);
  const signature = sign(payload);
  return `${payload}.${signature}`;
}

/**
 * Memvalidasi session token.
 * Mengecek signature-nya valid DAN belum kedaluwarsa.
 */
export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  if (!payload || !signature) return false;

  let expected: string;
  try {
    expected = sign(payload);
  } catch {
    return false;
  }

  const sigBuffer = Buffer.from(signature, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  if (sigBuffer.length !== expectedBuffer.length) return false;
  if (!crypto.timingSafeEqual(sigBuffer, expectedBuffer)) return false;

  const expiry = parseInt(payload, 10);
  if (!Number.isFinite(expiry) || Date.now() > expiry) return false;

  return true;
}

/** Helper terpusat untuk App Router Route Handlers guna memverifikasi cookie `admin_session`. */
export async function requireAdminSession(): Promise<boolean> {
  const cookieStore = await cookies();
  const session = cookieStore.get('admin_session');
  return verifySessionToken(session?.value);
}

/** Perbandingan string timing-safe, dipakai untuk mencocokkan username/password admin. */
export function timingSafeStringEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}
