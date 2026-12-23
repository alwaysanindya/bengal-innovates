// Outgoing email: verification codes and the confirmation sent after an application.
// Any SMTP mailbox works. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM.
// On the local dev server (MAIL_MODE=file) emails are written to .data/outbox instead of being sent.
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';

const fileMode = () => process.env.MAIL_MODE === 'file' && !process.env.SMTP_HOST;
export const mailReady = () => !!process.env.SMTP_HOST || fileMode();

let transport;
async function smtp() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    });
  }
  return transport;
}

export async function sendMail({ to, subject, text, html }) {
  if (fileMode()) {
    const dir = path.resolve('.data', 'outbox'); fs.mkdirSync(dir, { recursive: true });
    const name = `${Date.now()}-${subject.replace(/[^a-z0-9]+/gi, '-').slice(0, 50)}.html`;
    fs.writeFileSync(path.join(dir, name), `<!-- To: ${to} | Subject: ${subject} -->\n${html}`);
    console.log(`\n  [email not sent: local mode]  To: ${to}\n  Subject: ${subject}\n  ${text.split('\n').slice(0, 6).join('\n  ')}\n  Saved as .data/outbox/${name}\n`);
    return;
  }
  if (!process.env.SMTP_HOST) throw new Error('Email is not configured (SMTP_HOST is not set)');
  const from = process.env.MAIL_FROM || process.env.SMTP_USER;
  await (await smtp()).sendMail({ from, to, subject, text, html, replyTo: process.env.MAIL_REPLY_TO || undefined });
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shell = (title, inner) => `<!doctype html><html><body style="margin:0;background:#E9EEF7;font-family:Arial,Helvetica,sans-serif;color:#0E1A3A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E9EEF7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#14275E;padding:22px 28px;color:#ffffff">
<div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#E3A51F;font-weight:bold">IIT Kharagpur Platinum Jubilee Initiative</div>
<div style="font-size:24px;font-weight:bold;margin-top:6px">Bengal <span style="color:#E3A51F">Innovates</span></div></td></tr>
<tr><td style="padding:26px 28px 8px"><h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>${inner}</td></tr>
<tr><td style="padding:18px 28px 24px;font-size:12px;line-height:1.6;color:#5C6887;border-top:1px solid #E2E8F3">Jyoti Chatterjee School of Digital Engineering, Applied AI and ML, IIT Kharagpur &middot; IIT Kharagpur Research Park, Kolkata &middot; In collaboration with the Government of West Bengal<br>This is an automated message.</td></tr>
</table></td></tr></table></body></html>`;

export function otpMail(code, minutes) {
  return {
    subject: 'Bengal Innovates: your verification code',
    text: `Your verification code is ${code}\n\nEnter this code on the application page to submit your Bengal Innovates application. It is valid for ${minutes} minutes.\n\nIf you did not start an application, you can ignore this email.`,
    html: shell('Your verification code', `<p style="font-size:15px;line-height:1.6;margin:0 0 16px">Enter this code on the application page to submit your Bengal Innovates application.</p>
<div style="font-size:34px;letter-spacing:10px;font-weight:bold;background:#E9EFFE;color:#1F4BD8;border-radius:12px;padding:16px 20px;text-align:center">${esc(code)}</div>
<p style="font-size:14px;line-height:1.6;color:#5C6887;margin:16px 0 18px">The code is valid for ${minutes} minutes. If you did not start an application, you can ignore this email.</p>`),
  };
}

export function confirmationMail(a) {
  const isA = a.track.startsWith('Track A');
  const when = new Date(a.submittedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'long', timeStyle: 'short' }) + ' IST';
  const members = a.members.map((m) => `${m.name}${m.role ? ', ' + m.role : ''} (${m.time})`).join('\n');
  const sections = [
    ['Venture', [['Startup or MSME name', a.startupName], ['Category of entity', a.entity], ['CIN, LLPIN or Udyam number', a.cin], ['Date of incorporation', a.incDate],
      ['Resident of West Bengal in the team', a.wb], ['Track', a.track], ['AI stack layer', isA ? a.layer : ''], ['Challenge statement', isA ? '' : a.challenge],
      ['Stage of work', a.stage], ['Current location', a.city], ['Website or repository', a.website]]],
    ['Team', [['Lead applicant', a.leadName], ['Email', a.leadEmail], ['Phone number', a.leadPhone], ['LinkedIn profile', a.leadLinkedin], ['Core team', members],
      ['Member from IIT Kharagpur', a.iit], ['Other institution', a.otherInst]]],
    ['Kolkata and pitch deck', [['Willing to relocate', a.reloc], ['Seats needed at the Research Park', a.seats],
      ['Pitch deck', a.deck ? `${a.deck.name} (${(a.deck.size / 1048576).toFixed(1)} MB)` : ''], ['Heard through', a.heard], ['Declaration', 'Confirmed']]],
  ].map(([title, rows]) => [title, rows.filter(([, v]) => v)]);
  const text = [`Dear ${a.leadName},`, '', `Thank you. Your application to Bengal Innovates has been received.`, '', `Reference number: ${a.ref}`, `Submitted: ${when}`, '',
    ...sections.flatMap(([title, rows]) => [title.toUpperCase(), ...rows.map(([k, v]) => `${k}: ${String(v).replace(/\n/g, '; ')}`), '']),
    'Please keep this reference number for any correspondence.'].join('\n');
  const html = shell('Application received', `<p style="font-size:15px;line-height:1.6;margin:0 0 16px">Dear ${esc(a.leadName)},<br>Thank you. Your application to Bengal Innovates has been received. A copy of your answers is below.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E9EFFE;border-radius:12px"><tr><td style="padding:14px 18px">
<div style="font-size:12px;color:#5C6887;font-weight:bold">Reference number</div><div style="font-size:26px;font-weight:bold;color:#1F4BD8;letter-spacing:1px">${esc(a.ref)}</div>
<div style="font-size:13px;color:#5C6887;margin-top:4px">Submitted ${esc(when)}</div></td></tr></table>
${sections.map(([title, rows]) => `<h2 style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#5C6887;margin:24px 0 6px">${esc(title)}</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.5">${rows.map(([k, v]) => `<tr><td width="42%" valign="top" style="padding:7px 10px 7px 0;color:#5C6887;border-top:1px solid #E2E8F3">${esc(k)}</td><td valign="top" style="padding:7px 0;border-top:1px solid #E2E8F3;font-weight:bold">${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('')}</table>`).join('')}
<p style="font-size:14px;line-height:1.6;color:#5C6887;margin:22px 0 18px">Please keep this reference number for any correspondence.</p>`);
  return { subject: `Bengal Innovates: application received (${a.ref})`, text, html };
}

/** The shortlist email. The team writes the subject and message; {name}, {startup}, {track} and {ref} are filled in per applicant. */
export function shortlistMail(a, subject, message) {
  const isA = a.track.startsWith('Track A');
  const fill = (s) => s.replace(/\{(name|startup|track|ref)\}/g, (_, k) => ({ name: a.leadName, startup: a.startupName, track: isA ? 'Track A' : 'Track B', ref: a.ref }[k]));
  const text = fill(message);
  const html = shell('Bengal Innovates: shortlist update', `${text.split(/\n{2,}/).map((p) => `<p style="font-size:15px;line-height:1.6;margin:0 0 14px">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E9EFFE;border-radius:12px;margin:6px 0 18px"><tr><td style="padding:12px 18px">
<div style="font-size:12px;color:#5C6887;font-weight:bold">Reference number</div><div style="font-size:22px;font-weight:bold;color:#1F4BD8;letter-spacing:1px">${esc(a.ref)}</div></td></tr></table>`);
  return { subject: fill(subject).replace(/[\r\n]+/g, ' ').slice(0, 200), text, html };
}
