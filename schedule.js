// 発車標 次発計算ロジック(駅ごとの時刻表データは stations.js の STATIONS を参照)

// 24時間表記の時刻(0時台は当日運行の終電扱い=24:xx相当)を分単位に変換
function toMinutesOfDay(entry) {
  const hour = entry.hour === 0 ? 24 : entry.hour;
  return hour * 60 + entry.min;
}

// 曜日(0=日,6=土)に応じたダイヤ区分を返す。祝日判定は未実装のため曜日のみで判定する。
function getScheduleKind(dow) {
  if (dow === 6) return "saturday";
  if (dow === 0) return "holiday";
  return "weekday";
}

// 現在時刻(Date)以降に発車する直近 n 件を取得する。当日分を使い切ったら翌日の始発から循環する。
// 0時台(0:00〜)は前日ダイヤの深夜延長(24時台相当)として扱うため、曜日は前日を基準にする。
function getNextDepartures(schedule, direction, now = new Date(), count = 2) {
  const scheduleDow = now.getHours() === 0 ? (now.getDay() + 6) % 7 : now.getDay();
  const list = schedule[getScheduleKind(scheduleDow)][direction];
  const nowMinutes = toMinutesOfDay({ hour: now.getHours(), min: now.getMinutes() });

  const sorted = [...list].sort((a, b) => toMinutesOfDay(a) - toMinutesOfDay(b));
  const upcoming = sorted.filter((e) => toMinutesOfDay(e) >= nowMinutes);
  const result = upcoming.slice(0, count);

  if (result.length < count) {
    const wrapped = sorted.slice(0, count - result.length);
    result.push(...wrapped);
  }
  return result;
}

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
