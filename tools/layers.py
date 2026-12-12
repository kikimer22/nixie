from __future__ import annotations
import math
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

from spec import SETS, SIGMA_INNER_RATIO, SIGMA_RATIO, validate_spec

ROOT = Path(__file__).resolve().parent.parent
RAW_SHELL = ROOT / "assets" / "raw" / "shell_raw.png"
MASTERS_DIR = ROOT / "build" / "masters"
LAYERS_DIR = ROOT / "build" / "layers"

TRIM_PINS_AT_SOCKET = True   # ховаємо довгі ніжки під цоколь, щоб скло було максимально широким


def _make_glow(digit_img: Image.Image, sigma_inner: float, sigma_outer: float) -> Image.Image:
    """Двохступеневий bloom (яскрава корона + широке розсіювання) з плавним згасанням до краю."""
    alpha = digit_img.getchannel("A")
    inner = np.array(alpha.filter(ImageFilter.GaussianBlur(radius=sigma_inner)), dtype=np.float32) * 1.55
    outer = np.array(alpha.filter(ImageFilter.GaussianBlur(radius=sigma_outer)), dtype=np.float32) * 1.75
    g1 = np.clip(inner / 255.0, 0.0, 1.0)
    g2 = np.clip(outer / 255.0, 0.0, 1.0)
    combined = 1.0 - (1.0 - g1) * (1.0 - g2)

    h, w = combined.shape
    fade = max(3, round(0.08 * min(w, h)))
    rx = np.ones(w, dtype=np.float32)
    ry = np.ones(h, dtype=np.float32)
    tx = np.linspace(0.0, 1.0, fade, dtype=np.float32)
    ty = np.linspace(0.0, 1.0, fade, dtype=np.float32)
    # Плавний косинусний перехід на краю, щоб border alpha <= 2 без різкого обрізання
    rx[:fade] = 0.5 * (1.0 - np.cos(math.pi * tx))
    rx[-fade:] = rx[:fade][::-1]
    ry[:fade] = 0.5 * (1.0 - np.cos(math.pi * ty))
    ry[-fade:] = ry[:fade][::-1]
    taper = np.outer(ry, rx)

    arr = np.clip(combined * taper * 255.0, 0.0, 255.0).astype(np.uint8)
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[..., :3] = 255
    rgba[..., 3] = arr
    return Image.fromarray(rgba, mode="RGBA")


def _extract_tube_rgba(raw_path: Path) -> tuple[Image.Image, int]:
    """Видаляє зовнішній чорний фон через flood-fill з кутів, обрізає піни та центрує колбу."""
    img = Image.open(raw_path).convert("RGB")
    arr = np.array(img, dtype=np.uint8)
    h, w, _ = arr.shape
    lum = arr.max(axis=2)

    # Flood-fill зовні колби по темних пікселях (lum < 14)
    outside = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for sx, sy in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if lum[sy, sx] < 14:
            outside[sy, sx] = True
            q.append((sx, sy))

    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not outside[ny, nx] and lum[ny, nx] < 14:
                outside[ny, nx] = True
                q.append((nx, ny))

    inside = ~outside
    ys, xs = np.where(inside)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())

    # Знаходимо нижній край суцільного цоколя (де ширина профілю > 65% ширини трубки)
    tube_w = x1 - x0 + 1
    y_cut = y1
    if TRIM_PINS_AT_SOCKET:
        row_widths = inside[y0:y1 + 1, x0:x1 + 1].sum(axis=1)
        solid_rows = np.where(row_widths > 0.65 * tube_w)[0]
        if len(solid_rows) > 0:
            y_cut = y0 + int(solid_rows[-1]) + 2
            y_cut = min(y_cut, y1)

    crop_rgb = arr[y0:y_cut + 1, x0:x1 + 1]
    crop_mask = inside[y0:y_cut + 1, x0:x1 + 1].astype(np.uint8) * 255

    # М'яке згладжування зовнішнього контуру (1 px)
    mask_img = Image.fromarray(crop_mask, mode="L").filter(ImageFilter.GaussianBlur(radius=0.8))
    rgba = np.dstack([crop_rgb, np.array(mask_img, dtype=np.uint8)])
    return Image.fromarray(rgba, mode="RGBA"), y_cut - y0 + 1


def _build_hex_mesh(w: int, h: int, cavity_mask: Image.Image) -> Image.Image:
    """Процедурна тонка гексагональна сітка анода + легкі вертикальні відблиски."""
    ss = 2
    sw, sh = w * ss, h * ss
    mesh = Image.new("L", (sw, sh), 0)
    draw = ImageDraw.Draw(mesh)

    r = 5.5 * ss
    dx = r * 1.5
    dy = r * math.sqrt(3)
    cols = int(sw / dx) + 2
    rows = int(sh / dy) + 2

    for c in range(cols):
        for row in range(rows):
            cx = c * dx
            cy = row * dy + (dy / 2.0 if c % 2 else 0.0)
            pts = [
                (cx + r * math.cos(math.radians(60 * k)),
                 cy + r * math.sin(math.radians(60 * k)))
                for k in range(7)
            ]
            draw.line(pts, fill=42, width=max(1, ss // 2))

    # Легкі скляні бліки по боках (в межах alpha <= 35% = 89)
    sheen = Image.new("L", (sw, sh), 0)
    sdraw = ImageDraw.Draw(sheen)
    sdraw.rectangle((int(sw * 0.07), int(sh * 0.08), int(sw * 0.11), int(sh * 0.72)), fill=42)
    sdraw.rectangle((int(sw * 0.90), int(sh * 0.08), int(sw * 0.93), int(sh * 0.72)), fill=28)
    sheen = sheen.filter(ImageFilter.GaussianBlur(radius=1.5 * ss))

    combined = np.maximum(np.array(mesh, dtype=np.uint8), np.array(sheen, dtype=np.uint8))
    combined = Image.fromarray(combined, mode="L").resize((w, h), Image.Resampling.LANCZOS)

    # Обрізаємо сітку тільки внутрішньою порожниною скла
    cav = np.array(cavity_mask, dtype=np.float32) / 255.0
    alpha = np.clip(np.array(combined, dtype=np.float32) * cav, 0, 89).astype(np.uint8)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[..., :3] = 215
    out[..., 3] = alpha
    return Image.fromarray(out, mode="RGBA")


def build_layers() -> None:
    validate_spec()
    if not RAW_SHELL.exists():
        raise FileNotFoundError(f"Missing {RAW_SHELL}")

    base_shell, _ = _extract_tube_rgba(RAW_SHELL)

    # 1. Glow та копія цифр у build/layers
    for set_name, cfg in SETS.items():
        m_dir = MASTERS_DIR / set_name
        l_dir = LAYERS_DIR / set_name
        l_dir.mkdir(parents=True, exist_ok=True)
        _, dh = cfg["digit"]
        cw, ch = cfg["colon"]
        sigma_d_in = SIGMA_INNER_RATIO * dh
        sigma_d_out = SIGMA_RATIO * dh
        sigma_c_in = min(SIGMA_INNER_RATIO * ch, 0.055 * cw)
        sigma_c_out = min(SIGMA_RATIO * ch, 0.135 * cw)

        for d in range(10):
            d_img = Image.open(m_dir / f"digit_{d}.png").convert("RGBA")
            d_img.save(l_dir / f"digit_{d}.png")
            _make_glow(d_img, sigma_d_in, sigma_d_out).save(l_dir / f"glow_{d}.png")
            if set_name == "XL":
                Image.open(m_dir / f"aod_digit_{d}.png").save(l_dir / f"aod_digit_{d}.png")

        c_img = Image.open(m_dir / "colon.png").convert("RGBA")
        c_img.save(l_dir / "colon.png")
        _make_glow(c_img, sigma_c_in, sigma_c_out).save(l_dir / "glow_colon.png")

    # 2. Shell_back (з ghost-катодами) та shell_front (гекс-сітка) для всіх 3 наборів
    for set_name, cfg in SETS.items():
        l_dir = LAYERS_DIR / set_name
        tw, th = cfg["tube"]
        wx, wy = cfg["window"]
        dw, dh = cfg["digit"]

        shell_back = base_shell.resize((tw, th), Image.Resampling.LANCZOS)

        # Маска порожнини скла для shell_front та перевірки в verify.py
        alpha_arr = np.array(shell_back.getchannel("A"), dtype=np.uint8)
        cavity = Image.new("L", (tw, th), 0)
        cdraw = ImageDraw.Draw(cavity)
        pad_x = max(3, int(tw * 0.08))
        pad_top = max(4, int(th * 0.06))
        cdraw.rounded_rectangle(
            (pad_x, pad_top, tw - pad_x, wy + dh + max(3, int(th * 0.02))),
            radius=int(tw * 0.25),
            fill=255,
        )
        cav_arr = np.minimum(np.array(cavity, dtype=np.uint8), alpha_arr)
        cavity_mask = Image.fromarray(cav_arr, mode="L")
        cavity_mask.save(l_dir / "cavity_mask.png")

        # Процедурні ghost-катоди (усі 10 цифр з ~11% видимістю темно-бронзового дроту)
        ghost_acc = np.zeros((dh, dw), dtype=np.float32)
        for d in range(10):
            da = np.array(Image.open(l_dir / f"digit_{d}.png").getchannel("A"), dtype=np.float32)
            ghost_acc = np.maximum(ghost_acc, da * 0.11)
        ghost_layer = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
        g_rgba = np.zeros((dh, dw, 4), dtype=np.uint8)
        g_rgba[..., 0] = 110
        g_rgba[..., 1] = 88
        g_rgba[..., 2] = 74
        g_rgba[..., 3] = np.clip(ghost_acc, 0, 40).astype(np.uint8)
        ghost_layer.paste(Image.fromarray(g_rgba, mode="RGBA"), (wx, wy))

        shell_back = Image.alpha_composite(shell_back, ghost_layer)
        shell_back.save(l_dir / "shell_back.png")

        shell_front = _build_hex_mesh(tw, th, cavity_mask)
        shell_front.save(l_dir / "shell_front.png")

    print(f"Built all layers in {LAYERS_DIR}")


if __name__ == "__main__":
    build_layers()
    