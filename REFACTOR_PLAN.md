# План рефакторинга mneme-plugin

Статус: этап 1 (изучение) закончен 2026-12-17. Ждёт подтверждения, ничего не изменено.
База: `main` @ `57b7f00`. Находки, которые не исправляются по ходу, лежат в `REFACTOR_NOTES.md`.

## 1. Сводка

### Что в репозитории

- Маркетплейс `mneme-marketplace` (`.claude-plugin/marketplace.json`) из **двух** плагинов: `mneme`
  (`./plugin`, 0.2.81) и `figura` (`./figura`, 0.1.5, PDF-документы с диаграммами D2). Задача
  называет только mneme, поэтому объём по figura вынесен в вопросы.
- Плагин mneme:
  - `plugin.json` объявляет MCP-сервер `memory` с командой `${CLAUDE_PLUGIN_ROOT}/bin/launch.sh`;
  - `hooks.json` содержит 5 команд на 4 события;
  - 14 скиллов, 7101 строка текста;
  - 9 скриптов в `plugin/scripts`, 2 файла в `plugin/bin` (загрузчик и пин релиза).
- Адаптер OpenCode `opencode/` содержит 14 команд и 2 скилла. Они **генерируются** из `plugin/skills`
  скриптом `scripts/build-opencode.mjs`, а `check-opencode-adapter.mjs` сверяет их с генератором.
  `opencode/plugin.js` повторяет хуки на JS.
- Проектный скилл `.claude/skills/skill-contract-change` описывает порядок правки контракта скилла.
- Инфраструктура разработки:
  - `scripts/` содержит 60 файлов на верхнем уровне: 41 шаг `npm test`, инструменты релиза и общие модули;
  - `scripts/fixtures` содержит 91 файл;
  - `scripts/guard-mutations` содержит 26 модулей мутаций.
- `docs/` и `CLAUDE.md` в `.gitignore`. Проектного `CLAUDE.md` на диске нет.
- История: 279 коммитов с 2026-07-07, из них 68 от бота (поднятие версии, пин движка).

### Стек скриптов

- POSIX sh: `plugin/bin/launch.sh`, `plugin/scripts/session-orient.sh`, `diary-due.sh`,
  `design-server.sh`, figura `bin/launch.sh` и `bin/figura`. На bash написан только `scripts/reinstall.sh`.
- Node без зависимостей, ESM. В `package.json` нет `dependencies`. На Node написаны все `check-*`,
  `design-lint.mjs`, `project-graph.mjs`, `session-tokens.mjs`.
- CI (`.github/workflows/ci.yml`): ubuntu, node 22. Шаги: `npm test`, shellcheck по 6 shell-файлам
  бандлов, `check-release-integrity.mjs`, `figura-e2e.mjs` и auto-bump версии на `main`.
  `release-sync.yml` принимает релиз движка и записывает пин. `pages.yml` публикует лендинг.

### Команды проверки и исходное состояние

Прогон на macOS с node 24.22.1, `main` @ `57b7f00`. Последний CI на этом коммите зелёный
(run 49874762315, попытка 2).

| Команда | Результат |
|---|---|
| `npm test` (41 шаг через `&&`) | **красный** с первого раза: `check-opencode-plugin.mjs`, случаи P10, P11. 26 шагов после него не запускались |
| каждый из 41 шагов отдельно | 41/41 зелёные, около 4,5 мин (самые долгие: `run-opencode-guards.sh` 74 с, `check-design-server.sh` 38 с) |
| `node scripts/check-opencode-plugin.mjs` ×10 | 8 зелёных, 2 красных (P10, P11, P12, каждый раз другие случаи), около 19 с на прогон. Проверка **нестабильна** |
| `shellcheck` по 12 shell-файлам | 11 чистых. `scripts/check-launcher.sh:60`: SC1073/SC1072 (директива не разбирается), SC1009, SC2016 |
| `claude plugin validate .` / `plugin` / `figura` | exit 0 / 0 / 0 |
| то же с `--strict` | exit 1 / 1 / 0. Предупреждения: у маркетплейса нет description; `${CLAUDE_PLUGIN_ROOT}` без кавычек в `hooks.json:8` |
| `check-release-integrity.mjs` (скачивает ассеты релиза), `figura-e2e.mjs` (реальные d2, Chromium, poppler) | только в CI, локально **не запускал** |

## 2. Карты

### 2.1 Скилл → MCP-инструменты (`allowed-tools`)

Пишут в память `remember` (только ставит в очередь staging), `staging_resolve` (решение человека по
цифре), `map_put` / `map_delete` (карта, по цифре в `/mneme:map`), `note_retire`, `corpus_adopt`.
Инструменты `workflow_*` пишут журнал прогона.

| Скилл | Выдано | Пишет в память |
|---|---|---|
| arch | recall, remember, map_list | remember, только по просьбе |
| design | recall, remember, staging_list, staging_resolve | remember, staging_resolve |
| design-server | (нет MCP) | нет |
| dev | workflow_start, workflow_step, workflow_spec, map_list | через движок: harvest → staging |
| diary | diary_facts, recall, remember, staging_list, staging_resolve, notes_list | remember, staging_resolve |
| fix | recall, remember, staging_list, staging_resolve, notes_list, workflow_migrate, workflow_abandon | remember, staging_resolve |
| grill | recall | нет |
| grill-agent | recall, remember, staging_list, staging_resolve | remember, staging_resolve |
| map | map_list, map_put, map_delete, diary_facts, workflow_spec | map_put, map_delete |
| migrate | workflow_migrate, workflow_abandon | нет |
| plan | recall, remember, map_list, staging_list, staging_resolve, notes_list, workflow_migrate, workflow_abandon | remember, staging_resolve |
| prompt | (нет MCP) | нет |
| resume | workflow_survey, workflow_spec | нет |
| setup | recall, remember, stats, staging_list, staging_resolve, notes_list, corpus_adopt, note_retire | remember, staging_resolve, corpus_adopt, note_retire |

Инструменты, которые названы в тексте, но не выданы, во всех найденных случаях стоят в запретах.
Например, `map_put` / `map_delete` в arch и plan помечены как FORBIDDEN.

### 2.2 Что повторяется между скиллами

- 121 различная длинная строка (больше 50 символов) повторена дословно, всего 342 вхождения.
  Больше всего общих строк у fix (74 из 278), plan (75 из 597), diary (60 из 267), dev (40 из 939).
- Это объявленные реплики, а не случайный копипаст:
  - TOKEN-LINE в 9 скиллах: у 8 текст совпадает побайтно, у grill-agent отличается только перенос строк;
  - MENU-CONTEXT в 7 скиллах;
  - контракт курирования в design, diary, fix и plan;
  - HOLDER-EXIT: определён в migrate, повторён в plan и fix. У migrate 17 строк, у реплик 15;
  - ANCHOR-LIST и DIFF RULE: определены в map, повторены в dev и plan;
  - RESOLVE-INDEX и SPEC-LINE-SHAPES.
- Зачем они нужны: «only one skill's text is loaded at runtime» (`scripts/check-skill-handoff.mjs:6-8`).
  Синхронность реплик проверяется автоматически. Это делают проверки (d), (f) и другие в
  `check-skill-handoff.mjs`, а также страж снимков `check-contract-snapshots.mjs` с 11 пунктами в
  `scripts/fixtures/contract-items`.

### 2.3 Что делают хуки, по шагам

- **SessionStart, команда 1** (`hooks.json:8`, timeout 120 с):
  - `launch.sh --warm`. Если есть локальная сборка, выход 0;
  - нет пина, выход 0;
  - иначе загрузчик определяет платформу, при промахе кэша скачивает бинарник и проверяет сумму, затем выход 0 без exec.
- **SessionStart, команда 2** (`hooks.json:14`, 15 с):
  - защита: существует `$HOME/.mneme/*/manifest.json`, иначе выход 0;
  - `session-orient.sh` вызывает `launch.sh survey --brief` и берёт первую строку;
  - экранирует `\` и `"`;
  - печатает `{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":L},"systemMessage":L}`;
  - любой сбой даёт пустой stdout и выход 0.
- **UserPromptSubmit** (`hooks.json:51`, 2 с):
  - та же защита;
  - `diary-due.sh` вызывает `launch.sh diary --brief`;
  - печатает `{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":L}}`, без `systemMessage`.
- **PostToolUse `Edit|Write|MultiEdit`** (`hooks.json:27`, 5 с) и **Stop** (`hooks.json:39`, 15 с):
  - `[ -d design ]`, иначе ничего;
  - есть node: `design-lint.mjs --hook` читает событие из stdin и отдаёт совет в
    `hookSpecificOutput.additionalContext`, повторы в сессии отсеиваются по файлу состояния;
  - node нет: один раз печатается `systemMessage`, маркер `~/.mneme/design-lint-no-node`.

### 2.4 Откуда берутся бинарники и как проверяются

- **Пин** `plugin/bin/release.json` хранит `engine_version`, `plugin_version`, `base_url` и `sha256`
  для 4 платформ. Как он появляется:
  - движок присылает `repository_dispatch`;
  - `check-release-integrity.mjs` скачивает ассеты и сверяет хэши **до** правки;
  - `generate-release-pin.mjs` пишет пин;
  - патч-версия плагина поднимается, и пин пере-штампуется.
- **Загрузчик** `plugin/bin/launch.sh`, порядок:
  1. Локальная сборка `bin/mneme` рядом с загрузчиком.
  2. Наличие пина.
  3. Платформа по `uname`.
  4. Разбор плоского пина через `sed` (`:81-83`).
  5. Кэш `~/.mneme/bin/<engine_version>/mneme-<target>`.
  6. При промахе кэша: `curl` во временный файл `.mneme-<target>.<pid>`, сверка `sha256sum` или
     `shasum` **до** `chmod +x` (`:128-136`), атомарный `mv`. Перед стартом удаляются временные
     файлы мёртвых загрузчиков, сигналы перехватываются.
- **Проверки:**
  - `check-launcher.sh`: 14 сценариев с подменённым `curl`. Среди них скачивание с верной суммой
    (сценарий 3) и несовпадение суммы, при котором файл удаляется и выводится именованная ошибка (сценарий 4);
  - `check-release-pin.mjs`;
  - `validate-manifests.mjs` проверяет, что `plugin_version` пина равна версии `plugin.json`;
  - CI-шаг `check-release-integrity.mjs`.
- У figura та же схема для бинарника d2: `figura/bin/launch.sh`, `figura/bin/release.json`,
  `check-figura-launcher.sh`.

## 3. Проблемы, по тому, насколько мешают

1. **Нестабильная проверка в цепочке.** `scripts/check-opencode-plugin.mjs` краснеет примерно 1 раз
   из 5. Случаи P10 LINT-AFTER-EDIT, P11 LINT-ON-IDLE и P12 FAIL-OPEN, например «node calls:
   expected 2, observed 1». Цепочка `&&` обрывается на ней. Пока это так, страховка после каждого
   шага будет давать ложные красные. Причину не исследовал.
2. **`package.json:5`**: 41 шаг в одной строке через `&&`.
   - Строку трудно читать.
   - Прогон останавливается на первом красном и не показывает, что успело пройти.
   - `scripts/check-run-opencode-guards.mjs:72` разбирает эту строку через `split(' && ')`, то есть
     её формат стал скрытым контрактом.
3. **`scripts/check-skill-handoff.mjs`**: 2218 строк, 32 проверки от (a) до (af) в одном файле.
   - Это самый часто правимый файл не из бота: 39 изменений с сентября.
   - Любая правка контракта скилла проходит через него.
   - На него нацелены 15 модулей `scripts/guard-mutations/check-skill-handoff-*.mjs`.
4. **`plugin/hooks/hooks.json:27` и `:39`**: одна и та же shell-строка около 420 символов в
   PostToolUse и в Stop. Отличаются только `timeout` и `statusMessage`.
   - Текст уведомления повторён ещё и в `opencode/plugin.js:21-23`.
   - shellcheck эту строку не видит: CI проверяет только файлы.
5. **Документация бандла отстала от кода.**
   - `plugin/README.md:17` называет только SessionStart и UserPromptSubmit, хуков design-lint там нет.
   - `:11-23`: в схеме папок нет `scripts/`.
   - `:43` описывает защиту `[ -d "$HOME/.mneme" ]`, а в `hooks.json:14` и `:51` проверяется
     `$HOME/.mneme/*/manifest.json`.
   - `:73` говорит «ten mocked scenarios», а в `check-launcher.sh:3` их fourteen.
6. **Размер скиллов.** dev 1283 строки, plan 804, design 707. Документация Claude Code советует
   «Keep SKILL.md under 500 lines» и выносить справочное в файлы рядом. Здесь вынос был бы смысловой
   правкой (см. §6, С2).
7. **Два способа сослаться на файл плагина.** 10 скиллов пишут `<base-dir-скилла>/../../scripts/…`
   (24 места), design пишет `${CLAUDE_PLUGIN_ROOT}/…` (11 мест).
8. **`scripts/check-launcher.sh:60` не проходит shellcheck**: ошибка разбора директивы.
   CI гоняет shellcheck только по 6 файлам бандлов, поэтому `scripts/*.sh` не проверяются.
9. **Одна логика поднятия версии в двух местах:** `.github/workflows/release-sync.yml:41-48`
   (inline node) и `scripts/auto-bump.mjs:55-62`.
10. Отмечаю, но не предлагаю:
    - шаблон сбора ошибок (`const failures = []` … `FAILED:`) повторён в 37 скриптах, временные
      каталоги создаются в 29. Это короткий тривиальный код, и правило проекта «три похожих строки
      лучше преждевременной абстракции» говорит его не выносить;
    - frontmatter оформлен по-разному: description то в кавычках, то без, у arch с заглавной буквы.
      Это контракт, его не трогаю.

## 4. Целевая структура

```
package.json                    test → node scripts/run-gates.mjs  (было: 41 шаг через &&)
scripts/run-gates.mjs           НОВЫЙ: список шагов в одном массиве, тот же порядок, остановка на первом красном
scripts/refactor-safety.mjs     НОВЫЙ: страховочный набор этапа 2
scripts/fixtures/refactor-baseline/   НОВЫЙ: эталоны, снятые на 57b7f00
plugin/hooks/hooks.json         PostToolUse и Stop вызывают один скрипт (было: две копии строки)
plugin/scripts/design-lint-hook.sh    НОВЫЙ: та же логика, что в строке hooks.json:27/:39
scripts/check-skill-handoff.mjs точка входа на том же пути, тот же вывод и коды выхода   (шаг 4, по решению)
scripts/skill-handoff/<группа>.mjs    проверки, разложенные по группам                  (шаг 4, по решению)
plugin/skills/*/SKILL.md        без изменений
scripts/ (плоская)              без переноса по подпапкам
```

Почему так лучше:

- список проверок становится читаемым массивом, а не строкой на 2,5 тыс. символов;
- самый правимый файл разбит по проверкам, и правка контракта трогает один модуль;
- у хука одна копия команды, и она проверяется shellcheck;
- документация совпадает с кодом.

Поведение для пользователя не меняется:

- тексты скиллов остаются побайтно теми же;
- вывод хуков сверяется с эталоном;
- загрузчик и пин не трогаются.

Чего план сознательно не делает и почему:

- **Не выносит реплики в общие файлы.** Справочный файл попадает в контекст, только если модель его
  прочтёт. Значит, правило, которое сейчас всегда перед глазами, стало бы правилом «если прочтёт»,
  а это смысловая правка. Кроме того:
  - у resume нет права Read;
  - генератор OpenCode копирует только SKILL.md;
  - стражи читают SKILL.md.

  Синхронность реплик уже проверяют тесты.
- **Не переставляет разделы скиллов.** Структура уже единая: Arguments → Permissions → Procedure →
  Output format → Rules. Порядок внутри закреплён стражами, например «its item after Submit» или
  «named before MAP-HANDOFF in the terminal».
- **Не раскладывает `scripts/` по подпапкам.** Пути зашиты в `package.json`, `ci.yml`,
  `check-workflows.mjs`, рецепт `skill-contract-change` и модули мутаций. Кроме того, к ним
  привязана память mneme: раздел карты `gate-chain` держит 25 путей в `scripts/`, раздел `scripts`
  ещё 5. После переноса эти якоря станут мёртвыми, а их починка требует записи в память через
  человеческий шлюз.
- **Не вводит общий модуль отчёта для 37 скриптов** (см. п. 10 раздела 3).

## 5. Шаги, от наименее рискованного

Каждый шаг идёт отдельным коммитом в ветке `refactor/maintainability`. Перед каждым коммитом
показывается меню коммита из CLAUDE.md. Шаг готов только при зелёном `node scripts/refactor-safety.mjs`.

### Шаг 0. Ветка и страховочный набор (этап 2)

- **Что:** `scripts/refactor-safety.mjs` и эталоны в `scripts/fixtures/refactor-baseline/`, снятые на
  `57b7f00`. Набор проверяет:
  1. JSON всех манифестов (`marketplace.json`, оба `plugin.json`, `hooks.json`, оба `release.json`,
     оба `package.json`) и frontmatter всех SKILL.md (plugin, figura, opencode, .claude).
  2. `claude plugin validate` для `.`, `plugin`, `figura`: exit 0, а список предупреждений равен эталону.
  3. Пути существуют:
     - `${CLAUDE_PLUGIN_ROOT}/…` в `hooks.json` и `plugin.json`, `source` маркетплейса;
     - `<base-dir-скилла>/../../scripts/…` и `${CLAUDE_PLUGIN_ROOT}/…` в скиллах;
     - пути скриптов в `package.json` и workflow;
     - относительные ссылки в README.
  4. shellcheck по всем отслеживаемым shell-файлам: набор замечаний не больше эталона.
     Эталон содержит известную ошибку `check-launcher.sh:60`.
  5. Все шаги `npm test` по отдельности. Как быть с нестабильной проверкой, см. вопрос 2.
  6. Хуки на тестовом входе, вывод сравнивается с эталоном:
     - команды выполняются ровно в том виде, как записаны в `hooks.json`, на копии `plugin/`
       с поддельным `bin/mneme`;
     - `HOME` берётся с манифестом корпуса и без него;
     - строки от «движка» включают `"` и `\`;
     - для design-lint: нет `design/`, есть `design/` с находкой, нет node (первый и второй раз);
     - сравниваются stdout, код выхода и созданные файлы.
  7. SHA256:
     - `check-launcher.sh`, сценарии с верной суммой (принимается) и неверной (отклоняется, файл удалён);
     - хэши обоих `release.json` и поля `version` равны эталону побайтно.
  8. Снимок контрактов:
     - имена скиллов, `description`, `allowed-tools`, `disable-model-invocation`;
     - имена MCP-инструментов в тексте каждого скилла;
     - имя MCP-сервера, события, матчеры, `timeout` и `statusMessage` хуков;
     - побайтный хэш каждого SKILL.md и дерева `opencode/command`, `opencode/skills`;
     - human-gated: набор пишущих инструментов у каждого скилла не растёт.
- **Файлы:** `scripts/refactor-safety.mjs`, `scripts/fixtures/refactor-baseline/*`, `REFACTOR_PLAN.md`, `REFACTOR_NOTES.md`.
- **Риск:** для плагина нет, бандл не трогается.
- **Готово, когда:** `node scripts/refactor-safety.mjs` на `57b7f00` даёт exit 0 и строку
  «refactor-safety: N checks passed». Плюс самопроверка: временная порча копии (description,
  release.json, строка хука) краснеет с понятной причиной.

### Шаг 1. Документация бандла совпадает с кодом

- **Что:** исправить 4 устаревших места в `plugin/README.md` из п. 5 раздела 3. Это исправление
  ошибки в документации, поэтому нужно ваше «да» (вопрос 5).
- **Файлы:** `plugin/README.md`.
- **Риск:** низкий. Правка только в документации, хотя на `main` она тоже вызовет auto-bump (см. вопрос 3).
- **Готово, когда:**
  - `node scripts/refactor-safety.mjs` даёт exit 0;
  - `grep -c 'manifest.json' plugin/README.md` ≥ 1;
  - `grep -c 'PostToolUse' plugin/README.md` ≥ 1.

### Шаг 2. Список проверок вместо строки `&&`

- **Что:** `scripts/run-gates.mjs` экспортирует массив шагов и выполняет их по порядку.
  - Остановка на первом красном, exit 1, как сейчас.
  - Перед каждым шагом печатается его имя.
  - `package.json` → `"test": "node scripts/run-gates.mjs"`.
  - `check-run-opencode-guards.mjs:72` берёт список из модуля, а не из строки.
- **Файлы:** `package.json`, `scripts/run-gates.mjs`, `scripts/check-run-opencode-guards.mjs`.
- **Риск:** низкий-средний. Точка входа CI и `reinstall.sh` остаётся прежней, `npm test`.
- **Готово, когда:**
  - `npm test` даёт exit 0, и в выводе есть все 41 строки шагов в прежнем порядке;
  - сценарий набора «шаг принудительно красный» даёт exit 1 и не запускает следующие шаги;
  - `node scripts/check-run-opencode-guards.mjs` даёт exit 0.

### Шаг 3. Одна команда design-lint-хука

- **Что:** логика строки `hooks.json:27` и `:39` переносится в `plugin/scripts/design-lint-hook.sh`.
  - Скрипт сам находит свой каталог, как `session-orient.sh`.
  - Обе группы вызывают `sh "${CLAUDE_PLUGIN_ROOT}/scripts/design-lint-hook.sh"`.
  - `timeout` и `statusMessage` остаются прежними.
  - В CI добавляется shellcheck нового файла.
- **Файлы:** `plugin/hooks/hooks.json`, `plugin/scripts/design-lint-hook.sh`, `.github/workflows/ci.yml`,
  при необходимости `scripts/check-workflows.mjs` и `scripts/check-diary-hook.mjs` (они закрепляют
  группы хуков), `plugin/README.md`.
- **Риск:** средний.
  - Меняется бандл, поэтому после слияния в `main` CI поднимет версию плагина, а это контракт (вопрос 3).
  - Формат вывода SessionStart не затрагивается.
- **Готово, когда:**
  - эталонный вывод хуков совпадает во всех сценариях п. 6 шага 0;
  - `shellcheck plugin/scripts/design-lint-hook.sh` даёт exit 0;
  - `claude plugin validate plugin` даёт exit 0, и предупреждений не больше эталона;
  - `node scripts/check-design-lint.mjs` и `node scripts/check-opencode-plugin.mjs` дают exit 0.

### Шаг 4. Разбить `check-skill-handoff.mjs` (только по вашему решению, вопрос 4)

- **Что:** проверки по группам переезжают в `scripts/skill-handoff/<группа>.mjs`. Файл
  `scripts/check-skill-handoff.mjs` остаётся точкой входа на том же пути, с тем же выводом и теми же
  кодами выхода. Одна группа идёт одним коммитом (4.1 … 4.n), план уточню перед стартом.
- **Файлы:** `scripts/check-skill-handoff.mjs`, `scripts/skill-handoff/*`. Если шаг делаем, нужна ещё
  смысловая правка рецепта `.claude/skills/skill-contract-change/SKILL.md` (§6, С3).
- **Риск:** средний-высокий. Это самый большой дифф, и правка идёт в тесте, который проверяет другие тесты.
  - Есть противоречие с решением `/mneme:arch` от 2026-12-16 (вариант C): закрепления постепенно
    переезжают в снимки, и этот файл и так будет худеть.
  - Мой совет: шаг не делать или отложить.
- **Готово, когда:**
  - stdout и код выхода `node scripts/check-skill-handoff.mjs` побайтно равны эталону;
  - все 15 модулей `node scripts/prove-guard-mutations.mjs scripts/guard-mutations/check-skill-handoff-*.mjs`
    дают PROVEN;
  - `node scripts/refactor-safety.mjs` даёт exit 0.

### Шаг 5. Завершение (этап 4)

- Полный прогон набора и сравнение с разделом 1.
- Локальная установка, способ см. в вопросе 6.
- Правка README там, где поменялась структура.
- Итоговый отчёт.

## 6. Предлагаемые смысловые правки текстов скиллов (не применяю без «да»)

**С1. Ссылки на скрипты бандла через `${CLAUDE_PLUGIN_ROOT}`.** 10 скиллов, 24 места.

Было (`plugin/skills/map/SKILL.md`, TOKEN-LINE):

```
`node <base-dir-скилла>/../../scripts/session-tokens.mjs --cwd <корень-проекта>` and paste its
```

Стало:

```
`node "${CLAUDE_PLUGIN_ROOT}/scripts/session-tokens.mjs" --cwd <корень-проекта>` and paste its
```

- **Причина:** документация Claude Code подставляет `${CLAUDE_PLUGIN_ROOT}` в скиллах плагина, и
  design уже так пишет. Модель получит готовый путь вместо того, чтобы собирать его из каталога скилла.
- **Против:**
  - в OpenCode такой подстановки нет, поэтому `build-opencode.mjs` нужно правило замены;
  - реплики TOKEN-LINE закреплены в `check-skill-handoff.mjs`;
  - строки prompt `<base-dir-скилла>/../<имя>/SKILL.md` указывают на соседний скилл, у них другая форма.

**С2. Вынести справочные разделы dev и plan в файлы рядом**, чтобы SKILL.md был короче 500 строк.

Было: `## OUTPUT-GRAMMAR` целиком в `dev/SKILL.md`.
Стало: `Read ${CLAUDE_SKILL_DIR}/output-grammar.md before the first render.`

- **Причина:** рекомендация документации.
- **Против:**
  - справочный файл грузится, только когда модель его прочтёт, поэтому норма становится необязательной;
  - соседние скиллы ссылаются на «dev's OUTPUT-GRAMMAR»;
  - генератор OpenCode и стражи читают только SKILL.md.
- **Мой совет:** не делать.

**С3. Рецепт `skill-contract-change`, шаг 3.** Только если делаем шаг 4.

Было: «In `scripts/check-skill-handoff.mjs`: the check's letter in the header comment, …».
Стало: «In the module of its group under `scripts/skill-handoff/` (the entry
`scripts/check-skill-handoff.mjs` lists every letter in its header comment): …».

Структурная правка, которую предлагаю, но не считаю нужной: TOKEN-LINE в
`grill-agent/SKILL.md:265-270` перенести так же, как в остальных 8 скиллах. Слова не меняются.
Польза близка к нулю, а OpenCode при этом пересобирается.

## 7. Вопросы

1. **figura** в том же маркетплейсе и репозитории. Входит ли она в рефакторинг, или трогаю только mneme
   (а figura только прогоняется в страховке)?
2. **Нестабильная `check-opencode-plugin.mjs`.** Варианты:
   - (а) сначала отдельным шагом исправить сам тест. Это исправление ошибки, то есть исключение из правила;
   - (б) набор перезапускает только её, до 3 раз, и явно пишет «нестабильна, прошла с N-й попытки»;
   - (в) исключить её из набора.

   Советую (а) или (б).
3. **Auto-bump.** Шаги 1 и 3 меняют `plugin/`. После слияния ветки в `main` CI
   (`scripts/auto-bump.mjs:50-52`, любое изменение под `plugin/`, README тоже) сам поднимет
   патч-версию в `plugin.json` и пере-штампует `plugin_version` в `plugin/bin/release.json`.
   Версии движка и суммы SHA256 при этом не меняются. Это допустимо, или ветка остаётся неслитой до
   вашего решения? В самой ветке я версии не трогаю: страховка проверяет оба файла побайтно.
4. **Шаг 4** (разбиение `check-skill-handoff.mjs`): делать, отложить или не делать?
5. **Шаг 1** (исправление устаревшего `plugin/README.md`): делать в рамках рефакторинга или только записать в заметки?
6. **Локальная установка на этапе 4.** Сейчас стоит `mneme@mneme-marketplace` 0.2.81 из GitHub в
   области user, и его используют эта и ещё одна живая сессия. Переустановка из рабочей папки
   (`npm run reinstall`) заменит его в обеих. Варианты:
   - (а) я запускаю `claude --plugin-dir <ветка>/plugin` в отдельной одноразовой сессии. Флаг
     действует только на эту сессию. Если Claude Code сообщит о конфликте с установленным mneme,
     я остановлюсь и спрошу, ничего не отключая;
   - (б) вы проверяете вручную по моему списку команд;
   - (в) переустановка, затем откат на GitHub-версию.
7. **Предупреждения `--strict`** (кавычки вокруг `${CLAUDE_PLUGIN_ROOT}` в `hooks.json:8`,
   description маркетплейса): оставить, как есть по контракту, или исправить отдельно после рефакторинга?
8. **Смысловые правки С1 и С2:** какие из них брать, если брать вообще?

Мои рекомендации по вопросам:

1. Только mneme, а figura только прогоняется в страховке.
2. Вариант (б). Чинить тест по ходу значит исправлять баг, а он записан в заметки как Н1.
3. Ветка остаётся неслитой до вашего решения.
4. Не делать.
5. Делать.
6. Вариант (а).
7. Оставить как есть и записать в заметки (уже записано как Н4 и Н8).
8. Ни одну сейчас.

## Решения по вопросам (2026-12-17)

План утверждён вместе с рекомендациями из раздела 7:

1. figura только прогоняется в страховке.
2. Нестабильная проверка перезапускается до 3 раз и явно помечается UNSTABLE.
3. Ветка остаётся неслитой до решения.
4. Шаг 4 не делаем.
5. Шаг 1 делаем.
6. Локальная проверка через `--plugin-dir` в отдельной сессии.
7. Предупреждения `--strict` остаются как есть.
8. Смысловые правки С1 и С2 не берём.

## Страховочный набор: как пользоваться

После слияния в `main` и подъёма версии до 0.2.82 набор и его эталон удалены из репозитория: эталон
закреплял `plugin.json` и `release.json` версии 0.2.81. Последняя версия набора лежит в `b54eaaf`,
вернуть её можно через `git show b54eaaf:scripts/refactor-safety.mjs`. Описание ниже относится к ней.

- `node scripts/refactor-safety.mjs` проверяет все разделы, около 5 минут. Exit 0 означает зелёный,
  1 красный, 2 нет эталона или ошибка в аргументах.
- `node scripts/refactor-safety.mjs --self-test` портит копию дерева 10 способами и ждёт, что каждый
  раз покраснеет нужный раздел и назовёт причину. Около 20 с.
- `node scripts/refactor-safety.mjs --record` пишет эталон `scripts/fixtures/refactor-baseline/baseline.json`.
  Поверх существующего эталона запись не делается.

Разделы набора:

- `manifests`: JSON манифестов и frontmatter.
- `references`: пути из манифестов, хуков, скиллов, `package.json`, workflow и README.
- `contracts`: имена, description, allowed-tools, имена MCP-инструментов, пишущие гранты, побайтные
  хэши SKILL.md и команд OpenCode, `plugin.json`, `marketplace.json`, форма хуков.
- `binaries`: побайтные хэши пинов, загрузчиков и манифестов, а также настоящий запуск `launch.sh`
  со скачиванием через `file://`. С верной суммой бинарник устанавливается и запускается, с неверной
  выход ненулевой, ошибка называет `checksum mismatch`, кэш пуст.
- `hooks`: 28 сценариев. Команды берутся из `hooks.json` как есть, выполняются через `/bin/sh -c`
  на копии `plugin/` с поддельным движком; сравниваются stdout, код выхода и созданные файлы.
- `validator`: `claude plugin validate` в обычном режиме и с `--strict` для `.`, `plugin` и `figura`.
- `shellcheck`: число замечаний по файлу и коду не растёт.
- `gates`: список шагов равен эталону, каждый шаг выполняется отдельно.

Границы набора:

- Раздел `validator` зависит от версии Claude Code. Эталон снят на 2.1.351. Если раздел покраснел
  после автообновления CLI, сначала нужно проверить `claude --version`.
- Хуки проверяются на macOS `/bin/sh` и в CI не запускаются.
- `figura-e2e.mjs` и `check-release-integrity.mjs` в набор не входят, они остаются в CI.
- Самопроверка портит только 5 быстрых разделов. Разделы `validator`, `shellcheck` и `gates`
  вызывают внешние инструменты и самопроверкой не покрыты.

## Прогресс

| Шаг | Статус | Коммит |
|---|---|---|
| Этап 1. Изучение | готово, 2026-12-17 | — |
| 0. Страховочный набор | готово: эталон на 57b7f00, самопроверка 10/10, полный прогон 8/8 зелёный | cddbd68 |
| 1. README бандла | готово: 4 места, набор 8/8 зелёный | 9848391 |
| 2. run-gates | готово: npm test 41/41 зелёный (второй запуск, первый упал на Н1 P11), порядок шагов равен цепочке HEAD, набор 8/8 зелёный | eea121c |
| 3. design-lint-hook.sh | готово: вызов /bin/sh по решению после шага 2, проверка design/ осталась в hooks.json (GUARD-ORDER); набор 8/8 зелёный со второго прогона, первый упал на Н14; самопроверка 10/10 | cc7ded6 |
| 4. Разбиение check-skill-handoff | не делаем (решение 4) | — |
| 5. Завершение | готово: README бандла называет run-gates.mjs; локальная проверка (ниже); финальный прогон: npm test 41/41, набор 8/8, самопроверка 10/10 | (этот коммит) |

## Локальная проверка установки (этап 4, 2026-12-17)

Одноразовая сессия без сохранения:
`claude -p "Ответь одним словом: ok" --plugin-dir <репозиторий>/plugin --output-format stream-json --verbose --include-hook-events --no-session-persistence --max-turns 1`,
Claude Code 2.1.351, ветка на `cc7ded6`, стоимость сессии $0.22.

Проверено запуском:

- Плагин загрузился из ветки: `mneme`, путь `<репозиторий>/plugin`, источник `mneme@inline`, версия 0.2.81.
  Установленный `mneme@mneme-marketplace` в списке плагинов сессии отсутствует, то есть конфликта нет:
  `--plugin-dir` занял его место. Ничего не отключалось.
- MCP-сервер `plugin:mneme:memory` в статусе `connected`, сессия получила 20 инструментов `mcp__plugin_mneme_memory__*`.
- Видны 14 скиллов и команд `mneme:*`: arch, design, design-server, dev, diary, fix, grill, grill-agent,
  map, migrate, plan, prompt, resume, setup.
- SessionStart: все 5 хуков сессии завершились с кодом 0. Два из них принадлежат mneme (у boss ещё два,
  у пользовательских настроек один). Строка ориентации пустая, потому что на ветке нет незавершённого прогона.
- UserPromptSubmit: хук mneme вернул `additionalContext` со строкой дневника, `systemMessage` нет.
- Stop: единственный Stop-хук среди загруженных плагинов принадлежит mneme. Он прошёл через новую обёртку
  `design-lint-hook.sh` в репозитории с `design/`, завершился с кодом 0 и без вывода: в сессии не было правок.

Не проверено:

- PostToolUse вживую: в сессии не было правок. Поведение этого хука проверено только сценариями
  страховочного набора через `/bin/sh -c`.
- Строка ориентации с содержимым: для неё нужен незавершённый прогон на ветке, а создавать его ради проверки
  значит писать в корпус.
- Установка из маркетплейса GitHub: ветка не запушена.
- figura из ветки: в сессии загружена установленная figura 0.1.5, а ветка figura не меняет.
- Автоподнятие версии в CI после слияния: ветка не слита.

