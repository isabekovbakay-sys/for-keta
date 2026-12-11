// Automatic delivery of her wish: the page posts it to a small relay (config.wishInbox),
// and the relay forwards it to his Telegram. The bot token lives only inside the relay,
// never in this site. See tools/wish-relay.gs and the README.
export function deliverWish(game, text) {
  const { cfg, state } = game;
  const url = cfg.wishInbox;
  text = (text || '').trim();
  if (!url || !text) return Promise.resolve(false);
  if (state.wishDelivered === text) return Promise.resolve(true);
  const body = JSON.stringify({ wish: text, name: cfg.name || '', at: new Date().toString() });
  // text/plain + no-cors: the simplest request a browser will send to another site without asking first
  return fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, keepalive: true })
    .then(() => { state.wishDelivered = text; game.save(); return true; })
    .catch(() => false);
}

export const autoDelivery = (game) => !!game.cfg.wishInbox;
