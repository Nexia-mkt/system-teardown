# AppSec OWASP, API Security & Distributed Resilience Audit Guide

Manual de referencia para evaluar seguridad y resiliencia durante el **Paso 2 (`AUDIT_REPORT.md`)** y enriquecer `riskLevel` / `findings` en `.system-teardown/architecture-graph.json`.

---

## 1. Matriz de Auditoria OWASP Top 10 & API Security Top 10

| Codigo | Categoria OWASP / API | Señales Estaticas y Heuristicas en Codigo | Impacto y Severidad |
| :--- | :--- | :--- | :--- |
| `SEC-SECRET` | Cryptographic / Secrets Exposure | Claves `sk-`, `ghp_`, `AIza`, tokens Bearer, `PRIVATE KEY`, passwords literales en fuente o `.env` sin ignorar | `CRITICAL` |
| `SEC-INJ` | A03 Injection (SQLi / Cmd / Code) | Concatenacion o interpolacion directa (`f"...{var}"`, ``SELECT ... ${var}``, `"..." + req.`) en `execute`/`query`; uso de `eval()`, `exec()`, `new Function()`, `shell=True` | `CRITICAL` |
| `SEC-XSS` | A03 XSS & Unsafe DOM | Asignacion directa de variables de usuario a `.innerHTML`, `.outerHTML`, `dangerouslySetInnerHTML`, `document.write` sin sanitizacion | `HIGH` |
| `API-BOLA` | API1 Broken Object Level Auth | Endpoints mutantes (`POST/PUT/PATCH/DELETE`) o `GET /{id}` que consultan por ID sin verificar `current_user.id == owner_id` o guardias de rol | `HIGH` |
| `API-AUTH` | API2 Broken Authentication | Rutas privadas sin dependencia de sesion/JWT/HMAC, comparaciones no constantes (`==` en firmas), cookies sin `HttpOnly`/`Secure` | `HIGH` |
| `API-RATE` | API4 Unrestricted Resource Consumption | Endpoints expuestos, subidas o procesos LLM/scraping sin rate limiting, paginacion acotada o limite de tamano de payload | `MEDIUM` |
| `API-SSRF` | API7 Server-Side Request Forgery | Llamadas HTTP servidor (`fetch`/`requests`/`axios`/`http.Get`) sobre URLs construidas con parametros del cliente sin allowlist de hosts/esquemas | `HIGH` |
| `SEC-CORS` | Security Misconfiguration | `Access-Control-Allow-Origin: *` combinado con credenciales, `debug=True` en produccion, mensajes de stack trace expuestos en HTTP 500 | `MEDIUM` |

> **Regla de redaccion en reportes:** Cuando se detecte un posible secreto literal, citar `archivo:linea` y redactar el valor (ej. `sk-live-****`), nunca reproducir credenciales completas en `AUDIT_REPORT.md` ni en JSON.

---

## 2. Invariantes de Resiliencia Distribuida

| Codigo | Regla de Resiliencia | Verificacion Obligatoria | Remediacion Estandar |
| :--- | :--- | :--- | :--- |
| `RES-TIMEOUT` | Ninguna llamada de red o I/O sin timeout explicito | Todo `requests.*`, `httpx`, `fetch`, driver SQL o gRPC debe declarar timeout (`AbortSignal.timeout(ms)` o `timeout=5.0`) | Fijar timeouts diferenciados por SLA (`connect <= 2s`, `read <= 10s`) |
| `RES-RETRY` | Reintentos seguros con Backoff Exponencial + Full Jitter | Prohibidos reintentos inmediatos en `while`/`for` sin espera aleatoria ni tope maximo (`max_retries <= 3`) | Aplicar *Exponential Backoff + Full Jitter* solo en operaciones idempotentes |
| `RES-CB` | Circuit Breaker en dependencias criticas | APIs de terceros, bases remotas y modelos IA deben abrir circuito tras umbral de fallos consecutivos | Implementar estado `CLOSED -> OPEN -> HALF_OPEN` con ruta de fallback |
| `RES-IDEMP` | Idempotency Keys en mutaciones financieras o criticas | Creacion de ordenes, pagos o liquidaciones deben aceptar `Idempotency-Key` persistida atomically | Registrar clave unica antes de ejecutar efecto secundario |
| `RES-SPOF` | Aislamiento de fallos (`try/catch` + degradacion) | Llamadas `await`/`fetch`/DB en handlers o workers sin bloque de manejo ni ruta alterna marcan el nodo como `spof: true` | Envolver con `try/catch` tipado y retornar caché degradada o respuesta 503 controlada |

---

## 3. Rubrica de Calculo del Score de Salud (0 - 100)

Partir de **100 puntos** base y aplicar descuentos ponderados auditables:
- **`CRITICAL`:** `-15` puntos por hallazgo unico (tope de descuento en categoria: `-45`).
- **`HIGH`:** `-6` puntos por hallazgo (tope: `-30`).
- **`MEDIUM`:** `-2` puntos por hallazgo (tope: `-15`).
- **`LOW` / Deuda tecnica:** `-0.5` puntos por elemento (tope: `-10`).
- **Bonificacion estructural (`+5` máx.):** `+2` si existe suite de tests automatizados, `+2` si hay validacion de esquemas/contratos tipados, `+1` si existen variables `.env.example` documentadas.

Escala resultante:
- **85–100:** Arquitectura resiliente lista para produccion.
- **65–84:** Base funcional con brechas controlables de endurecimiento.
- **40–64:** Riesgo operativo alto; requiere remediacion priorizada antes de escalar.
- **0–39:** Estado critico; exposicion directa a caidas en cascada o brechas AppSec.
