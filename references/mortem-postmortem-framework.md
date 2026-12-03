# Pre-Mortem & Blameless Post-Mortem Framework

Guias practicas y plantillas estructuradas para completar las **Secciones 4 y 5 de `AUDIT_REPORT.md`**.

---

## 1. Metodo Pre-Mortem (Antes del Colapso en Produccion)

El Pre-Mortem asume que dentro de 6 meses el sistema sufrio una interrupcion severa o brecha grave y reconstruye prospectivamente como ocurrio a partir de la topologia actual (`asIs`).

### Calculo del Radio de Impacto (*Blast Radius*)
Para cada escenario evaluar:
1. **Nodo Origen (Trigger):** Servicio, base de datos, cola o integracion externa afectada.
2. **Factor de Amplificacion:** ¿Existen bucles `N+1`, reintentos sin backoff (*Retry Storm*) o consultas sincronas bloqueantes sin timeout?
3. **Contencion / Falta de Bulkhead:** ¿Comparte pool de conexiones o hilos con otros endpoints criticos?
4. **Nivel de Impacto:**
   - **Total (`P0`):** Indisponibilidad completa de la aplicacion o corrupcion de datos.
   - **Degradado Mayor (`P1`):** Flujo transaccional o de IA bloqueado; lectura en cache disponible.
   - **Parcial (`P2`):** Subsistema auxiliar lento sin afectar al core.

### 5 Arquetipos Obligatorios a Evaluar en Todo Sistema
1. **Tormenta de Reintentos (Retry Storm):** Cliente o worker reintenta inmediatamente ante un backend lento -> agota conexiones -> amplifica carga x10.
2. **Agotamiento de Pool de Base de Datos:** Consultas lentas (`N+1` o sin indice/timeout) retienen conexiones abiertas hasta devolver HTTP 500 global.
3. **Caida en Cascada por Dependencia Externa / IA:** API de terceros o LLM sube latencia de 200ms a 30s sin `Circuit Breaker` -> satura event loop / workers.
4. **Saturacion de Memoria / Cola Sin Contrapresion (Backpressure):** Ingesta masiva sin DLQ ni limite de cola provoca `OOMKilled`.
5. **Exposicion o Caducidad de Secretos / Auth:** Fuga de credenciales o expiracion sin rotacion bloquea todo el trafico autenticado.

### Plantilla de Escenario Pre-Mortem
```markdown
#### Escenario X: [Nombre del Colapso]
- **Trigger en codigo:** `archivo:linea` (`funcion()`)
- **Mecanismo de propagacion:** Nodo A -> Nodo B -> Recurso C
- **Blast Radius:** P0/P1 · Servicios afectados: [lista]
- **Señal de alerta temprana:** [Metrica que debio vigilarse]
- **Blindaje propuesto (To-Be):** [Circuit Breaker / Timeout / Bulkhead / DLQ]
```

---

## 2. Metodo Post-Mortem Sin Culpas (Evidencia Existente en el Repo)

Investiga artefactos historicos y fallos ya visibles en el repositorio: comentarios `FIXME`, `TODO`, `HACK`, parches rapidos (`hotfix`), bloques `catch` vacios, pruebas desactivadas o scripts de recuperacion.

### Estructura de los 5 Porques (5 Whys)
1. **Sintoma observable en codigo/logs:** Que falla o condicion fragil se detecto y en que `archivo:linea`.
2. **Porque 1 (Causa inmediata):** Que condicion tecnica dispara el fallo.
3. **Porque 2 (Falta de guardia):** Que validacion o limite no estuvo presente.
4. **Porque 3 (Diseño/Acoplamiento):** Que decision de arquitectura acoplo ambos componentes.
5. **Porque 4 (Observabilidad/Contrato):** Que telemetria o contrato tipado falto para detectarlo antes.
6. **Porque 5 (Causa raiz sistemica):** Accion estructural definitiva (incluida en `To-Be` + prueba automatizada).

### Linea de Tiempo Estandar (`T0..T4`)
- `T0` Introduccion del riesgo o parche temporal en codigo.
- `T1` Deteccion bajo carga o escenario limite.
- `T2` Impacto al usuario o servicio consumidor.
- `T3` Mitigacion tactica aplicada (`workaround` actual).
- `T4` Remediacion permanente propuesta en el plan `Antes vs Despues`.
