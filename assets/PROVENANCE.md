# Asset Provenance & Licensing — Nixie Pro

**Project:** Nixie Pro (Garmin fēnix 9 Pro Watch Face)  
**Last Updated:** 2026-12-12 (Unified Spec v1.14 — T1 Completed: 64 audited PNG bitmaps + BMFont `256×512` / 239 glyphs, zero runtime `:transform`/`:alpha`, 0 full-frame burn-in violations)

---

## 1. Photorealistic Horological Shell & Glass Assets

Processed deterministically via `scripts/build-garmin-assets.mjs` (Lanczos3 resampling, filmic highlight shoulder compression, separable float 2D Gaussian bloom, auto-generated `drawables.xml` with `<?xml version="1.0" encoding="utf-8"?>` and `packingFormat="png"`):

- **`shell_back_l.png` & `shell_front_l.png` (`88×170`):**
  - Tight-cropped from high-resolution macro studio render `src/assets/images/nixie_in18_rect_window_1797075883553.jpg` (`768×1376`, extract `148,142,472,1030` → `82×164`) and masked cleanly along the analytical borosilicate glass capsule silhouette (`glassCapsuleSdf`: `halfW = 36.4`, `topY = 7.5`, `botY = 165.0`, `rTop = 25.5`, `rBot = 22.0`) — removing all cavity background and borders (`α = 0` outside glass).
  - Applies controlled filmic highlight shoulder (`knee = 78..110`) to tame harsh overexposed softbox spots on the top dome while preserving authentic 3D borosilicate glass curvature, rim refraction, and crisp honeycomb anode steel depth.
  - `shell_front_l.png` extracts pixel-aligned 3D hexagonal anode mesh wire ridges directly from the macro source via local high-pass luminance (leaving hex openings 100% clear so digits shine brightly behind the mesh), layered with subtle cylindrical borosilicate Fresnel edge depth and controlled vertical glass reflections (`α ≤ 0.13`).
- **`colon_shell_l.png` (`18×170`):**
  - Borderless miniature cylindrical glass neon bulb (`colonGlassSdf`, centered at `y = 80.7`) with dark gunmetal end-caps matching the IN-18 anode rivets and realistic glass edge sheen.
- **Dalibor Farny R|Z568M Geometric Cathode Stack (`wire_stack_l.png`, `digit_0..9_l.png`, `glow_0..9_l.png`, `aod_digit_0..9.png` `72×130`) & Colon (`colon_l.png`, `glow_colon_l.png` `18×130`):**
  - 100% pure-white RGBA masks for native Garmin Connect IQ `:tintColor` across all 6 lamp presets.
  - `wire_stack_l.png` consolidates all 10 inactive cathode wires in authentic IN-18 depth order (`3-8-9-4-0-5-7-2-6-1`) with pre-baked `~18.8%` depth-graded alpha (`maxA = 48`) so no runtime `:alpha` is needed.
  - `glow_0..9_l.png` & `glow_colon_l.png` use unclipped cosine-feathered 2D Gaussian bloom (`σ = 2.0 / 4.5 px`, `border α = 0`).
  - `aod_digit_0..9.png` use a `3.2 px` 1:1 outline stroke mathematically verified for `0` full-frame burn-in violations (including BMFont strings, AOD icons, rings & arcs) under the non-resonant 4-phase orbit `[[-7,-4],[7,4],[-3,10],[3,-10]]`.

---

## 2. Substrate Plate

- **`garmin/resources/drawables/dial_bg_l.png` (`454×454`, opaque 3-channel RGB):** Dark matte micro-PCB horological wall plate (`src/assets/images/garmin_dial_substrate_1797071264652.jpg`) milled with **5 tight capsule-fitted pockets** matching the exact analytical silhouettes of all 5 glass capsules (`4× glassCapsuleSdf` at `x = 39, 130, 236, 327` + `1× colonGlassSdf` at `x = 218`, `y = 142`), zero black moat (`minCapD ≤ 0.1`), a tight `2.4 px` contact ambient-occlusion lip, and seamless micro-PCB dial bridges between every bulb. Pre-baked at `34%` luminance over `#000000` (`~402.6 KB` RGB565 in Graphics Pool) for fast opaque `dc.drawBitmap` without alpha blending.

---

## 3. Fonts & Zero-Transform Icons

- **Font (`assets/fonts/Exo2-Medium.ttf` → `nixie_22.fnt` / `nixie_22.png` `256×256` + `fonts.xml` `antialias="true"`):** Exo 2 Medium (Natanael Gama / Google Fonts, SIL OFL 1.1), generated deterministically via `scripts/build-bmfont.mjs`, **239 glyphs** (Latin + Cyrillic + Latin-Ext, `lineHeight = 26`, white-on-black grayscale AA for native Garmin Connect IQ anti-aliasing).
- **Icons (`assets/icons/*.svg` → 27 pure-white PNGs, 0 runtime `:transform`):** 100% original geometric vector icons exported in three dedicated native sizes:
  - 9× `icon_<name>.png` (`24×24`) for Active peripheral Slots 1–4.
  - 9× `icon_<name>_sm.png` (`18×18`) for Active Header Left / Right slots.
  - 9× `icon_<name>_aod.png` (`20×20`, `1.35 px` thin hollow outline) for all AOD slots (`0` burn-in violations).
