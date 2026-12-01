import { connection, NextResponse } from 'next/server';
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
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Error consultando resumen de navegación.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
