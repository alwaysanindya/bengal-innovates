const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
const api = async (url, body) => {
  const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'bi' }, body: JSON.stringify(body) } : { headers: { 'X-Requested-With': 'bi' } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && me) { me = null; showLogin(); }
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
};
const when = (iso) => (iso ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '');
const toast = (text) => { const t = el('div', { className: 'toast', textContent: text }); document.body.append(t); setTimeout(() => t.remove(), 2400); };
const say = (node, text, kind = 'bad') => { node.hidden = !text; node.className = 'note ' + kind; node.textContent = text || ''; };

let me = null, apps = [], msgs = [], statuses = [];
const isAdmin = () => me && me.role === 'admin';
const canEdit = () => me && (me.role === 'admin' || me.role === 'editor');   // editors do everything except delete and accounts
const ROLE = { admin: 'Full access', editor: 'Edit, no delete', reviewer: 'View only' };

/* ---------- session ---------- */
function showLogin() { $('appView').hidden = true; $('loginView').hidden = false; $('loginForm').hidden = false; $('resetForm').hidden = true; $('drawer').hidden = true; $('lu').focus(); }
async function enter(user) {
  me = user; $('loginView').hidden = true; $('appView').hidden = false;
  $('whoName').textContent = user.name; $('whoRole').textContent = ROLE[user.role] || user.role; $('whoRole').className = 'role ' + user.role;
  $('tabUsers').hidden = !isAdmin(); $('tabLog').hidden = !isAdmin(); showMyEmail();
  tab('apps'); await load();
  if (!user.email) toast('Add your email under My account so you can reset a forgotten password');
}
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault(); say($('loginNote')); $('loginBtn').disabled = true;
  try { const j = await api('/api/auth', { action: 'login', username: $('lu').value, password: $('lp').value }); $('lp').value = ''; await enter(j.user); }
  catch (err) { say($('loginNote'), err.message); }
  $('loginBtn').disabled = false;
});
/* ---------- forgot password: a code is emailed to the address on the account ---------- */
let resetStep = 1;
function resetView(step) {
  resetStep = step; $('reset1').hidden = step !== 1; $('reset2').hidden = step !== 2; say($('resetNote'));
  $('resetBtn').textContent = step === 1 ? 'Send code' : 'Set new password';
}
$('forgotLink').addEventListener('click', () => { $('loginForm').hidden = true; $('resetForm').hidden = false; $('rId').value = $('lu').value; $('rCode').value = ''; $('rPass').value = ''; resetView(1); $('rId').focus(); });
$('resetBack').addEventListener('click', () => { if (resetStep === 2) { resetView(1); return; } showLogin(); });
$('resetForm').addEventListener('submit', async (e) => {
  e.preventDefault(); say($('resetNote')); $('resetBtn').disabled = true;
  try {
    if (resetStep === 1) { await api('/api/auth', { action: 'forgot', id: $('rId').value }); resetView(2); $('rCode').focus(); }
    else {
      await api('/api/auth', { action: 'reset', id: $('rId').value, code: $('rCode').value, password: $('rPass').value });
      $('lu').value = $('rId').value.includes('@') ? '' : $('rId').value; showLogin(); say($('loginNote'), 'Password changed. Sign in with your new password.', 'ok');
    }
  } catch (err) { say($('resetNote'), err.message); }
  $('resetBtn').disabled = false;
});
function showMyEmail() { $('myEmail').textContent = (me && me.email) || 'not set'; }
$('emailForm').addEventListener('submit', async (e) => {
  e.preventDefault(); say($('emNote'));
  try { const j = await api('/api/auth', { action: 'email', email: $('emNew').value, current: $('emCur').value }); me = j.user; e.target.reset(); showMyEmail(); say($('emNote'), 'Email saved.', 'ok'); }
  catch (err) { say($('emNote'), err.message); }
});
$('logout').addEventListener('click', async () => { await api('/api/auth', { action: 'logout' }).catch(() => {}); me = null; apps = []; msgs = []; showLogin(); });

/* ---------- tabs ---------- */
function tab(name) {
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  ['apps', 'short', 'msgs', 'users', 'log', 'me'].forEach((n) => { $('p-' + n).hidden = n !== name; });
  if (name === 'users' && isAdmin()) loadUsers();
  if (name === 'log' && isAdmin()) loadLog();
}
document.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) tab(b.dataset.tab); });

/* ---------- applications ---------- */
async function load() {
  try {
    const [a, m] = await Promise.all([api('/api/admin?what=applications'), api('/api/admin?what=messages')]);
    apps = a.items; statuses = a.statuses; msgs = m.items;
    const fs = $('fStatus'), keep = fs.value; fs.textContent = ''; fs.append(el('option', { value: '', textContent: 'All statuses' }), ...statuses.map((s) => el('option', { value: s, textContent: s }))); fs.value = keep;
    render(); renderMsgs();
  } catch (err) { if (me) toast(err.message); }
}
const trackOf = (a) => ((a.track || '').startsWith('Track A') ? 'A' : 'B');
function filtered() {
  const q = $('q').value.trim().toLowerCase(), tr = $('fTrack').value, st = $('fStatus').value;
  return apps.filter((a) => (!tr || trackOf(a) === tr) && (!st || a.status === st) && (!q || [a.ref, a.startupName, a.leadName, a.leadEmail, a.city, a.challenge, a.layer].join(' ').toLowerCase().includes(q)));
}
function render() {
  $('cApps').textContent = apps.length;
  const k = $('kpis'); k.textContent = '';
  const kpi = (n, label) => k.append(el('div', { className: 'kpi' }, el('b', { textContent: n }), el('span', { textContent: label })));
  kpi(apps.length, 'Applications'); kpi(apps.filter((a) => trackOf(a) === 'A').length, 'Track A'); kpi(apps.filter((a) => trackOf(a) === 'B').length, 'Track B');
  kpi(apps.filter((a) => a.wb === 'Yes').length, 'With a West Bengal resident'); kpi(apps.filter((a) => a.status === 'Shortlisted').length, 'Shortlisted'); kpi(apps.filter((a) => a.status === 'Selected').length, 'Selected');
  const list = filtered(), rows = $('rows'); rows.textContent = '';
  list.forEach((a) => {
    const tr = el('tr', { className: 'click', tabIndex: 0 },
      el('td', { className: 'ref', textContent: a.ref }), el('td', { textContent: when(a.submittedAt) }),
      el('td', {}, el('b', { textContent: a.startupName }), el('small', { textContent: a.entity })),
      el('td', {}, 'Track ' + trackOf(a), el('small', { textContent: a.layer || a.challenge || '' })),
      el('td', { textContent: a.stage }), el('td', {}, a.leadName, el('small', { textContent: a.leadEmail })), el('td', { textContent: a.city }),
      el('td', {}, el('span', { className: 'st s-' + a.status.split(' ')[0], textContent: a.status })),
      el('td', {}, shortSwitch(a)));
    tr.addEventListener('click', () => open(a.ref));
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(a.ref); });
    rows.append(tr);
  });
  $('noRows').hidden = list.length > 0; $('noRows').textContent = apps.length ? 'No applications match these filters.' : 'No applications have been submitted yet.';
  const qs = new URLSearchParams(); if ($('fTrack').value) qs.set('track', $('fTrack').value); if ($('fStatus').value) qs.set('status', $('fStatus').value);
  $('xlsx').href = '/api/export' + (qs.toString() ? '?' + qs : ''); qs.set('format', 'csv'); $('csv').href = '/api/export?' + qs;
  renderShort();
}

/* ---------- shortlist ---------- */
async function setShort(a, on) {
  try { const j = await api('/api/admin', { action: 'update', ref: a.ref, shortlisted: on }); Object.assign(a, j.item); if (!on) picked.delete(a.ref); toast(on ? 'Added to the shortlist' : 'Removed from the shortlist'); }
  catch (err) { toast(err.message); }
  render();
}
/** The on/off switch. View-only accounts see a plain Yes or a dash. */
function shortSwitch(a) {
  if (!canEdit()) return el('span', { className: a.shortlisted ? 'st s-Shortlisted' : 'hint', textContent: a.shortlisted ? 'Yes' : '–' });
  const box = el('input', { type: 'checkbox', checked: !!a.shortlisted });
  box.setAttribute('aria-label', 'Shortlist ' + a.startupName);
  const lab = el('label', { className: 'switch' }, box, el('i'));
  lab.addEventListener('click', (e) => e.stopPropagation());
  box.addEventListener('change', () => { box.disabled = true; setShort(a, box.checked); });
  return lab;
}
const picked = new Set();
const lastMail = (a) => (a.shortlistMails && a.shortlistMails.length ? a.shortlistMails[a.shortlistMails.length - 1] : null);
function renderShort() {
  const list = apps.filter((a) => a.shortlisted).sort((x, y) => ((x.shortlistedAt || '') < (y.shortlistedAt || '') ? 1 : -1));
  [...picked].forEach((r) => { if (!list.some((a) => a.ref === r)) picked.delete(r); });
  $('cShort').textContent = list.length;
  const mailed = list.filter(lastMail).length;
  $('shortInfo').textContent = list.length ? `${list.length} shortlisted · shortlist email sent to ${mailed}, not yet sent to ${list.length - mailed}` : '';
  $('shortAllCell').hidden = !canEdit(); $('mailSel').hidden = !canEdit();
  $('mailSel').disabled = !picked.size; $('mailSel').textContent = picked.size ? `Email selected (${picked.size})` : 'Email selected';
  $('shortAll').checked = list.length > 0 && picked.size === list.length;
  const rows = $('shortRows'); rows.textContent = ''; $('noShort').hidden = list.length > 0;
  list.forEach((a) => {
    const m = lastMail(a), tr = el('tr', { className: 'click', tabIndex: 0 });
    if (canEdit()) {
      const c = el('input', { type: 'checkbox', checked: picked.has(a.ref) }); c.setAttribute('aria-label', 'Select ' + a.startupName);
      c.addEventListener('click', (e) => e.stopPropagation());
      c.addEventListener('change', () => { if (c.checked) picked.add(a.ref); else picked.delete(a.ref); renderShort(); });
      tr.append(el('td', {}, c));
    }
    tr.append(el('td', { className: 'ref', textContent: a.ref }), el('td', {}, el('b', { textContent: a.startupName }), el('small', { textContent: a.city })),
      el('td', {}, 'Track ' + trackOf(a), el('small', { textContent: a.layer || a.challenge || '' })),
      el('td', {}, a.leadName, el('small', { textContent: a.leadEmail })),
      el('td', {}, when(a.shortlistedAt), el('small', { textContent: a.shortlistedBy ? 'by ' + a.shortlistedBy : '' })),
      el('td', {}, m ? el('span', { className: 'st s-Selected', textContent: 'Sent' }) : el('span', { className: 'st s-New', textContent: 'Not sent' }), el('small', { textContent: m ? `${when(m.sentAt)} by ${m.by}${a.shortlistMails.length > 1 ? ' · ' + a.shortlistMails.length + ' emails' : ''}` : '' })));
    const act = el('td', { style: 'white-space:nowrap;text-align:right' });
    if (canEdit()) {
      const b = el('button', { className: 'link', type: 'button', textContent: m ? 'Email again' : 'Send email' });
      b.addEventListener('click', (e) => { e.stopPropagation(); compose([a.ref]); });
      const rm = el('button', { className: 'link danger', type: 'button', textContent: 'Remove', style: 'margin-left:14px' });
      rm.addEventListener('click', (e) => { e.stopPropagation(); setShort(a, false); });
      act.append(b, rm);
    }
    tr.append(act);
    tr.addEventListener('click', () => open(a.ref));
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === tr) open(a.ref); });
    rows.append(tr);
  });
}
$('shortAll').addEventListener('change', (e) => { picked.clear(); if (e.target.checked) apps.filter((a) => a.shortlisted).forEach((a) => picked.add(a.ref)); renderShort(); });
$('mailSel').addEventListener('click', () => compose([...picked]));

/* The shortlist email is written and sent by hand: nothing goes out until Send is pressed twice. */
const MAILKEY = 'bi-shortlist-mail';
const DEFAULT_MAIL = {
  subject: 'Bengal Innovates: your application has been shortlisted ({ref})',
  message: 'Dear {name},\n\nWe are pleased to inform you that {startup} has been shortlisted in {track} of Bengal Innovates.\n\nOur team will write to you at this email address with the next steps.\n\nRegards,\nBengal Innovates team\nJyoti Chatterjee School of Digital Engineering, Applied AI and ML, IIT Kharagpur',
};
function compose(refs) {
  const to = apps.filter((a) => refs.includes(a.ref) && a.shortlisted); if (!to.length) return;
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(MAILKEY) || '{}'); } catch (e) { saved = {}; }
  const s = $('sheet'); s.textContent = '';
  const subject = el('input', { type: 'text', id: 'mSubject', maxLength: 200, value: saved.subject || DEFAULT_MAIL.subject });
  const message = el('textarea', { id: 'mMessage', maxLength: 5000, value: saved.message || DEFAULT_MAIL.message, style: 'min-height:260px' });
  const again = to.filter(lastMail).length;
  const note = el('p', { className: 'note', hidden: true });
  const sendBtn = el('button', { className: 'btn small', type: 'button', textContent: `Send to ${to.length} applicant${to.length > 1 ? 's' : ''}` });
  const reset = el('button', { className: 'link', type: 'button', textContent: 'Use the standard text' });
  reset.onclick = () => { subject.value = DEFAULT_MAIL.subject; message.value = DEFAULT_MAIL.message; };
  let armed = false;
  sendBtn.onclick = async () => {
    if (!subject.value.trim() || message.value.trim().length < 20) return say(note, 'Write a subject and a message first.');
    if (!armed) { armed = true; sendBtn.textContent = `Click again to send ${to.length} email${to.length > 1 ? 's' : ''} now`; setTimeout(() => { if (armed) { armed = false; sendBtn.textContent = `Send to ${to.length} applicant${to.length > 1 ? 's' : ''}`; } }, 5000); return; }
    armed = false; sendBtn.disabled = true; say(note);
    try { localStorage.setItem(MAILKEY, JSON.stringify({ subject: subject.value, message: message.value })); } catch (e) { /* storage unavailable */ }
    const failed = []; let ok = 0;
    for (let i = 0; i < to.length; i += 5) {   // a few at a time so one slow mailbox cannot time the request out
      sendBtn.textContent = `Sending ${Math.min(i + 5, to.length)} of ${to.length}…`;
      try {
        const j = await api('/api/admin', { action: 'shortlistMail', refs: to.slice(i, i + 5).map((a) => a.ref), subject: subject.value, message: message.value });
        j.results.forEach((r) => { if (r.ok) { ok += 1; Object.assign(apps.find((a) => a.ref === r.ref), r.item); } else failed.push(`${r.ref}: ${r.error}`); });
      } catch (err) { to.slice(i, i + 5).forEach((a) => failed.push(`${a.ref}: ${err.message}`)); }
    }
    picked.clear(); render();
    sendBtn.textContent = 'Done';
    say(note, `${ok} email${ok === 1 ? '' : 's'} sent.` + (failed.length ? ` ${failed.length} failed:\n${failed.join('\n')}` : ''), failed.length ? 'bad' : 'ok');
    note.style.whiteSpace = 'pre-line';
  };
  s.append(
    el('button', { className: 'btn ghost small x', type: 'button', textContent: 'Close', onclick: close }),
    el('span', { className: 'tag', textContent: 'Shortlist email' }), el('h2', { id: 'dTitle', textContent: `Email ${to.length} shortlisted applicant${to.length > 1 ? 's' : ''}` }),
    el('p', { className: 'hint', textContent: 'Each applicant gets a separate email, sent from the programme mailbox to the lead applicant. Nothing is sent until you press Send twice.' }),
    el('p', { className: 'note info', hidden: !again, style: 'margin-top:12px', textContent: `${again} of these ${again === 1 ? 'has' : 'have'} already been sent a shortlist email and will get another one.` }),
    el('h3', { textContent: 'To' }),
    el('ul', { className: 'tolist' }, ...to.map((a) => el('li', {}, el('b', { textContent: a.startupName }), ` · ${a.leadName} <${a.leadEmail}>`))),
    el('div', { style: 'display:flex;flex-direction:column;gap:14px;margin-top:16px' },
      el('div', { className: 'field' }, el('label', { htmlFor: 'mSubject', textContent: 'Subject' }), subject),
      el('div', { className: 'field' }, el('label', { htmlFor: 'mMessage', textContent: 'Message' }), message,
        el('span', { className: 'hint', textContent: 'These are filled in for each applicant: {name} lead applicant, {startup} venture name, {track} Track A or Track B, {ref} reference number. The reference number is also shown in a box under the message.' })),
      note,
      el('div', { style: 'display:flex;gap:14px;justify-content:space-between;align-items:center;flex-wrap:wrap' }, sendBtn, reset)));
  $('drawer').hidden = false; s.scrollTop = 0; s.querySelector('.x').focus();
}
['q', 'fTrack', 'fStatus'].forEach((id) => $(id).addEventListener('input', render));
$('refresh').addEventListener('click', async () => { await load(); toast('Up to date'); });

/* ---------- detail drawer ---------- */
function open(ref) {
  const a = apps.find((x) => x.ref === ref); if (!a) return;
  const s = $('sheet'); s.textContent = '';
  const dl = (rows) => { const d = el('dl'); rows.forEach(([k, v]) => { if (v) d.append(el('dt', { textContent: k }), el('dd', { textContent: v })); }); return d; };
  const link = (v) => v;
  s.append(
    el('button', { className: 'btn ghost small x', type: 'button', textContent: 'Close', onclick: close }),
    el('span', { className: 'tag', textContent: a.ref }), el('h2', { id: 'dTitle', textContent: a.startupName }),
    el('p', { className: 'hint', textContent: 'Submitted ' + when(a.submittedAt) + ' IST · form filled in ' + ({ en: 'English', bn: 'Bengali', hi: 'Hindi' }[a.lang] || 'English') }),
    el('h3', { textContent: 'Venture' }),
    dl([['Entity', a.entity], ['CIN / LLPIN / Udyam', a.cin], ['Incorporated on', a.incDate], ['WB resident in team', a.wb], ['Track', a.track], ['AI stack layer', a.layer], ['Challenge statement', a.challenge], ['Stage', a.stage], ['Location', a.city], ['Website', link(a.website)]]),
    el('h3', { textContent: 'Team' }),
    dl([['Lead applicant', a.leadName], ['Email', a.leadEmail], ['Phone', a.leadPhone], ['LinkedIn', a.leadLinkedin], ['Core team', (a.members || []).map((m) => `${m.name}${m.role ? ', ' + m.role : ''} (${m.time})`).join('\n')], ['IIT Kharagpur member', a.iit], ['Other institution', a.otherInst]]),
    el('h3', { textContent: 'Kolkata and pitch deck' }),
    dl([['Willing to relocate', a.reloc], ['Seats needed', a.seats], ['Heard through', a.heard], ['Pitch deck', a.deck ? `${a.deck.name} (${(a.deck.size / 1048576).toFixed(1)} MB)` : '']]),
  );
  if (a.deck) s.append(el('p', { style: 'margin-top:14px' }, el('a', { className: 'btn small', href: '/api/deck?ref=' + encodeURIComponent(a.ref), textContent: 'Download pitch deck' })));
  s.append(el('h3', { textContent: 'Review' }));
  if (canEdit()) {
    const sel = el('select', { id: 'dStatus' }, ...statuses.map((x) => el('option', { value: x, textContent: x }))); sel.value = a.status;
    const notes = el('textarea', { id: 'dNotes', maxLength: 4000, value: a.notes || '', placeholder: 'Notes for the review team' });
    const saveBtn = el('button', { className: 'btn small', type: 'button', textContent: 'Save' });
    saveBtn.onclick = async () => { saveBtn.disabled = true; try { const j = await api('/api/admin', { action: 'update', ref: a.ref, status: sel.value, notes: notes.value }); Object.assign(a, j.item); render(); toast('Saved'); } catch (err) { toast(err.message); } saveBtn.disabled = false; };
    const delBtn = el('button', { className: 'btn danger small', type: 'button', textContent: 'Delete application' });
    let armed = false;
    delBtn.onclick = async () => {
      if (!armed) { armed = true; delBtn.textContent = 'Click again to delete permanently'; setTimeout(() => { armed = false; delBtn.textContent = 'Delete application'; }, 4000); return; }
      try { await api('/api/admin', { action: 'delete', ref: a.ref }); apps = apps.filter((x) => x.ref !== a.ref); render(); close(); toast('Deleted'); } catch (err) { toast(err.message); }
    };
    const sw = el('div', { className: 'swrow' }, shortSwitch(a), el('span', {}, el('b', { textContent: 'On the shortlist' }), el('small', { className: 'hint', textContent: a.shortlisted ? ` since ${when(a.shortlistedAt)}${lastMail(a) ? ' · shortlist email sent ' + when(lastMail(a).sentAt) : ' · shortlist email not sent yet'}` : ' Turn on to add this application to the Shortlisted tab.' })));
    sw.querySelector('input').addEventListener('change', () => setTimeout(() => { if (!$('drawer').hidden) open(a.ref); }, 700));
    s.append(el('div', { style: 'display:flex;flex-direction:column;gap:14px;margin-top:12px' },
      sw,
      el('div', { className: 'field' }, el('label', { htmlFor: 'dStatus', textContent: 'Status' }), sel),
      el('div', { className: 'field' }, el('label', { htmlFor: 'dNotes', textContent: 'Reviewer notes' }), notes),
      el('div', { style: 'display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap' }, saveBtn, isAdmin() ? delBtn : null)));
  } else {
    s.append(dl([['Status', a.status], ['On the shortlist', a.shortlisted ? 'Yes' : 'No'], ['Reviewer notes', a.notes || 'None yet']]), el('p', { className: 'hint', style: 'margin-top:10px', textContent: 'Your account is view only. Accounts with full access can change status, notes and the shortlist.' }));
  }
  $('drawer').hidden = false; s.scrollTop = 0; s.querySelector('.x').focus();
}
function close() { $('drawer').hidden = true; }
$('drawer').addEventListener('click', (e) => { if (e.target === $('drawer')) close(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

/* ---------- messages ---------- */
function renderMsgs() {
  $('cMsgs').textContent = msgs.filter((m) => !m.handled).length;
  const box = $('msgList'); box.textContent = ''; $('noMsgs').hidden = msgs.length > 0;
  msgs.forEach((m) => {
    const card = el('article', { className: 'msgcard' + (m.handled ? ' done' : '') },
      el('header', {}, el('span', {}, el('b', { textContent: m.name }), ' · ', el('a', { href: 'mailto:' + m.email, textContent: m.email })), el('span', { textContent: when(m.sentAt) + ' IST' })),
      el('p', { textContent: m.message }));
    if (canEdit()) {
      const b = el('button', { className: 'link', type: 'button', textContent: m.handled ? 'Mark as open' : 'Mark as handled' });
      b.onclick = async () => { try { const j = await api('/api/admin', { action: 'messageHandled', id: m.id, handled: !m.handled }); Object.assign(m, j.item); renderMsgs(); } catch (err) { toast(err.message); } };
      card.append(b);
    }
    box.append(card);
  });
}

/* ---------- team accounts ---------- */
function renderUsers(items) {
  const rows = $('userRows'); rows.textContent = '';
  items.forEach((u) => {
    const actions = el('td', { style: 'white-space:nowrap;text-align:right' });
    const mail = el('button', { className: 'link', type: 'button', textContent: u.email ? 'Change email' : 'Set email' });
    mail.onclick = async () => { const p = prompt(`Email address for ${u.username} (password reset codes go here)`, u.email || ''); if (!p) return; try { const j = await api('/api/admin', { action: 'userEmail', username: u.username, email: p }); renderUsers(j.items); if (u.username === me.username) { me.email = p.trim().toLowerCase(); showMyEmail(); } toast('Email saved'); } catch (err) { toast(err.message); } };
    actions.append(mail);
    const reset = el('button', { className: 'link', type: 'button', textContent: 'Reset password', style: 'margin-left:14px' });
    reset.onclick = async () => { const p = prompt(`New password for ${u.username} (at least 10 characters)`); if (!p) return; try { await api('/api/admin', { action: 'userReset', username: u.username, password: p }); toast('Password reset'); } catch (err) { toast(err.message); } };
    actions.append(reset);
    if (u.username !== me.username) {
      const rm = el('button', { className: 'link danger', type: 'button', textContent: 'Remove', style: 'margin-left:14px' });
      rm.onclick = async () => { if (!confirm(`Remove ${u.username}? They will lose access at once.`)) return; try { const j = await api('/api/admin', { action: 'userRemove', username: u.username }); renderUsers(j.items); toast('Removed'); } catch (err) { toast(err.message); } };
      actions.append(rm);
    }
    let access = el('span', { className: 'role ' + u.role, textContent: ROLE[u.role] || u.role });
    if (u.username !== me.username) {
      access = el('select', { className: 'mini' }, ...['reviewer', 'editor', 'admin'].map((r) => el('option', { value: r, textContent: ROLE[r] })));
      access.value = u.role; access.setAttribute('aria-label', 'Access for ' + u.username);
      access.onchange = async () => { try { const j = await api('/api/admin', { action: 'userRole', username: u.username, role: access.value }); renderUsers(j.items); toast('Access changed'); } catch (err) { toast(err.message); access.value = u.role; } };
    }
    rows.append(el('tr', {}, el('td', { textContent: u.name }), el('td', { textContent: u.username }), el('td', {}, u.email || el('span', { className: 'hint', textContent: 'not set' })), el('td', {}, access), actions));
  });
}
/* ---------- activity log (full access only) ---------- */
let logItems = [];
function renderLog() {
  const q = $('logQ').value.trim().toLowerCase(), rows = $('logRows'); rows.textContent = '';
  const list = logItems.filter((x) => !q || [x.by, x.name, x.action, x.target, x.detail].join(' ').toLowerCase().includes(q));
  list.forEach((x) => rows.append(el('tr', {}, el('td', { textContent: when(x.at), style: 'white-space:nowrap' }), el('td', {}, x.name || x.by, el('small', { textContent: `${x.by} · ${ROLE[x.role] || x.role}` })),
    el('td', {}, el('b', { textContent: x.action })), el('td', { textContent: x.target }), el('td', { textContent: x.detail }))));
  $('noLog').hidden = list.length > 0; $('noLog').textContent = logItems.length ? 'No entries match.' : 'Nothing has been recorded yet.';
}
async function loadLog() { try { logItems = (await api('/api/admin?what=log')).items; renderLog(); } catch (err) { toast(err.message); } }
$('logQ').addEventListener('input', renderLog);
$('logRefresh').addEventListener('click', async () => { await loadLog(); toast('Up to date'); });
async function loadUsers() { try { renderUsers((await api('/api/admin?what=users')).items); } catch (err) { toast(err.message); } }
$('userForm').addEventListener('submit', async (e) => {
  e.preventDefault(); say($('userNote'));
  try { const j = await api('/api/admin', { action: 'userAdd', name: $('uName').value, username: $('uUser').value, email: $('uEmail').value, role: $('uRole').value, password: $('uPass').value }); renderUsers(j.items); e.target.reset(); toast('Account added'); }
  catch (err) { say($('userNote'), err.message); }
});
$('pwForm').addEventListener('submit', async (e) => {
  e.preventDefault(); say($('pwNote'));
  try { await api('/api/auth', { action: 'password', current: $('pwCur').value, next: $('pwNew').value }); e.target.reset(); say($('pwNote'), 'Password changed.', 'ok'); }
  catch (err) { say($('pwNote'), err.message); }
});

/* ---------- start ---------- */
(async () => { try { const j = await api('/api/auth'); if (j.user) return enter(j.user); } catch (e) { /* not signed in */ } showLogin(); })();
