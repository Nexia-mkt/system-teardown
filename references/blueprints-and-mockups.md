# Blueprints, 3D Geometric Taxonomy & As-Is / To-Be Mockups

Guia de maquetado arquitectonico para la **Seccion 7 de `AUDIT_REPORT.md`** y especificacion obligatoria de geometrias 3D diferenciadas en `assets/system-base-template.html` y `system_architecture_3d.html`.

---

## 1. Taxonomia Geometrica Diferenciada por Rol Arquitectonico

En lugar de renderizar todos los contenedores con la misma primitiva, el motor 3D asigna un grupo dedicado (`THREE.Group` / `THREE.InstancedMesh` y VAOs dedicados en el respaldo `WebGL2 FBO`) con una **silueta 3D propia** para cada rol arquitectonico (`service.archetype`, contenedores `macro-domain` y nodos `function`):

| Rol (`archetype`) | Silueta 3D Obligatoria | Color Primario | Comportamiento Dinamico / `uTeardown` |
| :--- | :--- | :--- | :--- |
| `macro-domain` | Carcasa envolvente prismatica octogonal biselada translucida con shader Fresnel (`depthWrite: false`, `DoubleSide`) | Cian `#06b6d4` | Delimita el dominio completo; atenua su opacidad al acercar la camara (`LOD < 20u`) |
| `api-gateway` | Prisma hexagonal vertical con anillo orbital superior giratorio | Cian `#06b6d4` | El anillo superior rota continuamente indicando balanceo, WAF, Auth e ingesta |
| `microservice` | Bloque modular biselado (*chamfered box*) | Cian/Pizarra `#06b6d4` + `#a855f7` | Se divide fisicamente en **4 placas/subcapas horizontales** al incrementar `uTeardown` (`0% -> 100%`) |
| `database-sql` | Cilindros apilados en **3 discos luminosos** con aros de lectura/escritura | Esmeralda `#10b981` | Separa sutilmente sus 3 platos apilados con `uTeardown` para exponer queries internas |
| `database-vector` | Cilindros apilados en **3 discos luminosos** de indexacion vectorial | Purpura `#a855f7` | Separa sus 3 discos con `uTeardown` mostrando funciones de embeddings y similitud |
| `cache` | Cubo compacto cristalino de alta frecuencia con nucleo reticulado | Cian neon `#38bdf8` | Pulsa a alta frecuencia simbolizando lecturas sub-milisegundo y `Cache-Aside` |
| `queue-broker` | Capsula/cilindro horizontal segmentado en anillos | Lima `#a3e635` | Muestra paquetes luminosos avanzando en fila horizontal antes de procesarse |
| `ai-engine` | Icosaedro geodesico facetado con nucleo interno pulsante | Purpura `#a855f7` / Magenta `#ec4899` | Contrarrota su malla geodesica exterior mientras el nucleo interior late por inferencia |
| `external-api` | Octaedro / diamante facetado en jaula | Gris `#94a3b8` (codigo ajeno) | Posicionado obligatoriamente en el **perimetro exterior** de su `macro-domain` |
| `function` (`fn()`) | Esferas internas (`THREE.InstancedMesh`) alojadas dentro de cada subcapa | Segun flujo (`#06b6d4`, `#a855f7`, `#10b981`) | Radio escalado proporcionalmente a su **grado de conexion (`degree`)** y **complejidad (`LOC`/ramas)** |

---

> Los colores de estado (`#ec4899` fallo, `#f59e0b` fallback/SPOF) se superponen a cualquier silueta y **nunca** se usan como color de rol.

---

## 2. Leyenda Interactiva de Siluetas en el HUD

- La esquina **inferior izquierda del HUD** debe mostrar una leyenda compacta (`#silhouetteLegend`) con el **icono SVG geometrico** de cada rol arquitectonico (`macro-domain`, `api-gateway`, `microservice`, `database-sql`, `database-vector`, `cache`, `queue-broker`, `ai-engine`, `external-api`, `function`) sin usar emojis Unicode y respetando `font-size >= 12px`.
- Al hacer clic en cualquier silueta de la leyenda:
  1. La escena 3D filtra/resalta exclusivamente las piezas de ese rol arquitectonico, atenuando el resto de componentes y tuberias para inspeccion inmediata.
  2. El listado lateral y el contador reflejan los elementos activos de ese tipo, y un segundo clic (o el boton `[ TODOS ]`) restaura la vista completa.

---

## 3. HUD Estilo Obsidian, Paneles Plegables y Tarjetas CSS2D

- **Vidrio oscuro:** todo panel flotante (`.hud-glass`) usa fondo `#0b0d13` translucido (`rgba(11, 13, 19, 0.78)`), `backdrop-filter: blur(10px)` y borde `1px solid rgba(255, 255, 255, 0.08)`.
- **Plegables:** `#filtersDrawer` (Explorador), `#detailDrawer` (Inspector), `#silhouetteLegend` y `#dbgPanel` llevan cabecera con boton `.hud-collapse-btn` (`data-collapse="<id>"`, `aria-expanded`). Plegado (`.is-collapsed`) solo queda la cabecera y el panel deja de estirarse en altura. `[ MAXIMIZAR LIENZO ]` (`#btnMaximizeCanvas`) pliega o despliega los cuatro a la vez.
- **Tarjeta de funcion (`.fn-card`, 320 px):** se ancla con `CSS2DObject` sobre la esfera de la funcion y se dibuja con `CSS2DRenderer` despues de `composer.render()`, por lo que el `UnrealBloomPass` nunca la toca. Tras cada render su `translate` se reescribe a pixeles enteros y dentro de pantalla para que el texto quede nitido.
- **Jerarquia de la tarjeta (todo `>= 12px`):**
  1. Icono SVG del rol (el mismo de la leyenda) + firma corta `fn()` en monoespaciada 14 px.
  2. Subcapa (`Ingress / API`, `Domain Logic`, `Cache / Queue`, `Persistence`).
  3. Firma completa en 12 px monoespaciada (parte la linea, no se recorta).
  4. Telemetria en 3 celdas: latencia en ms (`< 50` `#6ee7b7`, `50–200` `#fbbf24`, `> 200` `#f9a8d4`), nivel de riesgo (`Ninguno`, `Medio`, `Alto`, `Critico`) y conexiones (`degree`).
  5. Nota arquitectonica y regla de fallback.
  6. `archivo:linea` + boton para abrir el inspector 3D de la funcion.
- El respaldo `WebGL2 FBO` (sin `CSS2DRenderer`) muestra la misma tarjeta como DOM posicionado a pixel entero.

---

## 4. Taxonomia Canonica de las 4 Subcapas (`sublayerIndex: 0..3`)

Todo componente interno organiza sus funciones `fn()` en 4 estratos apilados verticalmente que se separan mediante `uTeardown`:

| `sublayerIndex` | Nombre Canonico | Responsabilidad | Ejemplos Tipicos |
| :---: | :--- | :--- | :--- |
| `0` | `Ingress / API` | Validacion de entrada, Auth/JWT, Rate Limit, deserializacion HTTP/WebSocket | Controllers, Routers, Endpoints `/api/*`, Handshake |
| `1` | `Domain Logic` | Reglas de negocio, algoritmos cuantitativos, agentes IA, transformaciones puras | Motores de calculo, compiladores, orquestadores, casos de uso |
| `2` | `Cache / Queue` | Cache-Aside TTL, adaptadores de mensajeria, Circuit Breakers, Outbox buffers | Redis wrappers, Ring Buffers, Dead Letter Queues, Guardias |
| `3` | `Persistence` | Repositorios SQL/NoSQL, Vector Stores, replicacion WAL y clientes HTTP salientes | DAOs, Migraciones, Pools Postgres/SQLite, Vectores |

---

## 5. Estandar Comparativo *As-Is* vs *To-Be* en Mermaid

Todo informe debe incluir dos diagramas Mermaid paralelos reflejando exactamente los nodos y roles agregados en `toBe`:

### Ejemplo de Maquetado *As-Is* (Estado Actual con Riesgos)
```mermaid
flowchart LR
    Client["Frontend / Cliente (microservice)"] -->|"Sin Rate Limit"| API["Backend Monolitico (microservice)"]
    API -->|"N+1 / Sin Timeout (SPOF)"| Ext{"API Externa (external-api)"}
    API -->|"Inferencia sin Fallback"| AI{{"Motor IA (ai-engine)"}}
    API -->|"Sin Circuit Breaker"| DB[("DB Primaria (database-sql)")]
```

### Ejemplo de Maquetado *To-Be* (Arquitectura Blindada Propuesta)
```mermaid
flowchart LR
    Client["Frontend / Cliente (microservice)"] --> GW{{"Edge Gateway: WAF + Auth (api-gateway)"}}
    GW --> API["Core Service (microservice)"]
    API -->|"Cache-Aside TTL"| Cache["Redis Cache (cache)"]
    API -->|"CB + Timeout 3.5s"| Ext{"API Externa (external-api)"}
    API -->|"Inferencia Protegida"| AI{{"Motor IA (ai-engine)"}}
    API -->|"Outbox + DLQ"| Queue(["Event Broker + DLQ (queue-broker)"])
    API -->|"Pool Parametrizado"| DB[("DB Primaria (database-sql)")]
    AI -->|"Similitud"| Vec[("Vector Store (database-vector)")]
    DB -.->|"Circuit Breaker Fallback"| Replica[("WAL Replica (database-sql)")]
```

---

## 6. Reglas de Distribucion Espacial en el Lienzo 3D

- **Macro-Dominios (`Nivel 1` — `macro-domain`):** Ubicar entre 3 y 5 carcasas prismaticas Fresnel espaciadas por `>= 20` unidades entre centros (ej. Izquierda `[-22, 0, 9]`, Centro `[0, 0, -10]`, Derecha `[+22, 0, 9]`) para activar limpiamente el **LOD > 45u**.
- **Componentes Internos (`Nivel 2`):** Espaciar `api-gateway`, `microservice`, `database-sql`, `database-vector`, `cache`, `queue-broker` y `ai-engine` dentro de su `macro-domain` por `>= 6.5` unidades.
- **Perimetro Exterior (`external-api`):** Ubicar todo nodo con `archetype: "external-api"` en el **perimetro exterior** del `macro-domain` (`radio >= 10.5u` respecto al centroide del macro) para distinguir visualmente integraciones fuera de la frontera de confianza.
- **Subcapas (`Nivel 3`) y Funciones (`Nivel 4` — `function`):** Posicionarse deterministicamente por `(sublayerIndex, index)` sin colisiones ni coordenadas `NaN`, escalando el radio de cada esfera segun `degree` y `complexity`.
- **Nodos de Remediacion (`toBe`):** Ubicar los componentes nuevos (`api-gateway` WAF, `queue-broker` Circuit Breaker/DLQ, `cache` Redis, `database-sql` Replica) junto a los `spof` que mitigan para que la transicion **`[ ACTUAL (AS-IS) <-> MAQUETADO CORREGIDO (TO-BE) ]`** sea inmediata.
