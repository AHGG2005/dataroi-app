import "./globals.css";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import NavbarGlobal from "@/components/NavbarGlobal";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://dataroi-app.vercel.app'),
  title: {
    default: 'DataROI México | Salarios y Retorno de Carreras',
    template: '%s | DataROI México'
  },
  description:
    'Compara sueldos reales, formalidad, empleo, gastos ocultos y retorno de inversión de 66 licenciaturas en México con datos INEGI y ANUIES.',
  alternates: {
    canonical: '/'
  },
  openGraph: {
    type: 'website',
    locale: 'es_MX',
    siteName: 'DataROI México',
    title: 'DataROI México | Salarios y Retorno de Carreras',
    description:
      'Evalúa sueldos reales, retorno de inversión, formalidad INEGI, costos ocultos y riesgo ante IA en 66 carreras de México.'
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DataROI México | Salarios y Retorno de Carreras',
    description:
      'Salarios reales, retorno educativo y empleabilidad de carreras universitarias en México con datos INEGI y ANUIES.'
  }
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es-MX"
      className={`${geistSans.variable} ${geistMono.variable} antialiased h-full`}
    >
      <body className="min-h-screen bg-[#EEF2F6] bg-[radial-gradient(ellipse_80%_50%_at_50%_-15%,rgba(37,99,235,0.08),transparent)] text-slate-900 flex flex-col">
        <NavbarGlobal />
        <div className="flex-1">
          {children}
        </div>
      </body>
    </html>
  );
}