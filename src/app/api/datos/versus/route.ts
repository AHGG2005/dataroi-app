import { connection, NextRequest, NextResponse } from 'next/server';
import { padCve } from '@/lib/dataroiEngine';
import {
  getSatelitesTodosCacheado,
  getPrediccionesRealesTodasCacheado,
  getPercentilesSalarioPorRegSexoCacheado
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

    const [todosSatelites, todasSeries, percentilesPorRegSexo] = await Promise.all([
      getSatelitesTodosCacheado(),
      getPrediccionesRealesTodasCacheado(),
      getPercentilesSalarioPorRegSexoCacheado()
    ]);

    const carreras: Record<string, { satelites: any[]; series: any[] }> = {};
    listaCves.forEach(cvePad => {
      carreras[cvePad] = {
        satelites: todosSatelites.filter(r => r.cve_carrera === cvePad),
        series: todasSeries.filter(r => r.cve_carrera === cvePad)
      };
    });

    return NextResponse.json(
      {
        carreras,
        percentilesPorRegSexo
      },
      {
        headers: {
          'Cache-Control': 'no-store'
        }
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Error cargando datos del comparador Versus.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
