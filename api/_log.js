// Activity log: one small record per action, saying who did what and when. Records are only ever added.
import crypto from 'node:crypto';
import { writeJson } from './_lib.js';

export async function logAction(user, action, target = '', detail = '') {
  try {
    const at = new Date().toISOString();
    const name = `logs/${at.replace(/[-:.TZ]/g, '')}-${crypto.randomBytes(4).toString('hex')}.json`;
    await writeJson(name, { at, by: user ? user.username : '', name: user ? user.name : '', role: user ? user.role : '', action, target: String(target).slice(0, 200), detail: String(detail).slice(0, 300) }, { overwrite: false });
  } catch (e) { console.error(e); }   // a failed log entry must not stop the action itself
}
