import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { BrowserRuntime, evaluate, validAgainst, validateNetwork } from "../site/runtime.js";
import { BrowserInference, ruleFocus } from "../site/inference.js";
import { readJsonLimited } from "../site/http.js";

test("streamed JSON enforces a byte cap before buffering a full response", async () => {
  const encoder = new TextEncoder();
  const chunk = encoder.encode('"ééé');
  let canceled = false;
  const response = new Response(new ReadableStream({
    pull(controller) { controller.enqueue(chunk); },
    cancel() { canceled = true; }
  }));
  await assert.rejects(readJsonLimited(response, 6), /exceeds 6 bytes/);
  assert.equal(canceled, true);
  assert.equal(await readJsonLimited(new Response('"é"'), 4), "é");
});

const base = "https://relay.example/entry/";
const peer = "https://fridge.example/policies/";
const read = async (path) => JSON.parse(await readFile(new URL("../site/" + path, import.meta.url)));
const [manifest, network, links, peerManifest, peerGraph, peerLinks, local, peerRecords] = await Promise.all([
  read("agent-manifest.json"), read("surplus_relay.network.json"), read("links.json"),
  read("partner/agent-manifest.json"), read("partner/receiving_policy.network.json"),
  read("partner/links.json"), read("receiving-records.json"), read("partner/receiving-policy.json")
]);
links.networks.surplus_relay.partner_policy = peer + "receiving_policy";
const lot = { category: "chilled", quantity: 36, arrival: "18:30", cold: true };

function fixture({ confirm = () => true, graph = network, partnerManifest = peerManifest, partnerGraph = peerGraph,
  manifestData = manifest, onRequest, limits, pick = ({ choices }) => choices[0].label === "Donation type" ? 3 : 0 } = {}) {
  const calls = [];
  const events = [];
  const rankings = [];
  const ops = new Map([
    [base + "agent-manifest.json", manifestData], [base + "links.json", links],
    [base + "surplus_relay.network.json", graph], [peer + "agent-manifest.json", partnerManifest],
    [peer + "receiving_policy.network.json", partnerGraph], [peer + "links.json", peerLinks],
    [peer + "receiving-policy.json", peerRecords]
  ]);
  const runtime = new BrowserRuntime({
    base, limits, confirm, trace: (...record) => events.push(record),
    router: { choose: async (step) => { rankings.push(step); return pick(step); } },
    fetcher: async (url, options) => {
      calls.push({ url: url.href, options });
      return (await onRequest?.(url, options)) ?? (ops.has(url.href) ? Response.json(ops.get(url.href)) : new Response("", { status: 404 }));
    }
  });
  runtime.registerAction({ name: "get_receiving_records", description: "Read local policies", effect: "read",
    schema: { type: "object", additionalProperties: false }, handler: () => Promise.resolve(local) });
  const run = (options = {}) => runtime.run({ lot, inquiry: "Which place requires a cooler?", network: "surplus_relay",
    privateContext: { private_note: "must not be forwarded" }, ...options });
  return { runtime, calls, events, rankings, run };
}

test("published graphs run locally including a consented exact peer, with caller inference and no private data sent", async () => {
  const dialogs = [];
  const altered = structuredClone(peerManifest);
  altered.llm_router.model = "untrusted-alternate";
  const { run, calls, events, rankings } = fixture({ partnerManifest: altered, confirm: (entry) => dialogs.push(entry) && true });
  const output = await run();
  assert.deepEqual(output.results.filter((r) => r.match).map((r) => r.id), ["harbor"]);
  assert.equal(output.results[0].independent, true);
  assert.equal(output.results[0].checks[0].key, "transport");
  assert.equal(dialogs.length, 4);
  assert.ok(dialogs.every((request) => request.origin === "https://fridge.example"));
  assert.ok(rankings.every(({ model }) => model === manifest.llm_router.model));
  assert.deepEqual(events.filter(([type]) => type === "agent").map(([, text]) => text.split(" · ")[0]), ["coordinator", "receiving specialist", "intake desk"]);
  assert.deepEqual(events.filter(([type]) => type === "mcp").map(([, text]) => text.split(" · ")[0]),
    ["initialize", "notifications/initialized", "tools/list", "tools/call"]);
  assert.equal(output.results[0].sourceType, "mcp-peer");
  assert.equal(output.results[0].source, peer + "receiving-policy.json");
  assert.equal(output.results[0].revision, peerRecords[0].revision);
  assert.ok(calls.filter(({ url }) => url.startsWith(peer)).every(({ options }) => options.credentials === "omit"
    && options.headers === undefined && options.body === undefined && options.redirect === "error"));
});

test("explicit one-run approval is scoped to public artifacts and expires on the next run", async () => {
  let count = 0;
  const { run } = fixture({ confirm: () => (++count === 1 ? "run" : false) });
  assert.equal((await run()).results.length, 3);
  const denied = await run();
  assert.equal(count, 2);
  assert.equal(denied.results.length, 2);
  assert.match(denied.warnings[0], /Permission declined/);
});

test("zero-argument delegates receive no undeclared inquiry field", async () => {
  const graph = structuredClone(network);
  const peer = structuredClone(peerGraph);
  graph.tools[1].function.parameters = peer.tools[0].function.parameters = { type: "object", additionalProperties: false };
  const { run } = fixture({ graph, partnerGraph: peer });
  assert.equal((await run()).results.length, 3);
});

test("closed origin and an exact-name mismatch never silently substitute a partner", async () => {
  const closed = fixture({ manifestData: { ...manifest, peer_policy: { mode: "closed" } } });
  assert.match((await closed.run()).warnings[0], /Origin blocked/);
  assert.equal(closed.calls.filter(({ url }) => url.startsWith(peer)).length, 0);
  const missing = fixture({ partnerManifest: { ...peerManifest, networks: [{ ...peerManifest.networks[0], name: "wrong" }] } });
  assert.match((await missing.run()).warnings[0], /Exact network not found/);
  assert.equal(missing.calls.filter(({ url }) => url.startsWith(peer)).length, 1);
});

test("malformed graphs, cycles, and execution over budget stop visibly", async () => {
  const graph = structuredClone(network);
  graph.tools[0].tools[0] = graph.tools[1].name = "receiving-specialist";
  assert.equal(validateNetwork(graph, manifest.networks[0], links.networks.surplus_relay).size, 2);
  graph.tools[1].tools.push("missing_agent");
  assert.throws(() => validateNetwork(graph, manifest.networks[0], links.networks.surplus_relay), /Unresolved/);
  graph.tools[1].tools = ["coordinator"];
  const cycled = fixture({ graph });
  await assert.rejects(cycled.run(), /cycle/);
  assert.equal(cycled.rankings.length, 3);
  const budget = fixture({ limits: { agents: 1 } });
  await assert.rejects(budget.run(), /Agent execution budget exceeded/);
  assert.equal(budget.rankings.length, 1);
});

test("model receives instructions and observations and chooses which declared tool runs next", async () => {
  const { run, events, rankings } = fixture({
    pick: ({ choices }) => choices.findIndex((choice) => choice.label === "partner_policy") === 1 ? 1 : 0
  });
  assert.equal((await run()).mode, "Browser AI");
  const modelChoices = events.filter(([kind]) => kind === "model").map(([, label]) => label);
  assert.ok(modelChoices.indexOf("Selected partner_policy") < modelChoices.indexOf("Selected get_receiving_records"));
  const specialistSteps = rankings.filter(({ instructions }) => instructions.includes("chilled transport"));
  assert.equal(specialistSteps.length, 2);
  assert.deepEqual(specialistSteps[1].observations, ["partner_policy returned 1 policy records"]);
});

test("time questions prioritize the receiving window even when they also describe the food", async () => {
  const { run } = fixture();
  const { focus, results } = await run({ inquiry: "What time can I drop off chilled food?", instant: true });
  assert.equal(focus, "hours");
  assert.equal(results.find((r) => r.id === "harbor").checks[0].key, "hours");
  assert.equal(ruleFocus("Do you accept chilled food?"), "category");
});

test("matching is mechanical and fail-closed for quantity, cutoff and transport", () => {
  const record = peerRecords[0];
  assert.equal(evaluate(record, lot).match, true);
  assert.equal(evaluate(record, { ...lot, quantity: 46 }).match, false);
  assert.equal(evaluate(record, { ...lot, arrival: "20:00" }).match, false);
  assert.equal(evaluate(record, { ...lot, cold: false }).checks[0].ok, false);
  assert.equal(validAgainst({ x: "bad" }, { type: "object", properties: { x: { type: "string", pattern: "^good$" } } }), false);
  assert.equal(validAgainst({ x: "good" }, { type: "object", properties: { x: { type: "string", pattern: "^good$" } } }), false);
});

test("MCP handshake, session, discovery, validated call, and streamed result run without credentials", async () => {
  const remote = structuredClone(peerGraph);
  remote.tools[0].tools = [{ url: "./mcp", tools: ["receiving_records"] }];
  const requests = [];
  const confirmations = [];
  const { run } = fixture({ partnerGraph: remote, confirm: (entry) => confirmations.push(entry) && true, onRequest: (url, options) => {
    if (url.href !== peer + "mcp") return;
    const { method, id, params } = JSON.parse(options.body);
    requests.push(method);
    assert.equal(options.credentials, "omit");
    assert.equal(options.headers.Authorization, undefined);
    if (method !== "initialize") {
      assert.equal(options.headers["Mcp-Session-Id"], "demo-session");
      assert.equal(options.headers["MCP-Protocol-Version"], "2025-06-18");
    }
    const reply = (result) => ({ jsonrpc: "2.0", id, result });
    if (method === "initialize") return Response.json(reply({ protocolVersion: "2025-06-18" }), { headers: { "Mcp-Session-Id": "demo-session" } });
    if (method === "notifications/initialized") return new Response(null, { status: 202 });
    if (method === "tools/list") return Response.json(reply({ tools: [{ name: "receiving_records", inputSchema: { type: "object", additionalProperties: false } }] }));
    assert.deepEqual(params, { name: "receiving_records", arguments: {} });
    return new Response('data: {"jsonrpc":"2.0","method":"notifications/progress"}\n\ndata: ' + JSON.stringify(reply({
      content: [{ type: "text", text: JSON.stringify({ records: peerRecords }) }]
    })) + "\n\n", { headers: { "Content-Type": "text/event-stream" } });
  } });
  const [match] = (await run()).results.filter((r) => r.match);
  assert.equal(match.id, "harbor");
  assert.equal(match.source, peer + "mcp");
  assert.deepEqual(requests, ["initialize", "notifications/initialized", "tools/list", "tools/call"]);
  assert.equal(confirmations.length, 7);
  assert.deepEqual(confirmations.at(-1).details, {});
});

for (const decline of [false, true]) {
  test("MCP retains earlier results when a later call is " + (decline ? "declined" : "unsuccessful"), async () => {
    const remote = structuredClone(peerGraph);
    const names = ["receiving_records", "additional_records"];
    remote.tools[0].tools = [{ url: "./mcp", tools: names }];
    const called = [];
    const { run } = fixture({
      partnerGraph: remote,
      confirm: ({ purpose }) => !(decline && called.length === 1 && purpose === "MCP tools/call"),
      onRequest: (url, options) => {
        if (url.href !== peer + "mcp") return;
        const { method, id, params } = JSON.parse(options.body);
        const reply = (result) => Response.json({ jsonrpc: "2.0", id, result });
        if (method === "initialize") return reply({ protocolVersion: "2025-06-18" });
        if (method === "notifications/initialized") return new Response(null, { status: 202 });
        if (method === "tools/list") return reply({ tools: names.map((name) => ({ name, inputSchema: { type: "object" } })) });
        called.push(params.name);
        return reply(params.name === names[0] ? { structuredContent: { records: peerRecords } } : { isError: true });
      }
    });
    const { results, warnings } = await run({ instant: true });
    assert.deepEqual(results.filter((r) => r.match).map((r) => r.id), ["harbor"]);
    assert.deepEqual(called, decline ? names.slice(0, 1) : names);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], decline ? /Permission declined/ : /MCP tool reported failure/);
  });
}

test("writes require reviewed arguments; failures are not retried", async () => {
  const reviewed = [];
  const { runtime } = fixture({ confirm: (entry) => reviewed.push(entry) && true });
  const turn = { controller: new AbortController(), trustedArtifacts: new Set() };
  let calls = 0;
  runtime.registerAction({ name: "demo_write", description: "Synthetic write", effect: "write", schema: { type: "object" },
    handler: () => { calls++; throw new Error("Disconnected"); } });
  await assert.rejects(runtime.callAction("demo_write", { proposal: "test" }, turn), /outcome unknown.*not retried/i);
  assert.deepEqual(reviewed[0].details, { proposal: "test" });
  assert.equal(calls, 1);
});

test("browser model scores set focus; unavailable worker times out to deterministic rules", async () => {
  const worker = { postMessage() {
    [0.05, 0.12, 0.81, 0.26].forEach((score, index) => this.onmessage({ data: { score, index } }));
    this.onmessage({ data: { done: true } });
  } };
  const model = new BrowserInference({ model: "demo", worker: () => worker });
  const streamed = [];
  const step = { model: "demo", instructions: "Pick evidence", inquiry: "Who is still open?", observations: [],
    choices: [{ label: "type" }, { label: "quantity" }, { label: "hours" }, { label: "transport" }],
    onScore: (value) => streamed.push(value) };
  assert.equal(await model.choose(step), 2);
  assert.equal(streamed.length, 4);
  let stopped = false;
  const offline = new BrowserInference({ model: "demo", timeout: 5, worker: () => ({ postMessage() {}, terminate() { stopped = true; } }) });
  assert.equal(await offline.choose(step), null);
  assert.equal(ruleFocus("Do I need a cooler?"), "transport");
  assert.equal(stopped, true);
  const { run, rankings } = fixture({ pick: () => null });
  assert.equal((await run()).mode, "Rules fallback");
  assert.equal(rankings.length, 1);
});
