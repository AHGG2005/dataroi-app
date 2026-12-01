import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Laboratorio de Variables Económicas y Brechas de Género',
  description:
    'Explora correlaciones OLS en vivo, brechas salariales por género, STEM y calidad laboral con microdatos auditados ENOE INEGI y ANUIES.',
  alternates: {
    canonical: '/laboratorio'
  }
};

export default function LaboratorioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
