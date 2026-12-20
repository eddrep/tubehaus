# Tasks

## 1. Скрипт сборки и тулчейн

- [x] 1.1 `scripts/tv-es5-build.mjs`: при первом запуске ставит тулчейн в `.tv-build/` (`npm install --prefix .tv-build @babel/cli@8 @babel/preset-env@8`), пишет туда конфиг Babel (preset-env, targets chrome 69, modules:false), транслирует `web/y/*.js` (включая `lang/`) в `web/y-es5/`, переводит абсолютные `/y/`-импорты в выдаче (`from "/y/` и `import("/y/` → `/y-es5/`); проверка: запуск скрипта со свежего checkout даёт полную `web/y-es5/`, `git status` исходных файлов чист
- [x] 1.2 Самопроверка сборки: grep выдачки на синтаксис ES2020 (`?.`, `??`, `||=`/`&&=`/`??=`) - ноль совпадений; grep исходников на современные built-in вне списка полифиллов - предупреждение о новых; проверка синтаксиса выдачки как ES-модулей; проверка: скрипт печатает чистый результат или предупреждения, выдача проходит проверку
- [x] 1.3 Полифиллы: `scripts/tv-polyfills.js` - защищённые шимы `Object.hasOwn`, `Object.fromEntries`, `Promise.allSettled`; сборка копирует их в `web/y-es5/polyfills.js`; проверка: на современном движке шимы не перекрывают нативные, на Chromium 69 вызовы работают

## 2. ТВ-варианты страниц

- [x] 2.1 `auth-tv.html` + `auth-boot.js`: сборка извлекает inline `<script type="module">` из `web/y/auth.html` → транслирует в `y-es5/auth-page.js` (с переводом `/y/` → `/y-es5/`), генерирует `auth-tv.html` (inline-модуль → `<script src="/y-es5/auth-boot.js">`) и `auth-boot.js` (обычный скрипт с `import("/y-es5/auth-page.js")`); проверка: в `auth-tv.html` нет inline-модуля, boot и страница проходят проверку синтаксиса
- [x] 2.2 `index-tv.html` + `entry-tv.js`: копия `web/index.html`, где первым скриптом в head - полифиллы, inline-модуль точки входа → `<script src="/y-es5/entry-tv.js">` (обычный скрипт: `import("/y-es5/i18n.js")` → ready/translateShell → `import("/y-es5/main.js")`), `/y/legacy.js` → `/y-es5/legacy.js`; ES5-безопасные inline-скрипты и ссылки на CSS/иконки остаются как есть; проверка: структура сгенерированного файла, все JS-ссылки ведут в `/y-es5/`

## 3. Маршрутизация Caddy

- [x] 3.1 `deploy/Caddyfile.docker`: матчер `@tizen_tv` (User-Agent: ТВ-паттерны - SMART-TV/Tizen/webOS/HbbTV/BRAVIA/AFT/AndroidTV), `/login`+/signup при `@tizen_tv` → `/y-es5/auth-tv.html`, `@page` при `@tizen_tv` → `/y-es5/index-tv.html`, `handle /y-es5/*` → file_server (no-cache); перезагрузить caddy; проверка: `curl` с ТВ-UA возвращает варианты (login → auth-tv, / → index-tv), `curl` с десктопного/мобильного UA - оригиналы без изменений, `/y-es5/*` отвечает 200

## 4. Игноры и документация

- [x] 4.1 `.gitignore`: `web/y-es5/`, `.tv-build/`; проверка: `git status` чист после сборки
- [x] 4.2 Раздел в `tv-apps/README.md`: команда сборки (`node scripts/tv-es5-build.mjs`), что пересобирать после изменений апстрима, известные ограничения (CSS на Chromium 69, диагностика до входа через лог запросов caddy), запасной путь (HDMI/AirPlay-зеркалирование); проверка: команды из документации совпадают с фактическим поведением (прогнать один раз)

## 5. Проверка на живом ТВ (UE55TU8000, Tizen 5.5)

- [x] 5.1 Вход: запустить ТВ-приложение → сервер открывается → грузится `auth-tv` → появляется экран входа по коду (onTV срабатывает по UA, FIRST_VISIT=false); проверка: пользователь видит на ТВ экран с кодом/QR
- [x] 5.2 Вход и главное приложение: пользователь подтверждает код с подписанного устройства → главное приложение загружается из ES5-сборки; проверка: интерфейс появляется на ТВ, в `docker logs tubehaus-tubehaus-1` (беакон приложения) нет ошибок
- [x] 5.3 Плеер и пульт: видео воспроизводится, play/pause/перемотка/Back работают; проверка: наблюдение на экране ТВ
- [x] 5.4 Итерации по CSS (если вёрстка сломана): точечные правки генерации ТВ-вариантов; проверка: интерфейс пригоден к использованию на ТВ

## Workflow follow-up

- Закоммитить изменения и запушить в личный приватный репозиторий `eddrep/tubehaus-private` (публичный форк `origin` не трогаем; remote `private` уже добавлен).
- После проверки на ТВ архивировать change (`openspec-archive-change`), чтобы спека `old-tv-es5-build` перешла в `openspec/specs/`.
