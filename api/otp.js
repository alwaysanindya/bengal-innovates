// Sends a verification code to the lead applicant's email before the application is submitted.
import { send, body, sameOrigin, str, fail } from './_lib.js';
import { issueOtp, OTP_MINUTES } from './_otp.js';
import { sendMail, otpMail, mailReady } from './_mail.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'Forbidden' });
  try {
    const b = body(req);
    if (str(b.company_url)) return send(res, 200, { ok: true, resend: 45 }); // honeypot: bots only
    const email = str(b.email, 160).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return send(res, 400, { error: 'email' });
    if (!mailReady()) { console.error('Email is not configured: set SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_FROM'); return send(res, 503, { error: 'mail' }); }
    const r = await issueOtp(email);
    if (r.error) return send(res, 429, r);
    try { await sendMail({ to: email, ...otpMail(r.code, OTP_MINUTES) }); }
    catch (e) { console.error(e); return send(res, 502, { error: 'mail' }); }
    send(res, 200, { ok: true, resend: r.resend, minutes: OTP_MINUTES });
  } catch (e) { fail(res, e); }
}
