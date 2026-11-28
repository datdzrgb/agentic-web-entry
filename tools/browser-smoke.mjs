import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";

const debug = process.env.CHROME_DEBUG_URL ?? "http://127.0.0.1:9223";
const [tab] = (await (await fetch(debug + "/json/list")).json()).filter(({ type }) => type === "page");
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});
const pending = new Map();
const failed = [];
let id = 0;
socket.addEventListener("message", ({ data }) => {
  const reply = JSON.parse(data);
  if (reply.method === "Network.loadingFailed" && !reply.params.canceled) failed.push(reply.params.errorText);
  if (reply.method === "Runtime.exceptionThrown") failed.push(reply.params.exceptionDetails.text);
  if (!pending.has(reply.id)) return;
  const { resolve, reject } = pending.get(reply.id);
  pending.delete(reply.id);
  reply.error ? reject(new Error(reply.error.message)) : resolve(reply.result);
});
const command = (method, params = {}) => new Promise((resolve, reject) => {
  pending.set(++id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const response = await command("Runtime.evaluate", { expression, returnByValue: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.text);
  return response.result.value;
};
const until = async (expression, time = 45000) => {
  const end = Date.now() + time;
  while (Date.now() < end) {
    if (await evaluate(expression)) return;
    await pause(100);
  }
  throw new Error("Timed out waiting for: " + expression);
};
const click = (selector) => evaluate("document.querySelector(" + JSON.stringify(selector) + ").click()");
const screenshot = async (name) => {
  if (!process.argv.includes("--screenshots")) return;
  const dir = new URL("../docs/screenshots/", import.meta.url);
  await mkdir(dir, { recursive: true });
  const { data } = await command("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(new URL(name + ".png", dir), Buffer.from(data, "base64"));
};
const approve = async () => {
  await until("document.querySelector('#consent').open");
  await click("#remember-consent");
  await click("#approve");
  await until("!document.querySelector('#consent').open");
};

try {
  await command("Page.enable");
  await command("Network.enable");
  await command("Runtime.enable");
  await command("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1120, deviceScaleFactor: 1, mobile: false });
  await command("Page.navigate", { url: "http://127.0.0.1:4173/" });
  await until("document.querySelector('#inquiry')?.value.includes('still open')");
  await screenshot("01-planner");
  await click("#run");
  await until("document.querySelector('#consent').open");
  assert.equal(await evaluate("document.querySelector('#consent-origin').textContent"), "http://127.0.0.1:4174");
  await screenshot("02-partner-permission");
  await approve();
  await until("!document.querySelector('#run').disabled");
  const mode = await evaluate("document.querySelector('#mode').textContent");
  assert.match(mode, /^(BROWSER AI|RULES FALLBACK)$/);
  assert.match(await evaluate("document.querySelector('.match').innerText"), /Harbor Community Fridge[\s\S]*Independent peer/);
  const citation = await evaluate(`(() => {
    const source = document.querySelector('.match .result-source');
    return { url: source.querySelector('a').href, revision: source.textContent.split(' · ').at(-1) };
  })()`);
  assert.equal(citation.url, "http://127.0.0.1:4174/partner/receiving-policy.json");
  const response = await fetch(citation.url);
  assert.equal(response.ok, true);
  assert.ok((await response.json()).some((record) => record.id === "harbor" && record.revision === citation.revision));
  assert.equal(await evaluate("document.querySelectorAll('.match').length"), 1);
  assert.match(await evaluate("document.querySelector('.result-summary').innerText"), /Focus: Receiving window/);
  await evaluate("document.querySelector('#audit').open = true");
  const activity = await evaluate("document.querySelector('#trace').innerText");
  assert.match(activity, /MCP\s+tools\/list/);
  assert.match(activity, /MCP\s+tools\/call/);
  if (mode === "BROWSER AI") assert.match(activity, /MODEL\s+Selected read_receiving_policy/);
  await evaluate("const trace = document.querySelector('#trace'); trace.scrollTop = trace.scrollHeight");
  await screenshot("03-policy-match");
  console.log("Default run (" + mode + "): 1 of 3 policies matched; independent peer, MCP discovery and call verified");
  await click('[data-preset="cooler"]');
  await click("#instant");
  await click("#run");
  await approve();
  await until("!document.querySelector('#run').disabled");
  assert.equal(await evaluate("document.querySelectorAll('.match').length"), 0);
  assert.match(await evaluate("document.querySelector('#results').innerText"), /Cold transport required/);
  console.log("Instant rules: no cooler means 0 of 3 matches");
  await click("#run");
  await until("document.querySelector('#consent').open");
  await click("#decline");
  await until("!document.querySelector('#run').disabled");
  assert.equal(await evaluate("document.querySelectorAll('.result-card').length"), 2);
  assert.match(await evaluate("document.querySelector('.warning').textContent"), /Permission declined/);
  console.log("Denied partner: no partner match claimed; 2 local policies remain visible");
  if (failed.length) console.log("Browser resource errors: " + failed.join(", "));
} finally {
  socket.close();
}
