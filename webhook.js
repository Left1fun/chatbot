// ============================================================
//  Бот жалоб для игры — Telegram webhook на Netlify Functions
//  Что делает:
//    1. Игрок пишет боту сообщение (жалобу)
//    2. Бот присылает ВАМ копию текста + имя, @username, ID автора
//    3. Бот отвечает игроку подтверждением
//  Все тексты собраны внизу файла в константах TEXTS —
//  поменяйте их под себя, остальной код трогать не нужно.
// ============================================================

const API = "https://api.telegram.org";

// ---------- Служебные утилиты ----------

function json(body, statusCode = 200) {
  return { statusCode, body: JSON.stringify(body) };
}

// Отправка любого метода в Telegram Bot API
async function callTelegram(token, method, payload) {
  const res = await fetch(`${API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

// Первые N символов текста — для логов и заголовка
function preview(text, max = 120) {
  if (!text) return "";
  return text.length > max ? text.slice(0, max) + "…" : text;
}

// ---------- Обработка одного обновления ----------

async function handleUpdate(token, update) {
  const msg = update.message || update.edited_message;
  if (!msg || !msg.text) return; // реагируем только на текстовые сообщения

  const from = msg.from || {};
  const chatId = msg.chat.id; // у личных чатов chat.id == from.id

  // --- 1. Ответ на /start ---
  if (msg.text.startsWith("/start")) {
    await callTelegram(token, "sendMessage", {
      chat_id: chatId,
      text: TEXTS.start,
    });
    return;
  }

  // --- 2. Пересылка жалобы владельцу ---
  const ownerChat = process.env.OWNER_CHAT_ID;

  // Строка с автором: имя + @username + ID (всё, что найдётся)
  const nameParts = [];
  if (from.first_name) nameParts.push(from.first_name);
  if (from.last_name) nameParts.push(from.last_name);
  let author = nameParts.join(" ") || "без имени";
  if (from.username) author += ` (@${from.username})`;
  author += ` — ID ${from.id}`;

  const complaint = [
    `📩 Новая жалоба`,
    ``,
    `👤 Автор: ${author}`,
    ``,
    `💬 Сообщение:`,
    msg.text,
  ].join("\n");

  await callTelegram(token, "sendMessage", {
    chat_id: ownerChat,
    text: complaint,
  });

  // --- 3. Подтверждение игроку ---
  await callTelegram(token, "sendMessage", {
    chat_id: chatId,
    text: TEXTS.thanks,
  });

  console.log(`Жалоба переслана: ${preview(msg.text)} (от ${from.id})`);
}

// ---------- Тексты бота (поменяйте под себя) ----------

const TEXTS = {
  // Ответ на /start — игрок пишет /start и видит это приветствие
  start:
    "Привет! Это бот поддержки игры.\n" +
    "Напиши сюда свою жалобу или вопрос одним сообщением — " +
    "я передам его разработчику и вернусь с ответом.\n\n" +
    "Пиши сразу по делу: что случилось, когда и как тебя найти в игре.",

  // Подтверждение после отправки жалобы
  thanks:
    "Спасибо! Твоё сообщение получено и передано разработчику. " +
    "Если понадобится уточнение — я напишу тебе здесь.",
};

// ---------- Точка входа webhook ----------

exports.handler = async (event) => {
  // GET-запросы: health-check для внешнего пинга (UptimeRobot и т.п.)
  if (event.httpMethod === "GET") {
    return { statusCode: 200, body: "OK — complaint bot is running" };
  }

  if (event.httpMethod !== "POST") {
    return json({ ok: true });
  }

  // Проверка секретного заголовка Telegram (если задан WEBHOOK_SECRET)
  const secret = event.headers["x-telegram-bot-api-secret-token"];
  if (process.env.WEBHOOK_SECRET && secret !== process.env.WEBHOOK_SECRET) {
    return { statusCode: 403, body: "Forbidden" };
  }

  // Гарантируем наличие OWNER_CHAT_ID — без него бот не знает, куда слать жалобы
  if (!process.env.OWNER_CHAT_ID) {
    console.error("Не задана переменная окружения OWNER_CHAT_ID");
    return { statusCode: 500, body: "OWNER_CHAT_ID is not set" };
  }

  try {
    const update = JSON.parse(event.body);
    await handleUpdate(process.env.BOT_TOKEN, update);
    // Telegram ждёт быстрый 200 — шлём его сразу после обработки
    return { statusCode: 200, body: "" };
  } catch (e) {
    // Ошибку логируем, но всё равно отвечаем 200, чтобы Telegram
    // не пытался доставить это же обновление повторно
    console.error("Ошибка обработки обновления:", e);
    return { statusCode: 200, body: "" };
  }
};
