# Devpost draft · Surplus Relay

**Tagline:** Match surplus food to a receiving policy before you make the trip.

## Description

At closing time, a small grocery or food-rescue volunteer may have one chance to move a donation. A pantry listing rarely answers the questions that matter right then: will it still be open, take this kind and quantity of food, and accept the transport we have? A bad guess creates another trip or wastes the lot.

Surplus Relay evaluates a lot against each receiver’s independently published rules. A coordinator and receiving specialist run in the browser. The specialist reads a local policy feed through a typed site action and, with permission, loads a second organization’s published agent network from a different origin. The peer discovers and calls an MCP tool that reads its published policy. The planner checks four policy constraints and shows a source revision next to each decision. Browser AI reads agent instructions and chooses tools; deterministic rules decide matches and remain available if the model cannot load. No signup, API key, or server-side agent is required.

Our sample chilled lot fits Harbor Community Fridge’s evening policy. Removing the cooler makes the blocker visible. Declining the partner contact instead preserves the local results and discloses that the partner could not be checked. All policies shown are fictional; this is a planning decision, never a reservation or food-safety determination.

**Built with:** HTML, CSS, JavaScript, WebAssembly (Transformers.js/SmolLM2), and the Open Agentic Web MVP 0.2 publication and permission model. The MIT-licensed source includes a browser runtime, a Streamable HTTP MCP client, a browser-hosted MCP demo transport, and sample declarative policy graphs.

**Links to fill in after approval:** [public site], [MIT source repository], [public YouTube demo].

## 105-second video script for Tien to record in his own voice

| Time | Screen and narration |
| --- | --- |
| 0:00–0:17 | Show the planner. “At closing time, a grocer may have one trip to donate what’s left. A pantry listing doesn't tell you whether it'll take this lot at that hour. I built Surplus Relay to check that before anyone gets in the van.” |
| 0:17–0:38 | Show Evening surplus: 36 chilled portions, 18:30, cooler available. Select instant rules for the recording so there is no download delay. Click **Find receiving matches**. “This is a fictional 36-portion donation. My browser can check local records, but it asks before it reads the independent partner’s policy. The donor’s question and lot stay here.” Tick the run-scoped permission and approve. |
| 0:38–1:02 | Show the one match and expand activity. “Harbor is the only match. It takes chilled lots up to 45 portions in the evening and requires cold transport. Here you can see the independent agent and its MCP discovery and tool call. This is a policy match, not a reservation.” |
| 1:02–1:24 | Click **No cooler**, run and approve again. “With the same time and amount but no cooler, there are zero matches. It tells me what changed instead of sending me somewhere on a guess.” |
| 1:24–1:45 | Point to evidence, then the manifest link. “Surplus Relay uses an open, portable agent graph. Browser AI can put the right evidence first, but every gate is a transparent rule. It runs with no account or paid API and the demo always has an instant fallback.” |

## Registration and submission checklist

- [ ] Get Tien’s explicit approval before registering, posting the video/submitting, or spending anything. No spend is needed. Confirm eligibility, the entrant’s representative (if applicable), and rights to project materials. Vietnam is not a named exclusion; review the [official rules](https://cognizant-agenticweb.devpost.com/rules).
- [ ] Using Tien’s authorized free Devpost account, choose **Join Hackathon** at [the challenge](https://cognizant-agenticweb.devpost.com/).
- [ ] After public repository and deploy approval, publish the site and verify a fresh browser can run it without a key. Fill in the demo and repo URLs.
- [ ] Record the demo in a browser with Tien explaining it in his own voice; keep it under two minutes. Use only owned/authorized visuals, music, or marks. Upload to YouTube as **Public** and add that link; no upload has been made.
- [ ] Add the English description and one or more browser screenshots from [the screenshot directory](screenshots/). No Otari email or feedback applies.
- [ ] Recheck the organizer repository for the separate submission validator announced in its README, and run it if available.
- [ ] Submit before **11 Jan 2027, 23:00 Vietnam time / 16:00 UTC / 08:00 PT**. Leave the site free and unrestricted through **18 Jan, 17:00 PT**. Winners may need to provide tax and eligibility forms to Devpost.

## Conformance notes for submission review

The [official rules](https://cognizant-agenticweb.devpost.com/rules) use the specification as it stood at the start of the submission period and define the first judging stage as pass/fail against the submission requirements. They require a publicly accessible, conforming network JSON file, a browser runtime, and an interaction interface. The LLM/key configuration interface is explicitly optional.

- [MVP Profile 0.2 §1](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md#1-scope-and-conformance) permits different runtimes, and [§2](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md#2-tenet-one-common-multi-agent-representation) permits publishing equivalent, fully resolved Neuro SAN JSON. It does not require an authored `.hocon` file or generator-specific formatting.
- [§3.3](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md#33-minimum-public-files) makes MCP manifest metadata and `.well-known` discovery optional. This is separate from [§3.1](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md#31-minimum-runtime-behavior)'s MCP client requirement: Surplus Relay ships that client, not a public MCP endpoint. [§4](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md#4-tenet-three-pluggable-inference) explicitly permits omitting BYOK when the default inference path runs the network. The demo's default path runs SmolLM2 in the browser without credentials.
- The [organizer README at `90d561d`](https://github.com/cognizant-ai-labs/agentic-web/blob/90d561d6185d3b5625f9d8055da4d259074af745/README.md#testing) distinguishes its announced submission validator from `build_network.mjs --check` and says the latter enforces starter conventions that other implementations need not follow. The starter parser reads both published graphs as identical data; its generated-JSON comparison differs only in formatting. Its other errors concern the starter's required `llm_router.byok_router` and `agent_mcp` metadata. We do not add configuration for features the site does not offer.

Both graphs passed the pinned reference runtime validator and the organizer's live `check_partner.mjs` check across two local origins. These checks do not certify the judges' final decision.
