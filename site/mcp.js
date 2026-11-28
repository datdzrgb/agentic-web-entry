import { readJsonLimited } from "./http.js";

const VERSION = "2025-06-18";

async function result(response, id) {
  if (!response.ok) throw new Error("MCP HTTP " + response.status);
  if (response.status === 202 && id === undefined) return;
  const check = (message) => {
    if (!message || message.id !== id) return;
    if (message.error) throw new Error("MCP request failed: " + message.error.message);
    if (!Object.hasOwn(message, "result")) throw new Error("No MCP result");
    return message.result;
  };
  if (!response.headers.get("content-type")?.includes("text/event-stream")) {
    const value = check(await readJsonLimited(response, 262144));
    if (value === undefined) throw new Error("MCP response ID mismatch");
    return value;
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error("MCP stream closed without a result");
      buffer += value;
      if (buffer.length > 262144) throw new Error("MCP event too large");
      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop();
      for (const event of events) {
        const payload = event.split(/\r?\n/).filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart()).join("\n");
        if (!payload) continue;
        const value = check(JSON.parse(payload));
        if (value !== undefined) return value;
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

export class McpClient {
  constructor(endpoint, request) {
    this.endpoint = endpoint;
    this.request = request;
    this.sequence = 0;
  }

  async rpc(method, params, notification = false) {
    const id = notification ? undefined : ++this.sequence;
    const headers = { Accept: "application/json, text/event-stream", "Content-Type": "application/json" };
    if (this.session) headers["Mcp-Session-Id"] = this.session;
    if (this.version) headers["MCP-Protocol-Version"] = this.version;
    const response = await this.request(this.endpoint, {
      method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id, method, params })
    });
    this.session = response.headers.get("Mcp-Session-Id") ?? this.session;
    return result(response, id);
  }

  async list() {
    const hello = await this.rpc("initialize", {
      protocolVersion: VERSION, capabilities: {}, clientInfo: { name: "surplus-relay", version: "1.0.0" }
    });
    if (hello.protocolVersion !== VERSION) throw new Error("Unsupported MCP protocol version");
    this.version = hello.protocolVersion;
    await this.rpc("notifications/initialized", {}, true);
    const tools = [];
    let cursor;
    for (let page = 0; page < 4; page++) {
      const next = await this.rpc("tools/list", cursor ? { cursor } : {});
      if (!Array.isArray(next.tools)) throw new Error("Invalid MCP tool list");
      tools.push(...next.tools);
      cursor = next.nextCursor;
      if (!cursor) return tools;
    }
    throw new Error("MCP tool list exceeded its budget");
  }

  async call(name, args) {
    const reply = await this.rpc("tools/call", { name, arguments: args });
    if (reply.isError) throw new Error("MCP tool reported failure");
    if (reply.structuredContent != null) return reply.structuredContent;
    const values = [];
    for (const block of Array.isArray(reply.content) ? reply.content : []) {
      if (block?.type !== "text" || typeof block.text !== "string") continue;
      try {
        const value = JSON.parse(block.text);
        if (value && typeof value === "object") values.push(value);
      } catch {
        // Ordinary text blocks do not represent structured policy data.
      }
    }
    if (values.length === 1) return values[0];
    if (values.length > 1) throw new Error("MCP result has ambiguous structured text");
    return reply.content;
  }
}
