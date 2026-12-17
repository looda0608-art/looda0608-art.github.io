#!/usr/bin/env python3
"""Draw poe2-calc/og.png (1200x630) for the social card.

    python3 poe2-calc/scripts/make_og.py [--out poe2-calc/og.png]

The card must not carry a fixed exchange rate: the Divine price moves every
hour, so a baked number turns stale the same day and search/social snippets
would keep repeating it. The copy therefore points at the live source instead
("1시간마다 자동 갱신되는 거래소 실시간 시세 기준") and that line is drawn as a
gold highlight so it reads as the headline fact of the card.
"""
from __future__ import annotations

import argparse
import os

from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
BG = (10, 13, 20)
PANEL = (17, 24, 38)
LINE = (34, 44, 62)
TEXT = (233, 238, 247)
MUTED = (147, 161, 181)
DIM = (127, 141, 162)
GOLD = (255, 212, 121)
GOLD_DEEP = (244, 185, 66)
SKY = (103, 203, 255)

FONT_CANDIDATES = [
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
]


def load_font(size: int):
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    raise SystemExit("no Korean-capable font found")


def fit_font(text: str, max_w: int, start: int, floor: int = 14, stroke: int = 0):
    size = start
    while size > floor:
        f = load_font(size)
        if f.getlength(text) + 2 * stroke <= max_w:
            return f
        size -= 1
    return load_font(floor)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "og.png"))
    args = ap.parse_args()

    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)

    # ---- top badge (league) ----
    badge_txt = "POE 2 1.0 · Conquerors of Wraeclast"
    bf = load_font(22)
    tw = bf.getlength(badge_txt)
    bx, by = 80, 66
    d.rounded_rectangle([bx, by, bx + tw + 44, by + 46], radius=23,
                        fill=(30, 26, 12), outline=(92, 74, 30), width=1)
    d.text((bx + 22, by + 23), badge_txt, font=bf, fill=GOLD, anchor="lm")

    # ---- title ----
    tf = load_font(60)
    d.text((80, 158), "POE2 커런시·크래프팅", font=tf, fill=TEXT, anchor="la", stroke_width=1, stroke_fill=TEXT)
    d.text((80, 236), "계산기", font=tf, fill=GOLD, anchor="la", stroke_width=1, stroke_fill=GOLD)

    # ---- subtitle ----
    sf = load_font(24)
    d.text((82, 330), "엑잘·디바인 환산 · 거래소 골드 수수료 · 호가 차이 경고", font=sf, fill=MUTED, anchor="la")
    d.text((82, 372), "다단계 경유 실수령 · 크래프팅 50/90/99% 비용 vs 직구", font=sf, fill=MUTED, anchor="la")

    # ---- live-rate highlight box (no fixed number) ----
    box = [80, 432, 762, 548]
    d.rounded_rectangle(box, radius=14, fill=PANEL, outline=LINE, width=1)
    lf = load_font(15)
    d.text((box[0] + 22, box[1] + 20), "고정 환율 대신", font=lf, fill=DIM, anchor="la")

    phrase = "1시간마다 자동 갱신되는 거래소 실시간 시세 기준"
    pill = [box[0] + 16, box[1] + 44, box[2] - 16, box[3] - 14]
    d.rounded_rectangle(pill, radius=10, fill=(47, 41, 26), outline=(150, 120, 52), width=1)
    dot_c = (pill[0] + 20, (pill[1] + pill[3]) // 2)
    d.ellipse([dot_c[0] - 5, dot_c[1] - 5, dot_c[0] + 5, dot_c[1] + 5], fill=GOLD_DEEP)
    text_x = dot_c[0] + 18
    pf = fit_font(phrase, pill[2] - text_x - 14, start=28, floor=17)
    d.text((text_x, (pill[1] + pill[3]) // 2), phrase, font=pf, fill=GOLD, anchor="lm",
           stroke_width=1, stroke_fill=GOLD)

    # ---- site mark ----
    d.text((792, 470), "loodatools.com", font=load_font(30), fill=SKY, anchor="la",
           stroke_width=1, stroke_fill=SKY)
    d.text((792, 510), "/poe2-calc/", font=load_font(21), fill=MUTED, anchor="la")

    img.save(args.out, optimize=True)
    print("wrote %s (%dx%d)" % (args.out, W, H))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
