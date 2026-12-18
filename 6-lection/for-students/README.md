# Пара 6 · материалы для студентов

Раздача к паре 6. Конспекты (по темам отдельно):

- [`lecture-notes.md`](./lecture-notes.md) — MCP  
- [`lecture-notes-image-gen.md`](./lecture-notes-image-gen.md) — генерация картинки из текста  
- [`lecture-notes-vlm.md`](./lecture-notes-vlm.md) — как модель видит картинку (VLM)

Ниже — практики; они **независимы**, но удобный порядок такой:

1. [`practice-mcp-observe.md`](./practice-mcp-observe.md) — учебный MCP + HTML-host: смотрите Network и консоль сервера.  
2. [`practice-mcp-blender-opencode.md`](./practice-mcp-blender-opencode.md) — Blender MCP в OpenCode.  
3. [`practice-native-tools.md`](./practice-native-tools.md) — переделка `my-agent` с пары 5 на Ollama `tools[]`.  
4. [`practice-avatar-blender.md`](./practice-avatar-blender.md) — 3D-аватар: референс → Blender → страница агента.

## Что в каталоге

| Путь | Зачем |
| --- | --- |
| `mcp-lab-http/` | Учебный MCP-сервер на Node (`server.mjs`) |
| `mcp-html-agent/` | Готовый HTML-host: MCP по HTTP + Ollama |
| `assets/agent-avatar.png` | Пример референса персонажа для практики аватара |
| `lecture-notes.md` | Конспект MCP |
| `lecture-notes-image-gen.md` | Конспект text-to-image |
| `lecture-notes-vlm.md` | Конспект VLM |
| `practice-*.md` | Практики |

## Что уже должно быть у вас

- Проект **`my-agent`** с пары 5 (agent loop в браузере + OpenCode).  
- **OpenCode**, **Ollama**, модель с **tool calling** (класс Qwen3 / аналог — не микро-модель без tools).  
- Для Blender-практик: **Blender** с GUI, MCP-аддон в состоянии connected, `uvx` в PATH (как в заметках преподавателя к установке).  
- CORS Ollama: `OLLAMA_ORIGINS` — как в паре 5 (статика / `file://`).

Код агента в `mcp-html-agent` **уже готов** — в первой практике его не генерируете, а наблюдаете.