import { connection, NextRequest, NextResponse } from 'next/server';
import { padCve, obtenerMensajeError } from '@/lib/dataroiEngine';
import { getVersusDatosIniciales } from '@/lib/dataroiServerData';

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

    const payload = await getVersusDatosIniciales(listaCves);

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
      }
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: obtenerMensajeError(err, 'Error cargando datos del comparador Versus.') },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
