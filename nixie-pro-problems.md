# Nixie Pro — реєстр проблем і незавершених перевірок

**Стан на:** 19 грудня 2026 року

**Джерела:** актуальна специфікація `nixie-pro-spec.md` v1.16, аудит коду й ассетів (19.12.2026), стан реалізації Garmin і вебстудії.

Цей документ відрізняє виправлені дефекти від сценаріїв, які ще потрібно перевірити вручну. Статус «виправлено» означає, що зміна внесена в код і перевірена доступними інструментами (юніт-тести, TypeScript, asset pipeline, браузерна перевірка).

## Відкриті перевірки та ручні кроки

### P6 — компіляція `-l 3`, Connect IQ Simulator і фізичний годинник

**Статус: не завершено.** У цьому Linux-контейнері відсутній `monkeyc`, тому перезбірка `.prg` та прогін у Simulator виконуються локально на macOS (`bash garmin/build.sh` / `bash garmin/run-simulator.sh`).

- Перевірити чисту компіляцію `-l 3` для `fenix9pro47mm`, `fenix9pro51mm`, `fenix8pro47mm`, `fenix847mm` і simulator-профілю після правок v1.16.
- У Simulator перевірити Memory/Graphics Pool: пік не більше 80% ліміту пристрою.
- У Watch Face Diagnostics/Profiler виміряти `onUpdate()` у Sleep: менше 20 мс.
- Перевірити AOD Heat Map та 24-годинний прогін із 0, 2 і 6 активними слотами (площа AOD ≤ 10%, `[0, 0]`-заякорена орбіта без стрибка при пробудженні).
- Перевірити перехід AOD ↔ Active (зокрема пробудження через `DISPLAY_MODE_HIGH_POWER`), плавне затухання `Idle Auto-Dim`, `DND Auto-Dim` (`35%`).
- Перевірити збереження налаштувань та міграцію `widgetDefaultsVersion = 5`: 18 кольорів (`NixieColorMenuItem`), `Leading Zero (09:05)`, `Date Format: System`, per-slot AOD (`-1` Same as Active / `0` Off / кастомна метрика).
- На fēnix 9 Pro перевірити верхній відступ `Top Gauge` (`y = 58`, `r = 23`) під шторку ліхтарика/замка, вигляд оновлених іконок (`Body Battery`, `Stress`, `Intensity Minutes`), дотики по слотах і glance-екрани.
- Провести добове порівняння витрати батареї зі штатним циферблатом (критерій — різниця не більше +2 в.п.).

### Скріншоти магазину `garmin/store-assets/`

**Статус: потребують ручного оновлення.** Наявні `screen-1-active-amber.jpg` і `screen-3-aod-hollow.png` зняті до оновлення позиції `Top Gauge` (`y = 58`) і редизайну іконок `Body Battery` / `Stress` / `Intensity Minutes`; оновити після збірки в Simulator або експорту з вебстудії.

### Запуск Simulator у SDK 9.3.0 на macOS

**Статус: запуск UI Simulator потребує перевірки локально.** Якщо `monkeydo` зависає після перерваної сесії (відома проблема SDK 9.3.0 на macOS), повністю перезапустіть Simulator (`File → Quit`) і тримайте вікно видимим. Деталі й опція вимкнення App Nap наведені у `README.md`.

### Дефолтні налаштування та міграція старих інсталяцій

**Статус: код виправлено (`widgetDefaultsVersion = 5`); фізично не підтверджено.** Нові інсталяції стартують із `lampColor = 0` (Amber), `activeBrightness = 2` (`100%`), `aodBrightness = 2` (`80%`), `idleDimMode = 2` (`8s`), `dateFormat = 0` (`System`), `leadingZero = true` (`09:05`), `colonBlink = true`, та `aodHeaderLeft..aodSlot4 = -1` (`Same as Active`). При міграції з `v4` старий `dateFormat` `0..2` зсувається на `+1`, щоб зберегти явний вибір користувача, а `aodMirrorActive = true` переноситься у per-slot `-1`.

## Виправлено в коді (v1.16 — аудит 19.12.2026)

- **Редизайн іконок під стандарт Garmin (`assets/icons/*.svg` → 64 PNG, `ASSET_REV = 'v21garminicons'`):**
  - `body_battery` / `body_battery_aod`: чистий силует людини з відокремленими бічними енергетичними дугами (відступ `2.9 px` без злиття на `18/20/24 px`).
  - `stress` / `stress_aod`: силует людини з чіткою блискавкою замість спідометра.
  - `active_min` / `active_min_aod`: секундомір зі стрілками та трьома лініями руху замість блискавки.
- **Garmin Monkey C — продуктивність, пам’ять і коректність:**
  - `NixieView.mc`: `onSettingsUpdated()` викликає `_compositor.markDirty()` замість повного `releaseAllResources()` (не знищує буфер `376×170` і кеш іконок при зміні дрібних опцій); кешування `_opaqueBlackArgb` і `_lastScrimArgb`; `syncDisplayPowerState()` при пробудженні через `DISPLAY_MODE_HIGH_POWER` виконує повний скид активного таймера, `refreshOnWake()` і старт wake-анімації.
  - `NixieCompositor.mc`: винесено `_dialCropOpts`, `_opaqueBlackArgb` та перевикористовувані `_tmpGlows` / `_tmpDigits` (0 алокацій на щохвилинний ребілд); у `drawAodTime()` прибрано постійне скидання `_aodDigitRefs[j] = null` щохвилини; задокументовано бітові поля `stateMask`.
  - `DataService.mc`: паралельні масиви `_subMetrics` / `_subIds` замість алокацій `_subscribedIds.keys()` у `onComplicationChanged()` і `refreshOnWake()`; `refreshOnWake()` скидає кеш лише тих метрик, значення яких реально змінилося; `readTemperature()` повторює запит через `30 с` при `null`-відповіді (замість `300 с`); `Utf8Util.toUpperTrimmed(..., 3)` безпечно обрізає довгі локалізовані дати (`ЛИСТОП.` → `ЛИС`) без розриву UTF-8.
  - `WidgetRenderer.mc`: кеш тригонометрії (`updateTrig`) для повторних і кардинальних кутів (`90°`, `240°`, `300°`) у `drawCap()` / `drawRadialCap()`.
  - `NixieSettings.mc`: міграція `v4 → v5` зберігає явний вибір `dateFormat` зсувом `+1`.
  - `NixieSettingsMenu.mc`: `NixieColorMenuItem.draw()` використовує `isFocused()` і скидає `dc.setPenWidth(1)`.
- **Вебстудія — продуктивність і паритет із Garmin:**
  - `src/nixie/compositor.ts`: перевикористовуваний offscreen `cachedWireCanvas` для анімованої тоніровки `wire_stack_l` (не засмічує `tintCache` під час Wake/Sleep); кеш `cachedWidgetGlowCanvas` для шару розмитих віджетів (прибирає 2 повноекранні `blur()`-проходи на кожному тику блимаючої двокрапки).
  - `src/App.tsx`: 250 мс інтервал годинника не тикає в AOD без live clock; перемикання `24-Hour` (`handleUse24HourChange`) оновлює слоти дати при `dateFormat = 'system'`.
  - `src/nixie/spec.ts` і `spec.test.ts`: синхронізовано 6 EN-назв кольорів (`Warm White`, `Flame Orange`, `Solar Yellow`, `Lime`, `Green`, `Cobalt Blue`) із `garmin/resources/strings/strings.xml`; у `validateSpec()` і тестах додано перевірку зовнішнього радіуса AOD-тіків (`AOD_ARC_RADIUS + 4 + maxOrbitR < 227`).
  - `src/components/ControlsPanel.tsx`: швидкі кнопки `EN` / `UA` форматують дату за активним `dateFormat`.
- **Попередні раунди (збережено):** 18 акцентних кольорів із кольоровим прев’ю, `Active/AOD Brightness` (`80%` AOD дефолт), `Idle Auto-Dim`, `DND Auto-Dim`, `Top Gauge y = 58` (`35 px` відступ під шторку Garmin), per-slot AOD (`-1` Same as Active замість `aodMirrorActive`), `Leading Zero (09:05)`, `Date Format: System`, згладжений BMFont `nixie_22` (Exo 2 Medium, `antialias="true"`), запечений RGB565 сапфіровий відблиск у `dial_bg_l.png`.

## Статус збірки

- `node scripts/build-garmin-assets.mjs` — успішно (64 PNG + `drawables.xml`, синхронно в `garmin/resources/drawables/` і `public/nixie/garmin/drawables/`).
- `npx tsx --test src/nixie/spec.test.ts` — пройдено після правок v1.16.
- `bash garmin/build.sh` та simulator-збірка `fenix9pro47mm_sim` потребують запуску локально на macOS із Connect IQ SDK (у контейнері `monkeyc` відсутній).