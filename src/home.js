import { initI18n, t, getLang, applyI18n } from './i18n.js';

// FAQ
const faq = document.getElementById('faqList');
for (const i of [1, 2, 4, 5, 6, 7, 9, 10]) { // q3 and q8 were about Track B
  const d = document.createElement('details'), s = document.createElement('summary'), p = document.createElement('p');
  s.dataset.i18n = 'q' + i; p.dataset.i18n = 'a' + i; d.append(s, p); faq.append(d);
}
initI18n();

// contact form
const $ = (id) => document.getElementById(id);
const cName = $('cName'), cEmail = $('cEmail'), cMsg = $('cMsg'), cHp = $('cHp');
const form = $('contactForm'), note = $('cNote'), send = $('cSend');
function say(key, kind) { note.hidden = false; note.className = 'note ' + kind; note.dataset.i18n = key; note.textContent = t(key); }
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = cName.value.trim(), email = cEmail.value.trim(), message = cMsg.value.trim();
  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return say('ct.bad', 'bad');
  send.disabled = true; send.dataset.i18n = 'ct.sending'; applyI18n(form);
  try {
    const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'bi' }, body: JSON.stringify({ name, email, message, lang: getLang(), company_url: cHp.value }) });
    if (!r.ok) throw new Error();
    form.reset(); say('ct.ok', 'ok');
  } catch (err) { say('ct.fail', 'bad'); }
  send.disabled = false; send.dataset.i18n = 'ct.send'; applyI18n(form);
});
