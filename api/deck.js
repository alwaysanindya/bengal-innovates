// Streams a pitch deck to a signed-in admin or reviewer.
import { Readable } from 'node:stream';
import { send, requireUser, readJson, getBlob, fail } from './_lib.js';
import { logAction } from './_log.js';

export default async function handler(req, res) {
  try {
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
    const user = await requireUser(req, res); if (!user) return;
    const ref = String(req.query.ref || '');
    if (!/^BI-2027-[A-Z0-9]{6}$/.test(ref)) return send(res, 400, { error: 'Bad reference' });
    const a = await readJson(`applications/${ref}.json`);
    if (!a || !a.deck) return send(res, 404, { error: 'Deck not found' });
    const r = await getBlob(a.deck.pathname);
    if (!r || r.statusCode !== 200) return send(res, 404, { error: 'Deck not found' });
    await logAction(user, 'Downloaded pitch deck', `${a.ref} ${a.startupName}`);
    const ext = (a.deck.pathname.match(/\.(pdf|pptx?)$/i) || ['', 'pdf'])[1].toLowerCase();
    const safe = (a.startupName || 'deck').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60) || 'deck';
    const filename = `${ref} ${safe}.${ext}`;
    res.statusCode = 200;
    res.setHeader('Content-Type', r.blob.contentType || 'application/octet-stream');
    res.setHeader('Content-Length', String(r.blob.size));
    res.setHeader('Content-Disposition', `attachment; filename="${ref}.${ext}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.setHeader('Cache-Control', 'private, no-store');
    Readable.fromWeb(r.stream).pipe(res);
  } catch (e) { fail(res, e); }
}
