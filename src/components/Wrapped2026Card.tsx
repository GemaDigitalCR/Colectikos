"use client";

import React from 'react';
import { Lock, Sparkles } from 'lucide-react';
import {
  COSTA_RICA_PROVINCES,
  Wrapped2026Stats,
  getCategoryEmoji,
  getLocalizedLevelTitle,
} from '../utils/wrapped2026';
import { getShortPlaceTitle } from '../utils/shortTitle';

interface Wrapped2026CardProps {
  stats: Wrapped2026Stats;
  username?: string | null;
  gender?: string | null;
  isEn: boolean;
  isLocked: boolean;
  onUnlockClick?: () => void;
}

export default function Wrapped2026Card({
  stats,
  username,
  gender,
  isEn,
  isLocked,
  onUnlockClick,
}: Wrapped2026CardProps) {
  const { level } = stats;
  const localizedLevelTitle = getLocalizedLevelTitle(level, isEn, gender);

  return (
    <div className="relative w-full max-w-[340px] sm:max-w-[360px] mx-auto aspect-[9/16] rounded-[2rem] overflow-hidden shadow-[0_24px_65px_-12px_rgba(0,0,0,0.65)] border-2 border-white/25 select-none">
      {/* Fondo degradado dinámico acorde al nivel */}
      <div
        className={`relative w-full h-full bg-gradient-to-br ${level.bgGradientClass} text-white flex flex-col justify-between p-5`}
      >
        {/* Cuadrícula editorial sutil */}
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />

        {/* Orbes de luz */}
        <div
          className="absolute -top-14 -right-14 w-48 h-48 rounded-full blur-3xl pointer-events-none"
          style={{ backgroundColor: level.accentSoftHex }}
        />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-emerald-400/20 blur-3xl pointer-events-none" />

        {/* Contenido de la tarjeta (con blur parcial si está bloqueada) */}
        <div
          className={`relative z-10 flex flex-col justify-between h-full transition-all duration-500 ${
            isLocked ? 'blur-[6px] scale-[0.985] opacity-85 pointer-events-none' : ''
          }`}
        >
          {/* Header */}
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/25 text-[10px] font-black uppercase tracking-wider text-amber-100">
              <span>🇨🇷</span>
              <span>{isEn ? 'YOUR 2026 TRAVEL WRAPPED' : 'TU RESUMEN VIAJERO 2026'}</span>
            </div>
            {username && (
              <p className="text-xs font-extrabold text-white/85 truncate">
                @{username.replace(/^@+/, '')}
              </p>
            )}
          </div>

          {/* Porcentaje Gigante */}
          <div className="text-center my-1">
            <p className="text-[68px] sm:text-[74px] font-black leading-none tracking-tight text-white drop-shadow-[0_8px_20px_rgba(0,0,0,0.45)]">
              {stats.percentage}%
            </p>
            <p
              className="text-sm font-extrabold mt-1"
              style={{ color: level.accentHex }}
            >
              {isEn ? 'of Costa Rica explored in 2026' : 'de Costa Rica explorado en 2026'}
            </p>

            {/* Barra de progreso */}
            <div className="w-full max-w-[250px] mx-auto h-2 bg-white/15 rounded-full overflow-hidden mt-2.5">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${Math.max(stats.percentage, stats.percentage > 0 ? 4 : 0)}%`,
                  background: `linear-gradient(90deg, ${level.accentHex}, #fde047)`,
                }}
              />
            </div>

            <p className="text-[11px] font-bold text-white/80 mt-1.5">
              {isEn
                ? `${stats.selectedCount} of ${stats.totalCount} places • ${stats.provincesVisited.length}/7 provinces`
                : `${stats.selectedCount} de ${stats.totalCount} destinos • ${stats.provincesVisited.length}/7 provincias`}
            </p>
          </div>

          {/* Tarjeta Nivel + Otico */}
          <div
            className="rounded-2xl bg-black/35 backdrop-blur-xs p-3 flex items-center gap-3 border"
            style={{ borderColor: `${level.accentHex}88` }}
          >
            <div className="w-16 h-16 rounded-xl bg-white/10 p-1.5 shrink-0 flex items-center justify-center">
              <img
                src={level.oticoImage}
                alt="Otico"
                className="w-full h-full object-contain drop-shadow-md"
              />
            </div>
            <div className="min-w-0 flex-1 text-left">
              <p
                className="text-[9px] font-black uppercase tracking-wider"
                style={{ color: level.accentHex }}
              >
                {isEn ? 'TRAVELER LEVEL' : 'TU NIVEL VIAJERO'}
              </p>
              <p className="text-base font-black text-white leading-tight truncate">
                {level.emoji} {localizedLevelTitle}
              </p>
              <p className="text-[10px] text-white/85 leading-snug mt-1 line-clamp-3 font-medium">
                &ldquo;{isEn ? level.oticoMessageEn : level.oticoMessageEs}&rdquo;
              </p>
            </div>
          </div>

          {/* Destinos Destacados */}
          <div className="space-y-1.5">
            <p className="text-[9px] font-black uppercase tracking-widest text-white/65 text-center">
              {stats.favoritePlaces.length > 0
                ? isEn
                  ? 'HIGHLIGHTED STOPS 2026'
                  : 'DESTINOS DESTACADOS 2026'
                : isEn
                ? 'NEXT ADVENTURES AWAIT'
                : 'PRÓXIMOS RIDES POR CONQUISTAR'}
            </p>

            {stats.favoritePlaces.length > 0 ? (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  {stats.favoritePlaces.map((place) => (
                    <div
                      key={place.id}
                      className="px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/18 text-[10px] font-extrabold text-white truncate flex items-center gap-1"
                    >
                      <span className="shrink-0">{getCategoryEmoji(place.categoria)}</span>
                      <span className="truncate">
                        {getShortPlaceTitle(
                          isEn && place.nombre_en ? place.nombre_en : place.nombre,
                          isEn
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                {stats.selectedCount > stats.favoritePlaces.length && (
                  <p
                    className="text-[10px] font-extrabold text-center"
                    style={{ color: level.accentHex }}
                  >
                    {isEn
                      ? `+ ${stats.selectedCount - stats.favoritePlaces.length} more destinations`
                      : `+ ${stats.selectedCount - stats.favoritePlaces.length} destinos más`}
                  </p>
                )}
              </>
            ) : (
              <div className="rounded-xl bg-white/8 border border-white/15 py-2.5 px-3 text-center text-[11px] font-bold text-white/85">
                {isEn
                  ? '🏖️ Beaches • 🌋 Volcanoes • 💧 Waterfalls'
                  : '🏖️ Playas • 🌋 Volcanes • 💧 Cataratas'}
              </div>
            )}
          </div>

          {/* 7 Provincias */}
          <div className="space-y-1">
            <p className="text-[8px] font-black uppercase tracking-widest text-white/55 text-center">
              {isEn ? 'PROVINCES VISITED' : 'PROVINCIAS CONQUISTADAS'}
            </p>
            <div className="grid grid-cols-7 gap-1">
              {COSTA_RICA_PROVINCES.map((prov) => {
                const visited = stats.provincesVisited.includes(prov.key);
                return (
                  <div
                    key={prov.key}
                    className="py-1 rounded-lg text-center text-[10px] font-black border transition-colors"
                    style={{
                      backgroundColor: visited ? level.accentHex : 'rgba(255,255,255,0.08)',
                      borderColor: visited ? '#ffffff' : 'rgba(255,255,255,0.16)',
                      color: visited ? '#0c0a09' : 'rgba(255,255,255,0.45)',
                    }}
                  >
                    {prov.short}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer Colectikos */}
          <div className="text-center space-y-1.5 pt-1">
            <img
              src="/images/Imagenes_Pagina/logo_colectikos_oro.PNG"
              alt="Colectikos"
              className="h-7 w-auto object-contain mx-auto drop-shadow-sm"
            />
            <div className="inline-block px-3.5 py-1 rounded-full bg-white text-stone-950 text-[10px] font-black tracking-tight shadow-md">
              {isEn ? 'Make yours at colectikos.com/2026' : 'Hacé el tuyo en colectikos.com/2026'}
            </div>
          </div>
        </div>

        {/* Overlay de bloqueo elegante (Gancho de registro en Paso 2) */}
        {isLocked && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-5 text-center bg-black/30">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-300 to-yellow-500 text-stone-950 flex items-center justify-center shadow-[0_12px_30px_rgba(251,191,36,0.55)] border-2 border-white/70 mb-3">
              <Lock size={28} strokeWidth={2.6} />
            </div>

            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 text-[10px] font-black uppercase tracking-wider mb-2">
              <Sparkles size={11} />
              <span>{isEn ? 'HD Story Card Ready' : 'Tu Tarjeta HD 9:16 está lista'}</span>
            </span>

            <p className="text-lg font-black text-white drop-shadow-md leading-tight max-w-[250px]">
              {`${stats.percentage}% • ${localizedLevelTitle}`}
            </p>

            <p className="text-xs text-white/90 font-medium mt-1.5 max-w-[250px] leading-relaxed">
              {isEn
                ? 'Sign up free in 20 seconds to unlock your 1080×1920 Stories card & save your postcards.'
                : 'Registrate gratis en 20 segundos para desbloquear tu tarjeta 1080×1920 y guardar tus postales.'}
            </p>

            {onUnlockClick && (
              <button
                type="button"
                onClick={onUnlockClick}
                className="mt-4 w-full max-w-[260px] py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-stone-950 font-black text-xs sm:text-sm shadow-xl active:scale-95 transition-all cursor-pointer"
              >
                {isEn ? '🔓 Unlock My 2026 Card Free' : '🔓 Desbloquear mi Tarjeta Gratis'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
