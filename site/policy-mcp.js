const protocolVersion = "2025-06-18";
export const policyTool = {
  name: "read_receiving_policy",
  description: "Fetch the publisher's current public receiving policy",
  inputSchema: { type: "object", properties: {}, additionalProperties: false }
};

export function policyMcpTransport(readPolicy) {
  const session = crypto.randomUUID();
  let initialized = false;
  return async (_endpoint, { body, headers }) => {
    const { jsonrpc, method, params, id } = JSON.parse(body);
    const reply = (result) => Response.json({ jsonrpc: "2.0", id, result }, { headers: { "Mcp-Session-Id": session } });
    const reject = (code, message) => Response.json({ jsonrpc: "2.0", id, error: { code, message } });
    if (jsonrpc !== "2.0") return reject(-32600, "Expected JSON-RPC 2.0");
    if (method === "initialize" && params?.protocolVersion === protocolVersion) {
      return reply({ protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "browser-policy-mcp", version: "1.0.0" } });
    }
    if (headers["Mcp-Session-Id"] !== session || headers["MCP-Protocol-Version"] !== protocolVersion) {
      return reject(-32600, "MCP session or version mismatch");
    }
    if (method === "notifications/initialized" && id === undefined) {
      initialized = true;
      return new Response(null, { status: 202 });
    }
    if (!initialized) return reject(-32600, "MCP session is not initialized");
    if (method === "tools/list") return reply({ tools: [policyTool] });
    if (method === "tools/call" && params?.name === policyTool.name && params.arguments && Object.keys(params.arguments).length === 0) {
      return reply({ structuredContent: { records: await readPolicy() } });
    }
    return reject(-32601, "Unsupported MCP operation");
  };
}
