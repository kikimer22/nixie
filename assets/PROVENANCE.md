# Asset Provenance & Licensing — Nixie Pro

**Project:** Nixie Pro (Garmin fēnix 9 Pro Watch Face + iOS Clock Widget)  
**Last Updated:** 2026-12-07

---

## 1. AI-Generated Assets

### 1.1 `assets/raw/shell_raw.png` — Empty Nixie Tube Shell
- **Role:** Sole AI-generated visual asset (`shell_back` base after processing).
- **Date Generated:** 2026-12-07 *(update if generated earlier)*
- **Generator / Model:** `[TODO: вкажи модель та версію, напр. GPT Image 1 / Midjourney v7 / Flux / Gemini Imagen]`
- **Account / Plan & Commercial Rights:** `[TODO: вкажи план, напр. Paid/Pro subscription — commercial usage permitted under provider ToS]`
- **Originality Confirmation:** Generated from text prompt only without img2img, ControlNet, or tracing of any third-party commercial watch face artwork.
- **Exact Prompt Used:**
  > `Single empty vintage Nixie glass vacuum tube, strict front-facing orthographic 2D product elevation, zero perspective tilt, vertical cylindrical dome glass tube in 1:2 aspect ratio, dark smoked glass interior, subtle vertical specular glass rim highlights, dark brushed gunmetal and ceramic pin base socket at the bottom 22% of the tube, completely empty dark interior cavity, NO numbers, NO digits, NO glowing filaments, NO orange light, NO colon dots, NO wire mesh, isolated centered on a pure solid #000000 black background, studio product photography, ultra-clean edges.`
- **Deterministic Post-Processing (`tools/layers.py`):**
  1. Corner flood-fill (`lum < 14`) to remove external `#000000` background into alpha transparency.
  2. Automatic pin trimming below the solid metal base collar (`TRIM_PINS_AT_SOCKET = True`).
  3. 1 px contour feathering and resizing to canonical `XL` (`90×178`), `L` (`84×166`), and `IOS` (`270×534`) dimensions.
  4. Procedural compositing of internal ghost cathodes (`~11%` opacity) and `shell_front` hex anode mesh (`alpha ≤ 35%`).

---

## 2. Procedurally Generated Assets (100% In-House Code)

- **Digits (`0–9`), Colon (`:`), Glow Masks, AOD Wireframes:**
  - **Source:** Original normalized polyline geometry & Gaussian/alpha math in `tools/glyphs.py` and `tools/layers.py`.
  - **License:** Project original work (no third-party artwork or fonts used for tube numerals).
- **Tube Interior Mesh & Glass Reflections (`shell_front`):**
  - **Source:** Procedurally generated hexagonal grid and specular highlights in `tools/layers.py`.
  - **License:** Project original work.

---

## 3. Fonts & Icons (Step A6)

### 3.1 Date & Widget Value Font (`assets/fonts/`)
- **File:** `assets/fonts/SourceCodePro-Regular.ttf` (Adobe Source Code Pro Regular)
- **License:** SIL Open Font License (OFL) 1.1 (permits free commercial bundling in iOS `.ttf` and rasterization into Garmin BMFont `nixie_22.fnt` / `nixie_22.png`).
- **Source:** Local system/Homebrew distribution (`SourceCodePro-Regular.ttf`, Adobe Systems Incorporated, OFL-1.1).

### 3.2 Garmin Widget Icons (`assets/icons/`)
- **Files:** `steps.svg`, `battery.svg`, `body_battery.svg`, `floors.svg`, `active_min.svg`, `stress.svg`, `heart.svg`, `temp.svg`, `date.svg`
- **Source / License:** 100% original in-house minimalist 24×24 geometric SVGs, rasterized to 24×24 pure-white RGBA PNGs by `tools/icons_font.py`.

---

## 4. Integrity Verification
- Exported asset hashes are locked in `assets.lock` (SHA-256) and verified via `uv run python tools/verify.py` prior to every Garmin/iOS build.
