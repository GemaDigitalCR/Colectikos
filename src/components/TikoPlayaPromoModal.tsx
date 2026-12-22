'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { X, Sparkles, ArrowRight } from 'lucide-react';

const SESSION_KEY = 'colectikos_tiko_playa_promo_seen_v1';
const LAST_USER_KEY = 'colectikos_tiko_playa_promo_uid_v1';
const WRAPPED_SESSION_KEY = 'colectikos_wrapped_2026_promo_seen_v1';

// Vigencia automática de 2 semanas: 22 dic 2026 -> 5 ene 2027 23:59:59 hora Costa Rica (UTC-6)
const CAMPAIGN_END_MS = new Date('2027-01-06T05:59:59Z').getTime();

export default function TikoPlayaPromoModal() {
  const [isOpen, setIsOpen] = useState(false);
  const params = useParams();
  const pathname = usePathname();
  const { isLoaded, isSignedIn, user } = useUser();
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isEnglish = params?.lang === 'en' || pathname?.startsWith('/en');
  const playaHref = isEnglish ? '/en/community/playa' : '/es/community/playa';

  const isExcludedRoute = Boolean(
    !pathname ||
    pathname.includes('/2026') ||
    pathname.includes('/admin') ||
    pathname.includes('/login') ||
    pathname.includes('/sign-up') ||
    pathname.includes('/community/playa') ||
    pathname.includes('/community/crucetiko') ||
    pathname.includes('/community/crucetikas') ||
    pathname.includes('/community/sopitika') ||
    pathname.includes('/community/parejitikas') ||
    pathname.includes('/community/preguntikas')
  );

  // Si alguien cierra sesión, limpiamos la bandera de sesión para que al volver a iniciar sesión sí aparezca
  useEffect(() => {
    if (!isLoaded || typeof window === 'undefined') return;
    try {
      const currentUid = isSignedIn && user?.id ? user.id : '';
      const prevUid = sessionStorage.getItem(LAST_USER_KEY) || '';
      if (currentUid !== prevUid) {
        if (currentUid) {
          // Nuevo inicio de sesión detectado
          sessionStorage.removeItem(SESSION_KEY);
        }
        sessionStorage.setItem(LAST_USER_KEY, currentUid);
      }
    } catch {}
  }, [isLoaded, isSignedIn, user?.id]);

  useEffect(() => {
    if (typeof window === 'undefined' || !isLoaded) return;

    const searchParams = new URLSearchParams(window.location.search);
    const forceShow = searchParams.get('showPlayaModal') === 'true';

    // Expiración automática tras 2 semanas (salvo ?showPlayaModal=true para pruebas)
    if (Date.now() > CAMPAIGN_END_MS && !forceShow) {
      setIsOpen(false);
      return;
    }

    if (isExcludedRoute && !forceShow) {
      setIsOpen(false);
      return;
    }

    // No interrumpir tráfico que llega desde Meta Ads al Wrapped 2026
    const rawRedirect = searchParams.get('redirect_url') || '';
    const isMetaAdArrival = Boolean(
      searchParams.get('fbclid') ||
      /meta|facebook|instagram|fb|ig/i.test(searchParams.get('utm_source') || '') ||
      /fbclid=|utm_source=(meta|facebook|instagram|fb|ig)/i.test(rawRedirect)
    );
    if (isMetaAdArrival && !forceShow) {
      return;
    }

    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem(SESSION_KEY) === 'true';
    } catch {
      alreadySeen = false;
    }
    if (alreadySeen && !forceShow) return;

    const openWithDelay = (ms: number) => {
      if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = setTimeout(() => {
        setIsOpen(true);
      }, ms);
    };

    // Si estamos en la portada y Wrapped2026PromoModal todavía no se ha visto en esta sesión,
    // esperamos a que el usuario cierre el de Wrapped para no encimar 2 pop-ups al mismo tiempo.
    const isHomePage = pathname === '/' || pathname === '/es' || pathname === '/en';
    let wrappedAlreadySeen = false;
    try {
      wrappedAlreadySeen = sessionStorage.getItem(WRAPPED_SESSION_KEY) === 'true';
    } catch {
      wrappedAlreadySeen = true;
    }

    const onWrappedClosed = () => {
      let seenNow = false;
      try {
        seenNow = sessionStorage.getItem(SESSION_KEY) === 'true';
      } catch {}
      if (!seenNow && !isExcludedRoute) {
        openWithDelay(260);
      }
    };

    if (isHomePage && !wrappedAlreadySeen && !forceShow) {
      window.addEventListener('colectikos-wrapped-modal-closed', onWrappedClosed);
      return () => {
        window.removeEventListener('colectikos-wrapped-modal-closed', onWrappedClosed);
        if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
      };
    }

    openWithDelay(forceShow ? 150 : 450);

    return () => {
      if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    };
  }, [pathname, isLoaded, isSignedIn, user?.id, isExcludedRoute]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    try {
      sessionStorage.setItem(SESSION_KEY, 'true');
    } catch {}
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  if (!isOpen) return null;

  const highlights = isEnglish
    ? [
        {
          emoji: '🗺️',
          bg: 'bg-emerald-400/20 border-emerald-300/30',
          title: 'Expand your beachfront!',
          desc: 'Clear adjacent jungle plots to more than double the size of your beach.',
        },
        {
          emoji: '⚡',
          bg: 'bg-amber-400/20 border-amber-300/30',
          title: 'Faster pacing + Offline Chest',
          desc: 'Visitors and Tikolones arrive much faster — and your beach keeps earning while you are away.',
        },
        {
          emoji: '♻️',
          bg: 'bg-cyan-400/20 border-cyan-300/30',
          title: 'Clean sand & tip combos (x2 / x3)',
          desc: 'Tap recyclable trash (+25) and golden tip bubbles above your businesses.',
        },
        {
          emoji: '🏳️',
          bg: 'bg-sky-400/20 border-sky-300/30',
          title: 'Ecological Blue Flag & Flash Events',
          desc: 'Earn up to +100% permanent Tikolones plus tour buses, sea turtles (2x) & long weekends (2x).',
        },
        {
          emoji: '📸',
          bg: 'bg-violet-400/20 border-violet-300/30',
          title: '+300 Tikolones per Beach Postcard & Photo Export',
          desc: 'Unlocking any Beach postcard in your album boosts your treasury, and tap 📸 to share your beach!',
        },
      ]
    : [
        {
          emoji: '🗺️',
          bg: 'bg-emerald-400/20 border-emerald-300/30',
          title: '¡Comprá más terreno de playa!',
          desc: 'Despejá la selva contigua para hacer tu playa más del doble de grande frente al mar.',
        },
        {
          emoji: '⚡',
          bg: 'bg-amber-400/20 border-amber-300/30',
          title: 'Ritmo acelerado + Cofre Offline',
          desc: 'Visitantes e ingresos llegan mucho más rápido y tu playa sigue produciendo mientras no estás.',
        },
        {
          emoji: '♻️',
          bg: 'bg-cyan-400/20 border-cyan-300/30',
          title: 'Limpiá la arena y cobrá propinas (x2 / x3)',
          desc: 'Tocá la basurita reciclable (+25) y las burbujas doradas sobre tus comercios.',
        },
        {
          emoji: '🏳️',
          bg: 'bg-sky-400/20 border-sky-300/30',
          title: 'Bandera Azul Ecológica y Eventos Flash',
          desc: 'Ganá hasta +100% permanente, busetas de paseo, desove de tortugas (2x) y finde largo (2x).',
        },
        {
          emoji: '📸',
          bg: 'bg-violet-400/20 border-violet-300/30',
          title: '+300 Tikolones por postales de Playa + Foto',
          desc: 'Cada postal de Playa que desbloqueés en el álbum te regala fondos, y con 📸 compartís tu playa.',
        },
      ];

  return (
    <div
      className="fixed inset-0 z-[128] bg-stone-950/75 backdrop-blur-md flex items-center justify-center p-3.5 sm:p-5 animate-in fade-in duration-200"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tiko-playa-promo-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[440px] max-h-[92dvh] overflow-y-auto rounded-[2rem] bg-gradient-to-b from-emerald-950 via-[#0a3c34] to-stone-950 text-white shadow-[0_28px_80px_rgba(0,0,0,0.68)] border border-emerald-400/30"
      >
        {/* Brillos decorativos tropicales */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-14 w-56 h-56 rounded-full bg-amber-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-12 w-52 h-52 rounded-full bg-teal-400/20 blur-3xl"
        />

        {/* Botón cerrar */}
        <button
          type="button"
          onClick={handleClose}
          aria-label={isEnglish ? 'Close' : 'Cerrar'}
          className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white/90 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="relative z-10 p-5 sm:p-6">
          {/* Encabezado con Otico */}
          <div className="flex items-center gap-3.5 pr-8">
            <img
              src="/assets/playa/otico.png"
              alt="Otico"
              className="w-14 h-14 rounded-2xl bg-emerald-100 border-2 border-amber-400 object-cover shadow-lg shrink-0"
            />
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/40 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                <Sparkles className="w-3 h-3" />
                {isEnglish ? 'Big Update · Tiko Beach' : 'Gran Actualización · Tiko Playa'}
              </span>
              <h2
                id="tiko-playa-promo-title"
                className="mt-1 text-xl sm:text-[22px] font-black leading-tight text-white"
              >
                {isEnglish ? 'Tiko Beach just got upgraded! 🌴' : '¡Tiko Playa se renovó! 🌴'}
              </h2>
            </div>
          </div>

          <p className="mt-3 text-xs sm:text-[13px] leading-relaxed text-emerald-100/90">
            {isEnglish
              ? 'Faster gameplay, interactive rewards, and brand-new beachfront land to expand your Costa Rican paradise:'
              : 'Más ritmo, recompensas interactivas y nuevos lotes de terreno para construir tu propio paraíso costarricense:'}
          </p>

          {/* Lista de novedades */}
          <div className="mt-3.5 space-y-2">
            {highlights.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 rounded-2xl bg-white/[0.07] border border-white/10 px-3 py-2.5"
              >
                <div
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center text-base shrink-0 ${item.bg}`}
                >
                  {item.emoji}
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-white leading-snug">{item.title}</p>
                  <p className="text-[11.5px] text-emerald-100/80 leading-snug mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Botones de acción */}
          <div className="mt-5 flex flex-col gap-2">
            <Link
              href={playaHref}
              onClick={() => {
                handleClose();
                try {
                  localStorage.setItem('tiko_playa_whats_new_v3_seen', '1');
                } catch {}
              }}
              className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-emerald-400 hover:brightness-105 active:scale-[0.99] text-stone-950 font-black text-sm sm:text-[15px] shadow-[0_10px_25px_rgba(245,158,11,0.35)] flex items-center justify-center gap-2 transition-all"
            >
              <span>{isEnglish ? '🏖️ Go to Tiko Beach now' : '🏖️ ¡Ir a mi Tiko Playa ahora!'}</span>
              <ArrowRight className="w-4 h-4 stroke-[2.6]" />
            </Link>
            <button
              type="button"
              onClick={handleClose}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-emerald-200/80 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              {isEnglish ? 'Explore album first' : 'Seguir viendo mi álbum primero'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
