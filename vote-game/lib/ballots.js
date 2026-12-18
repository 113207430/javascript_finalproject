// 做出一副選票。判定用的欄位留在伺服器，toPublicBallot 只留下畫圖需要的形狀。

// 票面底圖 public/assets/ballot.png 是 1920×1080，這裡取一半（960×540），比例一模一樣。
const PAPER_W = 960;
const PAPER_H = 540;

// 下面所有圈章、簽名、指印等座標，原本是照舊的 420×500 票面寫的。
// 不一一改寫，而是統一換算到新底圖：舊的三個圈選欄中心（x=126/238/350、y=112）
// 剛好對到新底圖三個圈選欄的中心。要微調位置只改這三個數字。
export const PLACE = { s: 1.634, bx: 269, by: -107 };

const BOXES = [
  { id: "1", x: 126 },
  { id: "2", x: 238 },
  { id: "3", x: 350 },
];

// 底圖上三個候選人欄位是空白的，人像、姓名、政黨由程式補上。
// 座標直接用新票面（960×540，也就是底圖的一半）：欄位中心 x、各列中心 y 都是照底圖量的。
const CANDIDATES = [
  { x: 475, name: "沈小圓", party: "無黨籍" },
  { x: 657.5, name: "蔣小叉", party: "無黨籍" },
  { x: 841, name: "唐小角", party: "無黨籍" },
];

function candidateOps() {
  const ops = [];
  for (const person of CANDIDATES) {
    ops.push(
      { op: "ellipse", x: person.x, y: 226, w: 46, h: 54, fill: "#ddd9cf", stroke: "#77736d", weight: 1 },
      { op: "ellipse", x: person.x, y: 282, w: 86, h: 44, fill: "#dedbd4", stroke: "#77736d", weight: 1 },
      { op: "text", x: person.x, y: 356, text: person.name, size: 26, fill: "#2a241c", align: "center" },
      { op: "text", x: person.x, y: 460, text: person.party, size: 20, fill: "#2a241c", align: "center" }
    );
  }
  return ops.map((op) => ({ ...op, raw: true }));
}

function place(op) {
  // PNG 使用完整 960×540 選票座標，不再進行舊版座標轉換。
  if (op.raw || op.op === "asset") return op;

  const px = (x) => x * PLACE.s + PLACE.bx;
  const py = (y) => y * PLACE.s + PLACE.by;
  const out = { ...op };

  for (const key of ["x", "x1", "x2"]) {
    if (key in out) out[key] = px(out[key]);
  }

  for (const key of ["y", "y1", "y2"]) {
    if (key in out) out[key] = py(out[key]);
  }

  for (const key of ["w", "h", "size", "weight"]) {
    if (typeof out[key] === "number") out[key] *= PLACE.s;
  }

  if (out.points) {
    out.points = out.points.map(([x, y]) => [px(x), py(y)]);
  }

  if (out.dash) {
    out.dash = out.dash.map((value) => value * PLACE.s);
  }

  return out;
}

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

function boxSpot(candidate) {
  for (const box of BOXES) {
    if (box.id === candidate) {
      return { x: box.x, y: 112 };
    }
  }
  return { x: 210, y: 112 };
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
    stroke: "#c4372f86",
    weight: 4,
    alpha,
  };
}

function stampLines(x, y, color = "#c4372f", alpha = 255) {
  return [
    { op: "line", x1: x, y1: y - 12, x2: x, y2: y + 12, stroke: color, weight: 3.4, alpha },
    { op: "line", x1: x, y1: y, x2: x - 8.5, y2: y + 8.5, stroke: color, weight: 3.4, alpha },
  ];
}

function marksToOps(marks) {
  const ops = [];
  for (const mark of marks) {
    if (mark.kind === "fold") {
      // 粉色反印代表摺票留下的圈選章痕跡。
      const spot = boxSpot(String(mark.candidate));
      ops.push(ghostCircle(spot.x, spot.y, 100));
      ops.push(...stampLines(spot.x, spot.y, "#c4372f86", 100));
      continue;
    }
    if (mark.place === "outside" && mark.kind === "ink") {
      // 圈選欄外的一般印泥痕，不是另一個圈選記號。
      ops.push({
        op: "ellipse",
        raw: true, // 已經是新票面座標：左側標題區的空白處
        x: 200,
        y: 470,
        w: 30,
        h: 25,
        stroke: "#c4372f86",
        weight: 2.5,
        alpha: 180,
      });
      continue;
    }
    if (mark.kind === "hand") {
      // 未使用官方圈選工具：疊加讚印章 PNG。
      // PNG 與選票同為 960×540，直接對齊整張底圖。
      ops.push({
        op: "asset",
        src: "mark-01",
        x: 0,
        y: 0,
        w: PAPER_W,
        h: PAPER_H
      });
      continue;
    }
    if (mark.place !== "candidate" && mark.place !== "straddle") continue;
    if (mark.place === "straddle" && mark.identifiable !== true) {
      // 橫跨欄位的圈印無法辨認時，以橢圓表示模糊範圍。
      ops.push({
        op: "ellipse",
        x: 182,
        y: 112,
        w: 58,
        h: 28,
        stroke: "#c4372f86",
        weight: 2.8,
      });
      continue;
    }
    const spot = boxSpot(String(mark.candidate));
    if (mark.place === "straddle") spot.x += 50;
    if (mark.kind === "stamp" && mark.complete === false) {
      ops.push(partialStamp(spot.x, spot.y));
      ops.push(...stampLines(spot.x, spot.y, "#c4372f", 220));
    } else if (mark.kind === "stamp") {
      ops.push(fullCircle(spot.x, spot.y));
      ops.push(...stampLines(spot.x, spot.y));
    }
  }
  return ops;
}

// 親筆姓名代表簽名：使用王大明簽名 PNG。
function signatureOps() {
  return [
    {
      op: "asset",
      src: "mark-02",
      x: 0,
      y: 0,
      w: PAPER_W,
      h: PAPER_H
    },
  ];
}

// 方框內另蓋本人印章：使用陳武雄私人印章 PNG。
function sealOps() {
  return [
    {
      op: "asset",
      src: "mark-03",
      x: 0,
      y: 0,
      w: PAPER_W,
      h: PAPER_H
    }
  ];
}

// 同心紋路代表手指留下的指印。
function fingerprintOps() {
  const ops = [62, 52, 42].map((w) => ({
    op: "arc",
    x: 210,
    y: 112,
    w,
    h: w * 0.74,
    start: 0.25,
    stop: 5.9,
    stroke: "#c4372f86",
    weight: 1.1,
    alpha: 190,
  }));
  const turns = 2.4;
  const steps = 96;
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = (i / steps) * turns * Math.PI * 2;
    const radius = 2 + (20 * i) / steps;
    points.push([210 + radius * Math.cos(angle), 112 + radius * 0.72 * Math.sin(angle)]);
  }
  ops.push({
    op: "polyline",
    points,
    stroke: "#c4372f86",
    weight: 1.1,
    alpha: 190,
  });
  return ops;
}

// 撕角代表選票破損、不完整。
function tearOps() {
  return [
    {
      op: "poly",
      points: [
        [410, 414],
        [399, 421],
        [404, 430],
        [389, 437],
        [396, 446],
        [379, 454],
        [387, 463],
        [370, 471],
        [378, 481],
        [357, 490],
        [410, 490],
      ],
      fill: "#e7d7bd",
      stroke: "#6d6256",
      weight: 1.4,
    },
  ].map((op) => ({ ...op, raw: true, points: op.points.map(([x, y]) => [x + 540, y + 40]) }));
}

function makeDrawings(spec, serial) {
  const ops = []; // 票面的框線和字都在底圖裡，這裡只畫圈章等記號。
  for (const op of marksToOps(spec.marks || [])) ops.push(op);
  if (spec.official === false) {
    // 非官方選票以文字標示。
    ops.push({
      op: "text",
      x: 210,
      y: 112,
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
    // 選票上另寫文字或符號：四張圖片隨機抽出一張。
    const writingAssets = [
      "mark-04",
      "mark-05",
      "mark-06",
      "mark-07"
    ];

    const chosenAsset =
      writingAssets[Math.floor(Math.random() * writingAssets.length)];

    ops.push({
      op: "asset",
      src: chosenAsset,
      x: 0,
      y: 0,
      w: PAPER_W,
      h: PAPER_H
    });
  }

  if (spec.altered === true) {
    ops.push({
      op: "asset",
      src: "mark-07",
      x: 0,
      y: 0,
      w: PAPER_W,
      h: PAPER_H,
    });
  }

  if (spec.obscured === true) {
    // 深色污漬遮住圈選處，表示無法辨識。
    ops.push({
      op: "poly",
      points: [
        [279, 105], [284, 101], [286, 96], [291, 100], [295, 94],
        [300, 100], [307, 97], [307, 104], [313, 107], [308, 112],
        [312, 118], [304, 119], [301, 126], [295, 121], [289, 125],
        [286, 118], [279, 117], [283, 111],
      ],
      fill: "#51483f",
      stroke: "#3d352e",
      weight: 1,
    }, {
      op: "ellipse",
      x: 276,
      y: 98,
      w: 5,
      h: 4,
      fill: "#51483f",
      stroke: "#3d352e",
      weight: 0.7,
    }, {
      op: "ellipse",
      x: 313,
      y: 99,
      w: 6,
      h: 4,
      fill: "#51483f",
      stroke: "#3d352e",
      weight: 0.7,
    }, {
      op: "ellipse",
      x: 317,
      y: 113,
      w: 4,
      h: 6,
      fill: "#51483f",
      stroke: "#3d352e",
      weight: 0.7,
    }, {
      op: "ellipse",
      x: 310,
      y: 128,
      w: 5,
      h: 4,
      fill: "#51483f",
      stroke: "#3d352e",
      weight: 0.7,
    }, {
      op: "ellipse",
      x: 280,
      y: 126,
      w: 4,
      h: 5,
      fill: "#51483f",
      stroke: "#3d352e",
      weight: 0.7,
    });
  }
  if (spec.torn === true) {
    for (const op of tearOps()) ops.push(op);
  }
  // 候選人資料放最前面，之後的圈章、簽名、污漬才會蓋在上面。
  return [...candidateOps(), ...ops.map(place)];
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