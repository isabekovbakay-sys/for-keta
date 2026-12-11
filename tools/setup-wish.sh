#!/usr/bin/env bash
# Connects your Telegram bot to the wish courier. Run it once, in your own terminal:
#   bash ~/Projects/new-year-adventure/tools/setup-wish.sh
# The token, your chat number and the private key go straight into the repository's encrypted
# secrets; the token is not saved in any file.
set -euo pipefail
REPO=isabekovbakay-sys/for-keta

echo "1) В Telegram напиши @BotFather: /newbot, придумай имя и ник бота."
read -rsp "2) Вставь сюда токен, который он прислал, и нажми Enter (он не будет виден): " TOKEN
echo
ME=$(curl -s "https://api.telegram.org/bot${TOKEN}/getMe")
BOT=$(printf '%s' "$ME" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d['result']['username'] if d.get('ok') else '')")
[ -n "$BOT" ] || { echo "Telegram не принял токен. Проверь, что скопировал его целиком."; exit 1; }
echo "   Бот найден: @${BOT}"
echo "3) Открой https://t.me/${BOT} и нажми Start. Жду..."
CHAT=""
for _ in $(seq 1 60); do
  CHAT=$(curl -s "https://api.telegram.org/bot${TOKEN}/getUpdates" | python3 -c "
import json,sys
d=json.load(sys.stdin)
ms=[u['message'] for u in d.get('result',[]) if 'message' in u and u['message'].get('chat',{}).get('type')=='private']
print(ms[-1]['chat']['id'] if ms else '')")
  [ -n "$CHAT" ] && break
  sleep 3
done
[ -n "$CHAT" ] || { echo "Не дождался нажатия Start. Нажми Start в боте и запусти скрипт ещё раз."; exit 1; }
KEY="$(dirname "$0")/.wish-private.pem"
[ -f "$KEY" ] || { echo "Не найден файл ключа $KEY"; exit 1; }
gh secret set WISH_PRIVATE_KEY -R "$REPO" < "$KEY"
printf '%s' "$TOKEN" | gh secret set BOT_TOKEN -R "$REPO"
printf '%s' "$CHAT" | gh secret set CHAT_ID -R "$REPO"
curl -s -o /dev/null "https://api.telegram.org/bot${TOKEN}/sendMessage" --data-urlencode "chat_id=${CHAT}" --data-urlencode "text=The wish courier is connected ✓  Keta's wish will arrive in this chat."
echo "Готово: бот прислал тебе проверочное сообщение, желание будет приходить в этот чат."
