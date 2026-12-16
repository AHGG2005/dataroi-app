import { Suspense } from 'react';
import LaboratorioClient from '@/components/LaboratorioClient';
import { getLaboratorioDatasetCacheado } from '@/lib/dataroiServerData';
import { construirVersionCorte } from '@/lib/dataroiEngine';

async function LaboratorioCargador() {
  const initialData = await getLaboratorioDatasetCacheado('nacional', 0);
  const versionCorte = construirVersionCorte(initialData.metaPipeline);
  return <LaboratorioClient initialData={initialData} versionCorte={versionCorte} />;
}

export default function LaboratorioPage() {
  return (
    <main className="font-sans">
      <Suspense
        fallback={
          <div className="min-h-[80vh] flex flex-col items-center justify-center p-6">
            <div className="w-9 h-9 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-slate-500 text-sm font-medium">Cargando laboratorio de variables INEGI…</p>
          </div>
        }
      >
        <LaboratorioCargador />
      </Suspense>
    </main>
  );
}
