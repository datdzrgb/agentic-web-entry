import { cp, readFile, writeFile } from "node:fs/promises";

const [repository, revision] = process.argv.slice(2);
if (!/^[\w.-]+\/[\w.-]+$/.test(repository) || !/^[a-f0-9]{40}$/.test(revision)) {
  throw new Error("Usage: node tools/pages.mjs <owner/repo> <full-commit-sha>");
}
const staging = new URL("../.pages/", import.meta.url);
await cp(new URL("../site/", import.meta.url), staging, { recursive: true });
const path = new URL("links.json", staging);
const links = JSON.parse(await readFile(path, "utf8"));
links.networks.surplus_relay.partner_policy = "https://raw.githubusercontent.com/" + repository + "/" + revision + "/site/partner/receiving_policy";
await writeFile(path, JSON.stringify(links, null, 2) + "\n");
