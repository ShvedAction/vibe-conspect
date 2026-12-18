import { mcpPost } from "./mcp-http.js";

const PROTOCOL_VERSION = "2024-11-05";

/** @type {{ url: string, tools: object[], instructions: string, ready: boolean }} */
export const mcpState = {
  url: "",
  tools: [],
  instructions: "",
  ready: false,
};

let nextId = 10;

export function resetMcp() {
  mcpState.url = "";
  mcpState.tools = [];
  mcpState.instructions = "";
  mcpState.ready = false;
}

export function mcpToolsForOllama(mcpTools) {
  return mcpTools.map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description ?? "",
      parameters: t.inputSchema ?? { type: "object", properties: {} },
    },
  }));
}

/** Handshake + tools/list; все шаги в trace */
export async function connectMcp(url, trace) {
  resetMcp();
  mcpState.url = url.replace(/\/$/, "");

  trace("host", "MCP → initialize", { method: "initialize" });
  const init = await mcpPost(mcpState.url, {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: "mcp-html-agent", version: "1" },
    },
  });
  trace("host", "MCP ← initialize", init.result?.serverInfo);
  mcpState.instructions = init.result?.instructions ?? "";

  trace("host", "MCP → notifications/initialized");
  await mcpPost(mcpState.url, {
    jsonrpc: "2.0",
    method: "notifications/initialized",
  });
  trace("host", "MCP ← 202 Accepted");

  trace("host", "MCP → tools/list");
  const list = await mcpPost(mcpState.url, {
    jsonrpc: "2.0",
    id: 2,
    method: "tools/list",
    params: {},
  });
  mcpState.tools = list.result?.tools ?? [];
  trace(
    "host",
    "MCP ← tools/list",
    mcpState.tools.map((t) => ({
      name: t.name,
      description: t.description?.slice(0, 80),
    })),
  );

  const ollamaTools = mcpToolsForOllama(mcpState.tools);
  trace(
    "host",
    `Витрина для Ollama: tools[] (${ollamaTools.length} шт.) — уйдут в КАЖДЫЙ /api/chat, пока MCP включён`,
    ollamaTools.map((t) => t.function.name),
  );

  if (mcpState.instructions) {
    trace(
      "host",
      "instructions из initialize → один раз допишем к system (как <mcp_instructions> у харнеса)",
      mcpState.instructions.slice(0, 120) + "…",
    );
  }

  mcpState.ready = true;
  return ollamaTools;
}

export async function callMcpTool(name, args, trace) {
  if (!mcpState.ready) {
    throw new Error("MCP not connected");
  }
  const id = nextId++;
  trace("host", "MCP → tools/call", { name, arguments: args });
  const resp = await mcpPost(mcpState.url, {
    jsonrpc: "2.0",
    id,
    method: "tools/call",
    params: { name, arguments: args ?? {} },
  });

  const block = resp.result;
  const text =
    block?.content?.map((c) => c.text).filter(Boolean).join("\n") ||
    JSON.stringify(resp);
  trace("host", "MCP ← tools/call", text.slice(0, 400));
  if (block?.isError) {
    return `ERROR: ${text}`;
  }
  return text;
}