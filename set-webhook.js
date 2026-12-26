// ============================================================
//  Установка webhook для бота жалоб
//  Запуск:  npm run set-webhook
//  Нужно задать переменные окружения (или .env, см. README):
//    BOT_TOKEN     — токен от @BotFather
//    SITE_URL      — адрес сайта на Netlify, напр. https://my-bot.netlify.app
//    WEBHOOK_SECRET — секретная строка (можно сгенерировать командой из README)
// ============================================================

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// Простейшая загрузка .env из корня проекта (если файла нет — не страшно)
const envPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}

const { BOT_TOKEN } = process.env;

if (!BOT_TOKEN) {
  console.error("✗ Не задан BOT_TOKEN.");
  console.error("  Пример: BOT_TOKEN=123:ABC npm run set-webhook");
  process.exit(1);
}

// Режим --info: только показать текущее состояние webhook и выйти
if (process.argv.includes("--info")) {
  fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`)
    .then((r) => r.json())
    .then((res) => {
      if (!res.ok) {
        console.error("✗ Ошибка Telegram:", res.description);
        process.exit(1);
      }
      console.log(JSON.stringify(res.result, null, 2));
      console.log(
        "\nurl должен совпадать с адресом вашей функции,",
        "pending_update_count не должен расти."
      );
    });
  return;
}

const { SITE_URL, WEBHOOK_SECRET } = process.env;

if (!SITE_URL) {
  console.error("✗ Не задан SITE_URL.");
  console.error("  Пример: BOT_TOKEN=123:ABC SITE_URL=https://my-bot.netlify.app npm run set-webhook");
  process.exit(1);
}

const url =
  SITE_URL.replace(/\/+$/, "") + "/.netlify/functions/webhook";

const params = new URLSearchParams({ url });
if (WEBHOOK_SECRET) params.set("secret_token", WEBHOOK_SECRET);

fetch(`https://api.telegram.org/bot${BOT_TOKEN}/setWebhook?${params}`)
  .then((r) => r.json())
  .then((res) => {
    if (res.ok) {
      console.log("✓ Webhook установлен:", url);
      if (WEBHOOK_SECRET) console.log("✓ Секретный заголовок включён");
      console.log("\nПроверка статуса: BOT_TOKEN=<токен> npm run set-webhook -- --info");
    } else {
      console.error("✗ Ошибка Telegram:", res.description);
      process.exit(1);
    }
  });
