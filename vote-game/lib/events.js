// 開票過程的突發事件。選項造成的信任度變化是固定的，不交給模型決定。

import { shuffle } from "./ballots.js";

export const START_TRUST = 70;

export const EVENTS = [
  {
    id: "observer-challenge",
    title: "監票民眾質疑",
    text: "監票的民眾舉手：「你這張該不會圈到框外面了吧？要不要直接唱無效？」",
    choices: [
      {
        id: "show",
        label: "把選票舉高，讓大家看清圈記再唱",
        trust: 8,
        reply: "你把選票對準燈光舉高，質疑的人點點頭，退回監票線後面。",
      },
      {
        id: "silence",
        label: "請對方不要插話",
        trust: -6,
        reply: "現場安靜下來，但有人交頭接耳，覺得唱票員不願意說明。",
      },
      {
        id: "give-in",
        label: "為了平息爭論，改口唱無效",
        trust: -12,
        reply: "爭論停了，可是黑板上的紀錄並沒有改。監票的人覺得你只是在安撫場面。",
      },
    ],
  },
  {
    id: "coworker-stack",
    title: "同事整票",
    text: "有民眾提醒剛才檢票管理員把剛從票匭拿出來的一疊選票在手上分類整理",
    narrate: false,
    choices: [
      {
        id: "check",
        label: "請同事暫停動作，應從票匭逐張檢取，立即轉交唱票管理員一張一張唱票",
        trust: 8,
        reply: "你們逐張檢取、唱票。現場的人覺得你們很專業。",
      },
      {
        id: "continue",
        label: "先繼續唱，等一下再說",
        trust: -7,
        reply: "你繼續往下唱。有人繼續盯著檢票管理員的手，信任度往下掉。",
      },
      {
        id: "blame",
        label: "當眾責怪同事",
        trust: -4,
        reply: "再也沒看到整票行為了，可是開票所裡的聲音變得很衝。",
      },
    ],
  },
  {
    id: "stamp-argument",
    title: "印章蓋一半",
    text: "有人主張：圈選章沒有蓋滿，就是無效票，不該算給任何人。",
    choices: [
      {
        id: "explain",
        label: "說明：蓋不完全但看得出是一位，仍算有效",
        trust: 8,
        reply: "你指出圓印雖缺一角，仍落在同一格裡。在場的人聽完規則後安靜下來。",
      },
      {
        id: "agree",
        label: "同意對方，把沒蓋滿一律當無效",
        trust: -10,
        reply: "你口頭答應了，但已經唱上黑板的票沒有改。兩邊都覺得規則被隨口改掉。",
      },
      {
        id: "ignore",
        label: "不回應，直接唱下一張",
        trust: -3,
        reply: "你低下頭繼續唱。疑問還留在現場，沒有被回答。",
      },
    ],
  },
];

// 第 5、10、15 張唱完後各插入一個事件。事件不改黑板，只改信任度。
export const EVENT_AFTER = [5, 10, 15];

export function clampTrust(value) {
  if (value < 0) return 0;
  if (value > 100) return 100;
  return value;
}

export function eventAtCount(callCount) {
  return EVENT_AFTER.includes(callCount);
}

export function eventView(event, text) {
  // 每次出事件都重新洗牌，正確應對就不會永遠排在第一個。
  const choices = [];
  for (const choice of shuffle(event.choices)) {
    choices.push({ id: choice.id, label: choice.label });
  }
  return {
    id: event.id,
    title: event.title,
    text,
    choices,
  };
}

export function applyEventChoice(event, choiceId) {
  for (const choice of event.choices) {
    if (choice.id === choiceId) {
      return { trustDelta: choice.trust, reply: choice.reply };
    }
  }
  return null;
}