import crypto from 'node:crypto';
import { send, body, sameOrigin, str, writeJson, headBlob, MAX_DECK_BYTES, fail } from './_lib.js';
import { checkOtp, clearOtp } from './_otp.js';
import { sendMail, confirmationMail } from './_mail.js';

const ENTITY = ['Private Limited', 'LLP', 'Partnership', 'Proprietorship', 'Not yet incorporated'];
// Track B was removed on 23 Dec 2026, so only Track A is accepted.
const TRACK = ['Track A: IIT Kharagpur deep-tech'];
// Last date to apply: 31 January 2027, end of day in India.
const CLOSES = Date.parse('2027-01-31T23:59:59+05:30');
const LAYER = ['AI applications', 'AI models', 'AI infrastructure', 'AI chips and EDA', 'MedTech', 'AI-based medical imaging platforms'];
const STAGE = ['Idea with early work', 'Proof of concept', 'Working prototype', 'Pilot with users', 'Early revenue'];
const IIT = ['Yes, student', 'Yes, alumnus', 'Yes, faculty or staff', 'No'];
const RELOC = ['Yes', 'Yes, part of the team', 'Not sure yet'];
const SEATS = ['1', '2', '3', 'More than 3'];
const pick = (v, list) => (list.includes(v) ? v : '');
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newRef = () => 'BI-2027-' + Array.from(crypto.randomBytes(6), (b) => ALPHA[b % ALPHA.length]).join('');

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'Forbidden' });
  try {
    const b = body(req);
    if (str(b.company_url)) return send(res, 200, { ref: newRef() }); // honeypot: bots only

    const a = {
      startupName: str(b.startupName, 160),
      entity: pick(b.entity, ENTITY),
      cin: str(b.cin, 40),
      incDate: /^\d{4}-\d{2}-\d{2}$/.test(b.incDate || '') ? b.incDate : '',
      wb: pick(b.wb, ['Yes', 'No']),
      track: pick(b.track, TRACK),
      layer: pick(b.layer, LAYER),
      challenge: str(b.challenge, 600),
      stage: pick(b.stage, STAGE),
      city: str(b.city, 120),
      website: str(b.website, 300),
      leadName: str(b.leadName, 120),
      leadEmail: str(b.leadEmail, 160).toLowerCase(),
      leadPhone: str(b.leadPhone, 30),
      leadLinkedin: str(b.leadLinkedin, 300),
      members: (Array.isArray(b.members) ? b.members : []).slice(0, 20)
        .map((m) => ({ name: str(m && m.name, 120), role: str(m && m.role, 80), time: pick(m && m.time, ['Full time', 'Part time']) || 'Full time' }))
        .filter((m) => m.name),
      iit: pick(b.iit, IIT),
      otherInst: str(b.otherInst, 160),
      reloc: pick(b.reloc, RELOC),
      seats: pick(b.seats, SEATS),
      heard: str(b.heard, 200),
      declaration: b.declaration === true,
      lang: pick(b.lang, ['en', 'bn', 'hi']) || 'en',
    };
    if (a.entity === 'Not yet incorporated') { a.cin = ''; a.incDate = ''; }
    const isA = a.track.startsWith('Track A');
    if (isA) a.challenge = ''; else a.layer = '';
    if (!a.reloc.startsWith('Yes')) a.seats = '';

    const missing = [];
    for (const k of ['startupName', 'entity', 'wb', 'track', 'stage', 'city', 'leadName', 'leadEmail', 'leadPhone', 'reloc']) if (!a[k]) missing.push(k);
    if (a.track && isA && !a.layer) missing.push('layer');
    if (a.track && !isA && !a.challenge) missing.push('challenge');
    if (a.leadEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a.leadEmail)) missing.push('leadEmail');
    if (a.leadPhone && !/^[+\d][\d\s\-()]{6,}$/.test(a.leadPhone)) missing.push('leadPhone');
    if (!a.declaration) missing.push('declaration');
    if (missing.length) return send(res, 400, { error: 'incomplete', fields: [...new Set(missing)] });

    if (Date.now() > CLOSES) return send(res, 400, { error: 'closed' });

    // The deck must already be in private storage, in our folder, and within the size limit.
    const d = b.deck || {};
    const path = str(d.pathname, 300);
    if (!/^decks\/[a-z0-9]{16,40}\/[^\/\\]+\.pdf$/i.test(path)) return send(res, 400, { error: 'incomplete', fields: ['deck'] });
    let meta;
    try { meta = await headBlob(path); } catch { return send(res, 400, { error: 'incomplete', fields: ['deck'] }); }
    if (meta.size > MAX_DECK_BYTES) return send(res, 400, { error: 'incomplete', fields: ['deck'] });
    a.deck = { pathname: meta.pathname, name: str(d.name, 160) || meta.pathname.split('/').pop(), size: meta.size, contentType: meta.contentType };

    // The lead applicant's email must be verified with the code we sent to it.
    const otp = await checkOtp(a.leadEmail, str(b.otp, 12).replace(/\D/g, ''));
    if (otp !== 'ok') return send(res, 400, { error: 'otp', reason: otp });
    a.emailVerified = true;

    a.status = 'New';
    a.notes = '';
    a.submittedAt = new Date().toISOString();

    for (let i = 0; i < 5; i++) {
      a.ref = newRef();
      try { await writeJson(`applications/${a.ref}.json`, a, { overwrite: false }); break; }
      catch (e) { if (i === 4) throw e; }
    }
    await clearOtp(a.leadEmail).catch(() => {});
    // The application is saved at this point; a failed email must not lose it.
    let mailed = true;
    try { await sendMail({ to: a.leadEmail, ...confirmationMail(a) }); } catch (e) { console.error(e); mailed = false; }
    send(res, 200, { ref: a.ref, mailed, submittedAt: a.submittedAt });
  } catch (e) { fail(res, e); }
}
