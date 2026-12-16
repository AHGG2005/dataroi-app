import "./globals.css";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import NavbarGlobal, { NavbarGlobalFallback } from "@/components/NavbarGlobal";
import { getCatalogoYMetaCacheado } from "@/lib/dataroiServerData";
import { construirVersionCorte } from "@/lib/dataroiEngine";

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
    default: 'DataROI México | Salarios y retorno de carreras',
    template: '%s | DataROI México'
  },
  description:
    'Compara sueldos reales, formalidad, empleo, gastos ocultos y retorno de inversión de las licenciaturas certificadas de México con datos INEGI y ANUIES.',
  alternates: {
    canonical: '/'
  },
  openGraph: {
    type: 'website',
    locale: 'es_MX',
    siteName: 'DataROI México',
    title: 'DataROI México | Salarios y retorno de carreras',
    description:
      'Evalúa sueldos reales, retorno de inversión, formalidad INEGI, costos ocultos y riesgo frente a IA en las licenciaturas certificadas de México.'
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DataROI México | Salarios y retorno de carreras',
    description:
      'Salarios reales, retorno educativo y empleabilidad de carreras universitarias en México con datos INEGI y ANUIES.'
  }
};

async function NavbarConCorte() {
  const { metaPipeline } = await getCatalogoYMetaCacheado();
  return (
    <NavbarGlobal
      versionCorte={construirVersionCorte(metaPipeline)}
      etiquetaCorteInicial={metaPipeline.etiqueta_corte}
    />
  );
}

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
        <a
          href="#contenido-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-slate-950 focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
        >
          Saltar al contenido principal
        </a>
        <Suspense fallback={<NavbarGlobalFallback />}>
          <NavbarConCorte />
        </Suspense>
        <div id="contenido-principal" className="flex-1">
          {children}
        </div>
      </body>
    </html>
  );
}
