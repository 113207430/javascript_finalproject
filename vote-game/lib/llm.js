// 唯一會碰到語言模型的地方。前端不能直接呼叫，只走 /api。
// 模型只補一句現場氣氛，不判定選票，也看不到答案。

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";

const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(here, "..", ".env");

function loadEnv() {
  if (!fs.existsSync(envFile)) return;
  const text = fs.readFileSync(envFile, "utf8");
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    const quoted =
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"));
    if (quoted) value = value.slice(1, -1);
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnv();

function createModel() {
  const options = {
    model: process.env.OPENAI_MODEL || "未設定",
    temperature: 0.4,
  };
  if (process.env.OPENAI_API_KEY) options.apiKey = process.env.OPENAI_API_KEY;
  if (process.env.OPENAI_BASE_URL) {
    options.configuration = { baseURL: process.env.OPENAI_BASE_URL };
  }
  return new ChatOpenAI(options);
}

export let model = null;
try {
  model = createModel();
} catch (error) {
  console.error("語言模型沒有建立：", error.message);
}

const crowdSchema = z.object({
  line: z.string().min(2).max(40),
});

export function llmReady() {
  return Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL);
}

// 固定台詞是主文，模型只多加一句氣氛。失敗就只用固定台詞，遊戲仍可進行。
export async function narrateEvent(event) {
  if (event.narrate === false || !model || !llmReady()) return event.text;
  try {
    const structured = model.withStructuredOutput(crowdSchema);
    const result = await structured.invoke(
      [
        {
          role: "system",
          content:
            "你在虛構的開票所寫旁白。用繁體中文，只形容氣氛。不要判斷選票有效或無效，不要提到候選人、號碼或標準答案。",
        },
        {
          role: "user",
          content: `現場狀況是「${event.title}」。寫一句不超過 40 字的旁白。`,
        },
      ],
      { signal: AbortSignal.timeout(8000) }
    );
    const line = result && typeof result.line === "string" ? result.line.trim() : "";
    if (!line) return event.text;
    return `${event.text}（${line}）`;
  } catch (error) {
    console.error("事件旁白改用固定台詞：", error.message);
    return event.text;
  }
}
