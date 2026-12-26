// 新幹線発車標の制御コード。1枚 = 横8文字 × 5行(列車2本 × 2行 + 案内スクロール1行)

const TYPE_COLORS = { のぞみ: "yellow", ひかり: "red", こだま: "blue" };
const BOARD_ROWS = 5;
const SCROLL_ROW = 4;
const SCROLL_DOTS_PER_SEC = 60;
const BOARD_MAX_WIDTH = 960;

// 1行目: 種別・号数・時刻 / 2行目: 行先・両数
function drawTrain(board, row, entry) {
  board.clearRow(row);
  board.clearRow(row + 1);
  if (!entry) return;
  const color = TYPE_COLORS[entry.type] ?? "white";
  board.drawText(0, row, entry.type, color);
  board.drawTextRight(108, row, String(entry.number), "white");
  board.drawText(108, row, "号", "white");
  board.drawTextRight(LED_COLS, row, `${entry.hour}:${String(entry.min).padStart(2, "0")}`, "green");

  // 2文字の行先は3文字幅にそろえる(例:「博　多」)
  const dest = entry.dest.length === 2 ? [...entry.dest].join("　") : entry.dest;
  board.drawText(0, row + 1, `${dest}行`, "white");
  board.drawTextRight(LED_COLS, row + 1, `${entry.cars}両`, "cyan");
}

function buildGuide(station, entries) {
  return entries.flatMap((entry) => [
    { text: `${entry.type}${entry.number}号`, color: "yellow" },
    { text: `　${entry.dest}行　停車駅は、${getStops(station, entry).join("、")}です。　　`, color: "white" },
  ]);
}

function drawGuide(board, guide, x) {
  board.clearRow(SCROLL_ROW, "navy");
  for (const { text, color } of guide) x = board.drawText(x, SCROLL_ROW, text, color);
}

async function main() {
  const res = await fetch("fonts24.json");
  if (!res.ok) throw new Error(`fonts24.json: ${res.status}`);
  const fonts = await res.json();
  const { name, directions, schedule } = SHINKANSEN_STATION;

  const simulatedStart = getSimulatedNow();
  const offset = simulatedStart ? simulatedStart.getTime() - Date.now() : 0;

  document.getElementById("station-name").textContent = `${name}駅`;
  const boardList = document.getElementById("board-list");

  const panels = directions.map(({ id, label }) => {
    const panel = document.createElement("section");
    panel.className = "panel";
    const heading = document.createElement("h2");
    heading.className = "panel-label";
    heading.textContent = label;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    panel.append(heading, canvas);
    boardList.append(panel);
    return { id, label, canvas, board: new LedBoard(canvas, fonts, BOARD_ROWS), key: null };
  });

  function resize() {
    const frame = panels[0].canvas.parentElement;
    const style = getComputedStyle(frame);
    const chrome = ["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"]
      .reduce((sum, prop) => sum + parseFloat(style[prop]), 0);
    const width = Math.min(BOARD_MAX_WIDTH, boardList.clientWidth - chrome);
    for (const { board } of panels) board.resize(width);
  }

  // 次発が変わったときだけ描き直し、案内を右端から流し直す
  function updateTrains(timestamp) {
    const now = new Date(Date.now() + offset);
    for (const panel of panels) {
      const entries = getNextDepartures(schedule, panel.id, now, 2);
      const key = entries.map((e) => `${e.type}${e.number}`).join();
      if (key === panel.key) continue;
      panel.key = key;
      panel.guide = buildGuide(name, entries);
      panel.guideWidth = panel.guide.reduce((sum, seg) => sum + ledTextWidth(seg.text), 0);
      panel.startedAt = timestamp;
      drawTrain(panel.board, 0, entries[0]);
      drawTrain(panel.board, 2, entries[1]);
      panel.canvas.setAttribute("aria-label", `${panel.label} ` + entries
        .map((e) => `${e.type}${e.number}号 ${e.hour}時${e.min}分発 ${e.dest}行 ${e.cars}両`)
        .join("、"));
    }
  }

  // 動きを減らす設定では、流さずに8文字ずつ切り替える
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function guidePosition(panel, timestamp) {
    const elapsed = Math.max(0, timestamp - panel.startedAt) / 1000;
    if (reducedMotion.matches) {
      const pages = Math.ceil(panel.guideWidth / LED_COLS);
      return -(Math.floor(elapsed / 4) % pages) * LED_COLS;
    }
    return LED_COLS - (Math.floor(elapsed * SCROLL_DOTS_PER_SEC) % (panel.guideWidth + LED_COLS));
  }

  let lastUpdate = -Infinity;
  function frame(timestamp) {
    if (timestamp - lastUpdate >= 1000) {
      lastUpdate = timestamp;
      updateTrains(timestamp);
    }
    for (const panel of panels) {
      drawGuide(panel.board, panel.guide, guidePosition(panel, timestamp));
      panel.board.flush();
    }
    requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(frame);
}

main().catch((error) => {
  console.error(error);
  document.getElementById("board-list").textContent =
    "掲示板を読み込めませんでした。ローカルサーバー経由で開いているか確認してください。";
});
