# System Teardown

Universal **Agent Skill** compatible with **Agent Skills (`npx skills add`)**, **Antigravity**, **Claude Code**, **Cursor**, and **Gemini CLI** for full-stack architecture auditing, AppSec OWASP scanning, Pre-Mortem/Post-Mortem diagnostics, *As-Is* vs *To-Be* engineering blueprints, and interactive **3D WebGL multiscale visualization**.

```mermaid
flowchart LR
  A["scan-repo.mjs<br/>Static AST/Regex & AppSec Scan"] --> B[".system-teardown/architecture-graph.json<br/>Dual As-Is + To-Be Schema"]
  R["5 Engineering Manuals<br/>(references/)"] --> C["AUDIT_REPORT.md<br/>7 Mandatory Sections"]
  B --> C
  B --> D["build-html.mjs<br/>Inject JSON into WebGL Template"]
  D --> E["system_architecture_3d.html<br/>Self-Contained 3D Simulator"]
  E --> F["verify-html.mjs<br/>GLSL + ESM + UI Hygiene Gate"]
```

## Capabilities

1. **Deterministic Multi-Language Scanner (`scripts/scan-repo.mjs`):**
   - Zero-dependency Node.js ESM CLI inspecting JS/TS/JSX/TSX, Python, Go, Java, Rust, C#, PHP, SQL, Dockerfile, Compose, and `.env` patterns.
   - Detects exposed secrets, dynamic code execution (`eval`/`exec`/`shell=True`), SQL string concatenation, unsafe `.innerHTML`, unhandled external I/O single points of failure (SPOFs), and builds both `asIs` (real current topology + risks) and `toBe` (hardened gateway + circuit breaker + cache/queue + failover replica) graphs.
2. **Evidence-Based Engineering Audit (`references/` -> `AUDIT_REPORT.md`):**
   - Weighted 0–100 Health & AppSec score (`references/security-owasp-audit.md`).
   - Verified strengths (`Lo que está BIEN`) and `file:line` critical findings (`Lo que está MAL`).
   - 5 Concrete production collapse **Pre-Mortem** scenarios and **5 Whys Post-Mortem** traces (`references/mortem-postmortem-framework.md`).
   - Actionable **Before vs After** code fixes (`references/refactoring-patterns.md`).
   - Mermaid **As-Is vs To-Be** comparative architectural diagrams (`references/blueprints-and-mockups.md`).
3. **Interactive 3D WebGL Teardown Visualizer (`assets/system-base-template.html`):**
   - **4 Physical Scales:** Macro-Domains (Fresnel shells) -> Services/Gateways/DBs/Queues -> 4 Internal Sublayers (`Ingress/API`, `Domain Logic`, `Cache/Queue`, `Persistence`) separated via `uTeardown` (`0%–100%`) -> Individual `fn()` InstancedMesh nodes.
   - **Dual Topology Switch:** `[ ACTUAL (AS-IS) <-> MAQUETADO CORREGIDO (TO-BE) ]` transforms 3D nodes, pipes, and health telemetry live.
   - **Risk X-Ray Mode:** `[ FLUJO EN VIVO | RAYOS X DE RIESGOS ]` dims healthy components to 12% while pulsing high/critical vulnerabilities (`#ec4899`) and SPOFs (`#f59e0b`).
   - **Step-by-Step Request Debugger:** Vector SVG playback controls to step through an execution trace with per-hop latency and `input -> output` contract inspection.
   - **Auto Fly-To (`1.2s`), Progressive Semantic LOD, Obsidian Causal Isolation, Self-Healing Circuit Breaker (`[ SIMULAR FALLO ]` / `[ REPARAR NODO ]`), and Single-Function 3D Modal (`[ ABRIR HTML 3D DE FUNCIÓN ]`).**
   - **CSP-Resilient Dual Renderer:** Three.js `0.160.0` ES Modules with automatic fallback to an inline `WebGL2 FBO Bloom` engine when CDNs are blocked inside IDE preview panes.

## Installation

### Via Open Agent Skills CLI (`npx skills`)

Install directly from `github.com/Nexia-mkt/system-teardown`:

```bash
npx skills add Nexia-mkt/system-teardown
```

### Manual Global Installation

Copy `SKILL.md`, `references/`, `scripts/`, and `assets/` into your agent's skills directory:

- **Antigravity / Gemini CLI:** `~/.gemini/config/skills/system-teardown/` or `.agents/skills/system-teardown/`
- **Claude Code:** `~/.claude/skills/system-teardown/` or `.claude/skills/system-teardown/`
- **Cursor:** `.cursor/skills/system-teardown/`

## Quick CLI Usage

Run directly against any target repository:

```bash
# 1. Scan repository and generate dual As-Is / To-Be JSON
node scripts/scan-repo.mjs --root /path/to/repo --out .system-teardown/architecture-graph.json

# 2. Build self-contained 3D visualizer HTML
node scripts/build-html.mjs \
  --graph .system-teardown/architecture-graph.json \
  --out system_architecture_3d.html

# 3. Run automated GLSL, ES Module, font-size, and UI hygiene verification
node scripts/verify-html.mjs system_architecture_3d.html
```

Or via `npm` scripts inside this repository:

```bash
npm run scan -- --root . --out .system-teardown/architecture-graph.json
npm run build-html -- --graph .system-teardown/architecture-graph.json --out system_architecture_3d.html
npm run verify -- system_architecture_3d.html
```

## Publishing to GitHub (`Nexia-mkt`)

```bash
cd system-teardown-repo
git init -b main
git config user.name "marketingnexia2-5141"
git config user.email "marketingnexia2@gmail.com"
git add .
git commit -m "feat: release system-teardown universal 3D architecture skill"
git remote add origin https://github.com/Nexia-mkt/system-teardown.git
git push -u origin main
```

## Package Structure

- `SKILL.md` — Agent skill entrypoint and mandatory 4-step workflow.
- `references/` — Security OWASP, Pre-Mortem/Post-Mortem, Refactoring, Blueprints, and JSON Schema manuals.
- `scripts/` — `scan-repo.mjs`, `build-html.mjs`, and `verify-html.mjs` (Node.js >= 18 ESM, zero external runtime packages).
- `assets/system-base-template.html` — Self-contained 3D WebGL2 + Three.js r160 visualizer template.

## License

MIT — see [LICENSE](./LICENSE).
