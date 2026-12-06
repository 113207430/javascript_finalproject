// 唱票判定與結算。純函式：同樣的選票永遠得到同樣的結果，也不修改輸入。
// 規則以小組人工核對的版本為準，還待組員對中選會手冊。

export const CHOICES = ["1", "2", "3", "invalid"];

export const RULE_LABELS = {
  "clear-circle": "圈一位且清楚",
  "partial-stamp": "印章蓋不完全",
  "fold-ghost": "折疊轉印的淡痕",
  outside: "圈在框線外",
  straddle: "跨在兩欄之間",
  multi: "圈兩位以上",
  "signed-name": "親簽姓名",
  "private-seal": "蓋私章",
  fingerprint: "指印",
  damaged: "選票破損",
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
  if (sawClear) return "clear-circle";
  if (sawPartial) return "partial-stamp";
  if (sawFold) return "fold-ghost";
  return "clear-circle";
}

// 判斷順序由上往下，先碰到的條件就定案。
// 破損、親簽、私章、指印會讓整張無效，即使旁邊還有一個清楚的圈。
// 只圈到一位時：清楚圈選 > 印章蓋不完全 > 折疊淡痕。
export function judgeBallot(ballot) {
  if (ballot.damaged === true) return verdict("invalid", "damaged");
  if (ballot.signature === true) return verdict("invalid", "signed-name");
  if (ballot.privateMark === "seal") return verdict("invalid", "private-seal");
  if (ballot.privateMark === "fingerprint") return verdict("invalid", "fingerprint");

  const marks = Array.isArray(ballot.marks) ? ballot.marks : [];
  const byCandidate = {};
  let hasStraddle = false;
  let hasOutside = false;

  for (const mark of marks) {
    if (mark.place === "straddle") {
      hasStraddle = true;
      continue;
    }
    if (mark.place === "outside") {
      hasOutside = true;
      continue;
    }
    if (mark.place !== "candidate") continue;
    const candidate = String(mark.candidate);
    if (candidate !== "1" && candidate !== "2" && candidate !== "3") continue;
    if (!byCandidate[candidate]) byCandidate[candidate] = [];
    byCandidate[candidate].push(mark);
  }

  const chosen = Object.keys(byCandidate);
  if (chosen.length >= 2) return verdict("invalid", "multi");
  if (hasStraddle) return verdict("invalid", "straddle");
  if (chosen.length === 0 && hasOutside) return verdict("invalid", "outside");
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
