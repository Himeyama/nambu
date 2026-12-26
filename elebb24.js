// 24×24ドット × 横8文字のフルカラー(赤・緑・青)LED掲示板の描画ロジック

const LED_CHAR = 24;
const LED_CHARS_PER_ROW = 8;
const LED_COLS = LED_CHAR * LED_CHARS_PER_ROW; // 192ドット

// 赤・緑・青の3素子の点灯強度(0〜1)の組み合わせで色を作る。
// 青素子が加わったことで、赤緑2色式では出せない青・水色・白・紫が表現できる。
const LED_MIX = {
  off: [0, 0, 0],
  red: [1, 0, 0],
  green: [0, 1, 0],
  blue: [0, 0, 1],
  orange: [1, 0.5, 0],
  yellow: [1, 0.85, 0],
  cyan: [0, 0.8, 1],
  purple: [0.7, 0, 1],
  white: [1, 1, 1],
  navy: [0, 0, 0.45], // 青帯(白文字の背景)用に青素子だけを弱く点灯
};
const LED_NAMES = Object.keys(LED_MIX);
const LED_INDEX = Object.fromEntries(LED_NAMES.map((name, i) => [name, i]));

// 各素子の見え方。純粋な #00f は画面では暗く沈むため、青は実物のLEDに近い明るい青にする。
const LED_PRIMARIES = [
  [255, 45, 30],
  [30, 235, 70],
  [25, 95, 255],
];
const LED_OFF_COLOR = [38, 38, 42];

function ledRgb(name) {
  const mix = LED_MIX[name];
  if (mix.every((v) => v === 0)) return LED_OFF_COLOR;
  return [0, 1, 2].map((ch) => {
    const sum = LED_PRIMARIES.reduce((acc, primary, i) => acc + primary[ch] * mix[i], 0);
    return Math.min(255, Math.round(sum));
  });
}

function ledCharWidth(ch) {
  if (ch === ":") return 6;
  return ch.charCodeAt(0) < 128 ? 12 : 24;
}

function ledTextWidth(text) {
  return [...text].reduce((sum, ch) => sum + ledCharWidth(ch), 0);
}

class LedBoard {
  constructor(canvas, fonts, rows) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.fonts = fonts;
    this.rows = rows;
    this.height = rows * LED_CHAR;
    this.pixels = new Uint8Array(LED_COLS * this.height); // 表示したい状態
    this.shown = new Uint8Array(LED_COLS * this.height); // canvas に描画済みの状態
    this.pitch = 0;
  }

  // 表示幅(CSS px)に合わせる。モアレを防ぐためドット間隔は物理ピクセルの整数倍にする。
  resize(maxCssWidth) {
    const dpr = window.devicePixelRatio || 1;
    const pitch = Math.max(1, Math.floor((maxCssWidth * dpr) / LED_COLS));
    if (pitch === this.pitch && dpr === this.dpr) return;
    this.pitch = pitch;
    this.dpr = dpr;
    this.canvas.width = LED_COLS * pitch;
    this.canvas.height = this.height * pitch;
    this.canvas.style.width = `${this.canvas.width / dpr}px`;
    this.canvas.style.height = `${this.canvas.height / dpr}px`;
    this.sprites = LED_NAMES.map((name) => this.makeSprite(name));
    this.shown.fill(255); // 全ドットを再描画させる
    this.flush();
  }

  // 1ドット分の画像。点灯色は周囲へのにじみと中心の明るさを付ける。
  makeSprite(name) {
    const p = this.pitch;
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = p;
    const ctx = sprite.getContext("2d");
    const [r, g, b] = ledRgb(name);
    const lit = name !== "off";
    ctx.fillStyle = "#0b0b0d";
    ctx.fillRect(0, 0, p, p);
    if (lit) {
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.22)`;
      ctx.fillRect(0, 0, p, p);
    }
    const c = p / 2;
    const radius = p * 0.43;
    let fill = `rgb(${r}, ${g}, ${b})`;
    if (lit && name !== "navy") {
      const mid = [r, g, b].map((v) => Math.round(v + (255 - v) * 0.3));
      fill = ctx.createRadialGradient(c, c, 0, c, c, radius);
      fill.addColorStop(0, `rgb(${mid.join(", ")})`);
      fill.addColorStop(0.7, `rgb(${r}, ${g}, ${b})`);
    }
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(c, c, radius, 0, 2 * Math.PI);
    ctx.fill();
    return sprite;
  }

  // 1行(24ドット)を指定色で塗りつぶす
  clearRow(row, color = "off") {
    const start = row * LED_CHAR * LED_COLS;
    this.pixels.fill(LED_INDEX[color], start, start + LED_CHAR * LED_COLS);
  }

  // 文字列を x ドット目から描画し、次の描画位置を返す。左右にはみ出した部分は切り捨てる。
  drawText(x, row, text, color) {
    const index = LED_INDEX[color];
    for (const ch of text) {
      const width = ledCharWidth(ch);
      const glyph = this.fonts[ch];
      if (glyph && x > -width && x < LED_COLS) {
        for (let i = 0; i < LED_CHAR; i++) {
          const offset = (row * LED_CHAR + i) * LED_COLS;
          for (let j = 0; j < width; j++) {
            const col = x + j;
            if (col >= 0 && col < LED_COLS && (glyph[i] >> (width - 1 - j)) & 1) {
              this.pixels[offset + col] = index;
            }
          }
        }
      }
      x += width;
    }
    return x;
  }

  drawTextRight(right, row, text, color) {
    this.drawText(right - ledTextWidth(text), row, text, color);
  }

  // 前回から変化したドットだけを canvas に反映する
  flush() {
    if (!this.pitch) return;
    const { pixels, shown, sprites, pitch, ctx } = this;
    for (let i = 0; i < pixels.length; i++) {
      if (pixels[i] === shown[i]) continue;
      shown[i] = pixels[i];
      ctx.drawImage(sprites[pixels[i]], (i % LED_COLS) * pitch, Math.floor(i / LED_COLS) * pitch);
    }
  }
}
