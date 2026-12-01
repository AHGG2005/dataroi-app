# DataROI México

Plataforma web de auditoría salarial, empleabilidad, calidad laboral y retorno de inversión (ROI) universitario en México, construida con microdatos oficiales de la **ENOE (INEGI)**, el **INPC (INEGI)** y los **Anuarios Estadísticos de ANUIES**.

El sistema opera bajo una arquitectura **100% dinámica y sin valores congelados**: las series temporales, ventanas de análisis, benchmarks y satélites de Preparatoria, medias regionales, escalas gráficas, conteo de licenciaturas certificadas y reportes exportables se recalculan desde **Supabase (PostgreSQL)** con caché estricto de servidor (`src/lib/dataroiServerData.ts` + `'use cache'`) y pueden actualizarse en tiempo real desde `/actualizar` sin modificar código ni redesplegar.

---

## Arquitectura y Módulos (`v1.0.1`)

| Ruta | Módulo | Descripción |
| :--- | :--- | :--- |
| `/` | **Catálogo Nacional** | Directorio interactivo SSR de las licenciaturas que superan el umbral estadístico nacional, con búsqueda ciudadana (sin acentos y con sinónimos cotidianos en México), filtros STEM / Blindaje IA (`riesgo <= 40%`), ordenamiento multicriterio y Score DataROI (0–100). |
| `/descubrir` | **Descubridor y Ranking Regional** | Mapa cartográfico de las 5 macro-regiones económicas de México, selector de perspectiva de género (`Total`, `Mujeres`, `Hombres`), guía inicial persistente (`dataroi_wizard_visto_v1`) y dos modos: **Calificación Integral DataROI (0–100)** y **Afinidad Personal (% Match)** con hasta 5 prioridades jerarquizadas. |
| `/carrera/[id]` | **Auditoría Ejecutiva Individual (SSR + PPR)** | Renderizado SSR con metadatos OpenGraph/Canonical dinámicos y `HTTP 404` real para claves inválidas. Incluye índice pegajoso de 4 secciones / pestañas móviles, Simulador ROI (Bolsillo + Costo de Oportunidad Mincer + análisis VPN/TIR a 30 años vs. CETES), Evolución Salarial Real con banda diferencial y marca de corte parcial, Lollipop horizontal de 6 Pilares, Termómetros Regionales, Empleo Estable con Prestaciones vs. Solo Preparatoria, Distribución de Empleadores proporcional 100%, Escalera de Prestaciones y Rieles Divergentes de Barreras. |
| `/comparar` | **Comparador Ejecutivo Cara a Cara (*Versus*)** | Ruta dedicada (sincronizada con `?cves=`, `?region=`, `?genero=` y `localStorage`) para contrastar 2 o 3 carreras lado a lado mediante gráfica Lollipop lineal con paleta accesible para daltonismo (`#2563EB` círculo, `#BE185D` cuadrado, `#C2410C` diamante), comparativa salarial en 5 macro-regiones, matriz de liderazgo y exportación a **PDF vectorial nativo**, **Excel (`.xlsx`)** y **CSV**. |
| `/laboratorio` | **Laboratorio de Datos Crudos** | Estación bivariada de cruce libre sobre 24 variables puras agrupadas en 3 categorías con regresión OLS (Pearson $r$, $R^2$ y pendiente), Radar de Correlaciones sin pares tautológicos, aviso de falacia ecológica, Censo Demográfico reactivo y tabla univariada con percentiles (`P10`, `P50`, `P90`) y búsqueda por sinónimos. |
| `/actualizar` + `/api/ingesta` | **Ingesta en Tiempo Real por Lotes** | Módulo privado (`noindex`, oculto en la navegación de producción salvo `NEXT_PUBLIC_MOSTRAR_NAV_ADMIN=true`), protegido por `INGESTA_ADMIN_TOKEN`. Divide los CSVs en lotes `<350 KB`, ejecuta *Dry-Run*, realiza `UPSERT` en Supabase vía `SUPABASE_SERVICE_ROLE_KEY` e invalida de inmediato la etiqueta `'dataroi-datos'` (`revalidateTag(..., { expire: 0 })`). |
| `/api/datos/*` y `/api/health` | **Endpoints Cacheados y Keep-Alive** | Endpoints públicos de solo lectura (`navbar`, `carrera/[id]`, `laboratorio`, `versus`) respaldados por `NEXT_PUBLIC_SUPABASE_ANON_KEY`, caché de servidor `'use cache'` (`cacheLife('days')`) y `Cache-Control: s-maxage=300, stale-while-revalidate=3600`. `/api/health` responde `no-store` para monitoreo y el workflow `.github/workflows/supabase-keepalive.yml` evita hibernación del proyecto Supabase. |

---

## Fuentes Oficiales y Metodología Estadística

### 1. Fuentes de Datos
* **ENOE — Sociodemográfico (`SDEM`, trimestral):** ingresos laborales, población económicamente activa (PEA, `clase1 = 1`), ocupación (`clase2 = 1`), desempleo abierto (`clase2 = 2`) y horas trabajadas (`hrsocup >= 24`, edad `>= 20`).
* **ENOE — Cuestionario Ampliado (`COE1` + `COE2`, anual T1):** prestaciones de ley (contrato escrito, aguinaldo, AFORE, Seguro Médico Privado SGMM, sindicato, protección parental), ecosistema empleador (`ambito2`), nepotismo, desarraigo, pluriempleo, **Trabajo desde casa 100% ENOE puro** (medición observada en domicilio, sin imputaciones sintéticas), estrato socioeconómico (`est`) y doble jornada doméstica.
* **INPC (INEGI):** deflación de todas las series históricas a **pesos constantes del último corte cargado**.
* **Anuarios Estadísticos ANUIES (anual):** egresados de licenciatura mapeados a claves CMPE para el cálculo del índice de saturación estructural.
* **Exposición a Automatización IA:** indicador estimado por campo CMPE integrado en el pipeline de satélites (`riesgo <= 40%` = umbral de blindaje favorable).

### 2. Rigor Muestral y Estabilización Actuarial
* **Certificación de celdas:** una licenciatura entra al catálogo nacional únicamente si alcanza `n_encuestados_reales >= 180` y tamaño efectivo nacional **Kish $\ge 80.0$**; las celdas regionales y por género exigen `n >= 30` (Total) o `n >= 25` (Hombres/Mujeres) con **Kish $\ge 18.0$**.
* **Control de atípicos:** winsorización de factores de expansión (`2.8 × mediana`) y recorte salarial `p03–p97` por carrera/región.
* **Credibilidad de Bühlmann (pasada única):** aplicada exclusivamente en el ETL de Python utilizando paridad regional calculada dinámicamente sobre los últimos 2 años observados. El motor frontend (`src/lib/dataroiEngine.ts`) consume los montos consolidados sin aplicar doble encogimiento.
* **Contraste exacto Licenciatura vs. Solo Preparatoria:** `satelites_prepa` y `benchmarks_prepa` procesan población con bachillerato (`cs_p13_1 = 4`, `eda >= 20`) bajo exactamente las mismas fórmulas de jornada estándar, **Formalidad Contractual Compuesta** (`0.45 Contrato + 0.30 Aguinaldo + 0.25 AFORE`, distinta de la TIL1 oficial del INEGI), **Empleo Estable con Prestaciones** (`(0.70 · min(Contrato, AFORE) + 0.30 · Contrato) · (1 - Pluriempleo / 200)`) y desempleo abierto.
* **Índice de Saturación ANUIES:** relación estructural entre egresados anuales promedio de ANUIES y vacantes anuales estimadas en ENOE (reemplazo generacional del 5% + expansión observada de la PEA), acotado a `[22%, 320%]`.
* **Score DataROI Universal (0–100):** índice unificado de 6 pilares (`PILARES_DATAROI_DEF`) — Retorno Salarial (25%), Empleabilidad (20%), Empleo Estable con Prestaciones (20%), Meritocracia (15%), Blindaje IA y Futuro (10%) y Estabilidad de Vida (10%) — clasificado en **Grado A (70–100)**, **Grado B (56–69)** y **Grado C (<56)**.

---

## Stack Tecnológico

* **Frontend & API:** Next.js `16.4.6` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, TypeScript `5`, Tailwind CSS `v4`.
* **Visualización y Exportación:** Recharts `3.10.1`, gráficos lineales Lollipop y barras proporcionales accesibles, Lucide React, generador **PDF 1.4 vectorial nativo** (`src/lib/pdfReportGenerator.ts`) y generador **Excel `.xlsx` / CSV** nativo (`src/lib/excelReportGenerator.ts`).
* **Base de Datos:** Supabase (PostgreSQL con Row Level Security de lectura pública mediante `NEXT_PUBLIC_SUPABASE_ANON_KEY` y escritura restringida al servidor).
* **Pipeline ETL:** Python 3 (`pandas`, `numpy`, `openpyxl`) en dos scripts desacoplados (`DataROI_ML_Pipeline/`):
  * `etl_fase6_satelites.py` → genera `DataROI_Satelites_Regional_Final.csv` y `DataROI_Satelites_Prepa.csv`.
  * `etl_mercado_y_saturacion_definitivo.py` → genera `DataROI_Mercado_MacroRegional_Final.csv`, `DataROI_Benchmarks_Prepa.csv` y `DataROI_Meta_Corte.json`.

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
   npm run build
   npm run start
   ```

---

## Despliegue y SEO en Vercel

1. Configura las 4 variables anteriores en **Project Settings → Environment Variables**.
2. La compilación genera `robots.txt`, `sitemap.xml` dinámico, imagen OpenGraph (`/opengraph-image`) y metadatos dinámicos por ruta (`/carrera/[id]`, `/comparar`, `/descubrir`, `/laboratorio`).
3. Para publicar nuevos cortes ENOE/ANUIES tras entrenar con Python, accede directamente a `/actualizar` y publica los CSVs/JSON sin redesplegar.
