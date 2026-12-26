// 新横浜駅 東海道新幹線の時刻表データ。
// 注意: 実際のダイヤではなく、表示確認用のサンプルパターンから生成したもの。
// 実ダイヤにする場合は weekday/saturday/holiday の up/down に
// { hour, min, type, number, dest, cars } の配列を入れる(schedule.js の getNextDepartures 互換)。

const SHINKANSEN_LINE = [
  "東京", "品川", "新横浜", "小田原", "熱海", "三島", "新富士", "静岡", "掛川", "浜松", "豊橋",
  "三河安城", "名古屋", "岐阜羽島", "米原", "京都", "新大阪", "新神戸", "西明石", "姫路", "相生",
  "岡山", "新倉敷", "福山", "新尾道", "三原", "東広島", "広島", "新岩国", "徳山", "新山口",
  "厚狭", "新下関", "小倉", "博多",
];

// 種別ごとの停車駅(null は各駅に停車)
const SHINKANSEN_STOPS = {
  のぞみ: ["東京", "品川", "名古屋", "京都", "新大阪", "新神戸", "岡山", "広島", "小倉", "博多"],
  ひかり: ["東京", "品川", "静岡", "浜松", "名古屋", "京都", "新大阪", "新神戸", "姫路", "岡山"],
  こだま: null,
};

// 毎時の発車パターン [分, 種別, 行先]
const DOWN_PATTERN = [
  [5, "のぞみ", "新大阪"], [15, "こだま", "新大阪"], [18, "のぞみ", "博多"], [21, "ひかり", "岡山"],
  [29, "のぞみ", "広島"], [39, "のぞみ", "新大阪"], [45, "こだま", "名古屋"], [48, "のぞみ", "博多"],
  [51, "ひかり", "新大阪"],
];
const DOWN_NIGHT_PATTERN = [
  [5, "のぞみ", "新大阪"], [18, "のぞみ", "新大阪"], [29, "こだま", "三島"], [45, "ひかり", "名古屋"],
];
const UP_PATTERN = [
  [2, "のぞみ", "東京"], [7, "ひかり", "東京"], [14, "のぞみ", "東京"], [23, "のぞみ", "東京"],
  [26, "こだま", "東京"], [32, "のぞみ", "東京"], [41, "ひかり", "東京"], [44, "のぞみ", "東京"],
  [53, "のぞみ", "東京"], [56, "こだま", "東京"],
];

// 列車番号は種別ごとの連番(下りは奇数、上りは偶数)
function buildSampleDepartures(patternForHour, isDown) {
  const numbers = { のぞみ: 1, ひかり: 501, こだま: 701 };
  const list = [];
  for (let hour = 6; hour <= 22; hour++) {
    for (const [min, type, dest] of patternForHour(hour)) {
      list.push({ hour, min, type, number: numbers[type] + (isDown ? 0 : 1), dest, cars: 16 });
      numbers[type] += 2;
    }
  }
  return list;
}

const SHINKANSEN_SAMPLE = {
  down: buildSampleDepartures((hour) => (hour >= 21 ? DOWN_NIGHT_PATTERN : DOWN_PATTERN), true),
  up: buildSampleDepartures(() => UP_PATTERN, false),
};

const SHINKANSEN_STATION = {
  name: "新横浜",
  directions: [
    { id: "down", label: "名古屋・新大阪方面" },
    { id: "up", label: "東京方面" },
  ],
  schedule: {
    weekday: SHINKANSEN_SAMPLE,
    saturday: SHINKANSEN_SAMPLE,
    holiday: SHINKANSEN_SAMPLE,
  },
};

// 当駅の次から行先までの停車駅(行先を含む)
function getStops(station, entry) {
  const from = SHINKANSEN_LINE.indexOf(station);
  const to = SHINKANSEN_LINE.indexOf(entry.dest);
  const section = to > from
    ? SHINKANSEN_LINE.slice(from + 1, to + 1)
    : SHINKANSEN_LINE.slice(to, from).reverse();
  const stops = SHINKANSEN_STOPS[entry.type];
  return stops ? section.filter((name) => name === entry.dest || stops.includes(name)) : section;
}
