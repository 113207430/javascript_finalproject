// 開票所網站。靜態檔在 public/，唱票與事件都走 /api。

import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { api } from "./routes/api.js";
import { llmReady } from "./lib/llm.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use("/api", api);
app.use(express.static(path.join(here, "public")));

if (!process.env.VERCEL) {
  app.listen(port, () => {
    const llmState = llmReady() ? "已設定" : "未設定，事件使用固定台詞";
    console.log(`開票所 http://localhost:${port}`);
    console.log(`LLM：${llmState}`);
  });
}

export default app;