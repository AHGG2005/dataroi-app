import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  getCatalogoYMetaCacheado,
  getDirectorioNacionalCacheado
} from '@/lib/dataroiServerData';
import {
  DATAROI_VERSION_ACTUAL,
  PREPA_FALLBACK_EMERGENCIA,
  ANIO_ESTUDIO_COSTOS,
  FECHA_REVISION_IA,
  META_PIPELINE_FALLBACK
} from '@/lib/dataroiEngine';
import { PILARES_DATAROI_DEF } from '@/lib/excelReportGenerator';
import {
  ArrowLeft,
  BookOpen,
  Scale,
  BarChart3,
  ShieldCheck,
  Wallet,
  Cpu,
  AlertCircle
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'Metodología y fuentes oficiales',
  description:
    'Cómo calculamos sueldos reales, mediana P50, formalidad INEGI, prestaciones en asalariados, saturación ANUIES, retorno a 30 años, costos ocultos y riesgo frente a la IA en México.',
  alternates: {
    canonical: '/metodologia'
  },
  openGraph: {
    title: 'Metodología y fuentes oficiales | DataROI México',
    description:
      'Reglas de muestra, ajuste por inflación, comparación abierta con IMCO y STPS, formalidad INEGI frente a prestaciones patronales y límites de los datos.',
    url: '/metodologia',
    type: 'website',
    locale: 'es_MX',
    siteName: 'DataROI México',
    images: ['/opengraph-image']
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Metodología y fuentes oficiales | DataROI México',
    description:
      'Explicación abierta de fuentes INEGI y ANUIES, cálculo de salarios, retorno de inversión a 30 años y límites conocidos en DataROI México.',
    images: ['/opengraph-image']
  }
};

const SECCIONES_INDICE = [
  { id: 'fuentes-universo', label: '1. Fuentes y universo' },
  { id: 'salarios-imco', label: '2. Salarios, P50 e IMCO' },
  { id: 'estabilidad-muestra', label: '3. Estabilidad regional' },
  { id: 'formalidad-score', label: '4. Formalidad y calificación' },
  { id: 'roi-costos', label: '5. ROI a 30 años y gastos' },
  { id: 'riesgo-ia', label: '6. Riesgo frente a la IA' },
  { id: 'limites', label: '7. Límites conocidos' }
] as const;

const formatoMoneda = (val: number, decimales = 0) =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales
  }).format(val || 0);

async function MetodologiaContenido() {
  const [dirData, catMeta] = await Promise.all([
    getDirectorioNacionalCacheado(),
    getCatalogoYMetaCacheado()
  ]);

  const { metaPipeline } = catMeta;
  const etiquetaCorte = metaPipeline.etiqueta_corte || dirData.etiquetaCorte || META_PIPELINE_FALLBACK.etiqueta_corte;
  const versionActual = metaPipeline.version || dirData.versionMetodologica || DATAROI_VERSION_ACTUAL;
  const totalCarreras = dirData.directorio.length;
  const inpcBase = metaPipeline.inpc_base != null ? metaPipeline.inpc_base.toFixed(4) : String((META_PIPELINE_FALLBACK.inpc_base ?? 145.5687).toFixed(4));
  const canastaUrbana = metaPipeline.canasta_completa_urbana ?? META_PIPELINE_FALLBACK.canasta_completa_urbana ?? 4913.69;
  const sueldoPrepa = dirData.sueldoPrepaNacional || PREPA_FALLBACK_EMERGENCIA.sueldo_prepa[0];

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="bg-slate-950 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver al catálogo nacional</span>
          </Link>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30">
            DataROI {versionActual} · Corte {etiquetaCorte}
          </span>
        </div>

        <div className="space-y-2.5">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2.5">
            <BookOpen className="w-7 h-7 text-blue-400 shrink-0" aria-hidden="true" />
            <span>Metodología y fuentes oficiales</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
            Aquí explicamos con cuentas claras de dónde salen los datos de DataROI México, cómo comparamos sueldos de años distintos, por qué nuestras cifras salariales son más conservadoras que las de otras plataformas y dónde están los límites reales de la encuesta.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3.5">
            <span className="text-[11px] font-bold text-slate-400 block">Corte vigente</span>
            <strong className="text-lg font-black text-white block mt-0.5">{etiquetaCorte}</strong>
            <span className="text-[11px] text-slate-400">Serie {dirData.rangoTexto}</span>
          </div>
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3.5">
            <span className="text-[11px] font-bold text-slate-400 block">Carreras certificadas</span>
            <strong className="text-lg font-black text-emerald-300 block mt-0.5">{totalCarreras}</strong>
            <span className="text-[11px] text-slate-400">Catálogo oficial CMPE</span>
          </div>
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3.5">
            <span className="text-[11px] font-bold text-slate-400 block">Base de precios (INPC)</span>
            <strong className="text-lg font-black text-white block mt-0.5">{inpcBase}</strong>
            <span className="text-[11px] text-slate-400">Pesos de {etiquetaCorte}</span>
          </div>
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3.5">
            <span className="text-[11px] font-bold text-slate-400 block">Canasta urbana INEGI</span>
            <strong className="text-lg font-black text-sky-300 block mt-0.5">{formatoMoneda(canastaUrbana, 2)}</strong>
            <span className="text-[11px] text-slate-400">Prepa base: {formatoMoneda(sueldoPrepa)}/mes</span>
          </div>
        </div>
      </div>

      <nav
        aria-label="Secciones de metodología"
        className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-1.5 shadow-xs"
      >
        <div className="flex flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap">
          {SECCIONES_INDICE.map(sec => (
            <a
              key={sec.id}
              href={`#${sec.id}`}
              className="shrink-0 px-3 py-1.5 min-h-[36px] inline-flex items-center rounded-xl text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              {sec.label}
            </a>
          ))}
        </div>
      </nav>

      <section id="fuentes-universo" className="scroll-mt-24 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs space-y-3">
        <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
          <Scale className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
          <span>1. Fuentes oficiales y a quién medimos</span>
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          Los indicadores laborales de DataROI México se calculan directo sobre los microdatos de la Encuesta Nacional de Ocupación y Empleo (ENOE) del INEGI. Para comparar licenciaturas en igualdad de condiciones, incluimos únicamente a personas de 20 años o más con carrera universitaria terminada, que ya concluyeron sus estudios y no están cursando otra carrera al momento de la encuesta.
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          En los promedios salariales filtramos jornadas regulares de al menos 24 horas por semana e ingresos laborales declarados desde $2,500 pesos constantes al mes, para evitar que trabajos esporádicos de fin de semana o capturas inválidas distorsionen el sueldo de una carrera. Cada peso de años pasados se actualiza con el Índice Nacional de Precios al Consumidor (INPC = {inpcBase}) y se traduce a poder de compra real con la Línea de Pobreza por Ingresos urbana vigente del INEGI ({formatoMoneda(canastaUrbana, 2)} al mes en {etiquetaCorte}).
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          Para medir la competencia universitaria cruzamos la ENOE con los Anuarios Estadísticos recientes de Educación Superior de la ANUIES, agrupados con la Clasificación Mexicana de Planes de Estudio (CMPE). De ahí salen las solicitudes, lugares ofertados, nuevo ingreso, egresados, titulados y proporción de matrícula en escuelas públicas por región y sexo (con el filtro de estabilidad muestral en carreras con 3,000 o más personas activas y al menos tres años en la serie, y recordando que los lugares ofertados de ANUIES corresponden al total mixto de cada carrera y región, sin desglose por sexo).
        </p>
      </section>

      <section id="salarios-imco" className="scroll-mt-24 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs space-y-4">
        <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
          <span>2. Salarios reales, mediana (P50) y comparación con IMCO y STPS</span>
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          Si comparas nuestras cifras con las de IMCO Compara Carreras, verás que los sueldos en DataROI suelen ser entre 17% y 31% más bajos. Esta diferencia viene de cuatro decisiones metodológicas explícitas que mantienen nuestros resultados cerca del Observatorio Laboral de la STPS:
        </p>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-800">
                <th className="p-3 font-black">Criterio</th>
                <th className="p-3 font-black">DataROI México</th>
                <th className="p-3 font-black">IMCO Compara Carreras</th>
                <th className="p-3 font-black">STPS Observatorio Laboral</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="p-3 font-bold text-slate-900">Grado incluido</td>
                <td className="p-3">Licenciatura pura, sin posgrados</td>
                <td className="p-3">Licenciatura + posgrados en el titular</td>
                <td className="p-3">Licenciatura</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-900">Ajuste externo ENIGH</td>
                <td className="p-3">Ninguno, ENOE directa</td>
                <td className="p-3">Aplica factor ENIGH (+12% a +24%)</td>
                <td className="p-3">Ninguno, ENOE directa</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-900">Control de valores extremos</td>
                <td className="p-3">Acote en percentiles 3 y 97 por carrera</td>
                <td className="p-3">Media + 2 desviaciones estándar</td>
                <td className="p-3">Media ponderada por carrera</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-slate-900">Jornada laboral mínima</td>
                <td className="p-3">Desde 24 horas semanales</td>
                <td className="p-3">Desde 30 horas semanales</td>
                <td className="p-3">Ocupados remunerados</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">
          Además del promedio consolidado de los dos años más recientes ({dirData.cierreTexto}), en cada ficha publicamos la mediana salarial (P50) y el rango medio (P25 a P75). Cuando unos pocos profesionistas ganan sueldos muy altos (como ocurre en Derecho, Medicina o Software), el promedio sube bastante mientras la mediana muestra con más fidelidad lo que gana alguien justo a la mitad de la tabla. El rango P25 a P75 encierra a la mitad central de los egresados ocupados.
        </p>
      </section>

      <section id="estabilidad-muestra" className="scroll-mt-24 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs space-y-3">
        <h2 className="text-lg sm:text-xl font-black text-slate-900">
          3. Estabilidad estadística en regiones y muestras chicas
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          La ENOE usa factores de expansión que pueden dar demasiado peso a unas pocas entrevistas. Para evitar saltos artificiales, acotamos esos factores en 2.8 veces la mediana de cada grupo y exigimos dos candados basados en el tamaño efectivo de muestra (Kish): a nivel nacional solo certificamos carreras con al menos 180 encuestados reales y Kish de 80 o más, y en cada región o perfil por sexo exigimos al menos 30 encuestados (25 por sexo) y Kish mínimo de 18.
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          Cuando una celda regional tiene pocos entrevistados en un año, nuestro pipeline en Python aplica un ajuste de credibilidad (Bühlmann) de una sola pasada hacia la trayectoria nacional ajustada por el nivel salarial de esa región. El navegador muestra directamente esas cifras ya estabilizadas, sin volver a suavizarlas. Para los cuartiles P25, P50 y P75 exigimos al menos 25 registros salariales en la ventana reciente ({dirData.cierreTexto}) y, si no alcanzan, ampliamos la consulta a la serie completa en pesos constantes de {etiquetaCorte}. Si aun así hay menos de 25 casos, dejamos el dato vacío.
        </p>
      </section>

      <section id="formalidad-score" className="scroll-mt-24 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs space-y-4">
        <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
          <span>4. Formalidad oficial, prestaciones y calificación DataROI</span>
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          En las encuestas del INEGI conviene separar dos mediciones que muchas veces se confunden. La Formalidad oficial INEGI evalúa a todas las personas ocupadas e incluye tanto a quienes trabajan por nómina con seguridad social como a médicos, odontólogos, arquitectos o abogados que ejercen por su cuenta con registro fiscal formal.
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          En cambio, las seis prestaciones patronales (contrato escrito, aguinaldo, AFORE, licencia parental, sindicato y seguro de gastos médicos mayores) y el indicador de empleo estable solo aplican para trabajadores asalariados (subordinados). Medirlas únicamente sobre asalariados evita castigar artificialmente a carreras con mucha práctica independiente, manteniendo una comparación exacta frente a quienes tienen solo preparatoria bajo el mismo criterio. Además, en las celdas regionales donde el contrato y el AFORE entre asalariados rebasan el techo general de formalidad INEGI, acotamos el empleo estable a esa formalidad oficial (mínimo entre ambos valores) para no sobrestimar la estabilidad en carreras con alta informalidad independiente.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PILARES_DATAROI_DEF.map(p => (
            <div key={p.key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-xs font-black text-slate-900">{p.label}</strong>
                <span className="text-xs font-black px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                  {p.pesoPct}%
                </span>
              </div>
              <p className="text-[11.5px] text-slate-600 mt-1.5 leading-snug">
                {p.key === 'retornoSalarial' && 'Diferencia porcentual del salario frente a solo preparatoria.'}
                {p.key === 'empleabilidad' && 'Combina bajo desempleo abierto (55%) y baja saturación ANUIES (45%).'}
                {p.key === 'calidadOIT' && 'Contrato escrito y AFORE entre asalariados sin pluriempleo (normalizado a escala 85).'}
                {p.key === 'meritocracia' && 'Menor peso de contactos familiares, origen socioeconómico y ascenso real.'}
                {p.key === 'blindajeFuturo' && 'Menor exposición a automatización por IA (65%) y tendencia salarial real (35%).'}
                {p.key === 'estabilidadVida' && 'Un solo empleo, arraigo en la entidad y formalidad oficial INEGI.'}
              </p>
            </div>
          ))}
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Con los seis pilares construimos la Calificación Integral DataROI de 0 a 100 puntos: Grado A de 70 a 100 (Sobresaliente: alta calidad y retorno), Grado B de 56 a 69 (Viable: balance competitivo o mixto) y Grado C menor a 56 (En Riesgo: precaución, alta competencia o retorno ajustado). En el cálculo de saturación de egresados usamos una tasa de reemplazo generacional de 3.0% anual más la variación observada de cada rama profesional.
        </p>
      </section>

      <section id="roi-costos" className="scroll-mt-24 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs space-y-3">
        <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
          <Wallet className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
          <span>5. Simulador de retorno (ROI) a 30 años y costos ocultos</span>
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          Nuestro simulador compara el costo total de estudiar la carrera (colegiatura mensual, semestres estándar de la licenciatura, titulación y gastos operativos en equipo y materiales) junto con los sueldos de preparatoria que dejas de percibir mientras estudias, ajustados si trabajas medio tiempo o tiempo completo.
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          Para proyectar los 30 años posteriores al egreso usamos los salarios reales por etapa de cada carrera en la ENOE: años 1 a 5 con el ingreso de recién egresados (22 a 29 años) frente a preparatoria joven, años 6 a 15 con el sueldo consolidado (30 a 40 años) y años 16 a 30 con el sueldo senior (41 años o más) frente a preparatoria de 30 años o más, descontando el riesgo de desempleo y el costo del dinero en el tiempo frente a una referencia real (CETES).
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          Además incorporamos una estimación empírica de precios vigentes en México en {ANIO_ESTUDIO_COSTOS} para equipo, software, instrumental, uniformes y prácticas obligatorias bajo dos rutas: Estándar (equipo nuevo y compras regulares) y Modo supervivencia (equipo reacondicionado, software libre, préstamos escolares y compras en grupo). En carreras que agrupan varias especialidades con gastos muy dispares, el simulador usa el gasto de la ruta más común sin ocultar el rango completo, y en campos clínicos o aeronáuticos el techo máximo contempla pagos fuertes en bloque hacia el cierre de la carrera.
        </p>
      </section>

      <section id="riesgo-ia" className="scroll-mt-24 bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs space-y-3">
        <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
          <Cpu className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
          <span>6. Riesgo frente a la IA en México</span>
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          El índice de exposición frente a la inteligencia artificial va de 0 a 100 (a mayor puntaje, mayor riesgo de desplazamiento en tareas repetitivas o de entrada). En lugar de copiar calificaciones pensadas para Estados Unidos, evaluamos de manera conjunta siete factores concretos del mercado mexicano (requisito legal de cédula o firma profesional, sindicalización e informalidad, brecha de infraestructura regional, fiscalización digital del SAT, costo de licencias frente a salarios junior, peso de pequeñas empresas y estructura demográfica), ponderando cómo cada fricción frena o acelera la adopción real en talleres, despachos, hospitales y oficinas del país.
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          Esta revisión tecnológica y normativa se actualiza de manera independiente al calendario trimestral de la ENOE. La evaluación vigente incorpora cambios regulatorios y de adopción tecnológica documentados hasta {FECHA_REVISION_IA}, por lo que algunas justificaciones citan disposiciones publicadas en fechas posteriores al cierre estadístico {etiquetaCorte}.
        </p>
      </section>

      <section id="limites" className="scroll-mt-24 bg-slate-50 rounded-2xl p-6 border border-slate-200 space-y-3">
        <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
          <span>7. Límites conocidos de los datos</span>
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          Ninguna base pública responde todas las preguntas. La ENOE depende de ingresos autodeclarados y presenta subdeclaración conocida en los niveles salariales más altos, por lo que conviene leer los sueldos como una referencia sólida entre carreras y no como un tope individual.
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          Por otro lado, los Anuarios de ANUIES reportan cortes anuales transversales de quienes ingresan, egresan o se titulan en un mismo ciclo escolar, no el seguimiento longitudinal de una sola generación, de modo que en regiones concretas las titulaciones de rezagados pueden acercar la tasa de titulación al 100%. Además, el simulador financiero supone que concluyes la carrera (sin descontar riesgo de abandono escolar) y los resultados cubren cinco macrorregiones económicas, sin distinguir entre ciudades ni entre planteles universitarios específicos.
        </p>
      </section>
    </div>
  );
}

export default function MetodologiaPage() {
  return (
    <main className="font-sans">
      <Suspense
        fallback={
          <div className="min-h-[70vh] flex flex-col items-center justify-center p-6">
            <div className="w-9 h-9 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-slate-600 text-sm font-medium">Cargando metodología y fuentes oficiales…</p>
          </div>
        }
      >
        <MetodologiaContenido />
      </Suspense>
    </main>
  );
}
