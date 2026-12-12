from __future__ import annotations
import json
import shutil
from pathlib import Path

from spec import FONT_FILE, validate_spec

ROOT = Path(__file__).resolve().parent.parent
LAYERS_DIR = ROOT / "build" / "layers"
FONTS_SRC = ROOT / "assets" / "fonts"
IOS_RESOURCES = ROOT / "ios" / "NixieKit" / "Sources" / "NixieKit" / "Resources"


def _write_json(path: Path, data: dict) -> None:
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def _export_imageset(xcassets: Path, name: str, src_png: Path, template: bool) -> None:
    imageset = xcassets / f"{name}.imageset"
    imageset.mkdir(parents=True, exist_ok=True)
    fname = f"{name}@3x.png"
    shutil.copy2(src_png, imageset / fname)
    _write_json(imageset / "Contents.json", {
        "images": [
            {
                "filename": fname,
                "idiom": "universal",
                "scale": "3x",
            }
        ],
        "info": {
            "author": "xcode",
            "version": 1,
        },
        "properties": {
            "template-rendering-intent": "template" if template else "original",
        },
    })


def export_ios() -> None:
    validate_spec()
    xcassets = IOS_RESOURCES / "Assets.xcassets"
    fonts_dst = IOS_RESOURCES / "Fonts"

    if xcassets.exists():
        shutil.rmtree(xcassets)
    xcassets.mkdir(parents=True, exist_ok=True)
    fonts_dst.mkdir(parents=True, exist_ok=True)

    _write_json(xcassets / "Contents.json", {
        "info": {
            "author": "xcode",
            "version": 1,
        }
    })

    src_ios = LAYERS_DIR / "IOS"
    count = 0

    for shell_name in ("shell_back", "shell_front"):
        _export_imageset(xcassets, shell_name, src_ios / f"{shell_name}.png", template=False)
        count += 1

    for d in range(10):
        for kind in ("digit", "glow"):
            name = f"{kind}_{d}"
            _export_imageset(xcassets, name, src_ios / f"{name}.png", template=True)
            count += 1

    for name in ("colon", "glow_colon"):
        _export_imageset(xcassets, name, src_ios / f"{name}.png", template=True)
        count += 1

    ttf_src = FONTS_SRC / FONT_FILE
    if not ttf_src.exists():
        raise FileNotFoundError(f"Missing font file: {ttf_src}")
    ttf_dst = fonts_dst / FONT_FILE
    if ttf_dst.exists():
        ttf_dst.chmod(0o644)
        ttf_dst.unlink()
    shutil.copy2(ttf_src, ttf_dst)
    ttf_dst.chmod(0o644)

    print(f"Exported {count} iOS imagesets + {FONT_FILE} to {IOS_RESOURCES}")


if __name__ == "__main__":
    export_ios()
