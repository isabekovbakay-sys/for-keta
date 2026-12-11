// The wish courier. Runs on GitHub every few minutes (.github/workflows/wish-courier.yml):
// looks into the mailbox, opens new sealed wishes with the private key and sends them to Telegram.
// It never prints a wish: the run logs of a public repository are public.
//
// Needs three repository secrets: WISH_PRIVATE_KEY (set already), BOT_TOKEN and CHAT_ID
// (set by tools/setup-wish.sh). DRY_RUN=1 only counts what it would send.
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(join(ROOT, 'js', 'config.js'), 'utf8'), sandbox);
const INBOX = sandbox.window.CONFIG.wishInbox;
const { WISH_PRIVATE_KEY, BOT_TOKEN, CHAT_ID } = process.env;
const DRY = process.env.DRY_RUN === '1';
const MAX_PER_RUN = 5;

if (!INBOX) { console.log('No mailbox in config.js, nothing to do.'); process.exit(0); }
if (!WISH_PRIVATE_KEY) { console.log('WISH_PRIVATE_KEY is not set, nothing to do.'); process.exit(0); }
if (!DRY && (!BOT_TOKEN || !CHAT_ID)) { console.log('The Telegram bot is not connected yet (run tools/setup-wish.sh). Wishes stay in the mailbox for 12 hours.'); process.exit(0); }

function open(sealed) {
  const [tag, k, iv, body] = sealed.split('.');
  if (tag !== 'wish1') throw new Error('not a wish');
  const key = crypto.privateDecrypt({ key: WISH_PRIVATE_KEY, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(k, 'base64'));
  const data = Buffer.from(body, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  d.setAuthTag(data.subarray(data.length - 16));
  return JSON.parse(Buffer.concat([d.update(data.subarray(0, data.length - 16)), d.final()]).toString('utf8'));
}

const res = await fetch(`${INBOX}/json?poll=1&since=all`);
if (!res.ok) { console.log('Mailbox answered', res.status); process.exit(1); }
const messages = (await res.text()).split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((m) => m.event === 'message');
const carried = new Set(messages.filter((m) => m.message.startsWith('ack.')).map((m) => m.message.slice(4)));
const waiting = messages.filter((m) => m.message.startsWith('wish1.') && !carried.has(m.id));

let sent = 0, unreadable = 0;
for (const m of waiting.slice(0, MAX_PER_RUN)) {
  let letter;
  try { letter = open(m.message); } catch (_) { unreadable++; continue; }
  const wish = String(letter.wish || '').trim().slice(0, 900);
  if (!wish) { unreadable++; continue; }
  if (!DRY) {
    const name = String(letter.name || 'Her').slice(0, 40);
    const when = letter.at ? `\n\n${String(letter.at).slice(0, 80)}` : '';
    const tg = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: CHAT_ID, text: `🌠 ${name}'s New Year wish:\n\n${wish}${when}` }),
    });
    if (!tg.ok) { console.log('Telegram refused the message:', tg.status); process.exit(1); }
    await fetch(INBOX, { method: 'POST', body: `ack.${m.id}` });   // mark as carried
  }
  sent++;
}
console.log(`${waiting.length} waiting, ${sent} ${DRY ? 'would be sent' : 'sent'}, ${unreadable} unreadable.`);
