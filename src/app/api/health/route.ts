import { connection, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { obtenerMensajeError } from '@/lib/dataroiEngine';

/**
 * Keep-alive ligero para evitar pausa de 7 días en Supabase Free Tier.
 * Usa exclusivamente NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY (mínimo privilegio).
 */
export async function GET() {
  await connection();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return NextResponse.json(
      { ok: false, status: 'error', error: 'Variables de Supabase no configuradas.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const { data, error } = await supabase
      .from('meta_pipeline')
      .select('id, etiqueta_corte')
      .limit(1);

    if (error) {
      return NextResponse.json(
        { ok: false, status: 'error', error: error.message },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        status: 'alive',
        corte: data?.[0]?.etiqueta_corte ?? null,
        timestamp: new Date().toISOString()
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, status: 'error', error: obtenerMensajeError(err, 'Error de conexión con Supabase.') },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
