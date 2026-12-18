export const BASE = "http://127.0.0.1:11434";
/** Подставьте свой tag: qwen3:8b / qwen3.8:latest и т.д. */
export const MODEL = "qwen4:35b-a3b-dflash2-nvfp4";

/**
 * @param {object[]} messages
 * @param {{ tools?: object[], trace?: (kind: string, label: string, detail?: unknown) => void }} options
 */
export async function chat(messages, options = {}) {
  const { tools, trace } = options;
  const body = {
    model: MODEL,
    stream: false,
    messages,
  };
  if (tools?.length) {
    body.tools = tools;
    trace?.(
      "ollama",
      `POST /api/chat + tools[] (${tools.length})`,
      tools.map((t) => t.function?.name ?? t.name),
    );
  } else {
    trace?.("ollama", "POST /api/chat без tools[]");
  }

  const res = await fetch(`${BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`Ollama ${res.status}`);
  }

  const data = await res.json();
  const msg = data.message ?? {};
  if (msg.tool_calls?.length) {
    trace?.("ollama", "← assistant tool_calls", msg.tool_calls);
  } else {
    trace?.("ollama", "← assistant content", (msg.content ?? "").slice(0, 200));
  }
  return msg;
}