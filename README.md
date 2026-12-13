# Nixie Pro

Nixie Pro — проєкт Garmin watch face і браузерна студія для перегляду та перевірки його графіки. Студія показує макет і симулює Active/AOD, але не підключається до годинника й не замінює тестування у Connect IQ Simulator або на фізичному пристрої.

## Швидкий старт: вебстудія

Потрібні Node.js та npm. У корені проєкту виконайте:

```bash
npm install
npm run dev
```

Відкрийте адресу, яку виведе Vite (типово `http://localhost:3000`). У студії є три вкладки:

- **Watch Face** — прев’ю циферблата та керування часом, кольором, AOD і слотами.
- **Layer Inspector** — перегляд окремих графічних шарів.
- **Asset Verifier** — перевірка ресурсів і геометричних обмежень студії.

Корисні команди:

```bash
npm run lint    # перевірка TypeScript
npm run build   # production-збірка вебстудії у dist/
npm run preview # локальний перегляд production-збірки
```

У репозиторії також є `bun.lock`; за бажанням можна встановити залежності через `bun install` і запускати ті самі скрипти як `bun run dev`, `bun run lint` тощо.

## Garmin: підготовка та збірка

Для створення застосунку потрібні Connect IQ SDK **9.3.0**, профіль цільового пристрою та Garmin developer key. Зберігайте ключ поза Git: стандартний шлях — `garmin/developer_key.der`, він виключений через `garmin/.gitignore`.

Якщо ключа ще немає, його можна створити командою `Monkey C: Generate a Developer Key` з офіційного Garmin Monkey C extension у VS Code, а потім зберегти у вказаний шлях або передати шлях через `CONNECTIQ_DEVELOPER_KEY`. WebStorm запускає збірку, але не надає цю команду для генерації ключа.

### Зібрати через термінал

За замовчуванням скрипт знаходить SDK 9.3.0 у стандартному каталозі Garmin для macOS, використовує пристрій `fenix9pro47mm` і ключ `garmin/developer_key.der`:

```bash
bash garmin/build.sh
```

За потреби параметри можна перевизначити змінними середовища. `CONNECTIQ_SDK` має вказувати на кореневу папку SDK, не на `bin/`:

```bash
CONNECTIQ_DEVICE=fenix8pro47mm \
CONNECTIQ_SDK="/path/to/connectiq-sdk" \
CONNECTIQ_DEVELOPER_KEY="/path/to/developer_key.der" \
bash garmin/build.sh
```

Альтернативно для автоматичного пошуку SDK можна задати `CONNECTIQ_SDK_ROOT` — каталог, що містить папки SDK. Скрипт компілює з рівнем перевірки `-l 3`; результат — `garmin/bin/NixiePro.prg`.

### Зібрати у WebStorm

Відкрийте конфігурацію запуску **Garmin Build (fenix9pro47mm)** та натисніть Run. Вона описана у `.run/Garmin Build.run.xml` і запускає `garmin/build.sh`. Щоб змінити пристрій або шляхи SDK/ключа, відредагуйте змінні конфігурації чи передайте відповідні змінні середовища зі списку вище.

### Запустити Connect IQ Simulator на macOS

Збірка для годинника (`fenix9pro47mm`) і збірка для Simulator (`fenix9pro47mm_sim`) — це різні цілі. Щоб зібрати саме simulator-варіант, відкрити Simulator і передати йому Nixie Pro, виконайте з кореня проєкту:

```bash
bash garmin/run-simulator.sh
```

Скрипт компілює `garmin/bin/NixiePro-simulator.prg` з `-l 3` для профілю `${CONNECTIQ_DEVICE}_sim`, відкриває Connect IQ Simulator через SDK і запускає `.prg` через `monkeydo` для базового пристрою. За замовчуванням це `fenix9pro47mm`; змінна `CONNECTIQ_DEVICE` дозволяє вибрати іншу модель із `garmin/manifest.xml`. SDK і developer key можна перевизначити через `CONNECTIQ_SDK`, `CONNECTIQ_SDK_ROOT` та `CONNECTIQ_DEVELOPER_KEY`, як у команді збірки вище.

Залиште вікно Simulator відкритим і видимим, поки працює `monkeydo`; його консоль може залишатися зайнятою, поки циферблат запущений. У меню Simulator вимкніть **Settings → Always-On Display (Low Power Mode)**, щоб побачити Active-циферблат; увімкніть цей режим лише для перевірки AOD. Фон циферблата навмисно відсутній у AOD.

Якщо циферблат не з’явився у вікні й Simulator не відповідає, не завершуйте `monkeydo` примусово та не запускайте його повторно поверх того самого Simulator: SDK 9.3.0 для macOS має відому проблему зависання після перерваного сеансу. Закрийте Simulator через **File → Quit**, зачекайте кілька секунд, запустіть знову та повторіть команду; тримайте його вікно видимим, щоб уникнути уповільнення через App Nap. Якщо циферблат уже видно, відсутність виводу в консолі сама по собі не означає помилку. Додаткова необов’язкова системна обхідна настройка App Nap:

```bash
defaults write com.garmin.connectiq.simulator NSAppSleepDisabled -bool YES
```

Після зміни цієї настройки перезапустіть Simulator. Якщо фон або слоти все одно відсутні в Active, відкрийте **File → Edit Persistent Storage → Edit Application.Properties data** і перевірте `showDialBackdrop=true`, `slot1=1`, `slot2=2`, `slot3=3`, `slot4=6`; старі збережені налаштування можуть відрізнятися від дефолтів у коді.

Опис підтвердженої проблеми SDK: [Garmin Connect IQ SDK 9.3.0 Simulator stall на macOS](https://forums.garmin.com/developer/connect-iq/i/bug-reports/monkeydo--t-gets-no-output-after-an-interrupted-test-run-and-the-simulator-can-stall-for-good-sdk-9-3-0-macos).

### Встановити на годинник

Для фізичного пристрою використовуйте звичайну збірку `bash garmin/build.sh` — вона створює `garmin/bin/NixiePro.prg` для `fenix9pro47mm`, а не simulator-варіант. Скопіюйте цей файл у `GARMIN/APPS/` через сумісний із вашим комп’ютером MTP-засіб, після чого виберіть Nixie Pro у меню циферблатів.

У `garmin/manifest.xml` зараз заявлені `fenix9pro47mm`, `fenix9pro51mm`, `fenix8pro47mm` і `fenix847mm`. Перед збіркою для іншої моделі додайте її до `<iq:products>` і переконайтеся, що потрібний профіль встановлений у SDK.

## Де що редагувати

### Вебстудія та графіка

| Що змінювати | Де |
| --- | --- |
| Вкладки, стан і загальна поведінка студії | `src/App.tsx` |
| Панель налаштувань прев’ю | `src/components/ControlsPanel.tsx` |
| Полотно та компонування прев’ю | `src/components/DevicePreviewStage.tsx` |
| Перегляд графічних шарів | `src/components/LayerInspector.tsx` |
| Перевірки у вкладці Asset Verifier | `src/components/VerificationPanel.tsx`, `src/nixie/verifier.ts` |
| Геометрія, кольори, метрики та назви ресурсів | `src/nixie/spec.ts` |
| Відмальовування та Active/AOD-композиція у браузері | `src/nixie/compositor.ts` |
| Завантаження графічних ресурсів для студії | `src/nixie/assets.ts` |
| Вихідні фотографії циферблата й лампи | `src/assets/images/` |
| Генератор Garmin-графіки та `drawables.xml` | `scripts/build-garmin-assets.mjs` |

Після зміни вихідної графіки або генератора запускайте з кореня проєкту:

```bash
node scripts/build-garmin-assets.mjs
```

Генератор створює ресурси для Garmin і вебпрев’ю. Не редагуйте згенеровані файли вручну — змініть джерело або генератор і створіть їх повторно.

### Garmin watch face

| Що змінювати | Де |
| --- | --- |
| Реєстрація застосунку та підтримувані моделі | `garmin/manifest.xml` |
| Шляхи ресурсів і рівень перевірки типів | `garmin/monkey.jungle` |
| Збірка для годинника та запуск Simulator | `garmin/build.sh`, `garmin/run-simulator.sh` |
| Життєвий цикл застосунку та дані годинника | `garmin/source/NixieApp.mc`, `garmin/source/NixieDelegate.mc`, `garmin/source/DataService.mc` |
| Малювання циферблата й композиція ламп | `garmin/source/NixieView.mc`, `garmin/source/NixieCompositor.mc` |
| Заголовок і периферійні віджети | `garmin/source/HeaderRenderer.mc`, `garmin/source/WidgetRenderer.mc` |
| Значення, дефолти та міграція налаштувань | `garmin/source/NixieSettings.mc` |
| Меню налаштувань на годиннику | `garmin/source/NixieSettingsMenu.mc` |
| Тексти застосунку (англійська) | `garmin/resources/strings/strings.xml` |
| Тексти застосунку (українська) | `garmin/resources-ukr/strings/strings.xml` |
| Поля налаштувань і їхні варіанти | `garmin/resources/settings/properties.xml`, `garmin/resources/settings/settings.xml` |
| PNG та інші згенеровані Garmin-ресурси | `garmin/resources/` — генеруйте через `scripts/build-garmin-assets.mjs` |

## Документація проєкту

- `nixie-pro-spec.md` — повна технічна та дизайн-специфікація.
- `nixie-pro-t1-plan.md` — план і статус генерації графічних ресурсів.
- `nixie-pro-t2-plan.md` — план реалізації Garmin watch face.
- `nixie-pro-problems.md` — відкриті перевірки, ризики та відомий статус.

Компіляція підтверджує лише створення `.prg`. Перевірки AOD/пам’яті у Simulator, поведінка на годиннику та витрата батареї залишаються окремими ручними перевірками; актуальний список наведено у `nixie-pro-problems.md`.