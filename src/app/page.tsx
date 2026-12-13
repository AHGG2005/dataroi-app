import { Suspense } from 'react';
import { getDirectorioNacionalCacheado } from '@/lib/dataroiServerData';
import DirectorioClient from '@/components/DirectorioClient';
import { Loader2 } from 'lucide-react';

async function DirectorioCargador() {
  const datos = await getDirectorioNacionalCacheado();

  return (
    <DirectorioClient
      directorio={datos.directorio}
      sueldoPrepaNacional={datos.sueldoPrepaNacional}
      rangoTexto={datos.rangoTexto}
      cierreTexto={datos.cierreTexto}
      etiquetaCorte={datos.etiquetaCorte}
      etiquetaPesosBase={datos.etiquetaPesosBase}
      versionMetodologica={datos.versionMetodologica}
    />
  );
}

export default function Home() {
  return (
    <main className="font-sans">
      <Suspense fallback={
        <div className="min-h-[80vh] flex flex-col items-center justify-center">
          <Loader2 className="w-10 h-10 animate-spin text-blue-600 mb-4" />
          <p className="text-slate-500 text-sm font-medium animate-pulse">
            Cargando catálogo nacional de carreras certificadas...
          </p>
        </div>
      }>
        <DirectorioCargador />
      </Suspense>
    </main>
  );
}
