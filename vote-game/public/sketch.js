// p5 負責畫桌面、選票和黑板。唱票流程用畫布下面的按鈕，答案由伺服器結算。

const game = {
  id: null,
  mode: "start",
  ballot: null,
  counts: { 1: 0, 2: 0, 3: 0, invalid: 0 },
  trust: 70,
  index: 0,
  total: 0,
  shownAt: 0,
  busy: false,
  danmaku: [],
  nextDanmakuAt: 0,
};

const DANMAKU_MESSAGES = [
  "台北順起來",
  "台北順起來～～～～",
  "台北順起來！！！",
  "順順順順順順順順順順順順順順順順順順順順",
  "順順順",
  "小水滴團結力量大",
  "你的市長！！！我的市長！！！",
  "台北的市長～～～～",
  "大屯火山大屯火山大屯火山大屯火山大屯火山",
  "大屯火山",
  "誰是蜥蜴人",
  "唐哥我老大",
  "蜥蜴人蜥蜴人蜥蜴人蜥蜴人",
  "有人去唐老大的選前之夜嗎 聽說有飯菜 很好吃",
  "十二號王妃天崩開局穿越整頓霸凌者佀廣洋",
  "台北安可",
  "台北安可！！！",
  "台北安可非你不可",
  "非鼠不可",
  "連任加油",
  "支持蔣市長",
  "下架XX黨 撥亂反正",
  "安可安可安可安可安可",
  "哈囉",
  "你在開什麼啊",
  "拖拖拉拉",
  "有沒有在認真看",
  "選務人員辛苦了",
  "676767676776767677676767",
  "676767",
  "嗨嗨",
  "嘴巴閉閉",
  "開快一點",
  "好緊張",
  "民主可貴",
  "可以投票真好",
  "我愛台北",
  "爛台北",
];

const DANMAKU_STYLES = [
  { fill: [255, 246, 205, 218], stroke: [145, 105, 50, 210], ink: "#573b24" },
  { fill: [220, 246, 233, 218], stroke: [54, 119, 87, 210], ink: "#234d3d" },
  { fill: [255, 226, 218, 218], stroke: [162, 76, 62, 210], ink: "#692e2b" },
  { fill: [221, 239, 250, 218], stroke: [65, 111, 145, 210], ink: "#29465f" },
];

function setup() {
  const stage = document.getElementById("stage");
  const canvas = createCanvas(stage.clientWidth, stage.clientHeight);
  canvas.parent(stage);
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  textFont("PingFang TC, Heiti TC, sans-serif");
  bindUI();
  loadLeaders();
}

function windowResized() {
  const stage = document.getElementById("stage");
  resizeCanvas(stage.clientWidth, stage.clientHeight);
}

// =====================================================
// 修改 A：載入原本選票底圖及七張透明 PNG 疊圖
// =====================================================

let ballotImg = null;
let blackboardImg = null;
let woodImg = null;

// 存放無效票用的 PNG 疊圖。
const ballotOverlayImages = {};

// 疊圖的路徑。
const BALLOT_OVERLAY_ASSETS = {
  "mark-01": "invalid-nonofficial-like.png",
  "mark-02": "invalid-signature-wang-daming.png",
  "mark-03": "invalid-private-seal-chen-wu-xiong.png",
  "mark-04": "invalid-writing-lunch.png",
  "mark-05": "invalid-writing-mayor.png",
  "mark-06": "invalid-writing-doodle.png",
  "mark-07": "invalid-writing-reject.png",
  "mark-08": "fingerprint.png",
};

// 遊戲開始前預先載入所有圖片。
function preload() {

  // 原本的選票底圖，保持不變。
  ballotImg = loadImage(new URL("/assets/newballot.png", window.location.origin).href);

  woodImg = loadImage(new URL("/assets/wood.png", window.location.origin).href);
  blackboardImg = loadImage(new URL("/assets/blackboard.jpg", window.location.origin).href);

  // 載入透明 PNG。
  for (const [id, filename] of Object.entries(BALLOT_OVERLAY_ASSETS)) {
    const assetUrl = new URL(`/assets/${filename}`, window.location.origin).href;
    const overlay = loadImage(assetUrl, undefined, () => {
      console.error(`選票疊圖載入失敗：${assetUrl}`);
    });
    ballotOverlayImages[id] = overlay;
    ballotOverlayImages[`assets/${filename}`] = overlay;
  }
}

const UI_FONT = "PingFang TC, Heiti TC, sans-serif";
const BALLOT_FONT = '"Noto Serif TC", "Songti TC", PMingLiU, serif';
const fontLoaded = new Set();

// canvas 不會自己下載字型：把這張選票用到的字交給瀏覽器預先載入，之後每一幀就會用新字型。
function preloadBallotFont(ballot) {
  if (fontLoaded.has(ballot.id) || !document.fonts) return;
  fontLoaded.add(ballot.id);
  let chars = "";
  for (const op of ballot.drawings) if (op.op === "text") chars += op.text;
  document.fonts.load('500 16px "Noto Serif TC"', chars).catch(() => {});
}

function draw() {
  background("#6b4428");
  textFont(UI_FONT);
  const areas = layoutAreas();
  if (game.ballot) drawBallot(areas.paper, game.ballot);
  else drawTray(areas.paper);
  textFont(UI_FONT);
  drawBoard(areas.board, game.counts);
  updateAndDrawDanmaku();
}

function updateAndDrawDanmaku() {
  if (game.mode !== "play" && game.mode !== "event") return;
  const now = millis();
  if (game.mode === "play" && now >= game.nextDanmakuAt) {
    spawnDanmaku();
    game.nextDanmakuAt = now + random(650, 1450);
  }

  textAlign(LEFT, CENTER);
  for (let i = game.danmaku.length - 1; i >= 0; i -= 1) {
    const item = game.danmaku[i];
    item.x -= item.speed * deltaTime / 1000;
    push();
    textFont(UI_FONT);
    textSize(item.size);
    textStyle(item.bold ? BOLD : NORMAL);
    noStroke();
    fill(...item.style.fill);
    rect(item.x, item.y, item.w, item.h, item.h / 2);
    noStroke();
    fill(item.style.ink);
    text(item.message, item.x + 11, item.y + item.h / 2);
    pop();
    if (item.x + item.w < 0) game.danmaku.splice(i, 1);
  }
}

function spawnDanmaku() {
  const message = random(DANMAKU_MESSAGES);
  const size = random(17, 25);
  const style = random(DANMAKU_STYLES);
  const bold = random() < 0.55;
  push();
  textFont(UI_FONT);
  textSize(size);
  textStyle(bold ? BOLD : NORMAL);
  const w = textWidth(message) + 22;
  pop();
  const h = size + 16;
  game.danmaku.push({
    message,
    x: width + 8,
    y: random(8, Math.max(9, height - h - 8)),
    w,
    h,
    size,
    speed: random(90, 175),
    bold,
    style,
  });
}

function layoutAreas() {
  if (width < 760) {
    return {
      board: { x: 16, y: 14, w: width - 32, h: height * 0.3 },
      paper: { x: 16, y: height * 0.3 + 28, w: width - 32, h: height * 0.7 - 42 },
    };
  }
  const boardW = Math.min(230, width * 0.3);
  return {
    board: { x: 16, y: 14, w: boardW, h: height - 28 },
    paper: { x: boardW + 40, y: 14, w: width - boardW - 56, h: height - 28 },
  };
}

function drawTray(area) {
  noStroke();
  fill("#3e2414");
  rect(area.x + 8, area.y + 10, area.w, area.h, 8);
  fill("#8a5a32");
  rect(area.x, area.y, area.w, area.h, 8);
  fill("#2b1a10");
  rect(area.x + area.w * 0.18, area.y + 28, area.w * 0.64, 14, 6);
  fill("#f6f1df");
  textAlign(CENTER, CENTER);
  textSize(Math.min(42, area.w / 8));
  text("票匭", area.x + area.w / 2, area.y + area.h / 2);
  textSize(16);
  fill("#f3e6d4");
  text("抽出一張就唱一張", area.x + area.w / 2, area.y + area.h / 2 + 48);
}

function drawBallot(area, ballot) {
  const paper = ballot.paper;
  const scale = Math.min(area.w / paper.w, area.h / paper.h);
  const pw = paper.w * scale;
  const ph = paper.h * scale;
  const px = area.x + (area.w - pw) / 2;
  const py = area.y + (area.h - ph) / 2;
  noStroke();
  fill(40, 24, 12, 90);
  rect(px + 8, py + 10, pw, ph);
  paintBallot(window, px, py, pw, ph, scale, ballot);
}

// 在 g（主畫布或 createGraphics）上畫一張有紙質的選票。
function paintBallot(g, px, py, pw, ph, scale, ballot) {
  const sameRatio = ballotImg &&
    Math.abs(pw / ph - ballotImg.width / ballotImg.height) < 0.01;

  if (sameRatio) {
    g.image(ballotImg, px, py, pw, ph);
  } else {
    g.noStroke();
    g.fill("#f3ead3");
    g.rect(px, py, pw, ph);
  }

  preloadBallotFont(ballot);
  g.textFont(BALLOT_FONT);

  const map = { ox: px, oy: py, scale };

  // 第一層：一般選票元素
  for (const op of ballot.drawings) {
    if (op.op !== "asset") {
      drawOp(op, map, g);
    }
  }

  // 第二層：七張 PNG，最後繪製，確保位於最上層
  for (const op of ballot.drawings) {
    if (op.op === "asset") {
      drawOp(op, map, g);
    }
  }
}

// 把一張選票畫成圖片網址，給「唱錯的選票」小視窗用。
function ballotImage(ballot) {
  const w = ballot.paper.w;
  const h = ballot.paper.h;
  const pg = createGraphics(w, h);
  pg.pixelDensity(1);
  paintBallot(pg, 0, 0, w, h, 1, ballot);
  const url = pg.elt.toDataURL("image/png");
  pg.remove();
  return url;
}

function ink(hex, alpha) {
  const c = color(hex);
  c.setAlpha(alpha ?? 255);
  return c;
}

// =====================================================
// 修改 B：drawOp() 新增 PNG 疊圖功能
// =====================================================

function drawOp(op, map, g = window) {
  // 印泥紅色：先疊一層淡淡暈開的粗線，再蓋上本體，邊緣就不像電腦畫的細線。
  if (!op.bleed && (op.stroke === "#c4372f" || op.fill === "#c4372f")) {
    drawOp({ ...op, bleed: true, alpha: (op.alpha ?? 255) * 0.35, weight: (op.weight || 1) * 1.5 }, map, g);
    op = { ...op, bleed: true, alpha: (op.alpha ?? 255) * 0.85 };
  }

  const x = map.ox + op.x * map.scale;
  const y = map.oy + op.y * map.scale;

  if (op.stroke) {
    g.stroke(ink(op.stroke, op.alpha));
    g.strokeWeight((op.weight || 1) * map.scale);
  } else {
    g.noStroke();
  }

  if (op.fill) g.fill(ink(op.fill, op.alpha));
  else g.noFill();

  if (op.op === "rect") {
    if (op.dash) drawingContext.setLineDash(op.dash.map((value) => value * map.scale));
    g.rect(x, y, op.w * map.scale, op.h * map.scale);
    if (op.dash) drawingContext.setLineDash([]);

  } else if (op.op === "ellipse") {
    g.ellipse(x, y, op.w * map.scale, op.h * map.scale);

  } else if (op.op === "line") {
    g.line(
      map.ox + op.x1 * map.scale,
      map.oy + op.y1 * map.scale,
      map.ox + op.x2 * map.scale,
      map.oy + op.y2 * map.scale
    );

  } else if (op.op === "arc") {
    g.arc(x, y, op.w * map.scale, op.h * map.scale, op.start, op.stop, OPEN);

  } else if (op.op === "poly") {
    g.beginShape();
    for (const point of op.points) {
      g.vertex(map.ox + point[0] * map.scale, map.oy + point[1] * map.scale);
    }
    g.endShape(CLOSE);

  } else if (op.op === "polyline") {
    g.beginShape();
    for (const point of op.points) {
      g.vertex(map.ox + point[0] * map.scale, map.oy + point[1] * map.scale);
    }
    g.endShape();

  } else if (op.op === "text") {
    g.noStroke();
    g.textStyle(op.bold ? BOLD : NORMAL);
    g.textAlign(op.align === "center" ? CENTER : LEFT, CENTER);
    g.textSize((op.size || 14) * map.scale);
    g.text(op.text, x, y);

  } else if (op.op === "asset") {

    // 取得指定的 PNG 圖片。
    const overlay = ballotOverlayImages[op.src];

    // 確認圖片已經成功載入。
    if (overlay && overlay.width > 0 && overlay.canvas) {
      g.push();

      // 整張疊圖 PNG 與底圖同為 960×540；小圖（如指印）可只給 w，高度依圖片比例換算，
      // 並用 center: true 讓 (x, y) 當作圖片中心。
      const dw = op.w * map.scale;
      const dh = (op.h ?? (op.w * overlay.height) / overlay.width) * map.scale;
      const dx = map.ox + op.x * map.scale - (op.center ? dw / 2 : 0);
      const dy = map.oy + op.y * map.scale - (op.center ? dh / 2 : 0);
      g.drawingContext.drawImage(
        overlay.canvas,
        0,
        0,
        overlay.width,
        overlay.height,
        dx,
        dy,
        dw,
        dh
      );

      g.pop();
    }
  }
}

// 圖片等比例填滿指定範圍（cover），超出的部分從中央裁掉。
// 先縮成目標大小存起來，視窗大小改變時才重做，避免每幀縮放大圖。
const coverCaches = {};
function drawCover(img, key, x, y, w, h) {
  if (!img || !img.width) return false;
  w = Math.round(w);
  h = Math.round(h);
  let cache = coverCaches[key];
  if (!cache || cache.width !== w || cache.height !== h) {
    if (cache) cache.remove();
    cache = createGraphics(w, h);
    cache.pixelDensity(1);
    const scale = Math.max(w / img.width, h / img.height);
    const sw = w / scale;
    const sh = h / scale;
    cache.image(img, 0, 0, w, h, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh);
    coverCaches[key] = cache;
  }
  image(cache, x, y, w, h);
  return true;
}

function drawBoard(area, counts) {
  noStroke();
  fill("#4a3020");
  rect(area.x - 8, area.y - 8, area.w + 16, area.h + 16, 6);
  drawCover(woodImg, "wood", area.x - 8, area.y - 8, area.w + 16, area.h + 16);
  fill("#1d3b34");
  rect(area.x, area.y, area.w, area.h, 4);
  drawCover(blackboardImg, "blackboard", area.x, area.y, area.w, area.h);
  fill("#f6f1df");
  textAlign(LEFT, TOP);
  textSize(Math.min(26, area.w / 8));
  text("統計", area.x + 14, area.y + 10);

  const rows = [
    ["1", "1號 沈小圓"],
    ["2", "2號 蔣小叉"],
    ["3", "3號 唐小角"],
    ["invalid", "無效"],
  ];
  const top = area.y + 48;
  const rowH = (area.h - 56) / rows.length;
  const unit = Math.min(28, (rowH - 36) / 1.1);
  for (let i = 0; i < rows.length; i += 1) {
    const key = rows[i][0];
    const y = top + i * rowH;
    stroke("#f4f0e2");
    strokeWeight(1);
    line(area.x + 10, y - 4, area.x + area.w - 10, y - 4);
    noStroke();
    fill("#f6f1df");
    textSize(Math.min(18, area.w / 10));
    textAlign(LEFT, TOP);
    text(rows[i][1], area.x + 14, y);
    textAlign(RIGHT, TOP);
    text(String(counts[key] || 0), area.x + area.w - 14, y);
    textAlign(LEFT, TOP);
    drawTallies(area.x + 14, y + 28, counts[key] || 0, unit, area.w - 28);
  }
}

// 五畫成一個「正」，不足五畫就留下還沒寫完的那個字；一行放不下就換行。
function drawTallies(x, y, count, unit, maxWidth) {
  const groups = Math.floor(count / 5);
  const rest = count % 5;
  const gap = 10;
  const step = unit * 0.9 + gap;
  const perRow = Math.max(1, Math.floor((maxWidth + gap) / step));
  const total = groups + (rest > 0 ? 1 : 0);
  for (let i = 0; i < total; i += 1) {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const strokes = i < groups ? 5 : rest;
    drawZheng(x + col * step, y + row * (unit * 1.1 + 8), strokes, unit);
  }
}

// 「正」依筆順：①上面一橫 ②中間一豎 ③中間往右的短橫 ④左邊短豎 ⑤底下一橫。
function drawZheng(x, y, strokes, unit) {
  const w = unit * 0.9;
  const h = unit * 1.1;
  push();
  stroke("#f4f0e2");
  strokeWeight(Math.max(2.5, unit * 0.12));
  strokeCap(ROUND);
  noFill();
  if (strokes >= 1) line(x, y, x + w, y);
  if (strokes >= 2) line(x + w * 0.5, y, x + w * 0.5, y + h);
  if (strokes >= 3) line(x + w * 0.5, y + h * 0.45, x + w, y + h * 0.45);
  if (strokes >= 4) line(x + w * 0.15, y + h * 0.45, x + w * 0.15, y + h);
  if (strokes >= 5) line(x, y + h, x + w, y + h);
  pop();
}

function bindUI() {
  document.getElementById("sound-toggle").addEventListener("click", toggleSound);
  bindVolumePanel();
  updateSoundUI();
  document.getElementById("intro-start-btn")
    .addEventListener("click", playIntro);
  document.getElementById("guide-next-overview").addEventListener("click", () => showGuidePage("duties"));
  document.getElementById("guide-next-duties").addEventListener("click", () => showGuidePage("rules"));
  document.getElementById("guide-next-rules").addEventListener("click", () => showGuidePage("start"));
  document.getElementById("guide-back-duties").addEventListener("click", () => showGuidePage("overview"));
  document.getElementById("guide-back-rules").addEventListener("click", () => showGuidePage("duties"));
  document.getElementById("guide-back-start").addEventListener("click", () => showGuidePage("rules"));
  document.getElementById("start-form").addEventListener("submit", startGame);
  document.getElementById("wrong-btn").addEventListener("click", openWrong);
  document.getElementById("wrong-close").addEventListener("click", () => {
    document.getElementById("overlay-wrong").hidden = true;
  });
  document.getElementById("again-btn").addEventListener("click", () => {
    sessionStorage.setItem("skipIntro", "true");
    window.location.reload();
  });
  const choiceButtons = document.querySelectorAll("[data-choice]");
  for (const button of choiceButtons) {
    button.addEventListener("click", () => callBallot(button.dataset.choice));
  }
  document.addEventListener("keydown", onKey);
  setInterval(updateTimer, 200);
  renderControls();
}

function showGuidePage(page) {
  for (const section of document.querySelectorAll("[data-guide-page]")) {
    section.hidden = section.dataset.guidePage !== page;
  }
  document.querySelector(".panel.guide").scrollTop = 0;
}

function onKey(event) {
  if (game.mode !== "play") return;
  if (event.target && event.target.id === "player-name") return;
  if (event.key === "1") callBallot("1");
  if (event.key === "2") callBallot("2");
  if (event.key === "3") callBallot("3");
  if (event.key === "0") callBallot("invalid");
}

function updateTimer() {
  const node = document.getElementById("timer");
  if (game.mode !== "play") {
    node.textContent = "0.0";
    return;
  }
  const seconds = (performance.now() - game.shownAt) / 1000;
  node.textContent = seconds.toFixed(1);
}

async function startGame(event) {
  event.preventDefault();
  if (game.busy) return;
  const name = document.getElementById("player-name").value.trim();
  startBgm(); // 要在使用者按鈕的當下播放，瀏覽器才會允許
  const data = await postJson("/api/sessions", { name });
  if (!data) {
    stopBgm();
    return;
  }
  game.id = data.id;
  game.counts = data.counts;
  document.getElementById("overlay-start").hidden = true;
  acceptBallot(data);
}

// 按下選項就直接送出這一張，伺服器回覆後馬上換下一張。
async function callBallot(choice) {
  if (game.mode !== "play" || game.busy) return;
  game.busy = true;
  renderControls();
  const ms = Math.round(performance.now() - game.shownAt);
  const data = await postJson(`/api/sessions/${game.id}/calls`, {
    ballotId: game.ballot.id,
    firstChoice: choice,
    finalChoice: choice,
    corrections: 0,
    ms,
  });
  game.busy = false;
  if (!data) {
    renderControls();
    return;
  }
  game.counts = data.counts;
  setTrust(data.trust);
  if (data.event) {
    setProgress(game.index, game.total);
    showEvent(data.event);
    return;
  }
  if (data.finished) {
    showResult(data.result);
    return;
  }
  acceptBallot(data);
}

function acceptBallot(data) {
  game.ballot = data.ballot;
  game.index = data.index;
  game.total = data.total;
  game.shownAt = performance.now();
  game.mode = "play";
  if (data.counts) game.counts = data.counts;
  if (data.trust !== undefined) setTrust(data.trust);
  setProgress(data.index - 1, data.total);
  renderControls();
}

const PEOPLE_IMAGES = [
  "people-a-zhi.png",
  "people-a-ma.png",
  "people-girl.png",
];

function showAvatar() {
  const filename = PEOPLE_IMAGES[Math.floor(Math.random() * PEOPLE_IMAGES.length)];
  const image = document.createElement("img");
  image.src = `/assets/${filename}`;
  image.alt = "事件中的民眾";
  document.getElementById("event-avatar").replaceChildren(image);
}

function showEvent(event) {
  game.mode = "event";
  showAvatar();
  document.getElementById("event-title").textContent = event.title;
  document.getElementById("event-text").textContent = event.text;
  document.getElementById("event-reply").textContent = "";
  const box = document.getElementById("event-choices");
  box.replaceChildren();
  for (const choice of event.choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice.label;
    button.addEventListener("click", () => pickEvent(event.id, choice.id));
    box.appendChild(button);
  }
  document.getElementById("overlay-event").hidden = false;
  renderControls();
}

async function pickEvent(eventId, choiceId) {
  if (game.busy) return;
  game.busy = true;
  const data = await postJson(`/api/sessions/${game.id}/events`, { eventId, choiceId });
  game.busy = false;
  if (!data) return;
  setTrust(data.trust);
  document.getElementById("event-reply").textContent = data.reply;
  const box = document.getElementById("event-choices");
  box.replaceChildren();
  const next = document.createElement("button");
  next.type = "button";
  next.textContent = data.finished ? "看結算" : "繼續唱票";
  next.addEventListener("click", () => {
    document.getElementById("overlay-event").hidden = true;
    if (data.finished) showResult(data.result);
    else acceptBallot(data);
  });
  box.appendChild(next);
}

function showResult(result) {
  game.mode = "result";
  game.ballot = null;
  const wrong = result.total - result.correct;
  document.getElementById("result-title").textContent = `${result.name} 的結算`;
  document.getElementById("accuracy").textContent = percent(result.accuracy);
  document.getElementById("accuracy-detail").textContent = `${result.total} 張中唱對 ${result.correct} 張`;
  document.getElementById("wrong-count").textContent = `${wrong} 張`;
  document.getElementById("avg-seconds").textContent = `${result.avgSeconds.toFixed(1)} 秒`;
  document.getElementById("result-trust").textContent = String(result.trust);
  const errorList = document.getElementById("error-list");
  errorList.replaceChildren();
  if (!result.errors.length) {
    const item = document.createElement("li");
    item.textContent = "沒有唱錯的類型，全對！";
    errorList.appendChild(item);
  } else {
    for (const error of result.errors) {
      const item = document.createElement("li");
      item.textContent = `${error.label} × ${error.count}`;
      errorList.appendChild(item);
    }
  }
  game.wrongBallots = result.wrongBallots || [];
  document.getElementById("wrong-btn").disabled = wrong === 0;
  fillCompare(result.called, result.official);
  renderLeaders(result.leaderboard, "result-leaders");
  document.getElementById("overlay-result").hidden = false;
  setProgress(result.total, result.total);
  renderControls();
}

// 黑板對照：你唱的和實際不同的那一列標紅，並顯示差幾張。
const CHOICE_NAMES = { 1: "1號 沈小圓", 2: "2號 蔣小叉", 3: "3號 唐小角", invalid: "無效票" };

function openWrong() {
  const list = document.getElementById("wrong-list");
  list.replaceChildren();
  for (const item of game.wrongBallots || []) {
    const figure = document.createElement("figure");
    const img = document.createElement("img");
    img.src = ballotImage(item.ballot);
    img.alt = "唱錯的選票";
    const caption = document.createElement("figcaption");
    caption.textContent = `你唱：${CHOICE_NAMES[item.called]}　正解：${CHOICE_NAMES[item.expected]}${item.rule ? `（${item.rule}）` : ""}`;
    figure.append(img, caption);
    list.appendChild(figure);
  }
  if (!list.children.length) {
    const note = document.createElement("p");
    note.textContent = "沒有收到唱錯的選票資料。請確認 routes/api.js 已換成新版，並重新啟動伺服器（npm start）。";
    list.appendChild(note);
  }
  document.getElementById("overlay-wrong").hidden = false;
}

function fillCompare(called, official) {
  const body = document.getElementById("compare-body");
  body.replaceChildren();
  const rows = [
    ["1", "1號 沈小圓"],
    ["2", "2號 蔣小叉"],
    ["3", "3號 唐小角"],
    ["invalid", "無效票"],
  ];
  for (const row of rows) {
    const mine = called[row[0]] || 0;
    const real = official[row[0]] || 0;
    const gap = mine - real;
    const gapText = gap === 0 ? "✓" : gap > 0 ? `多 ${gap}` : `少 ${-gap}`;
    const tr = document.createElement("tr");
    tr.classList.toggle("diff", gap !== 0);
    for (const value of [row[1], mine, real, gapText]) {
      const td = document.createElement("td");
      td.textContent = String(value);
      tr.appendChild(td);
    }
    body.appendChild(tr);
  }
}

function renderControls() {
  const playing = game.mode === "play" && !game.busy;
  const buttons = document.querySelectorAll("[data-choice]");
  for (const button of buttons) {
    button.disabled = !playing;
  }
}

// 上方進度條：done 是已經唱完的張數。
function setProgress(done, total) {
  const percentDone = total === 0 ? 0 : (done / total) * 100;
  document.getElementById("progress-fill").style.width = `${percentDone}%`;
  document.getElementById("progress-num").textContent = `${done} / ${total}`;
}

function setTrust(value) {
  game.trust = value;
  const fill = document.getElementById("trust-fill");
  fill.style.width = `${value}%`;
  document.getElementById("trust-num").textContent = String(value);
  if (value >= 70) fill.style.background = "#2f7d4a";
  else if (value >= 40) fill.style.background = "#c48a2a";
  else fill.style.background = "#a33b32";
}

let toastTimer = null;

// 下方不再常駐顯示狀態，只有連線出錯這類訊息會短暫浮出。
function setStatus(text) {
  const node = document.getElementById("status");
  node.textContent = text;
  node.parentElement.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.parentElement.classList.remove("show"), 3000);
}

function percent(rate) {
  return `${(Math.round(rate * 1000) / 10).toFixed(1)}%`;
}

async function postJson(url, body) {
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (error) {
    setStatus("連不上開票所伺服器。");
    return null;
  }
  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    setStatus("伺服器回應不正常。");
    return null;
  }
  if (!response.ok) {
    setStatus(data.error || "剛剛那一步沒有成功。");
    return null;
  }
  return data;
}

async function loadLeaders() {
  try {
    const response = await fetch("/api/leaderboard");
    if (!response.ok) return;
    const list = await response.json();
    renderLeaders(list, "start-leaders");
  } catch (error) {
    console.error("排行榜載入失敗：", error);
    renderLeaders([], "start-leaders");
  }
}

function renderLeaders(list, elementId) {
  const tbody = document.getElementById(elementId);
  tbody.replaceChildren();

  if (!list || list.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");

    td.colSpan = 6;
    td.textContent = "還沒有紀錄";

    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  const medals = ["🥇", "🥈", "🥉"];

  list.forEach((row, index) => {
    const tr = document.createElement("tr");
    const seconds = Number(row.avgSeconds || 0).toFixed(1);

    const values = [
      medals[index] || "",
      index + 1,
      row.name,
      percent(row.accuracy),
      row.trust,
      `${seconds} 秒`
    ];

    values.forEach((value) => {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

function playIntro() {
  const video = document.getElementById("intro-video");
  const button = document.getElementById("intro-start-btn");
  const overlay = document.getElementById("overlay-intro");

  button.style.display = "none";
  video.currentTime = 0;
  video.muted = !sound.on;
  video.volume = sound.volume;

  video.onended = () => {
    overlay.classList.add("fade-out");

    setTimeout(() => {
      overlay.style.display = "none";
    }, 800);
  };

  video.play().catch((error) => {
    console.error("影片播放失敗：", error);
    button.style.display = "";
  });
}

// =====================================================
// 聲音控制：開關 + 垂直音量面板，控制開場影片與背景音樂，狀態記在 localStorage
// 音量面板只在聲音開啟時出現，操作後 3 秒淡出
// =====================================================

const DEFAULT_VOLUME = 0.5;
const VOLUME_HIDE_MS = 3000;
const sound = {
  on: loadSoundSetting("soundOn", "true") !== "false",
  volume: loadVolume(),
  hideTimer: null,
  hovering: false,
  dragging: false,
};

// 讀取上次的設定；沒有設定過就用預設值。
function loadSoundSetting(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch (error) {
    return fallback;
  }
}

function saveSoundSetting() {
  try {
    localStorage.setItem("soundOn", String(sound.on));
    localStorage.setItem("soundVolume", String(sound.volume));
  } catch (error) {
    // 瀏覽器不讓存就算了，這次照常使用
  }
}

// 音量是 0 到 1 的數字，讀到怪值就退回預設。
function loadVolume() {
  const volume = Number(loadSoundSetting("soundVolume", String(DEFAULT_VOLUME)));
  return volume >= 0 && volume <= 1 ? volume : DEFAULT_VOLUME;
}

// 按下 icon：切換開關。打開時音量面板跳出來，3 秒後淡出。
function toggleSound() {
  sound.on = !sound.on;
  if (sound.on && sound.volume === 0) sound.volume = DEFAULT_VOLUME;
  saveSoundSetting();
  updateSoundUI();
  if (sound.on) showVolumePanel();
  else hideVolumePanel();
}

// 依目前狀態更新圖示、音量面板、影片和背景音樂。
function updateSoundUI() {
  const icon = document.getElementById("sound-icon");
  const audible = sound.on && sound.volume > 0;
  icon.src = audible ? "assets/on.png" : "assets/off.png";
  icon.alt = audible ? "聲音開啟" : "聲音關閉";
  const panel = document.getElementById("volume-panel");
  panel.style.setProperty("--vol", String(sound.volume));
  panel.setAttribute("aria-valuenow", String(Math.round(sound.volume * 100)));
  for (const media of [document.getElementById("intro-video"), document.getElementById("bgm")]) {
    media.muted = !sound.on;
    media.volume = sound.volume;
  }
}

// 顯示音量面板，並重新計時 3 秒；滑鼠停在上面或正在拖曳時不會淡出。
function showVolumePanel() {
  if (!sound.on) return;
  document.getElementById("volume-panel").classList.add("show");
  clearTimeout(sound.hideTimer);
  if (sound.hovering || sound.dragging) return;
  sound.hideTimer = setTimeout(hideVolumePanel, VOLUME_HIDE_MS);
}

function hideVolumePanel() {
  clearTimeout(sound.hideTimer);
  document.getElementById("volume-panel").classList.remove("show");
}

// 設定音量（0 到 1），並存起來。
function setVolume(volume) {
  sound.volume = Math.min(1, Math.max(0, volume));
  saveSoundSetting();
  updateSoundUI();
  showVolumePanel();
}

// 依滑鼠 / 手指的高度算音量：越往上越大。
function volumeFromPointer(event) {
  const rect = document.getElementById("volume-track").getBoundingClientRect();
  return (rect.bottom - event.clientY) / rect.height;
}

function bindVolumePanel() {
  const control = document.getElementById("sound-control");
  const panel = document.getElementById("volume-panel");

  // 滑鼠移到 icon 上就叫出面板（觸控裝置不用，避免跟點擊開關打架）
  control.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    sound.hovering = true;
    showVolumePanel();
  });
  control.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    sound.hovering = false;
    showVolumePanel();
  });

  // 拖曳調整音量
  panel.addEventListener("pointerdown", (event) => {
    sound.dragging = true;
    panel.setPointerCapture(event.pointerId);
    setVolume(volumeFromPointer(event));
  });
  panel.addEventListener("pointermove", (event) => {
    if (sound.dragging) setVolume(volumeFromPointer(event));
  });
  const stopDrag = () => {
    sound.dragging = false;
    showVolumePanel();
  };
  panel.addEventListener("pointerup", stopDrag);
  panel.addEventListener("pointercancel", stopDrag);

  // 鍵盤：上下方向鍵調整
  panel.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp" || event.key === "ArrowRight") setVolume(sound.volume + 0.05);
    else if (event.key === "ArrowDown" || event.key === "ArrowLeft") setVolume(sound.volume - 0.05);
    else return;
    event.preventDefault();
  });
}

// 遊戲開始後播放背景音樂（循環）。關掉聲音時仍然播放但是靜音，
// 這樣之後打開開關就能馬上聽到，不會因為瀏覽器限制而播不出來。
function startBgm() {
  const bgm = document.getElementById("bgm");
  bgm.muted = !sound.on;
  bgm.volume = sound.volume;
  bgm.play().catch((error) => {
    console.error("背景音樂播放失敗：", error);
  });
}

function stopBgm() {
  const bgm = document.getElementById("bgm");
  bgm.pause();
  bgm.currentTime = 0;
}