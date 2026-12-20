// HTTP API。選票正解只放在伺服器的這一局裡，回應給前端的是畫圖資料與結算。

import express from "express";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { judgeBallot, summarize, CHOICES, RULE_LABELS } from "../lib/judge.js";
import { createDeck, toPublicBallot } from "../lib/ballots.js";
import { narrateEvent } from "../lib/llm.js";
import {
  START_TRUST,
  EVENTS,
  clampTrust,
  eventAtCount,
  eventView,
  applyEventChoice,
} from "../lib/events.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const boardFile = process.env.VERCEL
  ? path.join("/tmp", "leaderboard.json")
  : path.join(here, "..", "data", "leaderboard.json");

export const api = express.Router();

// 重開伺服器就清空。課堂示範用不寫進硬碟。
const sessions = {};
let boardQueue = Promise.resolve();

function cleanName(input) {
  if (typeof input !== "string") return "";
  return input.trim().replace(/[<>]/g, "").slice(0, 12);
}

function emptyCounts() {
  return { 1: 0, 2: 0, 3: 0, invalid: 0 };
}

function nextBallotPayload(session) {
  const ballot = session.ballots[session.calls.length];
  return {
    index: session.calls.length + 1,
    total: session.ballots.length,
    ballot: toPublicBallot(ballot),
  };
}

function withBoard(task) {
  const run = boardQueue.then(task, task);
  boardQueue = run.then(
    () => {},
    () => {}
  );
  return run;
}

async function readBoard() {
  try {
    const text = await fs.readFile(boardFile, "utf8");
    const data = JSON.parse(text);
    if (!Array.isArray(data)) return [];
    return data;
  } catch (error) {
    return [];
  }
}

function byRank(a, b) {
  if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
  if (b.trust !== a.trust) return b.trust - a.trust;
  return a.avgSeconds - b.avgSeconds;
}

async function saveScore(entry) {
  return withBoard(async () => {
    const list = await readBoard();
    list.push(entry);
    list.sort(byRank);
    const top = list.slice(0, 10);
    await fs.writeFile(boardFile, `${JSON.stringify(top, null, 2)}\n`);
    return top;
  });
}

async function finishSession(session) {
  const official = emptyCounts();
  for (const ballot of session.ballots) {
    const judged = judgeBallot(ballot);
    official[judged.choice] += 1;
  }
  const summary = summarize(session.calls, session.trust);
  summary.name = session.name;
  summary.official = official;
  summary.called = { ...session.counts };
  // 結算才公開：唱錯的那幾張選票、你唱的、正解、判定原因。
  summary.wrongBallots = [];
  session.calls.forEach((call, i) => {
    if (call.finalChoice === call.expected) return;
    summary.wrongBallots.push({
      ballot: toPublicBallot(session.ballots[i]),
      called: call.finalChoice,
      expected: call.expected,
      rule: RULE_LABELS[call.rule] || "",
    });
  });
  try {
    summary.leaderboard = await saveScore({
      name: session.name,
      accuracy: summary.accuracy,
      firstTryRate: summary.firstTryRate,
      corrections: summary.corrections,
      avgSeconds: Math.round(summary.avgSeconds * 10) / 10,
      trust: session.trust,
      at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("排行榜沒寫入：", error.message);
    summary.leaderboard = await readBoard();
  }
  return summary;
}

api.get("/leaderboard", async (req, res) => {
  const list = await readBoard();
  res.json(list);
});

api.post("/sessions", (req, res) => {
  const name = cleanName(req.body && req.body.name);
  if (!name) return res.status(400).json({ error: "請先留下名字" });
  const id = crypto.randomUUID();
  const session = {
    id,
    name,
    ballots: createDeck(),
    calls: [],
    counts: emptyCounts(),
    trust: START_TRUST,
    eventIndex: 0,
    pendingEvent: null,
    finished: false,
  };
  sessions[id] = session;
  res.json({
    id,
    name,
    trust: session.trust,
    counts: session.counts,
    finished: false,
    ...nextBallotPayload(session),
  });
});

api.post("/sessions/:id/calls", async (req, res) => {
  const session = sessions[req.params.id];
  if (!session) return res.status(404).json({ error: "找不到這一局" });
  if (session.pendingEvent) return res.status(409).json({ error: "請先回應現場狀況" });
  if (session.finished) return res.status(409).json({ error: "這一局已經結束" });

  const ballot = session.ballots[session.calls.length];
  const body = req.body || {};
  if (!ballot || body.ballotId !== ballot.id) {
    return res.status(400).json({ error: "選票對不上，請重新整理" });
  }

  const finalChoice = body.finalChoice;
  const firstChoice = body.firstChoice || finalChoice;
  if (!CHOICES.includes(finalChoice) || !CHOICES.includes(firstChoice)) {
    return res.status(400).json({ error: "選項不正確" });
  }

  let corrections = Number(body.corrections);
  if (!Number.isInteger(corrections) || corrections < 0 || corrections > 30) {
    return res.status(400).json({ error: "更正次數不正確" });
  }
  if (firstChoice !== finalChoice && corrections === 0) corrections = 1;

  let ms = Number(body.ms);
  if (!Number.isFinite(ms) || ms < 0) ms = 0;
  if (ms > 180000) ms = 180000;

  const judged = judgeBallot(ballot);
  session.calls.push({
    firstChoice,
    finalChoice,
    expected: judged.choice,
    rule: judged.rule,
    corrections,
    ms,
    correct: finalChoice === judged.choice,
  });
  session.counts[finalChoice] += 1;

  const payload = {
    counts: session.counts,
    trust: session.trust,
    finished: false,
  };

  if (session.calls.length >= session.ballots.length) {
    session.finished = true;
    payload.finished = true;
    payload.result = await finishSession(session);
    return res.json(payload);
  }

  if (eventAtCount(session.calls.length) && session.eventIndex < EVENTS.length) {
    const event = EVENTS[session.eventIndex];
    session.eventIndex += 1;
    session.pendingEvent = event;
    const text = await narrateEvent(event);
    payload.event = eventView(event, text);
    return res.json(payload);
  }

  Object.assign(payload, nextBallotPayload(session));
  return res.json(payload);
});

api.post("/sessions/:id/events", async (req, res) => {
  const session = sessions[req.params.id];
  if (!session) return res.status(404).json({ error: "找不到這一局" });
  const event = session.pendingEvent;
  if (!event) return res.status(409).json({ error: "現在沒有待處理的狀況" });

  const body = req.body || {};
  if (body.eventId !== event.id) {
    return res.status(400).json({ error: "狀況對不上" });
  }
  const applied = applyEventChoice(event, body.choiceId);
  if (!applied) return res.status(400).json({ error: "沒有這個回應" });

  session.trust = clampTrust(session.trust + applied.trustDelta);
  session.pendingEvent = null;

  const payload = {
    trust: session.trust,
    reply: applied.reply,
    finished: false,
  };

  if (session.calls.length >= session.ballots.length) {
    session.finished = true;
    payload.finished = true;
    payload.result = await finishSession(session);
    return res.json(payload);
  }

  Object.assign(payload, nextBallotPayload(session));
  return res.json(payload);
});