from __future__ import annotations
import argparse
import hashlib
import json
import math
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image
import numpy as np

from spec import (
    AOD_COLON_SIZE,
    AOD_MAX_RATIO,
    BMFONT_CHARS,
    BMFONT_NAME,
    FONT_FILE,
    GARMIN_RADIUS,
    GARMIN_SCREEN,
    ICON_NAMES,
    ICON_SIZE,
    SETS,
    validate_spec,
)

ROOT = Path(__file__).resolve().parent.parent
LAYERS_DIR = ROOT / "build" / "layers"
GARMIN_RES = ROOT / "garmin" / "resources"
IOS_RES = ROOT / "ios" / "NixieKit" / "Sources" / "NixieKit" / "Resources"
LOCK_PATH = ROOT / "assets.lock"


def _assert_pure_white_mask(path: Path) -> None:
    arr = np.array(Image.open(path).convert("RGBA"), dtype=np.uint8)
    nz = arr[..., 3] > 0
    if np.any(nz):
        rgb = arr[nz, :3]
        assert np.all(rgb == 255), f"{path}: non-white RGB pixels where alpha > 0 (min={rgb.min()})"


def _assert_glow_border(path: Path) -> None:
    alpha = np.array(Image.open(path).convert("RGBA"), dtype=np.uint8)[..., 3]
    border_max = int(max(
        alpha[0, :].max(),
        alpha[-1, :].max(),
        alpha[:, 0].max(),
        alpha[:, -1].max(),
    ))
    assert border_max <= 2, f"{path}: glow border alpha={border_max} > 2"


def _check_layers_and_geometry() -> None:
    for set_name, cfg in SETS.items():
        s_dir = LAYERS_DIR / set_name
        tw, th = cfg["tube"]
        dw, dh = cfg["digit"]
        cw, ch = cfg["colon"]
        wx, wy = cfg["window"]

        for shell_name in ("shell_back", "shell_front"):
            p = s_dir / f"{shell_name}.png"
            assert p.exists(), f"Missing {p}"
            assert Image.open(p).size == (tw, th), f"{p}: wrong size"

        cav_path = s_dir / "cavity_mask.png"
        assert cav_path.exists(), f"Missing {cav_path}"
        cav = np.array(Image.open(cav_path).convert("L"), dtype=np.uint8)
        assert cav.shape == (th, tw), f"{cav_path}: wrong shape"

        shell_alpha = np.array(Image.open(s_dir / "shell_back.png").convert("RGBA"), dtype=np.uint8)[..., 3]

        for d in range(10):
            dp = s_dir / f"digit_{d}.png"
            gp = s_dir / f"glow_{d}.png"
            assert Image.open(dp).size == (dw, dh), f"{dp}: wrong size"
            assert Image.open(gp).size == (dw, dh), f"{gp}: wrong size"
            _assert_pure_white_mask(dp)
            _assert_pure_white_mask(gp)
            _assert_glow_border(gp)

            # Перевірка 5: активна цифра у вікні (wx, wy) лежить всередині cavity_mask з запасом >= 3 px до краю скла
            d_alpha = np.array(Image.open(dp).convert("RGBA"), dtype=np.uint8)[..., 3]
            d_nz = d_alpha > 0
            cav_win = cav[wy:wy + dh, wx:wx + dw]
            assert np.all(cav_win[d_nz] > 0), f"{dp}: digit pixels fall outside glass cavity mask"

            ys, xs = np.where(d_nz)
            gx0, gx1 = wx + int(xs.min()), wx + int(xs.max())
            gy0, gy1 = wy + int(ys.min()), wy + int(ys.max())
            margin = max(2, round(3 * tw / 90))
            assert np.all(shell_alpha[gy0, max(0, gx0 - margin):min(tw, gx1 + margin + 1)] > 128), (
                f"{dp}: insufficient horizontal glass margin"
            )
            assert np.all(shell_alpha[max(0, gy0 - margin):min(th, gy1 + margin + 1), gx0] > 128), (
                f"{dp}: insufficient vertical glass margin"
            )

        cp = s_dir / "colon.png"
        gcp = s_dir / "glow_colon.png"
        assert Image.open(cp).size == (cw, ch), f"{cp}: wrong size"
        assert Image.open(gcp).size == (cw, ch), f"{gcp}: wrong size"
        _assert_pure_white_mask(cp)
        _assert_pure_white_mask(gcp)
        _assert_glow_border(gcp)

    # Перевірка 4: бюджет пікселів AOD (< 4% екрана та кола 454x454)
    xl_dir = LAYERS_DIR / "XL"
    dw, dh = SETS["XL"]["digit"]
    aod_counts: list[tuple[int, int]] = []
    for d in range(10):
        ap = xl_dir / f"aod_digit_{d}.png"
        assert ap.exists(), f"Missing {ap}"
        assert Image.open(ap).size == (dw, dh), f"{ap}: wrong size"
        _assert_pure_white_mask(ap)
        a_arr = np.array(Image.open(ap).convert("RGBA"), dtype=np.uint8)[..., 3]
        aod_counts.append((d, int((a_arr > 0).sum())))

    worst_d, worst_px = max(aod_counts, key=lambda x: x[1])
    total_worst_px = 4 * worst_px + 2 * (AOD_COLON_SIZE * AOD_COLON_SIZE)
    screen_area = GARMIN_SCREEN[0] * GARMIN_SCREEN[1]
    circle_area = math.pi * (GARMIN_RADIUS ** 2)
    screen_ratio = total_worst_px / screen_area
    circle_ratio = total_worst_px / circle_area
    assert screen_ratio < AOD_MAX_RATIO and circle_ratio < AOD_MAX_RATIO, (
        f"AOD pixel budget exceeded: 4x digit_{worst_d} + colon = {total_worst_px} px "
        f"({circle_ratio:.2%} circle)"
    )
    print(f"[OK] Geometry, masks, glow borders, and AOD budget ({total_worst_px} px = {circle_ratio:.2%} of circle, worst digit={worst_d})")


def _check_icons_and_font() -> None:
    icons_dir = LAYERS_DIR / "icons"
    for name in ICON_NAMES:
        p = icons_dir / f"{name}.png"
        assert p.exists(), f"Missing icon {p}"
        assert Image.open(p).size == ICON_SIZE, f"{p}: wrong size"
        _assert_pure_white_mask(p)

    fnt_path = LAYERS_DIR / "fonts" / f"{BMFONT_NAME}.fnt"
    png_path = LAYERS_DIR / "fonts" / f"{BMFONT_NAME}.png"
    assert fnt_path.exists() and png_path.exists(), "Missing BMFont files"
    _assert_pure_white_mask(png_path)
    text = fnt_path.read_text(encoding="utf-8")
    ids = {int(m) for m in re.findall(r"char id=(\d+)", text)}
    missing = [c for c in BMFONT_CHARS if ord(c) not in ids]
    assert not missing, f"BMFont missing chars: {missing}"
    w = int(re.search(r"scaleW=(\d+)", text).group(1))
    h = int(re.search(r"scaleH=(\d+)", text).group(1))
    assert Image.open(png_path).size == (w, h), "BMFont PNG size mismatch with scaleW/scaleH"
    print(f"[OK] {len(ICON_NAMES)} icons (24x24) and BMFont ({len(ids)} chars) verified")


def _check_exports() -> None:
    drawables_xml = GARMIN_RES / "drawables" / "drawables.xml"
    fonts_xml = GARMIN_RES / "fonts" / "fonts.xml"
    assert drawables_xml.exists() and fonts_xml.exists(), "Missing Garmin XML descriptors"

    d_tree = ET.parse(drawables_xml)
    d_root = d_tree.getroot()
    assert d_root.find(".//palette") is None, "Garmin drawables.xml must NOT contain <palette>"
    bmps = d_root.findall("bitmap")
    assert len(bmps) == 67, f"Expected 67 Garmin bitmaps, found {len(bmps)}"
    for b in bmps:
        assert b.attrib.get("packingFormat") == "png", f"{b.attrib.get('id')}: missing packingFormat='png'"
        f = GARMIN_RES / "drawables" / b.attrib["filename"]
        assert f.exists(), f"Missing exported Garmin bitmap {f}"

    xcassets = IOS_RES / "Assets.xcassets"
    assert (xcassets / "Contents.json").exists(), "Missing iOS Assets.xcassets/Contents.json"
    assert (IOS_RES / "Fonts" / FONT_FILE).exists(), f"Missing iOS font {FONT_FILE}"
    for name in [*(f"digit_{d}" for d in range(10)), *(f"glow_{d}" for d in range(10)), "colon", "glow_colon"]:
        cj = xcassets / f"{name}.imageset" / "Contents.json"
        assert cj.exists(), f"Missing {cj}"
        data = json.loads(cj.read_text(encoding="utf-8"))
        assert data["properties"]["template-rendering-intent"] == "template", f"{name}: must be template"
        assert (xcassets / f"{name}.imageset" / f"{name}@3x.png").exists(), f"Missing {name}@3x.png"
    print("[OK] Garmin XML/resources (67 bitmaps) and iOS Assets.xcassets (24 imagesets + TTF) verified")


def _collect_lock_hashes() -> dict[str, str]:
    tracked_dirs = [
        ROOT / "assets" / "raw" / "shell_raw.png",
        ROOT / "assets" / "fonts",
        ROOT / "assets" / "icons",
        LAYERS_DIR,
        GARMIN_RES,
        IOS_RES,
    ]
    files: list[Path] = []
    for target in tracked_dirs:
        if target.is_file():
            files.append(target)
        elif target.is_dir():
            for p in target.rglob("*"):
                if p.is_file() and p.name != ".DS_Store":
                    files.append(p)

    hashes: dict[str, str] = {}
    for p in sorted(set(files)):
        rel = p.relative_to(ROOT).as_posix()
        hashes[rel] = hashlib.sha256(p.read_bytes()).hexdigest()
    return hashes


def write_lock() -> None:
    hashes = _collect_lock_hashes()
    LOCK_PATH.write_text(json.dumps({"algorithm": "sha256", "files": hashes}, indent=2) + "\n", encoding="utf-8")
    print(f"[OK] Wrote {LOCK_PATH} ({len(hashes)} files)")


def verify_lock() -> None:
    assert LOCK_PATH.exists(), f"Missing {LOCK_PATH}; run with --update-lock first"
    locked = json.loads(LOCK_PATH.read_text(encoding="utf-8"))["files"]
    current = _collect_lock_hashes()
    missing = sorted(set(locked) - set(current))
    extra = sorted(set(current) - set(locked))
    changed = sorted(k for k in (set(locked) & set(current)) if locked[k] != current[k])
    assert not missing and not extra and not changed, (
        f"assets.lock mismatch! missing={missing[:5]}, extra={extra[:5]}, changed={changed[:5]}"
    )
    print(f"[OK] assets.lock verified ({len(current)} files match SHA-256)")


def main() -> None:
    parser = argparse.ArgumentParser(description="Verify Nixie Pro T1 assets and lockfile")
    parser.add_argument("--update-lock", action="store_true", help="Regenerate assets.lock after passing checks")
    args = parser.parse_args()

    validate_spec()
    _check_layers_and_geometry()
    _check_icons_and_font()
    _check_exports()
    if args.update_lock:
        write_lock()
    else:
        verify_lock()
    print("ALL VERIFY CHECKS PASSED.")


if __name__ == "__main__":
    main()
