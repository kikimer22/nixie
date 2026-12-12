# Asset Provenance & Licensing — Nixie Pro

**Project:** Nixie Pro (Garmin fēnix 9 Pro Watch Face)  
**Last Updated:** 2026-12-12 (Unified Spec v1.13 — T1 Completed: 64 audited PNG bitmaps + BMFont, zero runtime `:transform`/`:alpha`, 0 burn-in violations)

---

## 1. Photorealistic Horological Shell & Glass Assets

Processed deterministically via `scripts/build-garmin-assets.mjs` (Lanczos3 resampling, filmic highlight shoulder compression, separable float 2D Gaussian bloom, auto-generated `drawables.xml` with `packingFormat="png"`):

- **`shell_back_l.png` & `shell_front_l.png` (`88×170`):**
  - Tight-cropped from high-resolution macro studio render `src/assets/images/nixie_in18_rect_window_1797075883553.jpg` (`768×1376`, extract `148,142,472,1030` → `82×164`) inside a precision `3.5 px` brushed-titanium rounded window bevel (`r = 16.0 px` outer / `12.5 px` inner), enlarging the borosilicate glass cylinder to `~74.4 px` wide and the honeycomb anode cage to `~58.6 × 108.2 px`.
  - Applies smooth highlight roll-off to tame bright white studio reflections on the smooth top dome and glass walls while dimming the recessed bottom socket.
  - `shell_front_l.png` extracts the pixel-aligned 3D hexagonal anode mesh wire ridges directly from the macro source via local high-pass luminance (leaving hex openings 100% clear so digits shine brightly behind the mesh), layered with subtle cylindrical borosilicate Fresnel edge depth, restrained optical glass sheen (`α ≤ 0.18`), and directional top-left cast wall shadows.
- **`colon_shell_l.png` (`18×170`):**
  - Matching 5th slender rounded window (`14.4 × 112`, `r = 7.0 px` outer / `4.8 px` inner) aligned vertically with the IN-18 honeycomb cages (`y = 80.7`).
- **Dalibor Farny R|Z568M Geometric Cathode Stack (`wire_stack_l.png`, `digit_0..9_l.png`, `glow_0..9_l.png`, `aod_digit_0..9.png` `72×130`) & Colon (`colon_l.png`, `glow_colon_l.png` `18×130`):**
  - 100% pure-white RGBA masks for native Garmin Connect IQ `:tintColor` across all 6 lamp presets.
  - `wire_stack_l.png` consolidates all 10 inactive cathode wires in authentic IN-18 depth order (`3-8-9-4-0-5-7-2-6-1`) with pre-baked `~18.8%` depth-graded alpha (`maxA = 48`) so no runtime `:alpha` is needed.
  - `glow_0..9_l.png` & `glow_colon_l.png` use unclipped cosine-feathered 2D Gaussian bloom (`σ = 2.0 / 4.5 px`, `border α = 0`).
  - `aod_digit_0..9.png` use a `3.2 px` 1:1 outline stroke mathematically verified for `0` burn-in violations under the 4-phase bowtie orbit `[[-7,-6],[7,6],[-7,6],[7,-6]]`.

---

## 2. Substrate Plate

- **`garmin/resources/drawables/dial_bg_l.png` (`454×454`, opaque 3-channel RGB):** Dark matte micro-PCB horological wall plate (`src/assets/images/garmin_dial_substrate_1797071264652.jpg`) milled with **5 rounded beveled apertures** (4 digit windows `r = 16.0 px` at `x = 39, 130, 236, 327` + 1 slender central colon window `r = 7.0 px` at `x = 218`, `y = 142`). Pre-baked at `34%` luminance over `#000000` (`maxRGB = 25`, `~402.6 KB` RGB565 in Graphics Pool) for fast opaque `dc.drawBitmap` without alpha blending.

---

## 3. Fonts & Zero-Transform Icons

- **Font (`assets/fonts/SourceCodePro-Regular.ttf` → `nixie_22.fnt` / `nixie_22.png`):** Adobe Source Code Pro Regular (SIL OFL 1.1), 160 glyphs (Latin + Cyrillic + Latin-Ext).
- **Icons (`assets/icons/*.svg` → 27 pure-white PNGs, 0 runtime `:transform`):** 100% original geometric vector icons exported in three dedicated native sizes:
  - 9× `icon_<name>.png` (`24×24`) for Active peripheral Slots 1–4.
  - 9× `icon_<name>_sm.png` (`18×18`) for Active Header Left / Right slots.
  - 9× `icon_<name>_aod.png` (`20×20`, `1.35 px` thin hollow outline) for all AOD slots (`0` burn-in violations).
