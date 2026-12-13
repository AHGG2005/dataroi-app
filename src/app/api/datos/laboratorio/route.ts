import { connection, NextRequest, NextResponse } from 'next/server';
import { normalizarRegion, obtenerMensajeError, type CodigoGenero } from '@/lib/dataroiEngine';
import { getLaboratorioDatasetCacheado } from '@/lib/dataroiServerData';

export async function GET(req: NextRequest) {
  await connection();
  try {
    const regionParam = req.nextUrl.searchParams.get('region') || 'nacional';
    const sexoParam = Number(req.nextUrl.searchParams.get('sexo') ?? 0);

    const region = normalizarRegion(regionParam);
    const sexo: CodigoGenero = [0, 1, 2].includes(sexoParam) ? (sexoParam as CodigoGenero) : 0;

    const payload = await getLaboratorioDatasetCacheado(region, sexo);
    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
      }
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: obtenerMensajeError(err, 'Error cargando dataset del laboratorio.') },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
