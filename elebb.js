// 発車標ドット文字描画ロジック
// https://github.com/himeyama/elebb のビットマップ展開・円描画アルゴリズムを参考に独自実装

const DOT_ROWS = 16;
const DOT_COLS = 16;

// 半角数字は fonts.json 上16bit整数で作られており(先頭2列は常に空白)、
// 描画は左詰め11列分だけ使う(0.6875文字分)。
// 半角コロンも16bit整数で、描画は左詰め4列分だけ使う(0.25文字分)。
// ひらがな以外の全角文字は1文字幅(16列)。
const HALF_SOURCE_COLS = 16;
const HALF_DRAW_COLS = 11;

// 個別に描画幅が決まっている半角文字(数字の標準幅に従わないもの)
const HALF_WIDTH_OVERRIDES = {
  ":": { sourceWidth: 16, drawWidth: 4 },
};

function getHalfWidth(ch) {
  return HALF_WIDTH_OVERRIDES[ch] ?? { sourceWidth: HALF_SOURCE_COLS, drawWidth: HALF_DRAW_COLS };
}

function charWidth(ch) {
  const code = ch.charCodeAt(0);
  const isHalf = code < 128;
  const isHiragana = code >= "ぁ".charCodeAt(0) && code <= "ん".charCodeAt(0);
  if (isHalf) return getHalfWidth(ch).drawWidth / DOT_COLS;
  return isHiragana ? 0.5 : 1;
}

// 複数文字の連結キー(fonts.json の値)が実際に何列分のビットマップかを、
// 格納されている整数の最大ビット長から判定する(16列刻み)。
// 例:「各駅停車」は32列(2文字分)、「稲城長沼」は48列(3文字分)の値になっている。
function glyphWidthCols(bitmap) {
  const maxVal = Math.max(...bitmap);
  const bitLength = maxVal === 0 ? 0 : Math.floor(Math.log2(maxVal)) + 1;
  return Math.max(DOT_COLS, Math.ceil(bitLength / DOT_COLS) * DOT_COLS);
}

// fonts.json の1文字分(N個の整数)を sourceWidth 列で展開し、先頭 drawWidth 列(左詰め)だけを返す。
// 行数(高さ)はビットマップ配列の長さに従う(既存の16x16文字、半角の14x16/14x14文字など可変)。
function toBitMatrix(rows, sourceWidth, drawWidth = sourceWidth) {
  const matrix = [];
  for (let i = 0; i < rows.length; i++) {
    const row = [];
    let bits = rows[i];
    for (let j = 0; j < sourceWidth; j++) {
      row[sourceWidth - 1 - j] = bits % 2;
      bits = Math.floor(bits / 2);
    }
    matrix.push(row.slice(0, drawWidth));
  }
  return matrix;
}

class DotBoard {
  constructor(canvas, fonts, rows = 1) {
    this.canvas = canvas;
    this.fonts = fonts;
    this.ctx = canvas.getContext("2d");
    // 高DPI環境(4K 200%など)でぼやけないよう、描画バッファ解像度を
    // devicePixelRatio倍に引き上げ、以降の座標系はCSS上の表示サイズのまま使えるようスケールする。
    const dpr = window.devicePixelRatio || 1;
    const cssWidth = canvas.width;
    const cssHeight = canvas.height;
    canvas.width = cssWidth * dpr;
    canvas.height = cssHeight * dpr;
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    this.ctx.scale(dpr, dpr);
    // reset()等の描画範囲計算はCSS論理サイズ(スケール前)を基準にするため保持する
    this.cssWidth = cssWidth;
    this.cssHeight = cssHeight;

    // canvas.height を rows 行分で均等に割った高さを1行(16ドット)の基準にする
    this.rows = rows;
    const rowHeight = cssHeight / rows;
    this.circleD = rowHeight * 0.026875;
    this.circleM = this.circleD / 6;
  }

  dotCenter(col, row) {
    const step = 2 * (this.circleM + this.circleD);
    return {
      x: this.circleD + col * step,
      y: this.circleD + row * step,
    };
  }

  drawDot(col, row, color) {
    const { x, y } = this.dotCenter(col, row);
    const circle = new Path2D();
    circle.arc(x, y, this.circleD, 0, 2 * Math.PI);
    this.ctx.fillStyle = color;
    this.ctx.fill(circle);
  }

  // 消灯状態のドット地を敷く(canvasの高さに収まる行数ぶん)
  reset() {
    const { ctx, circleD, cssWidth, cssHeight } = this;
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    const maxCols = parseInt((cssWidth / circleD) * 0.43);
    const maxRows = this.rows * DOT_ROWS;
    for (let row = 0; row < maxRows; row++) {
      for (let col = 0; col < maxCols; col++) {
        this.drawDot(col, row, "#424242");
      }
    }
  }

  // 指定した文字(またはキー)を列位置(文字単位)・行に描画。
  // sourceWidth はビットマップのビット幅、drawWidth は実際に描画する列数(半角は左詰めで11列のみ使う)
  drawGlyph(charCol, rowIndex, key, color, sourceWidth, drawWidth = sourceWidth) {
    const bitmap = this.fonts[key];
    if (!bitmap) return;
    const matrix = toBitMatrix(bitmap, sourceWidth, drawWidth);
    for (let i = 0; i < bitmap.length; i++) {
      for (let j = 0; j < drawWidth; j++) {
        if (matrix[i][j]) {
          this.drawDot(charCol * DOT_COLS + j, rowIndex * DOT_ROWS + i, color);
        }
      }
    }
  }

  // 1文字列分を指定色で描画し、消費した列数(文字単位)を返す。
  // 複数文字の連結キー(例:「各駅」「各駅停車」「稲城長沼」)が fonts に存在すれば、
  // そのグリフ幅(格納された整数のビット長から判定)でまとめて描画する。
  drawText(startCol, rowIndex, text, color) {
    let col = startCol;
    const chars = [...text];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const quad = chars.slice(i, i + 4).join("");
      const triple = chars.slice(i, i + 3).join("");
      const pair = chars.slice(i, i + 2).join("");

      if (quad.length === 4 && this.fonts[quad]) {
        const widthCols = glyphWidthCols(this.fonts[quad]);
        this.drawGlyph(col, rowIndex, quad, color, widthCols);
        col += widthCols / DOT_COLS;
        i += 3;
        continue;
      }
      if (triple.length === 3 && this.fonts[triple]) {
        const widthCols = glyphWidthCols(this.fonts[triple]);
        this.drawGlyph(col, rowIndex, triple, color, widthCols);
        col += widthCols / DOT_COLS;
        i += 2;
        continue;
      }
      if (pair.length === 2 && this.fonts[pair]) {
        const widthCols = glyphWidthCols(this.fonts[pair]);
        this.drawGlyph(col, rowIndex, pair, color, widthCols);
        col += widthCols / DOT_COLS;
        i += 1;
        continue;
      }
      if (ch !== " ") {
        const isHalf = ch.charCodeAt(0) < 128;
        if (isHalf) {
          const { sourceWidth, drawWidth } = getHalfWidth(ch);
          this.drawGlyph(col, rowIndex, ch, color, sourceWidth, drawWidth);
        } else {
          this.drawGlyph(col, rowIndex, ch, color, DOT_COLS);
        }
      }
      col += charWidth(ch);
    }
    return col - startCol;
  }

  // 1行分を描画。line.text(文字列, 単色)または line.segments(部分ごとに色を変える配列)を受け付ける。
  // segments の例: [{ text: "各駅停車16:45", color: "#0f0" }, { text: "登戸行", color: "#f80" }]
  drawRow(rowIndex, line) {
    let col = 0;
    const segments = line.segments ?? [{ text: line.text, color: line.color }];
    for (const seg of segments) {
      col += this.drawText(col, rowIndex, seg.text, seg.color);
    }
  }

  // 複数行(色付き)をまとめて描画
  drawLines(lines) {
    this.reset();
    lines.forEach((line, i) => {
      if (line && (line.text || line.segments)) {
        this.drawRow(i, line);
      }
    });
  }
}
