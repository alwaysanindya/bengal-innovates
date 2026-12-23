import { upload } from '@vercel/blob/client';
import { T, initI18n, t, getLang, applyI18n, onLang } from './i18n.js';

// Text added with the email check and the new review and confirmation screens: [English, Bangla, Hindi].
Object.assign(T, {
  'start': ['Start application', 'আবেদন শুরু করুন', 'आवेदन शुरू करें'],
  'rv.otpnote': ['When you submit, we will email a 6-digit code to verify this address:', 'জমা দেওয়ার সময় এই ঠিকানা যাচাই করতে আমরা একটি ৬ সংখ্যার কোড ইমেল করব:', 'जमा करते समय इस पते की पुष्टि के लिए हम 6 अंकों का कोड ईमेल करेंगे:'],
  'otp.h': ['Verify your email', 'আপনার ইমেল যাচাই করুন', 'अपना ईमेल सत्यापित करें'],
  'otp.p': ['We have sent a 6-digit code to', 'আমরা একটি ৬ সংখ্যার কোড পাঠিয়েছি এই ঠিকানায়:', 'हमने 6 अंकों का कोड इस पते पर भेजा है:'],
  'otp.p2': ['Enter the code to submit your application. It is valid for 10 minutes.', 'আবেদন জমা দিতে কোডটি লিখুন। কোডটি ১০ মিনিট কার্যকর থাকবে।', 'आवेदन जमा करने के लिए कोड लिखें। यह कोड 10 मिनट तक मान्य है।'],
  'otp.label': ['Verification code', 'যাচাইকরণ কোড', 'सत्यापन कोड'],
  'otp.go': ['Verify and submit', 'যাচাই করে জমা দিন', 'सत्यापित करके जमा करें'],
  'otp.resend': ['Resend code', 'কোড আবার পাঠান', 'कोड दोबारा भेजें'],
  'otp.resendIn': ['Resend code in', 'কোড আবার পাঠানো যাবে', 'कोड दोबारा भेज सकेंगे'],
  'otp.change': ['Change email', 'ইমেল বদলান', 'ईमेल बदलें'],
  'otp.sending': ['Sending code…', 'কোড পাঠানো হচ্ছে…', 'कोड भेजा जा रहा है…'],
  'otp.sent': ['A new code has been sent.', 'নতুন কোড পাঠানো হয়েছে।', 'नया कोड भेज दिया गया है।'],
  'otp.need': ['Enter the 6-digit code.', '৬ সংখ্যার কোডটি লিখুন।', '6 अंकों का कोड लिखें।'],
  'otp.wrong': ['That code is not correct. Please check and try again.', 'কোডটি সঠিক নয়। দেখে আবার চেষ্টা করুন।', 'यह कोड सही नहीं है। जाँचकर फिर कोशिश करें।'],
  'otp.expired': ['This code has expired. Please request a new one.', 'কোডটির মেয়াদ শেষ হয়েছে। নতুন কোড চেয়ে নিন।', 'इस कोड की अवधि समाप्त हो गई है। नया कोड मँगाएँ।'],
  'otp.locked': ['Too many wrong attempts. Please request a new code.', 'অনেকবার ভুল কোড দেওয়া হয়েছে। নতুন কোড চেয়ে নিন।', 'कई बार गलत कोड डाला गया। नया कोड मँगाएँ।'],
  'otp.wait': ['Please wait a little before asking for another code.', 'আর একটি কোড চাওয়ার আগে একটু অপেক্ষা করুন।', 'दूसरा कोड माँगने से पहले थोड़ा रुकें।'],
  'otp.limit': ['Too many codes requested for this email. Please try again in an hour.', 'এই ইমেলের জন্য অনেকবার কোড চাওয়া হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।', 'इस ईमेल के लिए बहुत बार कोड माँगा गया है। एक घंटे बाद फिर कोशिश करें।'],
  'otp.fail': ['We could not send the code. Please try again.', 'কোড পাঠানো যায়নি। আবার চেষ্টা করুন।', 'कोड भेजा नहीं जा सका। फिर कोशिश करें।'],
  'dn.when': ['Submitted', 'জমা দেওয়া হয়েছে', 'जमा किया गया'],
  'dn.mail': ['A confirmation email with your answers has been sent to', 'আপনার উত্তরসহ একটি নিশ্চিতকরণ ইমেল পাঠানো হয়েছে:', 'आपके उत्तरों के साथ एक पुष्टि ईमेल भेजा गया है:'],
  'dn.nomail': ['Your application is saved, but the confirmation email could not be sent. Please note the reference number.', 'আপনার আবেদন সংরক্ষিত হয়েছে, তবে নিশ্চিতকরণ ইমেল পাঠানো যায়নি। রেফারেন্স নম্বরটি লিখে রাখুন।', 'आपका आवेदन सुरक्षित है, पर पुष्टि ईमेल नहीं भेजा जा सका। संदर्भ संख्या नोट कर लें।'],
});

const $ = (id) => document.getElementById(id);
const form = $('appForm');
const panels = [...form.querySelectorAll('.panel[data-step]')];
const stepEls = [...$('steps').children];
const KEY = 'bi-application-draft';
const DEADLINE = { A: Date.parse('2027-01-31T23:59:59+05:30') };
const MAX = 15 * 1024 * 1024;
const TEXT = ['startupName', 'cin', 'incDate', 'stage', 'city', 'website', 'leadName', 'leadEmail', 'leadPhone', 'leadLinkedin', 'otherInst', 'heard'];
const RADIO = ['entity', 'wb', 'track', 'layer', 'iit', 'reloc', 'seats'];
const STEP_OF = { startupName: 0, entity: 0, wb: 0, track: 0, layer: 0, challenge: 0, stage: 0, city: 0, leadName: 1, leadEmail: 1, leadPhone: 1, reloc: 2, deck: 2, declaration: 2 };
let step = 0;
let screen = 'home';   // 'home', a step number 0-3, 'otp' or 'done'
let sent = null;        // what the confirmation screen shows: { ref, mailed, at, email, name, track }
let deck = null;        // { pathname, name, size } once uploaded
let uploading = false;
const folder = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');

const g = (id) => $(id).value.trim();
const val = (name) => { const el = form.querySelector(`input[name="${name}"]:checked`); return el ? el.value : ''; };
const labelOf = (name) => { const el = form.querySelector(`input[name="${name}"]:checked`); return el ? el.parentElement.querySelector('span').textContent : ''; };
const setKey = (el, key) => { el.dataset.i18n = key; el.textContent = t(key); };

/* ---------- team rows ---------- */
function addMember(d = {}) {
  const wrap = document.createElement('div'); wrap.className = 'member';
  const head = document.createElement('div'); head.className = 'mhead';
  const title = document.createElement('span'); setKey(title, 'm.member');
  const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'link danger'; setKey(rm, 'm.remove');
  rm.addEventListener('click', () => { if ($('members').children.length > 1) wrap.remove(); else wrap.querySelectorAll('input').forEach((i) => { i.value = ''; }); save(); });
  head.append(title, rm); wrap.append(head);
  const inp = (key, k, max) => { const i = document.createElement('input'); i.type = 'text'; i.maxLength = max; i.dataset.k = k; i.dataset.i18nPh = key; i.dataset.i18nAria = key; i.placeholder = t(key); i.setAttribute('aria-label', t(key)); i.value = d[k] || ''; return i; };
  wrap.append(inp('fullname', 'name', 120), inp('m.role', 'role', 80));
  const s = document.createElement('select'); s.dataset.k = 'time'; s.className = 'full'; s.dataset.i18nAria = 'm.time'; s.setAttribute('aria-label', t('m.time'));
  [['Full time', 'm.full'], ['Part time', 'm.part']].forEach(([v, key]) => { const o = document.createElement('option'); o.value = v; setKey(o, key); s.append(o); });
  if (d.time) s.value = d.time;
  wrap.append(s);
  $('members').append(wrap);
}
const readMembers = () => [...$('members').children].map((w) => { const o = {}; w.querySelectorAll('[data-k]').forEach((el) => { o[el.dataset.k] = el.value.trim(); }); return o; });
$('addMember').addEventListener('click', () => { if ($('members').children.length < 20) addMember(); });

/* ---------- conditional blocks ---------- */
function sync() {
  if (!val('track')) { const a = document.querySelector('#choiceA input'); if (a && !a.disabled) a.checked = true; }
  const e = val('entity'); $('incBlock').hidden = !(e && e !== 'Not yet incorporated');
  const tr = val('track'); $('layerBlock').hidden = !tr.startsWith('Track A');
  $('seatsBlock').hidden = !val('reloc').startsWith('Yes');
}
function closeTracks() {
  [['A', 'choiceA']].forEach(([k, id]) => {
    if (Date.now() <= DEADLINE[k]) return;
    const c = $(id), input = c.querySelector('input'), em = c.querySelector('em');
    c.classList.add('off'); input.disabled = true; input.checked = false;
    em.textContent = ''; const s = document.createElement('span'); setKey(s, 'closed'); em.append(s);
  });
}

/* ---------- errors ---------- */
function mark(name, key) {
  const f = form.querySelector(`[data-f="${name}"]`); if (!f) return;
  clear(name); f.classList.add('err');
  const m = document.createElement('span'); m.className = 'msg'; setKey(m, key); f.append(m);
}
function clear(name) {
  const f = form.querySelector(`[data-f="${name}"]`); if (!f) return;
  f.classList.remove('err'); f.querySelectorAll('.msg').forEach((m) => m.remove());
}
function note(key) { const n = $('formNote'); if (!key) { n.hidden = true; return; } n.hidden = false; setKey(n, key); }

function validate(i) {
  const bad = [];
  const need = (name, ok, key) => { if (ok) clear(name); else { mark(name, key); bad.push(name); } };
  if (i === 0) {
    need('startupName', g('startupName'), 'er.req');
    need('entity', val('entity'), 'er.pick');
    need('wb', val('wb'), 'er.pick');
    const tr = val('track'); need('track', tr, 'er.pick');
    if (tr.startsWith('Track A')) need('layer', val('layer'), 'er.pick');
    need('stage', g('stage'), 'er.pick');
    need('city', g('city'), 'er.req');
  }
  if (i === 1) {
    need('leadName', g('leadName'), 'er.req');
    need('leadEmail', /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(g('leadEmail')), g('leadEmail') ? 'er.email' : 'er.req');
    need('leadPhone', /^[+\d][\d\s\-()]{6,}$/.test(g('leadPhone')), g('leadPhone') ? 'er.phone' : 'er.req');
  }
  if (i === 2) {
    need('reloc', val('reloc'), 'er.pick');
    need('deck', deck && !uploading, uploading ? 'deck.wait' : 'er.deck');
    need('declaration', $('decl').checked, 'er.decl');
  }
  if (bad.length) {
    const f = form.querySelector(`[data-f="${bad[0]}"]`);
    f.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const el = f.querySelector('input:not([type=file]),select,button'); if (el) el.focus({ preventScroll: true });
  }
  return !bad.length;
}

/* ---------- pitch deck: uploads straight to private storage ---------- */
const deckName = $('deckName'), meter = $('deckMeter');
function deckText(key, extra, cls) {
  deckName.className = cls || '';
  if (key) { deckName.dataset.i18n = key; deckName.textContent = t(key) + (extra || ''); deckName.dataset.extra = extra || ''; }
}
onLang(() => { if (deckName.dataset.i18n) deckName.textContent = t(deckName.dataset.i18n) + (deckName.dataset.extra || ''); });
$('pickDeck').addEventListener('click', () => { if (!uploading) $('deck').click(); });
$('deck').addEventListener('change', async function () {
  const f = this.files && this.files[0]; this.value = '';
  if (!f) return;
  clear('deck');
  const ext = (f.name.match(/\.(pdf|pptx?)$/i) || [])[1];
  if (!ext) return mark('deck', 'deck.type');
  if (f.size > MAX) return mark('deck', 'deck.size');
  const type = { pdf: 'application/pdf', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }[ext.toLowerCase()];
  uploading = true; deck = null; meter.hidden = false; meter.firstElementChild.style.width = '0%';
  deckText('deck.up', ' 0%');
  try {
    const blob = await upload(`decks/${folder}/deck-${Date.now()}.${ext.toLowerCase()}`, f, {
      access: 'private', handleUploadUrl: '/api/upload', contentType: type,
      onUploadProgress: (p) => { const pc = Math.round(p.percentage); meter.firstElementChild.style.width = pc + '%'; deckText('deck.up', ` ${pc}%`); },
    });
    deck = { pathname: blob.pathname, name: f.name, size: f.size };
    deckText('deck.done', `: ${f.name} (${(f.size / 1048576).toFixed(1)} MB)`, 'set');
    setKey($('pickDeck'), 'deck.change');
  } catch (e) {
    deckText('deck.none'); mark('deck', 'deck.fail');
  }
  uploading = false; meter.hidden = true;
});

/* ---------- review ---------- */
function row(label, value) {
  const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
  dt.textContent = label; dd.textContent = value; d.append(dt, dd); return d;
}
function buildReview() {
  const r = $('review'); r.textContent = '';
  const sec = (title, goto, rows) => {
    const s = document.createElement('section'), h = document.createElement('h3'), n = document.createElement('i'), sp = document.createElement('span');
    n.textContent = t('n' + (goto + 1)); sp.textContent = t(title);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'editbtn'; b.textContent = t('rv.edit'); b.addEventListener('click', () => show(goto));
    h.append(n, sp, b); s.append(h);
    const dl = document.createElement('dl'); dl.className = 'rows'; let any = false;
    rows.forEach(([k, v]) => { if (!v) return; any = true; dl.append(row(t(k), v)); });
    s.append(dl);
    if (!any) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = t('rv.empty'); s.append(p); }
    r.append(s);
  };
  const e = val('entity'), inc = e && e !== 'Not yet incorporated', tr = val('track');
  const stageSel = $('stage');
  sec('rv.venture', 0, [['f.name', g('startupName')], ['f.entity', labelOf('entity')], ['f.cin', inc ? g('cin') : ''], ['f.inc', inc ? g('incDate') : ''],
    ['rv.wb', labelOf('wb')], ['rv.track', tr ? `${t(tr.startsWith('Track A') ? 'trackA' : 'trackB')}: ${t(tr.startsWith('Track A') ? 'tA.h' : 'tB.h')}` : ''],
    ['rv.layer', tr.startsWith('Track A') ? labelOf('layer') : ''], ['f.chal', tr.startsWith('Track B') ? g('challenge') : ''],
    ['f.stage', stageSel.value ? stageSel.selectedOptions[0].textContent : ''], ['f.city', g('city')], ['f.web', g('website')]]);
  const ms = readMembers().filter((m) => m.name).map((m) => `${m.name}${m.role ? ', ' + m.role : ''} (${t(m.time === 'Part time' ? 'm.part' : 'm.full')})`).join('\n');
  sec('rv.team', 1, [['f.lead', g('leadName')], ['f.email', g('leadEmail')], ['f.phone', g('leadPhone')], ['f.li', g('leadLinkedin')], ['rv.core', ms], ['rv.iit', labelOf('iit')], ['rv.other', g('otherInst')]]);
  const rl = val('reloc');
  sec('rv.kol', 2, [['rv.reloc', labelOf('reloc')], ['rv.seats', rl.startsWith('Yes') ? labelOf('seats') : ''], ['rv.deck', deck ? `${deck.name} (${(deck.size / 1048576).toFixed(1)} MB)` : ''], ['rv.heard', g('heard')], ['rv.decl', $('decl').checked ? t('rv.conf') : '']]);
  $('rvEmail').textContent = g('leadEmail');
}
function buildDone() {
  if (!sent) return;
  $('refNo').textContent = sent.ref;
  const when = new Date(sent.at).toLocaleString({ en: 'en-IN', bn: 'bn-IN', hi: 'hi-IN' }[getLang()], { dateStyle: 'long', timeStyle: 'short' });
  $('doneRows').replaceChildren(row(t('f.name'), sent.name), row(t('rv.track'), `${t(sent.track)}: ${t(sent.trackName)}`), row(t('f.email'), sent.email), row(t('dn.when'), when));
  const m = $('doneMail'); m.className = 'note ' + (sent.mailed ? 'ok' : 'info'); m.textContent = '';
  if (sent.mailed) { const b = document.createElement('b'); b.textContent = sent.email; m.append(t('dn.mail') + ' ', b); } else m.textContent = t('dn.nomail');
}
onLang(() => { if (screen === 3) buildReview(); if (screen === 'done') buildDone(); if (screen === 'otp') tick(); });

/* ---------- navigation ---------- */
function show(sc) {
  screen = sc; if (typeof sc === 'number') step = sc;
  const form_ = typeof sc === 'number';
  note(null);
  const at = sc === 'otp' ? 3 : sc;   // the email check belongs to the last step
  $('home').hidden = sc !== 'home'; $('donePanel').hidden = sc !== 'done'; $('otpPanel').hidden = sc !== 'otp';
  panels.forEach((p, k) => { p.hidden = k !== sc; });
  $('progress').hidden = !form_ && sc !== 'otp'; $('savedNote').hidden = !form_;
  stepEls.forEach((li, k) => { li.className = sc === 'done' || k < at ? 'done' : k === at ? 'now' : ''; });
  $('navrow').hidden = sc === 'done';
  $('back').hidden = !form_ && sc !== 'otp';
  setKey($('next'), sc === 'home' ? 'start' : sc === 'otp' ? 'otp.go' : sc === 3 ? 'submit' : 'next');
  if (sc === 3) buildReview();
  if (sc === 'done') buildDone();
  window.scrollTo(0, 0);
}
function payload() {
  const o = { members: readMembers(), declaration: $('decl').checked, deck, lang: getLang(), company_url: $('hp').value, otp: $('otpCode').value.replace(/\D/g, '') };
  TEXT.forEach((id) => { o[id] = g(id); });
  RADIO.forEach((n) => { o[n] = val(n); });
  return o;
}
/* ---------- email check: a code is sent to the lead applicant before the application is accepted ---------- */
let resendAt = 0, timer = 0;
function tick() {
  const left = Math.ceil((resendAt - Date.now()) / 1000), b = $('otpResend');
  b.disabled = left > 0; delete b.dataset.i18n;
  b.textContent = left > 0 ? `${t('otp.resendIn')} ${left}s` : t('otp.resend');
  if (left <= 0) { clearInterval(timer); timer = 0; }
}
function cooldown(seconds) { resendAt = Date.now() + seconds * 1000; clearInterval(timer); timer = setInterval(tick, 1000); tick(); }
/** Asks the server to email a code. Returns true when one is on its way (or was sent moments ago). */
async function sendCode() {
  try {
    const r = await fetch('/api/otp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'bi' }, body: JSON.stringify({ email: g('leadEmail'), lang: getLang(), company_url: $('hp').value }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { cooldown(j.resend || 45); return true; }
    if (j.error === 'wait') { cooldown(j.wait || 45); return 'wait'; }
    return j.error === 'limit' ? 'otp.limit' : j.error === 'email' ? 'er.email' : 'otp.fail';
  } catch (e) { return 'otp.fail'; }
}
async function startOtp() {
  for (let i = 0; i < 3; i++) if (!validate(i)) { show(i); validate(i); note('er.fix'); return; }
  const btn = $('next'); btn.disabled = true; $('back').disabled = true; setKey(btn, 'otp.sending'); note(null);
  const r = await sendCode();
  btn.disabled = false; $('back').disabled = false;
  if (r === true || r === 'wait') {
    $('otpEmail').textContent = g('leadEmail'); $('otpCode').value = ''; clear('otp'); $('otpInfo').hidden = true;
    show('otp'); $('otpCode').focus({ preventScroll: true });
  } else { setKey(btn, 'submit'); note(r); }
}
$('otpResend').addEventListener('click', async () => {
  clear('otp'); $('otpInfo').hidden = true; $('otpResend').disabled = true;
  const r = await sendCode();
  if (r === true) { setKey($('otpInfo'), 'otp.sent'); $('otpInfo').hidden = false; $('otpCode').value = ''; $('otpCode').focus(); }
  else { mark('otp', r === 'wait' ? 'otp.wait' : r); tick(); }
});
$('otpChange').addEventListener('click', () => { show(1); $('leadEmail').focus(); });
$('otpCode').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 6); clear('otp'); });
$('otpCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('next').click(); } });

async function submit() {
  for (let i = 0; i < 3; i++) if (!validate(i)) { show(i); validate(i); note('er.fix'); return; }
  if ($('otpCode').value.length !== 6) { mark('otp', 'otp.need'); $('otpCode').focus(); return; }
  const btn = $('next'); btn.disabled = true; $('back').disabled = true; setKey(btn, 'submitting'); note(null);
  try {
    const r = await fetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'bi' }, body: JSON.stringify(payload()) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ref) {
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      const tr = val('track').startsWith('Track A');
      sent = { ref: j.ref, mailed: j.mailed !== false, at: j.submittedAt || Date.now(), email: g('leadEmail'), name: g('startupName'), track: tr ? 'trackA' : 'trackB', trackName: tr ? 'tA.h' : 'tB.h' };
      show('done');
      $('doneTitle').focus({ preventScroll: true });
      return;
    }
    if (j.error === 'otp') {
      mark('otp', 'otp.' + (['wrong', 'expired', 'locked'].includes(j.reason) ? j.reason : 'wrong')); $('otpCode').select();
    } else if (j.error === 'incomplete' && j.fields && j.fields.length) {
      const first = Math.min(...j.fields.map((f) => (f in STEP_OF ? STEP_OF[f] : 0)));
      show(first);
      j.fields.forEach((f) => mark(f, f === 'deck' ? 'er.deck' : f === 'leadEmail' ? 'er.email' : f === 'leadPhone' ? 'er.phone' : 'er.req'));
      if (j.fields.includes('deck')) { deck = null; deckText('deck.none'); }
      note('er.fix');
    } else note(j.error === 'closed' ? 'er.closed' : 'er.send');
  } catch (e) { note('er.send'); }
  btn.disabled = false; $('back').disabled = false; setKey(btn, screen === 'otp' ? 'otp.go' : screen === 3 ? 'submit' : 'next');
}
$('next').addEventListener('click', () => {
  if (screen === 'home') return show(0);
  if (screen === 'otp') return submit();
  if (screen < 3) { if (validate(screen)) { show(screen + 1); save(); } } else startOtp();
});
$('back').addEventListener('click', () => { show(screen === 'otp' ? 3 : screen === 0 ? 'home' : screen - 1); });
form.addEventListener('submit', (e) => e.preventDefault());
$('copyRef').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('refNo').textContent); setKey($('copyRef'), 'dn.copied'); } catch (e) { /* clipboard blocked */ } });

/* ---------- draft, kept in this browser only ---------- */
function save() {
  const o = { f: {}, r: {}, m: readMembers(), c: $('decl').checked, s: Math.min(step, 2) };
  TEXT.forEach((id) => { o.f[id] = $(id).value; });
  RADIO.forEach((n) => { o.r[n] = val(n); });
  try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* storage unavailable */ }
}
function restore() {
  let o; try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { o = null; }
  if (!o) return 'home';
  Object.entries(o.f || {}).forEach(([id, v]) => { if ($(id)) $(id).value = v; });
  Object.entries(o.r || {}).forEach(([n, v]) => { const el = [...form.querySelectorAll(`input[name="${n}"]`)].find((x) => x.value === v); if (el) el.checked = true; });
  if (o.m && o.m.length) { $('members').textContent = ''; o.m.slice(0, 20).forEach(addMember); }
  $('decl').checked = !!o.c;
  return o.s || 0;
}
form.addEventListener('input', (e) => { const f = e.target.closest('[data-f]'); if (f && f.classList.contains('err')) clear(f.dataset.f); save(); });
form.addEventListener('change', (e) => { const f = e.target.closest('[data-f]'); if (f && f.dataset.f !== 'deck') clear(f.dataset.f); sync(); save(); });

addMember();
const startAt = restore();
initI18n();
closeTracks(); sync(); show(startAt);
applyI18n();
