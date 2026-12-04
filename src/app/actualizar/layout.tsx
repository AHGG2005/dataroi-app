import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Subir Nuevo Corte ENOE/ANUIES | Administración',
  robots: {
    index: false,
    follow: false
  }
};

export default function ActualizarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
