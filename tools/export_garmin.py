from __future__ import annotations
import argparse
import shutil
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image
import numpy as np

from spec import BMFONT_NAME, ICON_NAMES, validate_spec

ROOT = Path(__file__).resolve().parent.parent
LAYERS_DIR = ROOT / "build" / "layers"
GARMIN_RES = ROOT / "garmin" / "resources"


def dither565(img: Image.Image) -> Image.Image:
    """Floyd-Steinberg dithering to RGB565 levels while preserving original alpha."""
    rgba = np.array(img.convert("RGBA"), dtype=np.float32)
    h, w, _ = rgba.shape
    rgb = rgba[..., :3].copy()
    alpha = rgba[..., 3].astype(np.uint8)
    levels = np.array([31.0, 63.0, 31.0], dtype=np.float32)

    for y in range(h):
        for x in range(w):
            old = rgb[y, x].copy()
            new = np.round(old / 255.0 * levels) / levels * 255.0
            rgb[y, x] = new
            err = old - new
            if x + 1 < w:
                rgb[y, x + 1] += err * (7.0 / 16.0)
            if y + 1 < h:
                if x > 0:
                    rgb[y + 1, x - 1] += err * (3.0 / 16.0)
                rgb[y + 1, x] += err * (5.0 / 16.0)
                if x + 1 < w:
                    rgb[y + 1, x + 1] += err * (1.0 / 16.0)

    out = np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), alpha])
    return Image.fromarray(out, mode="RGBA")


def _write_pretty_xml(root: ET.Element, out_path: Path) -> None:
    ET.indent(root, space="    ")
    xml_bytes = ET.tostring(root, encoding="utf-8", xml_declaration=True)
    out_path.write_bytes(xml_bytes + b"\n")


def export_garmin(use_dither565: bool = False) -> None:
    validate_spec()
    drawables_dir = GARMIN_RES / "drawables"
    fonts_dir = GARMIN_RES / "fonts"
    drawables_dir.mkdir(parents=True, exist_ok=True)
    fonts_dir.mkdir(parents=True, exist_ok=True)

    # Очищуємо старі файли в цільових папках перед свіжим експортом
    for p in drawables_dir.glob("*"):
        if p.is_file():
            p.unlink()
    for p in fonts_dir.glob("*"):
        if p.is_file():
            p.unlink()

    bitmap_entries: list[tuple[str, str]] = []

    for tier in ("XL", "L"):
        suffix = tier.lower()
        src_dir = LAYERS_DIR / tier

        for shell_name in ("shell_back", "shell_front"):
            dst_name = f"{shell_name}_{suffix}.png"
            src_img = Image.open(src_dir / f"{shell_name}.png").convert("RGBA")
            if use_dither565:
                src_img = dither565(src_img)
            src_img.save(drawables_dir / dst_name)
            bitmap_entries.append((f"{shell_name}_{suffix}", dst_name))

        for d in range(10):
            for kind in ("digit", "glow"):
                dst_name = f"{kind}_{d}_{suffix}.png"
                shutil.copy2(src_dir / f"{kind}_{d}.png", drawables_dir / dst_name)
                bitmap_entries.append((f"{kind}_{d}_{suffix}", dst_name))

        for kind in ("colon", "glow_colon"):
            dst_name = f"{kind}_{suffix}.png"
            shutil.copy2(src_dir / f"{kind}.png", drawables_dir / dst_name)
            bitmap_entries.append((f"{kind}_{suffix}", dst_name))

    # AOD-цифри існують лише для XL
    for d in range(10):
        dst_name = f"aod_digit_{d}.png"
        shutil.copy2(LAYERS_DIR / "XL" / dst_name, drawables_dir / dst_name)
        bitmap_entries.append((f"aod_digit_{d}", dst_name))

    # Іконки віджетів 24x24
    for name in ICON_NAMES:
        dst_name = f"icon_{name}.png"
        shutil.copy2(LAYERS_DIR / "icons" / f"{name}.png", drawables_dir / dst_name)
        bitmap_entries.append((f"icon_{name}", dst_name))

    # drawables.xml: packingFormat="png", суворо без <palette>
    d_root = ET.Element("drawables")
    for bmp_id, fname in bitmap_entries:
        ET.SubElement(d_root, "bitmap", {
            "id": bmp_id,
            "filename": fname,
            "packingFormat": "png",
        })
    _write_pretty_xml(d_root, drawables_dir / "drawables.xml")

    # BMFont (nixie_22.fnt + nixie_22.png + fonts.xml)
    shutil.copy2(LAYERS_DIR / "fonts" / f"{BMFONT_NAME}.fnt", fonts_dir / f"{BMFONT_NAME}.fnt")
    shutil.copy2(LAYERS_DIR / "fonts" / f"{BMFONT_NAME}.png", fonts_dir / f"{BMFONT_NAME}.png")
    f_root = ET.Element("fonts")
    ET.SubElement(f_root, "font", {"id": BMFONT_NAME, "filename": f"{BMFONT_NAME}.fnt"})
    _write_pretty_xml(f_root, fonts_dir / "fonts.xml")

    print(f"Exported {len(bitmap_entries)} Garmin drawables + BMFont to {GARMIN_RES} (dither565={use_dither565})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export Nixie Pro assets for Garmin Connect IQ")
    parser.add_argument("--dither565", action="store_true", help="Apply Floyd-Steinberg RGB565 dithering to shell_*")
    args = parser.parse_args()
    export_garmin(use_dither565=args.dither565)
