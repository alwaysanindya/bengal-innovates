import { send, body, sameOrigin, str, login, setSession, clearSession, currentUser, publicUser, loadUsers, saveUsers, hashPassword, verifyPassword, fail } from './_lib.js';
import { issueOtp, checkOtp, clearOtp, OTP_MINUTES } from './_otp.js';
import { sendMail, mailReady } from './_mail.js';
import { logAction } from './_log.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const pub = (u) => ({ ...publicUser(u), email: u.email || '' });
const resetKey = (u) => `reset:${u.username}`;   // kept apart from the codes sent to applicants
const findUser = (data, id) => data.users.find((x) => x.username === id) || data.users.find((x) => x.email && x.email === id);

function resetMail(u, code) {
  const text = `Hello ${u.name},\n\nYour code to reset the Bengal Innovates team console password is ${code}\n\nIt is valid for ${OTP_MINUTES} minutes. Username: ${u.username}\n\nIf you did not ask for this, you can ignore this email; your password stays the same.`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#0E1A3A;max-width:520px;margin:0 auto;padding:24px">
<div style="font-size:20px;font-weight:bold;margin-bottom:14px">Bengal Innovates team console</div>
<p style="font-size:15px;line-height:1.6;margin:0 0 14px">Hello ${u.name.replace(/[&<>"]/g, '')},<br>Use this code to set a new password for the account <b>${u.username}</b>.</p>
<div style="font-size:32px;letter-spacing:10px;font-weight:bold;background:#E9EFFE;color:#1F4BD8;border-radius:12px;padding:16px 20px;text-align:center">${code}</div>
<p style="font-size:14px;line-height:1.6;color:#5C6887;margin:16px 0 0">The code is valid for ${OTP_MINUTES} minutes. If you did not ask for this, you can ignore this email; your password stays the same.</p></div>`;
  return { subject: 'Bengal Innovates team console: password reset code', text, html };
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const u = await currentUser(req);
      return send(res, 200, { user: u ? pub(u) : null });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
    if (!sameOrigin(req)) return send(res, 403, { error: 'Forbidden' });
    const b = body(req);

    if (b.action === 'login') {
      const r = await login(b.username, b.password);
      if (r.error === 'locked') return send(res, 429, { error: 'Too many wrong attempts. This account is locked for 15 minutes.' });
      if (r.error) return send(res, 401, { error: 'Wrong username or password.' });
      setSession(res, r.user);
      await logAction(r.user, 'Signed in');
      return send(res, 200, { user: pub(r.user) });
    }
    if (b.action === 'logout') { clearSession(res); return send(res, 200, { ok: true }); }
    if (b.action === 'password') {
      const u = await currentUser(req);
      if (!u) return send(res, 401, { error: 'Sign in required' });
      const next = String(b.next || '');
      if (!verifyPassword(String(b.current || ''), u)) return send(res, 400, { error: 'Your current password is not correct.' });
      if (next.length < 10) return send(res, 400, { error: 'The new password needs at least 10 characters.' });
      const data = await loadUsers();
      const me = data.users.find((x) => x.username === u.username);
      Object.assign(me, hashPassword(next));
      await saveUsers(data);
      await logAction(u, 'Changed own password');
      return send(res, 200, { ok: true });
    }
    // The address a reset code is sent to. Changing it needs the current password.
    if (b.action === 'email') {
      const u = await currentUser(req);
      if (!u) return send(res, 401, { error: 'Sign in required' });
      const email = str(b.email, 160).toLowerCase();
      if (!verifyPassword(String(b.current || ''), u)) return send(res, 400, { error: 'Your current password is not correct.' });
      if (!EMAIL.test(email)) return send(res, 400, { error: 'Enter a valid email address.' });
      const data = await loadUsers();
      if (data.users.some((x) => x.email === email && x.username !== u.username)) return send(res, 400, { error: 'Another account already uses that email address.' });
      const me = data.users.find((x) => x.username === u.username);
      me.email = email;
      await saveUsers(data);
      await logAction(u, 'Changed own email', '', email);
      return send(res, 200, { user: pub(me) });
    }
    // Forgot password, step 1: email a code. The answer is the same whether or not the account exists.
    if (b.action === 'forgot') {
      const id = str(b.id, 160).toLowerCase();
      if (id.length < 3) return send(res, 400, { error: 'Enter your username or email address.' });
      if (!mailReady()) return send(res, 503, { error: 'Email is not set up on this site. Ask an administrator to reset your password.' });
      const u = findUser(await loadUsers(), id);
      if (u && u.email) {
        const r = await issueOtp(resetKey(u));
        if (r.code) { try { await sendMail({ to: u.email, ...resetMail(u, r.code) }); } catch (e) { console.error(e); } }
      }
      return send(res, 200, { ok: true });
    }
    // Forgot password, step 2: the code plus a new password.
    if (b.action === 'reset') {
      const id = str(b.id, 160).toLowerCase(), next = String(b.password || '');
      if (next.length < 10) return send(res, 400, { error: 'The new password needs at least 10 characters.' });
      const data = await loadUsers();
      const u = findUser(data, id);
      const v = u && u.email ? await checkOtp(resetKey(u), str(b.code, 12).replace(/\D/g, '')) : 'wrong';
      if (v !== 'ok') return send(res, 400, { error: v === 'expired' ? 'This code has expired. Ask for a new one.' : v === 'locked' ? 'Too many wrong attempts. Ask for a new code.' : 'That code is not correct.' });
      Object.assign(u, hashPassword(next), { failed: 0, lockedUntil: 0 });
      await saveUsers(data);
      await clearOtp(resetKey(u)).catch(() => {});
      await logAction(u, 'Reset own password with an email code');
      return send(res, 200, { ok: true });
    }
    return send(res, 400, { error: 'Unknown action' });
  } catch (e) { fail(res, e); }
}
