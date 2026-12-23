// One-time email codes. Only a keyed hash of the code is stored, for ten minutes.
import crypto from 'node:crypto';
import { readJson, writeJson, removeBlob } from './_lib.js';

export const OTP_MINUTES = 10;
const RESEND_SECONDS = 45, SENDS_PER_HOUR = 5, MAX_TRIES = 5;
const key = () => { const s = process.env.SESSION_SECRET; if (!s || s.length < 32) throw new Error('SESSION_SECRET is not set'); return s; };
const pathOf = (email) => `otp/${crypto.createHash('sha256').update(email).digest('hex')}.json`;
const hashOf = (email, code) => crypto.createHmac('sha256', key()).update(`${email}|${code}`).digest('hex');

/** Makes a new code for this address, or says why not: { code } | { error: 'wait', wait } | { error: 'limit' } */
export async function issueOtp(email) {
  const now = Date.now();
  const old = (await readJson(pathOf(email)).catch(() => null)) || {};
  const sends = (old.sends || []).filter((ts) => now - ts < 3600000);
  const last = sends[sends.length - 1] || 0;
  if (now - last < RESEND_SECONDS * 1000) return { error: 'wait', wait: Math.ceil((RESEND_SECONDS * 1000 - (now - last)) / 1000) };
  if (sends.length >= SENDS_PER_HOUR) return { error: 'limit' };
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await writeJson(pathOf(email), { hash: hashOf(email, code), exp: now + OTP_MINUTES * 60000, tries: 0, sends: [...sends, now] });
  return { code, resend: RESEND_SECONDS };
}
/** 'ok' | 'wrong' | 'expired' | 'locked' */
export async function checkOtp(email, code) {
  const rec = await readJson(pathOf(email)).catch(() => null);
  if (!rec || !rec.hash || rec.exp < Date.now()) return 'expired';
  if (rec.tries >= MAX_TRIES) return 'locked';
  const a = Buffer.from(hashOf(email, String(code || '')), 'hex'), b = Buffer.from(rec.hash, 'hex');
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return 'ok';
  rec.tries += 1; await writeJson(pathOf(email), rec);
  return rec.tries >= MAX_TRIES ? 'locked' : 'wrong';
}
/** A used code cannot be used again; the send history stays so the hourly limit still holds. */
export async function clearOtp(email) {
  const rec = await readJson(pathOf(email)).catch(() => null);
  if (rec) await writeJson(pathOf(email), { sends: rec.sends || [] }).catch(() => removeBlob(pathOf(email)));
}
