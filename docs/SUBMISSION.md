# Devpost submission · Surplus Relay

**Project name:** Surplus Relay

**Tagline:** Match surplus food to a receiving policy before you make the trip.

**Built with tags:** HTML, CSS, JavaScript, WebAssembly, Transformers.js, SmolLM2, MCP, GitHub Pages

**Try it out:**

- Live site: https://datdzrgb.github.io/agentic-web-entry/
- MIT-licensed source: https://github.com/datdzrgb/agentic-web-entry

**Demo video URL:** `[PUBLIC YOUTUBE URL — replace after Tien uploads]`

**Screenshots:** Upload [03-policy-match.png](screenshots/03-policy-match.png) first (the matched policy and MCP activity), then [01-planner.png](screenshots/01-planner.png) (the planner) and [02-partner-permission.png](screenshots/02-partner-permission.png) (permission before contacting the peer).

## About the project

### Inspiration

At closing time, a grocery or food-rescue volunteer may get one trip to move a donation. A pantry listing rarely answers whether the receiver is still open, can accept that kind and quantity of food, or needs a cooler. We wanted volunteers to answer those questions before loading the van.

### What it does

Enter a donation type, portion count, arrival time, and whether cold transport is available. Surplus Relay compares the lot with local receiving policies and, with your permission, the published policy of a peer agent network. It shows why each policy matched or did not, along with the policy revision. The sample chilled lot matches Harbor Community Fridge; remove the cooler and it no longer matches. Decline the peer request and the local results remain visible. The demo policies are fictional: a match is not a booking or a food-safety determination.

### How we built it

A coordinator and receiving specialist run a declarative agent network in the browser. SmolLM2, running locally through Transformers.js and WebAssembly, reads agent instructions and chooses which tools to call. A typed site action reads local records; the peer network, loaded from a separate origin with consent, discovers and calls a browser-hosted MCP tool to read its policy. Deterministic checks evaluate category, quantity, receiving hours, and cold transport. If the model cannot load, those checks still run. The static GitHub Pages site needs no account, key, or server-side agent.

### Challenges we ran into

The model needs time to download, but a volunteer should never have to wait for it just to check a policy. We made instant rules available and kept the evidence checks independent of the model. Cross-origin calls also needed explicit permission and a way to keep local evidence visible when peer evidence is unavailable.

### Accomplishments that we're proud of

The full consent-to-MCP flow works on a static deployment. A judge can see the peer contact, tool discovery, and tool call in the activity log, then open the policy JSON behind the displayed revision. Changing one input makes the reason for a failed match clear.

### What we learned

The model is useful for choosing tools and organizing evidence, not for deciding whether a lot meets a receiving rule. Keeping the checks deterministic made it easier to explain a match and preserve trustworthy partial results.

### What's next for Surplus Relay

Pilot the policy format with actual food-rescue organizations, add freshness and emergency closure information, and test whether volunteers can avoid unsuccessful drop-offs. Keep any future reservation workflow separate from advisory matches.

## 1:45 browser recording script for Tien

Open the [live site](https://datdzrgb.github.io/agentic-web-entry/) in Chrome. Run the default scenario once before recording so the model is cached, then reload. Record the browser and narrate in your own voice. If inference takes time during recording, trim the wait without skipping the permission dialog, result, or activity.

| Time | Show | Say |
| --- | --- | --- |
| 0:00–0:15 | Planner and headline. | “At closing time, a grocer may have one trip to donate what’s left. A pantry listing doesn’t tell you whether it’ll take this lot at that hour. Surplus Relay checks that before you make the trip.” |
| 0:15–0:34 | Select **Evening surplus**: 36 chilled portions, 18:30, cooler available. Leave **Skip model download** off. Click **Find receiving matches**. | “I’ve got 36 chilled portions, an evening arrival, and a cooler. The browser checks local policies and asks before contacting the peer. The lot and my question stay in this browser.” |
| 0:34–0:47 | Hold on the permission dialog, select the run-scoped permission, then approve. | “This permission covers the peer’s public network files for this run. It doesn’t send the peer my donation details.” |
| 0:47–1:09 | Show **Browser AI** and Harbor’s one match. Expand **View agent activity** and point out the manifest contact and MCP `tools/list` and `tools/call`. | “Harbor is the only match. Its evening window, 45-portion limit, and cold-transport rule all fit. Here’s the peer manifest, then MCP discovery and the tool call that reads the policy. This is a policy match, not a reservation.” |
| 1:09–1:24 | Choose **No cooler**, enable **Skip model download**, run and approve. Show zero matches and Harbor’s cold-transport blocker. | “Same lot, same time, no cooler. Instant rules show zero matches, and Harbor’s card tells me why: cold transport is required.” |
| 1:24–1:36 | Run again and decline the peer. Show the warning and two local results. | “If I decline the peer, I still get the two local results. The app tells me that it couldn’t check Harbor.” |
| 1:36–1:45 | Show the live URL and then the public repository URL. | “Try Surplus Relay on GitHub Pages. The browser runtime and sample networks are open source. No account or API key required.” |

## Tien’s YouTube and Devpost checklist

1. **Approve the entry and confirm eligibility.** Read the [official rules](https://cognizant-agenticweb.devpost.com/rules), confirm rights to the work, and designate an authorized representative if entering as a team. No spend is needed.
2. **Record the demo.** Show the live site running in a browser, narrate it yourself, and keep the final video under two minutes. Use only materials you have rights to. Use English or supply an English translation.
3. **Upload to YouTube.** Sign in to your YouTube account, choose **Create → Upload video**, select the recording, and set the title to **Surplus Relay — Open Agentic Web Challenge Demo**. Paste this description:

   > Surplus Relay checks a donation against published receiving policies before a volunteer makes the trip. This demo shows permission before peer contact, an in-browser MCP policy lookup, and the no-cooler and declined-peer cases.
   >
   > Try it: https://datdzrgb.github.io/agentic-web-entry/
   >
   > MIT-licensed source: https://github.com/datdzrgb/agentic-web-entry

4. **Make the video Public.** In YouTube’s **Visibility** step, choose **Public** (not Unlisted or Private), publish, and copy the watch URL. Open it signed out to confirm it plays.
5. **Join on Devpost.** Sign in to your existing free Devpost account or create one, go to the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/), click **Join Hackathon**, and start the project submission.
6. **Fill the submission fields.** Paste the project name, tagline, **About the project** sections and **Built with** tags above. Add the live site and source repo under **Try it out** (or put the source URL in the description if there is no separate field). Add the public YouTube watch URL and upload the screenshots listed above. No Otari account email or feedback applies. Provide English text or translations for all submission materials.
7. **Review and submit.** Verify the live site, source, and video links while signed out; check the organizer’s [validator announcement](https://github.com/cognizant-ai-labs/agentic-web#testing) and run the separate submission validator if available. Submit on Devpost before **11 Jan 2027, 23:00 ICT / 16:00 UTC / 08:00 PT**. Keep the site free and unrestricted for judging through **18 Jan 2027, 17:00 PT**.

## Conformance notes for submission review

The [official rules](https://cognizant-agenticweb.devpost.com/rules) use the specification as it stood at the start of the submission period and define the first judging stage as pass/fail against the submission requirements. They require a publicly accessible, conforming network JSON file, a browser runtime, and an interaction interface. The LLM/key configuration interface is explicitly optional.

- [MVP Profile 0.2 §1](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md#1-scope-and-conformance) permits different runtimes, and [§2](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md#2-tenet-one-common-multi-agent-representation) permits publishing equivalent, fully resolved Neuro SAN JSON. It does not require an authored `.hocon` file or generator-specific formatting.
- [§3.3](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md#33-minimum-public-files) makes MCP manifest metadata and `.well-known` discovery optional. This is separate from [§3.1](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md#31-minimum-runtime-behavior)'s MCP client requirement: Surplus Relay ships that client, not a public MCP endpoint. [§4](https://github.com/cognizant-ai-labs/agentic-web/blob/fd872b9221aeb8ff762b75a5badbf84b23c133cc/docs/worldwide_agentic_web_mvp_spec.md#4-tenet-three-pluggable-inference) explicitly permits omitting BYOK when the default inference path runs the network. The demo's default path runs SmolLM2 in the browser without credentials.
- The [organizer README at `90d561d`](https://github.com/cognizant-ai-labs/agentic-web/blob/90d561d6185d3b5625f9d8055da4d259074af745/README.md#testing) distinguishes its announced submission validator from `build_network.mjs --check`, which enforces starter conventions. On normalized copies of both graphs, setting `agent_mcp.available: false` and generating the corresponding discovery files left one error: `Manifest: llm_router.byok_router is required for BYOK.` The starter runtime uses that field as a destination for requests authenticated with a visitor’s own key, and MVP §4 requires a working configuration interface if BYOK is offered. Surplus Relay offers no such route or interface, so it does not advertise one to make the starter check pass. This is not a failure of the pinned network validator.

Both graphs passed the pinned reference runtime validator and the organizer's live `check_partner.mjs` check across two local origins. These checks do not certify the judges' final decision.
