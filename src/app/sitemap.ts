import type { MetadataRoute } from 'next';
import { getDirectorioNacionalCacheado } from '@/lib/dataroiServerData';
import { META_PIPELINE_FALLBACK, padCve } from '@/lib/dataroiEngine';

const BASE_URL = 'https://dataroi-app.vercel.app';

function fechaCorteDeterministica(etiquetaCorte?: string): string {
  const m = String(etiquetaCorte || '').match(/(\d{4})/);
  const anio = m ? m[1] : String(META_PIPELINE_FALLBACK.ultimo_anio);
  const qMatch = String(etiquetaCorte || '').match(/Q([1-4])/i);
  const q = qMatch ? Number(qMatch[1]) : META_PIPELINE_FALLBACK.ultimo_trimestre;
  const finTrimestre: Record<number, string> = {
    1: '03-31',
    2: '06-30',
    3: '09-30',
    4: '12-31'
  };
  return `${anio}-${finTrimestre[q] || '09-30'}`;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await getDirectorioNacionalCacheado();
  const lastModified = fechaCorteDeterministica(data.etiquetaCorte);

  const rutasEstaticas: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, lastModified, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE_URL}/descubrir`, lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/comparar`, lastModified, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${BASE_URL}/laboratorio`, lastModified, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/metodologia`, lastModified, changeFrequency: 'monthly', priority: 0.7 }
  ];

  const rutasCarreras: MetadataRoute.Sitemap = data.directorio.map(c => ({
    url: `${BASE_URL}/carrera/${padCve(c.cve_carrera)}`,
    lastModified,
    changeFrequency: 'monthly' as const,
    priority: 0.75
  }));

  return [...rutasEstaticas, ...rutasCarreras];
}
