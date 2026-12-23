// Excel / CSV export of applications for signed-in admins and reviewers.
import writeXlsxFile from 'write-excel-file/node';
import { send, requireUser, readAll, fail } from './_lib.js';
import { logAction } from './_log.js';

const COLS = [
  ['Reference', (a) => a.ref, 16], ['Submitted (IST)', (a) => ist(a.submittedAt), 20], ['Status', (a) => a.status, 14],
  ['Shortlisted', (a) => (a.shortlisted ? 'Yes' : 'No'), 12], ['Shortlist email sent (IST)', (a) => { const m = a.shortlistMails || []; return m.length ? ist(m[m.length - 1].sentAt) : ''; }, 24],
  ['Startup or MSME', (a) => a.startupName, 28], ['Entity', (a) => a.entity, 20], ['CIN / LLPIN / Udyam', (a) => a.cin, 24], ['Incorporated on', (a) => a.incDate, 14],
  ['WB resident in team', (a) => a.wb, 12], ['Track', (a) => a.track, 30], ['AI stack layer', (a) => a.layer, 20], ['Challenge statement', (a) => a.challenge, 40],
  ['Stage', (a) => a.stage, 20], ['Location', (a) => a.city, 22], ['Website', (a) => a.website, 28],
  ['Lead applicant', (a) => a.leadName, 24], ['Email', (a) => a.leadEmail, 28], ['Phone', (a) => a.leadPhone, 18], ['LinkedIn', (a) => a.leadLinkedin, 28],
  ['Core team', (a) => (a.members || []).map((m) => `${m.name}${m.role ? ', ' + m.role : ''} (${m.time})`).join('; '), 44], ['Team size', (a) => String((a.members || []).length), 10],
  ['IIT Kharagpur member', (a) => a.iit, 20], ['Other institution', (a) => a.otherInst, 24],
  ['Willing to relocate', (a) => a.reloc, 20], ['Seats needed', (a) => a.seats, 12],
  ['Pitch deck file', (a) => (a.deck ? a.deck.name : ''), 30], ['Deck size (MB)', (a) => (a.deck ? (a.deck.size / 1048576).toFixed(1) : ''), 12],
  ['Heard through', (a) => a.heard, 24], ['Form language', (a) => ({ en: 'English', bn: 'Bengali', hi: 'Hindi' }[a.lang] || ''), 14], ['Reviewer notes', (a) => a.notes, 40],
];
function ist(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
}
// Stop spreadsheet apps treating applicant text as a formula.
const safe = (v) => { const s = v == null ? '' : String(v); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; };

export default async function handler(req, res) {
  try {
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
    const user = await requireUser(req, res); if (!user) return;
    let items = (await readAll('applications/')).sort((x, y) => (x.submittedAt < y.submittedAt ? 1 : -1));
    const { track, status, format } = req.query;
    if (track === 'A' || track === 'B') items = items.filter((a) => (a.track || '').startsWith('Track ' + track));
    if (status) items = items.filter((a) => a.status === status);
    if (req.query.shortlisted) items = items.filter((a) => a.shortlisted);
    await logAction(user, 'Exported applications', `${items.length} rows`, [format === 'csv' ? 'CSV' : 'Excel', track && 'Track ' + track, status, req.query.shortlisted && 'shortlisted only'].filter(Boolean).join(', '));
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Cache-Control', 'private, no-store');

    if (format === 'csv') {
      const q = (v) => '"' + safe(v).replace(/"/g, '""') + '"';
      const csv = '﻿' + [COLS.map((c) => q(c[0])).join(','), ...items.map((a) => COLS.map((c) => q(c[1](a))).join(','))].join('\r\n');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="bengal-innovates-applications-${stamp}.csv"`);
      return res.end(csv);
    }
    const head = COLS.map((c) => ({ value: c[0], fontWeight: 'bold', backgroundColor: '#14275E', textColor: '#FFFFFF' }));
    const rows = items.map((a) => COLS.map((c) => ({ value: safe(c[1](a)), type: String, wrap: true, alignVertical: 'top' })));
    const buf = await writeXlsxFile([head, ...rows], { columns: COLS.map((c) => ({ width: c[2] })), sheet: 'Applications', stickyRowsCount: 1 }).toBuffer();
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="bengal-innovates-applications-${stamp}.xlsx"`);
    return res.end(buf);
  } catch (e) { fail(res, e); }
}
