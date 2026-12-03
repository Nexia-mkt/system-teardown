---
name: system-teardown
description: >-
  Audit, map, diagnose, and visualize any codebase in interactive 3D WebGL (Macro-Domains ->
  Microservices/DBs/Queues -> 4 Internal Sublayers -> Individual Functions). Combines Obsidian
  causal isolation, AppSec OWASP auditing, Pre-Mortem/Post-Mortem analysis, As-Is vs To-Be
  architecture enrichment, Risk X-Ray overlays, Step-by-Step request debugging, and live
  Circuit Breaker self-healing simulation in a single self-contained HTML artifact.
---

# System Teardown — Universal Architecture Auditor & 3D Self-Healing Simulator

Skill abierta y agnóstica compatible con el estándar **Agent Skills (`npx skills add`)**, Antigravity, Claude Code, Cursor y Gemini CLI. Analiza cualquier repositorio (JS/TS, Python, Go, Java, Rust, C#, PHP, SQL, Docker), diagnostica fallas de seguridad y resiliencia, redacta un informe ejecutivo con maquetado *As-Is* vs *To-Be* y compila un visualizador 3D WebGL multiescala listo para inspeccionar en vivo.

## Layout del Paquete

- `SKILL.md` — Protocolo obligatorio de 4 pasos e invariantes 3D.
- [`scripts/scan-repo.mjs`](./scripts/scan-repo.mjs) — Escáner Node.js puro (ESM, cero dependencias) multi-lenguaje + auditor estático OWASP/SPOF que genera `.system-teardown/architecture-graph.json`.
- [`scripts/build-html.mjs`](./scripts/build-html.mjs) — Compila el grafo `asIs` + `toBe` dentro de [`assets/system-base-template.html`](./assets/system-base-template.html) hacia `system_architecture_3d.html`.
- [`scripts/verify-html.mjs`](./scripts/verify-html.mjs) — Valida sintaxis ES Module (`node --check`), balanceo de llaves GLSL sin arreglos dinámicos de uniforms, tipografía `>= 12px`, cero emojis y esquema JSON embebido.
- `references/` — 5 manuales de ingeniería (AppSec OWASP, Pre-Mortem/Post-Mortem, Refactorización, Maquetados y Esquema JSON).

---

## Flujo Obligatorio de 4 Pasos (Cuando se Instala o Invoca)

Al activar esta skill en cualquier proyecto, ejecuta estrictamente estos **4 pasos en orden**:

### Paso 1: Conciencia y Memoria Determinista
Ejecuta el escáner estático Node.js puro desde la raíz del repositorio objetivo:
```bash
node <skill-path>/scripts/scan-repo.mjs --root . --out .system-teardown/architecture-graph.json
```
Esto indexa macro-dominios, servicios, contenedores Docker, endpoints HTTP, queries SQL, firmas de funciones `fn()`, llamadas entre módulos, secretos expuestos y puntos únicos de fallo (llamadas externas o mutaciones sin `try/catch` ni fallback), generando `.system-teardown/architecture-graph.json`.

### Paso 2: Auditoría Profunda con Bases (`AUDIT_REPORT.md`)
Antes de redactar diagnósticos, consulta los 5 manuales en `references/` y genera **`AUDIT_REPORT.md`** en la raíz del proyecto con las **7 secciones obligatorias**:
1. **Score de Salud Arquitectónica y Seguridad (0–100):** Calculado con la rúbrica ponderada de `references/security-owasp-audit.md`.
2. **Lo que está BIEN (Fortalezas):** Patrones sólidos reales, separación de capas, validaciones existentes y aciertos de diseño verificados en código.
3. **Lo que está MAL (Hallazgos Críticos):** Vulnerabilidades OWASP, SPOFs, consultas N+1, funciones God y deuda técnica citando **`archivo:línea` exacta**.
4. **Análisis Pre-Mortem:** 5 escenarios concretos de colapso en producción (tormenta de reintentos, saturación de pool DB, caída en cascada, fugas de cuota, envenenamiento de caché) con su radio de impacto (*Blast Radius*) según `references/mortem-postmortem-framework.md`.
5. **Análisis Post-Mortem:** Reconstrucción de causa raíz (**5 Porqués**) sobre errores reales, bloques `FIXME`/`TODO`, parches históricos o manejadores de fallo detectados en el repositorio.
6. **Plan de Corrección con Código:** Bloques concretos **`Antes vs Después`** listos para aplicar siguiendo `references/refactoring-patterns.md`.
7. **Maquetado Arquitectónico Comparativo:** Diagrama Mermaid claro ***As-Is* (estado actual)** vs ***To-Be* (arquitectura blindada)** conforme a `references/blueprints-and-mockups.md`.

### Paso 3: Enriquecimiento Dual `As-Is` / `To-Be`
Asegura que `.system-teardown/architecture-graph.json` cumpla estrictamente `references/architecture-schema.md` con ambos estados completos:
- `asIs`: Topología actual con `riskLevel` real (`none | medium | high | critical`) y banderas `spof` sobre los nodos detectados en el Paso 1 y 2.
- `toBe`: Arquitectura corregida propuesta inyectando controles de mitigación (ej. API Gateway con Rate Limiter/Auth, Circuit Breaker Guard, Cache-Aside, Cola Outbox/DLQ y réplica de contingencia) y enlaces de fallback.

### Paso 4: Generación y Validación del Atlas 3D
Compila el visualizador autocontenido `system_architecture_3d.html` y valídalo obligatoriamente antes de entregarlo:
```bash
node <skill-path>/scripts/build-html.mjs --graph .system-teardown/architecture-graph.json --out system_architecture_3d.html
node <skill-path>/scripts/verify-html.mjs system_architecture_3d.html
```

---

## Invariantes del Motor 3D Multiescala (`assets/system-base-template.html`)

1. **Jerarquía Física en 4 Niveles + Taxonomía Geométrica Diferenciada (Macro -> Micro):**
   - Nivel 1 (`macro-domain`): Carcasas envolventes prismáticas translúcidas con shader Fresnel cian (`#06b6d4`, `depthWrite: false`, `DoubleSide`).
   - Nivel 2 (`service.archetype`): Grupos 3D dedicados con silueta propia por rol arquitectónico: `api-gateway` (prisma hexagonal + anillo orbital giratorio), `microservice` (bloque modular biselado divisible en 4 placas con `uTeardown`), `database-sql` (3 discos cilíndricos esmeralda `#10b981`), `database-vector` (3 discos cilíndricos púrpura `#a855f7`), `cache` (cubo compacto neón `#38bdf8`), `queue-broker` (cápsula horizontal segmentada con fila de paquetes), `ai-engine` (icosaedro geodésico con núcleo pulsante `#a855f7`/`#ec4899`) y `external-api` (octaedro/diamante en el perímetro exterior del dominio).
   - Nivel 3: 4 subcapas horizontales por componente (`Ingress/API` -> `Domain Logic` -> `Cache/Queue` -> `Persistence`) separables con `uTeardown` (`0%–100%`).
   - Nivel 4 (`function` `fn()`): Esferas internas (`THREE.InstancedMesh`) escaladas por grado de conexión y complejidad, con firma, notas, latencia ms, error rate y fallback.
2. **Modos Interactivos Avanzados en HUD:**
   - **Leyenda Interactiva de Siluetas (esquina inferior izquierda):** Iconos geométricos SVG por cada rol arquitectónico para filtrar o resaltar instantáneamente ese tipo de pieza en la escena 3D.
   - **Interruptor `[ ACTUAL (AS-IS) <-> MAQUETADO CORREGIDO (TO-BE) ]`:** Transforma en vivo los nodos y tuberías 3D para comparar riesgos actuales vs arquitectura blindada.
   - **Selector `[ FLUJO EN VIVO | RAYOS X DE RIESGOS ]`:** Atenúa nodos sanos al `12%` e ilumina en `#ec4899` (crítico/alto) y `#f59e0b` (SPOF/medio) cada vulnerabilidad detectada.
   - **Step-by-Step Debugger:** Controles vectoriales SVG para avanzar una petición traza por traza viendo payload (`input -> output`) y latencia acumulada.
   - **Filtrado + Auto Fly-To (`1.2s`) + Aislamiento Causal Obsidian + Zoom Semántico Progresivo (`LOD`):** Umbrales `> 45u`, `20–45u`, `8–20u` y `< 8u` (con tarjetas DOM `>= 12px` fuera de Bloom y visor `[ ABRIR HTML 3D DE FUNCIÓN ]`).
   - **Self-Healing (`[ SIMULAR FALLO ]` / `[ REPARAR NODO ]`):** Flujo GPU en 5 colores (`#06b6d4` API, `#a855f7` IA, `#10b981` DB, `#ec4899` Error/Congestión, `#f59e0b` Fallback Circuit Breaker) + Auto-Tour tras `8s`.
3. **Resiliencia CSP & Higiene:**
   - Motor dual `three@0.160.0` ES Modules + respaldo automático `WebGL2 FBO Bloom` (sin pantalla negra bajo CSP estricto).
   - Cero emojis, cero `:root {` / `var(--vscode-*)`, tipografía `>= 12px`, cero arreglos dinámicos de uniforms en GLSL, y exclusión en `.gitignore` / `.graphifyignore` cuando aplique.
