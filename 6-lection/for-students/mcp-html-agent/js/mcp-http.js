/** Один JSON-RPC кадр → Streamable HTTP POST */

export async function mcpPost(url, message) {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify(message),
  });

  if (res.status === 202) {
    return { accepted: true };
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`MCP HTTP ${res.status}: ${text.slice(0, 300)}`);
  }

  return res.json();
}