// Automatic delivery of her wish to his Telegram.
//
// How it travels: the wish is encrypted here, on her phone, with a public key (config.wishKey).
// The sealed text is dropped into a mailbox (config.wishInbox). A small courier that runs on
// GitHub (tools/wish-courier.mjs, every few minutes) picks it up, opens it with the private key
// and sends it to Telegram. Nobody in between can read it, and no bot token lives in this site.
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function seal(publicKeyB64, text) {
  const pub = await crypto.subtle.importKey('spki', unb64(publicKeyB64), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(text));
  const key = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, await crypto.subtle.exportKey('raw', aes));
  return `wish1.${b64(key)}.${b64(iv)}.${b64(body)}`;
}

export async function deliverWish(game, text) {
  const { cfg, state } = game;
  text = (text || '').trim();
  if (!cfg.wishInbox || !cfg.wishKey || !text) return false;
  if (state.wishDelivered === text) return true;
  try {
    const letter = JSON.stringify({ wish: text, name: cfg.name || '', at: new Date().toString() });
    const res = await fetch(cfg.wishInbox, { method: 'POST', body: await seal(cfg.wishKey, letter), keepalive: true });
    if (!res.ok) return false;
    state.wishDelivered = text;
    game.save();
    return true;
  } catch (_) {
    return false;
  }
}
