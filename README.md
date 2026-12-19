# DataROI México

Plataforma web para consultar salarios reales, empleabilidad, calidad laboral y retorno de inversión (ROI) universitario en México, construida con microdatos oficiales de la **ENOE (INEGI)**, el **INPC (INEGI)** y los **Anuarios Estadísticos de ANUIES**.

El sistema opera bajo una arquitectura **100% dinámica y sin valores congelados**: las series temporales, ventanas de análisis, benchmarks y satélites de Preparatoria, medias regionales, escalas gráficas, conteo de licenciaturas certificadas y reportes exportables se recalculan desde **Supabase (PostgreSQL)** con caché estricto de servidor (`src/lib/dataroiServerData.ts` + `'use cache'`) y pueden actualizarse en tiempo real desde `/actualizar` sin modificar código ni redesplegar.

---

## Arquitectura y módulos (`v1.1.8`)

| Ruta | Módulo | Descripción |
| :--- | :--- | :--- |
| `/` | **Catálogo nacional** | Directorio interactivo SSR de las licenciaturas certificadas, con búsqueda ciudadana sin acentos y con sinónimos cotidianos, filtros STEM / menor exposición a IA (`riesgo <= 40%`) / gastos bajos (`indice_carga_oculta <= 40`), alertas visuales para carga de gastos (`Alta` / `Crítica`), formalidad oficial INEGI (`emp_ppal == 2`) y Calificación DataROI (0–100). |
| `/descubrir` | **Descubridor y ranking regional** | Mapa cartográfico de las 5 macrorregiones económicas de México, selector de filtro por sexo (`Total`, `Mujeres`, `Hombres`), asistente inicial persistente (`dataroi_wizard_visto_v1`), botón `Restablecer filtros`, tarjetas aligeradas con anillo limpio de calificación y dos modos: **Calificación integral DataROI (0–100)** y **Afinidad personal (% Match)** con hasta 5 prioridades jerarquizadas. |
| `/carrera/[id]` | **Ficha de carrera individual (SSR + PPR)** | Renderizado SSR con metadatos OpenGraph/Canonical dinámicos y `HTTP 404` real para claves inválidas. Incluye navegación por 4 pestañas en escritorio y móvil (con modo `Ver ficha completa` e impresión íntegra vía `@media print`), traductor de **canastas básicas urbanas (INEGI)**, **Simulador ROI v1.1** (switch `Estándar ↔ Supervivencia` con análisis financiero a 30 años vs. CETES en ancho completo), **Riesgo frente a IA en México (Arquitectura A)** con cabecera ejecutiva en línea, mapa de distribución *beeswarm* horizontal `0–100` de todas las carreras certificadas y panel `7/5` de contexto estructural en México, **radar hexagonal SVG de 6 pilares** con los 4 anillos (`25/50/75/100`), gradiente radial translúcido y pastillas blancas con mini-badge semántico, **escalera salarial por edad (`22–29` → `30–40` → `41+`) + diagrama cuartílico Tufte (`P25–P50–P75`)**, **embudo universitario ANUIES** con indicadores visuales de admisión y titulación, **dumbbell regional interactivo**, **cuadrante 50/50 de movilidad laboral con nube de las 66 carreras** y **formalidad oficial INEGI (`emp_ppal == 2`)** con colores semánticos fijos por tipo de empleador; arquitectura modular en `src/components/carrera/` y `src/components/charts/`. |
| `/comparar` | **Comparador frente a frente (*Versus*)** | Ruta dedicada (sincronizada de forma autoritativa entre `?cves=`, `?region=`, `?genero=`, `sessionStorage` y `localStorage`) para contrastar 2 o 3 carreras lado a lado mediante **Cleveland Dot Plot / Dumbbell unificado** en una sola tarjeta con paleta accesible para daltonismo (`#2563EB` círculo, `#BE185D` cuadrado, `#C2410C` diamante), radar hexagonal comparativo (`Superpuestos` y `Separados`) con los 4 anillos concéntricos visibles y gradiente radial, comparativa salarial en 5 macrorregiones con etiquetas `$k` y referencia nacional de Solo Prepa, **Resumen por indicador** agrupado en 3 bloques y exportación a **PDF vectorial nativo**, **Excel (`.xlsx`)** y **CSV**. |
| `/laboratorio` | **Estudio bivariado, Pareto y laboratorio de variables** | Estación bivariada SSR + interactiva con switch **`Correlación (OLS)` | `Frontera eficiente (Pareto)`** (incluye presets curados, **escala condicional `Lineal | Log`** en ejes de cola larga estrictamente positivos como gastos ocultos, polilínea azul de no dominancia con etiquetas anticolisión y panel lateral sincronizado **`En frontera y Top 15`**), **32 variables** agrupadas en 3 categorías con cabecera compacta en 2 niveles (`⇄` intercambiar ejes y microayuda `?`), filtros de cuadrantes en español llano, plano Scatter con títulos explícitos en ejes X/Y y **capa SVG superior dedicada**, **gráfico Tornado divergente de correlaciones (`-1 ← 0 → +1`)** sin pares tautológicos, aviso de falacia ecológica, resumen demográfico reactivo y tabla univariada con percentiles (`P10`, `P50`, `P90`) y **pista de rango contextual**. |
| `/metodologia` | **Metodología y fuentes oficiales** | Página pública en periodismo de datos (`es-MX`) que documenta universo ENOE, mediana `P50` y rango `P25–P75`, comparación abierta frente a IMCO y STPS, tamaño efectivo Kish y Bühlmann, formalidad INEGI vs. prestaciones sobre asalariados (`pos_ocu == 1`) con acote `Math.min`, simulador ROI a 30 años, evaluación conjunta de 7 factores de IA y límites conocidos. |
| `/actualizar` + `/api/ingesta` | **Ingesta en Tiempo Real por Lotes** | Módulo privado (`noindex`, oculto en la navegación de producción salvo `NEXT_PUBLIC_MOSTRAR_NAV_ADMIN=true`), protegido por `INGESTA_ADMIN_TOKEN`. Divide los 7 datasets (CSVs/JSON) en lotes `<350 KB`, ejecuta *Dry-Run*, realiza `UPSERT` en Supabase (`dim_carreras`, `meta_pipeline`, `benchmarks_prepa`, `satelites_prepa`, `satelites_cultura`, `predicciones_roi`, `perfil_edad_anuies` y `costos_ocultos_carrera`) e invalida `'dataroi-datos'` (`revalidateTag(..., { expire: 0 })`). |
| `/api/datos/*` y `/api/health` | **Endpoints Cacheados y Keep-Alive** | Endpoints públicos de solo lectura (`navbar`, `carrera/[id]`, `laboratorio`, `versus`) respaldados por `NEXT_PUBLIC_SUPABASE_ANON_KEY`, caché de servidor `'use cache'` (`cacheLife('days')`, `< 2 MB` por entrada) y `Cache-Control: s-maxage=300, stale-while-revalidate=3600`. `/api/health` responde `no-store`. |

---

## Fuentes oficiales y metodología estadística (`v1.1.8`)

### 1. Fuentes de Datos
* **ENOE — Sociodemográfico (`SDEM`, trimestral):** ingresos laborales, población económicamente activa (PEA, `clase1 = 1`), ocupación (`clase2 = 1`), desempleo abierto (`clase2 = 2`), **Formalidad Oficial INEGI** (`emp_ppal == 2`, equivalente a `100 - TIL1`), corte por edad (`22–29`, `30–40`, `41+`) y horas trabajadas (`hrsocup >= 24`, edad `>= 20`).
* **ENOE — Cuestionario Ampliado (`COE1` + `COE2`, anual T1):** prestaciones patronales en subordinados (contrato escrito, aguinaldo, AFORE, Seguro Médico Privado SGMM, sindicato, protección parental), ecosistema empleador (`ambito2`), nepotismo, desarraigo, pluriempleo, **Trabajo desde casa 100% ENOE puro**, estrato socioeconómico (`est`) y doble jornada doméstica.
* **INPC y Líneas de Pobreza por Ingresos (INEGI):** deflación de todas las series históricas a **pesos constantes del último corte cargado** y traducción de poder adquisitivo mediante **Canastas Básicas Urbanas Completas** vigentes en el corte.
* **Anuarios Estadísticos ANUIES (anual):** solicitudes, lugares ofertados, primer ingreso, egresados, titulados y sostenimiento público/privado mapeados a CMPE para **Saturación ANUIES** y **Embudo Universitario (Admisión, Titulación y Oferta Pública)**.
* **Exposición a Automatización IA (Riesgo frente a IA en México):** puntaje y justificación mexicana por carrera calibrada sobre **7 factores locales** (cédula y marco legal, sindicalización e informalidad, brecha regional, fiscalización digital del SAT, costo de software frente a nómina, peso de pymes y demografía), clasificada en `resiliente`, `aumentacion` o `automatizacion`.
* **Gastos reales durante la carrera en México (estudio empírico 2026):** reconstrucción empírica para **120 carreras** (incluyendo fichas propias para `012601` y `012702`) de inversión inicial, gasto semestral, total **Estándar** vs. **Modo Supervivencia**, requerimientos de equipo/software/EPP/prácticas, gastos trampa y estrategias de ahorro realistas en México.

### 2. Rigor Muestral y Estabilización Actuarial
* **Certificación de celdas:** una licenciatura entra al catálogo nacional únicamente si alcanza `n_encuestados_reales >= 180` y tamaño efectivo nacional **Kish $\ge 80.0$**; las celdas regionales y por género exigen `n >= 30` (Total) o `n >= 25` (Hombres/Mujeres) con **Kish $\ge 18.0$**.
* **Control de atípicos:** winsorización de factores de expansión (`2.8 × mediana`) y recorte salarial `p03–p97` por carrera/región.
* **Credibilidad de Bühlmann (pasada única):** aplicada exclusivamente en el ETL de Python utilizando paridad regional calculada dinámicamente sobre los últimos 2 años observados. El motor frontend (`src/lib/dataroiEngine.ts`) consume los montos consolidados sin aplicar doble encogimiento.
* **Formalidad Oficial INEGI (`emp_ppal == 2`) vs. Prestaciones en Asalariados (`pos_ocu == 1`):** la métrica titular de formalidad (`Formalidad Oficial INEGI`, `100 - TIL1`) captura tanto empleo subordinado formal como profesionistas independientes registrados; la **Cobertura Contractual Subordinada (`0.45 Contrato + 0.30 Aguinaldo + 0.25 AFORE`)** y **Empleo Estable con Prestaciones** (`(0.70 · min(Contrato, AFORE) + 0.30 · Contrato) · (1 - Pluriempleo / 200)`) se miden exclusivamente entre trabajadores asalariados (`pos_ocu == 1`), aplicadas con paridad exacta a **Solo Preparatoria**.
* **Índice de Saturación ANUIES (`3.0%`):** relación estructural entre egresados anuales promedio de ANUIES y vacantes anuales estimadas en ENOE (reemplazo generacional calibrado del **3.0%** + expansión observada de la PEA), acotado a `[22%, 400%]`.
* **Calificación DataROI universal (0–100):** índice unificado de 6 pilares (`PILARES_DATAROI_DEF`) — Retorno salarial (25%), Empleabilidad (20%), Empleo estable entre asalariados (20%, normalizado sobre escala `85`), Meritocracia (15%), Protección ante IA y tendencia (10%) y Estabilidad de vida con formalidad oficial INEGI (10%) — clasificado en **Grado A (70–100)**, **Grado B (56–69)** y **Grado C (<56)**.
* **Mediana (`P50`) y Rango Medio (`P25–P75`):** cuantiles salariales ponderados en pesos constantes del corte dentro de `perfil_edad_anuies` (mínimo `25` observaciones en cierre con respaldo sobre serie histórica deflactada).

---

## Stack Tecnológico

* **Frontend & API:** Next.js `16.4.6` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`, partición regional de caché `< 2 MB` mediante `getPrediccionesRealesPorRegionCacheado`), React `19.3.0`, TypeScript `5`, Tailwind CSS `v4`, ficha técnica modularizada en `src/components/carrera/` y `src/components/charts/`.
* **Visualización, Exportación y Pruebas:** Recharts `3.10.1`, gráficos SVG dedicados (radar hexagonal con 4 anillos visibles, *beeswarm* horizontal de riesgo IA `0–100`, diagrama cuartílico Tufte, dumbbell regional, cuadrante 50/50 con nube, Cleveland Dot Plot / Dumbbell en `/comparar`, frontera eficiente de Pareto con escala logarítmica condicional y gráfico Tornado divergente en `/laboratorio`), Lucide React, generador **PDF 1.4 vectorial nativo** (`src/lib/pdfReportGenerator.ts`), generador **Excel `.xlsx` / CSV** nativo (`src/lib/excelReportGenerator.ts`) y suite de pruebas unitarias con **Vitest** (`npm test`, `src/lib/__tests__/`).
* **Base de Datos:** Supabase (PostgreSQL con Row Level Security de lectura pública mediante `NEXT_PUBLIC_SUPABASE_ANON_KEY` y escritura restringida al servidor; incluye tablas `perfil_edad_anuies` y `costos_ocultos_carrera`).
* **Pipeline ETL:** Python 3 (`pandas`, `numpy`, `openpyxl`) en scripts desacoplados (`DataROI_ML_Pipeline/`):
  * `etl_fase6_satelites.py` → genera `DataROI_Satelites_Regional_Final.csv`, `DataROI_Satelites_Prepa.csv` y `DataROI_Costos_Ocultos_y_IA.csv`.
  * `etl_mercado_y_saturacion_definitivo.py` → genera `DataROI_Mercado_MacroRegional_Final.csv`, `DataROI_Benchmarks_Prepa.csv`, `DataROI_Edad_y_Embudo_ANUIES.csv` y `DataROI_Meta_Corte.json`.

---

## Instalación y Configuración Local

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Crear `.env.local` en `Next.js/dataroi-app/` (UTF-8 sin BOM):**
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_tu_publishable_o_anon_key
   SUPABASE_SERVICE_ROLE_KEY=sb_secret_tu_secret_key_de_servidor
   INGESTA_ADMIN_TOKEN=tu_clave_secreta_de_administrador
   ```
   * **Principio de mínimo privilegio:** `SUPABASE_SERVICE_ROLE_KEY` e `INGESTA_ADMIN_TOKEN` se usan exclusivamente dentro de `/api/ingesta`.
   * **Navegación de administrador:** `Subir Corte` se muestra en `npm run dev` y se oculta en producción salvo `NEXT_PUBLIC_MOSTRAR_NAV_ADMIN=true`.

3. **Verificación y arranque en producción:**
   ```bash
   npx tsc --noEmit
   npm test
   npm run lint
   npm run build
   npm run start
   ```

---

## Despliegue y SEO en Vercel

1. Configura las 4 variables anteriores en **Project Settings → Environment Variables**.
2. La compilación genera `robots.txt`, `sitemap.xml` dinámico, imagen OpenGraph (`/opengraph-image`) y metadatos dinámicos por ruta (`/carrera/[id]`, `/comparar`, `/descubrir`, `/laboratorio`, `/metodologia`).
3. Para publicar nuevos cortes ENOE/ANUIES tras entrenar con Python, accede directamente a `/actualizar` y publica los CSVs/JSON sin redesplegar.
