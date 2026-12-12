// 做出一副選票。判定用的欄位留在伺服器，toPublicBallot 只留下畫圖需要的形狀。

const PAPER_W = 420;
const PAPER_H = 500;

const BOXES = [
  { id: "1", x: 126, name: "沈小圓", party: "無黨籍" },
  { id: "2", x: 238, name: "蔣小叉", party: "無黨籍" },
  { id: "3", x: 350, name: "唐小角", party: "無黨籍" },
];

const CANDIDATE_CARD = { y: 82, w: 106, h: 356 };
const FIELD_DIVIDERS = [142, 192, 322, 372];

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
    { op: "text", x: 210, y: 38, text: "新北市虛構里里長選舉選舉票", size: 16, fill: "#2a241c", align: "center" },
  ];
  const rows = [
    { label: "圈選欄", y: 112, size: 9 },
    { label: "號次欄", y: 167, size: 9 },
    { label: "相片欄", y: 257, size: 9 },
    { label: "姓名欄", y: 347, size: 9 },
    { label: "推薦政黨", y: 405, size: 8 },
  ];

  ops.push(
    ...rows.flatMap(({ label, y, size }) =>
      Array.from(label).map((character, index, characters) => ({
        op: "text",
        x: 38,
        y: y + (index - (characters.length - 1) / 2) * 10,
        text: character,
        size,
        fill: "#2a241c",
        align: "center",
      }))
    )
  );

  for (const box of BOXES) {
    const left = box.x - CANDIDATE_CARD.w / 2;
    ops.push({
      op: "rect",
      x: left,
      y: CANDIDATE_CARD.y,
      w: CANDIDATE_CARD.w,
      h: CANDIDATE_CARD.h,
      stroke: "#2a241c",
      weight: 1.2,
    });
    for (const y of FIELD_DIVIDERS) {
      ops.push({
        op: "line",
        x1: left,
        y1: y,
        x2: left + CANDIDATE_CARD.w,
        y2: y,
        stroke: "#2a241c",
        weight: 1,
      });
    }
    ops.push(
      { op: "text", x: box.x, y: 167, text: box.id, size: 18, fill: "#2a241c", align: "center" },
      { op: "ellipse", x: box.x, y: 248, w: 38, h: 46, fill: "#ddd9cf", stroke: "#77736d", weight: 0.8 },
      { op: "ellipse", x: box.x, y: 294, w: 54, h: 30, fill: "#dedbd4", stroke: "#77736d", weight: 0.8 },
      { op: "text", x: box.x, y: 347, text: box.name, size: 12, fill: "#2a241c", align: "center" },
      { op: "text", x: box.x, y: 405, text: box.party, size: 9, fill: "#2a241c", align: "center" }
    );
  }
  return ops;
}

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
        x: 44,
        y: 430,
        w: 18,
        h: 15,
        stroke: "#c4372f86",
        weight: 1.5,
        alpha: 180,
      });
      continue;
    }
    if (mark.kind === "hand") {
      // 手畫叉號代表未使用官方圈選工具。
      const spot = boxSpot(String(mark.candidate));
      ops.push(
        { op: "line", x1: spot.x - 7, y1: spot.y - 7, x2: spot.x + 7, y2: spot.y + 7, stroke: "#0543af", weight: 2 },
        { op: "line", x1: spot.x + 7, y1: spot.y - 7, x2: spot.x - 7, y2: spot.y + 7, stroke: "#0543af", weight: 2 }
      );
      continue;
    }
    if (mark.place !== "candidate" && mark.place !== "straddle") continue;
    if (mark.place === "straddle" && mark.identifiable !== true) {
      // 橫跨欄位的圈印無法辨認時，以橢圓表示模糊範圍。
      ops.push({
        op: "ellipse",
        x: 210,
        y: 112,
        w: 58,
        h: 28,
        stroke: "#c4372f86",
        weight: 2.8,
      });
      continue;
    }
    const spot = boxSpot(String(mark.candidate));
    if (mark.place === "straddle") spot.x += 17;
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

// 親筆姓名代表簽名。
function signatureOps() {
  return [
    {
      op: "text",
      x: 210,
      y: 112,
      text: "王大明",
      size: 18,
      fill: "#1d4e89",
      align: "center",
    },
  ];
}

// 方框內的「私章」代表另蓋本人印章。
function sealOps() {
  return [
    { op: "rect", x: 183, y: 95, w: 54, h: 34, stroke: "#c4372f", weight: 2.4 },
    { op: "text", x: 210, y: 112, text: "私人印章", size: 13, fill: "#c4372f", align: "center" },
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
  ];
}

function makeDrawings(spec, serial) {
  const ops = baseForm(serial);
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
    // 選票上另寫文字或符號。
    ops.push({ op: "text", x: 210, y: 112, text: "？？？？？", size: 12, fill: "#24324a", align: "center" });
  }
  if (spec.altered === true) {
    // 斜線及「我不要了」表示圈選後塗改。
    ops.push({ op: "line", x1: 198, y1: 102, x2: 222, y2: 122, stroke: "#24324a", weight: 2.4 });
    ops.push({ op: "text", x: 210, y: 132, text: "我不要了", size: 8, fill: "#24324a", align: "center" });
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
