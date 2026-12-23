import { initI18n } from './i18n.js';

// FAQ: the three questions from the Dec 2026 design
const faq = document.getElementById('faqList');
for (const i of [1, 2, 3]) {
  const d = document.createElement('details'), s = document.createElement('summary'), p = document.createElement('p');
  s.dataset.i18n = 'fq' + i; p.dataset.i18n = 'fa' + i; d.append(s, p); faq.append(d);
}
initI18n();
