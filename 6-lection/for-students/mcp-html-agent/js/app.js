import { connectMcp, mcpState, resetMcp } from "./mcp-host.js";
import { runAgentLoop } from "./agent-loop.js";

const logEl = document.getElementById("log");
const promptEl = document.getElementById("prompt");
const mcpUrlEl = document.getElementById("mcpUrl");
const useMcpEl = document.getElementById("useMcp");
const mcpStatusEl = document.getElementById("mcpStatus");

/** @type {object[]} */
let ollamaTools = [];

function appendLog(line) {
  logEl.textContent += `${line}\n`;
  logEl.scrollTop = logEl.scrollHeight;
}

function trace(kind, label, detail) {
  let extra = "";
  if (detail !== undefined) {
    extra =
      typeof detail === "string"
        ? `: ${detail}`
        : `: ${JSON.stringify(detail)}`;
  }
  appendLog(`[${kind}] ${label}${extra}`);
}

function setMcpStatus(text) {
  mcpStatusEl.textContent = text;
}

document.getElementById("connectMcp").addEventListener("click", async () => {
  const url = mcpUrlEl.value.trim();
  if (!url) return;
  try {
    setMcpStatus("connecting…");
    ollamaTools = await connectMcp(url, trace);
    setMcpStatus(`ok, ${ollamaTools.length} tools`);
    useMcpEl.checked = true;
  } catch (e) {
    resetMcp();
    ollamaTools = [];
    setMcpStatus("error");
    appendLog(`ошибка MCP: ${e.message}`);
  }
});

document.getElementById("send").addEventListener("click", async () => {
  const text = promptEl.value.trim();
  if (!text) return;
  promptEl.value = "";
  appendLog(`user: ${text}`);

  try {
    await runAgentLoop({
      userText: text,
      ollamaTools,
      useMcp: useMcpEl.checked && mcpState.ready,
      appendLog,
      trace,
    });
  } catch (e) {
    appendLog(`ошибка: ${e.message}`);
  }
});