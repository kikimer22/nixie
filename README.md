# Nixie Pro

Nixie Pro — циферблат для Garmin Connect IQ і браузерна студія для перегляду, налаштування та перевірки його графіки (**Spec v1.16**). Студія точно моделює Active/AOD, плавну анімацію пробудження, автозатухання підсвітки й burn-in орбіту, але не підключається до годинника й не замінює перевірку у Connect IQ Simulator або на фізичному пристрої.

## Можливості (v1.16)

- **18 акцентних кольорів із кольоровим прев’ю** (`NixieColorMenuItem` прямо на годиннику + палітра у студії та Connect Mobile).
- **Яскравість і автономність:** `Active Brightness` (`60%` / `80%` / `100%`), `AOD Brightness` (`35%` / `55%` / `80%` дефолт / `100%`), `DND Auto-Dim` (до `35%`), плавний `Idle Auto-Dim` (`Off` / `5s` / `8s`) і `8`-кадрова анімація `Wake` (`280 мс`).
- **Нульовий стрибок на AOD:** `[0, 0]`-заякорена 4-фазна burn-in орбіта працює лише в глибокому сні; пробудження й усі переходи завжди відцентровані в `(0, 0)`.
- **Гнучкі слоти даних (Active + AOD):** 6 слотів (`Top Left`, `Top Right`, `Top Gauge`, `Bottom Gauge`, `Left Arc`, `Right Arc`). Дата та температура є повноцінними кастомними віджетами, підв’язаними під `Widget Accent`. Для кожного AOD-слота перша опція — `Same as Active` (`-1`, за замовчуванням), далі `Off` (`0`) та доступні метрики.
- **Системний формат дати та зрозумілий ведучий нуль:** `Date Format: System` визначає порядок дня/місяця за мовою й `12h/24h` годинника (із можливістю змінити вручну); `Leading Zero (09:05)` / `No Leading Zero (9:05)`.
- **Нативні іконки Garmin:** 27 чисто білих RGBA-масок (`24×24`, `18×18`, `20×20` AOD), зокрема оновлені **Body Battery** (силует людини з енергетичною аурою), **Stress** (силует людини з блискавкою) та **Intensity Minutes** (секундомір зі слідами руху).
- **Сумісність із верхньою шторкою Garmin:** `Top Gauge` (`y = 58`, `r = 23`) залишає `35 px` чистого відступу зверху для іконок ліхтарика/замка та жесту шторки.

## Швидкий старт: вебстудія

Потрібні Node.js та npm. У корені проєкту виконайте:

```bash
npm install
npm run dev
```

Відкрийте адресу, яку виведе Vite (типово `http://localhost:3000`). У студії є три вкладки:

- **Watch Face** — прев’ю циферблата та керування часом, 18 кольорами, яскравістю Active/AOD, форматом дати й слотами.
- **Layer Inspector** — перегляд окремих графічних шарів.
- **Asset Verifier** — перевірка 64 ресурсів, геометрії, RGB565-фону та 4-фазної симуляції burn-in.

Корисні команди:

```bash
npx tsx --test src/nixie/spec.test.ts # модульні тести специфікації та геометрії
npm run lint                          # перевірка TypeScript
npm run build                         # production-збірка вебстудії у dist/
npm run preview                       # локальний перегляд production-збірки
```

## Garmin: підготовка, збірка та експорт

Для створення застосунку потрібні Connect IQ SDK (рекомендовано **9.3.0**), профілі цільових пристроїв та Garmin developer key (`garmin/developer_key.der`, виключений через `garmin/.gitignore`).

Скрипти автоматично знаходять найновіший встановлений `connectiq-sdk-mac-*` на macOS. За потреби шляхи й пристрій можна перевизначити змінними `CONNECTIQ_SDK`, `CONNECTIQ_SDK_ROOT`, `CONNECTIQ_DEVELOPER_KEY` та `CONNECTIQ_DEVICE`.

```bash
bash garmin/build.sh          # збірка garmin/bin/NixiePro.prg для fenix9pro47mm (-l 3)
bash garmin/run-simulator.sh  # збірка fenix9pro47mm_sim та запуск у Connect IQ Simulator
bash garmin/export-iq.sh      # експорт релізного пакета (.iq) для Connect IQ Store
```

У `garmin/manifest.xml` заявлені моделі: `fenix9pro47mm`, `fenix9pro51mm`, `fenix8pro47mm` і `fenix847mm`. У WebStorm також доступна конфігурація **Garmin Build (fenix9pro47mm)** (`.run/Garmin Build.run.xml`).

### Примітки для Connect IQ Simulator (macOS)

- У меню Simulator вимкніть **Settings → Always-On Display (Low Power Mode)**, щоб бачити Active-циферблат; вмикайте для перевірки AOD.
- Якщо Simulator завис після перерваного `monkeydo` (відома проблема SDK 9.3.0 на macOS), закрийте його через **File → Quit**, зачекайте кілька секунд, запустіть знову та тримайте вікно видимим. За потреби вимкніть App Nap:
  ```bash
  defaults write com.garmin.connectiq.simulator NSAppSleepDisabled -bool YES
  ```
- Поточна версія міграції налаштувань — `widgetDefaultsVersion = 5` (автоматично мігрує старі `aodMirrorActive` на per-slot `-1` та зсуває старі `dateFormat` 0–2 на `+1` при переході з `v4`).

### Встановити на годинник

Скопіюйте `garmin/bin/NixiePro.prg` (створений командою `bash garmin/build.sh`, не simulator-варіант) у `GARMIN/APPS/` через MTP, після чого виберіть **Nixie Pro** у меню циферблатів.

## Де що редагувати

### Вебстудія та генератори ресурсів

| Що змінювати | Де |
| --- | --- |
| Вкладки, стан і керування переходом Active/AOD | `src/App.tsx` |
| Панель налаштувань прев’ю | `src/components/ControlsPanel.tsx` |
| Полотно прев’ю та контролі сцени | `src/components/DevicePreviewStage.tsx` |
| Перегляд графічних шарів | `src/components/LayerInspector.tsx` |
| Перевірки та симуляція burn-in | `src/components/VerificationPanel.tsx`, `src/nixie/verifier.ts` |
| Геометрія, 18 кольорів, формат дати, валідатор | `src/nixie/spec.ts`, `src/nixie/spec.test.ts` |
| Композиція Active/AOD і кеш glow-шару | `src/nixie/compositor.ts` |
| Завантаження ресурсів (`ASSET_REV`) | `src/nixie/assets.ts` |
| Векторні іконки (Active + AOD) | `assets/icons/*.svg` |
| Генератор 64 PNG-бітмапів і `drawables.xml` | `scripts/build-garmin-assets.mjs` |
| Генератор шрифту `nixie_22` (Exo 2 Medium) | `scripts/build-bmfont.mjs` |

Після зміни SVG-іконок, вихідних фотографій або генератора перезапустіть:

```bash
node scripts/build-garmin-assets.mjs
```

Після зміни параметрів шрифту перезапустіть:

```bash
node scripts/build-bmfont.mjs
```

Обидва генератори синхронно оновлюють `garmin/resources/` та `public/nixie/garmin/`. Не редагуйте згенеровані PNG/FNT/`drawables.xml` вручну.

### Garmin watch face

| Що змінювати | Де |
| --- | --- |
| Маніфест та підтримувані моделі | `garmin/manifest.xml` |
| Конфіг збірки `-l 3` | `garmin/monkey.jungle` |
| Скрипти збірки, симулятора й експорту | `garmin/build.sh`, `garmin/run-simulator.sh`, `garmin/export-iq.sh` |
| Життєвий цикл, делегат і дані | `garmin/source/NixieApp.mc`, `garmin/source/NixieDelegate.mc`, `garmin/source/DataService.mc`, `garmin/source/Utf8Util.mc` |
| Рендер циферблата та композиція ламп | `garmin/source/NixieView.mc`, `garmin/source/NixieCompositor.mc` |
| Заголовок і периферійні віджети | `garmin/source/HeaderRenderer.mc`, `garmin/source/WidgetRenderer.mc` |
| Дефолти, палітра, міграція `v5` | `garmin/source/NixieSettings.mc` |
| Нативне меню та пікер 18 кольорів | `garmin/source/NixieSettingsMenu.mc` |
| Рядки EN / UKR | `garmin/resources/strings/strings.xml`, `garmin/resources-ukr/strings/strings.xml` |
| Налаштування Connect Mobile | `garmin/resources/settings/properties.xml`, `garmin/resources/settings/settings.xml` |

## Документація проєкту

- `nixie-pro-spec.md` — повна технічна та дизайн-специфікація.
- `nixie-pro-t1-plan.md` — план і статус генерації графічних ресурсів.
- `nixie-pro-t2-plan.md` — план реалізації Garmin watch face.
- `nixie-pro-problems.md` — журнал виправлень, відкриті перевірки й ручні кроки (зокрема перезбірка `.prg` та оновлення скріншотів `garmin/store-assets/`).