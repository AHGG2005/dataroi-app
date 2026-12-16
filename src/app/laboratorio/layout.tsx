import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Laboratorio de variables y brechas',
  description:
    'Explora tendencias, brechas salariales por género, STEM, costos ocultos y riesgo ante IA en las licenciaturas certificadas de México con datos INEGI y ANUIES.',
  alternates: {
    canonical: '/laboratorio'
  },
  openGraph: {
    title: 'Laboratorio de variables y brechas | DataROI México',
    description:
      'Cruce libre de variables INEGI y ANUIES por región, género, STEM y brechas salariales.',
    url: '/laboratorio',
    type: 'website',
    locale: 'es_MX',
    siteName: 'DataROI México',
    images: ['/opengraph-image']
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Laboratorio de variables y brechas | DataROI México',
    description:
      'Explora relaciones entre salarios, formalidad, STEM, costos ocultos y riesgo ante IA.',
    images: ['/opengraph-image']
  }
};

export default function LaboratorioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
