import { McpClient } from "./mcp.js";
import { readJsonLimited } from "./http.js";

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const identifier = /^[a-z][a-z0-9_]{0,63}$/;
const agentIdentifier = /^[a-z][a-z0-9_-]{0,63}$/i;
const object = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const has = (obj, key) => Object.hasOwn(obj ?? {}, key);
const inputOf = (agent, input) => Object.fromEntries(
  Object.entries(input).filter(([key]) => has(agent?.function?.parameters?.properties, key))
);
const readOnly = new Set(["category", "quantity", "hours", "transport"]);
const schemaKeys = new Set(["$schema", "type", "title", "description", "default", "examples",
  "enum", "const", "properties", "required", "additionalProperties", "items", "maxItems", "minItems",
  "maxLength", "minLength", "minimum", "maximum"]);

function address(value, base) {
  const url = new URL(value, base);
  if (url.username || url.password || url.hash || (url.protocol !== "https:" &&
    !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw new Error("The runtime requires HTTPS (or loopback HTTP for development).");
  }
  return url;
}

export function validAgainst(value, schema) {
  if (typeof schema === "boolean") return schema;
  if (!object(schema) || Object.keys(schema).some((key) => !schemaKeys.has(key))) return false;
  if (schema.enum && !schema.enum.includes(value)) return false;
  if (has(schema, "const") && schema.const !== value) return false;
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  return types.some((type) => {
  switch (type) {
    case "object":
      return object(value) && (schema.required ?? []).every((key) => has(value, key))
        && Object.entries(value).every(([key, item]) => has(schema.properties, key)
          ? validAgainst(item, schema.properties[key])
          : schema.additionalProperties === undefined || validAgainst(item, schema.additionalProperties));
    case "array":
      return Array.isArray(value) && value.length >= (schema.minItems ?? 0) && value.length <= (schema.maxItems ?? 100)
        && (schema.items === undefined || value.every((x) => validAgainst(x, schema.items)));
    case "string": return typeof value === "string" && value.length >= (schema.minLength ?? 0) && value.length <= (schema.maxLength ?? 8192);
    case "boolean": return typeof value === "boolean";
    case "integer":
    case "number": return Number.isFinite(value) && (type !== "integer" || Number.isInteger(value))
      && value >= (schema.minimum ?? -Infinity) && value <= (schema.maximum ?? Infinity);
    case "null": return value === null;
    case undefined: return Object.keys(schema).every((key) => ["$schema", "enum", "const", "description", "title", "default", "examples"].includes(key));
    default: return false;
  }
  });
}

export function validateNetwork(graph, entry, links) {
  if (!object(graph) || !Array.isArray(graph.tools) || !graph.tools.length || graph.tools.length > 20) throw new Error("Invalid agent graph");
  const agents = new Map();
  for (const node of graph.tools) {
    if (!object(node) || typeof node.name !== "string" || !agentIdentifier.test(node.name) || agents.has(node.name)
      || has(node, "class") || has(node, "code") || has(node, "toolbox")
      || typeof node.instructions !== "string" || !node.instructions.trim() || node.instructions.length > 10000
      || typeof node.function?.description !== "string" || node.function?.parameters?.type !== "object"
      || !Array.isArray(node.tools) || node.tools.length > 12
      || (has(node, "site_actions") && (!Array.isArray(node.site_actions) || !node.site_actions.every((x) => typeof x === "string" && identifier.test(x))))) {
      throw new Error("Malformed, duplicate, or executable agent definition");
    }
    if (node.relay_records !== undefined) recordsOf(node.relay_records);
    agents.set(node.name, node);
  }
  if (!agents.has(entry.front_man)) throw new Error("Invalid front agent");
  for (const node of agents.values()) {
    for (const tool of node.tools) {
      if (typeof tool === "string" && (agents.has(tool) || has(links, tool) || /^(https?:\/\/|\/)/.test(tool))) continue;
      if (object(tool) && typeof tool.url === "string" && Array.isArray(tool.tools) && tool.tools.every((x) => typeof x === "string")) continue;
      throw new Error("Unresolved tool reference in " + node.name);
    }
  }
  return agents;
}

export function recordsOf(input) {
  if (!Array.isArray(input) || input.length > 20) throw new Error("Invalid receiving records");
  return input.map((r) => {
    if (!object(r) || typeof r.id !== "string" || !identifier.test(r.id) || typeof r.name !== "string" || r.name.length > 80 ||
      !Array.isArray(r.categories) || !r.categories.length || !r.categories.every((c) => ["produce", "dry", "chilled"].includes(c))
      || !Number.isInteger(r.max) || r.max < 1 || r.max > 10000 || typeof r.coldTransport !== "boolean"
      || !timePattern.test(r.open) || !timePattern.test(r.close) || r.open >= r.close || typeof r.revision !== "string" || !/^[\w-]{1,24}$/.test(r.revision)) {
      throw new Error("Invalid receiving record");
    }
    return { id: r.id, name: r.name, categories: r.categories, max: r.max, open: r.open, close: r.close, coldTransport: r.coldTransport, revision: r.revision };
  });
}

const categoryNames = { produce: "Fresh produce", dry: "Shelf-stable goods", chilled: "Chilled prepared food" };

export function evaluate(record, lot, focus = "category") {
  const checks = [
    { key: "category", ok: record.categories.includes(lot.category), text: record.categories.includes(lot.category) ? categoryNames[lot.category] + " accepted" : categoryNames[lot.category] + " not accepted" },
    { key: "quantity", ok: lot.quantity <= record.max, text: record.max + "-portion intake limit" },
    { key: "hours", ok: record.open <= lot.arrival && lot.arrival < record.close, text: record.open + "–" + record.close + " receiving" },
    { key: "transport", ok: lot.category !== "chilled" || !record.coldTransport || lot.cold, text: lot.category !== "chilled" || !record.coldTransport ? "No cold-transport flag for this lot" : lot.cold ? "Cold transport declared" : "Cold transport required" }
  ];
  checks.sort((a, b) => Number(a.ok) - Number(b.ok) || Number(b.key === focus) - Number(a.key === focus));
  return { ...record, match: checks.every(({ ok }) => ok), checks };
}

export class BrowserRuntime {
  constructor({ base, router, confirm = async () => false, trace = () => {}, fetcher = globalThis.fetch.bind(globalThis), limits = {} }) {
    this.base = address(base);
    this.router = router;
    this.confirm = confirm;
    this.trace = trace;
    this.fetcher = fetcher;
    this.limits = { depth: 6, agents: 12, requests: 18, ms: 60000, ...limits };
    this.actions = new Map();
  }

  registerAction({ name, description, effect, schema, handler }) {
    if (!identifier.test(name) || !description || !["read", "write"].includes(effect) || schema?.type !== "object" ||
      typeof handler !== "function" || this.actions.has(name)) throw new Error("Invalid site action registration");
    this.actions.set(name, { description, effect, schema, handler });
  }

  async run({ lot, inquiry, network, partner, instant = false }) {
    if (!has(categoryNames, lot?.category) || !Number.isInteger(lot.quantity) || lot.quantity < 1 || lot.quantity > 10000 ||
      !timePattern.test(lot.arrival) || typeof lot.cold !== "boolean") throw new Error("Enter a valid donation lot.");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("Execution time budget expired")), this.limits.ms);
    const turn = { controller, requests: 0, invocations: 0, errors: [], trustedArtifacts: new Set(), partner };
    try {
      const root = await this.load(new URL(network, this.base), turn);
      this.trace("router", "Browser inference · model or deterministic rules");
      const output = await this.invoke(root, root.front, { inquiry }, turn, []);
      const ranking = await this.router.rank(inquiry, instant, controller.signal, root.model, (label) => this.trace("model", label));
      controller.signal.throwIfAborted();
      const focus = readOnly.has(ranking.focus) ? ranking.focus : "category";
      return { results: output.map((record) => evaluate(record, lot, focus)).sort((a, b) => Number(b.match) - Number(a.match)),
        mode: ranking.mode, focus, warnings: turn.errors };
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }

  async approval(info, turn) {
    const { signal } = turn.controller;
    signal.throwIfAborted();
    const allowed = await new Promise((resolve, reject) => {
      const abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      Promise.resolve().then(() => this.confirm({ ...info, signal })).then(resolve, reject)
        .finally(() => signal.removeEventListener("abort", abort));
    });
    if (allowed === "run" && info.rememberable) turn.trustedArtifacts.add(info.origin);
    this.trace("consent", (allowed ? "Allowed · " : "Denied · ") + info.origin + " · " + info.purpose);
    if (!allowed) throw new Error("Permission declined for " + info.purpose);
  }

  async request(url, site, purpose, turn, options = {}, details) {
    const destination = address(url, site?.base ?? this.base);
    turn.controller.signal.throwIfAborted();
    if (++turn.requests > this.limits.requests) throw new Error("Remote request budget exceeded");
    if (destination.origin !== this.base.origin) {
      const policy = site?.policy;
      if (policy?.deny_origins?.includes(destination.origin) ||
        (policy?.mode === "closed" && !site.allowed.includes(destination.origin))) throw new Error("Origin blocked by publisher policy: " + destination.origin);
      const rememberable = purpose.startsWith("read network ") || purpose === "read peer link map";
      if (!rememberable || !turn.trustedArtifacts.has(destination.origin)) {
        await this.approval({ origin: destination.origin, purpose, details, rememberable }, turn);
      }
    }
    this.trace("contact", destination.origin + " · " + purpose);
    return this.fetcher(destination, { ...options, mode: "cors", credentials: "omit", redirect: "error", signal: turn.controller.signal });
  }

  async json(url, site, purpose, turn) {
    const response = await this.request(url, site, purpose, turn);
    if (!response.ok) throw new Error(purpose + ": HTTP " + response.status);
    return readJsonLimited(response, 160000);
  }

  async load(url, turn, caller) {
    const target = address(url);
    const name = target.pathname.split("/").pop();
    if (!agentIdentifier.test(name) || target.search) throw new Error("A peer URL must name the exact network");
    const base = new URL(".", target);
    const manifest = await this.json(new URL("agent-manifest.json", base), caller, "read network manifest", turn);
    if (manifest?.peer_policy && (!["open", "closed"].includes(manifest.peer_policy.mode) ||
      (has(manifest.peer_policy, "deny_origins") && !Array.isArray(manifest.peer_policy.deny_origins)))) throw new Error("Invalid peer policy");
    const entries = Array.isArray(manifest?.networks) ? manifest.networks.filter((x) => x?.name === name) : [];
    if (entries.length !== 1 || typeof entries[0].hocon !== "string") throw new Error("Exact network not found: " + name);
    const [entry] = entries;
    const graph = await this.json(address(entry.hocon, base), caller, "read network definition", turn);
    const linkFile = await this.json(new URL("links.json", base), caller, "read peer link map", turn);
    if (linkFile?.version !== 1) throw new Error("Invalid link map");
    const links = object(linkFile.networks?.[name]) ? linkFile.networks[name] : {};
    const agents = validateNetwork(graph, entry, links);
    return { base, id: new URL(name, base).href, name, front: entry.front_man, agents, links, model: manifest.llm_router?.model,
      policy: manifest.peer_policy, allowed: Array.isArray(manifest.allowed_peers) ? manifest.allowed_peers : [] };
  }

  async invoke(site, name, input, turn, chain) {
    const signal = turn.controller.signal;
    signal.throwIfAborted();
    const key = site.id + "#" + name;
    if (chain.includes(key)) throw new Error("Composition cycle stopped: " + name);
    if (chain.length >= this.limits.depth || ++turn.invocations > this.limits.agents) throw new Error("Agent execution budget exceeded");
    const agent = site.agents.get(name);
    if (!agent || !validAgainst(input, agent.function.parameters)) throw new Error("Invalid agent arguments: " + name);
    this.trace("agent", name.replaceAll("_", " ") + " · " + site.name);
    const out = agent.relay_records === undefined ? [] : recordsOf(agent.relay_records).map((r) => ({ ...r, source: site.id, independent: site.base.origin !== this.base.origin }));
    for (const action of agent.site_actions ?? []) {
      if (site.base.href !== this.base.href) throw new Error("Peer site actions are not enabled");
      const value = await this.callAction(action, {}, turn);
      if (action === "get_receiving_records") out.push(...recordsOf(value).map((r) => ({ ...r, source: this.base.href, independent: false })));
    }
    for (const tool of agent.tools) {
      if (typeof tool === "string" && site.agents.has(tool)) {
        out.push(...await this.invoke(site, tool, inputOf(site.agents.get(tool), input), turn, [...chain, key]));
        continue;
      }
      try {
        if (object(tool)) {
          const endpoint = address(tool.url, site.base);
          for (const approvedTool of tool.tools) {
            const data = await this.callMcp(endpoint, approvedTool, {}, site, turn);
            out.push(...recordsOf(data?.records ?? data).map((r) => ({ ...r, source: endpoint.href, sourceType: "mcp", independent: endpoint.origin !== this.base.origin })));
          }
          continue;
        }
        const primary = site.base.href === this.base.href;
        const target = address(primary && tool === "partner_policy" && turn.partner ? turn.partner : has(site.links, tool) ? site.links[tool] : tool, site.base);
        const targetKey = target.href;
        if ([...chain, key].some((visited) => visited.startsWith(targetKey + "#"))) throw new Error("Composition cycle stopped");
        const peer = await this.load(target, turn, site);
        const request = inputOf(peer.agents.get(peer.front), { inquiry: "Return your published receiving rules." });
        out.push(...await this.invoke(peer, peer.front, request, turn, [...chain, key]));
      } catch (error) {
        signal.throwIfAborted();
        turn.errors.push(error.message);
        this.trace("error", error.message);
      }
    }
    return out;
  }

  async callAction(name, args, turn) {
    const action = this.actions.get(name);
    if (!action || !validAgainst(args, action.schema)) throw new Error("Invalid site action: " + name);
    const proposed = structuredClone(args);
    const requestId = globalThis.crypto.randomUUID();
    if (action.effect === "write") await this.approval({ origin: this.base.origin, purpose: name, details: proposed, requestId }, turn);
    this.trace("action", name.replaceAll("_", " ") + " · " + action.effect);
    try {
      turn.controller.signal.throwIfAborted();
      const value = await action.handler(proposed, { requestId, signal: turn.controller.signal });
      turn.controller.signal.throwIfAborted();
      return value;
    } catch (error) {
      if (action.effect === "write") throw new Error("Write outcome unknown (" + requestId + "); not retried.", { cause: error });
      throw error;
    }
  }

  async callMcp(url, name, args, site, turn) {
    const endpoint = address(url, site.base);
    if (endpoint.origin === this.base.origin) await this.approval({ origin: endpoint.origin, purpose: "discover MCP tools" }, turn);
    const client = new McpClient(endpoint, (target, options) => {
      const { method } = JSON.parse(options.body);
      return this.request(target, site, "MCP " + method, turn, options, method === "tools/call" ? args : undefined);
    });
    const tools = await client.list();
    const tool = tools.find((x) => x.name === name);
    if (!tool || !validAgainst(args, tool.inputSchema)) throw new Error("Invalid MCP tool or arguments");
    if (endpoint.origin === this.base.origin) await this.approval({ origin: endpoint.origin, purpose: "call MCP tool " + name, details: args }, turn);
    this.trace("tool", "MCP · " + name);
    try {
      return await client.call(name, args);
    } catch (error) {
      throw new Error("MCP call did not return a confirmed result; not retried. " + error.message);
    }
  }
}
