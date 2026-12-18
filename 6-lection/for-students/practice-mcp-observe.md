# Практика · смотрим MCP глазами (Network + консоль)

Цель: увидеть цепочку **HTML-host → MCP HTTP → Ollama `tools[]` → `tool_calls` → `tools/call`**, не собирая агент с нуля.

Код уже в каталоге: [`mcp-lab-http/`](./mcp-lab-http/), [`mcp-html-agent/`](./mcp-html-agent/).  
**Не** просите OpenCode «напиши этот агент» — только наблюдайте.

Нужны: Node, Python 3, Ollama с tool-capable моделью, `OLLAMA_ORIGINS` как на паре 5.

---

## Что должно получиться

Три окна:

```text
Терминал A: node mcp-lab-http/server.mjs     ← логи tools/call
Терминал B: http.server для mcp-html-agent
Браузер:    страница + DevTools → Network
```

После вопроса в чате: в Network видны POST на `:3847/mcp` и `:11434/api/chat` с `tools`; в терминале A — строка лога.

---

## M1 · MCP-сервер

```bash
cd mcp-lab-http
node server.mjs
```

**Проверка:** в stderr есть `listening http://127.0.0.1:3847/mcp`. Окно не закрывайте.

---

## M2 · Страница host

В `mcp-html-agent/js/ollama.js` поставьте свой `MODEL` (tag из `ollama list`).

```bash
cd mcp-html-agent
python3 -m http.server 8765
```

Откройте `http://127.0.0.1:8765/`. DevTools → вкладка **Network**.

**Проверка:** заголовок «MCP host в браузере», поле URL = `http://127.0.0.1:3847/mcp`.

---

## M3 · Подключить MCP (ещё без чата)

Нажмите **Подключить MCP**.

**Проверка в `#log`:**

- `initialize` и ответ с `serverInfo`;
- `notifications/initialized`;
- `tools/list` и три имени: `log_message`, `counter_bump`, `counter_read`;
- фраза про витрину `tools[]` для Ollama.

**Проверка в Network:** POST на `:3847/mcp` (несколько кадров handshake/list).  
**В терминале A** пока могут быть только логи initialize — без `tools/call` нормально.

---

## M4 · Один ход с tool

Галочка «Передавать tools[]» **включена**. В поле:

```text
Через MCP запиши в консоль сервера фразу «привет с observe» и кратко скажи, что вернул tool.
```

**Проверка в Network (фильтр Fetch/XHR):**

1. POST `…/api/chat` — в Request JSON есть массив **`tools`**.  
2. В Response — `message.tool_calls` (или пустой content + tool_calls).  
3. POST `…:3847/mcp` с `"method":"tools/call"` и `"name":"log_message"`.  
4. Ещё один POST `/api/chat` с сообщением `role: "tool"`.

**Проверка в терминале A:** строка вроде `tool:log_message` / `привет с observe`.  
**В `#log`:** `tool_call` → `tool_result` → текст ассистента.

---

## M5 · Без витрины

Снимите галочку «Передавать tools[]». Снова попросите записать что-то через MCP.

**Проверка:** в логе `POST /api/chat без tools[]`; в терминале A **нет** нового `tools/call` на эту фразу. Модель отвечает текстом «не могу» / без вызова — ожидаемо.

---

## Зачем это было

| Где смотрели | Смысл |
| --- | --- |
| `#log` / stderr MCP | Host шлёт JSON-RPC, сервер исполняет |
| Request `/api/chat` + `tools` | Витрина не обязана жить в system prompt |
| `tool_calls` | Модель предложила вызов |
| `tools/call` | Host исполнил; модель сама на `:3847` не ходила |