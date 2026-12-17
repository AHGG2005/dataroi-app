"use client";

import React, { Suspense, useEffect, useState, useRef, useMemo, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  formatearNombreCarreraEjecutivo,
  leerEstadoDescubridorGlobal,
  toggleCarreraComparadorGlobal,
  limpiarComparadorGlobal,
  PALETA_SLOTS_VERSUS_ACCESIBLE,
  STORAGE_KEY_DESCUBRIDOR,
  EVENTO_VERSUS_SYNC
} from '@/lib/excelReportGenerator';
import {
  REGIONES_ORDEN,
  REGIONES_META,
  EVENTO_DATOS_ACTUALIZADOS,
  type DimCarreraRow,
  type MetaPipelineInfo,
  type RegionClave,
  type CodigoGenero,
  normalizarRegion,
  padCve,
  coincideBusquedaCiudadana
} from '@/lib/dataroiEngine';
import {
  Search,
  Scale,
  Compass,
  FlaskConical,
  LayoutGrid,
  UploadCloud,
  BookOpen,
  X,
  ArrowRight,
  Trash2,
  MapPin,
  Users
} from 'lucide-react';

export const EVENTO_ABRIR_MODAL_VERSUS = 'dataroi-open-versus-modal';

const MOSTRAR_NAV_ADMIN =
  process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_MOSTRAR_NAV_ADMIN === 'true';

const COLORES_BADGE_VERSUS = PALETA_SLOTS_VERSUS_ACCESIBLE;

const VACIO_VERSUS_NAV: string[] = [];
let cacheNavVersusKey = '';
let cacheNavVersusArr: string[] = VACIO_VERSUS_NAV;

function subscribeNavVersus(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === STORAGE_KEY_DESCUBRIDOR) cb();
  };
  window.addEventListener(EVENTO_VERSUS_SYNC, cb);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENTO_VERSUS_SYNC, cb);
    window.removeEventListener('storage', onStorage);
  };
}

function getSnapshotNavVersus(): string[] {
  if (typeof window === 'undefined') return VACIO_VERSUS_NAV;
  const lista = leerEstadoDescubridorGlobal().carrerasCompararCves || [];
  const key = lista.join(',');
  if (key !== cacheNavVersusKey) {
    cacheNavVersusKey = key;
    cacheNavVersusArr = lista;
  }
  return cacheNavVersusArr;
}

function getServerSnapshotNavVersus(): string[] {
  return VACIO_VERSUS_NAV;
}

interface NavbarApiPayload {
  catalogo: DimCarreraRow[];
  totalCertificadas: number;
  certificadasCves: string[];
  metaPipeline?: MetaPipelineInfo;
}

interface NavbarGlobalProps {
  versionCorte?: string;
  etiquetaCorteInicial?: string;
}

function NavbarContenido({ versionCorte, etiquetaCorteInicial }: NavbarGlobalProps) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const searchParams = useSearchParams();

  const [catalogo, setCatalogo] = useState<DimCarreraRow[]>([]);
  const [certificadasSet, setCertificadasSet] = useState<Set<string>>(new Set());
  const [metaPipeline, setMetaPipeline] = useState<MetaPipelineInfo | null>(null);
  const [reloadMetaTick, setReloadMetaTick] = useState<number>(0);

  const [busqueda, setBusqueda] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const cvesVersus = useSyncExternalStore(
    subscribeNavVersus,
    getSnapshotNavVersus,
    getServerSnapshotNavVersus
  );
  const [popoverAbierto, setPopoverAbierto] = useState(false);
  const [versusOverride, setVersusOverride] = useState<{
    searchKey: string;
    region?: RegionClave;
    genero?: CodigoGenero;
  } | null>(null);

  const searchKey = searchParams.toString();
  const regParam = searchParams.get('region');
  const genParam = searchParams.get('genero');
  const regionUrl: RegionClave = regParam ? normalizarRegion(regParam) : 'nacional';
  const generoUrl: CodigoGenero =
    genParam === '1' || genParam === 'hombres'
      ? 1
      : genParam === '2' || genParam === 'mujeres'
        ? 2
        : 0;

  const regionVersus: RegionClave =
    versusOverride && versusOverride.searchKey === searchKey && versusOverride.region !== undefined
      ? versusOverride.region
      : regionUrl;
  const generoVersus: CodigoGenero =
    versusOverride && versusOverride.searchKey === searchKey && versusOverride.genero !== undefined
      ? versusOverride.genero
      : generoUrl;

  const [navbarVisible, setNavbarVisible] = useState(true);
  const headerRef = useRef<HTMLElement | null>(null);
  const lastScrollY = useRef(0);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const versusTriggerRef = useRef<HTMLButtonElement | null>(null);
  const versusDialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelado = false;
    async function cargarNavbar() {
      try {
        const url =
          reloadMetaTick > 0
            ? `/api/datos/navbar?v=${reloadMetaTick}`
            : versionCorte
              ? `/api/datos/navbar?corte=${encodeURIComponent(versionCorte)}`
              : '/api/datos/navbar';
        const res = await fetch(url, reloadMetaTick > 0 ? { cache: 'no-store' } : undefined);
        if (!res.ok) return;
        const json: NavbarApiPayload = await res.json();
        if (cancelado) return;
        setCatalogo(Array.isArray(json.catalogo) ? json.catalogo : []);
        setCertificadasSet(new Set((json.certificadasCves || []).map(padCve)));
        if (json.metaPipeline) setMetaPipeline(json.metaPipeline);
      } catch {
        // Silencioso; el navbar sigue siendo navegable
      }
    }
    cargarNavbar();
    return () => {
      cancelado = true;
    };
  }, [reloadMetaTick, versionCorte]);

  useEffect(() => {
    const onDatosActualizados = () => {
      setReloadMetaTick(Date.now());
    };
    const onAbrirVersus = () => {
      const estado = leerEstadoDescubridorGlobal();
      const lista = (estado.carrerasCompararCves || []).slice(0, 3);
      const qs = new URLSearchParams();
      if (lista.length > 0) qs.set('cves', lista.join(','));
      if (regionVersus !== 'nacional') qs.set('region', regionVersus);
      if (generoVersus !== 0) qs.set('genero', String(generoVersus));
      setPopoverAbierto(false);
      router.push(qs.toString() ? `/comparar?${qs.toString()}` : '/comparar');
    };

    window.addEventListener(EVENTO_DATOS_ACTUALIZADOS, onDatosActualizados);
    window.addEventListener(EVENTO_ABRIR_MODAL_VERSUS, onAbrirVersus);
    return () => {
      window.removeEventListener(EVENTO_DATOS_ACTUALIZADOS, onDatosActualizados);
      window.removeEventListener(EVENTO_ABRIR_MODAL_VERSUS, onAbrirVersus);
    };
  }, [router, regionVersus, generoVersus]);

  useEffect(() => {
    const onScroll = () => {
      const current = window.scrollY;
      if (current <= 24 || current < lastScrollY.current) {
        setNavbarVisible(true);
      } else if (current > 120 && current - lastScrollY.current > 12) {
        setNavbarVisible(false);
        setPopoverAbierto(false);
        setSearchFocused(false);
      }
      lastScrollY.current = current;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const actualizarAlturaNav = () => {
      const h = navbarVisible && headerRef.current ? headerRef.current.offsetHeight : 0;
      document.documentElement.style.setProperty('--dataroi-nav-h', `${h}px`);
    };

    actualizarAlturaNav();
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      return () => {
        document.documentElement.style.removeProperty('--dataroi-nav-h');
      };
    }

    const ro = new ResizeObserver(actualizarAlturaNav);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty('--dataroi-nav-h');
    };
  }, [navbarVisible]);

  const cerrarPopoverYDevolverFoco = () => {
    setPopoverAbierto(false);
    requestAnimationFrame(() => {
      versusTriggerRef.current?.focus();
    });
  };

  useEffect(() => {
    if (!popoverAbierto) return;
    const rafId = requestAnimationFrame(() => {
      const focusables = versusDialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      focusables?.[0]?.focus();
    });
    return () => cancelAnimationFrame(rafId);
  }, [popoverAbierto]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        if (popoverAbierto) {
          e.preventDefault();
          cerrarPopoverYDevolverFoco();
        }
        return;
      }

      if (e.key === 'Tab' && popoverAbierto && versusDialogRef.current) {
        const focusables = Array.from(
          versusDialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (focusables.length === 1) {
          e.preventDefault();
          first.focus();
          return;
        }
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchContainerRef.current && !searchContainerRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (popoverRef.current && !popoverRef.current.contains(target)) {
        setPopoverAbierto(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [popoverAbierto]);

  const catalogoMap = useMemo(() => {
    const map = new Map<string, DimCarreraRow>();
    catalogo.forEach(c => map.set(padCve(c.cve_carrera), c));
    return map;
  }, [catalogo]);

  const resultadosBusqueda = useMemo(() => {
    const q = busqueda.trim();
    if (!q) return [];
    return catalogo
      .filter(c => {
        const cve = padCve(c.cve_carrera);
        if (certificadasSet.size > 0 && !certificadasSet.has(cve)) return false;
        const ej = formatearNombreCarreraEjecutivo(cve, c.nombre_carrera);
        return coincideBusquedaCiudadana(q, [ej, c.nombre_carrera, cve]);
      })
      .slice(0, 8);
  }, [busqueda, catalogo, certificadasSet]);

  const urlDestinoComparar = useMemo(() => {
    const qs = new URLSearchParams();
    if (cvesVersus.length > 0) qs.set('cves', cvesVersus.slice(0, 3).join(','));
    if (regionVersus !== 'nacional') qs.set('region', regionVersus);
    if (generoVersus !== 0) qs.set('genero', String(generoVersus));
    const s = qs.toString();
    return s ? `/comparar?${s}` : '/comparar';
  }, [cvesVersus, regionVersus, generoVersus]);

  const ejecutarComparativaCaraACara = () => {
    setPopoverAbierto(false);
    router.push(urlDestinoComparar);
  };

  const etiquetaCorteVisible = metaPipeline?.etiqueta_corte || etiquetaCorteInicial;

  const esCatalogo = pathname === '/';
  const esDescubridor = pathname.startsWith('/descubrir');
  const esComparar = pathname.startsWith('/comparar');
  const esLaboratorio = pathname.startsWith('/laboratorio');
  const esMetodologia = pathname.startsWith('/metodologia');
  const esActualizar = pathname.startsWith('/actualizar');
  const mostrarAdmin = MOSTRAR_NAV_ADMIN || esActualizar;

  return (
    <header
      ref={headerRef}
      className={`no-print sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md transition-transform duration-200 ${
        navbarVisible ? 'translate-y-0' : '-translate-y-full'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        {/* Marca */}
        <Link
          href="/"
          className="order-1 inline-flex items-center gap-2 shrink-0 group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-black text-sm flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
            DR
          </span>
          <div className="leading-tight">
            <span className="text-sm sm:text-base font-black tracking-tight text-slate-950 block">
              DataROI <span className="text-blue-600">México</span>
            </span>
            <span className="hidden sm:block text-[11px] font-bold text-slate-600 tracking-wide">
              {etiquetaCorteVisible ? `${etiquetaCorteVisible} · ENOE + ANUIES` : 'ENOE INEGI + ANUIES'}
            </span>
          </div>
        </Link>

        {/* Navegación principal */}
        <nav
          aria-label="Navegación global de la plataforma"
          className={`order-3 lg:order-2 w-full lg:w-auto ${
            mostrarAdmin ? 'flex flex-wrap sm:grid sm:grid-cols-5' : 'grid grid-cols-4'
          } lg:flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 text-[10.5px] sm:text-xs font-black text-slate-600`}
        >
          <Link
            href="/"
            className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 lg:px-2 xl:px-3 py-1.5 rounded-lg transition-colors ${
              esCatalogo
                ? 'bg-white text-slate-950 shadow-xs'
                : 'hover:text-slate-950 hover:bg-white/60'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 hidden sm:inline shrink-0" aria-hidden="true" />
            <span>Catálogo</span>
          </Link>
          <Link
            href="/descubrir"
            className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 lg:px-2 xl:px-3 py-1.5 rounded-lg transition-colors ${
              esDescubridor
                ? 'bg-white text-slate-950 shadow-xs'
                : 'hover:text-slate-950 hover:bg-white/60'
            }`}
          >
            <Compass className="w-3.5 h-3.5 hidden sm:inline shrink-0" aria-hidden="true" />
            <span>Descubridor</span>
          </Link>
          <Link
            href={urlDestinoComparar}
            className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 lg:px-2 xl:px-3 py-1.5 rounded-lg transition-colors ${
              esComparar
                ? 'bg-white text-slate-950 shadow-xs'
                : 'hover:text-slate-950 hover:bg-white/60'
            }`}
          >
            <Scale className="w-3.5 h-3.5 hidden sm:inline shrink-0" aria-hidden="true" />
            <span>Comparar</span>
          </Link>
          <Link
            href="/laboratorio"
            className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 lg:px-2 xl:px-3 py-1.5 rounded-lg transition-colors ${
              esLaboratorio
                ? 'bg-white text-slate-950 shadow-xs'
                : 'hover:text-slate-950 hover:bg-white/60'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 hidden sm:inline shrink-0" aria-hidden="true" />
            <span>Laboratorio</span>
          </Link>
          <Link
            href="/metodologia"
            className={`hidden lg:inline-flex items-center justify-center gap-1.5 lg:px-2 xl:px-3 py-1.5 rounded-lg transition-colors ${
              esMetodologia
                ? 'bg-white text-slate-950 shadow-xs'
                : 'hover:text-slate-950 hover:bg-white/60'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Metodología</span>
          </Link>
          {mostrarAdmin && (
            <Link
              href="/actualizar"
              className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 lg:px-2 xl:px-3 py-1.5 rounded-lg transition-colors ${
                esActualizar
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'hover:text-slate-950 hover:bg-white/60'
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5 hidden sm:inline shrink-0" aria-hidden="true" />
              <span>Subir corte</span>
            </Link>
          )}
        </nav>

        {/* Buscador rápido + Botón Versus */}
        <div className="order-2 lg:order-3 flex items-center gap-2 ml-auto lg:ml-0">
          <div ref={searchContainerRef} className="relative w-36 sm:w-56 md:w-64 lg:w-44 xl:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={busqueda}
              onFocus={() => setSearchFocused(true)}
              onChange={e => {
                setBusqueda(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Buscar carrera, oficio o área…"
              aria-label="Buscar carrera en DataROI"
              className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 placeholder-slate-500 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
            {searchFocused && busqueda.trim().length > 0 && (
              <div className="absolute right-0 left-0 sm:left-auto sm:w-80 top-full mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden z-50">
                {resultadosBusqueda.length === 0 ? (
                  <p className="p-3 text-xs text-slate-600 font-medium">
                    Sin coincidencias certificadas para &ldquo;{busqueda}&rdquo;.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {resultadosBusqueda.map(c => {
                      const cve = padCve(c.cve_carrera);
                      const nomEj = formatearNombreCarreraEjecutivo(cve, c.nombre_carrera);
                      return (
                        <li key={cve}>
                          <Link
                            href={`/carrera/${cve}`}
                            onClick={() => {
                              setSearchFocused(false);
                              setBusqueda('');
                            }}
                            className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-blue-50/70 transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">{nomEj}</p>
                              <p className="text-[11px] text-slate-600 truncate">
                                {nomEj !== c.nombre_carrera ? c.nombre_carrera : `Clave de carrera ${cve}`}
                              </p>
                            </div>
                            <span className="text-[11px] font-mono text-slate-600 shrink-0">{cve}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div ref={popoverRef} className="relative">
            <button
              ref={versusTriggerRef}
              type="button"
              onClick={() => setPopoverAbierto(prev => !prev)}
              aria-expanded={popoverAbierto}
              aria-label="Abrir lista de comparación Versus"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-black transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                cvesVersus.length > 0
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs hover:bg-slate-800'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Versus</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-black tabular-nums ${
                  cvesVersus.length > 0 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {cvesVersus.length}/3
              </span>
            </button>

            {popoverAbierto && (
              <div
                ref={versusDialogRef}
                role="dialog"
                aria-modal="true"
                aria-label="Mesa de comparación Versus"
                className="fixed inset-x-3 top-14 sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 z-50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-black text-slate-950 uppercase tracking-wide">
                      Mesa de comparación ({cvesVersus.length}/3)
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      Elige hasta 3 carreras y compáralas lado a lado.
                    </p>
                  </div>
                  {cvesVersus.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        limpiarComparadorGlobal();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" /> Vaciar
                    </button>
                  )}
                </div>

                {cvesVersus.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-3 text-center space-y-2">
                    <p className="text-xs text-slate-600 font-medium">
                      Aún no agregas carreras a Versus.
                    </p>
                    <Link
                      href="/comparar"
                      onClick={() => setPopoverAbierto(false)}
                      className="inline-flex items-center gap-1 text-xs font-black text-blue-600 hover:underline"
                    >
                      Elegir carreras para comparar <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {cvesVersus.map((cve, idx) => {
                      const info = catalogoMap.get(padCve(cve));
                      const nombre = formatearNombreCarreraEjecutivo(
                        padCve(cve),
                        info?.nombre_carrera || `Carrera ${cve}`
                      );
                      const slotEstilo = COLORES_BADGE_VERSUS[idx] || COLORES_BADGE_VERSUS[0];
                      return (
                        <div
                          key={cve}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold ${slotEstilo.badgeClass}`}
                        >
                          <span className="truncate">
                            {slotEstilo.simbolo} #{idx + 1} · {nombre}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleCarreraComparadorGlobal(cve)}
                            aria-label={`Quitar ${nombre}`}
                            className="p-0.5 rounded-full hover:bg-black/10 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <label className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 min-h-[36px] text-[11px] font-bold text-slate-700">
                        <MapPin className="w-3 h-3 text-slate-600 shrink-0" aria-hidden="true" />
                        <select
                          aria-label="Región para comparar"
                          value={regionVersus}
                          onChange={e =>
                            setVersusOverride({
                              searchKey,
                              region: e.target.value as RegionClave,
                              genero: generoVersus
                            })
                          }
                          className="bg-transparent w-full rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
                        >
                          {REGIONES_ORDEN.map(r => (
                            <option key={r} value={r}>
                              {r === 'nacional' ? 'Nacional' : REGIONES_META[r].corto}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 min-h-[36px] text-[11px] font-bold text-slate-700">
                        <Users className="w-3 h-3 text-slate-600 shrink-0" aria-hidden="true" />
                        <select
                          aria-label="Perfil para comparar"
                          value={generoVersus}
                          onChange={e =>
                            setVersusOverride({
                              searchKey,
                              region: regionVersus,
                              genero: Number(e.target.value) as CodigoGenero
                            })
                          }
                          className="bg-transparent w-full rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
                        >
                          <option value={0}>Todos</option>
                          <option value={1}>Hombres</option>
                          <option value={2}>Mujeres</option>
                        </select>
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={ejecutarComparativaCaraACara}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-black hover:bg-blue-700 transition-colors cursor-pointer"
                    >
                      <span>
                        {cvesVersus.length >= 2
                          ? 'Comparar cara a cara'
                          : 'Ir al comparador'}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export function NavbarGlobalFallback() {
  return (
    <header className="no-print sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="order-1 inline-flex items-center gap-2 shrink-0">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-black text-sm flex items-center justify-center shadow-xs">
            DR
          </span>
          <div className="leading-tight">
            <span className="text-sm sm:text-base font-black tracking-tight text-slate-950 block">
              DataROI <span className="text-blue-600">México</span>
            </span>
            <span className="hidden sm:block text-[11px] font-bold text-slate-600 tracking-wide">
              ENOE INEGI + ANUIES
            </span>
          </div>
        </div>

        <div
          className={`order-3 lg:order-2 w-full lg:w-auto ${
            MOSTRAR_NAV_ADMIN ? 'flex flex-wrap sm:grid sm:grid-cols-5' : 'grid grid-cols-4'
          } lg:flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 text-[10.5px] sm:text-xs font-black text-slate-600`}
        >
          <span className="px-2 sm:px-3 lg:px-2 xl:px-3 py-1.5 text-center">Catálogo</span>
          <span className="px-2 sm:px-3 lg:px-2 xl:px-3 py-1.5 text-center">Descubridor</span>
          <span className="px-2 sm:px-3 lg:px-2 xl:px-3 py-1.5 text-center">Comparar</span>
          <span className="px-2 sm:px-3 lg:px-2 xl:px-3 py-1.5 text-center">Laboratorio</span>
          <span className="hidden lg:inline-flex lg:px-2 xl:px-3 py-1.5 text-center">Metodología</span>
          {MOSTRAR_NAV_ADMIN && <span className="px-2 sm:px-3 lg:px-2 xl:px-3 py-1.5 text-center">Subir corte</span>}
        </div>

        <div className="order-2 lg:order-3 flex items-center gap-2 ml-auto lg:ml-0" aria-hidden="true">
          <div className="w-36 sm:w-56 md:w-64 lg:w-44 xl:w-64 min-h-[36px] rounded-xl bg-slate-50 border border-slate-200" />
          <div className="min-h-[36px] w-[96px] rounded-xl bg-white border border-slate-200" />
        </div>
      </div>
    </header>
  );
}

export default function NavbarGlobal(props: NavbarGlobalProps) {
  return (
    <Suspense fallback={<NavbarGlobalFallback />}>
      <NavbarContenido {...props} />
    </Suspense>
  );
}
