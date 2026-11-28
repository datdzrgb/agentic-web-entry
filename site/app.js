import { BrowserRuntime } from "./runtime.js";
import { BrowserInference, criteria } from "./inference.js";

const byId = (id) => document.getElementById(id);
const base = new URL(".", location.href);
const presets = {
  evening: ["chilled", 36, "18:30", true, "Who is still open by then?"],
  produce: ["produce", 40, "17:30", false, "Can they take all 40 portions?"],
  cooler: ["chilled", 36, "18:30", false, "Does the receiver need a cooler?"]
};
const router = new BrowserInference();
const trace = byId("trace");
const dialog = byId("consent");
const mode = byId("mode");
const progress = byId("progress");
const results = byId("results");

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function log(kind, text) {
  trace.append(element("li", kind.toUpperCase() + "  " + text));
  byId("audit-count").textContent = trace.children.length + " events";
}

function confirmContact({ origin, purpose, details, signal, rememberable }) {
  byId("consent-purpose").textContent = purpose.charAt(0).toUpperCase() + purpose.slice(1) +
    (details ? "\n" + JSON.stringify(details) : ".");
  byId("consent-origin").textContent = origin;
  byId("remember-option").hidden = !rememberable;
  byId("remember-consent").checked = false;
  return new Promise((resolve) => {
    const finish = (allowed) => {
      if (dialog.open) dialog.close();
      dialog.oncancel = null;
      signal.removeEventListener("abort", deny);
      resolve(allowed);
    };
    const deny = (event) => { event?.preventDefault?.(); finish(false); };
    if (signal.aborted) return deny();
    signal.addEventListener("abort", deny, { once: true });
    dialog.oncancel = deny;
    byId("decline").onclick = deny;
    byId("approve").onclick = () => finish(rememberable && byId("remember-consent").checked ? "run" : true);
    dialog.showModal();
  });
}

const runtime = new BrowserRuntime({ base, router, confirm: confirmContact, trace: log });
runtime.registerAction({
  name: "get_receiving_records",
  description: "Read the current local pantry list.",
  effect: "read",
  schema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, { signal }) => {
    const reply = await fetch(new URL("receiving-records.json", base), { signal });
    if (!reply.ok) throw new Error("The local policy feed is unavailable.");
    return await reply.json();
  }
});

function preset(name) {
  const [category, quantity, arrival, cold, inquiry] = presets[name];
  byId("category").value = category;
  byId("quantity").value = quantity;
  byId("arrival").value = arrival;
  byId("cold").checked = cold;
  byId("inquiry").value = inquiry;
  document.querySelectorAll("[data-preset]").forEach((item) => item.setAttribute("aria-pressed", String(item.dataset.preset === name)));
}
document.querySelectorAll("[data-preset]").forEach((item) => item.onclick = () => preset(item.dataset.preset));
preset("evening");

function render({ results: rows, warnings, mode: engine, focus }) {
  const count = rows.filter((record) => record.match).length;
  mode.textContent = engine.toUpperCase();
  const summary = count + " " + (count === 1 ? "policy match" : "policy matches") + " · " + rows.length +
    " receiving " + (rows.length === 1 ? "policy" : "policies") + " · Focus: " + criteria[focus].label;
  progress.textContent = summary;
  results.replaceChildren(element("p", summary, "result-summary"));
  for (const warning of warnings) results.append(element("p", "Partial results · " + warning, "warning"));
  for (const record of rows) {
    const card = element("section", "", record.match ? "result-card match" : "result-card");
    const head = element("div", "", "result-title");
    head.append(element("h3", record.name), element("span", record.match ? "✓ POLICY MATCH" : "NOT A MATCH", "badge"));
    const source = element("p", "", "result-source");
    const label = record.sourceType === "mcp" ? "MCP policy" : record.sourceType === "mcp-peer" ?
      (record.independent ? "Independent peer · MCP" : "Bundled partner · MCP") : record.independent ? "Independent peer" : "Local policy";
    const sourceLabel = element(record.sourceType === "mcp" ? "span" : "a", label);
    if (record.sourceType !== "mcp") {
      sourceLabel.href = record.sourceType === "mcp-peer" ? record.source : record.source.endsWith("/") ?
        new URL("receiving-records.json", record.source) : new URL("agent-manifest.json", new URL(".", record.source));
      sourceLabel.target = "_blank";
      sourceLabel.rel = "noopener noreferrer";
    }
    source.append(sourceLabel, " · " + record.revision);
    const checks = element("ul", "", "checks");
    record.checks.forEach((item) => checks.append(element("li", (item.ok ? "✓ " : "× ") + item.text, item.ok ? "" : "blocked")));
    card.append(head, source, checks);
    results.append(card);
  }
}

byId("lot-form").onsubmit = async (event) => {
  event.preventDefault();
  const run = byId("run");
  run.disabled = true;
  const instant = byId("instant").checked;
  const busy = instant ? "Checking receiving policies…" : "Checking policies and loading browser AI…";
  mode.textContent = "RUNNING";
  progress.textContent = busy;
  results.replaceChildren(element("div", busy, "empty"));
  trace.replaceChildren();
  byId("audit-count").textContent = "0 events";
  try {
    const partner = new URLSearchParams(location.search).get("partner") || undefined;
    const output = await runtime.run({
      network: "surplus_relay", partner, instant,
      inquiry: byId("inquiry").value.trim() || "Which receiving rules matter for this lot?",
      lot: { category: byId("category").value, quantity: byId("quantity").valueAsNumber,
        arrival: byId("arrival").value, cold: byId("cold").checked }
    });
    log("inference", output.mode + " · priority evidence ranking");
    render(output);
  } catch (error) {
    mode.textContent = "CHECK STOPPED";
    progress.textContent = error.message;
    results.replaceChildren(element("p", error.message, "warning"));
    log("error", error.message);
  } finally {
    run.disabled = false;
  }
};
