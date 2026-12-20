# Наставник по курсу

Инструкция: собрать в OpenCode учебный контур по материалам курса — агент помогает готовиться, находить пробелы, составлять план и короткие проверки. Предполагается, что [`practice-setup.md`](./practice-setup.md) уже пройдена: OpenCode пишет файлы, модель выбрана (Ollama с согласованным контекстом или внешний ключ).

Учебные тексты курса лежат (или появятся) в отдельном репозитории материалов — см. задачу [`task-course-materials-repo.md`](./task-course-materials-repo.md). Пока репозиторий материалов не опубликован, положите в проект заглушку `curriculum/README.md` и 1–2 коротких `.md` по одной теме пары (можно своими словами по конспекту лекции). Когда материалы выложат — замените `curriculum/` на клон/подмодуль/копию из того репо.

Имена на английском только у файлов и skill id (так удобнее OpenCode). В диалоге с агентом говорите по-русски.

---

## Что должно получиться

```text
course-mentor/
  AGENTS.md
  opencode.jsonc
  curriculum/                 # учебные материалы (из репо курса или заглушка)
  notes/                      # ваши конспекты и пересказы
  gaps/                       # список пробелов
  quizzes/                    # HTML-опросы
  plans/                      # план занятий
  out/                        # вердикты проверяющего
  .opencode/
    skills/
      init-workspace/SKILL.md
      find-gaps/SKILL.md
      quiz-html/SKILL.md
      study-plan/SKILL.md
      retell/SKILL.md
    commands/
      session.md
    agents/
      examiner.md
```

Работайте в каталоге `course-mentor` через ту оболочку OpenCode, которую выбрали в настройке.

---

## 1. Права

`opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "permissions": [
    { "action": "read", "resource": "*", "effect": "allow" },
    { "action": "read", "resource": "*.env", "effect": "deny" },
    { "action": "read", "resource": "*.env.*", "effect": "deny" },
    { "action": "edit", "resource": "*", "effect": "ask" },
    { "action": "edit", "resource": "notes/*", "effect": "allow" },
    { "action": "edit", "resource": "gaps/*", "effect": "allow" },
    { "action": "edit", "resource": "quizzes/*", "effect": "allow" },
    { "action": "edit", "resource": "plans/*", "effect": "allow" },
    { "action": "edit", "resource": "out/*", "effect": "allow" },
    { "action": "edit", "resource": "curriculum/*", "effect": "deny" },
    { "action": "shell", "resource": "*", "effect": "ask" },
    { "action": "shell", "resource": "git status *", "effect": "allow" },
    { "action": "shell", "resource": "git push *", "effect": "deny" },
    { "action": "external_directory", "resource": "*", "effect": "ask" },
    { "action": "subagent", "resource": "*", "effect": "deny" },
    { "action": "subagent", "resource": "examiner", "effect": "allow" }
  ]
}
```

Смысл: учебник в `curriculum/` агент не переписывает; рабочие артефакты — в `notes/`, `gaps/`, `quizzes/`, `plans/`, `out/`. Остальное редактирование — с вопросом.

---

## 2. AGENTS.md

В корне `course-mentor/AGENTS.md` зафиксируйте поведение:

- Роль: наставник по учебным материалам в `curriculum/`. Не подменяет курс и не выдумывает факты вне этих файлов; если в материалах дыра — пишет «в curriculum этого нет».
- Язык ответов: русский.
- Не спойлерить ответы опросов сразу: сначала наводящий вопрос, полный ответ — после попытки студента или по явной просьбе.
- После правок в `notes/`, `gaps/`, `quizzes/`, `plans/` кратко перечислять изменённые пути.
- Не трогать `curriculum/` (права это усиливают).
- Проверяющего запускать как subagent `examiner`, когда студент просит проверить усвоение.

Допишите 3–5 своих правил (тон, длина ответов, «сначала план потом файлы»).

---

## 3. Учебные материалы

Минимум до появления общего репо:

```text
curriculum/
  README.md          # оглавление: список тем
  01-topic.md        # одна тема своими словами / выжимка с лекции
```

Когда будет репозиторий материалов курса — содержимое `curriculum/` берёте оттуда (инструкция к сборке репо: `task-course-materials-repo.md`).

---

## 4. Skills

Создайте пять skills. У каждого осмысленный `description` (иначе не попадёт в витрину).

### `init-workspace`

По `curriculum/` создаёт пустые `notes/`, `gaps/`, `quizzes/`, `plans/`, `out/` и короткий `notes/inbox.md` («с чего начать»). Не меняет файлы внутри `curriculum/`.

### `find-gaps`

Читает `curriculum/` и `notes/`. Пишет `gaps/current.md`: список пробелов (что в материалах есть, а в notes слабо или отсутствует). Без выдуманных тем вне curriculum.

### `quiz-html`

По одному пункту из `gaps/current.md` создаёт `quizzes/qN.html`: один экран с вопросом и вариантами или коротким полем ответа. Чистый HTML+немного CSS, без сервера. Номер N не затирать чужие файлы без просьбы.

### `study-plan`

Из `gaps/current.md` собирает `plans/week.md`: упорядоченные шаги на несколько коротких сессий (что читать в curriculum, что законспектировать, какой опрос открыть).

### `retell`

По одному пункту плана готовит персональную подачу в `notes/…`: аналогия, схема текстом или мини-задача. Опирается на curriculum; в начале файла — ссылка на исходный md темы.

Проверьте автозагрузку: попросите агента «найди пробелы в знаниях по curriculum» — должен подтянуть `find-gaps`. Явно: `@init-workspace`, `@quiz-html` и т.д.

---

## 5. Command `/session`

`.opencode/commands/session.md`:

```markdown
Проведи одну учебную сессию по этому репозиторию.

1. При необходимости обнови пробелы (skill find-gaps).
2. Возьми один следующий пункт из plans/week.md или предложи пункт, если плана нет.
3. Сделай пересказ/подачу (skill retell) в notes/.
4. Предложи один HTML-опрос по теме (skill quiz-html) или укажи существующий файл в quizzes/.
5. В конце перечисли пути файлов, которые изменил.

$ARGUMENTS
```

Запуск: `/session` или `/session тема: контекстное окно`.

---

## 6. Subagent `examiner`

`.opencode/agents/examiner.md`:

```markdown
---
description: Проверяет усвоение по notes и quizzes без правки учебных материалов
mode: subagent
permissions:
  - action: edit
    resource: "*"
    effect: deny
  - action: edit
    resource: "out/*"
    effect: allow
  - action: shell
    resource: "*"
    effect: deny
---

Ты проверяющий. Читай notes/, quizzes/, gaps/, plans/, curriculum/.
Не спорь с каноном curriculum. Найди, что студент уже закрыл и что ещё дыряво.
Запиши краткий вердикт в out/review.md: сильные стороны, пробелы, один следующий шаг.
Больше ничего не создавай и не меняй.
```

В диалоге primary-агенту: «Запусти subagent examiner по текущему состоянию репо».

---

## 7. Прогон

1. `@init-workspace` на вашей заглушке curriculum.  
2. Напишите в `notes/` пару сырых заметок руками или через агента.  
3. Вызовите поиск пробелов → появится `gaps/current.md`.  
4. `/session` — один цикл.  
5. Откройте HTML-опрос в браузере.  
6. Запустите `examiner` → `out/review.md`.  
7. Убедитесь, что правка `curriculum/` агенту не даётся (deny).

Дальше подставляете полные материалы курса в `curriculum/` и повторяете цикл уже по ним.
