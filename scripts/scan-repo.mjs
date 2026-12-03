#!/usr/bin/env node
/**
 * Universal multi-language architecture scanner & AppSec/SPOF auditor (Node.js ESM, zero deps).
 * Scans JS/TS/JSX/TSX/PY/GO/JAVA/RS/CS/PHP/SQL/Docker/.env files and outputs dual As-Is / To-Be
 * JSON payload at `.system-teardown/architecture-graph.json`.
 */
import fs from "node:fs";
import path from "node:path";

const CODE_EXTS = new Set([
  ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx",
  ".py", ".go", ".java", ".rs", ".cs", ".php", ".sql",
]);

const SKIP_DIRS = new Set([
  ".git", "node_modules", ".venv", "venv", "env", ".env",
  "dist", "dist-ssr", "build", ".next", ".nuxt", ".output",
  "__pycache__", ".pytest_cache", ".mypy_cache", ".ruff_cache",
  ".obsidian", ".vercel", "graphify-out", "target", "bin", "obj",
  "vendor", ".tmp", "backups", ".agents", "system-teardown-repo",
  ".system-teardown", "docs",
]);

const SUBLAYER_NAMES = ["Ingress / API", "Domain Logic", "Cache / Queue", "Persistence"];

const SECRET_RE = /(?:sk-[A-Za-z0-9]{18,}|ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|["'][A-Za-z0-9_]*secret[_a-z0-9]*["']\s*[:=]\s*["'][^"']{10,}["'])/i;
const EVAL_RE = /\b(?:eval|exec|new\s+Function)\s*\(|shell\s*=\s*True/;
const SQL_CONCAT_RE = /(?:execute|query)\s*\(\s*(?:f["'][^"']*\{|`[^`]*\$\{|["'][^"']*["']\s*\+)/;
const INNER_HTML_RE = /\.innerHTML\s*=\s*(?!["']\s*["'])(?:`[^`]*\$\{|[A-Za-z_$])/;
const IO_CALL_RE = /(?:fetch\s*\(|requests\.(?:get|post|put|delete)|httpx\.(?:get|post)|axios\.(?:get|post|put|delete)|\.execute\s*\(|\.query\s*\()/;
const DB_OP_RE = /\b(?:SELECT|INSERT|UPDATE|DELETE|CREATE\s+TABLE)\b/i;

function parseArgs(argv) {
  const opts = { root: ".", out: ".system-teardown/architecture-graph.json", maxFunctions: 96 };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--root" && argv[i + 1]) opts.root = argv[++i];
    else if (a === "--out" && argv[i + 1]) opts.out = argv[++i];
    else if (a === "--max-functions" && argv[i + 1]) opts.maxFunctions = Math.max(24, Number(argv[++i]) || 96);
  }
  return opts;
}

function walkRepo(rootDir) {
  const results = [];
  function visit(dir) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      return;
    }
    for (const ent of entries) {
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name) && !ent.name.startsWith(".tmp")) visit(path.join(dir, ent.name));
      } else if (ent.isFile()) {
        const ext = path.extname(ent.name).toLowerCase();
        const isConfig = ent.name.startsWith(".env") || ent.name.startsWith("Dockerfile") || /^docker-compose.*\.ya?ml$/i.test(ent.name);
        if (CODE_EXTS.has(ext) || isConfig) results.push(path.join(dir, ent.name));
      }
    }
  }
  visit(rootDir);
  return results;
}

function isTestFile(rel) {
  return /(^tests?\/|\/tests?\/|__tests__|\.test\.|_test\.|smoke_|verify_)/i.test(rel);
}

function classifyMacroAndSublayer(rel, name, bodySnippet) {
  const low = `${rel} ${name} ${bodySnippet}`.toLowerCase();
  let macroId = "M2";
  if (/(^src\/|components|ui|frontend|client|auth|security|gateway|ingress|edge|nginx|caddy|webhook|public|scrape|ingest)/.test(low)) {
    macroId = "M1";
  } else if (/(ai_|brain|agent|llm|embed|vector|ml|model|predict|calibrat|db\/|sql|postgres|neon|sqlite|redis|cache|migration|schema)/.test(low)) {
    macroId = "M3";
  }

  let sublayerIndex = 1;
  let nodeType = "Funcion";
  if (/(\/api\/|@app\.|router\.|app\.(get|post|put|delete)|endpoint|handshake|handler|controller|route)/.test(low)) {
    sublayerIndex = 0;
    nodeType = "API";
  } else if (/(redis|cache|queue|enqueue|drain|ringbuffer|breaker|fallback|retry|ttl)/.test(low)) {
    sublayerIndex = 2;
    nodeType = /(queue|enqueue|drain|buffer)/.test(low) ? "Cola" : "Funcion";
  } else if (/(select |insert |update |delete |sqlite|postgres|neon|prisma|schema|vector|sql|\.db)/.test(low)) {
    sublayerIndex = 3;
    nodeType = "DB";
  }
  return { macroId, sublayerIndex, nodeType };
}

function extractFunctionsAndFindings(rel, text) {
  const lines = text.split(/\r?\n/);
  const ext = path.extname(rel).toLowerCase();
  const isTest = isTestFile(rel);
  const fns = [];
  const findings = [];

  // Generic multi-language function matchers
  const defMatchers = [];
  if (ext === ".py") defMatchers.push(/^\s*(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/);
  else if ([".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx"].includes(ext)) {
    defMatchers.push(/^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(([^)]*)\)/);
    defMatchers.push(/^\s*(?:export\s+)?const\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>/);
  } else if (ext === ".go") defMatchers.push(/^\s*func\s+(?:\([^)]*\)\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/);
  else if (ext === ".rs") defMatchers.push(/^\s*(?:pub\s+)?(?:async\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/);
  else if ([".java", ".cs"].includes(ext)) defMatchers.push(/^\s*(?:public|private|protected)\s+(?:static\s+)?(?:async\s+)?[\w<>[\]]+\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{/);
  else if (ext === ".php") defMatchers.push(/^\s*(?:public|private|protected)?\s*function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/);
  else if (ext === ".sql") defMatchers.push(/^\s*CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+([A-Za-z_][A-Za-z0-9_.]*)/i);

  // Extract function spans + bodies
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const pat of defMatchers) {
      const m = line.match(pat);
      if (!m) continue;
      const name = m[1];
      const params = (m[2] || "").trim().slice(0, 48);
      if (name.startsWith("__") && name.endsWith("__") && name !== "__init__") break;
      const baseIndent = line.search(/\S/);
      let endLine = Math.min(lines.length - 1, i + 120);
      if (ext === ".py") {
        endLine = i;
        for (let j = i + 1; j < lines.length && j < i + 260; j++) {
          const lj = lines[j];
          if (!lj.trim() || lj.trim().startsWith("#")) continue;
          if (lj.search(/\S/) <= baseIndent) break;
          endLine = j;
        }
      } else {
        let depth = 0;
        let seenOpen = false;
        for (let j = i; j < lines.length && j < i + 220; j++) {
          for (const ch of lines[j]) {
            if (ch === "{") { depth++; seenOpen = true; }
            else if (ch === "}") depth--;
          }
          endLine = j;
          if (seenOpen && depth <= 0) break;
        }
      }
      const loc = Math.max(1, endLine - i + 1);
      const snippet = lines.slice(i, Math.min(lines.length, i + 45)).join("\n");
      const meta = classifyMacroAndSublayer(rel, name, snippet);
      const hasTry = /\btry\s*[:{]|\bcatch\b|\bexcept\b/.test(snippet);
      const hasIo = IO_CALL_RE.test(snippet);
      const hasTimeout = /timeout|AbortSignal/i.test(snippet);
      const spof = Boolean(!isTest && hasIo && (!hasTry || (!hasTimeout && /(fetch|requests\.|httpx\.|axios)/.test(snippet))));

      const fnObj = {
        name,
        rel,
        line: i + 1,
        loc,
        signature: ext === ".sql" ? `TABLE ${name} -> Rows` : `(${params}) -> Result`,
        macroId: meta.macroId,
        sublayerIndex: meta.sublayerIndex,
        nodeType: meta.nodeType,
        spof,
        hasIo,
        calls: [],
        tables: [],
        riskCodes: spof ? ["RES-SPOF"] : [],
      };
      // Heuristic outgoing call names
      const callRe = /\b([A-Za-z_][A-Za-z0-9_]{2,})\s*\(/g;
      const seenCalls = new Set();
      let cm;
      while ((cm = callRe.exec(snippet)) !== null) {
        if (cm[1] !== name && !["if", "for", "while", "switch", "catch", "return", "len", "str", "int", "float", "print", "console", "Math", "Object", "Array"].includes(cm[1])) {
          if (!seenCalls.has(cm[1])) {
            seenCalls.add(cm[1]);
            fnObj.calls.push(cm[1]);
          }
        }
      }
      fns.push(fnObj);

      if (!isTest && loc > 80) {
        findings.push({
          rule: "MAINT-GOD",
          severity: "MEDIUM",
          file: rel,
          line: i + 1,
          fnName: name,
          message: `Funcion extensa ${name}() (${loc} lineas > 80): dividir subcapas.`,
          remediation: "Aplicar patron Extract Service separando validacion, logica e I/O.",
        });
      }
      if (spof) {
        findings.push({
          rule: "RES-SPOF",
          severity: "HIGH",
          file: rel,
          line: i + 1,
          fnName: name,
          message: `${name}() ejecuta I/O externo/DB sin try/catch completo o timeout acotado.`,
          remediation: "Envolver con timeout explicito, try/catch tipado y fallback cache-aside.",
        });
      }
      break;
    }

    // Line-level static AppSec & loop checks
    if (!isTest) {
      if (SECRET_RE.test(line) && !rel.endsWith(".example")) {
        findings.push({
          rule: "SEC-SECRET",
          severity: "CRITICAL",
          file: rel,
          line: i + 1,
          fnName: "",
          message: "Posible secreto o credencial literal detectada en codigo/configuracion.",
          remediation: "Mover credenciales a gestor de secretos / variables de entorno y rotar llave.",
        });
      }
      if (EVAL_RE.test(line)) {
        findings.push({
          rule: "SEC-INJ",
          severity: "CRITICAL",
          file: rel,
          line: i + 1,
          fnName: "",
          message: "Uso de eval()/exec()/shell=True con riesgo de ejecucion arbitraria.",
          remediation: "Sustituir por parser seguro o lista blanca de comandos sin shell.",
        });
      }
      if (SQL_CONCAT_RE.test(line) && DB_OP_RE.test(line)) {
        findings.push({
          rule: "SEC-INJ",
          severity: "HIGH",
          file: rel,
          line: i + 1,
          fnName: "",
          message: "Consulta SQL construida por concatenacion o interpolacion.",
          remediation: "Usar exclusivamente consultas parametrizadas (? / $1).",
        });
      }
      if (INNER_HTML_RE.test(line)) {
        findings.push({
          rule: "SEC-XSS",
          severity: "HIGH",
          file: rel,
          line: i + 1,
          fnName: "",
          message: "Asignacion dinamica a .innerHTML con riesgo potencial de XSS.",
          remediation: "Usar textContent o construccion controlada de nodos DOM.",
        });
      }
      if (/\b(?:for|while)\b/.test(line)) {
        const win = lines.slice(i, Math.min(lines.length, i + 14)).join("\n");
        if (/(?:fetch\(|requests\.(?:get|post)|\.execute\s*\(|\.query\s*\()/.test(win)) {
          findings.push({
            rule: "ALG-NPLUS1",
            severity: "MEDIUM",
            file: rel,
            line: i + 1,
            fnName: "",
            message: "Operacion I/O o consulta SQL dentro de bucle (patron N+1).",
            remediation: "Consolidar mediante consulta por lotes (IN) o Promise.all/asyncio.gather.",
          });
        }
      }
      if (/except\s*:\s*(?:pass|\.\.\.)\s*$|catch\s*\([^)]*\)\s*\{\s*\}/.test(line)) {
        findings.push({
          rule: "REL-CATCH",
          severity: "MEDIUM",
          file: rel,
          line: i + 1,
          fnName: "",
          message: "Bloque catch/except silencioso que oculta fallos operativos.",
          remediation: "Registrar telemetria de error y propagar o activar fallback explicito.",
        });
      }
    }
  }
  return { fns, findings };
}

function deriveServiceKey(rel) {
  const parts = rel.split("/");
  const base = path.basename(rel, path.extname(rel));
  if (parts.length >= 3) return `${parts[0]}/${parts[1]}`;
  if (parts.length === 2) {
    if (/(cache|redis|ttl|memo)/i.test(base)) return `${parts[0]}/cache`;
    if (/(queue|worker|broker|sync|dlq|outbox|migrate)/i.test(base)) return `${parts[0]}/queue`;
    if (/(auth|security|gateway|router|server|proxy|waf)/i.test(base)) return `${parts[0]}/gateway`;
    if (/(ai_|brain|llm|agent|vector|embed)/i.test(base)) return `${parts[0]}/${base}`;
    return parts[0];
  }
  return base;
}

function inferServiceArchetype(grpKey, grpFns) {
  const sample = `${grpKey} ${grpFns.slice(0, 12).map((f) => `${f.name} ${f.rel}`).join(" ")}`.toLowerCase();
  if (/(ingest|scraper|odds|external|provider|webhook|third[_-]?party|connector|espn|feed)/i.test(grpKey)) return "external-api";
  if (/(gateway|auth|security|proxy|router|server|ingress|edge|waf|middleware)/i.test(grpKey)) return "api-gateway";
  if (/(cache|redis|memcache|ttl|session)/i.test(grpKey)) return "cache";
  if (/(queue|broker|kafka|rabbit|bull|celery|worker|dlq|outbox|stream|breaker|^scripts$)/i.test(grpKey)) return "queue-broker";
  if (/(vector|embed|chroma|pinecone|qdrant|faiss|pgvector|similarity|stats)/i.test(grpKey)) return "database-vector";
  if (/(^db$|\/db$|database|sql|postgres|neon|sqlite|prisma|migration|schema|replica)/i.test(grpKey)) return "database-sql";
  if (/(ai|brain|llm|agent|model|ml|calibrat|neural|predict|optimiz)/i.test(grpKey)) return "ai-engine";
  if (/(fetch|axios|httpx|requests\.)/i.test(sample) && /(external|client|api)/i.test(grpKey)) return "external-api";
  const dbRatio = grpFns.filter((f) => f.nodeType === "DB").length / Math.max(1, grpFns.length);
  if (dbRatio >= 0.6) return "database-sql";
  return "microservice";
}

function buildSnapshot(mode, rawServices, rawFns, findingsList) {
  const macros = [
    { id: "M1", name: "Edge Security, UI & External Ingest", pos: [-22, 0, 9], radii: [12.4, 9.0, 12.6], notes: "Clientes, validacion perimetral, autenticacion e ingesta de feeds." },
    { id: "M2", name: "Core Services, APIs & Domain Logic", pos: [0, 0, -10], radii: [15.5, 9.4, 13.0], notes: "Enrutamiento REST, motores de reglas de negocio y orquestacion." },
    { id: "M3", name: "AI Pipelines, Queues & Data Persistence", pos: [22, 0, 9], radii: [13.8, 9.0, 12.6], notes: "Modelos IA/ML, colas asincronas, caches y almacenamiento SQL/Vector." },
  ];
  const macroMap = Object.fromEntries(macros.map((m) => [m.id, m]));

  // Clone services & place cleanly around macro centroids (external-api on outer perimeter)
  const perMacroCnt = { M1: 0, M2: 0, M3: 0 };
  const extMacroCnt = { M1: 0, M2: 0, M3: 0 };
  const services = rawServices.map((s) => {
    const isExt = s.archetype === "external-api";
    const idx = isExt ? extMacroCnt[s.macroId]++ : perMacroCnt[s.macroId]++;
    const angle = isExt ? (-0.75 + idx * 1.15) : (idx * 2.15 + 0.45);
    const rad = isExt ? 11.4 : (idx === 0 ? 3.2 : 6.4);
    const m = macroMap[s.macroId];
    const px = m.pos[0] + Math.cos(angle) * rad;
    const py = m.pos[1] + (isExt ? 1.2 : ((idx % 3) - 1) * 1.4);
    const pz = m.pos[2] + Math.sin(angle) * rad;
    const riskLevel = mode === "toBe" ? "none" : s.riskLevel;
    return {
      ...s,
      pos: [Number(px.toFixed(2)), Number(py.toFixed(2)), Number(pz.toFixed(2))],
      riskLevel,
      spof: mode === "toBe" ? false : s.spof,
      failed: false,
      fallbackActive: false,
      localTeardown: 0,
      localTeardownTarget: 0,
    };
  });

  if (mode === "toBe") {
    const addedSpecs = [
      { id: "svc-tobe-waf", macroId: "M1", name: "To-Be WAF & Rate Limiter", kind: "API", archetype: "api-gateway", isDrum: false, offset: [0, 3.6, 5.2], fallbackTo: "svc-tobe-cache", notes: "Mitigacion BOLA, Rate Limit por IP/Usuario y validacion estricta de esquemas." },
      { id: "svc-tobe-cb", macroId: "M2", name: "To-Be Circuit Breaker Guard", kind: "Cola", archetype: "queue-broker", isDrum: true, offset: [0, 3.8, -5.8], fallbackTo: "svc-tobe-cache", notes: "Aislamiento Bulkhead, timeout <=3.5s y Exponential Backoff con Full Jitter." },
      { id: "svc-tobe-cache", macroId: "M2", name: "To-Be Cache-Aside Redis", kind: "Cola", archetype: "cache", isDrum: false, offset: [7.6, -2.2, 0.5], fallbackTo: "svc-tobe-replica", notes: "Snapshot TTL que absorbe picos de trafico y sirve respuestas degradadas." },
      { id: "svc-tobe-dlq", macroId: "M3", name: "To-Be Outbox & DLQ Queue", kind: "Cola", archetype: "queue-broker", isDrum: true, offset: [-6.8, 3.2, -3.5], fallbackTo: "svc-tobe-replica", notes: "Cola transaccional Outbox + Dead Letter Queue para escrituras resilientes." },
      { id: "svc-tobe-replica", macroId: "M3", name: "To-Be Fallback WAL Replica", kind: "DB", archetype: "database-sql", isDrum: true, offset: [6.8, -2.8, 4.8], fallbackTo: "svc-tobe-cache", notes: "Replica local/read-replica que toma el trafico automaticamente ante caida primaria." },
    ];
    for (const add of addedSpecs) {
      const m = macroMap[add.macroId];
      services.push({
        id: add.id,
        macroId: add.macroId,
        name: add.name,
        kind: add.kind,
        archetype: add.archetype,
        isDrum: add.isDrum,
        pos: [m.pos[0] + add.offset[0], m.pos[1] + add.offset[1], m.pos[2] + add.offset[2]],
        fallbackTo: add.fallbackTo,
        riskLevel: "none",
        spof: false,
        isAddedInToBe: true,
        failed: false,
        fallbackActive: false,
        localTeardown: 0,
        localTeardownTarget: 0,
        notes: add.notes,
      });
    }
  }

  const svcMap = Object.fromEntries(services.map((s) => [s.id, s]));
  const functions = [];
  const fnLookup = new Map();

  // Map existing functions
  for (let idx = 0; idx < rawFns.length; idx++) {
    const rf = rawFns[idx];
    const svc = svcMap[rf.serviceId];
    if (!svc) continue;
    const subIdx = rf.sublayerIndex;
    const localX = ((idx % 4) - 1.5) * 0.82 * (svc.isDrum ? 0.65 : 1.0);
    const localZ = (idx % 2 === 0 ? -1 : 1) * 0.70 * (svc.isDrum ? 0.65 : 1.0);
    const plateBaseY = (1.5 - subIdx) * 0.92;
    const isMitigated = mode === "toBe";
    const fObj = {
      id: `fn-${functions.length + 1}`,
      index: functions.length,
      name: rf.name,
      serviceId: svc.id,
      macroId: svc.macroId,
      sublayerIndex: subIdx,
      sublayerName: SUBLAYER_NAMES[subIdx],
      nodeType: rf.nodeType,
      signature: rf.signature,
      file: `${rf.rel}:${rf.line}`,
      latencyMs: isMitigated ? Math.max(2, Math.round(rf.latencyMs * 0.55)) : rf.latencyMs,
      errorRate: isMitigated ? Number((rf.errorRate * 0.15).toFixed(2)) : rf.errorRate,
      riskLevel: isMitigated ? "none" : rf.riskLevel,
      spof: isMitigated ? false : rf.spof,
      riskCodes: isMitigated ? [] : rf.riskCodes,
      fallbackRule: rf.fallbackRule,
      notes: rf.notes,
      localX,
      localZ,
      plateBaseY,
      worldPos: [
        Number((svc.pos[0] + localX).toFixed(3)),
        Number((svc.pos[1] + plateBaseY).toFixed(3)),
        Number((svc.pos[2] + localZ).toFixed(3)),
      ],
      degree: 0,
      upstream: [],
      downstream: [],
      radius: 0.25,
      internalSteps: [
        { title: "1. Contrato Entrada & Auth", detail: rf.signature, color: "#06b6d4", ms: 2 },
        { title: "2. Guardia Timeout / Circuit Breaker", detail: rf.fallbackRule, color: "#f59e0b", ms: 2 },
        { title: "3. Procesamiento Nucleo", detail: rf.notes, color: "#a855f7", ms: Math.max(2, Math.round(rf.latencyMs * 0.5)) },
        { title: "4. Persistencia / Telemetria", detail: `${rf.rel}:${rf.line}`, color: "#10b981", ms: 3 },
      ],
    };
    functions.push(fObj);
    if (!fnLookup.has(rf.name)) fnLookup.set(rf.name, fObj.index);
  }

  if (mode === "toBe") {
    const addedFns = [
      ["enforceRateLimitWaf", "svc-tobe-waf", 0, "API", "(req) -> Allowed|429", "to-be/gateway/waf.mjs:18", 2, 0.0, "Bloquea abuso por IP antes de tocar Domain Logic", "Limita trafico y verifica JWT/HMAC antes del router."],
      ["acquireCircuitPermit", "svc-tobe-cb", 2, "Cola", "(svcKey) -> Permit|OpenFallback", "to-be/resilience/breaker.mjs:44", 1, 0.0, "Redirige a Redis TTL cuando tasa de fallo > 30%", "Circuit Breaker CLOSED -> OPEN -> HALF_OPEN con jitter."],
      ["getOrSetCacheAside", "svc-tobe-cache", 2, "Cola", "(key, loaderFn, ttl=90) -> CachedDTO", "to-be/cache/redis.mjs:31", 2, 0.0, "Retorna stale-while-revalidate si origen cae", "Absorbe rafagas y elimina consultas N+1 repetidas."],
      ["enqueueOutboxDlq", "svc-tobe-dlq", 2, "Cola", "(event) -> OutboxAck", "to-be/queue/outbox.mjs:52", 3, 0.0, "Reintento con Exponential Backoff hacia DLQ", "Evita dual-writes rotos entre DB y workers."],
      ["readWriteFallbackReplica", "svc-tobe-replica", 3, "DB", "(sql, params) -> Rows[]", "to-be/db/replica.mjs:27", 5, 0.0, "Modo solo-lectura + cola de replay local WAL", "Replica automatica conectada al Circuit Breaker."],
    ];
    for (const [nm, sid, subIdx, nt, sig, fl, lat, er, fb, ntTxt] of addedFns) {
      const svc = svcMap[sid];
      const fObj = {
        id: `fn-${functions.length + 1}`,
        index: functions.length,
        name: nm,
        serviceId: sid,
        macroId: svc.macroId,
        sublayerIndex: subIdx,
        sublayerName: SUBLAYER_NAMES[subIdx],
        nodeType: nt,
        signature: sig,
        file: fl,
        latencyMs: lat,
        errorRate: er,
        riskLevel: "none",
        spof: false,
        riskCodes: [],
        fallbackRule: fb,
        notes: ntTxt,
        localX: 0,
        localZ: 0.45,
        plateBaseY: (1.5 - subIdx) * 0.92,
        worldPos: [svc.pos[0], svc.pos[1] + (1.5 - subIdx) * 0.92, svc.pos[2] + 0.45],
        degree: 0,
        upstream: [],
        downstream: [],
        radius: 0.28,
        internalSteps: [
          { title: "1. Guardia To-Be", detail: sig, color: "#06b6d4", ms: 1 },
          { title: "2. Politica Resiliencia", detail: fb, color: "#f59e0b", ms: lat },
        ],
      };
      functions.push(fObj);
      fnLookup.set(nm, fObj.index);
    }
  }

  // Build real call + fallback pipes
  const pipes = [];
  const edgeSeen = new Set();
  function addPipe(u, v, flowType, isFallback = false) {
    if (u === v || u == null || v == null || !functions[u] || !functions[v]) return;
    const key = `${u}->${v}:${isFallback ? 1 : 0}`;
    if (edgeSeen.has(key)) return;
    edgeSeen.add(key);
    const fu = functions[u], fv = functions[v];
    const tier = isFallback ? "fallback" : (fu.macroId !== fv.macroId ? "macro" : (fu.serviceId !== fv.serviceId ? "service" : "internal"));
    pipes.push({
      id: pipes.length,
      u,
      v,
      flowType,
      isFallback,
      tier,
      mode: isFallback ? -1.0 : (mode === "asIs" && (fu.riskLevel === "high" || fu.riskLevel === "critical") ? 1.0 : 0.0),
    });
    if (!isFallback) {
      fu.degree++; fv.degree++;
      if (!fu.downstream.includes(v)) fu.downstream.push(v);
      if (!fv.upstream.includes(u)) fv.upstream.push(u);
    }
  }

  // Direct matched calls
  for (let i = 0; i < rawFns.length && i < functions.length; i++) {
    for (const cname of rawFns[i].calls || []) {
      const targetIdx = fnLookup.get(cname);
      if (targetIdx !== undefined) {
        const tf = functions[targetIdx];
        const ft = tf.nodeType === "DB" ? "DB" : (tf.macroId === "M3" ? "AI" : "API");
        addPipe(i, targetIdx, ft, false);
      }
    }
  }

  // Ensure connected backbone across macros so data routes & debugger traces stay dense
  const m1Fns = functions.filter((f) => f.macroId === "M1");
  const m2Fns = functions.filter((f) => f.macroId === "M2");
  const m3Fns = functions.filter((f) => f.macroId === "M3");
  for (let i = 0; i < Math.min(m1Fns.length, m2Fns.length); i += 2) addPipe(m1Fns[i].index, m2Fns[i % m2Fns.length].index, "API", false);
  for (let i = 0; i < Math.min(m2Fns.length, m3Fns.length); i += 2) addPipe(m2Fns[i].index, m3Fns[i % m3Fns.length].index, i % 4 === 0 ? "AI" : "DB", false);

  if (mode === "toBe") {
    const wafIdx = fnLookup.get("enforceRateLimitWaf");
    const cbIdx = fnLookup.get("acquireCircuitPermit");
    const cacheIdx = fnLookup.get("getOrSetCacheAside");
    const dlqIdx = fnLookup.get("enqueueOutboxDlq");
    const repIdx = fnLookup.get("readWriteFallbackReplica");
    for (const f of m1Fns.slice(0, 6)) addPipe(wafIdx, f.index, "API", false);
    for (const f of m2Fns.slice(0, 6)) addPipe(f.index, cbIdx, "FALLBACK", true);
    addPipe(cbIdx, cacheIdx, "FALLBACK", true);
    addPipe(cacheIdx, repIdx, "FALLBACK", true);
    for (const f of m3Fns.slice(0, 5)) addPipe(f.index, dlqIdx, "DB", false);
  } else {
    // Fallback standby pipes between services in As-Is for Self-Healing simulation
    for (let i = 0; i < Math.min(10, services.length); i++) {
      const s = services[i];
      const fb = svcMap[s.fallbackTo];
      if (!fb) continue;
      const fa = functions.find((f) => f.serviceId === s.id);
      const fbFn = functions.find((f) => f.serviceId === fb.id);
      if (fa && fbFn) addPipe(fa.index, fbFn.index, "FALLBACK", true);
    }
  }

  for (const f of functions) {
    const locEst = Number((/(\d+)\s+LOC/.exec(f.notes || "") || [])[1] || 20);
    const compNorm = Math.min(1, locEst / 110);
    f.complexity = Number((1 + compNorm * 9).toFixed(1));
    f.radius = Number((0.19 + 0.052 * Math.sqrt(Math.max(1, f.degree)) + 0.075 * compNorm).toFixed(3));
  }

  // Generate animated pulses & Step-by-Step Debugger traces
  const pulses = [];
  for (const p of pipes) {
    const cnt = p.tier === "macro" ? 28 : (p.tier === "service" ? 20 : 12);
    for (let k = 0; k < cnt; k++) {
      pulses.push({
        pipeId: p.id,
        phase: Number((((k / cnt) + ((p.id * 0.137) % 1)) % 1).toFixed(4)),
        speed: Number((0.24 + ((k * 0.031) % 0.16)).toFixed(3)),
        size: p.tier === "macro" ? 1.35 : 1.0,
      });
    }
  }

  const traces = [];
  if (m1Fns.length && m2Fns.length && m3Fns.length) {
    const seq1 = [m1Fns[0], m2Fns[0], m2Fns[Math.min(1, m2Fns.length - 1)], m3Fns[0]];
    traces.push({
      id: "trace-e2e-main",
      name: `Flujo E2E ${mode === "toBe" ? "(Blindado To-Be)" : "(Actual As-Is)"}: Ingress -> Core -> Data`,
      steps: seq1.map((fn, idx) => ({
        fnIndex: fn.index,
        pipeId: pipes.find((p) => p.u === fn.index)?.id ?? 0,
        latencyMs: fn.latencyMs,
        payload: JSON.stringify({ step: idx + 1, fn: fn.name, sig: fn.signature, mode }),
      })),
    });
  }
  if (m2Fns.length > 1 && m3Fns.length > 1) {
    const seq2 = [m2Fns[m2Fns.length - 1], m3Fns[m3Fns.length - 1]];
    traces.push({
      id: "trace-persistence",
      name: "Ruta Critica Persistencia & Fallback",
      steps: seq2.map((fn, idx) => ({
        fnIndex: fn.index,
        pipeId: pipes[0]?.id ?? 0,
        latencyMs: fn.latencyMs,
        payload: JSON.stringify({ step: idx + 1, fn: fn.name, spof: fn.spof }),
      })),
    });
  }

  return { macros, services, functions, pipes, pulses: pulses.slice(0, 2800), traces };
}

function main() {
  const opts = parseArgs(process.argv);
  const rootDir = path.resolve(opts.root);
  const files = walkRepo(rootDir);

  const allFns = [];
  const allFindings = [];
  const languages = new Set();

  for (const fullPath of files) {
    const rel = path.relative(rootDir, fullPath).replace(/\\/g, "/");
    const ext = path.extname(fullPath).replace(".", "").toLowerCase() || path.basename(fullPath).toLowerCase();
    languages.add(ext);
    let txt = "";
    try { txt = fs.readFileSync(fullPath, "utf8"); } catch { continue; }
    const { fns, findings } = extractFunctionsAndFindings(rel, txt);
    allFns.push(...fns);
    allFindings.push(...findings);
  }

  // Group into services (12-15 representative production containers) and prioritize functions
  const nonTestFns = allFns.filter((fn) => !isTestFile(fn.rel));
  const candidateFns = nonTestFns.length >= 6 ? nonTestFns : allFns;
  const svcGroups = new Map();
  for (const fn of candidateFns) {
    const key = deriveServiceKey(fn.rel);
    if (!svcGroups.has(key)) svcGroups.set(key, []);
    svcGroups.get(key).push(fn);
  }

  const rankedGroups = [...svcGroups.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 15);

  const rawServices = [];
  const selectedFns = [];
  const riskByFn = new Map();
  for (const f of allFindings) {
    if (f.fnName) riskByFn.set(`${f.file}:${f.line}:${f.fnName}`, f);
  }

  for (let si = 0; si < rankedGroups.length; si++) {
    const [grpKey, grpFns] = rankedGroups[si];
    const svcId = `svc-${grpKey.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}`;
    const archetype = inferServiceArchetype(grpKey, grpFns);
    // Majority macro vote aligned with archetype
    const counts = { M1: 0, M2: 0, M3: 0 };
    grpFns.forEach((f) => counts[f.macroId]++);
    let macroId = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    if (archetype === "external-api" || archetype === "api-gateway") macroId = "M1";
    else if (archetype === "database-sql" || archetype === "database-vector" || archetype === "ai-engine") macroId = "M3";
    const isDrum = archetype === "database-sql" || archetype === "database-vector" || archetype === "queue-broker";
    const kind = (archetype === "database-sql" || archetype === "database-vector")
      ? "DB"
      : ((archetype === "queue-broker" || archetype === "cache") ? "Cola" : ((archetype === "api-gateway" || archetype === "external-api") ? "API" : "Funcion"));
    const hasSpof = grpFns.some((f) => f.spof);
    const hasCrit = allFindings.some((x) => x.severity === "CRITICAL" && deriveServiceKey(x.file) === grpKey);
    const hasHigh = allFindings.some((x) => x.severity === "HIGH" && deriveServiceKey(x.file) === grpKey);

    rawServices.push({
      id: svcId,
      macroId,
      name: grpKey,
      kind,
      archetype,
      isDrum,
      fallbackTo: "",
      riskLevel: hasCrit ? "critical" : (hasHigh || hasSpof ? "high" : "none"),
      spof: hasSpof,
      notes: `Modulo/Componente ${grpKey} [${archetype}] (${grpFns.length} funciones indexadas).`,
    });

    // Pick prioritized functions per service keeping budget <= maxFunctions
    const budget = Math.max(3, Math.floor(opts.maxFunctions / Math.max(1, rankedGroups.length)));
    const prioritized = [...grpFns].sort((a, b) => (Number(b.spof) - Number(a.spof)) || (b.loc - a.loc)).slice(0, budget);
    for (const fn of prioritized) {
      const fMatch = riskByFn.get(`${fn.rel}:${fn.line}:${fn.name}`);
      const rLevel = fMatch?.severity === "CRITICAL" ? "critical" : (fn.spof || fMatch?.severity === "HIGH" ? "high" : (fn.loc > 80 ? "medium" : "none"));
      selectedFns.push({
        ...fn,
        serviceId: svcId,
        latencyMs: Math.max(2, Math.min(240, fn.hasIo ? 32 + (fn.loc % 90) : 4 + (fn.loc % 22))),
        errorRate: fn.spof ? 1.8 : 0.1,
        riskLevel: rLevel,
        fallbackRule: fn.spof ? "Sin fallback detectado (agregar Circuit Breaker + Cache TTL)" : "Manejo controlado de excepciones / fallback local",
        notes: `${fn.name}() en ${fn.rel}:${fn.line} (${fn.loc} LOC).`,
      });
    }
  }

  // Assign default fallback targets circularly to neighbor DB/Cache/Service
  for (let i = 0; i < rawServices.length; i++) {
    if (rawServices.length > 1) {
      const nextDb = rawServices.find((s, idx) => idx !== i && s.isDrum) || rawServices[(i + 1) % rawServices.length];
      rawServices[i].fallbackTo = nextDb.id;
    }
  }

  // Compute OWASP + SPOF weighted Health Score (0-100)
  const critN = allFindings.filter((f) => f.severity === "CRITICAL").length;
  const highN = allFindings.filter((f) => f.severity === "HIGH").length;
  const medN = allFindings.filter((f) => f.severity === "MEDIUM").length;
  const spofN = allFns.filter((f) => f.spof).length;
  const scoreAsIs = Math.max(15, 100 - Math.min(45, critN * 15) - Math.min(30, highN * 6) - Math.min(15, medN * 2));
  const scoreToBe = Math.min(98, Math.max(91, scoreAsIs + 28));

  const payload = {
    schemaVersion: "2.0.0",
    project: path.basename(rootDir),
    generatedAt: new Date().toISOString(),
    meta: {
      healthScoreAsIs: scoreAsIs,
      healthScoreToBe: scoreToBe,
      filesScanned: files.length,
      functionsIndexed: allFns.length,
      languages: [...languages].sort(),
      totals: {
        critical: critN,
        high: highN,
        medium: medN,
        spofs: spofN,
      },
    },
    findings: allFindings.slice(0, 120).map((f, i) => ({ id: `F-${String(i + 1).padStart(3, "0")}`, ...f })),
    asIs: buildSnapshot("asIs", rawServices, selectedFns, allFindings),
    toBe: buildSnapshot("toBe", rawServices, selectedFns, allFindings),
  };

  const outPath = path.isAbsolute(opts.out) ? opts.out : path.join(rootDir, opts.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), "utf8");
  console.log(
    `OK scan-repo -> ${outPath} (files=${files.length}, fns=${selectedFns.length}/${allFns.length}, svcs=${rawServices.length}, findings=${allFindings.length}, scoreAsIs=${scoreAsIs}, scoreToBe=${scoreToBe})`
  );
}

main();
