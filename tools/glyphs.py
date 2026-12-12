from __future__ import annotations
import math
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

from spec import (
    AOD_STROKE_PX,
    COLON_DOT_RATIO,
    INSET_X,
    INSET_Y,
    SETS,
    STROKE_RATIO,
    validate_spec,
)

ROOT = Path(__file__).resolve().parent.parent
MASTERS_DIR = ROOT / "build" / "masters"

# Полілінії цифр у нормалізованих координатах [0..1] x [0..1]
def _arc(cx: float, cy: float, rx: float, ry: float, a0: float, a1: float, steps: int = 24):
    return [
        (cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / steps)),
         cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / steps)))
        for i in range(steps + 1)
    ]

GLYPH_STROKES: dict[str, list[list[tuple[float, float]]]] = {
    "0": [
        _arc(0.50, 0.25, 0.44, 0.25, 180, 360)
        + [(0.94, 0.75)]
        + _arc(0.50, 0.75, 0.44, 0.25, 0, 180)
        + [(0.06, 0.25)]
    ],
    "1": [
        [(0.24, 0.16), (0.54, 0.02), (0.54, 0.98)],
        [(0.28, 0.98), (0.80, 0.98)],
    ],
    "2": [
        _arc(0.50, 0.25, 0.44, 0.24, 195, 395)
        + [(0.08, 0.98), (0.94, 0.98)]
    ],
    "3": [
        [(0.12, 0.04), (0.88, 0.04), (0.48, 0.42)]
        + _arc(0.52, 0.70, 0.43, 0.29, -85, 165)
    ],
    "4": [
        [(0.74, 0.98), (0.74, 0.02), (0.06, 0.68), (0.96, 0.68)]
    ],
    "5": [
        [(0.88, 0.03), (0.16, 0.03), (0.12, 0.42)]
        + _arc(0.50, 0.68, 0.45, 0.30, -110, 165)
    ],
    "6": [
        _arc(0.52, 0.24, 0.40, 0.23, -25, -180)
        + [(0.06, 0.68)]
        + _arc(0.50, 0.72, 0.44, 0.27, 180, -180)
    ],
    "7": [
        [(0.08, 0.03), (0.94, 0.03), (0.36, 0.98)]
    ],
    "8": [
        _arc(0.50, 0.23, 0.38, 0.22, 0, 360),
        _arc(0.50, 0.73, 0.44, 0.26, 0, 360),
    ],
    "9": [
        _arc(0.48, 0.76, 0.40, 0.23, 155, 0)
        + [(0.94, 0.30)]
        + _arc(0.50, 0.28, 0.44, 0.27, 0, 360)
    ],
}


def _draw_strokes(w: int, h: int, strokes: list[list[tuple[float, float]]],
                  stroke_px: float, ss: int = 4) -> Image.Image:
    sw, sh = w * ss, h * ss
    mx = INSET_X * sw
    my = INSET_Y * sh
    gw = sw - 2 * mx
    gh = sh - 2 * my
    r = (stroke_px * ss) / 2.0
    width_i = max(1, round(stroke_px * ss))

    canvas = Image.new("L", (sw, sh), 0)
    draw = ImageDraw.Draw(canvas)

    for poly in strokes:
        pts = [(mx + x * gw, my + y * gh) for x, y in poly]
        if len(pts) >= 2:
            draw.line(pts, fill=255, width=width_i, joint="curve")
        for px, py in pts:
            draw.ellipse((px - r, py - r, px + r, py + r), fill=255)

    alpha = canvas.resize((w, h), Image.Resampling.LANCZOS) if ss > 1 else canvas
    a_arr = np.array(alpha, dtype=np.uint8)
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[..., :3] = 255
    rgba[..., 3] = a_arr
    return Image.fromarray(rgba, mode="RGBA")


def _draw_colon(w: int, h: int, dot_r: float, ss: int = 4) -> Image.Image:
    sw, sh = w * ss, h * ss
    canvas = Image.new("L", (sw, sh), 0)
    draw = ImageDraw.Draw(canvas)
    cx = sw / 2.0
    r = dot_r * ss
    for cy in (sh * 0.34, sh * 0.66):
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    alpha = canvas.resize((w, h), Image.Resampling.LANCZOS)
    a_arr = np.array(alpha, dtype=np.uint8)
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[..., :3] = 255
    rgba[..., 3] = a_arr
    return Image.fromarray(rgba, mode="RGBA")


def generate_all_glyphs() -> None:
    validate_spec()
    for set_name, cfg in SETS.items():
        out_dir = MASTERS_DIR / set_name
        out_dir.mkdir(parents=True, exist_ok=True)
        dw, dh = cfg["digit"]
        cw, ch = cfg["colon"]
        stroke_px = max(3.0, STROKE_RATIO * dh)
        dot_r = max(2.2, COLON_DOT_RATIO * ch)

        for d, strokes in GLYPH_STROKES.items():
            img = _draw_strokes(dw, dh, strokes, stroke_px=stroke_px, ss=4)
            img.save(out_dir / f"digit_{d}.png")

        colon = _draw_colon(cw, ch, dot_r=dot_r, ss=4)
        colon.save(out_dir / "colon.png")

        if set_name == "XL":
            for d, strokes in GLYPH_STROKES.items():
                aod = _draw_strokes(dw, dh, strokes, stroke_px=float(AOD_STROKE_PX), ss=4)
                aod.save(out_dir / f"aod_digit_{d}.png")

    print(f"Generated glyphs in {MASTERS_DIR}")


if __name__ == "__main__":
    generate_all_glyphs()
    