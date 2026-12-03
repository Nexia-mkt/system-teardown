#!/usr/bin/env node
/**
 * Compiles `.system-teardown/architecture-graph.json` + `assets/system-base-template.html`
 * into a self-contained interactive 3D HTML visualizer (`system_architecture_3d.html`).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_TEMPLATE = path.resolve(__dirname, "../assets/system-base-template.html");

function parseArgs(argv) {
  const opts = {
    graph: ".system-teardown/architecture-graph.json",
    template: DEFAULT_TEMPLATE,
    out: "system_architecture_3d.html",
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--graph" && argv[i + 1]) opts.graph = argv[++i];
    else if (a === "--template" && argv[i + 1]) opts.template = argv[++i];
    else if (a === "--out" && argv[i + 1]) opts.out = argv[++i];
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv);
  const graphPath = path.resolve(opts.graph);
  const tplPath = path.resolve(opts.template);
  const outPath = path.resolve(opts.out);

  if (!fs.existsSync(graphPath)) {
    console.error(`[build-html] Missing graph JSON: ${graphPath}`);
    process.exit(1);
  }
  if (!fs.existsSync(tplPath)) {
    console.error(`[build-html] Missing HTML template: ${tplPath}`);
    process.exit(1);
  }

  const graphRaw = fs.readFileSync(graphPath, "utf8");
  const payload = JSON.parse(graphRaw);
  const tpl = fs.readFileSync(tplPath, "utf8");

  const safeJson = JSON.stringify(payload).replace(/<\/script>/gi, "<\\/script>");
  const injection = `<script>\nwindow.__SYSTEM_TEARDOWN_DATA__ = ${safeJson};\n</script>\n`;

  const marker = "<!-- __SYSTEM_TEARDOWN_INJECT__ -->";
  const html = tpl.includes(marker)
    ? tpl.replace(marker, injection)
    : tpl.replace('<script type="module">', injection + '<script type="module">');

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, "utf8");
  console.log(`OK build-html -> ${outPath} (${Buffer.byteLength(html, "utf8")} bytes, project=${payload.project})`);
}

main();
