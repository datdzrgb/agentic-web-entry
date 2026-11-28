import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";

const root = new URL("../site/", import.meta.url);
const types = { ".html": "text/html", ".json": "application/json", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

for (const port of [4173, 4174]) {
  createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url, "http://127.0.0.1").pathname;
      const file = new URL("." + (pathname.endsWith("/") ? pathname + "index.html" : pathname), root);
      if (!file.href.startsWith(root.href)) throw new Error("Invalid path");
      let data = await readFile(file);
      if (port === 4173 && pathname === "/links.json") {
        const links = JSON.parse(data);
        links.networks.surplus_relay.partner_policy = "http://127.0.0.1:4174/partner/receiving_policy";
        data = JSON.stringify(links);
      }
      res.writeHead(200, { "Content-Type": types[extname(file.pathname)] ?? "application/octet-stream", "Access-Control-Allow-Origin": "*" });
      res.end(data);
    } catch {
      res.writeHead(404).end("Not found");
    }
  }).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
}
