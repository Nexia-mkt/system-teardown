# Refactoring Patterns & Anti-Patterns Catalog

Catalogo operativo para redactar la **Seccion 6 (`Plan de Correccion con Codigo: Antes vs Despues`)** de `AUDIT_REPORT.md` y justificar cada nodo nuevo en la vista `toBe`.

---

## 1. Tabla Rapida Anti-Patron vs Solucion

| Anti-Patron Detectado | Señal en `scan-repo.mjs` | Patron de Solucion | Efecto en Arquitectura `To-Be` |
| :--- | :--- | :--- | :--- |
| **God Function / God Service** | Funcion `> 80` lineas o módulo con `fan_out > 12` | **Extract Service / Single Responsibility + Facade** | Desacopla subcapas `Domain Logic` de `Ingress` y `Persistence` |
| **Silent Catch (`catch (e) {}`)** | Bloques `except: pass` o `catch {}` vacios | **Structured Error Handling + Telemetry + Fallback** | Visibiliza fallos, registra metrica y activa ruta segura |
| **Consultas N+1 en Bucle** | `query`/`execute`/`fetch` dentro de `for`/`while` | **Batch Loader / DataLoader / JOIN / `asyncio.gather`** | Reduce latencia de `O(N)` viajes a `O(1)` lote |
| **Dependencia Externa Sin Guardia** | `fetch`/`requests`/`pg` sin timeout ni fallback (`spof`) | **Timeout + Circuit Breaker + Cache-Aside** | Evita cascada y permite degradacion controlada en `#f59e0b` |
| **Dual-Write Inconsistente** | Escribir en DB y cola/API externa secuencialmente | **Transactional Outbox + Dead Letter Queue (DLQ)** | Garantiza consistencia eventual sin perder eventos |
| **Acoplamiento Circular (`SCC`)** | Modulo A importa B y B importa A | **Dependency Inversion / Event Bus** | Extrae interfaces/contratos compartidos sin ciclos |
| **SQL Interpolado / XSS DOM** | Interpolacion `${var}` en SQL o `.innerHTML =` | **Parameterized Queries + Safe DOM `textContent`** | Elimina inyeccion en capa `Ingress` y `Persistence` |

---

## 2. Plantillas `Antes vs Despues`

### Patron A: Timeout + Circuit Breaker + Fallback
```javascript
// ANTES (SPOF: cuelga indefinidamente o tira excepcion no capturada)
async function getMarketOdds(matchId) {
  const res = await fetch(`https://provider.example/odds/${matchId}`);
  return await res.json();
}

// DESPUES (Timeout acotado + Circuit Breaker + Cache-Aside)
async function getMarketOdds(matchId, cache, breaker) {
  if (breaker.isOpen()) return await cache.getStaleFallback(matchId);
  try {
    const res = await fetch(`https://provider.example/odds/${matchId}`, {
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    const data = await res.json();
    breaker.recordSuccess();
    await cache.setWithTtl(matchId, data, 90);
    return data;
  } catch (err) {
    breaker.recordFailure(err);
    return await cache.getStaleFallback(matchId);
  }
}
```

### Patron B: De SQL N+1 / Concatenado a Batch Parametrizado
```python
# ANTES (SQLi potencial + N+1 consultas dentro de bucle)
def load_user_orders(conn, user_ids):
    rows = []
    for uid in user_ids:
        q = f"SELECT * FROM orders WHERE user_id = '{uid}'"
        rows.extend(conn.execute(q).fetchall())
    return rows

# DESPUES (Consulta unica parametrizada)
def load_user_orders(conn, user_ids):
    if not user_ids:
        return []
    placeholders = ",".join("?" for _ in user_ids)
    q = f"SELECT * FROM orders WHERE user_id IN ({placeholders})"
    return conn.execute(q, tuple(user_ids)).fetchall()
```
