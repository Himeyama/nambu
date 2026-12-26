# 電光掲示板シミュレーター

宿河原駅の発車標(電光掲示板)を模したシミュレーターです。現在時刻に応じて、登戸・立川方面/川崎方面それぞれの直近の発車2件を自動表示します。

<img width="600" alt="image" src="https://github.com/user-attachments/assets/8d406c68-6e89-4fd5-93f6-5742a82ded10" />

## 使い方

`fonts.json` を `fetch` で読み込むため、`file://` 直接ではなくローカルサーバー経由で `index.html` を開いてください。

```
python -m http.server 8000
```

ブラウザで `http://localhost:8000/index.html` を開くと、平日ダイヤの発車標が表示されます。

## ファイル構成

| ファイル | 役割 |
| --- | --- |
| `index.html` | 発車標本体(登戸・立川方面/川崎方面の2枚) |
| `style.css` | 掲示板の見た目 |
| `elebb.js` | ドット文字描画ロジック(`DotBoard` クラス) |
| `fonts.json` | 文字 → 16行ビットマップのフォントデータ |
| `schedule.js` | 宿河原駅・平日時刻表データと次発計算ロジック |
| `main.js` | 現在時刻から次発2件を算出し、掲示板に描画する制御コード |
| `tools/font-editor.html` | ドットフォントを手作業で編集し、`fonts.json` 互換コードを生成するツール |

## 新幹線版 (`shinkansen.html`)

24×24ドット × 横8文字(192ドット幅)のフルカラーLED発車標です。`http://localhost:8000/shinkansen.html` で表示します。`?date=MON1419` 形式の日時指定にも対応しています。

**時刻・列車番号は表示確認用のサンプルで、実際のダイヤとは異なります。** `shinkansen-schedule.js` の `SHINKANSEN_STATION.schedule` を差し替えてください。

| ファイル | 役割 |
| --- | --- |
| `shinkansen.html` / `shinkansen.js` | ページ本体と、列車・案内スクロールの表示制御 |
| `shinkansen-schedule.js` | 新横浜駅のサンプル時刻表と停車駅 |
| `elebb24.js` | 24ドットLED描画ロジック(`LedBoard` クラス)。色は `LED_MIX` で赤・緑・青素子の強度として定義 |
| `fonts24.json` | 24ドット明朝体フォント(全角24列、半角12列、コロン6列) |
| `tools/gen-fonts24.py` | `fonts24.json` の生成。文字を増やすときは `EXTRA` に追記して再実行 |

`fonts24.json` は Noto Serif CJK から生成しており、SIL Open Font License 1.1 (`fonts24.LICENSE.txt`) に従います。

## フォントについて

`fonts.json` の1文字は16行の整数配列で、各整数のビットが1行分のドット点灯状態を表します。

- 通常の全角文字: 16列幅
- 2文字連結キー(例: `"各駅"`)・4文字連結キー(例: `"各駅停車"`): 32列幅(2文字分)として登録すると、`elebb.js` が自動的にまとめて描画する
- 半角数字・コロン: 16列幅のデータとして作成し、左詰めで一部の列だけを描画する(数字は11列、コロンは4列)

新しい文字やレイアウトを追加したい場合は `tools/font-editor.html` でドットパターンを作成し、出力されたコードを `fonts.json` に追記してください。

## 時刻表データの範囲

現在は平日ダイヤのみ対応しています。土曜・休日ダイヤは `schedule.js` の `SCHEDULE` に `saturday` / `holiday` を追加すれば拡張できる構造になっています。
