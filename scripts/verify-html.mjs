#!/usr/bin/env node
/**
 * Automated HTML / ES Module / GLSL / UI-hygiene verifier for system-teardown outputs.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu;

function main() {
  const target = process.argv[2];
  if (!target) {
    console.error("Usage: node verify-html.mjs <path-to-html>");
    process.exit(1);
  }
  const htmlPath = path.resolve(target);
  if (!fs.existsSync(htmlPath)) {
    console.error(`[verify-html] File not found: ${htmlPath}`);
    process.exit(1);
  }

  const html = fs.readFileSync(htmlPath, "utf8");
  const emojis = html.match(EMOJI_RE) || [];
  if (emojis.length) {
    console.error(`[verify-html] Forbidden emojis detected (${emojis.length}): ${emojis.slice(0, 5).join(" ")}`);
    process.exit(1);
  }
  if (/:root\s*\{/.test(html) || html.includes("var(--vscode-") || html.includes("var(--app-")) {
    console.error("[verify-html] Forbidden :root { or host CSS var detected.");
    process.exit(1);
  }

  const fontMatches = [...html.matchAll(/font-size\s*:\s*(\d+)px/g)].map((m) => Number(m[1]));
  if (!fontMatches.length || fontMatches.some((n) => n < 12)) {
    console.error(`[verify-html] Font sizes below 12px detected: ${JSON.stringify(fontMatches)}`);
    process.exit(1);
  }
  if (html.includes("text-[10px]") || html.includes("text-[11px]")) {
    console.error("[verify-html] Forbidden micro font utility class detected.");
    process.exit(1);
  }

  const requiredTokens = [
    "#0b0d13", "#06b6d4", "#a855f7", "#10b981", "#ec4899", "#f59e0b", "#38bdf8",
    "three@0.160.0", "UnrealBloomPass", "startWebGL2FallbackEngine",
    "AUTO_TOUR_DELAY_MS = 8000", "__SYSTEM_TEARDOWN_DATA__",
    "[ SIMULAR FALLO ]", "[ REPARAR NODO ]", "[ ABRIR HTML 3D DE FUNCIÓN ]",
    "AS-IS", "TO-BE", "RAYOS X", "silhouetteLegend",
    "macro-domain", "api-gateway", "microservice", "database-sql",
    "database-vector", "cache", "queue-broker", "ai-engine", "external-api",
  ];
  for (const tok of requiredTokens) {
    if (!html.includes(tok)) {
      console.error(`[verify-html] Missing required token: ${tok}`);
      process.exit(1);
    }
  }

  const modMatch = html.match(/<script\s+type="module">([\s\S]*?)<\/script>/);
  if (!modMatch) {
    console.error("[verify-html] Missing <script type='module'> block.");
    process.exit(1);
  }
  const jsCode = modMatch[1];

  const shaderTexts = [...jsCode.matchAll(/`([^`]*)`/g)].map((m) => m[1]).filter((s) => s.includes("void main"));
  if (shaderTexts.length < 16) {
    console.error(`[verify-html] Expected >= 16 GLSL shader stages, got ${shaderTexts.length}`);
    process.exit(1);
  }
  for (let i = 0; i < shaderTexts.length; i++) {
    const sh = shaderTexts[i];
    const open = (sh.match(/\{/g) || []).length;
    const close = (sh.match(/\}/g) || []).length;
    if (open !== close) {
      console.error(`[verify-html] Unbalanced braces in GLSL shader #${i} (${open} != ${close})`);
      process.exit(1);
    }
    if (/uniform\s+vec[234]\s+\w+\[\d+\]/.test(sh)) {
      console.error(`[verify-html] Dynamic uniform array forbidden in GLSL shader #${i}`);
      process.exit(1);
    }
  }

  const tmpMjs = path.join(os.tmpdir(), `verify_sys_teardown_${process.pid}.mjs`);
  fs.writeFileSync(tmpMjs, jsCode, "utf8");
  try {
    execFileSync(process.execPath, ["--check", tmpMjs], { stdio: "pipe" });
  } catch (err) {
    console.error(`[verify-html] ES module syntax error:\n${err.stderr?.toString() || err.message}`);
    process.exit(1);
  } finally {
    if (fs.existsSync(tmpMjs)) fs.unlinkSync(tmpMjs);
  }

  // Validate injected JSON structure if present
  const injectMatch = html.match(/window\.__SYSTEM_TEARDOWN_DATA__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
  let injectedSummary = null;
  if (injectMatch) {
    const parsed = JSON.parse(injectMatch[1]);
    if (!parsed.asIs || !parsed.toBe || !Array.isArray(parsed.asIs.functions) || !Array.isArray(parsed.toBe.functions)) {
      console.error("[verify-html] Injected __SYSTEM_TEARDOWN_DATA__ missing asIs/toBe graphs.");
      process.exit(1);
    }
    injectedSummary = {
      project: parsed.project,
      asIsFunctions: parsed.asIs.functions.length,
      toBeFunctions: parsed.toBe.functions.length,
      asIsArchetypes: [...new Set((parsed.asIs.services || []).map((s) => s.archetype).filter(Boolean))].sort(),
      toBeArchetypes: [...new Set((parsed.toBe.services || []).map((s) => s.archetype).filter(Boolean))].sort(),
      traces: (parsed.asIs.traces || []).length,
      findings: (parsed.findings || []).length,
    };
  }

  console.log(JSON.stringify({
    ok: true,
    file: htmlPath,
    bytes: Buffer.byteLength(html, "utf8"),
    shaders: shaderTexts.length,
    minFontPx: Math.min(...fontMatches),
    emojis: 0,
    jsSyntaxOk: true,
    injectedSummary,
  }));
}

main();
