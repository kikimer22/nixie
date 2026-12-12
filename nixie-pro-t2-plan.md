# План розробки Garmin Watch Face (T2) — Nixie Pro

**Версія:** 1.9 (синхронізовано з єдиною повною спекою `nixie-pro-spec 1.5.md` **v1.13**) · **Дата:** 12 грудня 2026  
**Передумова (T1):** ✅ **Виконано** — усі 64 верифіковані PNG-бітмапи (`packingFormat="png"`, без `<palette>`), `drawables.xml` та BMFont `nixie_22` готові в `garmin/resources/`.

Повний опис вимог, коду `NixieCompositor`, burn-in орбіти, налаштувань та критеріїв приймання див. у `nixie-pro-spec 1.5.md` (v1.13).

## 0. Заморожені константи runtime (`L` + `AOD` 1:1, після SDK/Performance/Autonomy аудиту)

| Параметр | Значення |
| :--- | :--- |
| Ресурси `drawables.xml` | **64 PNG** із `packingFormat="png"`, **0 `<palette>`**, **0 `:transform`**, **0 `:alpha`**; без `WatchUi.loadResource()` усередині `onUpdate()` |
| Підкладка Active | `dial_bg_l` (`454 × 454`, **непрозорий 3-ch RGB565 `~402.6 КБ`**, `34%` pre-baked, 5 заокруглених вікон `r = 16.0 / 7.0 px`; звільняється в `onEnterSleep()`) |
| Труба `L` / Стек дротів | **`88 × 170`** (`shell_back_l` + **1× `wire_stack_l`** pre-baked `~18.8% α` + `glow_D_l` + `digit_D_l` + `shell_front_l` із 3D-сіткою анода) |
| 5-те вікно двокрапки | `colon_shell_l` (`18 × 170`, `r = 7.0 px`, на `x = 218, y = 142`); 1 Гц блимання в Active через нативний high-power тик (без `Timer`) |
| Вікно цифри / стеку / AOD | **`72 × 130`** зі зміщенням **`(8, 20)`** |
| Буфер `NixieCompositor` | **`376 × 170`** із **`:colorDepth => 16`** (`~128 КБ` RGB565) на `x = 39..415, y = 142..312` (кут `r = 206.3 < 207.5`; звільняється в `onEnterSleep()`) |
| X труб | **`39, 130, 236, 327`** (пари `3 px`, двокрапка `18 px` на `x = 218`) |
| Верхні слоти (`y = 123`) | `Header Left` (**`x = 146`**) + `Header Right` (**`x = 308`**) під будь-який віджет (дефолт Дата + Погода), автоцентр **`x = 227`** при 1 слоті; нативні іконки **`icon_*_sm` (`18×18`)** в Active та **`icon_*_aod` (`20×20`)** в AOD |
| Слоти 1–2 / 3–4 Active | Кільця `r = 26, pen = 4` + 32-бітний `dc.setStroke(0x40RRGGBB)` ореол `10`; дуги `r = 213, pen = 5` + 32-біт ореол `11`, значення **`(148, 384)/(306, 384)`**, іконки `24×24` **`(148, 407)/(306, 407)`** |
| AOD цифри, слоти й орбіта | `aod_digit_0..9` (`72 × 130`, **`3.2 px`**), двокрапка `4×4` (`x = 225, y = 202/239`), **`dc.setAntiAlias(false)`**, колір `mix(lamp, black, 0.30)`, дефолт **`aodMirrorActive = On`** (усі 6 слотів у `pen = 2`, дуги **`r = 209`**, іконки `icon_*_aod` `20×20`), 4-фазна орбіта **`[[-7,-6],[7,6],[-7,6],[7,-6]]`** (`0` burn-in, `2.47%` / `5.75%` площі) |
| Wake / Sleep контракт | **Wake:** 3–4 кадри (~240 мс) через апаратний 32-біт `dc.setFill((alpha << 24))` scrim поверх кеш-буфера (або Off). **Sleep:** суворо **1 кадр, 0 таймерів**, звільнення Active-посилань, без `requestUpdate()` із `onComplicationChanged()` |

## 1. Фази розробки (P0–P6)

| ID | Що робимо | Готово, коли |
| :--- | :--- | :--- |
| **P0 (G1)** | Каркас `fenix9pro` 47 мм у SDK 9.3.0: перевірка `drawBitmap2(:tintColor)` на 64 PNG (`packingFormat="png"`, без `<palette>`), 16-бітний буфер `376×170` (`~128 КБ`) + `isCached()`, непрозорий `dial_bg_l` (`~402.6 КБ`), заміри RAM/Graphics Pool та AOD Heat Map (6 слотів) | Закрито R1, R2; зафіксовано пік RAM/Graphics Pool, enum complications та AOD Heat Map `≤ 10%` (`0` burn-in) |
| **P1** | `NixieCompositor` (`376×170 :colorDepth => 16`, 1×/хв, `wire_stack_l` 1 виклик/труба), 5 вікон (`r = 16.0/7.0 px`), 6 кольорів, 12/24h, ведучий нуль, colon 1 Гц (нативний high-power тик), AOD `3.2 px` + 4-фазна орбіта `AOD_ORBIT`, Wake 3–4 кадри (`setFill` scrim) / Sleep 1 кадр + звільнення RAM (0 таймерів) | `0` burn-in; `0 px` стрибка масштабу `AOD ↔ Active`; нуль `loadResource()` в `onUpdate()` |
| **P2** | Універсальні верхні слоти `Header Left` (`x=146`) + `Header Right` (`x=308`) під будь-який віджет, нативні іконки `icon_*_sm` (`18×18`) / `icon_*_aod` (`20×20`), автоцентрування на `x=227` (окремо в Active та AOD), `Utf8Util.toUpper()` | Коректно для будь-яких 0 / 1 / 2 віджетів в Active і AOD без `:transform` |
| **P3** | `DataService` (вибіркова підписка Complications у `getInitialView()` + відписка зайвих у `onSettingsChanged()`, **без `requestUpdate()` у сні**, опційний `Positioning` для Weather) та слоти 1–2 (`r=26`, Active `pen=4` + 32-біт `setStroke` ореол, AOD `pen=2`, `setAntiAlias(false)`, `icon_*_aod`, guard `progress > 0.01`) | Слоти перемикаються без зміни розміру труб і не будять AOD при 1 Гц HR |
| **P4** | Слоти 3–4 (Active `r=213, pen=5` + 32-біт ореол `11`; AOD **`r=209, pen=2`**, `setAntiAlias(false)`, `icon_*_aod`, значення `(148,384)/(306,384)`, іконки `(148,407)/(306,407)`) | `0` перетинів із лампами й Слотом 2; запас від безеля в AOD `8.8 px` при `AOD_ORBIT` |
| **P5** | `settings.xml` + `properties.xml`, **`AppBase.getSettingsView()`** → on-watch `Menu2` (`aodMirrorActive`, `AOD Slots (Custom)`, `wakeAnim`), `onPress` (`≥ 56×56`) → `Complications.exitTo` у `try/catch (Lang.Exception)` | Active/AOD слоти редагуються з годинника й телефона; glance відкривається на реальному годиннику |
| **P6** | Memory Profiler (`≤ 80%`), Watch Face Profiler (AOD `onUpdate < 20 мс`), Heat Map + 24h sim (0/2/6 слотів AOD), side-load на реальний fēnix 9 Pro, добовий тест батареї | Усі критерії §7 спеки v1.13 зелені |
