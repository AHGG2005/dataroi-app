import { connection, NextRequest, NextResponse } from 'next/server';
import {
  padCve,
  obtenerMensajeError,
  type SateliteCulturaRow,
  type PrediccionRoiRow,
  type PerfilEdadAnuiesRow
} from '@/lib/dataroiEngine';
import {
  getSatelitesTodosCacheado,
  getPrediccionesRealesTodasCacheado,
  getPerfilEdadAnuiesTodosCacheado,
  getCostosOcultosTodosCacheado,
  getPilaresMediosPorRegSexoCacheado
} from '@/lib/dataroiServerData';

export async function GET(req: NextRequest) {
  await connection();
  try {
    const cvesRaw = req.nextUrl.searchParams.get('cves') || '';
    const listaCves = Array.from(
      new Set(
        cvesRaw
          .split(',')
          .map(s => s.trim())
          .filter(s => /^\d{1,6}$/.test(s))
          .map(s => padCve(s))
          .filter(c => c !== '000000' && c !== '999999')
      )
    ).slice(0, 3);

    const [todosSatelites, todasSeries, todosPerfilEdad, todosCostosOcultos, pilaresMediosPorRegSexo] = await Promise.all([
      getSatelitesTodosCacheado(),
      getPrediccionesRealesTodasCacheado(),
      getPerfilEdadAnuiesTodosCacheado(),
      getCostosOcultosTodosCacheado(),
      getPilaresMediosPorRegSexoCacheado()
    ]);

    const carreras: Record<string, {
      satelites: SateliteCulturaRow[];
      series: PrediccionRoiRow[];
      perfilEdadAnuies: PerfilEdadAnuiesRow[];
      costoOcultoResumen: {
        indice_carga_oculta: number;
        categoria_carga: string;
        total_estandar_min_mxn: number;
        total_estandar_max_mxn: number;
        total_supervivencia_min_mxn: number;
        total_supervivencia_max_mxn: number;
        tipo_exposicion_ia: string;
      } | null;
    }> = {};
    listaCves.forEach(cvePad => {
      const co = todosCostosOcultos.find(c => c.cve_carrera === cvePad) || null;
      carreras[cvePad] = {
        satelites: todosSatelites.filter(r => r.cve_carrera === cvePad),
        series: todasSeries.filter(r => r.cve_carrera === cvePad),
        perfilEdadAnuies: todosPerfilEdad.filter(r => r.cve_carrera === cvePad),
        costoOcultoResumen: co
          ? {
              indice_carga_oculta: co.indice_carga_oculta,
              categoria_carga: co.categoria_carga,
              total_estandar_min_mxn: co.total_estandar_min_mxn,
              total_estandar_max_mxn: co.total_estandar_max_mxn,
              total_supervivencia_min_mxn: co.total_supervivencia_min_mxn,
              total_supervivencia_max_mxn: co.total_supervivencia_max_mxn,
              tipo_exposicion_ia: co.tipo_exposicion_ia
            }
          : null
      };
    });

    return NextResponse.json(
      {
        carreras,
        pilaresMediosPorRegSexo
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
        }
      }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: obtenerMensajeError(err, 'Error cargando datos del comparador Versus.') },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
