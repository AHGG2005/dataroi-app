import { ImageResponse } from 'next/og';

export const alt = 'DataROI México | Retorno de Inversión y Empleabilidad Universitaria';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image() {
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
          <div style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.02em' }}>
            DataROI México
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ fontSize: '58px', fontWeight: 900, lineHeight: 1.08, letterSpacing: '-0.03em' }}>
            Auditoría Salarial y ROI Universitario en México
          </div>
          <div style={{ fontSize: '26px', color: '#cbd5e1', maxWidth: '980px' }}>
            66 carreras certificadas evaluadas en 6 pilares con microdatos ENOE INEGI y Anuario ANUIES.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '16px', fontSize: '20px', fontWeight: 700, color: '#93c5fd' }}>
          <span>Salarios Reales</span>
          <span>•</span>
          <span>Empleabilidad</span>
          <span>•</span>
          <span>VPN / TIR a 30 años</span>
          <span>•</span>
          <span>Blindaje ante IA</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
