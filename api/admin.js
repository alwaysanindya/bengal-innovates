import { send, body, sameOrigin, str, requireUser, readAll, listAll, readJson, writeJson, removeBlob, loadUsers, saveUsers, publicUser, hashPassword, STATUSES, fail } from './_lib.js';
import { logAction } from './_log.js';
import { sendMail, shortlistMail, mailReady } from './_mail.js';

const REF = /^BI-2027-[A-Z0-9]{6}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const pub = (u) => ({ ...publicUser(u), email: u.email || '' });   // the email is where a password reset code goes
const MSG = /^\d{10,16}-[a-f0-9]{8}$/;
// Access levels. admin: everything. editor: everything except deleting and managing accounts. reviewer: view only.
const ROLES = ['admin', 'editor', 'reviewer'];
const ROLE_NAME = { admin: 'Full access', editor: 'Edit, no delete', reviewer: 'View only' };

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const user = await requireUser(req, res); if (!user) return;
      const what = req.query.what;
      if (what === 'applications') {
        const items = (await readAll('applications/')).sort((x, y) => (x.submittedAt < y.submittedAt ? 1 : -1));
        return send(res, 200, { items, statuses: STATUSES });
      }
      if (what === 'messages') {
        const items = (await readAll('messages/')).sort((x, y) => (x.sentAt < y.sentAt ? 1 : -1));
        return send(res, 200, { items });
      }
      if (what === 'users') {
        if (user.role !== 'admin') return send(res, 403, { error: 'Administrators only' });
        return send(res, 200, { items: (await loadUsers()).users.map(pub) });
      }
      if (what === 'log') {
        if (user.role !== 'admin') return send(res, 403, { error: 'Administrators only' });
        const names = (await listAll('logs/')).map((x) => x.pathname).sort().slice(-500).reverse();   // newest 500
        const items = [];
        for (let i = 0; i < names.length; i += 25) items.push(...(await Promise.all(names.slice(i, i + 25).map((n) => readJson(n).catch(() => null)))).filter(Boolean));
        return send(res, 200, { items });
      }
      return send(res, 400, { error: 'Unknown request' });
    }

    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
    if (!sameOrigin(req)) return send(res, 403, { error: 'Forbidden' });
    const user = await requireUser(req, res); if (!user) return;
    if (user.role !== 'admin' && user.role !== 'editor') return send(res, 403, { error: 'Your account is view only.' });
    const b = body(req);
    const adminOnly = b.action === 'delete' || String(b.action || '').startsWith('user');
    if (adminOnly && user.role !== 'admin') return send(res, 403, { error: 'Only accounts with full access can do this.' });

    if (b.action === 'update') {
      if (!REF.test(b.ref || '')) return send(res, 400, { error: 'Bad reference' });
      const path = `applications/${b.ref}.json`;
      const a = await readJson(path);
      if (!a) return send(res, 404, { error: 'Application not found' });
      const was = { status: a.status, notes: a.notes || '', shortlisted: !!a.shortlisted }, what = `${a.ref} ${a.startupName}`;
      const mark = (on) => {
        if (!!a.shortlisted === on) return;
        a.shortlisted = on;
        if (on) { a.shortlistedAt = new Date().toISOString(); a.shortlistedBy = user.username; } else { delete a.shortlistedAt; delete a.shortlistedBy; }
      };
      if (b.status !== undefined) {
        if (!STATUSES.includes(b.status)) return send(res, 400, { error: 'Bad status' });
        a.status = b.status;
        if (b.status === 'Shortlisted') mark(true);   // the status and the shortlist stay in step
      }
      if (typeof b.shortlisted === 'boolean') {
        mark(b.shortlisted);
        if (b.shortlisted && ['New', 'Under review'].includes(a.status)) a.status = 'Shortlisted';
        if (!b.shortlisted && a.status === 'Shortlisted') a.status = 'Under review';
      }
      if (b.notes !== undefined) a.notes = str(b.notes, 4000);
      a.updatedAt = new Date().toISOString(); a.updatedBy = user.username;
      await writeJson(path, a);
      if (was.shortlisted !== !!a.shortlisted) await logAction(user, a.shortlisted ? 'Added to shortlist' : 'Removed from shortlist', what);
      if (was.status !== a.status) await logAction(user, 'Changed status', what, `${was.status} → ${a.status}`);
      if (was.notes !== (a.notes || '')) await logAction(user, 'Edited reviewer notes', what);
      return send(res, 200, { item: a });
    }
    if (b.action === 'shortlistMail') {
      // Sent only when an administrator presses the button; never automatically.
      const refs = [...new Set(Array.isArray(b.refs) ? b.refs : [])].filter((r) => REF.test(r)).slice(0, 10);
      const subject = str(b.subject, 200), message = String(b.message || '').replace(/\r/g, '').trim().slice(0, 5000);
      if (!refs.length) return send(res, 400, { error: 'Choose at least one applicant.' });
      if (!subject || message.length < 20) return send(res, 400, { error: 'Write a subject and a message.' });
      if (!mailReady()) return send(res, 503, { error: 'Email is not set up on this site.' });
      const results = [];
      for (const ref of refs) {
        const path = `applications/${ref}.json`;
        const a = await readJson(path);
        if (!a) { results.push({ ref, ok: false, error: 'Not found' }); continue; }
        if (!a.shortlisted) { results.push({ ref, ok: false, error: 'Not on the shortlist' }); continue; }
        try {
          await sendMail({ to: a.leadEmail, ...shortlistMail(a, subject, message) });
          a.shortlistMails = [...(a.shortlistMails || []), { sentAt: new Date().toISOString(), by: user.username, subject }].slice(-20);
          await writeJson(path, a);
          results.push({ ref, ok: true, item: a });
          await logAction(user, 'Sent shortlist email', `${a.ref} ${a.startupName}`, `to ${a.leadEmail}`);
        } catch (e) { console.error(e); results.push({ ref, ok: false, error: 'The email could not be sent' }); }
      }
      return send(res, 200, { results });
    }
    if (b.action === 'delete') {
      if (!REF.test(b.ref || '')) return send(res, 400, { error: 'Bad reference' });
      const path = `applications/${b.ref}.json`;
      const a = await readJson(path);
      if (!a) return send(res, 404, { error: 'Application not found' });
      if (a.deck && a.deck.pathname) await removeBlob(a.deck.pathname).catch(() => {});
      await removeBlob(path);
      await logAction(user, 'Deleted application', `${a.ref} ${a.startupName}`, `lead ${a.leadName} <${a.leadEmail}>`);
      return send(res, 200, { ok: true });
    }
    if (b.action === 'messageHandled') {
      if (!MSG.test(b.id || '')) return send(res, 400, { error: 'Bad id' });
      const path = `messages/${b.id}.json`;
      const m = await readJson(path);
      if (!m) return send(res, 404, { error: 'Message not found' });
      m.handled = !!b.handled; await writeJson(path, m);
      await logAction(user, m.handled ? 'Marked helpdesk message handled' : 'Reopened helpdesk message', `from ${m.name} <${m.email}>`);
      return send(res, 200, { item: m });
    }
    if (['userAdd', 'userReset', 'userRemove', 'userRole', 'userEmail'].includes(b.action)) {
      const data = await loadUsers();
      const username = str(b.username, 60).toLowerCase();
      const existing = data.users.find((x) => x.username === username);
      const email = str(b.email, 160).toLowerCase();
      if (b.action === 'userAdd' || b.action === 'userEmail') {
        if (!EMAIL.test(email)) return send(res, 400, { error: 'Enter a valid email address.' });
        if (data.users.some((x) => x.email === email && x.username !== username)) return send(res, 400, { error: 'Another account already uses that email address.' });
      }
      if (b.action === 'userAdd') {
        if (!/^[a-z0-9._@-]{3,60}$/.test(username)) return send(res, 400, { error: 'Username: 3 to 60 letters, digits, dot, dash, underscore or @.' });
        if (existing) return send(res, 400, { error: 'That username is already in use.' });
        if (!ROLES.includes(b.role)) return send(res, 400, { error: 'Choose an access level.' });
        if (String(b.password || '').length < 10) return send(res, 400, { error: 'The password needs at least 10 characters.' });
        data.users.push({ username, name: str(b.name, 120) || username, email, role: b.role, ...hashPassword(String(b.password)), createdAt: new Date().toISOString(), failed: 0, lockedUntil: 0 });
        await logAction(user, 'Added account', username, `${ROLE_NAME[b.role]} · ${email}`);
      } else if (!existing) {
        return send(res, 404, { error: 'User not found' });
      } else if (b.action === 'userEmail') {
        existing.email = email;
        await logAction(user, 'Changed account email', username, email);
      } else if (b.action === 'userRole') {
        if (!ROLES.includes(b.role)) return send(res, 400, { error: 'Choose an access level.' });
        if (existing.username === user.username) return send(res, 400, { error: 'You cannot change your own access.' });
        if (existing.role === 'admin' && b.role !== 'admin' && data.users.filter((x) => x.role === 'admin').length < 2) return send(res, 400, { error: 'At least one account must keep full access.' });
        await logAction(user, 'Changed account access', username, `${ROLE_NAME[existing.role]} → ${ROLE_NAME[b.role]}`);
        existing.role = b.role;
      } else if (b.action === 'userReset') {
        if (String(b.password || '').length < 10) return send(res, 400, { error: 'The password needs at least 10 characters.' });
        Object.assign(existing, hashPassword(String(b.password)), { failed: 0, lockedUntil: 0 });
        await logAction(user, 'Reset account password', username);
      } else {
        if (existing.username === user.username) return send(res, 400, { error: 'You cannot remove your own account.' });
        if (existing.role === 'admin' && data.users.filter((x) => x.role === 'admin').length < 2) return send(res, 400, { error: 'At least one account must keep full access.' });
        data.users = data.users.filter((x) => x.username !== username);
        await logAction(user, 'Removed account', username, ROLE_NAME[existing.role]);
      }
      await saveUsers(data);
      return send(res, 200, { items: data.users.map(pub) });
    }
    return send(res, 400, { error: 'Unknown action' });
  } catch (e) { fail(res, e); }
}
