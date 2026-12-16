import { ImageResponse } from 'next/og';
import { getDirectorioNacionalCacheado } from '@/lib/dataroiServerData';

export const alt = 'DataROI México | Retorno de inversión y empleabilidad universitaria';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image() {
  let textoCarreras = 'Las licenciaturas certificadas evaluadas en 6 pilares con microdatos ENOE del INEGI y Anuario ANUIES.';
  try {
    const dir = await getDirectorioNacionalCacheado();
    const total = dir?.directorio?.length ?? 0;
    if (total > 0) {
      textoCarreras = `${total} licenciaturas certificadas evaluadas en 6 pilares con microdatos ENOE del INEGI y Anuario ANUIES.`;
    }
  } catch {
    // Respaldo atemporal si no hay red durante el build
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #1d4ed8 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '14px',
              background: '#3b82f6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '26px',
              fontWeight: 900
            }}
          >
            DR
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800 }}>
            DataROI México
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ fontSize: '56px', fontWeight: 900, lineHeight: 1.1 }}>
            Salarios reales y retorno universitario en México
          </div>
          <div style={{ fontSize: '26px', color: '#cbd5e1', maxWidth: '980px', lineHeight: 1.35 }}>
            {textoCarreras}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '20px', fontWeight: 700, color: '#93c5fd' }}>
          <span>Salarios reales</span>
          <span>•</span>
          <span>Empleabilidad</span>
          <span>•</span>
          <span>VPN / TIR a 30 años</span>
          <span>•</span>
          <span>Protección frente a IA</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
