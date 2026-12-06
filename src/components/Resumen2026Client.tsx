"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { SignIn, SignUp, useUser } from '@clerk/nextjs';
import confetti from 'canvas-confetti';
import toast from 'react-hot-toast';
import {
  Search,
  Check,
  Sparkles,
  Download,
  Share2,
  ArrowRight,
  ArrowLeft,
  Lock,
  Compass,
  Loader2,
  X,
  RotateCcw,
  Mail,
  Smartphone,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { syncWrapped2026Postcards } from '../actions/progress';
import Wrapped2026Card from './Wrapped2026Card';
import {
  COSTA_RICA_PROVINCES,
  ICONIC_2026_NAMES,
  WrappedLugarItem,
  computeWrapped2026Stats,
  extractProvincesFromUbicacion,
  getCategoryEmoji,
  getLocalizedLevelTitle,
  getThumbnailForWrappedLugar,
  normalizeText,
  renderWrapped2026Canvas,
} from '../utils/wrapped2026';

const STORAGE_SELECTED_KEY = 'colectikos_wrapped_2026_selected';
const STORAGE_STEP_KEY = 'colectikos_wrapped_2026_step';
const SHARE_URL = 'https://colectikos.com/2026';

function WrappedPostcardImage({
  src,
  alt,
  isSelected,
  priority,
}: {
  src: string;
  alt: string;
  isSelected: boolean;
  priority?: boolean;
}) {
  const [useNativeFallback, setUseNativeFallback] = useState(false);

  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-gradient-to-br from-emerald-950 via-stone-900 to-emerald-950">
      {!useNativeFallback ? (
        <Image
          src={src}
          alt={alt}
          fill
          priority={priority}
          loading="eager"
          sizes="(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 210px"
          onError={() => setUseNativeFallback(true)}
          className={`object-cover object-top transition-transform duration-500 ${
            isSelected
              ? 'scale-[1.03] brightness-105'
              : 'group-hover:scale-[1.03] brightness-95 group-hover:brightness-100'
          }`}
        />
      ) : (
        <img
          src={src}
          alt={alt}
          loading="eager"
          className={`w-full h-full object-cover object-top transition-transform duration-500 ${
            isSelected ? 'scale-[1.03]' : 'group-hover:scale-[1.03]'
          }`}
        />
      )}
    </div>
  );
}

interface Resumen2026ClientProps {
  lugares: WrappedLugarItem[];
  lang: 'es' | 'en';
}

export default function Resumen2026Client({ lugares, lang }: Resumen2026ClientProps) {
  const isEn = lang === 'en';
  const searchParams = useSearchParams();
  const { user, isLoaded: clerkLoaded, isSignedIn } = useUser();
  const { completedPlaces, userProfile } = useProgress();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hydratedSelection, setHydratedSelection] = useState<boolean>(false);
  const [step, setStep] = useState<'select' | 'result'>('select');

  // Filtros Paso 1
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [provinceFilter, setProvinceFilter] = useState<string>('ICONIC');

  // Modal de Registro Clerk inline (Paso 2 — Gancho TikTok/IG)
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(true);

  // Estado de guardado post-registro y exportación 1080x1920
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncedCount, setSyncedCount] = useState<number | null>(null);
  const [isGeneratingPng, setIsGeneratingPng] = useState<boolean>(false);
  const [isSharing, setIsSharing] = useState<boolean>(false);
  const [generatedDataUrl, setGeneratedDataUrl] = useState<string | null>(null);
  const [showSaveFallbackModal, setShowSaveFallbackModal] = useState<boolean>(false);

  const syncedSignatureRef = useRef<string>('');
  const confettiFiredRef = useRef<boolean>(false);

  // Mapa rápido de IDs válidos
  const validIdSet = useMemo(() => new Set(lugares.map((l) => l.id)), [lugares]);

  // 1. Restaurar selección guardada desde localStorage al cargar
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_SELECTED_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (id): id is string => typeof id === 'string' && validIdSet.has(id)
          );
          setSelectedIds(Array.from(new Set(valid)));
        }
      }

      const unlockedParam = searchParams?.get('unlocked') === 'true';
      const savedStep = localStorage.getItem(STORAGE_STEP_KEY);
      if (unlockedParam || savedStep === 'result') {
        setStep('result');
      }
    } catch {
      // Ignorar errores de almacenamiento en modo privado estricto
    } finally {
      setHydratedSelection(true);
    }
  }, [validIdSet, searchParams]);

  // 2. Persistir selección en localStorage ante cada cambio
  useEffect(() => {
    if (!hydratedSelection || typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_SELECTED_KEY, JSON.stringify(selectedIds));
    } catch {}
  }, [selectedIds, hydratedSelection]);

  useEffect(() => {
    if (!hydratedSelection || typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_STEP_KEY, step);
    } catch {}
  }, [step, hydratedSelection]);

  // Invalidar PNG en caché cuando cambia la selección
  useEffect(() => {
    setGeneratedDataUrl(null);
  }, [selectedIds, user?.username, isEn]);

  // Cerrar el modal de auth automáticamente en cuanto Clerk confirme sesión
  useEffect(() => {
    if (clerkLoaded && isSignedIn && showAuthModal) {
      setShowAuthModal(false);
      setStep('result');
    }
  }, [clerkLoaded, isSignedIn, showAuthModal]);

  // Calcular estadísticas 2026
  const stats = useMemo(
    () => computeWrapped2026Stats(selectedIds, lugares),
    [selectedIds, lugares]
  );

  // Username y género (si ya tiene perfil en Colectikos)
  const displayUsername = useMemo(() => {
    if (userProfile?.username) return String(userProfile.username);
    if (user?.username) return user.username;
    if (user?.firstName) return user.firstName;
    return null;
  }, [userProfile, user]);

  const userGender = useMemo<string | null>(() => {
    if (userProfile?.gender) return String(userProfile.gender);
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('userProfileData');
        if (raw) {
          const parsed = JSON.parse(raw) as { gender?: string };
          if (parsed.gender) return parsed.gender;
        }
      } catch {}
    }
    return null;
  }, [userProfile]);

  const localizedLevelTitle = useMemo(
    () => getLocalizedLevelTitle(stats.level, isEn, userGender),
    [stats.level, isEn, userGender]
  );

  // 3. Al desbloquear (usuario autenticado en Paso 2/3): celebrar + sincronizar postales sin duplicar
  useEffect(() => {
    if (!hydratedSelection || !clerkLoaded || !isSignedIn || !user?.id) return;
    if (step !== 'result') return;

    // Confetti de celebración (1 vez por sesión de desbloqueo)
    if (!confettiFiredRef.current) {
      confettiFiredRef.current = true;
      try {
        confetti({
          particleCount: 70,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#10b981', '#fbbf24', '#38bdf8', '#f97316'],
        });
      } catch {}
    }

    if (selectedIds.length === 0) return;

    const signature = `${user.id}:${[...selectedIds].sort().join(',')}`;
    if (syncedSignatureRef.current === signature) return;
    syncedSignatureRef.current = signature;

    let cancelled = false;
    const runSync = async () => {
      setIsSyncing(true);
      try {
        const res = await syncWrapped2026Postcards(
          selectedIds,
          displayUsername || undefined,
          user.id
        );
        if (cancelled) return;

        if (res.success) {
          setSyncedCount(res.savedCount);

          // Actualizar también caché local del pasaporte para que al entrar a "/" ya salgan marcadas
          try {
            const rawLocal = localStorage.getItem('colectikos_progress');
            const parsedLocal: string[] = rawLocal ? JSON.parse(rawLocal) : [];
            const merged = Array.from(new Set([...parsedLocal, ...res.validLugarIds]));
            localStorage.setItem('colectikos_progress', JSON.stringify(merged));
          } catch {}

          if (res.savedCount > 0) {
            toast.success(
              isEn
                ? `🎉 ${res.savedCount} postcard${res.savedCount === 1 ? '' : 's'} saved to your Colectikos Passport!`
                : `🎉 ¡${res.savedCount} postal${res.savedCount === 1 ? '' : 'es'} guardada${res.savedCount === 1 ? '' : 's'} en tu Pasaporte Colectikos!`,
              { duration: 5000 }
            );
          }
        }
      } catch (e) {
        console.error('Error syncing 2026 wrapped postcards:', e);
      } finally {
        if (!cancelled) setIsSyncing(false);
      }
    };

    void runSync();
    return () => {
      cancelled = true;
    };
  }, [hydratedSelection, clerkLoaded, isSignedIn, user?.id, step, selectedIds, displayUsername, isEn]);

  // Destinos icónicos (top 24 ordenados)
  const iconicLugares = useMemo(() => {
    const orderMap = new Map<string, number>();
    ICONIC_2026_NAMES.forEach((name, idx) => orderMap.set(normalizeText(name), idx));

    const matched = lugares
      .filter((l) => orderMap.has(normalizeText(l.nombre)))
      .sort((a, b) => {
        const oa = orderMap.get(normalizeText(a.nombre)) ?? 999;
        const ob = orderMap.get(normalizeText(b.nombre)) ?? 999;
        return oa - ob;
      });

    return matched.length >= 12 ? matched : lugares.slice(0, 24);
  }, [lugares]);

  // Destinos visibles según búsqueda y filtro de provincia
  const visibleLugares = useMemo(() => {
    const q = normalizeText(searchQuery);
    if (q.length > 0) {
      return lugares.filter((l) => {
        const nameMatch =
          normalizeText(l.nombre).includes(q) ||
          normalizeText(l.nombre_en || '').includes(q);
        const locMatch = normalizeText(l.ubicacion).includes(q);
        return nameMatch || locMatch;
      });
    }

    if (provinceFilter === 'ICONIC') {
      return iconicLugares;
    }

    if (provinceFilter === 'ALL') {
      return lugares;
    }

    return lugares.filter((l) =>
      extractProvincesFromUbicacion(l.ubicacion).includes(provinceFilter)
    );
  }, [lugares, iconicLugares, searchQuery, provinceFilter]);

  const togglePlace = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleImportSavedPassport = () => {
    const validCompleted = completedPlaces.filter((id) => validIdSet.has(id));
    if (validCompleted.length === 0) return;
    setSelectedIds((prev) => Array.from(new Set([...prev, ...validCompleted])));
    toast.success(
      isEn
        ? `Imported ${validCompleted.length} places from your Passport!`
        : `¡Se cargaron tus ${validCompleted.length} destinos del Pasaporte!`
    );
  };

  const handleGoToResult = () => {
    setStep('result');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBackToSelect = () => {
    setStep('select');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Detectar si está corriendo en navegador embebido de TikTok/Instagram
  const isInAppWebView = useCallback(() => {
    if (typeof navigator === 'undefined') return false;
    return /TikTok|BytedanceWebview|musical_ly|Instagram|FBAN|FBAV/i.test(navigator.userAgent);
  }, []);

  const ensurePngGenerated = useCallback(async () => {
    const rendered = await renderWrapped2026Canvas({
      stats,
      username: displayUsername,
      gender: userGender,
      isEn,
    });
    setGeneratedDataUrl(rendered.dataUrl);
    return rendered;
  }, [stats, displayUsername, userGender, isEn]);

  const handleDownloadCard = async () => {
    setIsGeneratingPng(true);
    try {
      const { blob, dataUrl } = await ensurePngGenerated();
      const filename = 'colectikos-resumen-2026.png';

      // En WebViews de TikTok/Instagram, el atributo download suele ser bloqueado por iOS/Android
      if (isInAppWebView()) {
        setShowSaveFallbackModal(true);
        toast.success(
          isEn
            ? 'Card ready! Long-press the image to save to your Photos.'
            : '¡Tarjeta lista! Mantené presionada la imagen para guardarla en tu galería.'
        );
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);

      // Mantener dataUrl disponible por si el usuario en Safari iOS quiere guardarla manualmente
      setGeneratedDataUrl(dataUrl);

      toast.success(
        isEn
          ? '🎉 1080×1920 HD Card downloaded! Ready for Stories & TikTok.'
          : '🎉 ¡Tarjeta HD 1080×1920 descargada! Lista para tus Stories y TikTok.',
        { duration: 5000 }
      );
    } catch (error) {
      console.error('Error generating 2026 PNG:', error);
      toast.error(
        isEn
          ? 'Could not generate the card image. Please try again.'
          : 'No pudimos generar la imagen. Por favor intentá de nuevo.'
      );
    } finally {
      setIsGeneratingPng(false);
    }
  };

  const handleShareCard = async () => {
    setIsSharing(true);
    const shareTitle = isEn
      ? `My 2026 Costa Rica Travel Wrapped: ${stats.percentage}%`
      : `Mi Resumen Viajero 2026 en Costa Rica: ${stats.percentage}%`;
    const shareText = isEn
      ? `I explored ${stats.percentage}% of Costa Rica in 2026 (${stats.level.emoji} ${localizedLevelTitle})! Make yours at ${SHARE_URL}`
      : `¡Conocí el ${stats.percentage}% de Costa Rica en 2026 (${stats.level.emoji} ${localizedLevelTitle})! Hacé el tuyo en ${SHARE_URL}`;

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        // Intentar compartir directamente con la imagen PNG 9:16 adjunta
        try {
          const { blob } = await ensurePngGenerated();
          const file = new File([blob], 'colectikos-resumen-2026.png', {
            type: 'image/png',
          });
          if (
            typeof navigator.canShare === 'function' &&
            navigator.canShare({ files: [file] })
          ) {
            await navigator.share({
              title: shareTitle,
              text: shareText,
              files: [file],
            });
            return;
          }
        } catch (fileShareErr) {
          // Si el usuario canceló la hoja nativa, no mostrar error
          if (fileShareErr instanceof Error && fileShareErr.name === 'AbortError') {
            return;
          }
        }

        // Fallback a Web Share API solo con texto + URL
        try {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            url: SHARE_URL,
          });
          return;
        } catch (urlShareErr) {
          if (urlShareErr instanceof Error && urlShareErr.name === 'AbortError') {
            return;
          }
        }
      }

      // Fallback universal: copiar enlace al portapapeles
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(SHARE_URL);
        toast.success(
          isEn
            ? '🔗 Link copied: colectikos.com/2026'
            : '🔗 ¡Enlace copiado! Compartilo: colectikos.com/2026'
        );
      } else {
        toast.success(SHARE_URL);
      }
    } finally {
      setIsSharing(false);
    }
  };

  const unlockedRedirectPath = isEn ? '/en/2026?unlocked=true' : '/2026?unlocked=true';
  const passportHref = isEn ? '/en' : '/';
  const isUnlocked = Boolean(clerkLoaded && isSignedIn);

  const clerkAppearance = useMemo(
    () => ({
      layout: {
        socialButtonsPlacement: 'bottom' as const,
        socialButtonsVariant: 'blockButton' as const,
      },
      variables: {
        colorPrimary: '#059669',
        colorText: '#1c1917',
        colorTextSecondary: '#78716c',
        borderRadius: '0.85rem',
        fontFamily: 'inherit',
      },
      elements: {
        rootBox: 'w-full mx-auto',
        cardBox: 'w-full shadow-none',
        card: 'bg-transparent shadow-none border-none p-1 sm:p-2',
        headerTitle: 'text-lg font-black text-stone-900',
        headerSubtitle: 'text-xs text-stone-500',
        formButtonPrimary:
          'bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-2.5 rounded-xl shadow-sm',
        socialButtonsBlockButton:
          'border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-bold py-2.5 rounded-xl',
        formFieldInput:
          'bg-stone-50 border border-stone-200 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm',
        footerAction: 'hidden',
      },
    }),
    []
  );

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#0d2219] via-[#133225] to-[#0b1914] text-white pb-32">
      {/* ===================================================================== */}
      {/* PASO 1: SELECCIÓN RÁPIDA DE DESTINOS (SIN MURO DE REGISTRO)           */}
      {/* ===================================================================== */}
      {step === 'select' && (
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-8">
          {/* Encabezado Hero Viral */}
          <div className="text-center max-w-2xl mx-auto mb-6">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-300/15 border border-amber-300/35 text-amber-200 text-[11px] font-black uppercase tracking-wider mb-3">
              <Sparkles size={13} className="text-amber-300" />
              <span>{isEn ? '2026 Travel Wrapped • Costa Rica' : 'Tu Resumen Viajero 2026 • Colectikos'}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-[1.12] text-white">
              {isEn
                ? 'How much of Costa Rica did you explore in 2026? 🇨🇷'
                : '¿Cuánto de Costa Rica conociste en 2026? 🇨🇷'}
            </h1>

            <p className="text-sm sm:text-base text-emerald-100/85 font-medium mt-2 leading-relaxed">
              {isEn
                ? 'Tap the places you visited this year and unlock your Traveler Level card for Stories & TikTok.'
                : 'Marcá los lugares que visitaste este año y descubrí tu nivel viajero'}
            </p>

            {/* Atajo para usuarios que ya tienen postales en su Pasaporte */}
            {isSignedIn && completedPlaces.length > 0 && (
              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleImportSavedPassport}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-extrabold transition-colors cursor-pointer"
                >
                  <Sparkles size={13} />
                  <span>
                    {isEn
                      ? `Import my ${completedPlaces.length} saved Passport places`
                      : `Cargar mis ${completedPlaces.length} postales ya guardadas`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Buscador rápido + Filtros por Provincia */}
          <div className="bg-white/8 backdrop-blur-md border border-white/15 rounded-3xl p-3.5 sm:p-4 mb-5 space-y-3 shadow-lg">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-200/70"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'Search beach, volcano, waterfall, town...'
                    : 'Buscá playa, volcán, catarata o provincia...'
                }
                className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-black/30 border border-white/15 text-sm font-semibold text-white placeholder:text-emerald-100/50 focus:outline-none focus:border-amber-300/70"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full bg-white/10 hover:bg-white/20 text-white/80 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Chips horizontales de provincias */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setProvinceFilter('ICONIC');
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  provinceFilter === 'ICONIC' && !searchQuery
                    ? 'bg-amber-300 text-stone-950 shadow-sm'
                    : 'bg-white/10 text-emerald-100 hover:bg-white/15'
                }`}
              >
                ⭐ {isEn ? `Top ${iconicLugares.length}` : `Destacados (${iconicLugares.length})`}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setProvinceFilter('ALL');
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  provinceFilter === 'ALL' && !searchQuery
                    ? 'bg-emerald-400 text-stone-950 shadow-sm'
                    : 'bg-white/10 text-emerald-100 hover:bg-white/15'
                }`}
              >
                🗺️ {isEn ? `All (${lugares.length})` : `Todos (${lugares.length})`}
              </button>

              {COSTA_RICA_PROVINCES.map((prov) => (
                <button
                  key={prov.key}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setProvinceFilter(prov.key);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    provinceFilter === prov.key && !searchQuery
                      ? 'bg-white text-stone-950 shadow-sm'
                      : 'bg-white/10 text-emerald-100 hover:bg-white/15'
                  }`}
                >
                  {prov.label}
                </button>
              ))}
            </div>
          </div>

          {/* Barra meta de resultados */}
          <div className="flex items-center justify-between text-xs text-emerald-200/80 font-bold mb-3 px-1">
            <span>
              {searchQuery
                ? isEn
                  ? `${visibleLugares.length} matches found`
                  : `${visibleLugares.length} resultados encontrados`
                : provinceFilter === 'ICONIC'
                ? isEn
                  ? 'Most iconic Costa Rica spots — tap the ones you visited'
                  : 'Los más icónicos de Costa Rica — tocá los que visitaste'
                : isEn
                ? `Showing ${visibleLugares.length} destinations`
                : `Mostrando ${visibleLugares.length} destinos`}
            </span>

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>{isEn ? 'Clear' : 'Limpiar'}</span>
              </button>
            )}
          </div>

          {/* Grid móvil-first de Destinos */}
          {visibleLugares.length === 0 ? (
            <div className="rounded-3xl bg-white/6 border border-white/12 p-10 text-center">
              <p className="text-3xl mb-2">🔍</p>
              <p className="font-extrabold text-white text-base">
                {isEn ? 'No destinations match that search' : 'No encontramos ese destino'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setProvinceFilter('ALL');
                }}
                className="mt-3 px-4 py-2 rounded-xl bg-amber-300 text-stone-950 font-black text-xs cursor-pointer"
              >
                {isEn ? 'Browse all destinations' : 'Ver todos los destinos'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-3.5">
              {visibleLugares.map((lugar, index) => {
                const isSelected = selectedIds.includes(lugar.id);
                const thumbUrl = getThumbnailForWrappedLugar(lugar);
                const placeName = isEn && lugar.nombre_en ? lugar.nombre_en : lugar.nombre;

                return (
                  <button
                    key={lugar.id}
                    type="button"
                    onClick={() => togglePlace(lugar.id)}
                    aria-pressed={isSelected}
                    className={`group relative text-left rounded-2xl p-1.5 pb-2.5 border-2 transition-all duration-200 active:scale-[0.97] cursor-pointer flex flex-col ${
                      isSelected
                        ? 'border-amber-300 bg-gradient-to-b from-amber-300/20 via-emerald-900/90 to-emerald-950/95 shadow-[0_0_26px_-4px_rgba(251,191,36,0.65)] scale-[1.015]'
                        : 'border-white/14 bg-white/[0.06] hover:bg-white/[0.11] hover:border-white/30 shadow-md'
                    }`}
                  >
                    {/* Postal vertical completa 2:3 (sin recortar el título ilustrado) */}
                    <div className="relative w-full">
                      <WrappedPostcardImage
                        src={thumbUrl}
                        alt={placeName}
                        isSelected={isSelected}
                        priority={index < 8}
                      />

                      {/* Sello de selección en la esquina superior derecha */}
                      <span
                        className={`absolute top-2 right-2 z-10 w-7 h-7 rounded-full flex items-center justify-center border-2 transition-all duration-200 ${
                          isSelected
                            ? 'bg-amber-300 border-white text-stone-950 scale-110 shadow-[0_4px_12px_rgba(0,0,0,0.45)]'
                            : 'bg-black/45 backdrop-blur-xs border-white/60 text-transparent group-hover:border-amber-200'
                        }`}
                      >
                        <Check size={15} strokeWidth={3.2} />
                      </span>

                      {/* Etiqueta sutil de estado "Visitado" al seleccionar */}
                      {isSelected && (
                        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 px-2.5 py-0.5 rounded-full bg-amber-300 text-stone-950 text-[9px] font-black uppercase tracking-wider shadow-md whitespace-nowrap">
                          {isEn ? '✓ Visited' : '✓ Visitado'}
                        </span>
                      )}
                    </div>

                    {/* Pie compacto debajo del arte (sin tapar la ilustración) */}
                    <div className="pt-2 px-1 flex-1 flex flex-col justify-between gap-0.5">
                      <p className="text-[11px] sm:text-xs font-black text-white leading-snug line-clamp-2 flex items-start gap-1">
                        <span className="shrink-0 text-[11px] leading-snug">
                          {getCategoryEmoji(lugar.categoria)}
                        </span>
                        <span className="line-clamp-2">{placeName}</span>
                      </p>
                      <p className="text-[10px] text-emerald-200/75 font-semibold truncate flex items-center gap-1 mt-0.5">
                        <MapPin size={9} className="shrink-0 text-amber-300/80" />
                        <span className="truncate">{lugar.ubicacion}</span>
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Botón para expandir del grupo destacado al catálogo completo */}
          {provinceFilter === 'ICONIC' && !searchQuery && lugares.length > iconicLugares.length && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => setProvinceFilter('ALL')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-extrabold text-xs sm:text-sm transition-all cursor-pointer"
              >
                <Compass size={16} className="text-amber-300" />
                <span>
                  {isEn
                    ? `Show all ${lugares.length} Costa Rica destinations`
                    : `Ver los ${lugares.length - iconicLugares.length} destinos restantes (${lugares.length} total)`}
                </span>
              </button>
            </div>
          )}

          {/* Barra fija inferior con contador y CTA principal */}
          <div className="fixed bottom-0 inset-x-0 z-40 bg-[#0b1c14]/95 backdrop-blur-lg border-t border-white/15 px-4 py-3 shadow-[0_-12px_35px_rgba(0,0,0,0.45)]">
            <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-black text-white leading-tight">
                  {selectedIds.length}{' '}
                  <span className="text-emerald-200 font-bold text-xs sm:text-sm">
                    {isEn
                      ? selectedIds.length === 1
                        ? 'place selected'
                        : 'places selected'
                      : selectedIds.length === 1
                      ? 'lugar seleccionado'
                      : 'lugares seleccionados'}
                  </span>
                </p>
                <p className="text-[11px] font-bold text-amber-300 truncate">
                  {stats.percentage}% • {stats.level.emoji} {localizedLevelTitle}
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoToResult}
                className="px-5 sm:px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-stone-950 font-black text-xs sm:text-sm shadow-[0_8px_24px_-4px_rgba(251,191,36,0.65)] active:scale-95 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span>{isEn ? 'See My 2026 Wrapped' : 'Ver mi Resumen 2026'}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PASOS 2 Y 3: RESULTADO + VISTA PREVIA BLOQUEADA O DESCARGA 1080×1920  */}
      {/* ===================================================================== */}
      {step === 'result' && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8">
          {/* Botón volver a editar */}
          <div className="flex items-center justify-between gap-2 mb-5">
            <button
              type="button"
              onClick={handleBackToSelect}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-extrabold text-white transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>{isEn ? 'Edit my places' : 'Cambiar destinos'}</span>
            </button>

            {isUnlocked && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-extrabold">
                {isSyncing ? (
                  <>
                    <Loader2 size={12} className="animate-spin" />
                    <span>{isEn ? 'Saving postcards...' : 'Guardando postales...'}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={12} />
                    <span>
                      {syncedCount && syncedCount > 0
                        ? isEn
                          ? `${syncedCount} saved to Passport`
                          : `${syncedCount} guardadas en tu Pasaporte`
                        : isEn
                        ? 'Card Unlocked!'
                        : '¡Tarjeta Desbloqueada!'}
                    </span>
                  </>
                )}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
            {/* Columna Izquierda/Superior: Vista Previa Tarjeta 9:16 */}
            <div className="lg:col-span-6 flex justify-center">
              <Wrapped2026Card
                stats={stats}
                username={displayUsername}
                gender={userGender}
                isEn={isEn}
                isLocked={!isUnlocked}
                onUnlockClick={() => {
                  setAuthMode('signup');
                  setShowAuthModal(true);
                }}
              />
            </div>

            {/* Columna Derecha/Inferior: Mensaje de Otico + Acciones (Gancho o Descarga) */}
            <div className="lg:col-span-6 space-y-5">
              {/* Resumen del Nivel Viajero */}
              <div className="rounded-3xl bg-white/8 backdrop-blur-md border border-white/15 p-5 sm:p-6 space-y-3 shadow-xl">
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black uppercase tracking-wider ${stats.level.pillClass}`}
                >
                  <span>{stats.level.emoji}</span>
                  <span>{localizedLevelTitle}</span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                  {isEn ? (
                    <>
                      You explored <span className="text-amber-300">{stats.percentage}%</span> of Costa Rica in 2026!
                    </>
                  ) : (
                    <>
                      ¡Conociste el <span className="text-amber-300">{stats.percentage}%</span> de Costa Rica en 2026!
                    </>
                  )}
                </h2>

                <div className="flex items-start gap-3 bg-black/25 rounded-2xl p-3.5 border border-white/10">
                  <img
                    src={stats.level.oticoImage}
                    alt="Otico"
                    className="w-12 h-12 object-contain shrink-0"
                  />
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-wider text-amber-300 mb-0.5">
                      {isEn ? 'Otico says:' : 'Otico dice:'}
                    </p>
                    <p className="text-xs sm:text-sm text-emerald-50/90 font-medium leading-relaxed">
                      &ldquo;{isEn ? stats.level.oticoMessageEn : stats.level.oticoMessageEs}&rdquo;
                    </p>
                  </div>
                </div>
              </div>

              {/* PASO 2 (NO AUTENTICADO): GANCHO DE REGISTRO */}
              {!isUnlocked ? (
                <div className="rounded-3xl bg-gradient-to-br from-amber-400/15 via-emerald-500/15 to-teal-500/15 border-2 border-amber-300/45 p-5 sm:p-6 space-y-4 shadow-xl">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-300 text-stone-950 flex items-center justify-center shrink-0 shadow-md">
                      <Lock size={20} strokeWidth={2.5} />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-white leading-snug">
                        {isEn
                          ? 'Unlock your 1080×1920 HD Card'
                          : 'Desbloqueá tu Tarjeta HD 1080×1920'}
                      </h3>
                      <p className="text-xs text-emerald-100/85 mt-0.5 leading-relaxed">
                        {isEn
                          ? 'Create your free account to download it without blur, share to Stories/TikTok, and save your postcards.'
                          : 'Creá tu cuenta gratis para descargarla sin desenfoque, subirla a tus Stories/TikTok y guardar tus postales.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signup');
                      setShowAuthModal(true);
                    }}
                    className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-stone-950 font-black text-sm sm:text-[15px] shadow-[0_12px_28px_-6px_rgba(251,191,36,0.65)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles size={18} />
                    <span>
                      {isEn
                        ? 'Sign up free to download your card & save postcards'
                        : 'Registrate gratis para descargar tu tarjeta y guardar tus postales'}
                    </span>
                  </button>

                  <div className="flex items-center justify-between gap-2 text-xs text-emerald-100/80 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Mail size={13} className="text-amber-300" />
                      <span>
                        {isEn ? 'Email & password or Google' : 'Correo y contraseña o Google'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('signin');
                        setShowAuthModal(true);
                      }}
                      className="font-extrabold text-amber-300 hover:underline cursor-pointer"
                    >
                      {isEn ? 'Already have an account?' : '¿Ya tenés cuenta?'}
                    </button>
                  </div>
                </div>
              ) : (
                /* PASO 3 (AUTENTICADO): DESCARGA 1080×1920 + COMPARTIR + PASAPORTE */
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* 1. Descargar Tarjeta HD 1080x1920 */}
                    <button
                      type="button"
                      disabled={isGeneratingPng}
                      onClick={handleDownloadCard}
                      className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 disabled:opacity-60 text-stone-950 font-black text-sm shadow-[0_12px_28px_-6px_rgba(251,191,36,0.65)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isGeneratingPng ? (
                        <Loader2 size={18} className="animate-spin" />
                      ) : (
                        <Download size={18} />
                      )}
                      <span>
                        {isGeneratingPng
                          ? isEn
                            ? 'Generating HD PNG...'
                            : 'Generando PNG HD...'
                          : isEn
                          ? 'Download My 2026 Card'
                          : 'Descargar mi Tarjeta 2026'}
                      </span>
                    </button>

                    {/* 2. Compartir */}
                    <button
                      type="button"
                      disabled={isSharing}
                      onClick={handleShareCard}
                      className="w-full py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-black text-sm shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isSharing ? (
                        <Loader2 size={18} className="animate-spin" />
                      ) : (
                        <Share2 size={18} />
                      )}
                      <span>{isEn ? 'Share' : 'Compartir'}</span>
                    </button>
                  </div>

                  {/* Opción de guardar manual para navegadores de TikTok/iOS */}
                  {generatedDataUrl && (
                    <button
                      type="button"
                      onClick={() => setShowSaveFallbackModal(true)}
                      className="w-full py-2 px-4 rounded-xl bg-white/8 hover:bg-white/12 border border-white/15 text-emerald-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Smartphone size={14} className="text-amber-300" />
                      <span>
                        {isEn
                          ? 'On iPhone / TikTok? Tap here to long-press & save HD image'
                          : '¿En iPhone o TikTok? Tocá aquí para ver y guardar la imagen HD'}
                      </span>
                    </button>
                  )}

                  {/* Botón secundario: Ir a mi Pasaporte en Colectikos */}
                  <Link
                    href={passportHref}
                    className="w-full py-3.5 px-5 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/25 text-white font-extrabold text-sm transition-all flex items-center justify-center gap-2"
                  >
                    <Compass size={17} className="text-amber-300" />
                    <span>
                      {isEn
                        ? 'Go to My Colectikos Passport'
                        : 'Ir a mi Pasaporte en Colectikos'}
                    </span>
                    <ArrowRight size={16} />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL DE REGISTRO CLERK OPTIMIZADO PARA TIKTOK / INSTAGRAM            */}
      {/* ===================================================================== */}
      {showAuthModal && !isUnlocked && (
        <div
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => setShowAuthModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? 'Unlock 2026 Wrapped Card' : 'Desbloquear Tarjeta 2026'}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white text-stone-900 rounded-3xl shadow-2xl overflow-hidden max-h-[94dvh] flex flex-col my-auto"
          >
            {/* Header del modal */}
            <div className="bg-gradient-to-r from-[#13291e] via-[#1c3b2c] to-[#0f241b] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  {isEn ? 'FREE UNLOCK • 1080×1920 HD' : 'DESBLOQUEO GRATIS • 1080×1920 HD'}
                </p>
                <h3 className="text-base sm:text-lg font-black leading-tight">
                  {authMode === 'signup'
                    ? isEn
                      ? 'Create your free account'
                      : 'Creá tu cuenta gratis'
                    : isEn
                    ? 'Sign in to unlock'
                    : 'Ingresá a tu cuenta'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                aria-label="Close"
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Contenido scrollable */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
              {/* Banner amigable para navegador interno de TikTok / Instagram */}
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 flex items-start gap-2.5 text-xs text-emerald-950">
                <Mail size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                <p className="leading-snug font-medium">
                  {isEn ? (
                    <>
                      <strong className="font-extrabold">Opened from TikTok or Instagram?</strong>{' '}
                      Sign up directly with your <strong>email &amp; password</strong> below — it works smoothly without Google WebView errors.
                    </>
                  ) : (
                    <>
                      <strong className="font-extrabold">¿Abriste desde TikTok o Instagram?</strong>{' '}
                      Registrate directo con tu <strong>correo y contraseña</strong> abajo: funciona siempre al instante (Google a veces se bloquea dentro de TikTok).
                    </>
                  )}
                </p>
              </div>

              {/* Switch Registro / Ingreso */}
              <div className="grid grid-cols-2 p-1 bg-stone-100 rounded-xl border border-stone-200">
                <button
                  type="button"
                  onClick={() => setAuthMode('signup')}
                  className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    authMode === 'signup'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {isEn ? 'Sign up free' : 'Crear cuenta gratis'}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('signin')}
                  className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    authMode === 'signin'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {isEn ? 'I have an account' : 'Ya tengo cuenta'}
                </button>
              </div>

              {authMode === 'signup' ? (
                <div className="space-y-2.5">
                  <label className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded text-emerald-600 border-stone-300 focus:ring-emerald-500"
                    />
                    <span className="leading-snug">
                      {isEn ? (
                        <>
                          I accept the{' '}
                          <Link
                            href="/en/terminos"
                            target="_blank"
                            className="text-emerald-700 font-bold underline"
                          >
                            Terms of Use
                          </Link>
                        </>
                      ) : (
                        <>
                          Acepto los{' '}
                          <Link
                            href="/terminos"
                            target="_blank"
                            className="text-emerald-700 font-bold underline"
                          >
                            Términos de Uso
                          </Link>
                        </>
                      )}
                    </span>
                  </label>

                  <div className="relative">
                    <div className={!acceptedTerms ? 'opacity-50 pointer-events-none' : ''}>
                      <SignUp
                        routing="hash"
                        fallbackRedirectUrl={unlockedRedirectPath}
                        forceRedirectUrl={unlockedRedirectPath}
                        appearance={clerkAppearance}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <SignIn
                  routing="hash"
                  fallbackRedirectUrl={unlockedRedirectPath}
                  forceRedirectUrl={unlockedRedirectPath}
                  appearance={clerkAppearance}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL FALLBACK PARA GUARDAR IMAGEN HD EN IPHONE / TIKTOK WEBVIEW      */}
      {/* ===================================================================== */}
      {showSaveFallbackModal && generatedDataUrl && (
        <div
          className="fixed inset-0 z-[125] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowSaveFallbackModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-stone-900 border border-white/20 rounded-3xl p-4 text-center space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-wider text-amber-300">
                {isEn ? 'HD Card 1080×1920' : 'Tarjeta HD 1080×1920'}
              </p>
              <button
                type="button"
                onClick={() => setShowSaveFallbackModal(false)}
                className="p-1.5 rounded-full bg-white/10 text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-emerald-100 font-medium">
              {isEn
                ? 'Press and hold the image below and tap "Save to Photos"!'
                : '¡Mantené presionada la imagen de abajo y tocá "Guardar en Fotos"!'}
            </p>

            <div className="max-h-[65dvh] overflow-y-auto rounded-2xl border border-white/15">
              <img
                src={generatedDataUrl}
                alt="Colectikos Resumen Viajero 2026"
                className="w-full h-auto rounded-2xl"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowSaveFallbackModal(false)}
              className="w-full py-2.5 rounded-xl bg-amber-300 text-stone-950 font-black text-xs cursor-pointer"
            >
              {isEn ? 'Done' : 'Listo'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
