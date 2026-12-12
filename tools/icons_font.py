from __future__ import annotations
import io
import math
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np

from spec import (
    BMFONT_CHARS,
    BMFONT_NAME,
    BMFONT_SIZE,
    FONT_FILE,
    ICON_NAMES,
    ICON_SIZE,
    validate_spec,
)

ROOT = Path(__file__).resolve().parent.parent
ICONS_SRC = ROOT / "assets" / "icons"
FONTS_SRC = ROOT / "assets" / "fonts"
ICONS_OUT = ROOT / "build" / "layers" / "icons"
FONTS_OUT = ROOT / "build" / "layers" / "fonts"


def _to_pure_white_rgba(alpha_img: Image.Image) -> Image.Image:
    arr = np.array(alpha_img.convert("L"), dtype=np.uint8)
    h, w = arr.shape
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[..., :3] = 255
    rgba[..., 3] = arr
    return Image.fromarray(rgba, mode="RGBA")


def _cubic_bezier(p0, p1, p2, p3, steps: int = 20):
    pts = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def _draw_polyline_with_caps(draw: ImageDraw.ImageDraw, pts: list[tuple[float, float]], width: float, closed: bool = False) -> None:
    if len(pts) < 2:
        return
    w_i = max(1, round(width))
    r = width / 2.0
    draw_pts = pts + [pts[0]] if closed else pts
    draw.line(draw_pts, fill=255, width=w_i, joint="curve")
    for px, py in draw_pts:
        draw.ellipse((px - r, py - r, px + r, py + r), fill=255)


def _rasterize_svg_pillow(svg_path: Path, size: tuple[int, int]) -> Image.Image:
    """4x supersampled SVG rasterizer for simple stroke-based geometric icons."""
    tree = ET.parse(svg_path)
    root = tree.getroot()
    vb = root.attrib.get("viewBox", "0 0 24 24").split()
    vb_w, vb_h = float(vb[2]), float(vb[3])
    ss = 4
    w, h = size
    sw, sh = w * ss, h * ss
    sx, sy = sw / vb_w, sh / vb_h
    base_stroke = float(root.attrib.get("stroke-width", "2")) * ((sx + sy) / 2.0)

    canvas = Image.new("L", (sw, sh), 0)
    draw = ImageDraw.Draw(canvas)

    for el in root:
        tag = el.tag.split("}")[-1]
        stroke_w = float(el.attrib.get("stroke-width", base_stroke / ((sx + sy) / 2.0))) * ((sx + sy) / 2.0)
        if tag == "line":
            x1 = float(el.attrib["x1"]) * sx
            y1 = float(el.attrib["y1"]) * sy
            x2 = float(el.attrib["x2"]) * sx
            y2 = float(el.attrib["y2"]) * sy
            _draw_polyline_with_caps(draw, [(x1, y1), (x2, y2)], stroke_w)
        elif tag == "rect":
            x = float(el.attrib["x"]) * sx
            y = float(el.attrib["y"]) * sy
            rw = float(el.attrib["width"]) * sx
            rh = float(el.attrib["height"]) * sy
            rx = float(el.attrib.get("rx", "0")) * sx
            draw.rounded_rectangle((x, y, x + rw, y + rh), radius=rx, outline=255, width=max(1, round(stroke_w)))
        elif tag == "circle":
            cx = float(el.attrib["cx"]) * sx
            cy = float(el.attrib["cy"]) * sy
            r = float(el.attrib["r"]) * ((sx + sy) / 2.0)
            draw.ellipse((cx - r, cy - r, cx + r, cy + r), outline=255, width=max(1, round(stroke_w)))
        elif tag == "ellipse":
            cx = float(el.attrib["cx"]) * sx
            cy = float(el.attrib["cy"]) * sy
            rx = float(el.attrib["rx"]) * sx
            ry = float(el.attrib["ry"]) * sy
            draw.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=255, width=max(1, round(stroke_w)))
        elif tag in ("polyline", "polygon"):
            nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", el.attrib["points"])]
            pts = [(nums[i] * sx, nums[i + 1] * sy) for i in range(0, len(nums), 2)]
            _draw_polyline_with_caps(draw, pts, stroke_w, closed=(tag == "polygon"))
        elif tag == "path":
            tokens = re.findall(r"[MLCZmlcz]|-?\d+(?:\.\d+)?", el.attrib["d"])
            idx = 0
            cur = (0.0, 0.0)
            pts: list[tuple[float, float]] = []
            cmd = ""
            closed = False
            while idx < len(tokens):
                t = tokens[idx]
                if t.isalpha():
                    cmd = t
                    idx += 1
                    if cmd in ("Z", "z"):
                        closed = True
                    continue
                if cmd == "M":
                    cur = (float(tokens[idx]) * sx, float(tokens[idx + 1]) * sy)
                    pts.append(cur)
                    idx += 2
                    cmd = "L"
                elif cmd == "L":
                    cur = (float(tokens[idx]) * sx, float(tokens[idx + 1]) * sy)
                    pts.append(cur)
                    idx += 2
                elif cmd == "C":
                    p1 = (float(tokens[idx]) * sx, float(tokens[idx + 1]) * sy)
                    p2 = (float(tokens[idx + 2]) * sx, float(tokens[idx + 3]) * sy)
                    p3 = (float(tokens[idx + 4]) * sx, float(tokens[idx + 5]) * sy)
                    pts.extend(_cubic_bezier(cur, p1, p2, p3)[1:])
                    cur = p3
                    idx += 6
                else:
                    raise ValueError(f"Unsupported SVG path command {cmd} in {svg_path}")
            _draw_polyline_with_caps(draw, pts, stroke_w, closed=closed)

    alpha = canvas.resize(size, Image.Resampling.LANCZOS)
    return _to_pure_white_rgba(alpha)


def build_icons() -> None:
    ICONS_OUT.mkdir(parents=True, exist_ok=True)
    cairosvg = None
    try:
        import cairosvg as _cairosvg  # type: ignore
        cairosvg = _cairosvg
    except OSError:
        cairosvg = None

    w, h = ICON_SIZE
    for name in ICON_NAMES:
        svg_path = ICONS_SRC / f"{name}.svg"
        if not svg_path.exists():
            raise FileNotFoundError(f"Missing SVG icon: {svg_path}")
        if cairosvg is not None:
            png_bytes = cairosvg.svg2png(url=str(svg_path), output_width=w, output_height=h)
            img = Image.open(io.BytesIO(png_bytes)).convert("RGBA")
            out = _to_pure_white_rgba(img.getchannel("A"))
        else:
            out = _rasterize_svg_pillow(svg_path, ICON_SIZE)
        out.save(ICONS_OUT / f"{name}.png")
    print(f"Built {len(ICON_NAMES)} icons in {ICONS_OUT} (backend={'cairosvg' if cairosvg else 'pillow-ss4'})")


def build_bmfont() -> None:
    FONTS_OUT.mkdir(parents=True, exist_ok=True)
    ttf_path = FONTS_SRC / FONT_FILE
    if not ttf_path.exists():
        raise FileNotFoundError(f"Missing font file: {ttf_path}")

    font = ImageFont.truetype(str(ttf_path), BMFONT_SIZE)
    ascent, descent = font.getmetrics()
    line_height = ascent + descent

    # Render each character tightly and pack into a power-of-2 atlas
    glyphs: list[dict] = []
    pad = 1
    atlas_w = 256
    cur_x, cur_y, row_h = pad, pad, 0

    rendered: list[tuple[str, Image.Image, int, int, int]] = []
    for ch in BMFONT_CHARS:
        xadv = round(font.getlength(ch))
        if ch == " ":
            glyphs.append({
                "id": ord(ch), "x": 0, "y": 0, "w": 0, "h": 0,
                "xoff": 0, "yoff": 0, "xadv": xadv,
            })
            continue
        left, top, right, bottom = font.getbbox(ch)
        gw = max(1, right - left)
        gh = max(1, bottom - top)
        g_img = Image.new("L", (gw, gh), 0)
        g_draw = ImageDraw.Draw(g_img)
        g_draw.text((-left, -top), ch, font=font, fill=255)
        rendered.append((ch, g_img, left, top, xadv))

    # First pass to determine atlas height (power of 2)
    positions: list[tuple[int, int]] = []
    for _, g_img, _, _, _ in rendered:
        gw, gh = g_img.size
        if cur_x + gw + pad > atlas_w:
            cur_x = pad
            cur_y += row_h + pad
            row_h = 0
        positions.append((cur_x, cur_y))
        cur_x += gw + pad
        row_h = max(row_h, gh)

    needed_h = cur_y + row_h + pad
    atlas_h = 1 << (needed_h - 1).bit_length()
    atlas_a = Image.new("L", (atlas_w, atlas_h), 0)

    for (ch, g_img, left, top, xadv), (px, py) in zip(rendered, positions):
        gw, gh = g_img.size
        atlas_a.paste(g_img, (px, py))
        glyphs.append({
            "id": ord(ch), "x": px, "y": py, "w": gw, "h": gh,
            "xoff": left, "yoff": top, "xadv": xadv,
        })

    atlas_rgba = _to_pure_white_rgba(atlas_a)
    png_name = f"{BMFONT_NAME}.png"
    fnt_name = f"{BMFONT_NAME}.fnt"
    atlas_rgba.save(FONTS_OUT / png_name)

    lines = [
        f'info face="SourceCodePro" size={BMFONT_SIZE} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=1 aa=1 padding=1,1,1,1 spacing=1,1',
        f"common lineHeight={line_height} base={ascent} scaleW={atlas_w} scaleH={atlas_h} pages=1 packed=0",
        f'page id=0 file="{png_name}"',
        f"chars count={len(glyphs)}",
    ]
    for g in sorted(glyphs, key=lambda d: d["id"]):
        lines.append(
            f"char id={g['id']:<4d} x={g['x']:<4d} y={g['y']:<4d} "
            f"width={g['w']:<3d} height={g['h']:<3d} "
            f"xoffset={g['xoff']:<4d} yoffset={g['yoff']:<4d} "
            f"xadvance={g['xadv']:<3d} page=0 chnl=15"
        )
    (FONTS_OUT / fnt_name).write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Built BMFont {fnt_name} + {png_name} ({atlas_w}x{atlas_h}, {len(glyphs)} chars) in {FONTS_OUT}")


if __name__ == "__main__":
    validate_spec()
    build_icons()
    build_bmfont()
