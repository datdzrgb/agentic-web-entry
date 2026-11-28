# Devpost draft · Surplus Relay

**Tagline:** Match surplus food to a receiving policy before you make the trip.

## Description

At closing time, a small grocery or food-rescue volunteer may have one chance to move a donation. A pantry listing rarely answers the questions that matter right then: will it still be open, take this kind and quantity of food, and accept the transport we have? A bad guess creates another trip or wastes the lot.

Surplus Relay evaluates a lot against each receiver’s independently published rules. A coordinator and receiving specialist run in the browser. The specialist reads a local policy feed through a typed site action and, with permission, loads a second organization’s published agent network from a different origin. The planner checks four policy constraints and shows a source revision next to each decision. Browser AI can reorder evidence around the donor’s question; deterministic rules always decide matches and also work when the model cannot load. No signup, API key, or server-side agent is required.

Our sample chilled lot fits Harbor Community Fridge’s evening policy. Removing the cooler makes the blocker visible. Declining the partner contact instead preserves the local results and discloses that the partner could not be checked. All policies shown are fictional; this is a planning decision, never a reservation or food-safety determination.

**Built with:** HTML, CSS, JavaScript, WebAssembly (Transformers.js/MiniLM), and the Open Agentic Web MVP 0.2 publication and permission model. The MIT-licensed source includes a small dependency-free browser runtime, a Streamable HTTP MCP client, and sample declarative policy graphs.

**Links to fill in after approval:** [public site], [MIT source repository], [public YouTube demo].

## 105-second video script for Tien to record in his own voice

| Time | Screen and narration |
| --- | --- |
| 0:00–0:17 | Show the planner. “At closing time, a grocer may have one trip to donate what’s left. A pantry listing doesn't tell you whether it'll take this lot at that hour. I built Surplus Relay to check that before anyone gets in the van.” |
| 0:17–0:38 | Show Evening surplus: 36 chilled portions, 18:30, cooler available. Select instant rules for the recording so there is no download delay. Click **Find receiving matches**. “This is a fictional 36-portion donation. My browser can check local records, but it asks before it reads the independent partner’s policy. The donor’s question and lot stay here.” Tick the run-scoped permission and approve. |
| 0:38–1:02 | Show the one match and expand activity. “Harbor is the only match. It takes chilled lots up to 45 portions in the evening and requires cold transport. You can see where that rule came from, and that the partner’s published agent ran here in the browser. This is a policy match, not a reservation.” |
| 1:02–1:24 | Click **No cooler**, run and approve again. “With the same time and amount but no cooler, there are zero matches. It tells me what changed instead of sending me somewhere on a guess.” |
| 1:24–1:45 | Point to evidence, then the manifest link. “Surplus Relay uses an open, portable agent graph. Browser AI can put the right evidence first, but every gate is a transparent rule. It runs with no account or paid API and the demo always has an instant fallback.” |

## Registration and submission checklist

- [ ] Get Tien’s explicit approval before registering, posting the video/submitting, or spending anything. No spend is needed. Confirm eligibility, the entrant’s representative (if applicable), and rights to project materials. Vietnam is not a named exclusion; review the [official rules](https://cognizant-agenticweb.devpost.com/rules).
- [ ] Using Tien’s authorized free Devpost account, choose **Join Hackathon** at [the challenge](https://cognizant-agenticweb.devpost.com/).
- [ ] After public repository and deploy approval, publish the site and verify a fresh browser can run it without a key. Fill in the demo and repo URLs.
- [ ] Record the demo in a browser with Tien explaining it in his own voice; keep it under two minutes. Use only owned/authorized visuals, music, or marks. Upload to YouTube as **Public** and add that link; no upload has been made.
- [ ] Add the English description and one or more browser screenshots from [the screenshot directory](screenshots/). No Otari email or feedback applies.
- [ ] Submit before **11 Jan 2027, 23:00 Vietnam time / 16:00 UTC / 08:00 PT**. Leave the site free and unrestricted through **18 Jan, 17:00 PT**. Winners may need to provide tax and eligibility forms to Devpost.
