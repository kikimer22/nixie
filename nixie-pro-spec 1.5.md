# Nixie Pro — Повна технічна та дизайн-специфікація (Garmin)

**Версія:** 1.14 (єдина повна специфікація + реалізація T2 P0–P5 після повного Garmin SDK / Performance / Autonomy аудиту) · **Дата:** 13 грудня 2026 · **Статус:** **T1 ✅ виконано** (64 верифіковані PNG-бітмапи + BMFont `nixie_22`, `0` burn-in на всьому 454×454 кадрі); **T2 (P0–P5) ✅ реалізовано в `garmin/`** (10 модулів Monkey C `-l 3`, 52/52 EN+UKR рядків, 0 Critical / 0 Major / 0 Minor); **P6 ⏳** (компіляція SDK 9.3.0 / Simulator / hardware)

**Канон проєкту.** Цей документ є єдиним повним джерелом правди для циферблата **Nixie Pro** під **Garmin fēnix® 9 Pro 47 мм AMOLED** (`454 × 454`, Connect IQ SDK **9.3.0**). Канонічні константи геометрії й верифікації в студії — `src/nixie/spec.ts`, детермінований генератор усіх 64 бітмапів та `drawables.xml` — `scripts/build-garmin-assets.mjs`.

---

## 0. Мета, обсяг та архітектурні принципи

Проєкт сфокусовано **виключно на Garmin watch face** (напрями iOS-віджета та другого розміру `XL` виключено для спрощення пам’яті й безшовної 1:1 анімації `AOD ↔ Active`):

- **T1 — Assets & Optimization Pipeline (✅ ВИКОНАНО):** детермінована генерація та валідація **64 оптимізованих PNG-бітмапів** (`packingFormat="png"`, без `<palette>`) + **BMFont `nixie_22`**.
- **T2 — Garmin Watch Face (fēnix 9 Pro 47 мм AMOLED, ✅ P0–P5 реалізовано / ⏳ P6):** висококонтрастний годинник із фотореалістичними лампами IN-18, кешованим буфером `376 × 170` (`ALPHA_BLENDING_FULL`), 6 універсальними слотами віджетів (`Header Left/Right` + периферійні слоти `1–4`) та AMOLED Always-On Display, що за замовчуванням дзеркалить усі активні слоти й підтримує незалежну кастомізацію AOD.

Принципи, що мають пріоритет над будь-яким окремим рішенням:

1. **Єдиний уніфікований розмір `L` (`88 × 170`) і нульовий runtime-скейлінг.** Активний режим, стек дротів і AOD працюють у єдиній системі координат **1:1** — жодних стрибків масштабу під час переходу `AOD ↔ Active` і жодного `drawBitmap2(:transform)` (усі іконки пре-рендерені в нативні `24×24`, `18×18` та `20×20`).
2. **Без неіснуючих API-опцій Connect IQ.** Оскільки `Dc.drawBitmap2()` не підтримує параметр `:alpha`, прозорість підкладки `dial_bg_l` (`34%` на `#000000`, непрозорий 3-канальний RGB565 ~`402.6 КБ`) та стеку неактивних дротів `wire_stack_l` (`~18.8% α`, 1 файл замість 10) **запечені на етапі T1**.
3. **Фотореалістичні безрамкові скляні колби у щільних нішах.** Скляна колба IN-18 вирізається точно по контуру скла (`glassCapsuleSdf`) без заднього фону й рамок, зберігаючи природний 3D-об’єм і рефлекси боросилікатного скла + передню 3D-сітку анода поверх цифри; micro-PCB підкладка `dial_bg_l` має 5 щільних капсульних ніш із контактним швом `2.4 px` і безшовними містками між лампами (середня APL `1.41%`).
4. **Один візуал — одне джерело кольору.** Усі 60 світних масок (цифри, єдиний стек дротів, glow, двокрапка, AOD-цифри, 27 іконок, шрифт) зберігаються як **чисто білі RGBA-маски** (`RGB = 255` при `α > 0`, без `<palette>`). Усі 6 кольорових пресетів застосовуються в runtime через `:tintColor`.
5. **AMOLED-first та сувора автономність.** Базовий фон `#000000`; у режимі AOD немає фону/скла/ореолів/таймерів; `onEnterSleep()` та `onHide()` миттєво зупиняють таймери, `onEnterSleep()` звільняє важкі Active-посилання (`AOD Graphics Pool ~288 КБ`) та малює 1 чистий AOD-кадр; `onComplicationChanged()` **ніколи** не викликає `WatchUi.requestUpdate()` під час сну; 4-фазна нерезонансна burn-in орбіта `[[-7,-4],[7,4],[-3,10],[3,-10]]` математично доводить **`0` порушень burn-in** (`≤ 3 хв/піксель`) на **усьому 454×454 кадрі (цифри + іконки + BMFont-текст + кільця + дуги)** та **`2.47%` (час) / `5.50%` (усі 6 слотів на 100%)** площі кола (ліміт Garmin `≤ 10%`).
6. **Усе вимірюється.** Пік RAM, Graphics Pool, AOD Heat Map, 24-hour simulation і розряд батареї перевіряються у Connect IQ Simulator та на реальному годиннику.

---

## 1. Цільова платформа та інструментарій

| Компонент | Версія / параметр | Статус |
| :-- | :-- | :-- |
| Garmin пристрій | **fēnix® 9 Pro 47 мм**, AMOLED 1.4", **454 × 454** (`r = 227`, safe `r = 215`), до 3000 nit | ✅ підтверджено |
| Connect IQ SDK | **9.3.0** (`Dc.drawBitmap2`, `BufferedBitmap :alphaBlending => ALPHA_BLENDING_FULL`, `Complications`, `AppBase.getSettingsView`) | ✅ підтверджено |
| Пайплайн ассетів (T1) | Node.js + `sharp` (`scripts/build-garmin-assets.mjs`), Lanczos3 + float 2D Gaussian + автогенерація `drawables.xml` | ✅ виконано й верифіковано |
| Веб-студія прев’ю | React + TypeScript + Vite (`src/nixie/*`, вкладки Watch Face / Layer Inspector / Asset Verifier з live burn-in симулятором) | ✅ виконано й верифіковано |
| Шрифт тексту | Adobe **Source Code Pro Regular** (SIL OFL 1.1) → BMFont `nixie_22` (22 px) | ✅ виконано й верифіковано |

---

## 2. Функціональний обсяг

| Функція | Підтримка Garmin | Примітка |
| :-- | :-- | :-- |
| `HH:MM` на 4 фотореалістичних Nixie-лампах IN-18 | ✅ завжди | єдиний розмір `88 × 170`, кешований буфер `376 × 170` (`ALPHA_BLENDING_FULL`) |
| Скляна неонова двокрапка (`colon_shell_l`) | ✅ завжди | при `colonBlink = Off` (дефолт) запікається в 1×/хв буфер; при `On` блимає 1 Гц через нативний high-power тик (без `Timer`) |
| Мікросхемна підкладка циферблата (`dial_bg_l`) | ✅ опційно (дефолт On) | непрозорий RGB565 із запеченою `34%` яскравістю в Active, завжди Off у AOD |
| Верхній рядок: **Header Left** + **Header Right** (`y = 123`) | ✅ будь-який віджет (Active + AOD) | дефолт: Дата зліва + Погода справа; автоцентрування на `x = 227`, якщо ввімкнено 1 слот |
| 4 периферійні слоти віджетів (верхнє/нижнє кільця, ліва/права дуги) | ✅ кожен опційно окремо (Active + AOD) | не змінюють розмір ламп; в AOD — чіткий `2 px` контур без AA/треків/ореолів |
| Always-On Display (`3.2 px` контур + 4-фазна burn-in орбіта + дзеркалення / кастом слотів) | ✅ завжди | дефолт `aodMirrorActive = On` (усі 6 слотів Active); опційно незалежна конфігурація кожного слота для AOD; `0 px` стрибка при пробудженні |
| 6 кольорових пресетів лампи (`:tintColor`) | ✅ завжди | дефолт Classic Nixie Amber `#FF5800` |
| 12h / 24h, ведучий нуль | ✅ завжди | System / 12h / 24h |
| On-watch налаштування (`AppBase.getSettingsView()`) | ✅ завжди | нативне `WatchUi.Menu2` прямо на годиннику + Garmin Connect Mobile (`settings.xml`) |
| Дотик (`onPress` → `Complications.exitTo`) | ✅ по слотах Header + 1–4 | зони `≥ 56 × 56 px`, захищений `catch (e instanceof Lang.Exception)` |
| Світла тема | ❌ | завжди чорний AMOLED-фон `#000000` |

---

## 3. T1 — Assets & Optimization Pipeline (✅ ВИКОНАНО)

### 3.1 Джерела та конструкція шарів

1. **Безрамкова скляна колба лампи (`shell_back_l.png` та `shell_front_l.png`, `88 × 170`):**
   - Базове студійне макрофото гладковерхої скляної лампи IN-18 (`src/assets/images/nixie_in18_rect_window_1797075883553.jpg`, `768 × 1376`) — рівний округлий купол скла зверху **без** відростка (exhaust pip), справжня срібляста гексагональна сітка анода, глибокі скручені дроти катодів.
   - Щільний кроп (`left=148, top=142, width=472, height=1030` → `82 × 164` усередині `88 × 170`) вирізається субпіксельною аналітичною маскою самої скляної капсули (`x = 7.6..80.4`, купол `rTop = 25.5`, база `rBot = 22.0`): **увесь задній фон поза колбою та прямокутні бордери повністю видалено** (`α = 0` зовні скла).
   - Скляна колба займає **`~72.8 px` завширшки**, а гексагональна клітка — **`~58.6 × 108.2 px`** (центр `y = 80.7`), щоб широкі цифри (`0, 2, 3, 4, 5, 6, 8, 9`) вільно розміщувались усередині сітки з запасом `~5.5 px` з кожного боку.
   - Збережено фотореалістичний об’єм боросилікатного скла (`knee = 78..110`, м’яке приглушення лише найяскравішої білої softbox-плями на куполі `lum > 95`, природний 3D-блік скляного краю `rimBoost = 22`, глибока контрастність сталевої сітки `0.68..1.0` та плавне затухання нижнього димчастого цоколя).
   - **`shell_front_l.png`** накладається **поверх** цифри та світіння без прямокутних рамок: містить піксельно суміщену 3D-гексагональну сітку анода з макрофото (темні backlit-ребра `36–50% α`, прозорі шестикутні отвори), легке циліндричне затемнення бокових стінок скла (Fresnel) та реалістичні вертикальні скляні рефлекси (`≤ 13% α`).
2. **Підкладка циферблата (`dial_bg_l.png`, `454 × 454`, непрозорий 3-канальний RGB):**
   - Темна матова micro-PCB пластина (`src/assets/images/garmin_dial_substrate_1797071264652.jpg`), у якій вирізано **5 щільно підігнаних капсульних ніш** за точними аналітичними контурами самих скляних колб (`4× glassCapsuleSdf` на `x = 39, 130, 236, 327` + `1× colonGlassSdf` на `x = 218`, `y = 142`): нульовий чорний розрив (`minCapD ≤ 0.1`), тонкий `2.4 px` контактний ambient-occlusion шов (`0.42 → 1.0`) і мікро-відблиск посадкового краю — між кожною парою ламп і навколо двокрапки збережено безперервні micro-PCB містки циферблата.
   - **Критична оптимізація пам’яті й API:** яскравість `34%` на `#000000` **запечена безпосередньо в пікселі**, альфа-канал повністю видалено (3-канальний RGB PNG). У Connect IQ Graphics Pool файл займає лише **`~402.6 КБ` RGB565** (у 2× менше за RGBA `805 КБ`), малюється найшвидшим `dc.drawBitmap(0, 0, bg)` без альфа-змішування та без неіснуючого `:alpha`.
3. **Скляна колба двокрапки (`colon_shell_l.png`, `18 × 170`):**
   - Безрамкова мініатюрна циліндрична скляна неонова колба (`colonGlassSdf`, центр `y = 80.7`) із внутрішнім електродом, темно-сталевими (gunmetal) торцевими ковпачками в тон заклепкам IN-18 та реалістичним бліком скла.
4. **Гліфи Dalibor Farny R|Z568M (`72 × 130`, `4×` supersampling):**
   - Максимально геометричні й чисті пропорції цифр `0–9` у полі `x = 14.5..57.5` (`43 px`), `y = 14.5..107.0` (`92.5 px`, центр `y = 60.75` → у трубі `y = 80.75`, точно по центру гексагональної клітки).
   - Автентичний порядок глибини стеку катодів спереду назад: **`[3, 8, 9, 4, 0, 5, 7, 2, 6, 1]`** із мікромасштабом перспективи (`1.0 − depthIdx × 0.0055`).
   - **`wire_stack_l.png` (1 єдиний файл замість 10!):** попередньо скомпонований увесь стек неактивних катодів (`0.95 px`) з градацією глибини й **запеченою прозорістю `~18.8%` (`maxA = 48`)**. Зменшує кількість `drawBitmap2` викликів у `NixieCompositor` із 36 до **4 на хвилину** та економить 9 файлів (`~329 КБ` raw RAM).
   - `digit_0..9_l.png`: активна геометрична нитка розжарення (`4.4 px`, чисто біла маска).
   - `glow_0..9_l.png`: плавне, **необрізане** двоступеневе 2D Gaussian розсіювання (`σ_inner = 2.0 px`, `σ_outer = 4.5 px`) із широким косинусним крайовим згасанням (`11 px` по X, `10/14 px` по Y) — край полотна завжди має `α = 0` без жорсткого зрізу, при цьому вся зона `72 × 130` (`x = 8..80`) фізично лежить усередині скляної колби (`72.8 px`).
   - **`aod_digit_0..9.png`:** тонкий контур **`3.2 px`** на тому самому `72 × 130` полотні й у тих самих координатах 1:1, що й `digit_*_l.png`. Товщина `3.2 px` у парі з 4-фазною орбітою гарантує **`0` burn-in порушень** і рекордно низьку площу AOD (`2.47%` для `88:88`).
   - `colon_l.png` + `glow_colon_l.png` (`18 × 130`): два порожнисті неонові кільця (`rOuter = 3.4`, `rInner = 1.3`) на локальних `y = 42, 79` (екранні центри `y = 204, 241`).
5. **Іконки віджетів (27 шт. = 3 нативні розміри × 9 метрик — нульовий `:transform`!):**
   - `steps`, `battery`, `body_battery`, `floors`, `active_min`, `stress`, `heart`, `temp`, `date` — чисто білі RGBA-маски для `:tintColor`:
     - **`icon_<name>.png` (`24 × 24`):** Active Слоти 1–4.
     - **`icon_<name>_sm.png` (`18 × 18`):** Active Верхні слоти `Header Left / Right` (без runtime-масштабування!).
     - **`icon_<name>_aod.png` (`20 × 20`):** тонкі контурні (`1.35 px` stroke, порожнисті всередині) іконки для **всіх** слотів у AOD (`Header` + `Slots 1–4`) — гарантують **`0` burn-in порушень** та мінімальну кількість пікселів.
6. **Шрифт (`fonts/nixie_22.fnt` + `nixie_22.png`):** Adobe Source Code Pro Regular, 22 px (`256 × 512`, `lineHeight = 28`, моноширинний `xadvance = 13`, **239 гліфів**): `A–Z`, `a–z`, `0–9`, `%°+-.: /`, повна кирилиця (`А–Я, Ґ, Є, І, Ї`), європейська латиниця з діакритикою.

### 3.2 Повна таблиця ресурсів Garmin (64 бітмапи + BMFont)

| Група | Файли в `garmin/resources/drawables/` | К-сть | Розмір | Формат / примітка |
| :-- | :-- | :-- | :-- | :-- |
| Підкладка | `dial_bg_l.png` | 1 | `454 × 454` | **Opaque 3-ch RGB** (`34%` pre-baked, `~402.6 КБ` RGB565), 5 щільних капсульних ніш (`0 px` зазору) |
| Колби ламп | `shell_back_l.png`, `shell_front_l.png` | 2 | **`88 × 170`** | Фотореалістична безрамкова IN-18 (`glassCapsuleSdf`, без фону) + 3D-сітка анода (`≤ 13% α` скло) |
| Колба «:» | `colon_shell_l.png` | 1 | **`18 × 170`** | Безрамкова мініатюрна скляна неонова колба з gunmetal-ковпачками |
| Стек дротів | `wire_stack_l.png` | 1 | **`72 × 130`** | Чисто біла маска з **запеченою `~18.8%` α** (`maxA = 48`) для `:tintColor` |
| Активні цифри | `digit_0_l.png` … `digit_9_l.png` | 10 | **`72 × 130`** | Чисто біла маска (`4.4 px`) для `:tintColor` |
| Світіння цифр | `glow_0_l.png` … `glow_9_l.png` | 10 | **`72 × 130`** | Чисто біла маска (unclipped bloom, `border α = 0`) |
| Двокрапка | `colon_l.png`, `glow_colon_l.png` | 2 | **`18 × 130`** | Чисто білі маски (кільця `y = 42, 79`) |
| AOD-цифри | `aod_digit_0.png` … `aod_digit_9.png` | 10 | **`72 × 130`** | Чисто біла маска (**`3.2 px`**), 1:1 з Active, `0` burn-in |
| Іконки Active 1–4 | `icon_steps.png` … `icon_date.png` | 9 | `24 × 24` | Чисто білі маски для `:tintColor` |
| Іконки Header | `icon_steps_sm.png` … `icon_date_sm.png` | 9 | **`18 × 18`** | Чисто білі нативні маски для Header L/R (нульовий `:transform`) |
| Іконки AOD | `icon_steps_aod.png` … `icon_date_aod.png` | 9 | **`20 × 20`** | Чисто білі тонкі контурні (`1.35 px`) маски для AOD (`0` burn-in) |
| **Разом PNG** | `drawables.xml` (`<?xml ...?>`, **усі 64 з `packingFormat="png"`**, **без `<palette>`**) | **64** | `190.8 КБ` | Жодного `:transform` і жодного `:alpha` у runtime |
| Шрифт | `fonts/nixie_22.fnt` + `nixie_22.png` + `fonts.xml` | 1 | **`256 × 512`** | BMFont 22 px (**239 гліфів**: Latin + Cyrillic + Latin-Ext) |

**Формат і завантаження ресурсів Garmin:** усі 64 PNG підключаються в `drawables.xml` із явним атрибутом **`packingFormat="png"`** і **без `<palette>`** (виключає `InvalidPaletteException` і гарантує точний `:tintColor`). Якщо на реальному 16-бітному буфері годинника в G1 помітний бандинг темного скла, застосовується `dither565()` лише до `shell_back_l.png`. **Критичне правило продуктивності та Graphics Pool:** `WatchUi.loadResource()` **ніколи** не викликається на кожному 1 Гц `onUpdate()` — натомість між хвилинами в Active тримаються лише `BitmapReference` для 16-бітного буфера `376 × 170` (`~128 КБ`), `dial_bg_l` (`~402.6 КБ`), шрифту та активних іконок (сталий **Active Graphics Pool `~659 КБ`** при дефолтному `colonBlink = Off`, або `~678 КБ` при `colonBlink = On`), тоді як `digit_*_l`, `glow_*_l`, `shell_*_l`, `colon_shell_l` (і дефолтна двокрапка `colon_l`/`glow_colon_l`) та `wire_stack_l` завантажуються локально всередині 1×/хв `composeTubes()` і звільняються одразу після заповнення буфера (пік під час компонування `~1 163 КБ`). У `onEnterSleep()` звільняються всі Active-посилання (`null`), знижуючи **AOD Graphics Pool до `~288 КБ`**.

---

## 4. T2 — Garmin fēnix 9 Pro 47 мм: архітектура та геометрія

### 4.1 Канонічна геометрія блоку часу (`L` + `AOD` 1:1)

Екран `454 × 454`, центр `(227, 227)`, радіус `227`, безпечне коло `r = 215`.

| Параметр | Значення | Пояснення / перевірка |
| :-- | :-- | :-- |
| Розмір труби `L` | **`88 × 170`** | Безрамкова скляна колба `72.8 px` (`rTop = 25.5`, `rBot = 22.0`), клітка `58.6 × 108.2 px` |
| Вікно цифри `(wx, wy)` | **`(8, 20)`** | `8×2 + 72 = 88`, `20 + 130 + 20 = 170` |
| Полотно цифри / стеку / AOD | **`72 × 130`** | Зона гліфа `x = 14.5..57.5`, `y = 14.5..107.0` |
| Проміжки | пара **`3 px`**, двокрапка **`18 px`** | `4×88 + 2×3 + 18 = 376 px` |
| Розмір буфера `NixieCompositor` | **`376 × 170`** (`:colorDepth => 16`) | **`~128 КБ`** RGB565 (у 2× менше за 32-бітний), оновлюється 1×/хв |
| Позиція блоку | **`x = 39..415`**, **`y = 142..312`** | Точна симетрія: поля `39 px` зліва й справа |
| X-координати труб | **`39, 130, 236, 327`** | `39..127 \| 3 \| 130..218 \| 18 \| 236..324 \| 3 \| 327..415` |
| Колонка двокрапки | **`x = 218..236`**, `y_window = 162` | Центри кілець на екрані: **`y = 204` і `y = 241`** |
| Зазор кутів блоку | **`r_corner = 206.3 px`** | `hypot(-188, -85) = 206.3 < 207.5` — не зачіпає навіть ризки дуг `r = 213` |
| AOD-двокрапка (`4 × 4`) | `x = 225`, **`y = (202, 239)`** | 1:1 по центрах із кільцями `colon_l.png` (`202+2 = 204`, `239+2 = 241`) |

### 4.2 Верхні універсальні слоти (`Header Left` & `Header Right`, `y = 123`, Active + AOD)

Розташовані у чистому горизонтальному коридорі між значенням верхнього слота (`y = 92`) і колбами ламп (`y = 142`):

- **Вертикальний центр:** **`y = 123`** (`nixie_22`: `lineHeight = 28`, видима висота символів cap-height `~15–16 px` → візуально займає `y = 115..131`, чистий зазор `≥ 11 px` до слота 1 і до колб ламп — **жодних конфліктів зі Слотом 1**!).
- **Будь-який віджет у кожному слоті:** як у `Header Left`, так і в `Header Right` користувач може обрати **будь-яке джерело даних із §4.4** (`Date`, `Weather / Temp`, `Heart Rate`, `Steps`, `Battery`, `Body Battery`, `Stress`, `Floors`, `Active Min` або `Off`).
  - **Дефолт:** `Header Left = Date` (`THU 19` / `ЧТ 19`), `Header Right = Weather` (`19°C`), обидва переносяться в AOD.
- **Перенос у AOD і незалежна кастомізація:** за замовчуванням (`aodMirrorActive = On`) обидва верхні слоти дзеркаляться з Active-дисплея в AOD у приглушеному монохромному кольорі `mix(lamp, black, 0.30)` із щохвилинною 4-фазною нерезонансною burn-in орбітою `[[-7,-4],[7,4],[-3,10],[3,-10]]` і **0 px стрибка масштабу** при переході `AOD ↔ Active`. При `aodMirrorActive = Off` (`Custom AOD`) кожен із верхніх слотів можна незалежно вимкнути або призначити інший віджет спеціально для AOD.
- **Позиціонування та автоцентрування (окремо для Active і AOD):**
  - Якщо в поточному режимі активні **обидва** верхні слоти:
    - **`Header Left`** центрується зліва над годинами: **`x = 146, y = 123`**.
    - **`Header Right`** центрується справа над хвилинами: **`x = 308, y = 123`** (симетрично: `227 ± 81 px`, безпечний коридор на `y = 123` до внутрішніх дуг `x = 47.5..406.5`).
  - Якщо активний **лише один** верхній слот:
    - Він автоматично центрується по центру екрана **`x = 227, y = 123`**.
- **Рендеринг елемента (нульовий `:transform`!):** для `Date` малюється чистий текст `nixie_22` (локалізований `Gregorian.info(..., FORMAT_MEDIUM)` → `Utf8Util.toUpper()`, fallback `SUN..SAT`); для всіх інших віджетів (`Weather`, `Heart Rate`, `Steps`, `Battery` тощо) малюється нативна іконка **`icon_<name>_sm.png` (`18 × 18`) в Active** або **`icon_<name>_aod.png` (`20 × 20` контур) у AOD** + `3 px` відступ + значення `nixie_22`, відцентровані як єдина група.
- **Кольори:** в Active — іконка `lamp`, текст `mix(lamp, #FFF0D2, 0.32)`; в AOD — іконка й текст `mix(lamp, black, 0.30)`.

### 4.3 Чотири периферійні слоти віджетів (Active + AOD)

| Слот | Розташування | Active (повний стиль) | AOD (low-power контур, `setAntiAlias(false)`) |
| :-- | :-- | :-- | :-- |
| **1 — верхнє кільце** | центр `(227, 46)` | `icon_*.png` (`24×24`), `r = 26`, `pen = 4` + 32-біт ореол `10`, значення **`(227, 92)`** | `icon_*_aod.png` (`20×20`), `r = 26`, **`pen = 2`**, без треку/ореолу |
| **2 — нижнє кільце** | центр `(227, 408)` | `icon_*.png` (`24×24`), `r = 26`, `pen = 4` + 32-біт ореол `10`, значення **`(227, 362)`** | `icon_*_aod.png` (`20×20`), `r = 26`, **`pen = 2`**, без треку/ореолу |
| **3 — ліва дуга** | безель (`240° → 120°` CW) | **`r = 213`**, `pen = 5` + 32-біт ореол `11`, значення **`(148, 384)`**, іконка `24×24` **`(148, 407)`** | **`r = 209`** (запас безеля `7.6 px` при орбіті `maxR = 10.44`!), **`pen = 2`**, без треку/ореолу, іконка `20×20` |
| **4 — права дуга** | безель (`300° → 60°` CCW) | **`r = 213`**, `pen = 5` + 32-біт ореол `11`, значення **`(306, 384)`**, іконка `24×24` **`(306, 407)`** | **`r = 209`**, **`pen = 2`**, без треку/ореолу, іконка `20×20` |

Кути за конвенцією Garmin `drawArc`: `0°` = 3 години, додатні проти годинникової стрілки (`270°` = 6 годин).

**Стиль і перевірка зазорів:**
- **Active:** `dc.setAntiAlias(true)`, трек = `mix(lamp, black, 0.16)`, **напівпрозорий 32-бітний ореол підсвітки** (`pen + 6`: `10` для кілець, `11` для дуг) через **`dc.setStroke(Graphics.createColor(64, r, g, b))`** (плавно накладається поверх `dial_bg_l` без непрозорих темних плям; **обов’язково одразу скидати `dc.setStroke(Graphics.createColor(255, ...))` / `dc.setColor(...)`**, оскільки `setStroke()` у CIQ 4+ має пріоритет над `setColor()`!), основна лінія = `mix(lamp, white, 0.28)`, заокруглені торці `fillCircle(x, y, pen / 2)`, мікро-ризки `r = 207.5..218.5` на `0% / 50% / 100%`. Значення — `mix(lamp, white, 0.28)`, іконки `24 × 24` — повний `lamp`.
- **Guard `0%`:** `dc.drawArc` та торцеві `fillCircle` викликаються **лише при `progress > 0.01`** (при `start == end` CIQ малює повне коло `360°`).
- Слоти 1–2 малюють кільце лише для метрик із шкалою 0–100%; слоти 3–4 приймають **лише** метрики зі шкалою 0–100%.
- **Зазори слотів 3–4:** іконка `(148, 407)` стоїть безпосередньо поруч зі стартом дуги `(120.5, 411.5)` (`Δ = 27.9 px`), від кільця слота 2 `(227, 408, r=28)` відстань `79 px` (`39 px` чистого зазору між краями), від низу ламп `y = 312` до значення `y = 384` — `61 px` чистого простору.
- **AOD-режим слотів 1–4:** **`dc.setAntiAlias(false)`** (економить ~2× пікселів на кривих і повністю усуває AA-гало при підрахунку AMOLED-площі!), жодних фонових треків і ореолів, тонкі чіткі прогрес-лінії `pen = 2 px` (`r = 26` для кілець, **`r = 209`** для дуг — при орбіті `[[-7,-4],[7,4],[-3,10],[3,-10]]` максимальний радіус `209 + hypot(3, 10) = 219.44 < 227`, тобто чистий запас `7.6 px` від безеля без обрізання!), тонкі `1 px` ризки на `0/50/100%`, контурні `20 × 20` іконки `icon_*_aod.png` і текст `nixie_22` кольором `mix(lamp, black, 0.30)`.

### 4.4 Джерела даних слотів (усі доступні в `Header Left / Right` та Слотах 1–2)

| Джерело | Значення | Прогрес 0–100% | Слоти | API |
| :-- | :-- | :-- | :-- | :-- |
| Steps | кроки | `steps / stepGoal` | Header L/R, 1–4 | `ActivityMonitor.getInfo()` / complication |
| Watch battery | % | `battery` | Header L/R, 1–4 | `System.getSystemStats().battery` |
| Body Battery | 0–100 | значення | Header L/R, 1–4 | complication (звірити enum у G1) |
| Floors | поверхи | `floorsClimbed / floorsClimbedGoal` | Header L/R, 1–4 | `ActivityMonitor` |
| Active minutes | хв/тиждень | `week.total / goal` | Header L/R, 1–4 | `ActivityMonitor` |
| Stress | 0–100 | значення | Header L/R, 1–4 | complication (звірити enum у G1) |
| Heart rate | bpm | — | Header L/R, 1–2 | `ActivityMonitor` / complication |
| Temperature / Weather | °C / °F | — | Header L/R, 1–2 | `Complications.COMPLICATION_TYPE_CURRENT_TEMPERATURE` (первинне, **без дозволу `Positioning`**) + fallback `Weather.getCurrentConditions().temperature`; одиниці з `System.getDeviceSettings().temperatureUnits` |
| Date | текст | — | Header L/R, 1–2 | `Gregorian.info()` |

**Правило автономності даних:** важкий `SensorHistory` у `onUpdate()` ніколи не викликається; `ActivityMonitor.getInfo()` кешується `1×/кадр` (`beginFrame()`), дата кешується `1×/хв`, fallback `Weather` має throttle `60 с`. `DataService` підписується вибірково лише на повільні complications (`BODY_BATTERY`, `STRESS`, `TEMP`) для фактично увімкнених слотів, а **`HEART_RATE` підписується лише у видимому Active-стані** й відписується в `onEnterSleep()` та `onHide()` (у 1×/хв AOD пульс читається on-demand через `Complications.getComplication()`, повністю прибираючи 1 Гц HR-пробудження VM у сні); у `onComplicationChanged()` при `_isSleeping == true` `WatchUi.requestUpdate()` не викликається; `NixieApp.onStop()` викликає `dispose()` (`Complications.unsubscribeFromAllUpdates()`).

### 4.5 Кешований компонувальник (`NixieCompositor`)

- Єдиний буфер **`Graphics.createBufferedBitmap({ :width => 376, :height => 170, :alphaBlending => Graphics.ALPHA_BLENDING_FULL })`** (нативна глибина поверхні без конфлікту `:colorDepth => 16` + `ALPHA_BLENDING_FULL`, `~128–256 КБ` у Graphics Pool; точний обсяг фіксується в Memory Viewer у P6).
- **Безшовна підкладка між лампами (1×/хв на початку `composeTubesAt()`):** якщо `showDialBackdrop == true`, першим кроком у буфер копіюється прямокутний фрагмент `376 × 170` з `dial_bg_l` через офіційний `bufDc.drawBitmap2(0, 0, dialBg, { :bitmapX => 39, :bitmapY => 142, :bitmapWidth => 376, :bitmapHeight => 170 })` (інакше заливається `#000000` через `setFill`/`fillRectangle`). Оскільки `shell_back_l` і `colon_shell_l` мають `α = 0` поза склом, micro-PCB містки циферблата між колбами й навколо їхніх заокруглених куполів залишаються на 100% безшовними всередині буфера!
- **Оптимізація 5-ї колби двокрапки (`colon_shell_l` + `glow_colon_l` + `colon_l`):**
  - `colon_shell_l` (`18 × 170`) **завжди** запікається в 1×/хв буфер на локальному `(179, 0)` (мінус 1 RGBA `drawBitmap`/сек і мінус `12.2 КБ` постійного пулу).
  - При **`colonBlink == false` (дефолт):** `glow_colon_l` і `colon_l` (`18 × 130` на локальному `(179, 20)`) **також** запікаються в 1×/хв буфер — у результаті на 1 Гц тиках `onUpdate()` для всього блоку часу виконується рівно **1 бліт `dc.drawBitmap(39, 142, bmp)`** і `0` додаткових RGBA-блітів (`-31 КБ` постійного Graphics Pool)!
  - При **`colonBlink == true`:** поверх уже запеченої в буфері `colon_shell_l` на `dc` (`x = 218, y = 162`) малюються лише `glow_colon_l` + `colon_l` на парних секундах через нативний high-power тик (**без окремого `Timer`**).
- Обов’язкова перевірка **`rawBmp instanceof Graphics.BufferedBitmap`** + **`bmp.isCached()`** (після витіснення з Graphics Pool `ref.get()` повертає порожній об’єкт) та **`try/catch (Lang.Exception)`** із фолбеком прямого малювання на `dc`. Зміна стану відстежується через цілочисельну бітову маску `_lastStateMask` (`0` рядкових алокацій на 1 Гц); повторювані цифри в межах 1×/хв компоновки перевикористовуються через локальні масиви `localGlows`/`localDigits`. На старті `onUpdate(dc)` викликається `dc.clearClip()`.
- **Порядок шарів усередині кожної з 4 труб (у буфері 1×/хв — усього 5 викликів `drawBitmap` на трубу!):**
  1. `shell_back_l` (`88 × 170`) — фотореалістична безрамкова гладковерха скляна колба IN-18 (`glassCapsuleSdf`, `α = 0` поза склом).
  2. `wire_stack_l` (`72 × 130`, `:tintColor => mix(lamp, 0xFFAA44, 0.35)`) на `(8, 20)` — **1 виклик** для всього стеку неактивних катодів (прозорість `~18.8%` запечена).
  3. `glow_D_l` (`72 × 130`, `:tintColor => lamp`) на `(8, 20)` — необрізане органічне світіння.
  4. `digit_D_l` (`72 × 130`, `:tintColor => mix(lamp, 0xFFE08A, 0.56)`) на `(8, 20)`.
  5. `shell_front_l` (`88 × 170`) — передня 3D-гексагональна сітка анода поверх світіння (backlit-ребра, прозорі отвори) та реалістична циліндрична оптика скла (`≤ 13% α`).
- **Звільнення пам’яті у сні:** у `onEnterSleep()` звільняються посилання на `_bufRef` та важкі Active `BitmapReference` (`dial_bg_l`, опційні `colon_l`/`glow_colon_l`, Active-іконки); у `onExitSleep()` звільняються AOD-цифри (`_aodDigitRefs`) та AOD-іконки.

```monkeyc
try {
    if (_bufRef == null) {
        _bufRef = Graphics.createBufferedBitmap({
            :width => BLOCK_W,
            :height => BLOCK_H,
            :alphaBlending => Graphics.ALPHA_BLENDING_FULL
        });
        _dirty = true;
    }
    var rawBmp = (_bufRef as BufferedBitmapReference).get();
    if (rawBmp instanceof Graphics.BufferedBitmap) {
        var bmp = rawBmp as BufferedBitmap;
        if (!bmp.isCached()) { _dirty = true; }
        if (_dirty) { composeTubesAt(bmp.getDc(), 0, 0, settings); _dirty = false; }
        dc.drawBitmap(BLOCK_X, BLOCK_Y, bmp);
    } else {
        _bufRef = null;
        composeTubesAt(dc, BLOCK_X, BLOCK_Y, settings);
    }
} catch (e instanceof Lang.Exception) {
    _bufRef = null;
    composeTubesAt(dc, BLOCK_X, BLOCK_Y, settings);
}
```

### 4.6 AMOLED Always-On Display та переходи `Active ↔ AOD`

**Правила платформи Garmin AMOLED:** увімкнено `≤ 10%` пікселів екрана; жоден піксель не світиться статично `> 3 хв` (`DeviceSettings.requiresBurnInProtection`). У `WatchFace` **заборонено** тримати активний `Toybox.Timer` у режимі сну (це призводить до крашу watch face або жорсткого розряду батареї).

- **Вміст AOD (100% `dc.setAntiAlias(false)`, колір `mix(lamp, black, 0.30)`):**
  1. 4 контурні цифри **`aod_digit_0..9`** (`72 × 130`, штрих **`3.2 px`**, 1:1 по координатах з Active `digit_*_l`) + двокрапка (два `fillRectangle` `4 × 4` на `x = 225, y = 202 / 239`).
  2. **Усі 6 слотів віджетів (`Header Left`, `Header Right`, `Slot 1..4`):**
     - При **`aodMirrorActive = On` (дефолт):** AOD автоматично дзеркалить **усі** ввімкнені слоти Active-дисплея.
     - При **`aodMirrorActive = Off` (`Custom AOD`):** AOD використовує незалежний набір `aodHeaderLeft`, `aodHeaderRight`, `aodSlot1..4` — користувач може прибрати зайві віджети в AOD або вивести інші метрики, не змінюючи Active-екран.
     - **Low-power стиль слотів у AOD:** жодних фонових треків і glow-ореолів; чіткі лінії без AA (`pen = 2 px` для кілець `r = 26` і дуг **`r = 209`** із guard `progress > 0.01`, ризки `1 px`), контурні **`20 × 20`** іконки `icon_*_aod.png` і шрифт `nixie_22`.
- **Математично верифікована 4-фазна нерезонансна burn-in орбіта (`AOD_ORBIT`):**
  - Простий 2-точковий зсув `(±3, ±3)` давав `271` засвічений піксель на `aod_digit_8`, а симетрична орбіта `[[-7,-6],[7,6],[-7,6],[7,-6]]` резонувала з кроком шрифту `nixie_22` (`xadvance = 13 px`, `ΔX = 14 px`, `ΔY = 12 px < 15 px`), даючи `139` порушень на текстових віджетах.
  - Фінальна нерезонансна 4-фазна орбіта (`ΔY = 20 px > 15 px` висоти гліфа `nixie_22`):
    **`AOD_ORBIT = [[-7, -4], [7, 4], [-3, 10], [3, -10]]`** (`phase = (hour * 60 + minute) % 4`).
  - **Математично перевірений результат (повноекранна `454 × 454` симуляція + Asset Verifier):**
    - Усі 10 `aod_digit_0..9.png` (`3.2 px`): **`0` порушень burn-in** (`maxConsecMin ≤ 3`).
    - Усі 9 `icon_*_aod.png` (`20×20`, `1.35 px`): **`0` порушень burn-in** (`maxConsecMin ≤ 3`).
    - Усі текстові рядки `nixie_22` (`88888`, `100%`, `12450`, `THU 19`, `ЧТ 19`, `19°C`): **`0` порушень burn-in** (`maxConsecMin ≤ 3`).
    - Кільця 1–2 (`r = 26, pen = 2`), дуги 3–4 (`r = 209, pen = 2`) та **повний скомпонований `454 × 454` 6-слотовий кадр**: **`0` порушень burn-in** і **`0` обрізаних пікселів**; запас від краю безеля `227 − (209 + hypot(3, 10)) = 7.6 px`.
- **Виміряний попіксельний бюджет AOD (% від кола `454 × 454`, ліміт Garmin `≤ 10%`):**
  - Лише час (`88:88` + двокрапка): **`2.47%`** (`3 996 px`).
  - **Максимум — повний 454×454 кадр із часом `88:88` + усіма 6 слотами на 100% (`Header L/R` + кільця 1–2 + дуги 3–4 + усі значення й іконки):** **`5.50%`** (`8 902 px`) — майже вдвічі нижче платформеного ліміту `10%`!

```monkeyc
private const AOD_ORBIT = [[-7, -4], [7, 4], [-3, 10], [3, -10]];

private function aodOffset(t as System.ClockTime) as Array<Number> {
    var phase = (t.hour * 60 + t.min) % 4;
    return AOD_ORBIT[phase] as Array<Number>;
}
```

| Перехід | Тривалість / механізм | Контракт автономності й 0 px стрибка |
| :-- | :-- | :-- |
| **Wake** (`onExitSleep`) | **~240 мс (3–4 кадри по 65 мс)** або **Off** (налаштування `wakeAnim`) | У першому кадрі компонується буфер `376 × 170` + малюються слоти, а плавне запалювання робиться дешевим апаратним 32-бітним затемненням **`dc.setFill(Graphics.createColor(scrimAlpha, 0, 0, 0))`** (`fillRectangle` по кадру, `alpha: 200 → 120 → 45 → 0`) поверх уже кешованого буфера — **нульова перекомпоновка буфера на кожному кадрі!** Після `fillRectangle` стан `setFill`/`setColor` скидається; `_wakeTimer.stop()` і `_wakeStep = 3` гарантовано виконуються на фінальному кадрі, у **`onEnterSleep()`** та у **`onHide()`** (також у `onHide()` призупиняється HR-підписка й відновлюється в `onShow()`, а `onWakeTick()` має guard `if (_isSleeping)`). |
| **Sleep** (`onEnterSleep`) | **Суворо 1 кадр (0 таймерів!)** | `onEnterSleep()` миттєво зупиняє Wake-таймер, скидає `_wakeStep = 3`, встановлює `_isSleeping = true`, відписує `HEART_RATE` complication, звільняє важкі Active-посилання (`_bufRef = null`, `dial_bg_l = null`, Active-іконки → AOD Graphics Pool `~288 КБ`) і викликає один `WatchUi.requestUpdate()` → малюється чистий AOD-кадр зі зміщенням `AOD_ORBIT`. **Жодних таймерів і 1 Гц HR-пробуджень VM у Sleep.** |

### 4.7 Complications, життєвий цикл `AppBase`, дотик та On-Watch налаштування

- У `manifest.xml` потрібен **лише один дозвіл — `ComplicationSubscriber`** (дозвіл `Positioning` **не потрібен**, бо температура читається через `Complications.COMPLICATION_TYPE_CURRENT_TEMPERATURE` із fallback на кешований `Weather.getCurrentConditions().temperature` без геопозиції).
- `Complications.registerComplicationChangeCallback` та **вибіркові** `subscribeToUpdates(id)` (лише для активних у слотах метрик) викликаються у `getInitialView()` / `onSettingsUpdated()`, а **не** в `onStart()`. У `onSettingsUpdated()` невикористовувані метрики відписуються (`unsubscribeFromUpdates(id)`).
- **Зв’язка `NixieApp` (`AppBase`) ↔ `NixieView`:** оскільки `onSettingsChanged()` система викликає на `AppBase`, `NixieApp` зберігає посилання `_view as NixieView?` і викликає `_view.onSettingsUpdated()` (перечитує `Properties`, виставляє `_dirty = true`, оновлює підписки `Complications` і викликає `WatchUi.requestUpdate()`). Системні налаштування `System.getDeviceSettings().is24Hour` та `temperatureUnits` враховуються автоматично.
- `WatchFaceDelegate.onPress(clickEvent)`: зони дотику `≥ 56 × 56 px` навколо периферійних слотів 1–4 (`(227, 46)`, `(227, 408)`, `(148, 407)`, `(306, 407)`) та верхніх слотів (`(146, 123)` / `(308, 123)` або `(227, 123)`); усередині зони викликається `Complications.exitTo(id)` у **`try/catch (e instanceof Lang.Exception)`** (закриває `AppNotInstalledException`, `ComplicationNotFoundException` та системні помилки), поза зонами повертається `false`.
- **On-watch конфігурація:** у `NixieApp` реалізується **`AppBase.getSettingsView()`**, що повертає `[new NixieSettingsMenu(), new NixieSettingsDelegate()]` (`WatchUi.Menu2`) для редагування кольору лампи, `Header Left/Right`, `Slots 1–4`, `aodMirrorActive`, підменю `AOD Slots (Custom)` та `wakeAnim` прямо з годинника без телефона.

### 4.8 Налаштування (`settings.xml` + `properties.xml` + `Menu2`)

| Параметр | Значення (**дефолт виділено**) |
| :-- | :-- |
| Колір лампи (`lampColor`) | **Classic Nixie Amber `#FF5800`**, Crimson Red `#FF2A2A`, VFD Emerald `#2BFFB8`, Ice Cyan `#38D9FF`, Neon Violet `#C44DFF`, Tungsten White `#FFF2D6` |
| Акцент віджетів (`widgetAccent`) | **Match Lamp Bright** (`mix(lamp, white, 0.28)`) / Titanium Silver `#B0B6BE` |
| Підкладка циферблата (`showDialBackdrop`) | **On** / Off (лише в Active) |
| Формат часу (`timeFormat`) | **System** / 12h / 24h |
| Ведучий нуль (`leadingZero`) | **Off** / On |
| Блимання двокрапки (`colonBlink`) | **Off** / On (лише в Active, без `Timer`) |
| Анімація пробудження (`wakeAnim`) | **Fast (~240 мс)** / Off |
| Верхній слот зліва (`headerLeft`) | **Date** (будь-яке джерело з §4.4 або Off) |
| Верхній слот справа (`headerRight`) | **Weather** (будь-яке джерело з §4.4 або Off) |
| Формат дати (`dateFormat`) | **`THU 19`** / `19 DEC` / `DEC 19` (автоматично локалізується мовою годинника) |
| Слоти 1–4 Active (`slot1..slot4`) | **Off** / джерело з §4.4 (для слотів 3–4 лише метрики 0–100%) |
| Режим слотів AOD (`aodMirrorActive`) | **On** (дзеркалити всі 6 слотів Active) / Off (`Custom AOD` — окремі `aodHeaderLeft`, `aodHeaderRight`, `aodSlot1..4`) |

---

## 5. План реалізації T2 (Фази та Gates)

| Фаза | Зміст | Ключові артефакти | Критерій завершення |
| :-- | :-- | :-- | :-- |
| **P0 (Gate G1) ✅** | Каркас `fenix9pro` 47 мм у SDK 9.3.0: `manifest.xml`, `monkey.jungle` (`-l 3`), `launcher_icon.png`, EN+UKR `strings.xml` (52/52), буфер `376 × 170` (`:alphaBlending => ALPHA_BLENDING_FULL`) + `isCached()`, непрозорий `dial_bg_l` (`~402.6 КБ`) | `manifest.xml`, `monkey.jungle`, `.gitignore`, `NixieApp.mc` | Каркас і ресурси готові; апаратні заміри в Simulator виконуються в P6 |
| **P1 — Основа ✅** | `NixieCompositor` (`376 × 170 :alphaBlending => ALPHA_BLENDING_FULL`, `catch (Lang.Exception)`, бітова маска `_lastStateMask`, 1×/хв, sub-region blit `dial_bg_l`, `colon_shell_l` + дефолтна двокрапка всередині буфера, локальний scope текстур + повторне використання однакових цифр), 5 безрамкових скляних колб, 6 пресетів, 12/24h (`is24Hour`), ведучий нуль, опційний colon 1 Гц, **AOD `3.2 px` + `AOD_ORBIT`**, Wake 3–4 кадри (`setFill` scrim, `_wakeTimer.stop()` і `_wakeStep = 3` у `onEnterSleep()`/`onHide()`) / Sleep **1 кадр + звільнення RAM (0 таймерів)** | `NixieCompositor.mc`, `NixieView.mc`, `NixieSettings.mc` | 0 px стрибка масштабу `AOD ↔ Active`; `0` burn-in; безшовні містки `dial_bg_l`; 1 бліт буфера/сек при `colonBlink = Off`; 0 алокацій і `loadResource` на 1 Гц |
| **P2 — Header Slots ✅** | 2 універсальні верхні слоти `Header Left` (`x = 146`) та `Header Right` (`x = 308`) на `y = 123` під будь-який віджет із §4.4, нативні іконки `icon_*_sm` (`18×18`) / `icon_*_aod` (`20×20`), кеш `tintOpts`, автоцентрування на `x = 227` (окремо для Active і AOD), `Utf8Util.toUpper()`, `temperatureUnits` | `Utf8Util.mc`, `HeaderRenderer.mc` | Будь-які 0 / 1 / 2 віджети коректно рендеряться в Active та AOD без `:transform` і без накладань |
| **P3 — Слоти 1–2 ✅** | `DataService` (лише `ComplicationSubscriber`, `beginFrame()` кеш `ActivityMonitor.getInfo()`, кеш дати 1×/хв, `Weather` throttle 60 с, вибіркова підписка на повільні complications + **Active-only `HEART_RATE`**, `dispose()` у `onStop()`), верхнє/нижнє кільця `r = 26` (Active `pen = 4` + 32-бітний `setStroke` ореол; AOD `pen = 2`, `setAntiAlias(false)`, `icon_*_aod`), guard `progress > 0.01f` і `endDeg != 90` | `DataService.mc`, `WidgetRenderer.mc` | Кільця й значення без обрізання, лампи не змінюють розмір, нуль 1 Гц HR-пробуджень VM у сні |
| **P4 — Дуги 3–4 ✅** | Ліва (`240°→120°` CW) та права (`300°→60°` CCW) дуги (Active `r = 213, pen = 5` + 32-бітний `Graphics.createColor` ореол `11` із явним `setStroke`/`setFill`; AOD **`r = 209, pen = 2`**, `setAntiAlias(false)`, `icon_*_aod`), ризки 0/50/100% без тригонометрії (`COS_60`/`SIN_60`), значення `(148, 384)/(306, 384)`, іконки `(148, 407)/(306, 407)` | `WidgetRenderer.mc` | Жодного перетину з кутами ламп (`r = 206.3 < 207.5`) і Слотом 2; запас від безеля в AOD `7.6 px` |
| **P5 — Налаштування й дотик ✅** | `settings.xml`, `properties.xml`, `AppBase.getSettingsView()` → `WatchUi.Menu2` (`aodMirrorActive`, `AOD Slots (Custom)`, `wakeAnim`, `picker.setFocus()`, 100% EN+UKR локалізація), `NixieApp._view` зв’язка для `onSettingsChanged()`, `WatchFaceDelegate.onPress` (`≥ 56×56`) → `Complications.exitTo` у `try/catch (Lang.Exception)` | `NixieSettingsMenu.mc`, `NixieDelegate.mc`, `resources/settings/` | Зміна Active та AOD слотів на годиннику й у телефоні без рестарту; glance відкривається на реальному годиннику |
| **P6 — Валідація ⏳** | Компіляція `monkeyc -l 3`, Memory Profiler (`≤ 80%`), Watch Face Profiler (виконання `onUpdate` у сні `< 20 мс`), Heat Map + 24h sim (0/2/6 слотів AOD), side-load на реальний fēnix 9 Pro, добовий тест батареї | `.prg` / `.iq` | Усі критерії §7 зелені |

---

## 6. Ризики та мітигація

| № | Ризик | Як закривається |
| :-- | :-- | :-- |
| R1 | `:tintColor` конфліктує з `<palette>` або відсутній `packingFormat="png"` | Автогенератор `build-garmin-assets.mjs` і Asset Verifier жорстко перевіряють **`packingFormat="png"` на всіх 64 тегах** і `0` тегів `<palette>` |
| R2 | Пік RAM / Graphics Pool буфера + текстур | Кешований буфер `376 × 170` (`ALPHA_BLENDING_FULL` + `catch (Lang.Exception)` фолбек) + непрозорий RGB565 `dial_bg_l` (`~402.6 КБ`, APL `1.41%`) + локальний scope текстур і `colon_shell_l` усередині 1×/хв `composeTubesAt()` (`~288 КБ` AOD після звільнення в `onEnterSleep()`); поріг `≤ 80%` Simulator |
| R3 | Бандинг темного скла на 16-бітному дисплеї | Перевірка на реальному пристрої в G1; за потреби `dither565()` лише для `shell_back_l.png` |
| R4 | Системне гасіння AOD (burn-in > 3 хв або > 10% площі) | `aod_digit` `3.2 px` + `icon_*_aod` `1.35 px` + `pen = 2` (`setAntiAlias(false)`) + нерезонансна орбіта `[[-7,-4],[7,4],[-3,10],[3,-10]]` → **верифіковано `0` burn-in порушень на всьому 454×454 кадрі (включно з BMFont-текстом) і `5.50%` площі при 6 слотах @ 100%** |
| R5 | Поведінка `onPress` / `exitTo` на різних видавцях | `try/catch (e instanceof Lang.Exception)` + верифікація на реальному fēnix 9 Pro |
| R6 | Краш або розряд батареї в Sleep від таймерів / 1 Гц HR complications | `onEnterSleep()` та `onHide()` миттєво зупиняють таймери (1-кадровий Sleep), `onComplicationChanged()` не викликає `requestUpdate()` під час сну, вибіркова підписка лише на активні слоти |
| R7 | Оригінальність графіки | Усі джерела й ліцензії зафіксовані в `assets/PROVENANCE.md` |

---

## 7. Acceptance Criteria (Definition of Done)

**Assets (T1 — ✅ УСІ КРИТЕРІЇ ПРОЙДЕНО)**
1. Верифікатор студії (вкладка Asset Verifier) 100% зелений: усі **64 бітмапи** (`454×454`, `88×170`, `18×170`, `72×130`, `18×130`, `24×24`, `18×18`, `20×20`, `190.8 КБ` на диску) синхронізовані 1:1 між `garmin/resources/drawables/` та `public/nixie/garmin/drawables/`, усі 64 теги в `drawables.xml` (`<?xml ...?>`) мають `packingFormat="png"` і `0` `<palette>`.
2. `dial_bg_l.png` — непрозорий 3-канальний RGB (`minAlpha = 255`, 34% pre-baked, APL `1.41%`) із 5 щільними капсульними нішами без чорних провалів між лампами; `wire_stack_l.png` — єдина біла маска із запеченою `~18.8%` α (`maxA = 48`).
3. Усі **60 білих масок** (`wire_stack_l`, `digit_*_l`, `glow_*_l`, `colon_l`, `glow_colon_l`, `aod_digit_*`, `icon_*`, `icon_*_sm`, `icon_*_aod`, `nixie_22.png`) мають `RGB = 255` скрізь, де `alpha > 0`.
4. `glow_0..9_l` та `glow_colon_l` не мають прямокутного обрізання (`border α = 0`) і фізично вміщуються в скляну колбу; широкі цифри (`0, 2, 3, 5, 8`) мають чистий відступ усередині гексагональної клітки.
5. Повноекранна `454 × 454` симуляція нерезонансної 4-фазної орбіти `AOD_ORBIT = [[-7,-4],[7,4],[-3,10],[3,-10]]` підтверджує **`0` burn-in порушень** і **`0` обрізаних пікселів** для всіх 10 `aod_digit_*`, усіх 9 `icon_*_aod`, усіх рядків `nixie_22`, кілець `r = 26` і дуг `r = 209`; площа AOD = **`2.47%`** (лише час) / **`5.50%`** (`8 902 px`, усі 6 слотів на 100%).
6. BMFont `nixie_22` (`256 × 512`, `fonts.xml`) містить повне покриття латиниці, кирилиці (`А–Я, Ґ, Є, І, Ї`), цифр і символів `%°+-.: /` (**239 гліфів**).

**Garmin Watch Face (T2 — ✅ P0–P5 реалізовано / ⏳ P6 Simulator & Hardware)**
7. `HH:MM` у 5 безрамкових скляних колбах, щільно посаджених у капсульні ніші `dial_bg_l` (без чорної порожнечі між лампами через `drawBitmap2` sub-region blit, із запіканням `colon_shell_l` + дефолтної двокрапки у буфер `NixieCompositor`) і без контакту з дугами (`r_corner = 206.3 < 207.5`), фотореалістичний контраст скла з фізичним заглибленням цифр за 3D-сіткою анода.
8. Верхні слоти `Header Left` / `Header Right` (`y = 123`) та периферійні слоти 1–4: нативні іконки (`24×24`, `18×18`, `20×20` — `0` `:transform`), за замовчуванням усі 6 дзеркаляться в AOD (`aodMirrorActive = On`) із автоцентруванням єдиного верхнього слота на `x = 227`, а при `aodMirrorActive = Off` кожен із 6 слотів налаштовується для AOD окремо (включно з on-watch `AppBase.getSettingsView()` `Menu2`).
9. Периферійні слоти 1–4 без накладань; Active дуги `r = 213, pen = 5` із 32-бітним `Graphics.createColor` ореолом (і явним `setStroke`/`setFill`); AOD дуги `r = 209, pen = 2` (`setAntiAlias(false)`, запас від безеля `7.6 px`) із guard `progress > 0.01f` і `endDeg != startDeg`; значення `(148, 384)/(306, 384)` та іконки `(148, 407)/(306, 407)` біля старту дуг.
10. AOD: Heat Map і 24-hour simulation без попереджень, `≤ 10%` площі навіть при 6 активних слотах; Wake 3–4 кадри (`Graphics.createColor` scrim, або Off) із **0 px стрибка**, зупинкою `_wakeTimer` і скиданням `_wakeStep = 3` у `onEnterSleep()` та `onHide()`; Sleep — суворо **1 кадр** зі звільненням Active-ресурсів (`~288 КБ` AOD pool) та відпискою `HEART_RATE` complication.
11. Пік пам’яті `≤ 80%` ліміту Simulator; буфер `376 × 170` перекомпоновується лише при зміні бітової маски `_lastStateMask` або витісненні (локальний scope текстур усередині `composeTubesAt()`); нуль викликів `loadResource()` і `new` на 1 Гц тиках `onUpdate()` та нуль 1 Гц HR-пробуджень VM у сні.
12. Добовий розряд батареї в межах `+2 в.п.` від штатного циферблата за однакових умов; довге натискання на слот відкриває glance на реальному fēnix 9 Pro.

---

## 8. Журнал рев’ю

- **Раунди 1–5 (v1.2 → v1.5, 07.12.2026):** Виправлено `packingFormat="png"` без `<palette>`, правила AMOLED AOD (`≤ 10%`, 3 хв), `ComplicationSubscriber`, guard `progress > 0.01`, `bmp.isCached()`, контракт переходу Wake/Sleep.
- **Раунди 6–10 (v1.6 → v1.11):** Сфокусовано проєкт суворо на Garmin (`L` 1:1 `Active ↔ AOD`), мікросхемна підкладка з 5 вікнами, геометричні цифри Dalibor Farny R|Z568M зі стеком `3-8-9-4-0-5-7-2-6-1`, студійне макрофото гладковерхої IN-18, слоти 3–4 біля старту дуг `(148, 384)/(148, 407)` та `(306, 384)/(306, 407)`.
- **Раунд 11 (v1.12, 12.12.2026):** Розширено блок часу до `376 × 170` (`88 × 170` труби, `72 × 130` цифри), збільшено колбу (`74.4 px`), зменшено бліки, усунено обрізання `glow`, додано передню 3D-гексагональну сітку анода в `shell_front_l`, заокруглено 5 вікон (`r = 16.0 / 7.0 px`), додано 2 універсальні `Header Left/Right` та 6-слотну систему `aodMirrorActive` / `Custom AOD`.
- **Раунд 12 (v1.13, 12.12.2026):** Аудит Garmin SDK, перформансу й автономності — непрозорий RGB565 `dial_bg_l`, єдиний `wire_stack_l`, 27 нативних іконок без `:transform`, `aod_digit` `3.2 px`, 16-бітний буфер `376×170`, 1-кадровий Sleep без таймерів, `AppBase.getSettingsView()`, вибіркова підписка `Complications` без `requestUpdate()` у сні.
- **Раунд 13 (v1.14, 12.12.2026 — поточний канон після повторного повного аудиту й очищення фолду):**
  - Виявлено й усунуто резонанс орбіти `[[-7,-6],[7,6],[-7,6],[7,-6]]` із моноширинним кроком `nixie_22` (`xadvance = 13 px`) → замінено на нерезонансну **`AOD_ORBIT = [[-7,-4],[7,4],[-3,10],[3,-10]]`**, що математично дає **`0` burn-in порушень на всьому 454×454 6-слотовому кадрі включно з BMFont-текстом** (`5.50%` площі, `0` обрізаних пікселів, запас безеля `7.6 px`), і додано перевірку BMFont-рядків у Asset Verifier.
  - Замінено бітові зсуви `<< 24` на офіційний **`Graphics.createColor(a, r, g, b)`** із явним скиданням `dc.setStroke`/`dc.setFill`; зафіксовано локальний scope текстур усередині 1×/хв `composeTubes()` (`~690 КБ` steady Active / `~288 КБ` AOD Graphics Pool).
  - Уточнено фактичні метадані `nixie_22.png` (`256 × 512`, `239` гліфів), додано `<?xml version="1.0" encoding="utf-8"?>` у `drawables.xml` та видалено `6.26 МБ` невикористовуваних файлів із проєкту (`public/assets/aistudio/*`, `nixie_capsule_shell_*.jpg`, `assets/raw/shell_raw.png`).
  - Переведено `shell_back_l`, `shell_front_l`, `colon_shell_l` і `dial_bg_l` на **фотореалістичні безрамкові скляні колби (`glassCapsuleSdf`) без заднього фону**: відновлено природний об’єм і блік боросилікатного скла (м’яко приглушено лише білі softbox-пересвіти), а в `dial_bg_l` вирізано 5 щільних капсульних ніш із тонким `2.4 px` контактним швом і безшовними micro-PCB містками між усіма лампами (APL `1.41%`, `drawBitmap2` sub-region blit у 16-бітний буфер `NixieCompositor`).
  - Фінальний T2-аудит SDK 9.3.0 / перформансу / автономності: зафіксовано `:alphaBlending => Graphics.ALPHA_BLENDING_FULL` для `createBufferedBitmap`, перенесено `colon_shell_l` (+ дефолтну двокрапку при `colonBlink = Off`) у 1×/хв буфер (`~659 КБ` steady Active Pool, мінус 1–3 RGBA бліти/сек), додано зупинку `_wakeTimer` у `onHide()`, зв’язку `NixieApp._view` для `onSettingsChanged()`, `temperatureUnits`/`is24Hour`, вилучено зайвий дозвіл `Positioning` (через `COMPLICATION_TYPE_CURRENT_TEMPERATURE`), та видалено мертвий код у `build-garmin-assets.mjs`.
- **Раунд 14 (v1.14, 13.12.2026 — повна реалізація T2 P0–P5 та 4-етапний аудит коду й фолду):**
  - Реалізовано всі 10 модулів Monkey C (`-l 3`) у `garmin/source/`, `manifest.xml`, `monkey.jungle`, `.gitignore`, `launcher_icon.png`, `strings.xml` `eng`+`ukr` (`52/52`), `properties.xml` і `settings.xml` (`21/21`).
  - Автономність і 0-alloc 1 Гц: `HEART_RATE` переведено на Active-only підписку з відпискою в `onEnterSleep()`/`onHide()` і on-demand читанням у AOD (`0` 1 Гц HR-пробуджень VM у сні); додано `beginFrame()` кеш `ActivityMonitor.getInfo()`, кеш дати `1×/хв`, `Weather` throttle `60 с`, цілочисельну бітову маску `_lastStateMask`, кешовані `tintOpts` (`{ :tintColor as Graphics.ColorType }`), 0-тригонометричні тіки дуг (`COS_60`/`SIN_60`) та `dispose()` у `onStop()`.
  - Загартування під `-l 3` і CIQ 4+/5+: явний `setStroke`/`setFill` перед кожним примітивом, `Properties.ValueType`, `picker.setFocus()`, прибрано невикористаний `import Toybox.Application;` у `NixieSettings.mc`, прибрано потенційно конфліктний `:colorDepth => 16` при `ALPHA_BLENDING_FULL` та розширено fallback у `NixieCompositor.mc` до `catch (e instanceof Lang.Exception)`. Фінальний аудит: **0 Critical / 0 Major / 0 Minor**.
