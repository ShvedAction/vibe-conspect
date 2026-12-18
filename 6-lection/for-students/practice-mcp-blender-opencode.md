# Практика · Blender MCP в OpenCode

Цель: подключить **Blender** как MCP-сервер к OpenCode, увидеть status в `/mcps` и один видимый эффект в viewport. Полный аватар — отдельная практика [`practice-avatar-blender.md`](./practice-avatar-blender.md).

Нужны: Blender с GUI, MCP-аддон **connected**, `uvx` в PATH, OpenCode. Установка аддона — по заметкам преподавателя (если ещё не сделано, сначала setup, потом эта практика).

---

## Что должно получиться

```text
Blender открыт, аддон connected
OpenCode: /mcps → blender (или ваше имя) = connected
Короткий запрос → куб / info сцены в viewport
```

---

## B1 · Blender готов

Откройте Blender (не background-only). Включите MCP-аддон, дождитесь **connected** (или аналог в вашей сборке). Сохраните пустой `.blend` или работайте в дефолтной сцене.

**Проверка:** сокет/статус аддона не «disconnected»; один Blender, без второго лишнего MCP-клиента на тот же порт.

---

## B2 · Прописать сервер в OpenCode

В каталоге проекта (удобно — ваш `my-agent` с пары 5) в `opencode.jsonc` добавьте блок MCP. Имя сервера выберите сами (`blender`):

```jsonc
"mcp": {
  "servers": {
    "blender": {
      "type": "local",
      "command": ["uvx", "blender-mcp"],
      "enabled": true,
      "protocol": "legacy"
    }
  }
}
```

Если у вас в setup другая команда пакета (`mcp-for-blender` и т.п.) — подставьте **её**, не копируйте вслепую.  
Через CLI: `opencode mcp add …` — тоже ок, смысл тот же.

Новая сессия OpenCode из этого каталога.

**Проверка:** `opencode mcp list` или TUI `/mcps` — сервер **connected**, не error/disconnected.

---

## B3 · Один вызов через чат

В **build** (не обязательно plan на этом шаге):

```text
Через MCP Blender: покажи краткую информацию о сцене.
Если есть tool выполнить код — добавь куб в начале координат.
Не трогай файлы проекта, только Blender.
```

**Проверка:**

- в ответе агента — данные сцены или подтверждение куба;  
- в viewport Blender — куб (или ожидаемый объект);  
- в `/mcps` по-прежнему connected.

Если tool не находится: откройте список tools сервера в UI OpenCode, повторите запрос с точным именем.

---

## Если не коннектится

| Симптом | Что проверить |
| --- | --- |
| disconnected | Аддон в Blender, один клиент на сокет, команда `uvx` из терминала |
| Tool not found | Имена из list вашей сборки, не из чужого туториала |
| Странные ошибки | Закрыть второй `uvx`/второй OpenCode с тем же MCP |

Дальше тяжёлую сцену и аватар собирайте в [`practice-avatar-blender.md`](./practice-avatar-blender.md) с акцентом на **plan**.