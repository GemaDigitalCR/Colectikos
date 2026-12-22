'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { X, Sparkles, ArrowRight, CheckCircle2, MapPin, Share2 } from 'lucide-react';

const SESSION_KEY = 'colectikos_wrapped_2026_promo_seen_v1';

export default function Wrapped2026PromoModal() {
  const [isOpen, setIsOpen] = useState(false);
  const params = useParams();
  const pathname = usePathname();

  const isEnglish = params?.lang === 'en' || pathname?.startsWith('/en');
  const wrappedHref = isEnglish ? '/en/2026' : '/2026';

  const isAuthPage = Boolean(
    pathname?.includes('/login') || pathname?.includes('/sign-up')
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Nunca mostrar dentro del propio Wrapped 2026 ni en admin o minijuegos
    if (
      pathname?.includes('/2026') ||
      pathname?.includes('/admin') ||
      pathname?.includes('/community/playa') ||
      pathname?.includes('/community/crucetiko') ||
      pathname?.includes('/community/crucetikas') ||
      pathname?.includes('/community/sopitika') ||
      pathname?.includes('/community/parejitikas') ||
      pathname?.includes('/community/preguntikas')
    ) {
      setIsOpen(false);
      return;
    }

    // Mostrar al ingresar a colectikos.com (página principal para registrados,
    // y /login o /sign-up donde Clerk redirige automáticamente a visitantes nuevos)
    const isHomePage = pathname === '/' || pathname === '/es' || pathname === '/en';
    const isEntryRoute = isHomePage || isAuthPage;

    const searchParams = new URLSearchParams(window.location.search);
    const forceShow = searchParams.get('showWrappedModal') === 'true';
    const rawRedirect = searchParams.get('redirect_url') || '';
    const isMetaAdArrival = Boolean(
      searchParams.get('fbclid') ||
        /meta|facebook|instagram|fb|ig/i.test(searchParams.get('utm_source') || '') ||
        /fbclid=|utm_source=(meta|facebook|instagram|fb|ig)/i.test(rawRedirect)
    );

    if (!isEntryRoute && !forceShow) {
      setIsOpen(false);
      return;
    }

    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem(SESSION_KEY) === 'true';
    } catch {
      alreadySeen = false;
    }

    if (alreadySeen && !forceShow && !isMetaAdArrival) {
      return;
    }

    const delay = isMetaAdArrival || forceShow ? 150 : 350;
    const timer = setTimeout(() => {
      setIsOpen(true);
      try {
        sessionStorage.setItem(SESSION_KEY, 'true');
      } catch {
        // Ignorar si sessionStorage está restringido
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [pathname, isAuthPage]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    try {
      sessionStorage.setItem(SESSION_KEY, 'true');
    } catch {}
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('colectikos-wrapped-modal-closed'));
    }
  }, []);

  // Cerrar con tecla Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[130] bg-stone-950/75 backdrop-blur-md flex items-center justify-center p-3.5 sm:p-5 animate-in fade-in duration-200"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wrapped-2026-promo-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[430px] max-h-[92dvh] overflow-y-auto rounded-[2rem] bg-gradient-to-b from-emerald-950 via-[#0a3629] to-stone-950 text-white shadow-[0_28px_80px_rgba(0,0,0,0.65)] border border-emerald-400/30"
      >
        {/* Brillos decorativos tropicales */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full bg-amber-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 w-56 h-56 rounded-full bg-emerald-400/20 blur-3xl"
        />

        {/* Botón cerrar */}
        <button
          type="button"
          onClick={handleClose}
          aria-label={isEnglish ? 'Close modal' : 'Cerrar ventana'}
          className="absolute top-3.5 right-3.5 z-20 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/85 hover:text-white border border-white/15 transition-colors cursor-pointer"
        >
          <X size={18} />
        </button>

        <div className="relative z-10 px-5 pt-6 pb-5 sm:px-7 sm:pt-7 sm:pb-6 flex flex-col items-center text-center">
          {/* Etiqueta superior */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 text-[11px] font-black uppercase tracking-wider mb-3.5">
            <Sparkles size={13} className="text-amber-300 shrink-0" />
            <span>
              {isEnglish ? '2026 Costa Rica Wrapped' : 'Tu Resumen Viajero 2026'}
            </span>
          </div>

          {/* Visual protagonista: Otico + tarjeta 2026 */}
          <div className="relative mb-3.5 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-amber-300/15 blur-2xl scale-90" />
            <img
              src="/images/Imagenes_Pagina/Otico_de_viaje.png"
              alt="Otico Colectikos 2026"
              className="relative w-28 h-28 sm:w-32 sm:h-32 object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.45)] select-none"
            />
          </div>

          {/* Titular */}
          <h2
            id="wrapped-2026-promo-title"
            className="text-2xl sm:text-[1.75rem] font-black leading-[1.12] tracking-tight text-white"
          >
            {isEnglish ? (
              <>
                How much of <span className="text-amber-300">Costa Rica</span> did you explore in 2026?
              </>
            ) : (
              <>
                ¿Qué tanto conociste de <span className="text-amber-300">Costa Rica</span> este 2026?
              </>
            )}
          </h2>

          {/* Subtítulo amistoso sin género */}
          <p className="mt-2.5 text-xs sm:text-sm text-emerald-100/90 font-medium leading-relaxed max-w-[340px]">
            {isEnglish
              ? 'Pick the places you visited, discover your travel level, and download your 2026 card ready for Stories.'
              : 'Elegí los lugares que visitaste, descubrí tu nivel viajero y descargá tu tarjeta 2026 lista para compartir en Stories.'}
          </p>

          {/* Beneficios rápidos */}
          <div className="mt-4 w-full grid grid-cols-3 gap-2 text-[10.5px] sm:text-[11px] font-bold">
            <div className="rounded-xl bg-white/[0.07] border border-white/10 px-2 py-2 flex flex-col items-center gap-1 text-emerald-100">
              <CheckCircle2 size={14} className="text-amber-300 shrink-0" />
              <span className="leading-tight">
                {isEnglish ? 'No sign-up' : 'Sin registro'}
              </span>
            </div>
            <div className="rounded-xl bg-white/[0.07] border border-white/10 px-2 py-2 flex flex-col items-center gap-1 text-emerald-100">
              <MapPin size={14} className="text-emerald-300 shrink-0" />
              <span className="leading-tight">
                {isEnglish ? '135+ places' : '135+ destinos'}
              </span>
            </div>
            <div className="rounded-xl bg-white/[0.07] border border-white/10 px-2 py-2 flex flex-col items-center gap-1 text-emerald-100">
              <Share2 size={14} className="text-sky-300 shrink-0" />
              <span className="leading-tight">
                {isEnglish ? '9:16 HD Card' : 'Tarjeta 9:16'}
              </span>
            </div>
          </div>

          {/* CTA principal directa a /2026 (cero fricción de registro) */}
          <Link
            href={wrappedHref}
            onClick={handleClose}
            className="mt-5 w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:from-amber-300 hover:via-yellow-200 hover:to-amber-300 text-stone-950 font-black text-sm sm:text-base shadow-[0_12px_30px_rgba(251,191,36,0.38)] transition-all active:scale-[0.98] flex items-center justify-center gap-2 group"
          >
            <span>
              {isEnglish ? 'Create my 2026 Wrapped' : 'Crear mi Resumen 2026'}
            </span>
            <ArrowRight
              size={18}
              className="transition-transform group-hover:translate-x-0.5 shrink-0"
            />
          </Link>

          {/* Sello de cero fricción */}
          <p className="mt-2.5 text-[11px] font-semibold text-emerald-200/80">
            {isEnglish
              ? '⚡ Free · Takes under 1 minute · No account needed'
              : '⚡ Gratis · Toma menos de 1 minuto · No necesitás crear cuenta'}
          </p>

          {/* Enlace secundario para cerrar */}
          <button
            type="button"
            onClick={handleClose}
            className="mt-3 text-xs font-bold text-white/65 hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
          >
            {isAuthPage
              ? isEnglish
                ? 'Continue to sign in / sign up'
                : 'Continuar al ingreso / registro'
              : isEnglish
              ? 'Not now, explore the album'
              : 'Ahora no, ver mi álbum'}
          </button>
        </div>
      </div>
    </div>
  );
}
