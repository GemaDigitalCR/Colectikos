"use client";

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Camera, Sparkles, Award, MapPin, Eye } from 'lucide-react';
import { useDictionary } from '../context/DictionaryContext';

interface CommunityAlbumPromoBannerProps {
  filledCount?: number;
  totalCount?: number;
  albumMode?: 'illustrations' | 'photos';
  onSwitchToPhotos?: () => void;
}

export default function CommunityAlbumPromoBanner({
  filledCount = 0,
  totalCount = 0,
  albumMode = 'illustrations',
  onSwitchToPhotos,
}: CommunityAlbumPromoBannerProps) {
  const dict = useDictionary();
  const lang = dict?.lang === 'en' ? 'en' : 'es';
  const isEn = lang === 'en';

  const missingCount = Math.max(0, totalCount - filledCount);
  const progressPct = totalCount > 0 ? Math.min(100, Math.round((filledCount / totalCount) * 100)) : 0;

  return (
    <section
      aria-label={isEn ? 'Community Album Photo Call' : 'Convocatoria Álbum de Comunidad'}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6 md:mb-8 transition-all duration-300"
    >
      <div className="relative overflow-hidden rounded-2xl md:rounded-3xl bg-gradient-to-br from-[#13291e] via-[#1c3b2c] to-[#0f241b] text-white shadow-[0_20px_50px_-15px_rgba(12,28,20,0.65)] border-2 border-amber-300/40">
        {/* Línea decorativa superior estilo marco de madera/oro */}
        <div className="h-1 w-full bg-gradient-to-r from-amber-500/80 via-yellow-300 to-emerald-400/80" />

        {/* Textura sutil de cuadrícula de pizarra que armoniza con el arte */}
        <div
          className="absolute inset-0 pointer-events-none opacity-35"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        />

        {/* Destellos ambientales cálidos */}
        <div className="absolute -left-16 -top-16 w-64 h-64 bg-amber-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -right-12 -bottom-16 w-72 h-72 bg-emerald-400/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 p-5 sm:p-6 md:p-7 lg:p-8 flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-8">
          {/* Izquierda: Arte "De lo Artificial a lo Natural" en marco Polaroid táctil */}
          <div className="flex justify-center lg:justify-start shrink-0">
            <Link
              href={`/${lang}/community/subir-foto`}
              className="group relative block focus:outline-none"
              aria-label={isEn ? 'Upload your photo for the Community Album' : 'Subir tu foto al Álbum de Comunidad'}
            >
              {/* Cinta adhesiva decorativa superior */}
              <span
                aria-hidden="true"
                className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 w-14 h-4 bg-amber-200/80 backdrop-blur-xs rounded-[2px] shadow-xs rotate-1 pointer-events-none"
              />

              {/* Marco blanco estilo Polaroid */}
              <div className="relative bg-[#fbfaf5] p-2 pb-6 rounded-md shadow-[0_14px_30px_-8px_rgba(0,0,0,0.65)] border border-stone-200 transform -rotate-2 group-hover:rotate-0 group-hover:scale-[1.03] transition-all duration-300">
                <div className="relative w-40 h-40 sm:w-44 sm:h-44 lg:w-44 lg:h-44 rounded-[2px] overflow-hidden bg-[#173023] border border-stone-300/70">
                  <Image
                    src="/images/Imagenes_Pagina/artificial_a_natural.JPG"
                    alt={
                      isEn
                        ? 'Help us go from artificial to natural - Community Album'
                        : 'Ayudanos a pasar de lo artificial a lo natural - Álbum de Comunidad'
                    }
                    fill
                    sizes="(max-width: 640px) 176px, 192px"
                    className="object-cover"
                    priority
                  />
                </div>

                {/* Pie manuscrito estilo Polaroid */}
                <p className="absolute bottom-1.5 inset-x-2 text-center text-[10px] font-black tracking-tight text-stone-700 truncate">
                  {isEn ? 'Artificial → Natural 🇨🇷' : 'De lo artificial a lo natural 🇨🇷'}
                </p>

                {/* Sticker flotante */}
                <span className="absolute -top-2.5 -right-2.5 z-20 bg-gradient-to-r from-amber-400 to-yellow-300 text-stone-950 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-md border border-amber-100 flex items-center gap-1">
                  <Sparkles size={10} className="text-amber-800" />
                  <span>{isEn ? 'OPEN CALL' : 'NUEVO'}</span>
                </span>
              </div>
            </Link>
          </div>

          {/* Centro: Copy publicitario persuasivo + beneficios */}
          <div className="flex-1 min-w-0 text-center lg:text-left">
            <div className="inline-flex items-center gap-1.5 bg-amber-300/15 backdrop-blur-md px-3 py-1 rounded-full text-[11px] font-extrabold text-amber-200 tracking-wider uppercase mb-2.5 border border-amber-300/30">
              <Camera size={13} className="text-amber-300" />
              <span>
                {isEn ? 'Community Album • Real Explorer Photos' : 'Álbum de Comunidad • Fotos Reales de Costa Rica'}
              </span>
            </div>

            <h3 className="text-2xl sm:text-3xl lg:text-[32px] font-black leading-[1.12] tracking-tight text-white drop-shadow-sm">
              {isEn ? (
                <>
                  Show Off Your Trips on <span className="text-amber-300">Colectikos!</span>
                </>
              ) : (
                <>
                  ¡Presumí tus paseos en <span className="text-amber-300">Colectikos!</span>
                </>
              )}
            </h3>

            <p className="text-sm sm:text-[15px] text-emerald-50/95 mt-2 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-medium">
              <strong className="text-amber-200 font-extrabold">
                {isEn
                  ? 'Your photos can become the postcard for thousands.'
                  : 'Tus fotos pueden ser la postal de miles.'}
              </strong>{' '}
              {isEn
                ? 'Help us transform every illustration into authentic Costa Rica photography taken by explorers like you — and leave your mark in the album.'
                : 'Ayudanos a llenar el álbum con fotografías reales de nuestros destinos y quedá inmortalizado como el autor oficial de cada postal.'}
            </p>

            {/* Chips de valor / incentivo */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 mt-3.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] sm:text-xs font-bold text-emerald-100">
                <Award size={13} className="text-amber-300 shrink-0" />
                <span>{isEn ? 'Your @username on the Polaroid' : 'Tu @usuario en la Polaroid'}</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] sm:text-xs font-bold text-pink-100">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-pink-300 shrink-0"
                  aria-hidden="true"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
                <span>{isEn ? 'Shout-out on Instagram' : 'Etiqueta en Instagram'}</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] sm:text-xs font-bold text-emerald-100">
                <MapPin size={13} className="text-emerald-300 shrink-0" />
                <span>{isEn ? 'Horizontal or vertical photos' : 'Fotos horizontales o verticales'}</span>
              </span>
            </div>
          </div>

          {/* Derecha: Progreso comunitario en vivo + Botón CTA principal */}
          <div className="flex flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0 lg:min-w-[260px]">
            {totalCount > 0 && (
              <div className="w-full sm:w-auto lg:w-full bg-black/25 backdrop-blur-md rounded-2xl px-4 py-2.5 border border-white/15">
                <div className="flex items-center justify-between gap-3 text-xs font-extrabold">
                  <span className="text-amber-200 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {missingCount > 0
                      ? isEn
                        ? `${missingCount} spots waiting!`
                        : `¡Faltan ${missingCount} destinos!`
                      : isEn
                      ? 'Album complete!'
                      : '¡Álbum completo!'}
                  </span>
                  <span className="text-emerald-200 tabular-nums">
                    {filledCount}/{totalCount}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden mt-1.5">
                  <div
                    className="h-full bg-gradient-to-r from-amber-300 via-yellow-300 to-emerald-400 rounded-full transition-all duration-700"
                    style={{ width: `${Math.max(progressPct, filledCount > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Botón CTA Principal */}
            <Link
              href={`/${lang}/community/subir-foto`}
              className="w-full sm:w-auto lg:w-full px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-200 hover:via-yellow-200 hover:to-amber-300 text-stone-950 font-black text-sm sm:text-[15px] transition-all duration-200 shadow-[0_10px_28px_-6px_rgba(251,191,36,0.65)] hover:shadow-[0_14px_32px_-4px_rgba(251,191,36,0.8)] active:scale-[0.98] flex items-center justify-center gap-2 group"
            >
              <Camera size={18} className="text-stone-900 shrink-0" />
              <span>{isEn ? 'Upload My Photo Now' : 'Subir mi Foto Ahora'}</span>
              <ArrowRight size={17} className="text-stone-900 group-hover:translate-x-1 transition-transform shrink-0" />
            </Link>

            {/* Acceso secundario rápido para ver el Álbum de Fotos */}
            {albumMode === 'illustrations' && onSwitchToPhotos && (
              <button
                type="button"
                onClick={onSwitchToPhotos}
                className="inline-flex items-center justify-center gap-1.5 text-xs font-extrabold text-emerald-200 hover:text-amber-200 transition-colors cursor-pointer py-0.5"
              >
                <Eye size={13} />
                <span className="underline underline-offset-4 decoration-emerald-400/50 hover:decoration-amber-300">
                  {isEn ? 'Explore the Community Photo Album' : 'Ver el Álbum de Fotos de la Comunidad'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
