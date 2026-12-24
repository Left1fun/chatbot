export default async (req) => {
  // Совместимость с GET-запросами проверки, избегаем ошибок парсинга пустого тела
  if (req.method !== "POST") {
    return new Response("Function running", { status: 200 });
  }

  try {
    const update = await req.json();
    const token = process.env.BOT_TOKEN;

    // Обрабатываем только текстовые сообщения
    if (update.message && update.message.text) {
      const chatId = update.message.chat.id;
      const text = update.message.text;

      let reply;
      if (text === "/start") {
        reply = "Привет! Я эхо-бот. Отправь мне любое сообщение, и я повторю его.";
      } else {
        reply = `Вы сказали: ${text}`;
      }

      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: reply }),
      });
    }

    return new Response("OK", { status: 200 });
  } catch (err) {
    console.error("Ошибка webhook:", err);
    return new Response("Error", { status: 500 });
  }
};
