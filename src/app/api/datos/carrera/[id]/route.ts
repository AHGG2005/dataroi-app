import { connection, NextRequest, NextResponse } from 'next/server';
import { padCve, obtenerMensajeError } from '@/lib/dataroiEngine';
import { getCarreraDetalleCacheado } from '@/lib/dataroiServerData';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  try {
    const { id } = await context.params;
    const rawLimpio = String(id || '').trim();
    if (!rawLimpio || !/^\d{1,6}$/.test(rawLimpio)) {
      return NextResponse.json(
        { error: 'Identificador de carrera inválido.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const cvePad = padCve(rawLimpio);
    const payload = await getCarreraDetalleCacheado(cvePad);
    if (!payload) {
      return NextResponse.json(
        { error: 'Carrera no encontrada.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
      }
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: obtenerMensajeError(err, 'Error cargando perfil de carrera.') },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
