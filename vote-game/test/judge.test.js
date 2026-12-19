// 唱票規則與結算的測試。用 node:test，不送答案給前端。

import test from "node:test";
import assert from "node:assert/strict";
import { judgeBallot, summarize, CHOICES, RULE_LABELS } from "../lib/judge.js";
import { createDeck, toPublicBallot, PLACE } from "../lib/ballots.js";

// 票面座標已換算到新底圖：測試用同一條公式算出預期位置。
const px = (x) => x * PLACE.s + PLACE.bx;
const py = (y) => y * PLACE.s + PLACE.by;
const sz = (v) => v * PLACE.s;

function sample(extra) {
  return {
    official: true,
    torn: false,
    signature: false,
    privateMark: null,
    writing: false,
    altered: false,
    marks: [],
    ...extra,
  };
}

test("使用官方圈選章清楚圈一位", () => {
  const result = judgeBallot(
    sample({ marks: [{ place: "candidate", candidate: "2", kind: "stamp" }] })
  );
  assert.deepEqual(result, { choice: "2", rule: "clear-stamp" });
});

test("官方圈選章圖樣為正圓、垂直直徑及由圓心斜向左下的線", () => {
  const drawings = createDeck().map((ballot) => toPublicBallot(ballot).drawings);
  const hasOfficialStamp = drawings.some((ops) => {
    const circle = ops.some(
      (op) => op.op === "ellipse" && op.x === px(126) && op.y === py(112) && op.w === sz(24) && op.h === sz(24) && op.stroke === "#c4372f"
    );
    const verticalDiameter = ops.some(
      (op) => op.op === "line" && op.x1 === px(126) && op.y1 === py(100) && op.x2 === px(126) && op.y2 === py(124) && op.stroke === "#c4372f"
    );
    const diagonal = ops.some(
      (op) => op.op === "line" && op.x1 === px(126) && op.y1 === py(112) && op.x2 === px(117.5) && op.y2 === py(120.5) && op.stroke === "#c4372f"
    );
    return circle && verticalDiameter && diagonal;
  });

  assert.equal(hasOfficialStamp, true);
  assert.equal(
    drawings.some((ops) => ops.some((op) => op.op === "poly" && op.stroke === "#c4372f")),
    false
  );
});

test("票面比例與底圖相同（1920×1080 = 16:9），框線文字由底圖負責", () => {
  const ballot = toPublicBallot(createDeck()[0]);
  assert.equal(ballot.paper.w / ballot.paper.h, 1920 / 1080);
  assert.equal(ballot.drawings.some((op) => op.op === "rect" && op.w > 300), false);
});

test("圈選後塗改使用完整票面尺寸的我不要了 PNG 疊圖", () => {
  const ballot = toPublicBallot(createDeck().find((item) => item.altered));
  const overlay = ballot.drawings.find((op) => op.op === "asset" && op.src === "mark-07");
  assert.ok(overlay);
  assert.deepEqual(overlay, {
    op: "asset",
    src: "mark-07",
    x: 0,
    y: 0,
    w: ballot.paper.w,
    h: ballot.paper.h,
  });
  assert.equal(ballot.drawings.at(-1), overlay);
});

test("指印使用橢圓外弧與開口螺旋線", () => {
  const ballot = createDeck().find((item) => item.privateMark === "fingerprint");
  assert.ok(ballot);
  const drawings = toPublicBallot(ballot).drawings;
  const ridges = drawings.filter((op) => op.op === "arc" && op.x === px(210) && op.y === py(112));
  const spiral = drawings.find((op) => op.op === "polyline");
  assert.equal(ridges.length, 3);
  assert.ok(spiral);
  assert.equal(spiral.points.length, 97);
  assert.notDeepEqual(spiral.points[0], spiral.points.at(-1));
});

test("撕角擴大並呈現不規則撕裂邊", () => {
  const ballot = createDeck().find((item) => item.torn);
  assert.ok(ballot);
  const tear = toPublicBallot(ballot).drawings.find(
    (op) => op.op === "poly" && op.fill === "#e7d7bd"
  );
  assert.ok(tear);
  assert.equal(tear.points.length, 11);
  assert.ok(Math.min(...tear.points.map((point) => point[0])) < 920);
  assert.ok(Math.min(...tear.points.map((point) => point[1])) < 460);
});

test("污漬包含不規則主潑濺與多個小污點", () => {
  const ballot = createDeck().find((item) =>
    item.drawings.some((op) => op.op === "poly" && op.fill === "#51483f")
  );
  assert.ok(ballot);
  const drawings = toPublicBallot(ballot).drawings;
  const splashes = drawings.filter(
    (op) => op.op === "poly" && op.fill === "#51483f"
  );
  const smallStains = drawings.filter(
    (op) => op.op === "ellipse" && op.fill === "#51483f"
  );
  assert.equal(splashes.length, 1);
  assert.ok(splashes[0].points.length >= 16);
  assert.equal(smallStains.length, 5);
});

test("官方圈選章只印出部分但仍可辨識時有效", () => {
  const result = judgeBallot(
    sample({
      marks: [{ place: "candidate", candidate: "1", kind: "stamp", complete: false }],
    })
  );
  assert.deepEqual(result, { choice: "1", rule: "partial-stamp" });
});

test("摺票反印痕跡可辨識候選人時有效", () => {
  const result = judgeBallot(
    sample({ marks: [{ place: "candidate", candidate: "3", kind: "fold" }] })
  );
  assert.deepEqual(result, { choice: "3", rule: "fold-ghost" });
});

test("同一候選人重複圈選仍有效", () => {
  const result = judgeBallot(
    sample({
      marks: [
        { place: "candidate", candidate: "1", kind: "stamp" },
        { place: "candidate", candidate: "1", kind: "stamp" },
      ],
    })
  );
  assert.deepEqual(result, { choice: "1", rule: "clear-stamp" });
});

test("圈印跨入共用空間但可辨識候選人時有效", () => {
  const result = judgeBallot(
    sample({ marks: [{ place: "straddle", candidate: "1", identifiable: true, kind: "stamp" }] })
  );
  assert.deepEqual(result, { choice: "1", rule: "clear-stamp" });
});

test("圈印跨格且無法辨識候選人時無效", () => {
  const result = judgeBallot(
    sample({ marks: [{ place: "straddle", identifiable: false, kind: "stamp" }] })
  );
  assert.deepEqual(result, { choice: "invalid", rule: "unclear-mark" });
});

test("圈選兩位候選人無效", () => {
  const result = judgeBallot(
    sample({
      marks: [
        { place: "candidate", candidate: "1", kind: "stamp" },
        { place: "candidate", candidate: "2", kind: "stamp" },
      ],
    })
  );
  assert.deepEqual(result, { choice: "invalid", rule: "multi" });
});

test("選票其他位置有一般印泥痕且圈選仍可辨識時有效", () => {
  const result = judgeBallot(
    sample({
      marks: [
        { place: "candidate", candidate: "2", kind: "stamp" },
        { place: "outside", kind: "ink" },
      ],
    })
  );
  assert.deepEqual(result, { choice: "2", rule: "clear-stamp" });
});

test("圈在候選人欄外而無法辨識時無效", () => {
  const result = judgeBallot(sample({ marks: [{ place: "outside", kind: "stamp" }] }));
  assert.deepEqual(result, { choice: "invalid", rule: "unclear-mark" });
});

test("未使用官方圈選工具無效", () => {
  const result = judgeBallot(
    sample({ marks: [{ place: "candidate", candidate: "3", kind: "hand" }] })
  );
  assert.deepEqual(result, { choice: "invalid", rule: "non-official-tool" });
});

test("非官方選票、簽名、蓋章、指印、文字符號、塗改及撕破不完整均無效", () => {
  const marked = [{ place: "candidate", candidate: "1", kind: "stamp" }];
  assert.equal(judgeBallot(sample({ official: false, marks: marked })).rule, "non-official-ballot");
  assert.equal(judgeBallot(sample({ signature: true, marks: marked })).rule, "signed-name");
  assert.equal(
    judgeBallot(sample({ privateMark: "seal", marks: marked })).rule,
    "private-seal"
  );
  assert.equal(judgeBallot(sample({ privateMark: "fingerprint" })).rule, "fingerprint");
  assert.equal(judgeBallot(sample({ writing: true, marks: marked })).rule, "writing");
  assert.equal(judgeBallot(sample({ altered: true, marks: marked })).rule, "altered");
  assert.equal(judgeBallot(sample({ torn: true, marks: marked })).rule, "torn");
  assert.equal(judgeBallot(sample({ obscured: true, marks: marked })).rule, "unclear-mark");
  assert.equal(
    judgeBallot(sample({ marks: [{ place: "candidate", candidate: "1", kind: "text" }] })).rule,
    "writing"
  );
  assert.equal(
    judgeBallot(sample({ marks: [{ place: "candidate", candidate: "1", kind: "altered" }] })).rule,
    "altered"
  );
});

test("選票完全空白無效", () => {
  const result = judgeBallot(sample({ marks: [] }));
  assert.deepEqual(result, { choice: "invalid", rule: "blank" });
});

test("判定不會改到原來的選票", () => {
  const ballot = sample({
    torn: true,
    marks: [{ place: "candidate", candidate: "1", kind: "stamp" }],
  });
  const copy = structuredClone(ballot);
  judgeBallot(ballot);
  assert.deepEqual(ballot, copy);
});

test("數字編號也當成字串候選人", () => {
  const result = judgeBallot(
    sample({ marks: [{ place: "candidate", candidate: 2, kind: "stamp" }] })
  );
  assert.equal(result.choice, "2");
});

test("結算統計", () => {
  const summary = summarize(
    [
      {
        firstChoice: "1",
        finalChoice: "1",
        expected: "1",
        rule: "clear-stamp",
        corrections: 0,
        ms: 2000,
      },
      {
        firstChoice: "invalid",
        finalChoice: "2",
        expected: "2",
        rule: "fold-ghost",
        corrections: 1,
        ms: 4000,
      },
      {
        firstChoice: "1",
        finalChoice: "1",
        expected: "invalid",
        rule: "torn",
        corrections: 0,
        ms: 3000,
      },
    ],
    64
  );
  assert.equal(summary.total, 3);
  assert.equal(summary.correct, 2);
  assert.ok(Math.abs(summary.accuracy - 2 / 3) < 1e-9);
  assert.ok(Math.abs(summary.firstTryRate - 1 / 3) < 1e-9);
  assert.equal(summary.corrections, 1);
  assert.ok(Math.abs(summary.avgSeconds - 3) < 1e-9);
  assert.deepEqual(summary.errors, [{ rule: "torn", label: "選票撕破致不完整", count: 1 }]);
  assert.equal(summary.trust, 64);
});

test("沒有唱過的結算是零", () => {
  const summary = summarize([], 70);
  assert.equal(summary.accuracy, 0);
  assert.equal(summary.firstTryRate, 0);
  assert.equal(summary.avgSeconds, 0);
  assert.deepEqual(summary.errors, []);
});

test("一副票匭涵蓋每一條規則，而且答案選項合法", () => {
  const deck = createDeck();
  const rules = [];
  for (const ballot of deck) {
    const judged = judgeBallot(ballot);
    assert.ok(CHOICES.includes(judged.choice));
    rules.push(judged.rule);
  }
  for (const rule of Object.keys(RULE_LABELS)) {
    assert.ok(rules.includes(rule), rule);
  }
});

test("送給前端的選票沒有答案", () => {
  const deck = createDeck();
  const secretWords = [
    "clear-stamp",
    "partial-stamp",
    "fold-ghost",
    "privateMark",
    "official",
    "torn",
    "writing",
    "altered",
    "signature",
    "marks",
    "straddle",
  ];
  for (const ballot of deck) {
    const pub = toPublicBallot(ballot);
    assert.deepEqual(Object.keys(pub).sort(), ["drawings", "id", "paper", "serial"]);
    const blob = JSON.stringify(pub);
    for (const word of secretWords) {
      assert.equal(blob.includes(word), false, word);
    }
    assert.ok(Array.isArray(pub.drawings));
  }
});