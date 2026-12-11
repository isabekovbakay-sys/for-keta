/**
 * Wish relay (Google Apps Script).
 * The game posts her wish here, and this script forwards it to your Telegram.
 * Your bot token stays inside this script in your Google account: it is not in the game or on GitHub.
 *
 * Setup (once), details in README.md:
 *   1. Paste your bot token into BOT_TOKEN below.
 *   2. In Telegram open your bot and press Start.
 *   3. Run the function "setup" here (it finds your chat and sends you a test message).
 *   4. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 *   5. Copy the web app address (ends with /exec) into js/config.js → wishInbox.
 */

const BOT_TOKEN = 'PASTE_YOUR_BOT_TOKEN_HERE';
const MAX_PER_HOUR = 20;   // simple protection: the address is public, so strangers could post to it

function doPost(e) {
  try {
    const data = JSON.parse((e.postData && e.postData.contents) || '{}');
    const wish = String(data.wish || '').trim().slice(0, 600);
    if (!wish) return reply('empty');

    const cache = CacheService.getScriptCache();
    const count = Number(cache.get('count') || 0);
    if (count >= MAX_PER_HOUR) return reply('busy');
    cache.put('count', String(count + 1), 3600);

    const chat = PropertiesService.getScriptProperties().getProperty('CHAT_ID');
    if (!chat) return reply('not set up');
    const name = String(data.name || 'Her').slice(0, 40);
    const when = data.at ? '\n\n' + String(data.at).slice(0, 80) : '';
    send(chat, '🌠 ' + name + "'s New Year wish:\n\n" + wish + when);
    return reply('ok');
  } catch (err) {
    return reply('error');
  }
}

function doGet() {
  return reply('The wish relay is running.');
}

// Run this once from the editor after pressing Start in your bot.
function setup() {
  const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/getUpdates', { muteHttpExceptions: true });
  const body = JSON.parse(res.getContentText());
  if (!body.ok) throw new Error('Telegram did not accept the token. Check BOT_TOKEN.');
  const update = (body.result || []).reverse().find(function (u) { return u.message && u.message.chat; });
  if (!update) throw new Error('Open your bot in Telegram, press Start (or send it any message), then run setup again.');
  const chat = String(update.message.chat.id);
  PropertiesService.getScriptProperties().setProperty('CHAT_ID', chat);
  send(chat, 'The wish relay is connected ✓  Her wish will arrive in this chat.');
}

function send(chat, text) {
  UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/sendMessage', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ chat_id: chat, text: text }),
    muteHttpExceptions: true,
  });
}

function reply(text) {
  return ContentService.createTextOutput(text);
}
