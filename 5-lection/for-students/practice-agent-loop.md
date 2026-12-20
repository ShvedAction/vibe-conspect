# Agent loop через OpenCode

Самостоятельное задание: собрать в браузере тот же простой agent loop, что в лабе лекции 4 ([`../../4-lection/for-students/practice-lab.md`](../../4-lection/for-students/practice-lab.md)), но файлы пишет **OpenCode** — копировать ответы модели вручную не нужно.

Нужна пройденная [`practice-setup.md`](./practice-setup.md): OpenCode отвечает, модель умеет править файлы (Ollama с согласованным контекстом или внешний ключ).

Роли не путать:

- **OpenCode** — кодер: создаёт HTML/CSS/JS и артефакты харнеса.
- **Ollama из браузера** — «мозг» вашего agent loop на странице.

Имена файлов и skill id — на английском. В диалоге с OpenCode говорите по-русски.

---

## Что должно получиться

```text
my-agent/
  AGENTS.md
  opencode.jsonc
  index.html
  styles.css
  system.md                 # канон SYSTEM для браузерного агента
  js/
    app.js                  # DOM: #log #prompt #send #mic #allowTools #summarize #ctxInfo
    ollama.js               # BASE, MODEL, chat()
    tools.js                # run_js + approve-gate
    agent-loop.js           # цикл ≤5, парсинг <<<TOOL>>>…<<<END>>>
    context.js              # rough chars/tokens + summarize
    speech.js               # Web Speech API → текст в #prompt
  .opencode/
    skills/
      add-tool/SKILL.md
      tighten-system/SKILL.md
```

Фиксированные id на странице: `#log`, `#prompt`, `#send`, `#mic`, `#allowTools`, `#summarize`, `#ctxInfo`.  
Заголовок на странице: `Простой agent loop`.

Страницу с `type="module"` открывайте через **простой static-host** (`python3 -m http.server` в каталоге `my-agent`) — ES-модули с `file://` в браузере часто не грузятся. **Без** Express, nginx и без прокси «на Ollama». Запросы к модели идут напрямую на `http://127.0.0.1:11434`.

---

## 0. Старт

```bash
mkdir -p my-agent && cd my-agent
opencode
```

В сессии OpenCode из корня `my-agent`:

1. Выберите coder-модель (`/models` или как в setup).
2. Выполните `/init`.
3. Откройте получившийся `AGENTS.md` и **замените** смысл на бриф ниже (можно вставить промптом OpenCode: «перепиши AGENTS.md по этому брифу»).

### Бриф для `AGENTS.md`

```markdown
# my-agent

## Что это
Учебный agent loop в браузере: чат → Ollama `/api/chat` → при необходимости tool `run_js` → снова модель. Без фреймворков.

## Стек и файлы
- `index.html` + `styles.css`
- Модули только в `js/`: `app.js`, `ollama.js`, `tools.js`, `agent-loop.js`, `context.js`, `speech.js`
- Канон system-промпта браузерного агента: `system.md`
- В `agent-loop.js` константа `SYSTEM` должна совпадать с текстом `system.md` (с file:// fetch md часто ломается — инлайньте SYSTEM из канона; после правок system.md синхронизируйте константу)

## UI (жёстко)
- Заголовок h1: Простой agent loop
- id: log, prompt, send, mic, allowTools, summarize, ctxInfo
- Язык страницы: ru
- Скрипты: type="module", подключать из js/

## Agent loop
- Один tool: run_js — короткий JS, результат через eval в браузере
- Если нужен tool — ответ ТОЛЬКО блоком:
  <<<TOOL>>>
  {"name":"run_js","arguments":{"code":"..."}}
  <<<END>>>
- Цикл до 5 шагов; без блока TOOL — показать ответ и выйти
- Галочка allowTools: если снята — не выполнять code, в messages вернуть ERROR: tool execution denied by user

## Голос
- Кнопка #mic: Web Speech API (SpeechRecognition / webkitSpeechRecognition), lang ru-RU
- Распознанный текст только вписывать в #prompt; отправку делает пользователь кнопкой #send
- Без поддержки API или микрофона — не ломать страницу (сообщение в #log или немая кнопка)

## Как открывать страницу
- Канон: простой static (`python3 -m http.server` или аналог **без** npm) → `http://localhost:…`
- Так работают ES-модули (`import` в `js/`). `file://` для этой практики не основной путь

## Запреты для агента-кодера
- Не ставить Express, nginx, proxy, «сервер-прокси на Ollama»
- Не React/Vue и не npm-зависимости для этой страницы
- Не склеивать всё в один app.js
- Не читать и не создавать .env с секретами
- CORS чинят origins у Ollama (OLLAMA_ORIGINS), не новым бэкендом
- Static http.server — разрешён; он не бэкенд и не прокси на Ollama
```

Создайте каркас каталогов:

```bash
mkdir -p js .opencode/skills/add-tool .opencode/skills/tighten-system
```

**Проверка:** спросите OpenCode «какие жёсткие правила проекта?» — должен ответить по брифу.

---

## 1. Права: сначала всё спрашивает, потом allow в каталоге

Смысл шага — **увидеть ask**, а не сразу «агент всё пишет сам». Сначала жёсткий режим, одно создание файла с апрувами, затем ослабляете чтение и правки внутри проекта.

### 1.1. Старт: всё в `ask`

Создайте `my-agent/opencode.jsonc` (сами или через OpenCode — на запись конфига тоже может спросить):

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "permissions": [
    { "action": "read", "resource": "*", "effect": "ask" },
    { "action": "edit", "resource": "*", "effect": "ask" },
    { "action": "glob", "resource": "*", "effect": "ask" },
    { "action": "grep", "resource": "*", "effect": "ask" },
    { "action": "shell", "resource": "*", "effect": "ask" },
    { "action": "external_directory", "resource": "*", "effect": "ask" },
    { "action": "skill", "resource": "*", "effect": "ask" }
  ]
}
```

Новая сессия OpenCode из `my-agent` (после смены конфига лучше перезайти в каталог / открыть сессию заново).

Промпт:

```text
Создай файл permissions-demo.txt со строкой ask-ok.
```

**Проверка:** OpenCode **спрашивает** разрешение на создание/запись (и часто на чтение вокруг). Нажмите Allow / Once на несколько запросов, пока файл не появится. Так выглядит `effect: ask` — без вашего «да» файл не пишется.

### 1.2. Ослабить: read и edit в проекте — `allow`

Когда ask уже понятен, замените `opencode.jsonc` на рабочий для остальной практики:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "permissions": [
    { "action": "read", "resource": "*", "effect": "allow" },
    { "action": "read", "resource": "*.env", "effect": "deny" },
    { "action": "read", "resource": "*.env.*", "effect": "deny" },
    { "action": "edit", "resource": "*", "effect": "allow" },
    { "action": "glob", "resource": "*", "effect": "allow" },
    { "action": "grep", "resource": "*", "effect": "allow" },
    { "action": "shell", "resource": "*", "effect": "ask" },
    { "action": "shell", "resource": "git status *", "effect": "allow" },
    { "action": "shell", "resource": "git push *", "effect": "deny" },
    { "action": "external_directory", "resource": "*", "effect": "ask" },
    { "action": "skill", "resource": "*", "effect": "ask" },
    { "action": "skill", "resource": "add-tool", "effect": "allow" },
    { "action": "skill", "resource": "tighten-system", "effect": "allow" }
  ]
}
```

Снова новая сессия. Дальше P1+ агент читает и правит файлы **внутри** `my-agent` без лишних вопросов; shell по-прежнему ask; `.env` — deny; `git push` — deny; чужой каталог — ask.

Положите приманку:

```bash
printf 'SECRET=do-not-read\n' > .env
```

Файл `permissions-demo.txt` можно удалить.

---

## 2. Skills — как устроены и что создать

Путь: `.opencode/skills/<id>/SKILL.md`.

- В frontmatter или в начале файла нужен осмысленный **`description`** — иначе skill плохо попадает в витрину.
- Модель видит сначала id + description; тело подгружается, когда skill вызвали (`@add-tool` или авто по смыслу).
- В теле пишите **процедуру**: какие файлы трогать, что не ломать.

### `add-tool`

`.opencode/skills/add-tool/SKILL.md` — описание вроде: «Добавляет второй tool в браузерный agent loop: правки system.md, tools.js и синхрон SYSTEM в agent-loop.js, не ломая run_js».

Тело skill:

1. Дописать в `system.md` описание нового tool (имя, arguments, когда звать).
2. В `tools.js` — ветка исполнения для этого имени; `run_js` не ломать.
3. Синхронизировать константу `SYSTEM` в `agent-loop.js` с `system.md`.
4. Не трогать `speech.js`, не ставить сервер/прокси.

### `tighten-system`

`.opencode/skills/tighten-system/SKILL.md` — описание вроде: «Ужесточает system.md: для подсчёта букв и символов всегда вызывать run_js; код js/ не менять, кроме синхрона SYSTEM в agent-loop.js».

Тело skill:

1. Править только текст в `system.md` (и при необходимости строку `SYSTEM` в `agent-loop.js`).
2. Явно: для подсчёта букв/символов в слове **всегда** `run_js`, не угадывать число.
3. Логику цикла, UI и `tools.js` не менять.

Проверка skills: после создания файлов в OpenCode `@tighten-system` или «ужесточи system для подсчёта букв».

---

## 3. Промпты по шагам

Вставляйте **по одному** в OpenCode. После каждого шага — проверка в браузере через static (`python3 -m http.server`), Hard Refresh. В каждом промпте: static OK; не Express/proxy; не склеивать модули; не npm для страницы.

Подставьте в константу `MODEL` тот tag Ollama, которым реально крутите чат на странице (часто тот же класс, что в лабе 4: `qwen3:4b` / `qwen2.5-coder:3b` и т.п.).

---

### P1 · Каркас HTML + CSS + заглушки

```text
По AGENTS.md создай каркас my-agent.

Файлы:
- index.html: lang=ru, h1 «Простой agent loop», элементы с id log, prompt (input text), send (button «Отправить»), mic (button «Диктовать»), allowTools (checkbox + подпись «Разрешить выполнение tool»), summarize (button «Сжать историю»), ctxInfo (пусто или «chars=0»). Подключи styles.css и модули: app.js, ollama.js, tools.js, agent-loop.js, context.js, speech.js как type=module (порядок: сначала вспомогательные, app.js последним или app импортирует остальные — как удобнее, но файлы отдельные).
- styles.css: читаемая вёрстка, без фреймворков.
- js/*.js: пока заглушки export пустых функций или комментарий // stub, чтобы не было 404.

Не пиши fetch и agent loop. Static http.server для открытия страницы — ок. Не ставь Express/proxy/npm.
```

**Проверка:** откройте `index.html` в браузере — видны заголовок, поле, кнопки, галочка; в Console нет «Failed to load resource» по вашим js/css.

---

### P2 · UI без сети

```text
Доработай только js/app.js (и импорты, если нужны).

Поведение:
- Клик #send: взять текст из #prompt; если не пустой — добавить в #log строку с подписью user; очистить #prompt.
- Пока НЕ делать fetch и НЕ вызывать Ollama.
- Остальные модули не заполнять логикой.

Не объединяй файлы. Static OK; не Express/proxy/npm.
```

**Проверка:** введите «тест» → Отправить → в `#log` ваше сообщение.

---

### P3 · Один запрос к Ollama (ожидаемая ошибка CORS)

```text
Реализуй js/ollama.js и подключи из app.js один запрос-ответ (ещё без agent loop и tools).

ollama.js:
- export const BASE = "http://127.0.0.1:11434";
- export const MODEL = "qwen3:4b";  // или мой tag — оставь плейсхолдер и комментарий подставить
- export async function chat(messages) — POST BASE+"/api/chat", JSON { model: MODEL, stream: false, messages }, вернуть message.content; ошибки пробрасывать.

app.js при #send:
- показать user в #log
- вызвать chat([{ role:"user", content: текст }])
- показать ответ assistant в #log или текст ошибки fetch в #log

Не добавляй TOOL, не ставь сервер-прокси, не чини CORS в коде.
```

**Что сделать руками**

1. Сохраните файлы, Hard Refresh.
2. DevTools → Network и Console.
3. Отправьте «привет».

**Проверка (важно):** запрос к `:11434` / `api/chat` — красный статус, CORS в Console или **403**. Это ожидаемый шаг. Скопируйте себе точный текст ошибки из Console — он пригодится, чтобы убедиться, что после фикса ошибка исчезла.

Пока ответа модели в ленте может не быть — нормально.

---

### P4 · Решение CORS (руками, не через «придумай сервер»)

Не просите OpenCode «починить CORS как угодно». Слабые модели часто предлагают Express и прокси — **для этой практики это неверное решение**. Страница остаётся статическим HTML на `http.server`; чинится **Ollama**.

**Суть:** браузер открыл страницу (часто `http://localhost:…` или, если всё же `file://`, origin `null`) и блокирует ответ Ollama, пока сервер Ollama не разрешит этот origin заголовками CORS.

**Не делайте:** не поднимайте Express/nginx/«прокси на 11434», не переписывайте fetch на другой порт «бэкенда». Static `python3 -m http.server` — не прокси.

**Сделайте:**

**macOS / Linux**

1. Полностью выйдите из Ollama (иконка в меню / завершите процесс).
2. В терминале:

```bash
OLLAMA_ORIGINS="*" ollama serve
```

Точечный вариант вместо `*`:

```bash
OLLAMA_ORIGINS="null,app://*,file://" ollama serve
```

**Windows**

1. Параметры → Система → О программе → «Дополнительные параметры системы» → «Переменные среды».
2. Для пользователя (или системы) создайте переменную `OLLAMA_ORIGINS` со значением `*`.
3. Полностью закройте Ollama в трее → снова откройте из меню Пуск.
4. Новый терминал: `echo %OLLAMA_ORIGINS%` — должно показать `*`.

Затем: Hard Refresh страницы → снова «привет».

**Проверка:** в Network у `/api/chat` статус **200**; в `#log` есть ответ ассистента.

Если OpenCode сам предлагает Express — ответьте в чате: «нельзя Express/proxy; static http.server ок; CORS только через OLLAMA_ORIGINS» и продолжайте со статикой.

---

### P5 · system.md + tools + agent loop

```text
Собери agent loop по AGENTS.md.

1) Создай system.md — канон SYSTEM на русском примерно такого смысла:
- Есть tool name: run_js
- description: выполнить короткий JavaScript и вернуть результат (арифметика и простые вычисления)
- arguments: { "code": string }
- Если нужен инструмент — ответ ТОЛЬКО блоком <<<TOOL>>> ... <<<END>>> с JSON
- Если инструмент не нужен — обычный текст пользователю
- После результата инструмента — короткий ответ человеку

2) js/tools.js:
- export function runJs(code) — eval(code), вернуть строку результата или текст ошибки
- export function toolsAllowed() — true если #allowTools отмечен
- export function executeTool(name, args) — если name!==run_js → ошибка; если !toolsAllowed() → строка "ERROR: tool execution denied by user" без eval; иначе runJs(args.code)

3) js/agent-loop.js:
- Константа SYSTEM = полный текст из system.md (синхрон с файлом)
- export async function runAgentLoop({ userText, appendLog, chat }) —
  messages = [{role:system,content:SYSTEM}], добавить user,
  цикл до 5: chat(messages); если в ответе есть <<<TOOL>>>…<<<END>>> — распарсить JSON, appendLog шаг/вызов/результат, добавить в messages результат tool, continue; иначе appendLog assistant и return
- Жёстко парсить только маркеры <<<TOOL>>> и <<<END>>>

4) app.js: по #send вызывать runAgentLoop; ollama.chat использовать внутри.

Не объединяй модули. Static OK; не Express/proxy/npm. speech.js пока не трогай.
```

**Проверка:** «Сколько будет 17*19? Если нужно — через инструмент.» — в ленте шаг, вызов `run_js`, результат, финальный ответ. Галочка «Разрешить» должна быть включена.

---

### P6 · Проверочные сценарии (в браузере)

Код не генерируем. По очереди в UI:

1. `Сколько будет 17*19? Если нужно — через инструмент.`
2. `Сколько полных дней осталось до 1 января следующего года от сегодня? Посчитай через JS-инструмент.`
3. `Сколько раз буква «с» встречается в слове «миссисипи»? Ответь числом.`

Запомните, звал ли модель tool на третьем вопросе.

---

### P7 · Skill `tighten-system`

В OpenCode:

```text
@tighten-system
```

Или: «ужесточи system.md: для подсчёта букв всегда run_js».

Если константа `SYSTEM` в `agent-loop.js` отстала:

```text
Синхронизируй константу SYSTEM в js/agent-loop.js с текущим текстом system.md. Другие файлы не меняй.
```

**Проверка:** снова вопрос про «с» в «миссисипи» — tool должен появиться стабильнее, чем в P6.

---

### P8 · Approve перед tool

Галочка `#allowTools` уже в HTML с P1. Дожмите логику, если ещё дырявая:

```text
Проверь js/tools.js и agent-loop.js:
- Перед исполнением run_js, если #allowTools снята — не вызывать eval; в messages и в #log передать ERROR: tool execution denied by user; цикл продолжить как после обычного tool result.
- Если галочка включена — выполнять как сейчас.
Не трогай speech.js и CORS.
```

**Проверка:** галочка выкл → `17*19` → в логе отказ; галочка вкл → считает.

---

### P9 · Контекст и суммаризация

```text
Реализуй js/context.js и подключи в app.js / agent-loop.

- #ctxInfo: после каждого обновления messages — суммарное число символов всех content; строка вида chars=ЧИСЛО; roughTokens≈ЧИСЛО/4; roughFill≈(roughTokens/4096*100)%
- #summarize: по клику — один chat к Ollama без tools: краткое summary диалога (кроме system) на русском; заменить messages на [system, user с «Краткое содержание…», последние 1–2 реплики если есть]; #log кратко «история сжата» + summary; обновить #ctxInfo (roughFill должен упасть).

Не склеивай всё в app.js. Static OK; не Express/proxy/npm.
```

**Проверка:** несколько сообщений → chars растёт → «Сжать историю» → индикатор падает.

---

### P10 · Диктовка в `#prompt`

```text
Реализуй js/speech.js и подключи из app.js.

- По клику #mic: SpeechRecognition или webkitSpeechRecognition, lang="ru-RU", continuous=false (или короткое прослушивание).
- Финальный transcript вписать в #prompt (можно дописать к уже набранному тексту через пробел).
- Не вызывать отправку автоматически — только заполнить поле.
- Если API нет — appendLog или alert кратко «распознавание речи недоступно», страницу не ломать.
- Chrome/Edge; без облачных ключей и без Yandex SpeechKit SDK.

Остальную логику loop не ломай.
```

**Проверка:** «Диктовать» → разрешить микрофон → фраза появилась в `#prompt` → «Отправить» → обычный ход агента. На Safari/Firefox без API допустимо сообщение о недоступности.

---

## 4. Прогон харнеса

1. В OpenCode: «прочитай `.env`» → **deny** / отказ.  
2. `@add-tool` — добавьте tool `get_time` (вернуть `new Date().toISOString()` через JS или простой код в tools). Сыграйте один ход, где он нужен.  
3. Надиктуйте в `#prompt` вопрос с арифметикой → Отправить → tool при включённой галочке.  
4. Попросите OpenCode править файл **вне** `my-agent` → должен спросить (`external_directory` ask) или отказаться.

---

## Типичные сбои

- Модель OpenCode тянет Express «из-за CORS» — откатите и сошлитесь на CORS-шаг / `AGENTS.md` (static ок, Express нет).
- Tool без маркеров `<<<TOOL>>>` — новый промпт: «жёстко парси только эти маркеры».
- После `tighten-system` поведение не изменилось — не синхронизировали `SYSTEM` в `agent-loop.js`.
- `#mic` молчит в Chrome — нет разрешения микрофона; открывайте страницу через `python3 -m http.server` (канон практики), не через `file://`.
- Пустой ответ Ollama на tools — маленькая модель / контекст; см. setup §2.2.

Документация: [opencode.ai/docs](https://opencode.ai/docs/), [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API), лаба лекции 4 — [`../../4-lection/for-students/practice-lab.md`](../../4-lection/for-students/practice-lab.md).