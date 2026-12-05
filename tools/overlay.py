"""把 render.mjs 记录的 fillText 用真实中文字体叠加到 PNG 上。"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT_DIR = r"C:\Windows\Fonts"

REG = os.path.join(FONT_DIR, "msyh.ttc")
BOLD = os.path.join(FONT_DIR, "msyhbd.ttc")

_cache = {}


def get_font(size, weight):
    key = (size, weight)
    if key in _cache:
        return _cache[key]
    path = BOLD if weight == "700" and os.path.exists(BOLD) else REG
    try:
        f = ImageFont.truetype(path, size, index=0)
    except Exception:
        f = ImageFont.load_default()
    _cache[key] = f
    return f


def anchor_for(align, baseline):
    h = {"left": "l", "center": "m", "right": "r"}.get(align, "l")
    v = {"middle": "m", "alphabetic": "s", "top": "a", "bottom": "d", "hanging": "a"}.get(baseline, "m")
    return h + v


def parse_color(c):
    c = (c or "#000").strip()
    if c.startswith("#"):
        h = c[1:]
        if len(h) == 3:
            h = "".join(ch * 2 for ch in h)
        if len(h) == 6:
            return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
    if c.startswith("rgba"):
        parts = c[c.index("(") + 1 : c.rindex(")")].split(",")
        return (
            int(float(parts[0])),
            int(float(parts[1])),
            int(float(parts[2])),
            int(float(parts[3]) * 255),
        )
    return (0, 0, 0, 255)


def main():
    name = sys.argv[1] if len(sys.argv) > 1 else "menu"
    src = os.path.join(ROOT, "out", name + ".png")
    meta = os.path.join(ROOT, "out", name + ".json")
    with open(meta, "r", encoding="utf-8") as f:
        data = json.load(f)

    img = Image.open(src).convert("RGBA")
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)

    for t in data["texts"]:
        size = max(6, int(t.get("size") or 12))
        font = get_font(size, t.get("weight") or "400")
        r, g, b, a = parse_color(t.get("color"))
        a = int(a * float(t.get("alpha", 1)))
        if a <= 0:
            continue
        draw.text(
            (t["x"], t["y"]),
            str(t["text"]),
            font=font,
            fill=(r, g, b, a),
            anchor=anchor_for(t.get("align"), t.get("baseline")),
        )

    out = Image.alpha_composite(img, layer)
    dst = os.path.join(ROOT, "out", name + "-final.png")
    out.convert("RGB").save(dst)
    print("wrote", dst, out.size)


if __name__ == "__main__":
    main()
