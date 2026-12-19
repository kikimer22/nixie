# План розробки Garmin Watch Face (T2) — Nixie Pro

**Версія:** 1.16 (синхронізовано з `nixie-pro-spec.md` **v1.16**) · **Дата:** 19 грудня 2026  
**Передумова (T1):** ✅ **Виконано** — усі 64 верифіковані PNG-бітмапи (`packingFormat="png"`, без `<palette>`), `assets/icons/*.svg` (оновлені `body_battery`, `stress`, `active_min` під стандарт Garmin), `drawables.xml` та згладжений BMFont `nixie_22` (**Exo 2 Medium**, `256 × 256`, `239` гліфів, `antialias="true"`) готові в `garmin/resources/` та `public/nixie/garmin/`.  
**Статус T2:** ✅ **P0–P5 реалізовано та загартовано в `garmin/`** (4 моделі в `manifest.xml`, `strings.xml` `eng`+`ukr` 85/85, `widgetDefaultsVersion = 5`, 10 модулів Monkey C `-l 3`, 0-alloc 1 Гц та complication callbacks, нульовий стрибок на AOD) · ⏳ **P6** (локальна компіляція `monkeyc -l 3`, Simulator Heat Map / Memory Profiler та side-load на годинник).

## 0. Заморожені константи runtime (`L` + `AOD` 1:1, v1.16)

| Параметр | Значення |
| :--- | :--- |
| Ресурси `drawables.xml` | **64 PNG** із `packingFormat="png"`, **0 `<palette>`**, **0 `:transform`**, **0 `:alpha`**; жодного `WatchUi.loadResource()` на 1 Гц тиках |
| Підкладка Active | `dial_bg_l` (`454 × 454`, непрозорий 3-ch RGB565 `~402.6 КБ`, запечений сапфіровий відблиск із `4×4` Bayer дизерингом, `0` runtime overdraw) |
| Труба `L` / Стек дротів | **`88 × 170`** (`shell_back_l` + **1× `wire_stack_l`** + `glow_D_l` + `digit_D_l` + `shell_front_l`); кеш `_dialCropOpts`, `_opaqueBlackArgb` і перевикористовувані `_tmpGlows` / `_tmpDigits` |
| Буфер `NixieCompositor` | **`376 × 170`** (`ALPHA_BLENDING_FULL`, `stateMask` 23 біти для 18 кольорів) на `x = 39..415, y = 142..312`; `onSettingsUpdated()` викликає `markDirty()` без повного знищення буфера |
| Верхні слоти (`y = 123`) | `Top Left` (`x = 146`) + `Top Right` (`x = 308`), автоцентр `x = 227` при 1 слоті; дефолт `Date (System)` + `Temperature`; `Utf8Util.toUpperTrimmed(..., 3)` |
| Слоти 1–2 / 3–4 Active | `Top Gauge` **`y = 58, r = 23`** (`35 px` відступ під шторку ліхтарика/замка), `Bottom Gauge` **`y = 396, r = 23`**, дуги **`r = 212, pen = 5`**, іконки `24×24` (`18×18` в Header, `20×20` в AOD) |
| AOD цифри, слоти й орбіта | Порожнистий контур `aod_digit_0..9` (стінка `1.3 px`, без щохвилинного скидання кешу), дефолтна яскравість **`80%`** (`DND 35%`), per-slot вибір **`-1` Same as Active** / `0` Off / кастомна метрика; `[0, 0]`-заякорена орбіта `[[0,0],[5,7],[-2,-8],[-8,3]]` лише в сні |
| Wake / Idle Dim / Sleep | **Wake:** 8 кадрів (`40 мс × 7 = 280 мс`) у центрі `(0, 0)`, єдиний шлях у `onExitSleep()` та `DISPLAY_MODE_HIGH_POWER`. **Idle Dim:** `Off / 5s / 8s(def)`, 6 кадрів (`50 мс × 5 = 250 мс`), кеш `_lastScrimArgb`. **Sleep:** 0 таймерів, відписка Active-only HR, 0 `requestUpdate()` із `onComplicationChanged()` |
| Налаштування | `18` акцентних кольорів (`NixieColorMenuItem` з прев’ю), `Leading Zero (09:05)`, `Date Format: System`, `widgetDefaultsVersion = 5` (мігрує `aodMirrorActive` → `-1` і `v4 dateFormat` → `+1`) |

## 1. Фази розробки (P0–P6)

| ID | Що робимо | Статус |
| :--- | :--- | :--- |
| **P0 (G1)** | Каркас проєкту, `manifest.xml` (4 моделі), `monkey.jungle` (`-l 3`), 64 PNG + `nixie_22` (`antialias="true"`) | ✅ Готово |
| **P1** | `NixieCompositor` (`376×170`, 0-alloc ребілд, 18 кольорів, `colonBlink`, порожнистий AOD без thrashing), Wake 280 мс + Idle Dim 250 мс + `[0, 0]`-орбіта | ✅ Готово |
| **P2** | Універсальні `Top Left`/`Top Right`, `Date Format: System`, `Utf8Util.toUpperTrimmed`, нативні іконки `18/20/24 px`, `Widget Accent` | ✅ Готово |
| **P3** | `DataService` (паралельні `_subMetrics`/`_subIds`, розумний `refreshOnWake`, Weather retry `30s`/`300s`, Active-only HR) та кільцеві слоти `Top/Bottom Gauge` | ✅ Готово |
| **P4** | Дуги `Left/Right Arc` (`r = 212`), кеш тригонометрії `updateTrig`, радіальні торці AOD | ✅ Готово |
| **P5** | `Menu2` на годиннику (`NixieColorMenuItem` на 18 кольорів, per-slot AOD `-1`/`0`/метрики, `Leading Zero (09:05)`), `settings.xml`/`properties.xml`, `strings.xml` EN+UKR 85/85 | ✅ Готово |
| **P6** | Локальна компіляція `monkeyc -l 3`, Memory Profiler (`≤ 80%`), Watch Face Profiler (AOD `< 20 мс`), Heat Map + 24h sim, оновлення `garmin/store-assets/`, тест на годиннику | ⏳ Потрібен macOS + Connect IQ SDK |
