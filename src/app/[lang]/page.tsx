"use client";

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Palette, Camera, Upload, Sparkles } from 'lucide-react';
import Hero from '../../components/Hero';
import UpcomingRideWidget from '../../components/UpcomingRideWidget';
import CommunityAlbumPromoBanner from '../../components/CommunityAlbumPromoBanner';
import CategoryFilter from '../../components/CategoryFilter';
import ProvinceFilter from '../../components/ProvinceFilter';
import PlaceCard from '../../components/PlaceCard';
import DailyLimitModal from '../../components/DailyLimitModal';

import { useLugaresData } from '../../context/LugaresContext';
import { useProgress } from '../../context/ProgressContext';
import { useDictionary } from '../../context/DictionaryContext';
import { mapLugaresByLocale, getProvincesForLugar } from '../../utils/getLugares';

export default function Home() {
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [activeProvince, setActiveProvince] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LOCKED'>('ALL');
  const [albumMode, setAlbumMode] = useState<'illustrations' | 'photos'>('illustrations');
  const [isMessyView, setIsMessyView] = useState(false);
  const [showDailyLimitModal, setShowDailyLimitModal] = useState(false);

  // Cargar preferencia de álbum (Ilustraciones vs Fotos) desde URL o localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlAlbum = params.get('album');
      if (urlAlbum === 'photos' || urlAlbum === 'illustrations') {
        setAlbumMode(urlAlbum);
        localStorage.setItem('colectikos_album_mode', urlAlbum);
        return;
      }
      const savedMode = localStorage.getItem('colectikos_album_mode');
      if (savedMode === 'photos' || savedMode === 'illustrations') {
        setAlbumMode(savedMode);
      }
    } catch {}
  }, []);

  const handleAlbumModeChange = (mode: 'illustrations' | 'photos') => {
    setAlbumMode(mode);
    try {
      localStorage.setItem('colectikos_album_mode', mode);
    } catch {}
  };
  
  const galleryRef = useRef<HTMLElement>(null);

  const { completedPlaces, handleCheckIn, bucketList, equippedCosmetics } = useProgress();
  const activeAlbumTheme = equippedCosmetics?.albumTheme || null;
  const isDarkAlbumTheme =
    activeAlbumTheme === 'theme_monteverde' || activeAlbumTheme === 'theme_chirripo';

  const albumBackgroundStyle: React.CSSProperties =
    activeAlbumTheme === 'theme_monteverde'
      ? {
          backgroundImage:
            'linear-gradient(165deg, rgba(12, 46, 35, 0.93) 0%, rgba(23, 74, 56, 0.88) 48%, rgba(16, 52, 42, 0.94) 100%), url("/images/Imagenes_Pagina/fondo_pagina.png")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
        }
      : activeAlbumTheme === 'theme_guanacaste'
      ? {
          backgroundImage:
            'linear-gradient(165deg, rgba(255, 237, 213, 0.88) 0%, rgba(253, 186, 116, 0.78) 45%, rgba(251, 146, 60, 0.72) 78%, rgba(244, 114, 182, 0.55) 100%), url("/images/Imagenes_Pagina/fondo_pagina.png")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
        }
      : activeAlbumTheme === 'theme_caribe'
      ? {
          backgroundImage:
            'linear-gradient(165deg, rgba(207, 250, 254, 0.88) 0%, rgba(153, 246, 228, 0.78) 48%, rgba(125, 211, 252, 0.76) 100%), url("/images/Imagenes_Pagina/fondo_pagina.png")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
        }
      : activeAlbumTheme === 'theme_orquidea'
      ? {
          backgroundImage:
            'linear-gradient(165deg, rgba(245, 208, 254, 0.82) 0%, rgba(233, 213, 255, 0.82) 48%, rgba(251, 207, 232, 0.78) 100%), url("/images/Imagenes_Pagina/fondo_pagina.png")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
        }
      : activeAlbumTheme === 'theme_chirripo'
      ? {
          backgroundImage:
            'linear-gradient(165deg, rgba(15, 23, 42, 0.94) 0%, rgba(30, 27, 75, 0.90) 52%, rgba(49, 46, 129, 0.92) 100%), url("/images/Imagenes_Pagina/fondo_pagina.png")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
        }
      : {
          backgroundImage: 'url("/images/Imagenes_Pagina/fondo_pagina.png")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
        };
  const dict = useDictionary();
  const dbLugares = useLugaresData();
  const lang = dict?.lang || 'es';
  const localizedLugares = mapLugaresByLocale(dbLugares, lang);

  // Soporte para selección y navegación directa a postales desde el buscador
  useEffect(() => {
    const handleSelectLugar = (e: any) => {
      const lugarId = e.detail?.lugarId;
      if (!lugarId) return;
      setActiveCategory('ALL');
      setActiveProvince(null);
      setStatusFilter('ALL');
      setTimeout(() => {
        const element = document.getElementById(`lugar-${lugarId}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          element.classList.add('ring-4', 'ring-emerald-400', 'shadow-2xl', 'transition-all', 'duration-500');
          setTimeout(() => {
            element.classList.remove('ring-4', 'ring-emerald-400', 'shadow-2xl');
          }, 2500);
        }
      }, 150);
    };

    window.addEventListener('colectikos-select-lugar', handleSelectLugar);
    window.addEventListener('tico-select-lugar', handleSelectLugar);

    // Revisar hash al cargar la página (ej: #lugar-123)
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#lugar-')) {
      const hashLugarId = window.location.hash.replace('#lugar-', '');
      setActiveCategory('ALL');
      setActiveProvince(null);
      setStatusFilter('ALL');
      setTimeout(() => {
        const element = document.getElementById(`lugar-${hashLugarId}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          element.classList.add('ring-4', 'ring-emerald-400', 'shadow-2xl', 'transition-all', 'duration-500');
          setTimeout(() => {
            element.classList.remove('ring-4', 'ring-emerald-400', 'shadow-2xl');
          }, 2500);
        }
      }, 500);
    }

    return () => {
      window.removeEventListener('colectikos-select-lugar', handleSelectLugar);
      window.removeEventListener('tico-select-lugar', handleSelectLugar);
    };
  }, []);

  // Escuchar el evento de límite diario alcanzado (4to tiquete usado)
  useEffect(() => {
    const handleDailyLimit = () => {
      setShowDailyLimitModal(true);
    };

    window.addEventListener('colectikos-daily-limit-reached', handleDailyLimit);
    return () => {
      window.removeEventListener('colectikos-daily-limit-reached', handleDailyLimit);
    };
  }, []);

  // Lugares contextuales (filtrados por Categoría y Provincia)
  const contextLugares = localizedLugares.filter(l => {
    if (l.categoria === 'PROVINCIA') return false;
    const matchCategory = activeCategory === 'ALL' || l.categoria === activeCategory;
    const matchProvince = !activeProvince || getProvincesForLugar(l.id, dbLugares).includes(activeProvince);
    return matchCategory && matchProvince;
  });

  const totalInContext = contextLugares.length;
  const lockedInContext = contextLugares.filter(l => !completedPlaces.includes(l.id)).length;

  // Filtrado final aplicando estado: Todas o Por Coleccionar
  const filteredLugares = contextLugares.filter(l => {
    if (statusFilter === 'LOCKED') {
      return !completedPlaces.includes(l.id);
    }
    return true;
  });

  // Calcular el progreso por provincia para el mapa
  const progressData: Record<string, { completed: number; total: number; percentage: number }> = {};
  const provinces = ['SAN JOSE', 'ALAJUELA', 'CARTAGO', 'HEREDIA', 'GUANACASTE', 'PUNTARENAS', 'LIMON'];
  
  provinces.forEach(p => progressData[p] = { completed: 0, total: 0, percentage: 0 });
  
  localizedLugares.forEach(lugar => {
    // Para el cálculo de porcentaje, NO contamos a la propia provincia,
    // solo contamos los lugares que pertenecen a ella.
    if (lugar.categoria === 'PROVINCIA') return;

    const provincesForLugar = getProvincesForLugar(lugar.id, dbLugares);
    
    provincesForLugar.forEach(province => {
      if (progressData[province]) {
        progressData[province].total += 1;
        if (completedPlaces.includes(lugar.id)) {
          progressData[province].completed += 1;
        }
      }
    });
  });

  provinces.forEach(p => {
    if (progressData[p].total > 0) {
      progressData[p].percentage = Math.round((progressData[p].completed / progressData[p].total) * 100);
    }
  });


  // Excluir la categoría Provincias del progreso total general
  const baseLugares = localizedLugares.filter(l => l.categoria !== 'PROVINCIA');
  const baseTotalCount = baseLugares.length;
  const baseCompletedCount = baseLugares.filter(l => completedPlaces.includes(l.id)).length;
  const communityPhotosCount = baseLugares.filter(l => Boolean((l as any).communityImageUrl)).length;
  const communityPhotosPercent = baseTotalCount > 0 ? Math.round((communityPhotosCount / baseTotalCount) * 100) : 0;

  return (
    <>
      
      <main 
        className="flex-1 w-full relative min-h-screen transition-colors duration-500"
        style={albumBackgroundStyle}
      >
        <Hero 
          completedCount={baseCompletedCount} 
          totalCount={baseTotalCount} 
          lang={lang}
        />

        <UpcomingRideWidget />

        <CommunityAlbumPromoBanner
          filledCount={communityPhotosCount}
          totalCount={baseTotalCount}
          albumMode={albumMode}
          onSwitchToPhotos={() => {
            handleAlbumModeChange('photos');
            const el = document.getElementById('seccion-logros');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />

        <div id="seccion-logros" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-2 md:mt-4 mb-4 scroll-mt-32 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={`text-2xl md:text-3xl font-extrabold tracking-tight ${isDarkAlbumTheme ? 'text-emerald-50 drop-shadow-sm' : 'text-stone-900'}`}>
                {albumMode === 'photos'
                  ? (dict?.communityPage?.title || (lang === 'en' ? 'Community Album' : 'Álbum de la Comunidad'))
                  : (dict?.home?.yourStickers || 'Tus Postales')}
              </h2>

              {/* Selector de Estado (Visible junto al título en móvil) */}
              <div className="inline-flex md:hidden p-1 bg-stone-200/80 backdrop-blur-sm rounded-2xl border border-stone-300/80 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all duration-200 cursor-pointer ${
                    statusFilter === 'ALL'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span>{dict?.home?.filterAll || (lang === 'en' ? 'All' : 'Todas')}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                    statusFilter === 'ALL' ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-300/70 text-stone-600'
                  }`}>
                    {totalInContext}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('LOCKED')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all duration-200 cursor-pointer ${
                    statusFilter === 'LOCKED'
                      ? 'bg-white text-amber-800 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span className="text-[10px]">🔒</span>
                  <span>{dict?.home?.filterToCollect || (lang === 'en' ? 'To Collect' : 'Por Coleccionar')}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                    statusFilter === 'LOCKED' ? 'bg-amber-100 text-amber-800' : 'bg-stone-300/70 text-stone-600'
                  }`}>
                    {lockedInContext}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {/* SWITCH PRINCIPAL: Prefiero ilustraciones vs Prefiero fotos */}
              <div
                role="tablist"
                aria-label={lang === 'en' ? 'Album visual style' : 'Estilo visual del álbum'}
                className="grid grid-cols-2 sm:inline-flex p-1 bg-white/90 backdrop-blur-md rounded-2xl border-2 border-emerald-600/25 shadow-sm"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={albumMode === 'illustrations'}
                  onClick={() => handleAlbumModeChange('illustrations')}
                  className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 sm:py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all duration-200 cursor-pointer ${
                    albumMode === 'illustrations'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100/80'
                  }`}
                >
                  <Palette size={15} className="shrink-0" />
                  <span className="truncate">
                    {dict?.communityPage?.preferIllustrations || (lang === 'en' ? 'I prefer illustrations' : 'Prefiero ilustraciones')}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={albumMode === 'photos'}
                  onClick={() => handleAlbumModeChange('photos')}
                  className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 sm:py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all duration-200 cursor-pointer ${
                    albumMode === 'photos'
                      ? 'bg-stone-900 text-amber-300 shadow-sm'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100/80'
                  }`}
                >
                  <Camera size={15} className="shrink-0" />
                  <span className="truncate">
                    {dict?.communityPage?.preferPhotos || (lang === 'en' ? 'I prefer photos' : 'Prefiero fotos')}
                  </span>
                </button>
              </div>

              {/* Selector de Estado: Todas vs Por Coleccionar (Desktop) */}
              <div className="hidden md:inline-flex p-1 bg-stone-200/80 backdrop-blur-sm rounded-2xl border border-stone-300/80 shadow-2xs shrink-0">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
                    statusFilter === 'ALL'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span>{dict?.home?.filterAll || (lang === 'en' ? 'All' : 'Todas')}</span>
                  <span className={`text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded-full font-extrabold transition-colors ${
                    statusFilter === 'ALL' ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-300/70 text-stone-600'
                  }`}>
                    {totalInContext}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStatusFilter('LOCKED')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
                    statusFilter === 'LOCKED'
                      ? 'bg-white text-amber-800 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span className="text-xs">🔒</span>
                  <span>{dict?.home?.filterToCollect || (lang === 'en' ? 'To Collect' : 'Por Coleccionar')}</span>
                  <span className={`text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded-full font-extrabold transition-colors ${
                    statusFilter === 'LOCKED' ? 'bg-amber-100 text-amber-800' : 'bg-stone-300/70 text-stone-600'
                  }`}>
                    {lockedInContext}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Barra informativa y progreso del Álbum de Comunidad */}
          {albumMode === 'photos' && (
            <div className="bg-white/85 backdrop-blur-md border border-stone-300/80 rounded-2xl p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-stone-900 text-amber-300 flex items-center justify-center shrink-0 shadow-sm">
                  <Camera size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-sm font-black text-stone-900">
                      {dict?.communityPage?.subtitle1 || (lang === 'en' ? 'Turning the Artificial into Natural.' : 'Convirtiendo lo Artificial en Natural.')}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] sm:text-xs font-extrabold">
                      <Sparkles size={11} />
                      <span>
                        {(dict?.communityPage?.photosCount || (lang === 'en' ? '{filled} of {total} photos' : '{filled} de {total} fotos'))
                          .replace('{filled}', communityPhotosCount.toString())
                          .replace('{total}', baseTotalCount.toString())}
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 w-full max-w-md h-2 bg-stone-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-amber-500 rounded-full transition-all duration-700"
                      style={{ width: `${Math.max(communityPhotosCount > 0 ? 4 : 0, communityPhotosPercent)}%` }}
                    />
                  </div>
                </div>
              </div>

              <Link
                href={`/${lang}/community/subir-foto`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold text-xs sm:text-sm shadow-sm hover:shadow-md transition-all active:scale-95 shrink-0"
              >
                <Upload size={15} />
                <span>{dict?.communityPage?.submitPhoto || (lang === 'en' ? 'Submit my photo' : 'Enviar mi foto')}</span>
              </Link>
            </div>
          )}
        </div>



        <CategoryFilter 
          activeCategory={activeCategory} 
          onSelectCategory={(cat) => {
            setActiveCategory(cat);
            setActiveProvince(null); // Clear province filter to prevent empty results
          }} 
        />
        
        <section ref={galleryRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 md:pb-20 pt-2">
          <div className="mb-4">
            <ProvinceFilter
              activeProvince={activeProvince}
              onSelectProvince={setActiveProvince}
              rightElement={
                <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-full shadow-inner">
                  <span className="text-xs font-semibold text-stone-500 pl-2">
                    {lang === 'en' ? 'Sticker style:' : 'Estilo de pegado:'}
                  </span>
                  <button 
                    onClick={() => setIsMessyView(false)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all duration-300 ${!isMessyView ? 'bg-white text-emerald-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}
                  >
                    {lang === 'en' ? 'Neat' : 'Perfecto'}
                  </button>
                  <button 
                    onClick={() => setIsMessyView(true)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all duration-300 ${isMessyView ? 'bg-white text-emerald-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}
                  >
                    {lang === 'en' ? 'Playful' : 'Desordenado'}
                  </button>
                </div>
              }
            />
          </div>
          <div 
            key={`${activeCategory}-${activeProvince || 'all'}-${statusFilter}`}
            className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6 lg:gap-8"
          >
            {filteredLugares.map((lugar, index) => {
              const isProv = lugar.categoria === 'PROVINCIA';
              const provList = getProvincesForLugar(lugar.id, dbLugares);
              const provinceName = isProv ? provList[0] : provList.join(' / ');
              const progress = progressData[provList[0]]?.percentage || 0;
              const isDerivedCompleted = progress >= 25;
              const rotations = ['-rotate-2', 'rotate-2', '-rotate-1', 'rotate-1', '-rotate-[1.5deg]', 'rotate-[1.5deg]', '-rotate-3', 'rotate-3'];
              const randomRotation = isMessyView ? rotations[index % rotations.length] : 'rotate-0';
              
              return (
                <div 
                  key={lugar.id} 
                  className="animate-fade-in-up opacity-0"
                  style={{ animationDelay: `${index * 75}ms`, animationFillMode: 'forwards' }}
                >
                  <PlaceCard 
                    lugar={lugar}
                    isCompleted={isProv ? isDerivedCompleted : completedPlaces.includes(lugar.id)}
                    isDerivedState={isProv}
                    onCheckIn={handleCheckIn}
                    progressPercentage={isProv ? progress : undefined}
                    rotationClass={randomRotation}
                    albumMode={albumMode}
                  />
                </div>
              );
            })}
          </div>

          {filteredLugares.length === 0 && (
            <div className="text-center py-16 px-6 bg-white/70 backdrop-blur-md rounded-3xl border border-stone-200/80 max-w-md mx-auto my-8 shadow-sm">
              {statusFilter === 'LOCKED' ? (
                <>
                  <span className="text-5xl mb-3 block">🎉</span>
                  <h3 className="text-xl font-bold text-stone-800 mb-1.5">
                    {dict?.home?.allCollectedTitle || (lang === 'en' ? 'All collected here!' : '¡Todo coleccionado aquí!')}
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-600 mb-4">
                    {dict?.home?.allCollectedDesc || (lang === 'en'
                      ? 'You have unlocked every destination in this section. Outstanding explorer!'
                      : 'Ya desbloqueaste todos los destinos de esta sección. ¡Excelente explorador!')}
                  </p>
                  <button
                    onClick={() => setStatusFilter('ALL')}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-xs cursor-pointer"
                  >
                    {dict?.home?.viewAllStickers || (lang === 'en' ? 'View all postcards' : 'Ver todas las postales')}
                  </button>
                </>
              ) : (
                <>
                  <span className="text-5xl mb-4 block opacity-50">🔍</span>
                  <h3 className="text-lg font-semibold text-stone-500">{dict?.home?.noPlaces || 'No hay lugares en esta categoría'}</h3>
                </>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Modal de Límite Diario Alcanzado (4to tiquete) */}
      <DailyLimitModal
        isOpen={showDailyLimitModal}
        onClose={() => setShowDailyLimitModal(false)}
        lang={lang}
      />
    </>
  );
}
