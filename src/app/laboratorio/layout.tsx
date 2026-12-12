import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Laboratorio de Variables Económicas y Brechas de Género',
  description:
    'Explora correlaciones OLS en vivo, brechas salariales por género, STEM y calidad laboral con microdatos auditados ENOE INEGI y ANUIES.',
  alternates: {
    canonical: '/laboratorio'
  },
  openGraph: {
    title: 'Laboratorio de Variables Económicas y Brechas de Género | DataROI México',
    description:
      'Cruce libre de variables ENOE INEGI y ANUIES por región, género, STEM y brechas salariales.',
    url: '/laboratorio',
    type: 'website',
    locale: 'es_MX',
    siteName: 'DataROI México',
    images: ['/opengraph-image']
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Laboratorio de Variables Económicas y Brechas de Género | DataROI México',
    description:
      'Explora relaciones entre salarios, formalidad, STEM, cargas ocultas y riesgo IA.',
    images: ['/opengraph-image']
  }
};

export default function LaboratorioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
