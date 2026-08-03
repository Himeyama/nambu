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
function formatTypeAndTime(entry) {
  const hour = entry.hour === 0 ? "0" : String(entry.hour);
  const hourPadded = hour.length === 1 ? ` ${hour}` : hour;
  const min = String(entry.min).padStart(2, "0");
  return `各駅停車${hourPadded}:${min}`;
}

function formatDest(entry) {
  const dest = entry.via ? `${entry.via}経由 ${entry.dest}` : formatStationBoard(entry.dest);
  return dest;
}

function buildLines(direction, now) {
  const [first, second] = getNextDepartures(direction, now, 2);
  return [first, second].map((entry) =>
    entry && {
      segments: [
        { text: formatTypeAndTime(entry), color: COLOR_TYPE_TIME },
        { text: formatDest(entry), color: COLOR_DEST },
      ],
    }
  );
}

async function main() {
  const res = await fetch("fonts.json");
  const fonts = await res.json();

  const upBoard = new DotBoard(document.getElementById("board-up"), fonts, 2);
  const downBoard = new DotBoard(document.getElementById("board-down"), fonts, 2);

  // シミュレート指定があれば、指定時刻を起点に実時間の経過を加算し続ける
  const simulatedStart = getSimulatedNow();
  const simulatedOffset = simulatedStart ? simulatedStart.getTime() - Date.now() : 0;

  function update() {
    const now = new Date(Date.now() + simulatedOffset);
    upBoard.drawLines(buildLines("up", now));
    downBoard.drawLines(buildLines("down", now));
  }

  update();
  setInterval(update, 1000 * 30);
}

main();
