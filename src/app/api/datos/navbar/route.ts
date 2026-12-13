import { connection, NextResponse } from 'next/server';
import { obtenerMensajeError } from '@/lib/dataroiEngine';
import { getNavbarResumenCacheado } from '@/lib/dataroiServerData';

export async function GET() {
  await connection();
  try {
    const payload = await getNavbarResumenCacheado();
    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
      }
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: obtenerMensajeError(err, 'Error consultando resumen de navegación.') },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
