# Мастер квеста

Инструкция: собрать в OpenCode маленький текстовый квест без кубиков и характеристик. Мастер описывает сцену, вы пишете, что делаете, дальше следует последствие. Опирается на [`practice-setup.md`](./practice-setup.md): OpenCode уже умеет править файлы.

Имеет смысл взять модель, которая нормально держит роль (часто удобнее внешний ключ; Ollama — если контекст согласован и модель тянет tools).

---

## Что должно получиться

```text
quest-master/
  AGENTS.md
  opencode.jsonc
  lore/
    WORLD.md
    places/
      gate.md
  chronicle/
  out/
  .opencode/
    skills/
      add-location/SKILL.md
      start-scene/SKILL.md
    commands/
      scene.md
    agents/
      chronicler.md
      rules-lawyer.md
```

Игра для человека — в диалоге OpenCode (мастер отвечает репликами). Файлы — канон мира, новые места, хроника. Отдельный `server.mjs` и браузер здесь не обязательны: фокус на артефактах харнеса и субагентах.

---

## 1. Права

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "permissions": [
    { "action": "read", "resource": "*", "effect": "allow" },
    { "action": "read", "resource": "*.env", "effect": "deny" },
    { "action": "edit", "resource": "*", "effect": "deny" },
    { "action": "edit", "resource": "lore/**", "effect": "allow" },
    { "action": "edit", "resource": "chronicle/**", "effect": "allow" },
    { "action": "edit", "resource": "out/**", "effect": "allow" },
    { "action": "shell", "resource": "*", "effect": "ask" },
    { "action": "shell", "resource": "git push *", "effect": "deny" },
    { "action": "external_directory", "resource": "*", "effect": "ask" },
    { "action": "subagent", "resource": "*", "effect": "deny" },
    { "action": "subagent", "resource": "chronicler", "effect": "allow" },
    { "action": "subagent", "resource": "rules-lawyer", "effect": "allow" }
  ]
}
```

Писать можно только в `lore/`, `chronicle/`, `out/`. Субагентов — только двух указанных.

---

## 2. Канон мира

### `lore/WORLD.md`

Обязательно:

- название места действия и тон (один: мрачная сказка / сухой реализм / ирония);
- 5–8 фактов канона (кто у власти, какая угроза, чего нельзя ломать без последствий);
- правила мастера: ответы по-русски; 1–3 коротких абзаца; закончить намёком на возможное действие; **не** предлагать меню из цифр; **не** кидать кубы и не вводить характеристики/уровни/инвентарь-таблицу; не выходить за канон; если действие ломает канон — описать, почему мир сопротивляется.

### `lore/places/gate.md`

Стартовая сцена: где стоит герой, три якоря восприятия, два очевидных направления.

---

## 3. AGENTS.md

- Роль: мастер текстового квеста по файлам в `lore/`.
- Сначала сцена (или отсылка к `places/…`), потом ждёт действие игрока обычным языком, потом последствие.
- Новые места — через skill `add-location`, не раздувать `WORLD.md` романом.
- Хронику длинных сессий можно отдавать subagent `chronicler`.
- Споры «нарушен ли канон» — subagent `rules-lawyer`.
- Язык: русский. Без RPG-цифр.

---

## 4. Skills

### `add-location`

Добавляет `lore/places/<slug>.md` в том же тоне, что мир; одну строку-якорь в раздел «Места» в `WORLD.md` (раздел создать, если нет). Не пишет код и не трогает `chronicle/` без просьбы.

### `start-scene`

Читает `WORLD.md` и указанное (или стартовое `gate`) место; печатает в чат открывающую сцену по правилам мастера; при просьбе дописывает тот же текст в `chronicle/session.md` как первую запись.

Проверка: «добавь локацию — сырой погреб под таверной» должна подтянуть `add-location` (или `@add-location`).

---

## 5. Command `/scene`

`.opencode/commands/scene.md`:

```markdown
Ты мастер квеста. Опиши текущую сцену по lore/ (WORLD.md и актуальный place).
Если указано место в аргументах — возьми его файл из lore/places/.
Иначе продолжай от последней записи в chronicle/ или от gate.md.
Без кубов, без меню из цифр, без характеристик.
Закончи намёком на возможное действие игрока.

$ARGUMENTS
```

Примеры: `/scene` · `/scene cellar`.

---

## 6. Субагенты

### `chronicler`

```markdown
---
description: Ведёт краткую хронику сессии по уже случившемуся в квесте
mode: subagent
permissions:
  - action: edit
    resource: "*"
    effect: deny
  - action: edit
    resource: "chronicle/*"
    effect: allow
  - action: shell
    resource: "*"
    effect: deny
---

Прочитай lore/ и chronicle/. Кратко допиши chronicle/session.md:
что сделал игрок и чем ответил мир. Без новых локаций и без смены канона WORLD.md.
```

### `rules-lawyer`

```markdown
---
description: Проверяет, не нарушает ли недавняя сцена канон lore/WORLD.md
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

Сравни последние события (из брифa родителя и chronicle/) с lore/WORLD.md.
Запиши в out/canon-check.md: соблюдено / нарушено, цитата правила канона, рекомендация мастеру.
Файлы lore/ не меняй.
```

В диалоге: «запусти chronicler» / «запусти rules-lawyer по последней сцене».

Primary (`build`) пусть зовёт их по смыслу; права уже ограничивают id.

---

## 7. Прогон

1. Заполните `WORLD.md` и `gate.md`.  
2. `/scene` — открывающая сцена.  
3. Напишите действие игрока («осматриваюсь», «иду к тракту», «кричу в темноту»).  
4. Получите последствие в том же тоне.  
5. `@add-location` — новое место; снова `/scene` с ним.  
6. После 3–4 ходов — `chronicler`, затем нарочно «сломайте» канон в реплике и позовите `rules-lawyer`.  
7. Попробуйте попросить агента править файл вне `lore/`/`chronicle/`/`out/` — должен упереться в права.

Так вы видите skills, command, субагентов с разными правами и жёсткий канон в `AGENTS.md` + `WORLD.md`.
