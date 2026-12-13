# План розробки Garmin Watch Face (T2) — Nixie Pro

**Версія:** 1.10 (синхронізовано з єдиною повною спекою `nixie-pro-spec 1.5.md` **v1.14**) · **Дата:** 12 грудня 2026  
**Передумова (T1):** ✅ **Виконано** — усі 64 верифіковані PNG-бітмапи (`190.8 КБ`, `packingFormat="png"`, без `<palette>`), `drawables.xml` (`<?xml ...?>`) та BMFont `nixie_22` (`256 × 512`, `239` гліфів, `fonts.xml`) готові в `garmin/resources/`.

Повний опис вимог, коду `NixieCompositor`, burn-in орбіти, налаштувань та критеріїв приймання див. у `nixie-pro-spec 1.5.md` (v1.14).

## 0. Заморожені константи runtime (`L` + `AOD` 1:1, після подвійного SDK/Performance/Autonomy аудиту)

| Параметр | Значення |
| :--- | :--- |
| Ресурси `drawables.xml` | **64 PNG** із `packingFormat="png"`, **0 `<palette>`**, **0 `:transform`**, **0 `:alpha`**; жодного `WatchUi.loadResource()` на 1 Гц тиках `onUpdate()` |
| Graphics Pool бюджет | Сталий **Active `~659 КБ`** при дефолтному `colonBlink = Off` (`~678 КБ` при `On`; `digit/glow/shell/colon_shell/wire_stack` живуть локально лише під час 1×/хв `composeTubes()`, пік `~1 163 КБ`); **AOD `~288 КБ`** після звільнення в `onEnterSleep()` |
| Підкладка Active | `dial_bg_l` (`454 × 454`, **непрозорий 3-ch RGB565 `~402.6 КБ`**, `34%` pre-baked, APL `1.41%`, 5 щільних капсульних ніш із безшовними micro-PCB містками; звільняється в `onEnterSleep()`) |
| Труба `L` / Стек дротів | **`88 × 170`** (фотореалістична безрамкова `shell_back_l` без фону за склом + **1× `wire_stack_l`** pre-baked `~18.8% α` + `glow_D_l` + `digit_D_l` + `shell_front_l` із 3D-сіткою анода) |
| Колба двокрапки | `colon_shell_l` (`18 × 170`) запікається в 1×/хв буфер на локальному `(179, 0)`; при `colonBlink = Off` (дефолт) туди ж запікаються `glow_colon_l` + `colon_l` (`0` додаткових блітів/сек); при `On` блимання 1 Гц через нативний high-power тик (без `Timer`) |
| Вікно цифри / стеку / AOD | **`72 × 130`** зі зміщенням **`(8, 20)`** |
| Буфер `NixieCompositor` | **`376 × 170`** (`:colorDepth => 16`, `:alphaBlending => Graphics.ALPHA_BLENDING_FULL`, `~128 КБ` RGB565) на `x = 39..415, y = 142..312` (1×/хв копіює sub-region `dial_bg_l` через `drawBitmap2` при `showDialBackdrop == true`; звільняється в `onEnterSleep()`) |
| X труб | **`39, 130, 236, 327`** (пари `3 px`, двокрапка `18 px` на `x = 218`) |
| Верхні слоти (`y = 123`) | `Header Left` (**`x = 146`**) + `Header Right` (**`x = 308`**) під будь-який віджет (дефолт Дата + Погода, `temperatureUnits` / `is24Hour`), автоцентр **`x = 227`** при 1 слоті; нативні іконки **`icon_*_sm` (`18×18`)** в Active та **`icon_*_aod` (`20×20`)** в AOD |
| Слоти 1–2 / 3–4 Active | Кільця `r = 26, pen = 4` + 32-бітний `dc.setStroke(Graphics.createColor(64, r, g, b))` ореол `10` (із негайним скиданням `setStroke`/`setColor`!); дуги `r = 213, pen = 5` + 32-біт ореол `11`, значення **`(148, 384)/(306, 384)`**, іконки `24×24` **`(148, 407)/(306, 407)`** |
| AOD цифри, слоти й орбіта | `aod_digit_0..9` (`72 × 130`, **`3.2 px`**), двокрапка `4×4` (`x = 225, y = 202/239`), **`dc.setAntiAlias(false)`**, колір `mix(lamp, black, 0.30)`, дефолт **`aodMirrorActive = On`** (усі 6 слотів у `pen = 2`, дуги **`r = 209`**, іконки `icon_*_aod` `20×20`), нерезонансна 4-фазна орбіта **`[[-7,-4],[7,4],[-3,10],[3,-10]]`** (**`0` burn-in на всьому 454×454 кадрі включно з BMFont-текстом**, `2.47%` / `5.50%` площі, запас безеля `7.6 px`) |
| Wake / Sleep / AppBase | **Wake:** 3–4 кадри (~240 мс) через 32-біт `dc.setFill(Graphics.createColor(a, 0, 0, 0))` scrim поверх кеш-буфера зі скиданням `setFill`; `_wakeTimer.stop()` у фінальному кадрі, `onEnterSleep()` **та `onHide()`**. **Sleep:** суворо **1 кадр, 0 таймерів**, звільнення Active-посилань, без `requestUpdate()` із `onComplicationChanged()`. **`manifest.xml`:** лише `ComplicationSubscriber` (без `Positioning`). **`NixieApp._view`:** передає `onSettingsChanged()` → `_view.onSettingsUpdated()` |

## 1. Фази розробки (P0–P6)

| ID | Що робимо | Готово, коли |
| :--- | :--- | :--- |
| **P0 (G1)** | Каркас `fenix9pro` 47 мм у SDK 9.3.0: перевірка `drawBitmap2(:tintColor)` на 64 PNG (`packingFormat="png"`, без `<palette>`), буфер `376×170` (`:colorDepth => 16`, `:alphaBlending => ALPHA_BLENDING_FULL`) + `isCached()`, непрозорий `dial_bg_l` (`~402.6 КБ`), заміри RAM/Graphics Pool та AOD Heat Map (6 слотів) | Закрито R1, R2; підтверджено плавну 8-біт альфу `glow`, пік RAM/Graphics Pool, enum complications та AOD Heat Map `≤ 10%` (`0` burn-in) |
| **P1** | `NixieCompositor` (`376×170 :colorDepth => 16 :alphaBlending => ALPHA_BLENDING_FULL`, 1×/хв, sub-region blit `dial_bg_l`, `colon_shell_l` + дефолтна двокрапка всередині буфера, локальний scope текстур), 5 безрамкових скляних колб, 6 кольорів, 12/24h (`is24Hour`), ведучий нуль, опційний colon 1 Гц, AOD `3.2 px` + `AOD_ORBIT`, Wake 3–4 кадри (`Graphics.createColor` scrim, `_wakeTimer.stop()` у `onEnterSleep()` та `onHide()`) / Sleep 1 кадр + звільнення RAM (0 таймерів) | `0` burn-in на всьому кадрі; `0 px` стрибка масштабу `AOD ↔ Active`; безшовні містки `dial_bg_l`; 1 бліт буфера/сек при `colonBlink = Off`; нуль `loadResource()` і `new` на 1 Гц тиках |
| **P2** | Універсальні верхні слоти `Header Left` (`x=146`) + `Header Right` (`x=308`) під будь-який віджет, нативні іконки `icon_*_sm` (`18×18`) / `icon_*_aod` (`20×20`), автоцентрування на `x=227` (окремо в Active та AOD), `Utf8Util.toUpper()`, `temperatureUnits` | Коректно для будь-яких 0 / 1 / 2 віджетів в Active і AOD без `:transform` |
| **P3** | `DataService` (лише `ComplicationSubscriber` без `Positioning`, `COMPLICATION_TYPE_CURRENT_TEMPERATURE` + fallback `Weather`, вибіркова підписка у `getInitialView()` / `NixieApp.onSettingsChanged()` → `_view.onSettingsUpdated()`, **без `requestUpdate()` у сні**) та слоти 1–2 (`r=26`, Active `pen=4` + 32-біт `Graphics.createColor` ореол зі скиданням `setStroke`, AOD `pen=2`, `setAntiAlias(false)`, `icon_*_aod`, guard `progress > 0.01`) | Слоти перемикаються без зміни розміру труб і не будять AOD при 1 Гц HR |
| **P4** | Слоти 3–4 (Active `r=213, pen=5` + 32-біт ореол `11` зі скиданням `setStroke`; AOD **`r=209, pen=2`**, `setAntiAlias(false)`, `icon_*_aod`, значення `(148,384)/(306,384)`, іконки `(148,407)/(306,407)`) | `0` перетинів із лампами й Слотом 2; запас від безеля в AOD `7.6 px` при `AOD_ORBIT` |
| **P5** | `settings.xml` + `properties.xml`, **`AppBase.getSettingsView()`** → on-watch `Menu2` (`aodMirrorActive`, `AOD Slots (Custom)`, `wakeAnim`), `NixieApp._view` зв’язка для `onSettingsChanged()`, `onPress` (`≥ 56×56`) → `Complications.exitTo` у `try/catch (Lang.Exception)` | Active/AOD слоти редагуються з годинника й телефона; glance відкривається на реальному годиннику |
| **P6** | Memory Profiler (`≤ 80%`), Watch Face Profiler (AOD `onUpdate < 20 мс`), Heat Map + 24h sim (0/2/6 слотів AOD), side-load на реальний fēnix 9 Pro, добовий тест батареї | Усі критерії §7 спеки v1.14 зелені |
