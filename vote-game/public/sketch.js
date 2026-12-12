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
};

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

function draw() {
  background("#6b4428");
  const areas = layoutAreas();
  if (game.ballot) drawBallot(areas.paper, game.ballot);
  else drawTray(areas.paper);
  drawBoard(areas.board, game.counts);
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
  fill(40, 24, 12, 70);
  rect(px + 8, py + 8, pw, ph);
  fill("#f7f1e4");
  rect(px, py, pw, ph);
  const map = { ox: px, oy: py, scale };
  for (const op of ballot.drawings) drawOp(op, map);
}

function ink(hex, alpha) {
  const c = color(hex);
  c.setAlpha(alpha ?? 255);
  return c;
}

function drawOp(op, map) {
  const x = map.ox + op.x * map.scale;
  const y = map.oy + op.y * map.scale;
  if (op.stroke) {
    stroke(ink(op.stroke, op.alpha));
    strokeWeight((op.weight || 1) * map.scale);
  } else {
    noStroke();
  }
  if (op.fill) fill(ink(op.fill, op.alpha));
  else noFill();

  if (op.op === "rect") {
    if (op.dash) drawingContext.setLineDash(op.dash.map((value) => value * map.scale));
    rect(x, y, op.w * map.scale, op.h * map.scale);
    if (op.dash) drawingContext.setLineDash([]);
  } else if (op.op === "ellipse") {
    ellipse(x, y, op.w * map.scale, op.h * map.scale);
  } else if (op.op === "line") {
    line(
      map.ox + op.x1 * map.scale,
      map.oy + op.y1 * map.scale,
      map.ox + op.x2 * map.scale,
      map.oy + op.y2 * map.scale
    );
  } else if (op.op === "arc") {
    arc(x, y, op.w * map.scale, op.h * map.scale, op.start, op.stop, OPEN);
  } else if (op.op === "poly") {
    beginShape();
    for (const point of op.points) {
      vertex(map.ox + point[0] * map.scale, map.oy + point[1] * map.scale);
    }
    endShape(CLOSE);
  } else if (op.op === "polyline") {
    beginShape();
    for (const point of op.points) {
      vertex(map.ox + point[0] * map.scale, map.oy + point[1] * map.scale);
    }
    endShape();
  } else if (op.op === "text") {
    noStroke();
    textAlign(op.align === "center" ? CENTER : LEFT, CENTER);
    textSize((op.size || 14) * map.scale);
    text(op.text, x, y);
  }
}

function drawBoard(area, counts) {
  noStroke();
  fill("#4a3020");
  rect(area.x - 8, area.y - 8, area.w + 16, area.h + 16, 6);
  fill("#1d3b34");
  rect(area.x, area.y, area.w, area.h, 4);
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
  document.getElementById("start-form").addEventListener("submit", startGame);
  document.getElementById("again-btn").addEventListener("click", () => {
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
  const data = await postJson("/api/sessions", { name });
  if (!data) return;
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
  setStatus("看清楚再唱。");
  renderControls();
}

function showEvent(event) {
  game.mode = "event";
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
  setStatus("先處理現場狀況。");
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
  fillCompare(result.called, result.official);
  renderLeaders(result.leaderboard, "result-leaders");
  document.getElementById("overlay-result").hidden = false;
  setProgress(result.total, result.total);
  setStatus("結算完成。");
  renderControls();
}

// 黑板對照：你唱的和實際不同的那一列標紅，並顯示差幾張。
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

function setStatus(text) {
  document.getElementById("status").textContent = text;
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
    renderLeaders([], "start-leaders");
  }
}

function renderLeaders(list, elementId) {
  const ol = document.getElementById(elementId);
  ol.replaceChildren();
  if (!list || list.length === 0) {
    const item = document.createElement("li");
    item.textContent = "還沒有紀錄";
    ol.appendChild(item);
    return;
  }
  for (const row of list) {
    const item = document.createElement("li");
    const seconds = Number(row.avgSeconds || 0).toFixed(1);
    const who = document.createElement("strong");
    who.textContent = row.name;
    const detail = document.createElement("span");
    detail.textContent = `良率 ${percent(row.accuracy)} · 信任 ${row.trust} · 平均 ${seconds} 秒`;
    item.append(who, detail);
    ol.appendChild(item);
  }
}