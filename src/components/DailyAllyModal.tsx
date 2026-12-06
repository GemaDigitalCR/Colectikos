"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { X, Sparkles, MapPin, Phone, ExternalLink, Compass, Pause } from 'lucide-react';
import {
  getDailyAlly,
  trackDailyAllyView,
  trackDailyAllyClick,
  DailyAllyPayload,
} from '../actions/sponsors';
import { getCostaRicaDayInfo } from '../utils/dailyAllyRotation';

const AUTO_CLOSE_MS = 7000;
const TICK_MS = 50;

const EXCLUDED_PATH_FRAGMENTS = [
  '/admin',
  '/login',
  '/sign-up',
  '/2026',
  '/community/playa',
  '/community/crucetiko',
  '/community/crucetikas',
  '/community/sopitika',
  '/community/parejitikas',
  '/community/preguntikas',
];

function cleanImageUrl(url?: string | null): string {
  if (!url) return '/images/Postales_Generales/Playas/Postales-playas-coyote.png';
  if (url.startsWith('/Users/')) return '/images/Patrocinadores/Ohana01.webp';
  return url;
}

function getCategoryEmoji(rawCat: string): string {
  const cat = rawCat ? rawCat.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase() : '';
  switch (cat) {
    case 'HOSPEDAJE':
      return '🏨';
    case 'ALIMENTACION':
      return '🍽️';
    case 'TOURS':
      return '🧭';
    case 'ACTIVIDADES':
      return '🎯';
    case 'TRANSPORTE':
      return '🚗';
    case 'SOUVENIRS':
      return '🛍️';
    case 'ONLINE':
    case 'NEGOCIOS_EN_LINEA':
    case 'NEGOCIOS EN LINEA':
      return '💻';
    default:
      return '📍';
  }
}

function getCategoryLabel(rawCat: string, isEn: boolean): string {
  const cat = rawCat ? rawCat.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase() : '';
  if (isEn) {
    switch (cat) {
      case 'HOSPEDAJE':
        return 'Lodging';
      case 'ALIMENTACION':
        return 'Food';
      case 'TOURS':
        return 'Tours';
      case 'ACTIVIDADES':
        return 'Activities';
      case 'TRANSPORTE':
        return 'Transport';
      case 'SOUVENIRS':
        return 'Souvenirs';
      case 'ONLINE':
      case 'NEGOCIOS_EN_LINEA':
      case 'NEGOCIOS EN LINEA':
        return 'Online';
      default:
        return rawCat;
    }
  }
  switch (cat) {
    case 'HOSPEDAJE':
      return 'Hospedaje';
    case 'ALIMENTACION':
      return 'Alimentación';
    case 'TOURS':
      return 'Tours';
    case 'ACTIVIDADES':
      return 'Actividades';
    case 'TRANSPORTE':
      return 'Transporte';
    case 'SOUVENIRS':
      return 'Souvenirs';
    case 'ONLINE':
    case 'NEGOCIOS_EN_LINEA':
    case 'NEGOCIOS EN LINEA':
      return 'En Línea';
    default:
      return rawCat;
  }
}

export default function DailyAllyModal() {
  const params = useParams();
  const pathname = usePathname();
  const { user, isLoaded, isSignedIn } = useUser();

  const lang = params?.lang === 'en' || pathname?.startsWith('/en') ? 'en' : 'es';
  const isEn = lang === 'en';

  const [isOpen, setIsOpen] = useState(false);
  const [payload, setPayload] = useState<DailyAllyPayload | null>(null);
  const [remainingMs, setRemainingMs] = useState(AUTO_CLOSE_MS);
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const [isUserPaused, setIsUserPaused] = useState(false);

  const viewTrackedRef = useRef(false);
  const clickTrackedRef = useRef(false);
  const forcePreviewRef = useRef(false);

  const isPaused = isHoverPaused || isUserPaused;

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  // 1. Verificar elegibilidad (usuario registrado + 1 vez al día CR + sin colisiones)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isLoaded) return;

    const isExcluded = EXCLUDED_PATH_FRAGMENTS.some((frag) => pathname?.includes(frag));
    if (isExcluded) {
      setIsOpen(false);
      return;
    }

    const searchParams = new URLSearchParams(window.location.search);
    const forceShow = searchParams.get('showDailyAlly') === 'true';
    forcePreviewRef.current = forceShow;

    // Solo para usuarios ya registrados con sesión iniciada (salvo preview explícito ?showDailyAlly=true)
    if (!forceShow && (!isSignedIn || !user?.id)) {
      return;
    }

    const storageKey = `colectikos_daily_ally_seen_${user?.id || 'preview'}`;
    const { dateKey: localCrDate } = getCostaRicaDayInfo();

    if (!forceShow) {
      try {
        const lastSeenDate = localStorage.getItem(storageKey);
        if (lastSeenDate === localCrDate) {
          return;
        }
      } catch {
        // Si localStorage falla en modo privado estricto, continuar con precaución
      }
    }

    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let openTimer: ReturnType<typeof setTimeout> | null = null;

    const fetchAndScheduleOpen = async () => {
      try {
        const data = await getDailyAlly();
        if (cancelled || !data || !data.sponsor) return;

        // Doble verificación con la fecha oficial del servidor (CR UTC-6)
        if (!forceShow) {
          try {
            if (localStorage.getItem(storageKey) === data.dateKey) {
              return;
            }
          } catch {}
        }

        const triggerOpen = () => {
          if (cancelled) return;
          setPayload(data);
          setRemainingMs(AUTO_CLOSE_MS);
          setIsHoverPaused(false);
          setIsUserPaused(false);
          clickTrackedRef.current = false;
          setIsOpen(true);

          // Marcar visto hoy y registrar impresión real (no inflar métricas en preview)
          if (!forceShow) {
            try {
              localStorage.setItem(storageKey, data.dateKey);
            } catch {}
            if (!viewTrackedRef.current) {
              viewTrackedRef.current = true;
              void trackDailyAllyView(data.sponsor.id, data.dateKey);
            }
          }
        };

        // Esperar un momento inicial para no colisionar con WelcomeModal / SocialFollowModal
        const initialDelay = forceShow ? 350 : 1200;
        openTimer = setTimeout(() => {
          if (cancelled) return;
          const hasAnotherModal = Boolean(document.querySelector('[aria-modal="true"]'));
          if (!hasAnotherModal) {
            triggerOpen();
            return;
          }

          // Si hay otro modal abierto, esperar educadamente a que el usuario lo cierre
          pollTimer = setInterval(() => {
            if (cancelled) {
              if (pollTimer) clearInterval(pollTimer);
              return;
            }
            const stillOpen = Boolean(document.querySelector('[aria-modal="true"]'));
            if (!stillOpen) {
              if (pollTimer) clearInterval(pollTimer);
              pollTimer = null;
              openTimer = setTimeout(() => {
                triggerOpen();
              }, 500);
            }
          }, 700);
        }, initialDelay);
      } catch (e) {
        // Falla silenciosa: nunca interrumpir la app
        console.error('DailyAllyModal load error:', e);
      }
    };

    void fetchAndScheduleOpen();

    return () => {
      cancelled = true;
      if (openTimer) clearTimeout(openTimer);
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [isLoaded, isSignedIn, user?.id, pathname]);

  // 2. Cuenta regresiva suave de 4 segundos con pausa inteligente
  useEffect(() => {
    if (!isOpen || isPaused) return;

    const interval = setInterval(() => {
      setRemainingMs((prev) => {
        const next = prev - TICK_MS;
        if (next <= 0) {
          clearInterval(interval);
          setIsOpen(false);
          return 0;
        }
        return next;
      });
    }, TICK_MS);

    return () => clearInterval(interval);
  }, [isOpen, isPaused]);

  // 3. Cerrar con tecla Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  const handleCardInteract = () => {
    if (!isUserPaused) {
      setIsUserPaused(true);
    }
  };

  const handleSponsorClick = () => {
    setIsUserPaused(true);
    if (payload?.sponsor?.id && !clickTrackedRef.current && !forcePreviewRef.current) {
      clickTrackedRef.current = true;
      void trackDailyAllyClick(payload.sponsor.id);
    }
  };

  if (!isOpen || !payload?.sponsor) return null;

  const { sponsor } = payload;
  const heroImage = cleanImageUrl(sponsor.imagen1 || sponsor.imagenUrl);
  const description = isEn && sponsor.descripcion_en ? sponsor.descripcion_en : sponsor.descripcion;
  const progressPct = Math.max(0, Math.min(100, (remainingMs / AUTO_CLOSE_MS) * 100));
  const secondsLeft = Math.max(1, Math.ceil(remainingMs / 1000));

  const websiteHref = sponsor.sitioWeb
    ? sponsor.sitioWeb.startsWith('http')
      ? sponsor.sitioWeb
      : `https://${sponsor.sitioWeb}`
    : null;

  const cleanPhoneHref = sponsor.telefono
    ? `tel:${sponsor.telefono.replace(/[^\d+]/g, '')}`
    : null;

  return (
    <div
      className="fixed inset-0 z-[115] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-250"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-ally-title"
        onClick={(e) => {
          e.stopPropagation();
          handleCardInteract();
        }}
        onMouseEnter={() => setIsHoverPaused(true)}
        onMouseLeave={() => setIsHoverPaused(false)}
        className="w-full max-w-[352px] sm:max-w-[385px] max-h-[88dvh] bg-white rounded-3xl overflow-hidden shadow-[0_24px_60px_-15px_rgba(0,0,0,0.6)] border-2 border-amber-300/60 flex flex-col animate-in zoom-in-95 duration-250"
      >
        {/* Barra superior de progreso (7 segundos) */}
        <div className="h-1.5 w-full bg-emerald-950 overflow-hidden shrink-0">
          <div
            className="h-full bg-gradient-to-r from-amber-300 via-yellow-300 to-emerald-400 transition-[width] duration-75 ease-linear"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Encabezado compacto "El Aliado del Día" */}
        <div className="bg-gradient-to-r from-[#13291e] via-[#1c3b2c] to-[#0f241b] text-white px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles size={14} className="text-amber-300 shrink-0" />
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-200 truncate">
              {isEn ? 'Partner of the Day' : 'El Aliado del Día'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                isPaused
                  ? 'bg-amber-400/20 text-amber-200 border-amber-300/40'
                  : 'bg-white/10 text-emerald-100 border-white/15 tabular-nums'
              }`}
            >
              {isPaused ? (
                <>
                  <Pause size={9} />
                  <span>{isEn ? 'Paused' : 'Pausa'}</span>
                </>
              ) : (
                <span>{secondsLeft}s</span>
              )}
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleClose();
              }}
              aria-label={isEn ? 'Close' : 'Cerrar'}
              className="p-1 rounded-full bg-white/10 hover:bg-white/25 text-white/90 hover:text-white transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Hero Visual comprimido sin recortes (aspect 16/8, ideal para celular) */}
        <div className="relative w-full aspect-[16/8] max-h-[155px] bg-stone-950 overflow-hidden shrink-0">
          <Image
            src={heroImage}
            alt=""
            fill
            sizes="390px"
            className="object-cover blur-md opacity-35 scale-110 pointer-events-none"
          />
          <Image
            src={heroImage}
            alt={sponsor.nombre}
            fill
            sizes="390px"
            className="object-contain relative z-10 p-1.5"
            priority
          />
          <div className="absolute top-2.5 left-2.5 z-20 bg-white/92 backdrop-blur-xs px-2.5 py-0.5 rounded-full text-[10px] font-extrabold text-stone-800 shadow-sm flex items-center gap-1">
            <span>{getCategoryEmoji(sponsor.categoria)}</span>
            <span>{getCategoryLabel(sponsor.categoria, isEn)}</span>
          </div>
          <div className="absolute top-2.5 right-2.5 z-20 bg-black/65 backdrop-blur-xs px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white shadow-sm">
            {sponsor.provincia}
          </div>
        </div>

        {/* Cuerpo compacto */}
        <div className="p-4 flex flex-col gap-2.5 overflow-y-auto">
          <div>
            <h2
              id="daily-ally-title"
              className="text-lg sm:text-xl font-black text-emerald-950 leading-tight"
            >
              {sponsor.nombre}
            </h2>
            {sponsor.alcanceNacional && (
              <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                <span>💬</span>
                <span>{isEn ? 'Check zones & availability' : 'Consultá zonas y disponibilidad'}</span>
              </span>
            )}
          </div>

          {description && (
            <p className="text-xs text-stone-600 leading-relaxed italic line-clamp-2 bg-stone-50 border border-stone-100 rounded-xl px-3 py-2">
              &ldquo;{description}&rdquo;
            </p>
          )}

          {/* Dirección y teléfono en formato súper limpio */}
          <div className="space-y-1 text-[11px] text-stone-600 font-medium">
            {sponsor.direccion && (
              <p className="flex items-center gap-1.5 min-w-0">
                <MapPin size={13} className="text-emerald-600 shrink-0" />
                <span className="truncate">{sponsor.direccion}</span>
              </p>
            )}
            {sponsor.telefono && (
              <p className="flex items-center gap-1.5 min-w-0">
                <Phone size={13} className="text-emerald-600 shrink-0" />
                <span className="truncate">{sponsor.telefono}</span>
              </p>
            )}
          </div>

          {/* Botones de acción directa (registran clic de Aliado del Día) */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            {websiteHref ? (
              <a
                href={websiteHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSponsorClick();
                }}
                className="py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5"
              >
                <span>{isEn ? 'Visit Website' : 'Visitar Sitio'}</span>
                <ExternalLink size={13} />
              </a>
            ) : cleanPhoneHref ? (
              <a
                href={cleanPhoneHref}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSponsorClick();
                }}
                className="py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5"
              >
                <Phone size={13} />
                <span>{isEn ? 'Contact' : 'Contactar'}</span>
              </a>
            ) : (
              <Link
                href={`/${lang}/provincias`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSponsorClick();
                  handleClose();
                }}
                className="col-span-2 py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5"
              >
                <Compass size={14} />
                <span>{isEn ? 'View Partner Details' : 'Ver Ficha del Aliado'}</span>
              </Link>
            )}

            {(websiteHref || cleanPhoneHref) && (
              <Link
                href={`/${lang}/provincias`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSponsorClick();
                  handleClose();
                }}
                className="py-2.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-extrabold text-xs transition-colors flex items-center justify-center gap-1.5"
              >
                <Compass size={13} className="text-emerald-700" />
                <span>{isEn ? 'All Partners' : 'Ver Aliados'}</span>
              </Link>
            )}
          </div>

          {/* Nota sutil inferior */}
          <p className="text-[10px] text-center text-stone-400 font-semibold pt-0.5">
            {isPaused
              ? isEn
                ? 'Timer paused · Tap ✕ to close'
                : 'En pausa · Tocá ✕ para cerrar'
              : isEn
              ? 'Tap card to pause · Auto-closes in 7s'
              : 'Tocá la tarjeta para pausar · Se cierra en 7s'}
          </p>
        </div>
      </div>
    </div>
  );
}
