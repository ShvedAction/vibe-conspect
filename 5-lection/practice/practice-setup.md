# Настройка OpenCode

Инструкция, как запустить OpenCode и подключить модель. Оболочку и провайдера выбираете сами: **Ollama** или **ключ внешнего API** (ниже — DeepSeek как пример), интерфейс — **CLI**, **Desktop** или **VS Code** с расширением.

Перед [`practice-course-mentor.md`](./practice-course-mentor.md) или [`practice-quest-master.md`](./practice-quest-master.md) OpenCode должен отвечать и уметь править файлы в проекте.

---

## 1. Установка OpenCode

Поставьте CLI и при желании Desktop. CLI нужен почти всегда (расширение VS Code его вызывает). Можно поставить только Desktop.

**macOS / Linux**

```bash
curl -fsSL https://opencode.ai/v2/install | bash
# или: brew install anomalyco/tap/opencode-v2
export PATH="$HOME/.opencode/bin:$PATH"
opencode --version
```

Нужна версия **2.x**.

**Windows**

Два пути к CLI:

1. **Standalone** x64 с [документации](https://opencode.ai/docs/) — Node не нужен: скачали бинарник, положили в PATH.
2. **Через npm** — нужен **Node.js** (лучше LTS с [nodejs.org](https://nodejs.org/)):

```powershell
node -v
npm -v
npm install -g @opencode/cli
opencode --version
```

Если `node` / `npm` не находятся — сначала поставьте Node и откройте **новый** терминал. Без Node команда `npm install -g @opencode/cli` не заработает: npm — часть поставки Node.

Проверка CLI: в новом терминале `opencode --version` → **2.x**.

**Desktop** — отдельный установщик с [opencode.ai/desktop](https://opencode.ai/desktop) (macOS / Windows / Linux). Node для Desktop не нужен.

**VS Code** — расширение издателя **SST** (`sst-dev.opencode` или Beta `sst-dev.opencode-v2`). В интегрированном терминале VS Code команда `opencode` должна находиться. Запуск панели/TUI: `Ctrl+Esc` (Windows/Linux) или `Cmd+Esc` (macOS).

Конфиг пользователя обычно здесь:

- macOS/Linux: `~/.config/opencode/opencode.jsonc`
- Windows: `%USERPROFILE%\.config\opencode\opencode.jsonc`

---

## 2. Вариант A · Ollama

### 2.1. Модель

```bash
ollama --version
ollama pull qwen3.8:latest
# или другую tool-capable модель, которая влезает в вашу память
curl http://127.0.0.1:11434
```

Должно ответить в духе `Ollama is running`.

### 2.2. Одинаковый размер контекста: Ollama и OpenCode

У OpenCode и у Ollama — **два разных счётчика** одного и того же окна.

- **Ollama** реально грузит модель с `num_ctx` (сколько токенов видит рантайм).
- **OpenCode** в `limit.context` решает, когда сжимать историю и как считать бюджет. Само по себе поле в конфиге OpenCode **не всегда** меняет `num_ctx` у Ollama.

Их нужно **согласовать**. Иначе типичные поломки:

| Ситуация | Что бывает |
| --- | --- |
| OpenCode думает, что окно огромное (например 256k из карточки модели), а Ollama крутит 4k–32k | История «съедается» молча: пропадают ранние сообщения, в том числе ваш вопрос; compaction опаздывает |
| OpenCode `limit.context` меньше, чем реальный `num_ctx` | Раньше сжимает диалог — обычно терпимо, если не слишком мало |
| Окно очень маленькое (порядка 4k–8k) | System + описание tools уже не влезают; агент крутит compaction по кругу или «тупит» и не вызывает tools |
| Для агента с tools комфортный пол | ориентир **не ниже ~16k–32k**; в доке Ollama для OpenCode часто фигурирует **≥ 64k**, если железо позволяет |

**Задать контекст в Ollama** — несколько способов. Чем конкретнее способ, тем он сильнее: запрос/Modelfile обычно перебивают «дефолт сервера».

#### A. GUI приложения Ollama (macOS / Windows) — проще всего

1. Откройте **Ollama** (иконка в трее / меню).
2. **Settings** (настройки).
3. Ползунок **Context length** — выставьте нужное число токенов (для агента ориентир **32k–64k**, если VRAM позволяет; меньше 16k для OpenCode часто мало).
4. Сохраняется как дефолт сервера приложения. Перезапустите Ollama, если слайдер «не подхватился».

Нюанс: если у конкретной модели в Modelfile уже прописан свой `num_ctx`, серверный слайдер **может быть залочен** для неё — тогда правите Modelfile или берите другую сборку модели. Проверка факта — всегда `ollama ps` (колонка CONTEXT).

Документация: [docs.ollama.com/context-length](https://docs.ollama.com/context-length).

#### B. Переменная окружения (дефолт на весь `ollama serve`)

```bash
OLLAMA_CONTEXT_LENGTH=32768 ollama serve
```

На Windows, если Ollama крутится как приложение: выйти из Ollama → Parallel / «Переменные среды» → для пользователя `OLLAMA_CONTEXT_LENGTH=32768` → снова запустить Ollama из меню Пуск.

Это дефолт для моделей **без** своего `num_ctx` в Modelfile.

#### C. Modelfile — своя копия модели с зафиксированным окном

Нужен, когда хотите **одну** модель всегда с одним `num_ctx` (удобно для OpenCode: один tag = одно окно), независимо от слайдера по умолчанию.

1. В удобной папке создайте текстовый файл без расширения и с именем `Modelfile` (именно так Ollama ждёт по умолчанию).

Содержимое (подставьте свой базовый tag из `ollama list`):

```text
FROM qwen3.8:latest
PARAMETER num_ctx 32768
```

- `FROM` — какая уже скачанная модель берётся за основу (веса не качаются заново с нуля, создаётся вариант с параметрами).
- `PARAMETER num_ctx` — размер контекстного окна в токенах при каждом запуске этой новой модели.

По желанию можно добавить другие PARAMETER (например `num_predict` для лимита ответа) — для согласования с OpenCode достаточно `num_ctx`.

2. Создайте новый tag:

```bash
# находясь в папке, где лежит файл Modelfile:
ollama create qwen3.8-32k -f Modelfile
```

Если файл называется иначе:

```bash
ollama create qwen3.8-32k -f ./мой-modelfile.txt
```

3. Проверка списка:

```bash
ollama list
```

Должен появиться `qwen3.8-32k` (или как назвали).

4. В OpenCode / `ollama launch` выбирайте **новый** tag (`qwen3.8-32k`), не старый `qwen3.8:latest` — у latest по-прежнему свой дефолт сервера.

5. После первого запроса:

```bash
ollama ps
```

В CONTEXT должно быть около вашего числа (32768 и т.д.). Если там 4096 — Modelfile не тот tag, или клиент/сервер перетёрли значение.

Кратко: **GUI/слайдер или env** = «всем моделям по умолчанию»; **Modelfile** = «эта именованная модель всегда с таким окном».

#### D. Разовая проверка в CLI-чате Ollama

```bash
ollama run qwen3.8:latest
/set parameter num_ctx 32768
```

Действует до выхода из сессии `ollama run` — для постоянного OpenCode лучше A/B/C.

**Сказать то же число OpenCode** (и CLI, и Desktop, и расширение VS Code читают один конфиг).

В GUI OpenCode Desktop отдельного «ползунка контекста Ollama» обычно нет: окно задаёте в Ollama (A–C), а бюджет харнеса — в `opencode.jsonc` полем `limit.context` (или через `/models` + то, что подтянет дискавери). После правки конфига — **новая сессия**.

В user или project `opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "ollama": {
      "settings": {
        "baseURL": "http://127.0.0.1:11434/v1"
      },
      "models": {
        "qwen3.8-32k": {
          "limit": {
            "context": 32768,
            "output": 4096
          }
        }
      }
    }
  },
  "model": "ollama/qwen3.8-32k"
}
```

Подставьте **свой** tag и **то же** число, что в `num_ctx` / `OLLAMA_CONTEXT_LENGTH`.

Часто хватает автодискавери: Ollama запущена → в OpenCode `/models` → выбрать модель. Если списка нет — блок `providers.ollama` как выше. Либо:

```bash
ollama launch opencode
```

После смены конфига — новая сессия OpenCode.

### 2.3. Проверка

В любой оболочке, из пустой папки проекта:

> Создай файл `ollama-ok.txt` со строкой `ok`.

Агент должен вызвать tool записи файла. Если только «печатает код в чат» и не пишет на диск — модель/контекст/tools, вернитесь к п. 2.2.

---

## 3. Вариант B · внешний ключ (DeepSeek)

1. Ключ с [platform.deepseek.com](https://platform.deepseek.com) — не коммитьте в git и не кладите в слайды.
2. В OpenCode:

```text
/connect
```

Выберите DeepSeek, вставьте ключ (без слова `Bearer`).

3. `/models` — актуальные имена вроде `deepseek-flash` или `deepseek-v4-pro` (старые `deepseek-chat` / `deepseek-reasoner` не используйте). Сверьте список на день работы через API провайдера при ошибке «model not found».

4. Проверка:

> Создай файл `deepseek-ok.txt` со строкой `ok`.

Ключ можно держать и в переменной окружения `DEEPSEEK_API_KEY`, если так удобнее на вашей ОС.

Для внешнего API поле `limit.context` в OpenCode обычно подтягивается из каталога моделей; гонять `num_ctx` Ollama не нужно. Следите за балансом на platform.

---

## 4. Оболочки — в чём разница

Один и тот же конфиг и проект.

| Оболочка | Зачем открывать |
| --- | --- |
| **CLI** | `opencode` в каталоге проекта; `/connect`, `/models`, TUI |
| **Desktop** | То же через окна; удобны diff и апрувы; полноценного редактора кода внутри нет — правки руками в VS Code / другом редакторе по той же папке |
| **VS Code** | Редактор + OpenCode рядом; выделение → вставка ссылки на фрагмент (`Ctrl+Alt+K` / `Cmd+Option+K` у официального расширения) |

Выберите одну оболочку для повседневной работы. Имеет смысл хотя бы раз увидеть CLI: по нему проще читать сообщения об ошибках и доки.

---

## 5. Типичные сбои

- `opencode` not found в VS Code — PATH интегрированного терминала; перезапуск окна; полный путь к бинарнику в настройках расширения.
- Ollama пустая в picker — сервис не запущен; неверный `baseURL`; модель без capability completion.
- Агент без tools на «маленьком» контексте — поднимите согласованный `num_ctx` и `limit.context` или возьмите внешний API.
- DeepSeek 401 — ключ, баланс, неверный provider id после `/connect`.
- Предупреждение VS Code «издатель не проверен» у SST — ожидаемо; смотрите id расширения `sst-dev.*`.

Документация: [opencode.ai/docs](https://opencode.ai/docs/), [Ollama × OpenCode](https://docs.ollama.com/integrations/opencode).
