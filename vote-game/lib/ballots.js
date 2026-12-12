// 做出一副選票。判定用的欄位留在伺服器，toPublicBallot 只留下畫圖需要的形狀。

const PAPER_W = 420;
const PAPER_H = 500;

const BOXES = [
  { id: "1", y: 164, name: "沈小圓", party: "無黨籍" },
  { id: "2", y: 286, name: "蔣小叉", party: "無黨籍" },
  { id: "3", y: 408, name: "唐小角", party: "無黨籍" },
];

// 票樣與判例依中選會 115 年工作人員手冊附錄九製作。
const DECK = [
  { marks: [{ place: "candidate", candidate: "1", kind: "stamp" }] },
  { marks: [{ place: "candidate", candidate: "2", kind: "stamp" }] },
  { marks: [{ place: "candidate", candidate: "3", kind: "stamp" }] },
  {
    marks: [
      { place: "candidate", candidate: "1", kind: "stamp" },
      { place: "candidate", candidate: "1", kind: "stamp" },
    ],
  },
  { marks: [{ place: "candidate", candidate: "2", kind: "stamp", complete: false }] },
  { marks: [{ place: "candidate", candidate: "3", kind: "fold" }] },
  {
    marks: [{ place: "straddle", candidate: "1", identifiable: true, kind: "stamp" }],
  },
  { marks: [{ place: "straddle", identifiable: false, kind: "stamp" }] },
  {
    marks: [
      { place: "candidate", candidate: "1", kind: "stamp" },
      { place: "candidate", candidate: "2", kind: "stamp" },
    ],
  },
  {
    signature: true,
    marks: [{ place: "candidate", candidate: "3", kind: "stamp" }],
  },
  {
    privateMark: "seal",
    marks: [{ place: "candidate", candidate: "2", kind: "stamp" }],
  },
  { privateMark: "fingerprint", marks: [] },
  {
    writing: true,
    marks: [{ place: "candidate", candidate: "1", kind: "stamp" }],
  },
  {
    obscured: true,
    marks: [{ place: "candidate", candidate: "3", kind: "stamp" }],
  },
  {
    altered: true,
    marks: [{ place: "candidate", candidate: "1", kind: "stamp" }],
  },
  {
    torn: true,
    marks: [{ place: "candidate", candidate: "1", kind: "stamp" }],
  },
  { marks: [] },
  { marks: [{ place: "candidate", candidate: "3", kind: "hand" }] },
  { official: false, marks: [{ place: "candidate", candidate: "2", kind: "stamp" }] },
  {
    marks: [
      { place: "candidate", candidate: "2", kind: "stamp" },
      { place: "outside", kind: "ink" },
    ],
  },
];

function baseForm(serial) {
  const ops = [
    { op: "rect", x: 10, y: 10, w: 400, h: 480, stroke: "#2a241c", weight: 1.4 },
    { op: "text", x: 210, y: 30, text: "地方公職人員選舉選舉票樣", size: 15, fill: "#2a241c", align: "center" },
    { op: "text", x: 158, y: 58, text: "第一圖・選舉票", size: 12, fill: "#4a4036", align: "center" },
    { op: "text", x: 360, y: 58, text: "第二圖・候選人名單", size: 10, fill: "#4a4036", align: "center" },
    { op: "rect", x: 20, y: 70, w: 276, h: 404, stroke: "#2a241c", weight: 1.2 },
    { op: "rect", x: 304, y: 70, w: 96, h: 404, stroke: "#2a241c", weight: 1.2 },
    { op: "text", x: 128, y: 89, text: "新北市・虛構里", size: 12, fill: "#2a241c", align: "center" },
    { op: "text", x: 128, y: 105, text: "里長選舉選舉票", size: 13, fill: "#2a241c", align: "center" },
    { op: "text", x: 128, y: 123, text: `選票編號 ${serial}`, size: 9, fill: "#4a4036", align: "center" },
    { op: "rect", x: 225, y: 78, w: 60, h: 38, stroke: "#c4372f", weight: 1.5 },
    { op: "text", x: 255, y: 97, text: "選舉委員會關防", size: 8, fill: "#c4372f", align: "center" },
    { op: "rect", x: 36, y: 142, w: 194, h: 250, stroke: "#aaa398", weight: 1, dash: [4, 3] },
    { op: "text", x: 133, y: 224, text: "○年○○○選舉", size: 16, fill: "#2a241c", align: "center" },
    { op: "text", x: 133, y: 250, text: "選舉選舉票", size: 20, fill: "#2a241c", align: "center" },
    { op: "text", x: 133, y: 286, text: "（圈選候選人號次）", size: 10, fill: "#6a5d50", align: "center" },
    { op: "text", x: 133, y: 370, text: "圈選後投入票匭", size: 10, fill: "#6a5d50", align: "center" },
    { op: "text", x: 263, y: 127, text: "圈選欄", size: 9, fill: "#2a241c", align: "center" },
    { op: "line", x1: 245, y1: 138, x2: 245, y2: 454, stroke: "#2a241c", weight: 1 },
    { op: "text", x: 352, y: 91, text: "號次・相片・姓名・政黨", size: 8, fill: "#2a241c", align: "center" },
  ];
  for (const box of BOXES) {
    ops.push(
      { op: "rect", x: 304, y: box.y - 36, w: 96, h: 112, stroke: "#2a241c", weight: 1 },
      { op: "line", x1: 328, y1: box.y - 36, x2: 328, y2: box.y + 76, stroke: "#2a241c", weight: 0.8 },
      { op: "line", x1: 355, y1: box.y - 36, x2: 355, y2: box.y + 76, stroke: "#2a241c", weight: 0.8 }
    );
    ops.push({
      op: "rect",
      x: 245,
      y: box.y - 36,
      w: 51,
      h: 112,
      stroke: "#2a241c",
      weight: 1,
    });
    ops.push({
      op: "text",
      x: 263,
      y: box.y - 22,
      text: `${box.id}號`,
      size: 10,
      fill: "#2a241c",
      align: "center",
    });
    ops.push({
      op: "text",
      x: 316,
      y: box.y - 20,
      text: `${box.id}號`,
      size: 9,
      fill: "#2a241c",
      align: "center",
    });
    ops.push({
      op: "ellipse",
      x: 341,
      y: box.y + 3,
      w: 17,
      h: 20,
      fill: "#dedbd4",
      stroke: "#77736d",
      weight: 0.8,
    });
    ops.push({
      op: "ellipse",
      x: 341,
      y: box.y + 25,
      w: 27,
      h: 13,
      fill: "#dedbd4",
      stroke: "#77736d",
      weight: 0.8,
    });
    ops.push({
      op: "text",
      x: 377,
      y: box.y + 15,
      text: box.name,
      size: 10,
      fill: "#2a241c",
      align: "center",
    });
    ops.push({
      op: "text",
      x: 377,
      y: box.y + 48,
      text: box.party,
      size: 8,
      fill: "#2a241c",
      align: "center",
    });
    ops.push({
      op: "text",
      x: 263,
      y: box.y + 52,
      text: "選舉區",
      size: 8,
      fill: "#6a5d50",
      align: "center",
    });
  }
  ops.push(
    { op: "text", x: 210, y: 484, text: "模擬選票・候選人及選舉資料均為虛構", size: 9, fill: "#6a5d50", align: "center" }
  );
  return ops;
}

function boxSpot(candidate) {
  for (const box of BOXES) {
    if (box.id === candidate) {
      return { x: 263, y: box.y };
    }
  }
  return { x: 263, y: 286 };
}

function fullCircle(x, y) {
  return {
    op: "ellipse",
    x,
    y,
    w: 24,
    h: 24,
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
    w: 24,
    h: 24,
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
    w: 24,
    h: 24,
    stroke: "#7d776e",
    weight: 2,
    alpha,
  };
}

function stampTriangle(x, y, alpha = 255) {
  return {
    op: "poly",
    points: [
      [x, y - 6],
      [x - 6, y + 5],
      [x + 6, y + 5],
    ],
    stroke: "#c4372f",
    weight: 1.8,
    alpha,
  };
}

function marksToOps(marks) {
  const ops = [];
  for (const mark of marks) {
    if (mark.kind === "fold") {
      const spot = boxSpot(String(mark.candidate));
      ops.push(ghostCircle(spot.x, spot.y, 100));
      ops.push(stampTriangle(spot.x, spot.y, 100));
      continue;
    }
    if (mark.place === "outside" && mark.kind === "ink") {
      ops.push({
        op: "ellipse",
        x: 44,
        y: 430,
        w: 18,
        h: 15,
        stroke: "#7d776e",
        weight: 1.5,
        alpha: 180,
      });
      continue;
    }
    if (mark.kind === "hand") {
      const spot = boxSpot(String(mark.candidate));
      ops.push(
        { op: "line", x1: spot.x - 7, y1: spot.y - 7, x2: spot.x + 7, y2: spot.y + 7, stroke: "#24324a", weight: 2 },
        { op: "line", x1: spot.x + 7, y1: spot.y - 7, x2: spot.x - 7, y2: spot.y + 7, stroke: "#24324a", weight: 2 }
      );
      continue;
    }
    if (mark.place !== "candidate" && mark.place !== "straddle") continue;
    if (mark.place === "straddle" && mark.identifiable !== true) {
      ops.push({
        op: "ellipse",
        x: 246,
        y: 286,
        w: 58,
        h: 28,
        stroke: "#c4372f",
        weight: 2.8,
      });
      continue;
    }
    const spot = boxSpot(String(mark.candidate));
    if (mark.place === "straddle") spot.x += 17;
    if (mark.kind === "stamp" && mark.complete === false) {
      ops.push(partialStamp(spot.x, spot.y));
      ops.push(stampTriangle(spot.x, spot.y, 220));
    } else if (mark.kind === "stamp") {
      ops.push(fullCircle(spot.x, spot.y));
      ops.push(stampTriangle(spot.x, spot.y));
    }
  }
  return ops;
}

function signatureOps() {
  return [
    {
      op: "text",
      x: 158,
      y: 286,
      text: "王大明",
      size: 18,
      fill: "#1d4e89",
      align: "center",
    },
  ];
}

function sealOps() {
  return [
    { op: "rect", x: 122, y: 318, w: 54, h: 34, stroke: "#c4372f", weight: 2.4 },
    { op: "text", x: 149, y: 335, text: "私章", size: 13, fill: "#c4372f", align: "center" },
  ];
}

function fingerprintOps() {
  const ops = [];
  const rings = [10, 16, 22, 28];
  for (const ring of rings) {
    ops.push({
      op: "ellipse",
      x: 158,
      y: 286,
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
        [391, 480],
        [410, 454],
        [410, 490],
        [386, 490],
      ],
      fill: "#e7d7bd",
      stroke: "#6d6256",
      weight: 1.4,
    },
    { op: "line", x1: 386, y1: 490, x2: 391, y2: 480, stroke: "#6d6256", weight: 1.3 },
    { op: "line", x1: 391, y1: 480, x2: 410, y2: 454, stroke: "#6d6256", weight: 1.2 },
  ];
}

function makeDrawings(spec, serial) {
  const ops = baseForm(serial);
  for (const op of marksToOps(spec.marks || [])) ops.push(op);
  if (spec.official === false) {
    ops.push({
      op: "text",
      x: 158,
      y: 286,
      text: "非官方選票",
      size: 20,
      fill: "#a33b32",
      align: "center",
    });
  }
  if (spec.signature === true) {
    for (const op of signatureOps()) ops.push(op);
  }
  if (spec.privateMark === "seal") {
    for (const op of sealOps()) ops.push(op);
  }
  if (spec.privateMark === "fingerprint") {
    for (const op of fingerprintOps()) ops.push(op);
  }
  if (spec.writing === true) {
    ops.push({ op: "text", x: 158, y: 286, text: "加寫符號！", size: 20, fill: "#24324a", align: "center" });
  }
  if (spec.altered === true) {
    ops.push({ op: "line", x1: 250, y1: 276, x2: 276, y2: 296, stroke: "#24324a", weight: 2.4 });
    ops.push({ op: "text", x: 263, y: 330, text: "塗改", size: 10, fill: "#24324a", align: "center" });
  }
  if (spec.obscured === true) {
    ops.push({
      op: "poly",
      points: [[251, 397], [259, 390], [273, 394], [278, 405], [267, 418], [251, 411]],
      fill: "#75695d",
      stroke: "#51483f",
      weight: 1,
    });
  }
  if (spec.torn === true) {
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
    official: spec.official !== false,
    torn: spec.torn === true,
    signature: spec.signature === true,
    privateMark: spec.privateMark || null,
    writing: spec.writing === true,
    altered: spec.altered === true,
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
