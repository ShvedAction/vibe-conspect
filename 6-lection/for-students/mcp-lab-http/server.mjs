#!/usr/bin/env node
/**
 * Учебный MCP: Streamable HTTP, zero-deps (node:http).
 *
 *   node server.mjs
 *   URL: http://127.0.0.1:3847/mcp
 *
 * Сессий нет — один счётчик на процесс (достаточно для лабы).
 * CORS включён для браузерного host (mcp-html-agent).
 */

import http from "node:http";

const HOST = process.env.HOST ?? "127.0.0.1";
const PORT = Number(process.env.PORT ?? "3847");
const PATH = process.env.MCP_PATH ?? "/mcp";

/** @type {{ initialized: boolean, counter: number }} */
const state = { initialized: false, counter: 0 };

const TOOLS = [
  {
    name: "log_message",
    description:
      "Пишет строку в консоль процесса MCP-сервера (stderr) и возвращает эхо в tool result.",
    inputSchema: {
      type: "object",
      properties: {
        level: {
          type: "string",
          enum: ["info", "warn", "error"],
          description: "Уровень для префикса в логе",
        },
        text: { type: "string", description: "Текст сообщения" },
      },
      required: ["text"],
    },
  },
  {
    name: "counter_bump",
    description: "Увеличивает счётчик на сервере (state в памяти процесса).",
    inputSchema: {
      type: "object",
      properties: {
        delta: { type: "integer", description: "На сколько увеличить", default: 1 },
      },
    },
  },
  {
    name: "counter_read",
    description: "Возвращает текущий счётчик.",
    inputSchema: { type: "object", properties: {} },
  },
];

function log(...args) {
  console.error(new Date().toISOString(), "[mcp-lab-http]", ...args);
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  res.setHeader(
    "Access-Control-Allow-Origin",
    origin && origin !== "null" ? origin : "*",
  );
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Accept, Mcp-Session-Id",
  );
}

function jsonResponse(req, res, status, body) {
  applyCors(req, res);
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : null);
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function handleInitialize(params, id) {
  const version = params?.protocolVersion ?? "2024-11-05";
  state.initialized = true;
  log("initialize", params?.clientInfo);
  return {
    jsonrpc: "2.0",
    id,
    result: {
      protocolVersion: version,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "vibe-mcp-console-lab", version: "1.0.0" },
      instructions:
        "Учебный MCP: вызовы tools видны в терминале, где запущен server.mjs. Не трогает ФС и сеть.",
    },
  };
}

function toolResultText(text, isError = false) {
  return { content: [{ type: "text", text }], isError };
}

function handleToolsCall(params, id) {
  const name = params?.name;
  const args = params?.arguments ?? {};
  log("tools/call", name, args);

  switch (name) {
    case "log_message": {
      const text = String(args.text ?? "");
      const level = args.level ?? "info";
      log(`tool:log_message [${level}]`, text);
      return {
        jsonrpc: "2.0",
        id,
        result: toolResultText(`logged [${level}]: ${text}`),
      };
    }
    case "counter_bump": {
      const delta = Number(args.delta ?? 1);
      if (!Number.isFinite(delta)) {
        return {
          jsonrpc: "2.0",
          id,
          result: toolResultText("delta must be a number", true),
        };
      }
      state.counter += delta;
      log("counter_bump →", state.counter);
      return {
        jsonrpc: "2.0",
        id,
        result: toolResultText(`counter=${state.counter}`),
      };
    }
    case "counter_read":
      log("counter_read →", state.counter);
      return {
        jsonrpc: "2.0",
        id,
        result: toolResultText(`counter=${state.counter}`),
      };
    default:
      return {
        jsonrpc: "2.0",
        id,
        result: toolResultText(`Unknown tool: ${name}`, true),
      };
  }
}

function dispatch(message) {
  const { method, params, id } = message;

  if (method === "initialize") {
    return { response: handleInitialize(params, id) };
  }

  if (!state.initialized) {
    return { response: rpcError(id, -32002, "Server not initialized") };
  }

  if (method === "notifications/initialized") {
    log("notifications/initialized");
    return { notification: true };
  }

  if (method === "ping") {
    return { response: { jsonrpc: "2.0", id, result: {} } };
  }

  if (method === "tools/list") {
    return {
      response: {
        jsonrpc: "2.0",
        id,
        result: { tools: TOOLS },
      },
    };
  }

  if (method === "tools/call") {
    return { response: handleToolsCall(params, id) };
  }

  if (id === undefined) {
    return { notification: true };
  }

  return { response: rpcError(id, -32601, `Method not found: ${method}`) };
}

async function handlePost(req, res) {
  let body;
  try {
    body = await readBody(req);
  } catch {
    jsonResponse(req, res, 400, rpcError(null, -32700, "Parse error"));
    return;
  }

  const message = Array.isArray(body) ? body[0] : body;
  if (!message || typeof message !== "object") {
    jsonResponse(req, res, 400, rpcError(null, -32600, "Invalid Request"));
    return;
  }

  const isNotification =
    message.method !== undefined && message.id === undefined;

  if (isNotification) {
    dispatch(message);
    applyCors(req, res);
    res.writeHead(202);
    res.end();
    return;
  }

  if (message.method === undefined || message.id === undefined) {
    jsonResponse(req, res, 400, rpcError(null, -32600, "Invalid Request"));
    return;
  }

  const out = dispatch(message);
  jsonResponse(req, res, 200, out.response);
}

http
  .createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      applyCors(req, res);
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === "GET" && (req.url === "/" || req.url === "")) {
      applyCors(req, res);
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(`MCP lab — POST ${PATH}\n`);
      return;
    }

    if (req.url !== PATH && req.url !== `${PATH}/`) {
      applyCors(req, res);
      res.writeHead(404);
      res.end();
      return;
    }

    if (req.method === "POST") {
      await handlePost(req, res);
      return;
    }

    if (req.method === "GET") {
      applyCors(req, res);
      res.writeHead(405, { Allow: "POST" });
      res.end();
      return;
    }

    applyCors(req, res);
    res.writeHead(405);
    res.end();
  })
  .listen(PORT, HOST, () => {
    log(`listening http://${HOST}:${PORT}${PATH}`);
  });