// 唱票規則與結算的測試。用 node:test，不送答案給前端。

import test from "node:test";
import assert from "node:assert/strict";
import { judgeBallot, summarize, CHOICES, RULE_LABELS } from "../lib/judge.js";
import { createDeck, toPublicBallot } from "../lib/ballots.js";

function sample(extra) {
  return {
    damaged: false,
    signature: false,
    privateMark: null,
    marks: [],
    ...extra,
  };
}

test("清楚圈一位", () => {
  const result = judgeBallot(
    sample({ marks: [{ place: "candidate", candidate: "2", kind: "circle" }] })
  );
  assert.deepEqual(result, { choice: "2", rule: "clear-circle" });
});

test("印章蓋不完全仍算該候選人", () => {
  const result = judgeBallot(
    sample({
      marks: [{ place: "candidate", candidate: "1", kind: "stamp", complete: false }],
    })
  );
  assert.deepEqual(result, { choice: "1", rule: "partial-stamp" });
});

test("蓋滿的圈選章視同清楚圈選", () => {
  const result = judgeBallot(
    sample({
      marks: [{ place: "candidate", candidate: "3", kind: "stamp", complete: true }],
    })
  );
  assert.deepEqual(result, { choice: "3", rule: "clear-circle" });
});

test("折疊轉印的淡痕算該候選人", () => {
  const result = judgeBallot(
    sample({ marks: [{ place: "candidate", candidate: "3", kind: "fold" }] })
  );
  assert.deepEqual(result, { choice: "3", rule: "fold-ghost" });
});

test("同一位又有清楚圈又有淡痕，算清楚圈選", () => {
  const result = judgeBallot(
    sample({
      marks: [
        { place: "candidate", candidate: "1", kind: "fold" },
        { place: "candidate", candidate: "1", kind: "circle" },
      ],
    })
  );
  assert.deepEqual(result, { choice: "1", rule: "clear-circle" });
});

test("只有框外的圈是無效", () => {
  const result = judgeBallot(sample({ marks: [{ place: "outside", kind: "circle" }] }));
  assert.deepEqual(result, { choice: "invalid", rule: "outside" });
});

test("框外多餘筆跡但有一位清楚圈選，仍算該候選人", () => {
  const result = judgeBallot(
    sample({
      marks: [
        { place: "outside", kind: "circle" },
        { place: "candidate", candidate: "2", kind: "circle" },
      ],
    })
  );
  assert.deepEqual(result, { choice: "2", rule: "clear-circle" });
});

test("圈跨兩欄是無效", () => {
  const result = judgeBallot(sample({ marks: [{ place: "straddle", kind: "circle" }] }));
  assert.deepEqual(result, { choice: "invalid", rule: "straddle" });
});

test("跨欄加上一位圈選仍是無效", () => {
  const result = judgeBallot(
    sample({
      marks: [
        { place: "straddle", kind: "circle" },
        { place: "candidate", candidate: "3", kind: "circle" },
      ],
    })
  );
  assert.deepEqual(result, { choice: "invalid", rule: "straddle" });
});

test("圈兩位以上是無效", () => {
  const result = judgeBallot(
    sample({
      marks: [
        { place: "candidate", candidate: "1", kind: "circle" },
        { place: "candidate", candidate: "2", kind: "fold" },
      ],
    })
  );
  assert.deepEqual(result, { choice: "invalid", rule: "multi" });
});

test("親簽、私章、指印、破損都讓整張無效", () => {
  const circled = [{ place: "candidate", candidate: "1", kind: "circle" }];
  assert.equal(judgeBallot(sample({ signature: true, marks: circled })).rule, "signed-name");
  assert.equal(
    judgeBallot(sample({ privateMark: "seal", marks: circled })).rule,
    "private-seal"
  );
  assert.equal(judgeBallot(sample({ privateMark: "fingerprint" })).rule, "fingerprint");
  assert.equal(judgeBallot(sample({ damaged: true, marks: circled })).rule, "damaged");
});

test("沒有圈選是無效", () => {
  const result = judgeBallot(sample({ marks: [] }));
  assert.deepEqual(result, { choice: "invalid", rule: "blank" });
});

test("判定不會改到原來的選票", () => {
  const ballot = sample({
    damaged: true,
    marks: [{ place: "candidate", candidate: "1", kind: "circle" }],
  });
  const copy = structuredClone(ballot);
  judgeBallot(ballot);
  assert.deepEqual(ballot, copy);
});

test("數字編號也當成字串候選人", () => {
  const result = judgeBallot(
    sample({ marks: [{ place: "candidate", candidate: 2, kind: "circle" }] })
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
        rule: "clear-circle",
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
        rule: "damaged",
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
  assert.deepEqual(summary.errors, [{ rule: "damaged", label: "選票破損", count: 1 }]);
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
    "clear-circle",
    "partial-stamp",
    "fold-ghost",
    "privateMark",
    "damaged",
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
    assert.ok(pub.drawings.length > 8);
  }
});
