# Surplus Relay

Surplus Relay helps food-rescue volunteers and small grocers check an end-of-day donation against published receiving rules **before** they make a trip. Compare portions, receiving windows, donation type, and transport requirements. Each result cites a policy revision and distinguishes a policy match from a booking. The three organizations and their rules are fictional.

## Run

Use Node.js 22 or later; no install, login, API key, or build is needed:

```sh
npm test
npm start
```

Open **http://127.0.0.1:4173**. Port 4174 serves the peer from a second browser origin with CORS. Try **Evening surplus** and approve public policy reads for the run; Harbor should be the only match. **No cooler** changes that to none. Denying the peer still returns the two local policy checks, with the peer marked unavailable.

By default the site loads Transformers.js and quantized SmolLM2-135M-Instruct in a WebAssembly worker. The asset downloads come from jsDelivr and Hugging Face. The model reads each agent's instructions and observes tool results before choosing the next declared tool. It also ranks which evidence to show first; exact policy rules determine eligibility. Text and inference stay on the device. If a model decision fails or exceeds 30 seconds, the site uses deterministic rules automatically; select **Skip model download** to use them immediately. No WebGPU is required.

### Open agentic web surface

- `site/agent-manifest.json`, `site/surplus_relay.network.json`, and `site/links.json` publish a Neuro SAN-shaped two-agent graph and a separately bound peer network. The partner publishes its own manifest, graph, and link map in `site/partner/`.
- `site/runtime.js` reads that graph before running the coordinator and receiving specialist in the browser. The receiving specialist calls a typed, read-only page action and resolves the exact named peer. Peer programs run as data in the caller, never as downloaded JavaScript. The receiving-record schema is an application extension; peers need to produce that shape to participate in this planner. Requests never pass browser storage, donor input, or credentials to the peer; its public data is untrusted.
- `site/mcp.js` supports Streamable HTTP MCP discovery and calls with a negotiated session, JSON or SSE replies, schema checks, and consent. In the demo, the peer declares a browser-hosted MCP transport: the same client sends MCP JSON-RPC to an in-browser handler that reads the publisher's live public policy artifact over consented HTTPS. The activity log shows the handshake, discovery and call. GitHub Pages serves only static assets; it is not a public MCP endpoint. Redirects are rejected rather than followed without approval. Cross-site writes and forwarding private fields are not enabled.
- The conformance target is [MVP Profile 0.2 at `fd872b9`](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md). Both graphs pass that revision's reference runtime validator. The organizer's current `check_partner.mjs` accepts both networks across the two local origins. The current `build_network.mjs --check` also enforces its starter's BYOK, manifest, and generated-file conventions; this independent runtime deliberately does not ship a BYOK router or the starter's generated bundle. These checks are not a guarantee of the judges' conformance decision.

### Deploy after approval (free)

1. Push to a **public** GitHub repository; the project site and the peer's read-only policy files both need to be publicly available.
2. In **Settings → Pages**, choose **GitHub Actions** as the source. Manually run **Publish GitHub Pages** on main. The workflow assembles only `site/` and points the peer binding at the exact published commit on `raw.githubusercontent.com`. That is a distinct origin; the browser only retrieves the three public JSON artifacts after consent.
3. Open the workflow's Pages URL in a fresh browser and confirm it can run with no login, the peer request can be allowed and declined, and both JSON origins serve the required CORS headers. Keep the demo live and unrestricted through judging. This workflow has not yet been run against a live GitHub repository.

Any static HTTPS server can also host `site/` as-is with a same-origin bundled peer. The planner can bind a different exact peer URL using `?partner=...`; deployment defaults belong in `links.json`. See [the submission draft](docs/SUBMISSION.md).
