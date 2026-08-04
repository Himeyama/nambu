// 現在時刻から次発2件を算出し、各掲示板に描画する制御コード

const COLOR_TYPE_TIME = "#0f0";
const COLOR_DEST = "#f80";

// 動作確認用: ?date=MON1750 のようなクエリで曜日+時刻(HHMM)を指定すると、
// その日時で現在時刻を上書きしてシミュレートする(直近の該当曜日の日付を採用)。
const WEEKDAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function parseSimulatedDate(param) {
  const match = /^([A-Z]{3})(\d{2})(\d{2})$/.exec(param);
  if (!match) return null;
  const [, weekdayCode, hourStr, minStr] = match;
  const targetDow = WEEKDAY_CODES.indexOf(weekdayCode);
  if (targetDow === -1) return null;
  const hour = parseInt(hourStr, 10);
  const min = parseInt(minStr, 10);
  if (hour > 23 || min > 59) return null;

  const result = new Date();
  const diff = (targetDow - result.getDay() + 7) % 7;
  result.setDate(result.getDate() + diff);
  result.setHours(hour, min, 0, 0);
  return result;
}

function getSimulatedNow() {
  const param = new URLSearchParams(location.search).get("date");
  if (!param) return null;
  return parseSimulatedDate(param.toUpperCase());
}

// 駅名標は3文字分。2文字の駅名は中央に全角スペースを挟む(例:「立　川」)
function formatStationBoard(name) {
  const chars = [...name];
  if (chars.length === 2) return `${chars[0]}　${chars[1]}`;
  return name;
}

// 「時」が1桁の場合は10の位を半角スペース(11列幅)で埋める(例: 9時→" 9")
// 種別(type)は「各駅停車」(4文字)を基準幅とし、「快速」など短い種別は全角スペースで右詰め補完する
function formatTypeAndTime(entry) {
  const type = entry.type ?? "各駅停車";
  const typePadded = type.length < 4 ? type + "　".repeat(4 - type.length) : type;
  const hour = entry.hour === 0 ? "0" : String(entry.hour);
  const hourPadded = hour.length === 1 ? ` ${hour}` : hour;
  const min = String(entry.min).padStart(2, "0");
  return `${typePadded}${hourPadded}:${min}`;
}

function formatDest(entry) {
  const dest = entry.via ? `${entry.via}経由 ${entry.dest}` : formatStationBoard(entry.dest);
  return dest;
}

function buildLines(schedule, direction, now) {
  const [first, second] = getNextDepartures(schedule, direction, now, 2);
  return [first, second].map((entry) =>
    entry && {
      segments: [
        { text: formatTypeAndTime(entry), color: COLOR_TYPE_TIME },
        { text: formatDest(entry), color: COLOR_DEST },
      ],
    }
  );
}

const STATION_STORAGE_KEY = "nambu-selected-station";

function getInitialStationId() {
  const param = new URLSearchParams(location.search).get("station");
  if (param && STATIONS.some((s) => s.id === param)) return param;
  const stored = localStorage.getItem(STATION_STORAGE_KEY);
  if (stored && STATIONS.some((s) => s.id === stored)) return stored;
  return STATIONS[0].id;
}

async function main() {
  const res = await fetch("fonts.json");
  const fonts = await res.json();

  const stationNameButton = document.getElementById("station-name-button");
  const boardList = document.getElementById("board-list");
  const modalOverlay = document.getElementById("station-modal-overlay");
  const modalCloseButton = document.getElementById("station-modal-close");
  const stationListEl = document.getElementById("station-list");

  // シミュレート指定があれば、指定時刻を起点に実時間の経過を加算し続ける
  const simulatedStart = getSimulatedNow();
  const simulatedOffset = simulatedStart ? simulatedStart.getTime() - Date.now() : 0;

  let station = STATIONS.find((s) => s.id === getInitialStationId());
  let boards = [];

  // 選択中の駅に応じて方面パネル(canvas)を再構築する
  function renderBoards() {
    boardList.innerHTML = "";
    boards = station.directions.map((dir) => {
      const panel = document.createElement("div");
      panel.className = "panel";

      const label = document.createElement("div");
      label.className = `panel-label ${dir.id}`;
      label.textContent = dir.label;

      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 200;

      panel.append(label, canvas);
      boardList.append(panel);

      return { directionId: dir.id, board: new DotBoard(canvas, fonts, 2) };
    });
  }

  function update() {
    const now = new Date(Date.now() + simulatedOffset);
    for (const { directionId, board } of boards) {
      board.drawLines(buildLines(station.schedule, directionId, now));
    }
  }

  function selectStation(id) {
    station = STATIONS.find((s) => s.id === id) ?? station;
    localStorage.setItem(STATION_STORAGE_KEY, station.id);
    stationNameButton.textContent = `${station.name}駅`;
    renderBoards();
    update();
    renderStationList();
  }

  function renderStationList() {
    stationListEl.innerHTML = "";
    for (const s of STATIONS) {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${s.name}駅`;
      button.setAttribute("aria-current", String(s.id === station.id));
      button.addEventListener("click", () => {
        selectStation(s.id);
        closeModal();
      });
      li.append(button);
      stationListEl.append(li);
    }
  }

  function openModal() {
    modalOverlay.hidden = false;
  }

  function closeModal() {
    modalOverlay.hidden = true;
  }

  stationNameButton.addEventListener("click", openModal);
  modalCloseButton.addEventListener("click", closeModal);
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  selectStation(station.id);

  setInterval(update, 1000 * 30);
}

main();
