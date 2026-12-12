from __future__ import annotations
import math
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

from spec import (
    AOD_COLON_SIZE,
    AOD_COLON_YS,
    AOD_OFFSET_EVEN,
    BMFONT_NAME,
    GARMIN_CENTER,
    GARMIN_SCREEN,
    IOS_MEDIUM_PT,
    IOS_SCALE,
    IOS_SMALL_PT,
    IOS_WIDGET_MARGIN_PT,
    LAMP_PRESETS,
    SETS,
)

ROOT = Path(__file__).resolve().parent.parent
LAYERS_DIR = ROOT / "build" / "layers"
ICONS_DIR = LAYERS_DIR / "icons"
FONTS_DIR = LAYERS_DIR / "fonts"
PREVIEWS_DIR = ROOT / "build" / "previews"


def _hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def _mix_rgb(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return tuple(round(c1[i] * (1 - t) + c2[i] * t) for i in range(3))


def _tint_mask(mask: Image.Image, rgb: tuple[int, int, int]) -> Image.Image:
    arr = np.array(mask.convert("RGBA"), dtype=np.uint8)
    arr[..., 0] = rgb[0]
    arr[..., 1] = rgb[1]
    arr[..., 2] = rgb[2]
    return Image.fromarray(arr, mode="RGBA")


def _load_bmfont() -> tuple[int, Image.Image, dict[int, dict[str, int]]]:
    fnt_path = FONTS_DIR / f"{BMFONT_NAME}.fnt"
    png_path = FONTS_DIR / f"{BMFONT_NAME}.png"
    text = fnt_path.read_text(encoding="utf-8")
    line_h = int(re.search(r"lineHeight=(\d+)", text).group(1))
    atlas = Image.open(png_path).convert("RGBA")
    chars: dict[int, dict[str, int]] = {}
    for m in re.finditer(
        r"char id=(\d+)\s+x=(\d+)\s+y=(\d+)\s+width=(\d+)\s+height=(\d+)\s+"
        r"xoffset=(-?\d+)\s+yoffset=(-?\d+)\s+xadvance=(\d+)",
        text,
    ):
        cid, x, y, w, h, xo, yo, xa = (int(v) for v in m.groups())
        chars[cid] = {"x": x, "y": y, "w": w, "h": h, "xo": xo, "yo": yo, "xa": xa}
    return line_h, atlas, chars


def _draw_bmfont_centered(
    dst: Image.Image,
    text: str,
    cx: int,
    cy: int,
    rgb: tuple[int, int, int],
) -> None:
    if not (FONTS_DIR / f"{BMFONT_NAME}.fnt").exists():
        return
    line_h, atlas, chars = _load_bmfont()
    total_w = sum(chars[ord(c)]["xa"] for c in text if ord(c) in chars)
    cur_x = cx - total_w // 2
    top_y = cy - line_h // 2
    tinted_atlas = _tint_mask(atlas, rgb)
    for ch in text:
        g = chars.get(ord(ch))
        if g is None:
            continue
        if g["w"] > 0 and g["h"] > 0:
            crop = tinted_atlas.crop((g["x"], g["y"], g["x"] + g["w"], g["y"] + g["h"]))
            dst.alpha_composite(crop, (cur_x + g["xo"], top_y + g["yo"]))
        cur_x += g["xa"]


def _render_tube(set_name: str, digit: int, lamp_rgb: tuple[int, int, int]) -> Image.Image:
    d_dir = LAYERS_DIR / set_name
    cfg = SETS[set_name]
    wx, wy = cfg["window"]
    hot_rgb = _mix_rgb(lamp_rgb, (255, 255, 255), 0.45)

    back = Image.open(d_dir / "shell_back.png").convert("RGBA")
    glow = _tint_mask(Image.open(d_dir / f"glow_{digit}.png"), lamp_rgb)
    dig = _tint_mask(Image.open(d_dir / f"digit_{digit}.png"), hot_rgb)
    front = Image.open(d_dir / "shell_front.png").convert("RGBA")

    canvas = Image.new("RGBA", back.size, (0, 0, 0, 0))
    canvas.alpha_composite(back)
    canvas.alpha_composite(glow, (wx, wy))
    canvas.alpha_composite(dig, (wx, wy))
    canvas.alpha_composite(front)
    return canvas


def _draw_aa_arc_with_caps(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    r: float,
    deg_start: float,
    deg_end: float,
    width: float,
    fill: tuple[int, int, int, int] | int,
) -> None:
    """Малює дугу в системі Pillow (0°=3 год, + за год. стрілкою) із заокругленими кінцями."""
    w = max(1, round(width))
    r_out = r + w / 2.0
    bbox = (cx - r_out, cy - r_out, cx + r_out, cy + r_out)
    draw.arc(bbox, deg_start, deg_end, fill=fill, width=w)
    cap_r = w / 2.0
    for deg in (deg_start, deg_end):
        rad = math.radians(deg)
        px = cx + r * math.cos(rad)
        py = cy + r * math.sin(rad)
        draw.ellipse((px - cap_r, py - cap_r, px + cap_r, py + cap_r), fill=fill)


def _make_progress_glow(mask_454: Image.Image, lamp: tuple[int, int, int]) -> Image.Image:
    alpha = mask_454.getchannel("A")
    g_in = np.array(alpha.filter(ImageFilter.GaussianBlur(radius=2.5)), dtype=np.float32) * 1.15
    g_out = np.array(alpha.filter(ImageFilter.GaussianBlur(radius=6.0)), dtype=np.float32) * 0.85
    comb = 1.0 - (1.0 - np.clip(g_in / 255.0, 0.0, 1.0)) * (1.0 - np.clip(g_out / 255.0, 0.0, 1.0))
    out = np.zeros((mask_454.height, mask_454.width, 4), dtype=np.uint8)
    out[..., 0] = lamp[0]
    out[..., 1] = lamp[1]
    out[..., 2] = lamp[2]
    out[..., 3] = np.clip(comb * 255.0, 0.0, 255.0).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def _render_garmin_preview(
    mode: str,
    digits: tuple[int, int, int, int],
    lamp_hex: str,
    show_date: bool = False,
) -> Image.Image:
    lamp = _hex_to_rgb(lamp_hex)
    img = Image.new("RGBA", GARMIN_SCREEN, (0, 0, 0, 255))
    draw = ImageDraw.Draw(img)
    cx, cy = GARMIN_CENTER

    if mode == "AOD":
        aod_rgb = _mix_rgb((0, 0, 0), lamp, 0.30)
        ox, oy = AOD_OFFSET_EVEN
        xs = (31, 126, 238, 333)
        wx, wy = SETS["XL"]["window"]
        for x, d in zip(xs, digits):
            sp = _tint_mask(Image.open(LAYERS_DIR / "XL" / f"aod_digit_{d}.png"), aod_rgb)
            img.alpha_composite(sp, (x + wx + ox, 138 + wy + oy))
        for dy in AOD_COLON_YS:
            x0 = cx - AOD_COLON_SIZE // 2 + ox
            y0 = dy + oy
            draw.rectangle((x0, y0, x0 + AOD_COLON_SIZE, y0 + AOD_COLON_SIZE), fill=aod_rgb + (255,))
    else:
        tier = mode  # "XL" or "L"
        xs = (31, 126, 238, 333) if tier == "XL" else (45, 133, 241, 329)
        y0 = 138 if tier == "XL" else 144
        col_x = 216 if tier == "XL" else 217
        wy = SETS[tier]["window"][1]

        for x, d in zip(xs, digits):
            img.alpha_composite(_render_tube(tier, d, lamp), (x, y0))

        hot = _mix_rgb(lamp, (255, 255, 255), 0.45)
        img.alpha_composite(_tint_mask(Image.open(LAYERS_DIR / tier / "glow_colon.png"), lamp), (col_x, y0 + wy))
        img.alpha_composite(_tint_mask(Image.open(LAYERS_DIR / tier / "colon.png"), hot), (col_x, y0 + wy))

        icon_rgb = lamp
        value_rgb = _mix_rgb(lamp, (255, 255, 255), 0.25)

        if tier == "XL" and show_date:
            _draw_bmfont_centered(img, "ПТ 18", cx, 112, value_rgb)

        if tier == "L":
            ss = 4
            sw, sh = GARMIN_SCREEN[0] * ss, GARMIN_SCREEN[1] * ss
            scx, scy = cx * ss, cy * ss

            track_rgb = _mix_rgb((0, 0, 0), lamp, 0.16)
            tick_rgb = _mix_rgb((0, 0, 0), lamp, 0.40)
            core_rgb = _mix_rgb(lamp, (255, 255, 255), 0.25)

            track_hi = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
            tdraw = ImageDraw.Draw(track_hi)
            active_hi = Image.new("L", (sw, sh), 0)
            adraw = ImageDraw.Draw(active_hi)

            # Слоти 1 (верх) та 2 (низ): кільця r=26, товщина 4 (4x SS -> ідеальний антиаліасинг)
            ring_r = 26 * ss
            ring_w = 4 * ss
            for ry, prog, icon_name, val in (
                (46, 0.72, "steps", "6420"),
                (408, 0.85, "battery", "85%"),
            ):
                sry = ry * ss
                tdraw.ellipse(
                    (scx - ring_r - ring_w / 2, sry - ring_r - ring_w / 2,
                     scx + ring_r + ring_w / 2, sry + ring_r + ring_w / 2),
                    outline=track_rgb + (255,),
                    width=ring_w,
                )
                _draw_aa_arc_with_caps(
                    adraw, scx, sry, ring_r,
                    -90.0, -90.0 + 360.0 * prog,
                    ring_w, 255,
                )
                ip = ICONS_DIR / f"{icon_name}.png"
                if ip.exists():
                    ic = _tint_mask(Image.open(ip), icon_rgb)
                    img.alpha_composite(ic, (cx - ic.width // 2, ry - ic.height // 2))
                vy = 92 if ry == 46 else 362
                _draw_bmfont_centered(img, val, cx, vy, value_rgb)

            # Бокові дуги 3 і 4 на r=213, товщина 5:
            # Слот 3: Garmin 240° -> 120° (120°, верхній кінець перпендикулярно над нижнім) => Pillow 120°..240°
            # Слот 4: Garmin 300° -> 60° (120°, верхній кінець перпендикулярно над нижнім) => Pillow -60°..60°
            arc_r = 213 * ss
            arc_w = 5 * ss

            _draw_aa_arc_with_caps(tdraw, scx, scy, arc_r, 120.0, 240.0, arc_w, track_rgb + (255,))
            _draw_aa_arc_with_caps(adraw, scx, scy, arc_r, 120.0, 120.0 + 120.0 * 0.80, arc_w, 255)

            _draw_aa_arc_with_caps(tdraw, scx, scy, arc_r, -60.0, 60.0, arc_w, track_rgb + (255,))
            _draw_aa_arc_with_caps(adraw, scx, scy, arc_r, 60.0 - 120.0 * 0.65, 60.0, arc_w, 255)

            # Мікро-ризки на 0%, 50%, 100%
            for deg in (120.0, 180.0, 240.0, -60.0, 0.0, 60.0):
                rad = math.radians(deg)
                r0 = 207.5 * ss
                r1 = 218.5 * ss
                tdraw.line(
                    (scx + r0 * math.cos(rad), scy + r0 * math.sin(rad),
                     scx + r1 * math.cos(rad), scy + r1 * math.sin(rad)),
                    fill=tick_rgb + (255,),
                    width=max(1, round(1.5 * ss)),
                )

            track_img = track_hi.resize(GARMIN_SCREEN, Image.Resampling.LANCZOS)
            img.alpha_composite(track_img)

            active_alpha = active_hi.resize(GARMIN_SCREEN, Image.Resampling.LANCZOS)
            active_white = np.zeros((GARMIN_SCREEN[1], GARMIN_SCREEN[0], 4), dtype=np.uint8)
            active_white[..., :3] = 255
            active_white[..., 3] = np.array(active_alpha, dtype=np.uint8)
            active_mask = Image.fromarray(active_white, mode="RGBA")

            img.alpha_composite(_make_progress_glow(active_mask, lamp))
            img.alpha_composite(_tint_mask(active_mask, core_rgb))

            for ix, iy, icon_name, vx, vy, val in (
                (136, 376, "body_battery", 136, 344, "80"),
                (318, 376, "stress", 318, 344, "32"),
            ):
                ip = ICONS_DIR / f"{icon_name}.png"
                if ip.exists():
                    ic = _tint_mask(Image.open(ip), icon_rgb)
                    img.alpha_composite(ic, (ix - ic.width // 2, iy - ic.height // 2))
                else:
                    draw.ellipse((ix - 12, iy - 12, ix + 12, iy + 12), outline=lamp + (255,), width=2)
                _draw_bmfont_centered(img, val, vx, vy, value_rgb)

    draw.ellipse((0, 0, 453, 453), outline=(55, 55, 55, 255), width=1)
    if mode == "XL":
        draw.ellipse((12, 12, 442, 442), outline=(45, 70, 45, 160), width=1)
    return img


def _render_ios_medium(digits: tuple[int, int, int, int], lamp_hex: str) -> Image.Image:
    lamp = _hex_to_rgb(lamp_hex)
    hot = _mix_rgb(lamp, (255, 255, 255), 0.45)
    w = IOS_MEDIUM_PT[0] * IOS_SCALE
    h = IOS_MEDIUM_PT[1] * IOS_SCALE
    pad = IOS_WIDGET_MARGIN_PT * IOS_SCALE
    img = Image.new("RGBA", (w, h), (0, 0, 0, 255))

    # Еталонний блок XL = 392x178, труба = 90x178, проміжок між парами = 5, під двокрапку = 22
    ref_w, ref_h = 392, 178
    scale = min((w - 2 * pad) / ref_w, (h - 2 * pad) / ref_h)
    tw = round(SETS["XL"]["tube"][0] * scale)
    th = round(SETS["XL"]["tube"][1] * scale)
    pair_gap = round(5 * scale)
    colon_w = round(SETS["XL"]["colon"][0] * scale)
    total_w = 4 * tw + 2 * pair_gap + colon_w
    x0 = (w - total_w) // 2
    y0 = (h - th) // 2

    xs = (x0, x0 + tw + pair_gap, x0 + 2 * tw + pair_gap + colon_w, x0 + 3 * tw + 2 * pair_gap + colon_w)
    for x, d in zip(xs, digits):
        tube = _render_tube("IOS", d, lamp).resize((tw, th), Image.Resampling.LANCZOS)
        img.alpha_composite(tube, (x, y0))

    col_h = round(SETS["XL"]["colon"][1] * scale)
    col_y = y0 + round(SETS["XL"]["window"][1] * scale)
    col_x = x0 + 2 * tw + pair_gap
    g_col = _tint_mask(Image.open(LAYERS_DIR / "IOS" / "glow_colon.png"), lamp).resize((colon_w, col_h), Image.Resampling.LANCZOS)
    c_col = _tint_mask(Image.open(LAYERS_DIR / "IOS" / "colon.png"), hot).resize((colon_w, col_h), Image.Resampling.LANCZOS)
    img.alpha_composite(g_col, (col_x, col_y))
    img.alpha_composite(c_col, (col_x, col_y))
    return img


def _render_ios_small(digits: tuple[int, int, int, int], lamp_hex: str) -> Image.Image:
    lamp = _hex_to_rgb(lamp_hex)
    w = IOS_SMALL_PT[0] * IOS_SCALE
    h = IOS_SMALL_PT[1] * IOS_SCALE
    pad = IOS_WIDGET_MARGIN_PT * IOS_SCALE
    img = Image.new("RGBA", (w, h), (0, 0, 0, 255))

    # 2x2: HH над MM, кожна труба 90:178
    gap_x = round(8 * IOS_SCALE)
    gap_y = round(6 * IOS_SCALE)
    avail_w = (w - 2 * pad - gap_x) / 2.0
    avail_h = (h - 2 * pad - gap_y) / 2.0
    scale = min(avail_w / SETS["XL"]["tube"][0], avail_h / SETS["XL"]["tube"][1])
    tw = round(SETS["XL"]["tube"][0] * scale)
    th = round(SETS["XL"]["tube"][1] * scale)
    x0 = (w - (2 * tw + gap_x)) // 2
    y0 = (h - (2 * th + gap_y)) // 2

    coords = (
        (x0, y0),
        (x0 + tw + gap_x, y0),
        (x0, y0 + th + gap_y),
        (x0 + tw + gap_x, y0 + th + gap_y),
    )
    for (x, y), d in zip(coords, digits):
        tube = _render_tube("IOS", d, lamp).resize((tw, th), Image.Resampling.LANCZOS)
        img.alpha_composite(tube, (x, y))
    return img


def build_previews() -> None:
    PREVIEWS_DIR.mkdir(parents=True, exist_ok=True)
    _render_garmin_preview("XL", (1, 0, 0, 8), LAMP_PRESETS["amber"]).save(PREVIEWS_DIR / "garmin_XL_amber.png")
    _render_garmin_preview("XL", (1, 0, 0, 8), LAMP_PRESETS["amber"], show_date=True).save(PREVIEWS_DIR / "garmin_XL_date_amber.png")
    _render_garmin_preview("L", (1, 0, 0, 8), LAMP_PRESETS["amber"]).save(PREVIEWS_DIR / "garmin_L_amber.png")
    _render_garmin_preview("L", (1, 0, 0, 8), LAMP_PRESETS["cyan"]).save(PREVIEWS_DIR / "garmin_L_cyan.png")
    _render_garmin_preview("AOD", (1, 0, 0, 8), LAMP_PRESETS["amber"]).save(PREVIEWS_DIR / "garmin_AOD_amber.png")
    _render_ios_medium((1, 0, 0, 8), LAMP_PRESETS["amber"]).save(PREVIEWS_DIR / "ios_medium_amber.png")
    _render_ios_small((1, 0, 0, 8), LAMP_PRESETS["amber"]).save(PREVIEWS_DIR / "ios_small_amber.png")
    print(f"Generated previews in {PREVIEWS_DIR}")


if __name__ == "__main__":
    build_previews()
