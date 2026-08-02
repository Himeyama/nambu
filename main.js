// 現在時刻から次発2件を算出し、各掲示板に描画する制御コード

const COLOR_TYPE_TIME = "#0f0";
const COLOR_DEST = "#f80";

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

  function update() {
    const now = new Date();
    upBoard.drawLines(buildLines("up", now));
    downBoard.drawLines(buildLines("down", now));
  }

  update();
  setInterval(update, 1000 * 30);
}

main();
