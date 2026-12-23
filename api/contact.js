import crypto from 'node:crypto';
import { send, body, sameOrigin, str, writeJson, fail } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'Forbidden' });
  try {
    const b = body(req);
    if (str(b.company_url)) return send(res, 200, { ok: true });
    const m = { name: str(b.name, 120), email: str(b.email, 160).toLowerCase(), message: str(b.message, 3000), lang: ['en', 'bn', 'hi'].includes(b.lang) ? b.lang : 'en' };
    if (!m.name || !m.message || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m.email)) return send(res, 400, { error: 'incomplete' });
    m.id = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    m.sentAt = new Date().toISOString();
    m.handled = false;
    await writeJson(`messages/${m.id}.json`, m, { overwrite: false });
    return send(res, 200, { ok: true });
  } catch (e) { fail(res, e); }
}
