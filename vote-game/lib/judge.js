// 唱票判定與結算。圖例依中選會 115 年工作人員手冊附錄九。

export const CHOICES = ["1", "2", "3", "invalid"];

export const RULE_LABELS = {
  "clear-stamp": "圈選章清楚且可辨識",
  "partial-stamp": "圈選章未完整印出但可辨識",
  "fold-ghost": "摺票反印痕跡可辨識",
  "non-official-ballot": "非選舉委員會製發的選票",
  "non-official-tool": "未使用選舉委員會製備的圈選工具",
  "unclear-mark": "圈選位置無法辨識",
  multi: "圈兩位以上",
  altered: "圈選後塗改",
  "signed-name": "親簽姓名",
  "private-seal": "蓋章或私章",
  fingerprint: "指印",
  writing: "加入文字或符號",
  torn: "選票撕破致不完整",
  blank: "沒有圈選",
};

function verdict(choice, rule) {
  return { choice, rule };
}

function ruleForOneCandidate(marks) {
  let sawClear = false;
  let sawPartial = false;
  let sawFold = false;
  for (const mark of marks) {
    if (mark.kind === "fold") {
      sawFold = true;
    } else if (mark.kind === "stamp" && mark.complete === false) {
      sawPartial = true;
    } else {
      sawClear = true;
    }
  }
  if (sawClear) return "clear-stamp";
  if (sawPartial) return "partial-stamp";
  if (sawFold) return "fold-ghost";
  return "clear-stamp";
}

export function judgeBallot(ballot) {
  if (ballot.official === false) return verdict("invalid", "non-official-ballot");
  if (ballot.torn === true) return verdict("invalid", "torn");
  if (ballot.signature === true) return verdict("invalid", "signed-name");
  if (ballot.privateMark === "seal") return verdict("invalid", "private-seal");
  if (ballot.privateMark === "fingerprint") return verdict("invalid", "fingerprint");
  if (ballot.writing === true) return verdict("invalid", "writing");
  if (ballot.altered === true) return verdict("invalid", "altered");
  if (ballot.obscured === true) return verdict("invalid", "unclear-mark");

  const marks = Array.isArray(ballot.marks) ? ballot.marks : [];
  const byCandidate = Object.create(null);
  let hasUnclearMark = false;

  for (const mark of marks) {
    if (mark.kind === "text" || mark.kind === "symbol") {
      return verdict("invalid", "writing");
    }
    if (mark.kind === "altered") return verdict("invalid", "altered");
    if (mark.place === "straddle") {
      if (mark.identifiable !== true || !["1", "2", "3"].includes(String(mark.candidate))) {
        hasUnclearMark = true;
        continue;
      }
    } else if (mark.place === "outside") {
      if (mark.kind !== "ink") hasUnclearMark = true;
      continue;
    } else if (mark.place !== "candidate") {
      continue;
    }

    if (mark.kind === "hand") return verdict("invalid", "non-official-tool");
    if (mark.kind !== "stamp" && mark.kind !== "fold") {
      hasUnclearMark = true;
      continue;
    }

    const candidate = String(mark.candidate);
    if (!["1", "2", "3"].includes(candidate)) {
      hasUnclearMark = true;
      continue;
    }
    if (!byCandidate[candidate]) byCandidate[candidate] = [];
    byCandidate[candidate].push(mark);
  }

  const chosen = Object.keys(byCandidate);
  if (chosen.length >= 2) return verdict("invalid", "multi");
  if (hasUnclearMark) return verdict("invalid", "unclear-mark");
  if (chosen.length === 0) return verdict("invalid", "blank");
  return verdict(chosen[0], ruleForOneCandidate(byCandidate[chosen[0]]));
}

// calls 每一筆要有 firstChoice、finalChoice、expected、rule、corrections、ms。
// 各類錯誤只算「最後仍唱錯」的張數，更正成功的算在更正次數與第一次唱對比例。
export function summarize(calls, trust) {
  let correct = 0;
  let firstCorrect = 0;
  let corrections = 0;
  let totalMs = 0;
  const errorMap = {};

  for (const call of calls) {
    if (call.finalChoice === call.expected) correct += 1;
    if (call.firstChoice === call.expected) firstCorrect += 1;
    corrections += call.corrections;
    totalMs += call.ms;
    if (call.finalChoice !== call.expected) {
      const rule = call.rule;
      errorMap[rule] = (errorMap[rule] || 0) + 1;
    }
  }

  const total = calls.length;
  const errors = [];
  for (const rule of Object.keys(RULE_LABELS)) {
    if (!errorMap[rule]) continue;
    errors.push({
      rule,
      label: RULE_LABELS[rule],
      count: errorMap[rule],
    });
  }

  return {
    total,
    correct,
    accuracy: total === 0 ? 0 : correct / total,
    firstTryRate: total === 0 ? 0 : firstCorrect / total,
    corrections,
    avgSeconds: total === 0 ? 0 : totalMs / total / 1000,
    errors,
    trust,
  };
}
