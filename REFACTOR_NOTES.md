# Находки рефакторинга (не исправлены)

По условию задачи баги и сомнительные места не исправляются по ходу работы, а записываются сюда.
У каждой находки есть место, способ проверки и статус проверки. «Проверено» означает, что находка
подтверждена запуском или чтением кода. «Не подтверждено» означает вывод из документации, который
запуском не проверялся.

## Н1. Нестабильная проверка `scripts/check-opencode-plugin.mjs`

- **Где:** случаи P10 LINT-AFTER-EDIT, P11 LINT-ON-IDLE, P12 FAIL-OPEN.
- **Как проверено:** 10 прогонов подряд на macOS, node 24.22.1, `main` @ `57b7f00`. 8 зелёных, 2 красных.
  В первом прогоне `npm test` она тоже покраснела, и цепочка оборвалась.
- **Примеры строк:**
  - «P11 LINT-ON-IDLE «an idle session whose finding the edit already showed»: node calls: expected 2, observed 1»;
  - «P10 LINT-AFTER-EDIT «an advice longer than one read of the pipe, in multi-byte characters»: the advice of 100000 «—» reached the tool output damaged».
- **Статус:** проверено. Причину не исследовал. Красные случаи меняются от прогона к прогону, поэтому
  вероятнее всего это гонка по времени в тесте или в `opencode/plugin.js`.

## Н2. `scripts/check-launcher.sh:60` не проходит shellcheck

- **Вывод shellcheck 0.11.0:**
  - «SC1073 (error): Couldn't parse this shellcheck directive»;
  - «SC1072 (error): Expected '=' after directive key».

  Строка: `# shellcheck disable=SC2016 -- the ${1:+ }$* must reach …`.
- **Почему не видно в CI:** CI запускает shellcheck только по 6 файлам бандлов, `scripts/*.sh` не проверяются.
- **Статус:** проверено. В памяти проекта уже записано как открытый пункт.

## Н3. `plugin/README.md` расходится с кодом

- `:17`: в списке хуков нет PostToolUse и Stop (design-lint, `hooks.json:22-44`).
- `:11-23`: в схеме бандла нет каталога `scripts/`.
- `:43`: описана защита `[ -d "$HOME/.mneme" ] || exit 0`, а в `hooks.json:14` и `:51` стоит
  `set -- "$HOME"/.mneme/*/manifest.json; [ -f "$1" ] || exit 0`.
- `:73`: «the launcher's ten mocked scenarios», а в `scripts/check-launcher.sh:3` «fourteen behavioural scenarios».
- **Статус:** проверено чтением.

## Н4. `${CLAUDE_PLUGIN_ROOT}` без кавычек в `plugin/hooks/hooks.json:8`

- **Суть:** `"command": "${CLAUDE_PLUGIN_ROOT}/bin/launch.sh --warm"`. Если в пути установки есть
  пробел, команда разобьётся на слова, и прогрев кэша не сработает. Остальные команды `hooks.json`
  берут путь в кавычки.
- **Статус:** проверено. `claude plugin validate plugin --strict` выдаёт предупреждение и exit 1.
  Отдельно на пути с пробелом не воспроизводил.

## Н5. Часть `MultiEdit` в матчере `hooks.json:23` ничего не ловит

- **Суть:** в таблице встроенных инструментов Claude Code (`docs/en/tools-reference`) инструмента
  `MultiEdit` нет. Части `Edit` и `Write` работают.
- **Статус:** не подтверждено запуском, вывод сделан по документации.

## Н6. Stop-хук отдаёт `hookSpecificOutput` с `hookEventName: "Stop"`

- **Где:** `plugin/scripts/design-lint.mjs:414-419`, `hooks.json:39`.
- **Суть:** документация называет Stop среди событий, где `additionalContext` доходит до модели. Но
  схему `hookSpecificOutput` именно для Stop в полученном тексте подтвердить не удалось.
- **Статус:** не подтверждено. Проверить живьём: в проекте с `design/` после правки увидеть совет в конце хода.

## Н7. Таймаут 2 с у UserPromptSubmit (`hooks.json:52`)

- **Суть:** если бинарника движка нет в кэше, `diary-due.sh` → `launch.sh diary --brief` может не
  уложиться в 2 с, и Claude Code отменит хук. Сам хук устроен как fail-open, поэтому сессия не
  сломается, только строка дневника пропадёт.
- **Статус:** не подтверждено запуском.

## Н8. У маркетплейса нет `description`

- **Где:** `.claude-plugin/marketplace.json`.
- **Статус:** проверено. `claude plugin validate . --strict` выдаёт предупреждение и exit 1.

## Н9. Закэшированный бинарник движка не перепроверяется

- **Суть:** `plugin/bin/launch.sh:115` сверяет SHA256 только при скачивании. Файл в
  `~/.mneme/bin/<version>/` при следующих стартах запускается без проверки суммы.
- **Статус:** наблюдение, не обязательно ошибка. Механизм загрузки входит в контракт и не трогается.

## Н10. Логика поднятия патч-версии в двух местах

- **Где:** `.github/workflows/release-sync.yml:41-48` (inline node) и `scripts/auto-bump.mjs:55-62`.
- **Статус:** проверено чтением.

## Н11. Текст уведомления «no node» в двух местах

- **Где:** `plugin/hooks/hooks.json:27/:39` и `opencode/plugin.js:21-23`.
- **Статус:** проверено чтением. Шаг 3 плана убирает дубль внутри `hooks.json`. Копию в
  `opencode/plugin.js` он не трогает.

## Н12. figura не готова к подаче в каталог плагинов

- **Суть:** `claude plugin validate figura` сообщает, что нет LICENSE (LICENSE_MISSING) и иконки
  (ICON_MISSING), а `network.hosts` не объявлены.
- **Статус:** проверено. Для установки из маркетплейса это не нужно, только для подачи в каталог.

## Н13. Лишние заглушки

- **Суть:** `plugin/hooks/.gitkeep` не нужен, потому что в каталоге есть `hooks.json`.
  `plugin/commands/` пуст и помечен как зарезервированный.
- **Статус:** проверено чтением. Не мешает.

## Н14. Таймаут HTTP-ответа `opencode serve` в стражах OpenCode

- **Где:** шаг цепочки `sh scripts/run-opencode-guards.sh`. Бюджет ответа
  `HTTP_ANSWER_BUDGET_MS = 30_000` в `scripts/check-opencode-contract.mjs:38`,
  `AbortSignal.timeout` в `:325`.
- **Как проверено:** в полном прогоне страховочного набора после шага 3 шаг упал через 30,7 с с
  `DOMException [TimeoutError]: The operation was aborted due to timeout`. Сразу после этого
  4 отдельных прогона того же шага на том же дереве были зелёными, по 12–14 с. Повторилось
  в `npm test` на `main` после удаления страховочного набора: та же ошибка на том же шаге.
- **Статус:** проверено. Страж не читает `hooks.json` и `plugin/scripts`, поэтому связь со
  шагом 3 исключена чтением кода. Причину медленного ответа не исследовал: вероятно, это нагрузка
  на машину, на которой параллельно работала вторая сессия.
