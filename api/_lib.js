// Shared helpers: private blob storage, sessions, users.
import { put, get, list, del, head } from '@vercel/blob';
import crypto from 'node:crypto';

const ACCESS = 'private';
export const MAX_DECK_BYTES = 15 * 1024 * 1024;
export const STATUSES = ['New', 'Under review', 'Shortlisted', 'Selected', 'Not selected'];
export const DEADLINES = {
  A: Date.parse('2027-01-15T23:59:59+05:30'),
  B: Date.parse('2027-02-15T23:59:59+05:30'),
};

/* ---------- storage ---------- */
export async function readJson(path) {
  const r = await get(path, { access: ACCESS, useCache: false });
  if (!r || r.statusCode !== 200) return null;
  return JSON.parse(await new Response(r.stream).text());
}
export async function writeJson(path, data, { overwrite = true } = {}) {
  await put(path, JSON.stringify(data), {
    access: ACCESS, contentType: 'application/json', addRandomSuffix: false, allowOverwrite: overwrite,
  });
}
export async function listAll(prefix) {
  const out = []; let cursor;
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}
export async function readAll(prefix) {
  const blobs = await listAll(prefix);
  const out = []; const pool = 20;
  for (let i = 0; i < blobs.length; i += pool) {
    const part = await Promise.all(blobs.slice(i, i + pool).map((b) => readJson(b.pathname).catch(() => null)));
    out.push(...part.filter(Boolean));
  }
  return out;
}
export const removeBlob = (path) => del(path);
export const headBlob = (path) => head(path);
export const getBlob = (path) => get(path, { access: ACCESS });

/* ---------- http ---------- */
export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
export function body(req) {
  const b = req.body;
  if (b && typeof b === 'object' && !Buffer.isBuffer(b)) return b;
  try { return JSON.parse(typeof b === 'string' ? b : Buffer.isBuffer(b) ? b.toString('utf8') : '{}'); } catch { return {}; }
}
/** Mutating requests must come from our own pages. */
export function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return req.headers['x-requested-with'] === 'bi';
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}
export const str = (v, max = 300) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max) : '');

/* ---------- passwords ---------- */
export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return { salt, hash };
}
function checkPassword(password, user) {
  const { hash } = hashPassword(password, user.salt);
  const a = Buffer.from(hash, 'hex'), b = Buffer.from(user.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ---------- users ---------- */
const USERS = 'auth/users.json';
export async function loadUsers() {
  let data = await readJson(USERS);
  if (!data) {
    const username = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
    const pw = process.env.ADMIN_INITIAL_PASSWORD;
    if (!pw) throw new Error('ADMIN_INITIAL_PASSWORD is not set');
    data = { users: [{ username, name: 'Administrator', role: 'admin', ...hashPassword(pw), createdAt: new Date().toISOString(), failed: 0, lockedUntil: 0 }] };
    await writeJson(USERS, data);
  }
  return data;
}
export const saveUsers = (data) => writeJson(USERS, data);
export const publicUser = (u) => ({ username: u.username, name: u.name, role: u.role, createdAt: u.createdAt });

export async function login(username, password) {
  const data = await loadUsers();
  const u = data.users.find((x) => x.username === String(username || '').toLowerCase().trim());
  if (!u) { hashPassword(String(password || ''), '00'); return { error: 'invalid' }; }
  if (u.lockedUntil && u.lockedUntil > Date.now()) return { error: 'locked' };
  if (!checkPassword(String(password || ''), u)) {
    u.failed = (u.failed || 0) + 1;
    if (u.failed >= 5) { u.lockedUntil = Date.now() + 15 * 60 * 1000; u.failed = 0; }
    await saveUsers(data);
    return { error: 'invalid' };
  }
  if (u.failed || u.lockedUntil) { u.failed = 0; u.lockedUntil = 0; await saveUsers(data); }
  return { user: u };
}
export function verifyPassword(password, user) { return checkPassword(password, user); }

/* ---------- sessions (signed, HttpOnly cookie) ---------- */
const COOKIE = 'bi_session';
const TTL = 8 * 60 * 60;
function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET is not set');
  return s;
}
const sign = (payload) => crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
export function setSession(res, user) {
  const payload = Buffer.from(JSON.stringify({ u: user.username, exp: Math.floor(Date.now() / 1000) + TTL })).toString('base64url');
  res.setHeader('Set-Cookie', `${COOKIE}=${payload}.${sign(payload)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${TTL}`);
}
export function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}
/** Returns the signed-in user (re-read from storage so removed users lose access at once), or null. */
export async function currentUser(req) {
  const m = /(?:^|;\s*)bi_session=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig) return null;
  const good = sign(payload);
  const a = Buffer.from(sig), b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let p; try { p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { return null; }
  if (!p.exp || p.exp < Date.now() / 1000) return null;
  const data = await loadUsers();
  return data.users.find((x) => x.username === p.u) || null;
}
/** Guard for admin endpoints. Sends the error itself and returns null when not allowed. */
export async function requireUser(req, res, { admin = false } = {}) {
  const u = await currentUser(req);
  if (!u) { send(res, 401, { error: 'Sign in required' }); return null; }
  if (admin && u.role !== 'admin') { send(res, 403, { error: 'Administrators only' }); return null; }
  return u;
}
export function fail(res, e) {
  console.error(e);
  send(res, 500, { error: 'Something went wrong on the server. Please try again.' });
}
