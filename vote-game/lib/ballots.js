// 做出一副選票。判定用的欄位留在伺服器，toPublicBallot 只留下畫圖需要的形狀。

const PAPER_W = 300;
const PAPER_H = 470;

const BOXES = [
  { id: "1", x: 36, y: 128, w: 78, h: 268, name: "小圓", symbol: "○" },
  { id: "2", x: 118, y: 128, w: 78, h: 268, name: "小叉", symbol: "✕" },
  { id: "3", x: 200, y: 128, w: 78, h: 268, name: "小角", symbol: "△" },
];

// 每種規則至少一張。清楚的圈多幾張，比較像真正的開票。
const DECK = [
  { marks: [{ place: "candidate", candidate: "1", kind: "circle" }] },
  { marks: [{ place: "candidate", candidate: "2", kind: "circle" }] },
  { marks: [{ place: "candidate", candidate: "3", kind: "circle" }] },
  { marks: [{ place: "candidate", candidate: "1", kind: "circle" }] },
  { marks: [{ place: "candidate", candidate: "2", kind: "circle" }] },
  { marks: [{ place: "candidate", candidate: "3", kind: "stamp", complete: false }] },
  { marks: [{ place: "candidate", candidate: "1", kind: "stamp", complete: false }] },
  { marks: [{ place: "candidate", candidate: "2", kind: "fold" }] },
  { marks: [{ place: "outside", kind: "circle" }] },
  { marks: [{ place: "straddle", kind: "circle" }] },
  {
    marks: [
      { place: "candidate", candidate: "1", kind: "circle" },
      { place: "candidate", candidate: "2", kind: "circle" },
    ],
  },
  {
    signature: true,
    marks: [{ place: "candidate", candidate: "3", kind: "circle" }],
  },
  {
    privateMark: "seal",
    marks: [{ place: "candidate", candidate: "2", kind: "circle" }],
  },
  { privateMark: "fingerprint", marks: [] },
  {
    damaged: true,
    marks: [{ place: "candidate", candidate: "1", kind: "circle" }],
  },
  { marks: [] },
];

function baseForm(serial) {
  const ops = [
    { op: "text", x: 150, y: 32, text: "虛構里・里長選舉", size: 15, fill: "#2a241c", align: "center" },
    { op: "text", x: 150, y: 58, text: "選票", size: 28, fill: "#2a241c", align: "center" },
    { op: "text", x: 150, y: 86, text: "請圈選一位候選人", size: 14, fill: "#4a4036", align: "center" },
    { op: "text", x: 150, y: 108, text: `流水號 ${serial}`, size: 12, fill: "#6a5d50", align: "center" },
  ];
  for (const box of BOXES) {
    ops.push({
      op: "rect",
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      stroke: "#2a241c",
      fill: "#fffdf8",
      weight: 1.6,
    });
    ops.push({
      op: "text",
      x: box.x + box.w / 2,
      y: box.y + 28,
      text: `${box.id}號`,
      size: 14,
      fill: "#2a241c",
      align: "center",
    });
    ops.push({
      op: "text",
      x: box.x + box.w / 2,
      y: box.y + 78,
      text: box.symbol,
      size: 26,
      fill: "#2a241c",
      align: "center",
    });
    ops.push({
      op: "text",
      x: box.x + box.w / 2,
      y: box.y + 118,
      text: box.name,
      size: 20,
      fill: "#2a241c",
      align: "center",
    });
    ops.push({
      op: "text",
      x: box.x + box.w / 2,
      y: box.y + 156,
      text: "圈選區",
      size: 12,
      fill: "#8a7d70",
      align: "center",
    });
  }
  return ops;
}

function boxSpot(candidate) {
  for (const box of BOXES) {
    if (box.id === candidate) {
      return { x: box.x + box.w / 2, y: box.y + 208 };
    }
  }
  return { x: 150, y: 336 };
}

function fullCircle(x, y) {
  return {
    op: "ellipse",
    x,
    y,
    w: 54,
    h: 44,
    stroke: "#c4372f",
    weight: 3.4,
    alpha: 255,
  };
}

function partialStamp(x, y) {
  return {
    op: "arc",
    x,
    y,
    w: 54,
    h: 46,
    start: 0.5,
    stop: 4.1,
    stroke: "#c4372f",
    weight: 4,
    alpha: 235,
  };
}

function ghostCircle(x, y, alpha) {
  return {
    op: "ellipse",
    x,
    y,
    w: 50,
    h: 40,
    stroke: "#7d776e",
    weight: 2,
    alpha,
  };
}

function marksToOps(marks) {
  const ops = [];
  let fold = false;
  for (const mark of marks) {
    if (mark.kind === "fold") fold = true;
    if (mark.place === "outside") {
      ops.push({
        op: "ellipse",
        x: 72,
        y: 434,
        w: 46,
        h: 34,
        stroke: "#c4372f",
        weight: 3,
        alpha: 255,
      });
      continue;
    }
    if (mark.place === "straddle") {
      ops.push({
        op: "ellipse",
        x: 116,
        y: 336,
        w: 108,
        h: 72,
        stroke: "#c4372f",
        weight: 3.2,
        alpha: 255,
      });
      continue;
    }
    if (mark.place !== "candidate") continue;
    const spot = boxSpot(String(mark.candidate));
    if (mark.kind === "fold") {
      ops.push(ghostCircle(spot.x - 4, spot.y, 90));
      ops.push(ghostCircle(spot.x + 7, spot.y + 5, 55));
    } else if (mark.kind === "stamp" && mark.complete === false) {
      ops.push(partialStamp(spot.x, spot.y));
    } else {
      ops.push(fullCircle(spot.x, spot.y));
    }
  }
  if (fold) {
    ops.push({
      op: "line",
      x1: 24,
      y1: 96,
      x2: 276,
      y2: 430,
      stroke: "#b7ad9f",
      weight: 1.2,
      alpha: 160,
    });
  }
  return ops;
}

function signatureOps() {
  return [
    {
      op: "text",
      x: 150,
      y: 246,
      text: "張小凱",
      size: 34,
      fill: "#1d4e89",
      align: "center",
    },
  ];
}

function sealOps() {
  return [
    { op: "rect", x: 232, y: 412, w: 40, h: 40, stroke: "#c4372f", weight: 2.4 },
    { op: "text", x: 252, y: 434, text: "凱", size: 18, fill: "#c4372f", align: "center" },
  ];
}

function fingerprintOps() {
  const ops = [];
  const rings = [10, 16, 22, 28];
  for (const ring of rings) {
    ops.push({
      op: "ellipse",
      x: 250,
      y: 78,
      w: ring * 2,
      h: ring * 1.5,
      stroke: "#24324a",
      weight: 1.1,
      alpha: 190,
    });
  }
  return ops;
}

function tearOps() {
  return [
    {
      op: "poly",
      points: [
        [214, 430],
        [292, 372],
        [292, 456],
        [188, 456],
      ],
      fill: "#e7d7bd",
      stroke: "#6d6256",
      weight: 1.4,
    },
    { op: "line", x1: 188, y1: 456, x2: 214, y2: 430, stroke: "#6d6256", weight: 1.3 },
    { op: "line", x1: 214, y1: 430, x2: 248, y2: 398, stroke: "#6d6256", weight: 1.2 },
    { op: "line", x1: 248, y1: 398, x2: 292, y2: 372, stroke: "#6d6256", weight: 1.2 },
  ];
}

function makeDrawings(spec, serial) {
  const ops = baseForm(serial);
  for (const op of marksToOps(spec.marks || [])) ops.push(op);
  if (spec.signature === true) {
    for (const op of signatureOps()) ops.push(op);
  }
  if (spec.privateMark === "seal") {
    for (const op of sealOps()) ops.push(op);
  }
  if (spec.privateMark === "fingerprint") {
    for (const op of fingerprintOps()) ops.push(op);
  }
  if (spec.damaged === true) {
    for (const op of tearOps()) ops.push(op);
  }
  return ops;
}

function buildBallot(spec, index) {
  const marks = [];
  for (const mark of spec.marks || []) {
    marks.push({ ...mark });
  }
  const serial = String(1000 + Math.floor(Math.random() * 9000));
  return {
    id: `b-${crypto.randomUUID()}`,
    serial,
    damaged: spec.damaged === true,
    signature: spec.signature === true,
    privateMark: spec.privateMark || null,
    marks,
    paper: { w: PAPER_W, h: PAPER_H },
    drawings: makeDrawings(spec, serial),
  };
}

export function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function createDeck() {
  const deck = [];
  let index = 0;
  for (const spec of DECK) {
    deck.push(buildBallot(spec, index));
    index += 1;
  }
  return shuffle(deck);
}

// 前端只拿得到畫圖指令，拿不到 marks、破損、簽名、私章這些判定欄位。
export function toPublicBallot(ballot) {
  return {
    id: ballot.id,
    serial: ballot.serial,
    paper: ballot.paper,
    drawings: ballot.drawings,
  };
}
