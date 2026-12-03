# Strict JSON Schema: `.system-teardown/architecture-graph.json` & `window.__SYSTEM_TEARDOWN_DATA__`

Contrato de datos compartido entre `scripts/scan-repo.mjs`, `scripts/build-html.mjs`, `scripts/verify-html.mjs` y `assets/system-base-template.html`.

---

## 1. Objeto Raiz (`ArchitecturePayload`)

```json
{
  "schemaVersion": "2.0.0",
  "project": "nombre-del-repositorio",
  "generatedAt": "2026-12-03T14:00:00.000Z",
  "meta": {
    "healthScoreAsIs": 62,
    "healthScoreToBe": 94,
    "filesScanned": 48,
    "languages": ["js", "ts", "py", "sql"],
    "totals": {
      "critical": 2,
      "high": 5,
      "medium": 11,
      "spofs": 4
    }
  },
  "findings": [
    {
      "id": "F-001",
      "rule": "RES-SPOF",
      "severity": "HIGH",
      "file": "src/api/client.ts",
      "line": 42,
      "fnId": "fn-12",
      "serviceId": "svc-api",
      "message": "Llamada fetch() sin bloque try/catch ni timeout explicito.",
      "remediation": "Envolver con AbortSignal.timeout(3500) y cache fallback."
    }
  ],
  "asIs": { "macros": [], "services": [], "functions": [], "pipes": [], "pulses": [], "traces": [] },
  "toBe": { "macros": [], "services": [], "functions": [], "pipes": [], "pulses": [], "traces": [] }
}
```

---

## 2. Contrato de Cada Snapshot (`asIs` / `toBe`)

### `macros[]` (Nivel 1 — min. 3)
- `id`: `string` (`"M1"`, `"M2"`, ...)
- `name`: `string`
- `pos`: `[x, y, z]` (`number[3]`)
- `radii`: `[rx, ry, rz]` (`number[3]`)
- `notes`: `string`

### `services[]` (Nivel 2 — min. 4, tipicamente 10–18)
- `id`: `string` (`"svc-..."`)
- `macroId`: `string`
- `name`: `string`
- `kind`: `"API" | "Funcion" | "DB" | "Cola"`
- `archetype`: `"api-gateway" | "microservice" | "database-sql" | "database-vector" | "cache" | "queue-broker" | "ai-engine" | "external-api"` (define la silueta 3D dedicada en la escena y en la leyenda interactiva)
- `isDrum`: `boolean` (`true` para cilindros apilados DB/colas; `false` para prismas/bloques/poliedros)
- `pos`: `[x, y, z]` (`number[3]`; para `"external-api"` se ubica en el perimetro exterior del macro-dominio)
- `fallbackTo`: `string` (ID de servicio de contingencia, o `""`)
- `riskLevel`: `"none" | "medium" | "high" | "critical"`
- `spof`: `boolean`
- `isAddedInToBe`: `boolean` (opcional, marca nodos de blindaje agregados en `toBe`)
- `notes`: `string`

### `functions[]` (Nivel 4 — nodo dentro de `sublayerIndex: 0..3`)
- `id`: `string` (`"fn-1"`, ...)
- `index`: `number` (indice secuencial `0..N-1`)
- `name`: `string`
- `serviceId`: `string`
- `macroId`: `string`
- `sublayerIndex`: `0 | 1 | 2 | 3` (`Ingress/API`, `Domain Logic`, `Cache/Queue`, `Persistence`)
- `sublayerName`: `string`
- `nodeType`: `"API" | "Funcion" | "DB" | "Cola"`
- `signature`: `string` (`"(input) -> Output"`)
- `file`: `string` (`"ruta/archivo.ext:linea"`)
- `latencyMs`: `number`
- `errorRate`: `number`
- `riskLevel`: `"none" | "medium" | "high" | "critical"`
- `spof`: `boolean`
- `riskCodes`: `string[]` (ej. `["RES-SPOF", "SEC-INJ"]`)
- `fallbackRule`: `string`
- `notes`: `string`
- `worldPos`: `[x, y, z]` (`number[3]`)
- `localX`, `localZ`, `plateBaseY`, `radius`: `number`
- `degree`: `number`, `upstream`: `number[]`, `downstream`: `number[]`
- `internalSteps`: `Array<{ title: string, detail: string, color: string, ms: number }>`

### `pipes[]` & `traces[]`
- `pipes[]`: `{ id, u, v, flowType: "API"|"AI"|"DB"|"ERROR"|"FALLBACK", isFallback, tier: "macro"|"service"|"internal"|"fallback", mode }`
- `traces[]`: Trazas usadas por el **Step-by-Step Debugger**:
  ```json
  {
    "id": "trace-1",
    "name": "Flujo Principal API -> Logica -> DB",
    "steps": [
      { "fnIndex": 0, "pipeId": 0, "latencyMs": 12, "payload": "{ \"reqId\": \"r-101\", \"action\": \"query\" }" }
    ]
  }
  ```
