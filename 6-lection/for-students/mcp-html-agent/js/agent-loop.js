import { chat } from "./ollama.js";
import { callMcpTool, mcpState } from "./mcp-host.js";

/** Синхрон с system.md + опционально MCP instructions после connect */
export const SYSTEM_BASE = `Ты агент в браузере. Отвечай по-русски, коротко.
Если доступны MCP tools console-lab — вызывай их через tool calling: log_message, counter_bump, counter_read.
Не выдумывай другие имена tools.`;

const MAX_STEPS = 8;

function buildSystem() {
  if (!mcpState.ready || !mcpState.instructions) {
    return SYSTEM_BASE;
  }
  return `${SYSTEM_BASE}

--- MCP instructions (с сервера при initialize) ---
${mcpState.instructions}`;
}

/**
 * @param {object} opts
 * @param {string} opts.userText
 * @param {object[]} opts.ollamaTools native tools из mcp-host
 * @param {boolean} opts.useMcp
 * @param {(line: string) => void} opts.appendLog
 * @param {(kind: string, label: string, detail?: unknown) => void} opts.trace
 */
export async function runAgentLoop({
  userText,
  ollamaTools,
  useMcp,
  appendLog,
  trace,
}) {
  const messages = [
    { role: "system", content: buildSystem() },
    { role: "user", content: userText },
  ];

  trace("prompt", "system (первый ход)", {
    chars: messages[0].content.length,
    hasMcpInstructions: mcpState.ready && !!mcpState.instructions,
  });

  for (let step = 1; step <= MAX_STEPS; step++) {
    appendLog(`— шаг ${step} —`);
    const tools = useMcp && ollamaTools.length ? ollamaTools : undefined;
    const assistantMsg = await chat(messages, { tools, trace });

    messages.push({
      role: "assistant",
      content: assistantMsg.content ?? "",
      ...(assistantMsg.tool_calls?.length
        ? { tool_calls: assistantMsg.tool_calls }
        : {}),
    });

    const calls = assistantMsg.tool_calls ?? [];
    if (!calls.length) {
      appendLog(`assistant: ${assistantMsg.content ?? ""}`);
      return assistantMsg.content ?? "";
    }

    if (!useMcp) {
      appendLog("assistant запросил tool, но MCP выключен");
      return assistantMsg.content ?? "";
    }

    for (const call of calls) {
      const fn = call.function ?? call;
      const name = fn.name;
      const args =
        typeof fn.arguments === "string"
          ? JSON.parse(fn.arguments)
          : fn.arguments ?? {};

      appendLog(`tool_call: ${name}(${JSON.stringify(args)})`);

      const result = await callMcpTool(name, args, trace);
      messages.push({
        role: "tool",
        tool_name: name,
        content: result,
      });
      appendLog(`tool_result: ${result.slice(0, 300)}`);
    }
  }

  appendLog("лимит шагов");
  return "";
}