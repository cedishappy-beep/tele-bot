const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const BASE_URL = process.env.BASE_URL;

const TG = `https://api.telegram.org/bot${TELEGRAM_TOKEN}`;
const seen = new Set();

function alreadySeen(id) {
  if (seen.has(id)) return true;
  seen.add(id);
  setTimeout(() => seen.delete(id), 600000);
  return false;
}

async function askAI(text) {
  try {
    const res = await axios.post(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        model: "openrouter/auto",
        messages: [
          { role: "system", content: "Reply briefly." },
          { role: "user", content: text }
        ],
        max_tokens: 100
      },
      {
        headers: {
          Authorization: "Bearer " + OPENROUTER_API_KEY,
          "Content-Type": "application/json"
        }
      }
    );

    return res.data.choices?.[0]?.message?.content || "No reply.";
  } catch (e) {
    return "AI error.";
  }
}

async function send(chatId, text) {
  await axios.post(`${TG}/sendMessage`, {
    chat_id: chatId,
    text: String(text).slice(0, 3900)
  });
}

app.get("/", (req, res) => {
  res.send("Bot running");
});

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.get("/set-webhook", async (req, res) => {
  const url = `${BASE_URL}/webhook`;
  const r = await axios.post(`${TG}/setWebhook`, { url });
  res.json(r.data);
});

app.post("/webhook", async (req, res) => {
  res.send("OK");

  const update = req.body;
  if (!update || !update.update_id) return;
  if (alreadySeen(update.update_id)) return;
  if (!update.message) return;

  const chatId = update.message.chat.id;
  const text = (update.message.text || "").trim();
  if (!text) return;

  const reply =
    text === "/start"
      ? "Bot is working. Ask me anything."
      : await askAI(text);

  await send(chatId, reply);
});

app.listen(PORT, () => {
  console.log("Bot running on port", PORT);
});