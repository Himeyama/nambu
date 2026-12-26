#!/usr/bin/env python3
"""24ドットLED用の明朝体フォント fonts24.js を生成する。

使い方: python3 tools/gen-fonts24.py /path/to/NotoSerifCJK-Regular.ttc
(要 Pillow。文字を増やすときは EXTRA に追記して再実行する)

1文字 = 24個の整数。各整数が1行で、最上位ビットが左端。
幅は全角24列、半角(ASCII)12列、コロンのみ6列。
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROWS = 24
FULL_SIZE = 24
HALF_SIZE = 23  # 半角は隣の文字とくっつかないよう少し小さくする
BASELINE = 21
THRESHOLD = 75  # 標準ウェイトの細い横線が途切れない値

HEADER = '// 24ドット明朝体フォント。tools/gen-fonts24.py で生成(直接編集しない)。\n// file:// で直接開いても読み込めるよう、JSON ではなくスクリプトにしている。\nconst FONTS24 = '

EXTRA = (
    "　、。・ー〜「」（）！？◆●○■→←"
    # 列車名
    "のぞみひかりこだまみずほさくらつばめはやぶさこまちやまびこなすのつばさかがやきはくたかあさまつるぎときたにがわ"
    # 駅名(東海道・山陽・九州・東北・上越・北陸など)
    "東京品川新横浜小田原熱海三島富士静岡掛浜松豊橋河安城名古屋岐阜羽米京都大阪"
    "神戸西明石姫路相生岡山倉敷福尾道広徳厚狭下関倉博多鳥栖久留筑後船荷玉名熊本八代水俣出川内鹿児中央"
    "上野宮小山宇都那須塩白河郡仙台古盛青森函館北斗秋形庄高崎越湯沢長燕潟軽井佐平田飯糸魚黒部富金沢松賀前"
    # 表示・案内
    "行号両番線発着車停駅途次終点先方面自由指定席全当時刻分秒遅約運転休止見合臨回送"
    "乗降口禁煙内案注意通過電列扉閉危険後前半左右止始各特急普快速禁数人日月火水木金土曜祝"
    "一二三四五六七八九十百千円年北南西東"
)


def charset():
    chars = [chr(c) for c in range(0x21, 0x7F)]
    chars += [chr(c) for c in range(0x3041, 0x3094)]
    chars += [chr(c) for c in range(0x30A1, 0x30F5)]
    chars += [chr(c) for c in range(0xFF10, 0xFF1A)]
    return list(dict.fromkeys(chars + list(EXTRA)))


def width_of(ch):
    if ch == ":":
        return 6
    return 12 if ord(ch) < 128 else 24


def render(fonts, ch):
    width = width_of(ch)
    font = fonts[width == 24]
    image = Image.new("L", (width, ROWS))
    ImageDraw.Draw(image).text((width / 2, BASELINE), ch, font=font, fill=255, anchor="ms")
    return [
        sum(1 << (width - 1 - x) for x in range(width) if image.getpixel((x, y)) > THRESHOLD)
        for y in range(ROWS)
    ]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    # index 0 = 日本語
    fonts = [ImageFont.truetype(sys.argv[1], size, index=0) for size in (HALF_SIZE, FULL_SIZE)]
    glyphs = {ch: render(fonts, ch) for ch in charset()}
    out = Path(__file__).resolve().parent.parent / "fonts24.js"
    lines = (f"{json.dumps(k, ensure_ascii=False)}:{json.dumps(v, separators=(',', ':'))}" for k, v in glyphs.items())
    out.write_text(HEADER + "{" + ",\n".join(lines) + "};\n", encoding="utf-8")
    print(f"{out}: {len(glyphs)}文字")


if __name__ == "__main__":
    main()
