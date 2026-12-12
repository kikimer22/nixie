# План розробки Garmin Watch Face (T2) — Nixie Pro

**Версія:** 1.1 · **Дата:** 7 грудня 2026 · **Ціль:** Garmin fēnix® 9 Pro 47 мм AMOLED (`454×454`, Connect IQ SDK **9.3.0**)  
**Специфікація:** `nixie-pro-spec.md` v1.5 (§3.3, §3.4, §4, §6, §7) · канон чисел: `nixie-pro/tools/spec.py`

**Еталон вигляду (не відтворювати «на око»):** `build/previews/garmin_XL_amber.png`, `garmin_L_amber.png`. AOD — `garmin_AOD_amber.png` після штриха 4 px. iOS medium не входить у T2, але композитинг труб той самий.

---

## 0. Заморожені константи runtime

| | **XL** (немає слотів 1–4) | **L** (є хоча б один слот) |
| :--- | :--- | :--- |
| Труба | 90 × 178 | 84 × 166 |
| Проміжки | пари 5, colon 22 | пари 4, colon 20 |
| Буфер | **392 × 178** | **364 × 166** (не 338×154) |
| Позиція блоку | `x = 31..423`, `y = 138..316` | `x = 45..409`, `y = 144..310` |
| X труб | 31, 126, 238, 333 | 45, 133, 241, 329 |
| Colon X | 216..238 | 217..237 |
| AOD | завжди XL, штрих 4 px, зсув `(±3, ±3)` | — |

Порядок шарів труби (як у `preview.py`): `shell_back` → `glow` (`lamp`) → `digit` (`mix(lamp, white, 0.45)`) → `shell_front`. Colon **поза** буфером.

Два набори `shell_*_xl` / `shell_*_l` уже в `garmin/resources`. **Заборонено** `:transform` для масштабу XL→L.

---

## 1. Фази розробки (без циклів)

| ID | Що робимо | Артефакти | Готово, коли | Залежить від |
| :--- | :--- | :--- | :--- | :--- |
| **P0 (Gate G1)** | Каркас, ID `fenix9pro` 47 мм у SDK 9.3.0, міні-прототип: `drawBitmap2(:tintColor)` **без** `:transform`, `BufferedBitmapReference` + `isCached()`, RAM peak, AOD 4 px у Heat Map. `dither565` лише якщо бандинг скла | `manifest.xml`, `monkey.jungle`, `NixieApp.mc`, `GateG1View.mc` | Закрито **R1, R2**; **R3 уже закритий** (два PNG). Зафіксовано пік RAM та enum complications | T1 (A8) |
| **P1** | Циферблат **XL**: `NixieCompositor` (буфер `392×178`, перекомпонування лише хвилина/колір/витіснення), 12/24h, ведучий нуль, colon поза буфером (1 Гц у high-power), 6 пресетів, **AOD 4 px** + зсув `(±3,±3)` + colon `4×4`, **wake 300–400 мс**, **sleep 1–2 кадри** | `NixieCompositor.mc`, `NixieView.mc`, `NixieSettings.mc` | `HH:MM` XL без обрізань; 0 burn-in; 1 recompose/хв; переходи відчутні | P0 |
| **P2** | Дата Off / Above / Below: `Gregorian.info(..., FORMAT_MEDIUM)` + `Utf8Util.toUpper()` + fallback `SUN..SAT`; active + AOD; конфлікт зі слотами 1–2 | `Utf8Util.mc`, початок `WidgetRenderer.mc` | Дата укр./англ./європ. без накладань | P1 |
| **P3** | DataService + слоти 1–2: підписка Complications у `getInitialView()`, фолбеки System / ActivityMonitor / Gregorian, авто **XL ↔ L** (`392×178` ↔ **`364×166`**), кільце `r=26` pen 4, guard `progress > 0.01`, іконка 24×24 (`lamp`), значення `mix(lamp, white, 0.25)` | `DataService.mc`, `WidgetRenderer.mc` | Автоперехід; кільця й HR/°C/Date не обрізаються | P2 |
| **P4** | Слоти 3–4: ліва `240°→120°` clockwise, права `300°→60°` counter-clockwise, `r=213`, трек `mix(lamp, black, 0.16)`, **ореол pen=11** (апроксимація Gaussian з прев’ю, не копія bloom), дуга pen=5 `mix(lamp, white, 0.25)`, `fillCircle` торці, ризки 0/50/100%, значення `(136,344)/(318,344)`, іконки `(136,376)/(318,376)` | `WidgetRenderer.mc` | Зазори спеки §4.3 | P3 |
| **P5** | `settings.xml` + `properties.xml`, `WatchUi.Menu2`, `onPress` 56×56 → `Complications.exitTo` у try/catch, `return false` поза слотами | `NixieSettingsMenu.mc`, `NixieDelegate.mc`, `resources/settings/` | Налаштування без рестарту; glance на живому fēnix 9 Pro | P4 |
| **P6** | Memory Profiler ≤ 80% ліміту, Watch Face Profiler, Heat Map + 24h sim, side-load, AOD на руці, батарея ≤ +2 в.п. | `.prg` / `.iq`, звіт §7 | Критерії §7.2–9 зелені | P5 |

**Граф:** `P0 (G1) → P1 → P2 → P3 → P4 → P5 → P6`. A9 (T1) паралельно з P0/P1, без зміни геометрії труб.

---

## 2. Архітектура файлів

```text
garmin/
├── manifest.xml                 # iq:watchface, minApiLevel="5.0.0", ComplicationSubscriber, fenix9pro 47mm
├── monkey.jungle                # project.typecheck = 3; resources з T1
├── resources/                   # T1/export_garmin.py — не редагувати drawables/fonts вручну
│   ├── drawables/drawables.xml  # packingFormat="png", без <palette>
│   ├── fonts/nixie_22.fnt/.png
│   ├── settings/properties.xml
│   └── settings/settings.xml
└── source/
    ├── NixieApp.mc
    ├── NixieView.mc             # onUpdate, onEnterSleep, onExitSleep, wake Timer, drawAod
    ├── NixieCompositor.mc       # BufferedBitmap, isCached, drawBitmap2 tint+alpha
    ├── DataService.mc
    ├── WidgetRenderer.mc
    ├── NixieDelegate.mc
    ├── NixieSettings.mc
    ├── NixieSettingsMenu.mc
    └── Utf8Util.mc
```

P0 може жити в `GateG1View.mc` і видаляється після P1.

---

## 3. P1 — compositor, AOD, анімація

### 3.1 Буфер

- Непрозорий `createBufferedBitmap` без `:palette`, заливка `#000000`.
- XL `392×178`, L `364×166`. При зміні tier — знищити `_bufRef` і зібрати заново.
- `isCached() == false` ⇒ `_dirty = true`. `OutOfGraphicsMemoryException` ⇒ `compose(dc)` напряму.
- У буфері тільки 4 труби. Colon, дата, слоти, AOD — на екранний `dc`.

### 3.2 Tint

```monkeyc
dc.drawBitmap2(x, y, bmp, { :tintColor => color, :alpha => alpha });
```

Ніколи не комбінувати з `:transform`. Alpha використовується лише під час wake/sleep.

### 3.3 AOD

- Ресурси `aod_digit_0..9` (XL, штрих 4 px).
- Колір `mix(lamp, black, 0.30)`.
- Offset: парна хвилина `(-3,-3)`, непарна `(3,3)` — і цифри, і colon, і дата.
- Colon: два `fillRectangle` 4×4 у `AOD_COLON_YS` (208, 244) плюс offset.

### 3.4 Wake (обов’язково плавно)

`onExitSleep`: `_sleeping = false`, `_wakeFrame = 0`, стартувати `Timer.Timer` ~50 мс.

Кадри (8 × 50 мс ≈ 400 мс):

| Кадр | Що видно |
| :--- | :--- |
| 0–1 | `aod_digit` + colon, без shell |
| 2–3 | `shell_back/front` alpha 80→180, digit ще AOD |
| 4–5 | активний digit без glow, shell 255 |
| 6–7 | glow alpha 120→255, hot digit |

Після кадру 7: `timer.stop()`, `_wakeFrame = -1`, звичайний `onUpdate` 1 Гц / хвилина.

### 3.5 Sleep (best-effort)

`onEnterSleep`: `_sleeping = true`, `_sleepFrame = 0`, `requestUpdate()`. **Не** стартувати довгий Timer у low-power.

| Кадр | Що видно |
| :--- | :--- |
| 0 | труби без glow, digit `mix(lamp, black, 0.45)`, shell як є або alpha ~160 |
| 1+ | стандартний AOD §3.3 |

Якщо система дала лише один `onUpdate` — малювати одразу AOD (краще тонкий контур, ніж застряглий bright кадр).

---

## 4. Слоти (P3–P4) — апроксимація прев’ю

`preview.py` малює Gaussian bloom на дугах. На годиннику цього немає.

Дозволена апроксимація (спека §4.3):

1. Трек: `penWidth` кольору `mix(lamp, black, 0.16)`.
2. Ореол: `penWidth + 6` кольору `mix(lamp, black, 0.25)` під активною дугою.
3. Активна лінія: `penWidth` = 4 (кільця) або 5 (дуги), `mix(lamp, white, 0.25)`.
4. Торці: `fillCircle(r = penWidth/2)`.
5. Guard: `drawArc` / caps лише якщо `progress > 0.01`.

Не порівнювати піксель-в-піксель з `garmin_L_amber.png` по glow дуг — лише геометрія, товщини й колір лампи.

---

## 5. Налаштування (P5)

Властивості (дефолт жирний): `lampColor` **amber**, `widgetAccent` match-lamp, `timeFormat` **system**, `leadingZero` **false**, `colonBlink` **false**, `dateMode` **off**, `slot1..4` **off**.

Валідація: date Above лише якщо slot1 off; Below лише якщо slot2 off; слоти 3–4 — лише метрики 0–100%.

---

## 6. Ризики T2

| ID | Ризик | Мітигація |
| :--- | :--- | :--- |
| R1 | `:tintColor` + palette | Уже PNG без palette |
| R2 | RAM буфер + 2 набори shell | P0 вимір; вивантажувати L або XL bitmaps за tier |
| R4 | AOD 4 px > старий ліміт 4% | Новий ліміт 6%; Heat Map обов’язковий |
| R-anim | Sleep без кадрів | Контракт best-effort; не блокувати P1 якщо fade = 1 кадр |
| R-glow | Дуги блідші за прев’ю | Прийнято; не ганяти Gaussian на DC |

---

## 7. Критерій старту коду

- [x] T1 `verify.py` зелений, два `shell` набори в resources
- [x] spec v1.5: AOD 4 px, буфер L 364×166, §4.6.1
- [ ] P0: порожній watch face компілюється під fenix 9 Pro 47 мм у SDK 9.3.0
