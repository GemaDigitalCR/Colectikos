"use client";

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useDictionary } from '../context/DictionaryContext';
import { useProgress } from '../context/ProgressContext';
import { Lugar } from '../data/mockData';
import { MapPin, CheckCircle2, Navigation2, XCircle, Lock, BookOpen, Flag, PawPrint, X, Info, Eye, Navigation, Award, Compass, Store, Camera, Upload } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import toast from 'react-hot-toast';
import UnlockModal from './UnlockModal';
import MemoriesModal from './MemoriesModal';
import ComplementosModal from './ComplementosModal';
import SwapPuzzle from './SwapPuzzle';
import ConfirmRemoveModal from './ConfirmRemoveModal';
import { solvePuzzleAndAwardXP } from '../actions/gamification';
import { useLugaresData } from '../context/LugaresContext';
import { getProvincesForLugar } from '../utils/getLugares';
import { getPlaceUnlockMode } from '../utils/modeHelper';
import { getShortPlaceTitle } from '../utils/shortTitle';
import { getPostcardFrameClass } from '../data/pulpeCatalog';

interface PlaceCardProps {
  lugar: Lugar;
  isCompleted: boolean;
  onCheckIn: (id: string) => void;
  isDerivedState?: boolean;
  progressPercentage?: number;
  rotationClass?: string;
  albumMode?: 'illustrations' | 'photos';
}

const getProvinceImage = (provinceId: string, progressPercentage: number) => {
  if (progressPercentage >= 75) {
    return `/images/Postales_Provincias/Postales-provincias-${provinceId}-golden.png`;
  }
  if (progressPercentage >= 50) {
    return `/images/Postales_Provincias/Postales-provincias-${provinceId}-silver.png`;
  }
  if (progressPercentage >= 25) {
    return `/images/Postales_Provincias/Postales-provincias-${provinceId}-bronze.png`;
  }
  return `/images/Postales_Provincias/Postales-provincias-${provinceId}.png`;
};

export default function PlaceCard({ lugar, isCompleted, onCheckIn, isDerivedState, progressPercentage, rotationClass = '', albumMode = 'illustrations' }: PlaceCardProps) {
  const dict = useDictionary();
  const { placeDetails, updatePlaceDetails, bucketList, toggleBucketList, unlockModes, handleCheckInWithMode, updateUnlockMode, handleRate, estampillas, hasReceivedBonusToday, hasRefundedTicketToday, userProfile, equippedCosmetics } = (useProgress() as any);

  const pulpeFrameId = equippedCosmetics?.postcardFrame as string | null | undefined;
  const pulpeFrameClass = getPostcardFrameClass(pulpeFrameId);

  const currentDetails = placeDetails[lugar.id] || { date: '', note: '', isPublic: false };
  const isInBucketList = bucketList?.includes(lugar.id);
  const [isMemoriesOpen, setIsMemoriesOpen] = useState(false);
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
  const [isComplementosOpen, setIsComplementosOpen] = useState(false);
  const dbLugares = useLugaresData();
  const provinceName = getProvincesForLugar(lugar.id, dbLugares).join(' / ');
  
  // Extraer el communityRating del contexto global (ya fue pre-cargado)
  // @ts-ignore
  const allRatings = (useProgress() as any).communityRatings || {};
  const communityRating = allRatings[lugar.id] !== undefined ? allRatings[lugar.id] : null;

  const userRatingsMap = (useProgress() as any).userRatings || {};
  const initialUserRating = userRatingsMap[lugar.id] || 0;

  const [rating, setRating] = useState<number>(initialUserRating);

  useEffect(() => {
    if (userRatingsMap[lugar.id] !== undefined) {
      setRating(userRatingsMap[lugar.id]);
    }
  }, [userRatingsMap, lugar.id]);

  const [isMobileExpanded, setIsMobileExpanded] = useState(false);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [isPuzzleOpen, setIsPuzzleOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const handleSelectMode = async (mode: 'Curioso' | 'Nómada' | 'Conquistador') => {
    setIsUnlockModalOpen(false);
    if (isCompleted) {
      if (updateUnlockMode) {
        await updateUnlockMode(lugar.id, mode);
      }
      toast.success(dict?.categories?.ALL === 'All' ? `Visit mode: ${mode}` : `Modo de visita: ${mode}`, { icon: '✨' });
      return;
    }

    let unlocks = 0;
    if (handleCheckInWithMode) {
      unlocks = await handleCheckInWithMode(lugar.id, mode);
    } else {
      // @ts-ignore
      unlocks = await onCheckIn(lugar.id);
    }
    
    if (unlocks === 3) {
      setIsPuzzleOpen(true);
    } else if (unlocks === 4) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('colectikos-daily-limit-reached'));
      }
    }
  };
  


  const isEnglish = dict?.categories?.ALL === 'All';
  const nameToUse = isEnglish && lugar.nombre_en ? lugar.nombre_en : lugar.nombre;
  const descToUse = isEnglish && lugar.descripcion_en ? lugar.descripcion_en : lugar.descripcion;
  const ubicacionToUse = isEnglish && (lugar as any).ubicacion_en ? (lugar as any).ubicacion_en : lugar.ubicacion;

  // Limpiar el nombre para quitar redundancias
  const cleanName = nameToUse
    .replace(/^Parque Nacional /i, '')
    .replace(/^Volcán /i, '')
    .replace(/ National Park$/i, '')
    .replace(/ Volcano$/i, '');
    
  // Formatear la categoría para mostrarla como etiqueta
  const categoryKey = lugar.categoria as keyof typeof dict.categories;
  const categoryLabel = dict?.categories?.[categoryKey] || lugar.categoria.replace(/_/g, ' ');

  // Slug de provincia determinístico y resiliente
  const getProvinceSlug = (lugarObj: Lugar) => {
    const text = `${lugarObj.nombre || ''} ${lugarObj.nombre_en || ''}`
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (text.includes('san jose')) return 'san-jose';
    if (text.includes('alajuela')) return 'alajuela';
    if (text.includes('cartago')) return 'cartago';
    if (text.includes('heredia')) return 'heredia';
    if (text.includes('guanacaste')) return 'guanacaste';
    if (text.includes('puntarenas')) return 'puntarenas';
    if (text.includes('limon')) return 'limon';

    return (lugarObj.nombre || '')
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
  };

  // Determinar la imagen a mostrar basándose en la categoría, el modo de álbum y el progreso
  const isProv = lugar.categoria === 'PROVINCIA';
  const lang = isEnglish ? 'en' : 'es';
  const isPhotoAlbum = albumMode === 'photos' && !isProv;
  const hasCommunityPhoto = Boolean(lugar.communityImageUrl);
  const polaroidShortTitle = isEnglish
    ? (lugar.communityPhotoShortTitleEn || getShortPlaceTitle(nameToUse, true))
    : (lugar.communityPhotoShortTitle || getShortPlaceTitle(nameToUse, false));
  const photoPositionClass =
    lugar.communityPhotoPosition === 'top'
      ? 'object-top'
      : lugar.communityPhotoPosition === 'bottom'
      ? 'object-bottom'
      : 'object-center';

  const provSlug = isProv ? getProvinceSlug(lugar) : '';
  const displayImage = isProv && progressPercentage !== undefined
    ? getProvinceImage(provSlug, progressPercentage)
    : (isPhotoAlbum && hasCommunityPhoto ? lugar.communityImageUrl! : lugar.imagenUrl);

  const userPlayMode = userProfile?.playMode || (typeof window !== 'undefined' ? (()=>{ try { return JSON.parse(localStorage.getItem('userProfileData') || '{}').playMode; } catch(e){ return null; } })() : null);
  const resolvedMode = isCompleted && !isProv ? getPlaceUnlockMode(lugar, unlockModes, userPlayMode, dbLugares) : null;

  let borderClass = 'border-gray-100';
  let badgeColor = 'border-white bg-white/20 text-white';
  
  let ModeIcon = null;
  let modeLabel = '';
  let modeBadgeClass = '';

  if (isProv && progressPercentage !== undefined) {
    if (progressPercentage >= 75) {
      borderClass = 'border-[#ffd700] shadow-[#ffd700]/30';
      badgeColor = 'border-[#ffd700] bg-[#ffd700]/90 text-stone-900';
    } else if (progressPercentage >= 50) {
      borderClass = 'border-[#c0c0c0] shadow-[#c0c0c0]/30';
      badgeColor = 'border-[#c0c0c0] bg-[#c0c0c0]/80 text-stone-800';
    } else if (progressPercentage >= 25) {
      borderClass = 'border-[#cd7f32] shadow-[#cd7f32]/25';
      badgeColor = 'border-[#cd7f32] bg-[#cd7f32]/80 text-white';
    }
  } else if (resolvedMode === 'Curioso') {
    borderClass = 'border-[#cd7f32]/40 shadow-[#cd7f32]/15';
    badgeColor = 'border-[#cd7f32] bg-[#cd7f32]/80 text-white';
    ModeIcon = Eye;
    modeLabel = (dict?.unlockModal?.curioso || 'Curioso').replace(/^Modo\s+/i, '').replace(/\s+Mode$/i, '');
    modeBadgeClass = 'bg-stone-950/80 border-[#cd7f32]/60 text-amber-200';
  } else if (resolvedMode === 'Nómada') {
    borderClass = 'border-[#c0c0c0] shadow-[#c0c0c0]/20';
    badgeColor = 'border-[#c0c0c0] bg-[#c0c0c0]/80 text-stone-800';
    ModeIcon = Navigation;
    modeLabel = (dict?.unlockModal?.nomada || 'Nómada').replace(/^Modo\s+/i, '').replace(/\s+Mode$/i, '');
    modeBadgeClass = 'bg-stone-950/80 border-stone-300/60 text-stone-200';
  } else if (resolvedMode === 'Conquistador') {
    borderClass = 'border-[#ffd700] shadow-[#ffd700]/30';
    badgeColor = 'border-[#ffd700] bg-[#ffd700]/90 text-stone-900';
    ModeIcon = Award;
    modeLabel = (dict?.unlockModal?.conquistador || 'Conquistador').replace(/^Modo\s+/i, '').replace(/\s+Mode$/i, '');
    modeBadgeClass = 'bg-stone-950/85 border-[#ffd700]/70 text-amber-300';
  }

  const provinceFooterBlock = (
    <div className="pt-1 sm:pt-2 pb-0.5 px-0.5 sm:px-1 flex justify-between items-center w-full mt-0.5 overflow-hidden gap-1">
      <div className="flex items-center gap-1 min-w-0">
        <span className="text-[7px] sm:text-[9px] font-extrabold uppercase tracking-widest text-stone-400 shrink-0">
          {dict?.categories?.ALL === 'All' ? 'Level:' : 'Nivel:'}
        </span>
        <div className={`flex items-center gap-0.5 sm:gap-1 px-1.5 py-0.5 rounded-full border shadow-xs ${
          (progressPercentage ?? 0) >= 75
            ? 'bg-amber-50 text-amber-800 border-amber-300'
            : (progressPercentage ?? 0) >= 50
            ? 'bg-slate-100 text-slate-700 border-slate-300'
            : (progressPercentage ?? 0) >= 25
            ? 'bg-amber-100/50 text-[#b45309] border-[#b45309]/30'
            : 'bg-stone-100 text-stone-500 border-stone-200'
        }`}>
          <span className="text-[8px] sm:text-[9px]">
            {(progressPercentage ?? 0) >= 75 ? '🥇' : (progressPercentage ?? 0) >= 50 ? '🥈' : (progressPercentage ?? 0) >= 25 ? '🥉' : '🔒'}
          </span>
          <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-wider truncate">
            {(progressPercentage ?? 0) >= 75
              ? (dict?.map?.gold || 'Oro')
              : (progressPercentage ?? 0) >= 50
              ? (dict?.map?.silver || 'Plata')
              : (progressPercentage ?? 0) >= 25
              ? (dict?.map?.bronze || 'Bronce')
              : (dict?.placeCard?.toCollect || (dict?.categories?.ALL === 'All' ? 'To Collect' : 'Bloqueado'))}
          </span>
        </div>
      </div>

      <div className={`flex items-center gap-0.5 px-2 py-0.5 rounded-full border shadow-inner font-black text-[10px] sm:text-[11px] ${
        (progressPercentage ?? 0) >= 25
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-stone-100 text-stone-600 border-stone-200'
      }`}>
        <span>{progressPercentage ?? 0}%</span>
      </div>
    </div>
  );

  const isDarkPulpeFrame = isCompleted && pulpeFrameId === 'frame_magma';
  const isGoldenPulpeFrame = isCompleted && pulpeFrameId === 'frame_golden';

  const communityRatingBlock = (
    <div className="pt-1.5 sm:pt-2 pb-0.5 px-0.5 sm:px-1 flex justify-between items-center w-full mt-0.5 overflow-hidden gap-1">
      <span
        className={`text-[7.5px] sm:text-[9px] font-extrabold uppercase tracking-widest truncate ${
          isGoldenPulpeFrame
            ? 'text-amber-950/90 drop-shadow-[0_1px_0_rgba(255,255,255,0.45)]'
            : isDarkPulpeFrame
            ? 'text-amber-200/90'
            : 'text-stone-400'
        }`}
      >
        {dict?.placeCard?.community_rating || 'Comunidad:'}
      </span>

      <div
        className={`flex items-center gap-1 px-2 py-0.5 rounded-full border shadow-inner shrink-0 whitespace-nowrap ${
          isGoldenPulpeFrame
            ? 'bg-amber-950/85 border-amber-200/60'
            : 'bg-stone-100 border-stone-200'
        }`}
      >
        <span
          className={`text-[10px] sm:text-[11px] font-bold ${
            isGoldenPulpeFrame ? 'text-amber-100' : 'text-stone-600'
          }`}
        >
          {communityRating === null ? '--' : communityRating.toFixed(1)}
        </span>
        <PawPrint size={10} className="text-emerald-500 fill-emerald-500 shrink-0" />
      </div>
    </div>
  );

  const polaroidHeaderBlock = isPhotoAlbum && hasCommunityPhoto ? (
    <div className="pt-0.5 pb-1 sm:pb-1.5 px-1 text-center">
      <p
        className={`text-[11px] sm:text-sm font-black tracking-tight truncate leading-tight ${
          isGoldenPulpeFrame
            ? 'text-amber-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.5)]'
            : isDarkPulpeFrame
            ? 'text-amber-100'
            : 'text-stone-800'
        }`}
        title={nameToUse}
      >
        {polaroidShortTitle}
      </p>
    </div>
  ) : null;

  const polaroidFooterBlock = (
    <div className="pt-1.5 sm:pt-2 pb-0.5 px-0.5 sm:px-1 flex justify-between items-center w-full mt-0.5 overflow-hidden gap-1">
      <div className="flex items-center gap-1 min-w-0">
        <Camera size={11} className={isGoldenPulpeFrame ? 'text-amber-950 shrink-0' : 'text-emerald-600 shrink-0'} />
        <span
          className={`text-[9px] sm:text-[11px] font-extrabold truncate tracking-tight ${
            isGoldenPulpeFrame
              ? 'text-amber-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.45)]'
              : isDarkPulpeFrame
              ? 'text-amber-100'
              : 'text-stone-700'
          }`}
          title={`@${lugar.communityPhotoAuthor}`}
        >
          @{lugar.communityPhotoAuthor}
        </span>
      </div>

      <div
        className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full border shadow-inner shrink-0 whitespace-nowrap ${
          isGoldenPulpeFrame
            ? 'bg-amber-950/85 border-amber-200/60'
            : 'bg-stone-100 border-stone-200'
        }`}
      >
        <span
          className={`text-[9.5px] sm:text-[11px] font-bold ${
            isGoldenPulpeFrame ? 'text-amber-100' : 'text-stone-600'
          }`}
        >
          {communityRating === null ? '--' : communityRating.toFixed(1)}
        </span>
        <PawPrint size={9.5} className="text-emerald-500 fill-emerald-500 shrink-0" />
      </div>
    </div>
  );

  // Estado Vacío en Álbum de Comunidad (Espacio de postal sin pegar sobre el papel arrugado)
  if (isPhotoAlbum && !hasCommunityPhoto) {
    return (
      <div
        ref={cardRef}
        id={`lugar-${lugar.id}`}
        className={`bg-stone-900/[0.045] backdrop-blur-[0.5px] p-1.5 sm:p-2.5 pb-1 sm:pb-2 rounded-sm border-2 border-dashed border-stone-600/45 shadow-inner flex flex-col group transition-all duration-300 relative ${rotationClass} hover:rotate-0 hover:border-emerald-700/60 hover:bg-white/25`}
      >
        {/* Espaciador superior equivalente al encabezado Polaroid para alinear alturas */}
        <div className="pt-0.5 pb-1 sm:pb-1.5 px-1 text-center">
          <p className="text-[11px] sm:text-sm font-black tracking-tight text-transparent select-none leading-tight" aria-hidden="true">
            &nbsp;
          </p>
        </div>

        <div className="relative aspect-[3/4] w-full flex flex-col items-center justify-between p-2.5 sm:p-4 text-center overflow-hidden border border-dashed border-stone-500/35 rounded-[2px]">
          {/* Esquinas decorativas tipo álbum de fotografías */}
          <span className="pointer-events-none absolute top-1.5 left-1.5 w-2.5 h-2.5 border-t-2 border-l-2 border-stone-700/35" />
          <span className="pointer-events-none absolute top-1.5 right-1.5 w-2.5 h-2.5 border-t-2 border-r-2 border-stone-700/35" />
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-2.5 h-2.5 border-b-2 border-l-2 border-stone-700/35" />
          <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-2.5 h-2.5 border-b-2 border-r-2 border-stone-700/35" />

          {/* Indicador sutil superior si el usuario ya visitó el lugar */}
          <div className="w-full flex items-center justify-end min-h-[18px]">
            {isCompleted && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-700/15 border border-emerald-700/30 text-emerald-900 text-[8px] sm:text-[9px] font-black uppercase tracking-wider">
                <CheckCircle2 size={9} className="shrink-0" />
                <span>{dict?.communityPage?.visitedBadge || (isEnglish ? 'Visited' : 'Visitado')}</span>
              </span>
            )}
          </div>

          {/* Nombre del lugar replicando el álbum original */}
          <div className="flex flex-col items-center justify-center my-auto px-1">
            <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-full border border-dashed border-stone-600/45 bg-white/35 flex items-center justify-center text-stone-600/80 mb-2 sm:mb-3 group-hover:scale-105 transition-transform">
              <Camera className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <h3
              className="text-stone-900 font-extrabold text-xs sm:text-base leading-snug line-clamp-3 drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]"
              title={nameToUse}
            >
              {nameToUse}
            </h3>
          </div>

          {/* Invitación sutil para subir la fotografía al repositorio temporal */}
          <Link
            href={`/${lang}/community/subir-foto?lugarId=${lugar.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/80 hover:bg-white text-stone-800 hover:text-emerald-800 border border-stone-400/60 hover:border-emerald-500/70 shadow-xs text-[9px] sm:text-[11px] font-bold transition-all active:scale-95 max-w-full"
          >
            <Upload className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-700 shrink-0" />
            <span className="truncate">
              {dict?.communityPage?.submitPhoto || (isEnglish ? 'Submit my photo' : 'Enviar mi foto')}
            </span>
          </Link>
        </div>

        {/* Pie con misma altura para mantener la cuadrícula perfectamente alineada */}
        <div className="pt-1.5 sm:pt-2 pb-0.5 px-0.5 sm:px-1 flex justify-between items-center w-full mt-0.5 overflow-hidden gap-1">
          <span className="text-[7.5px] sm:text-[9px] font-extrabold uppercase tracking-widest text-stone-600/80 truncate">
            {dict?.communityPage?.noPhotoYet || (isEnglish ? 'No photo yet' : 'Sin foto aún')}
          </span>
          <div className="flex items-center gap-1 bg-white/50 px-1.5 sm:px-2 py-0.5 rounded-full border border-stone-400/40 shrink-0 whitespace-nowrap">
            <span className="text-[9.5px] sm:text-[11px] font-bold text-stone-600">
              {communityRating === null ? '--' : communityRating.toFixed(1)}
            </span>
            <PawPrint size={9.5} className="text-emerald-600 fill-emerald-600 shrink-0" />
          </div>
        </div>
      </div>
    );
  }

  if (isCompleted) {
    return (
      <div 
        ref={cardRef} 
        id={`lugar-${lugar.id}`} 
        className={`${pulpeFrameClass ? pulpeFrameClass : `bg-white border-2 ${borderClass}`} p-1.5 sm:p-2.5 pb-1 sm:pb-2 rounded-sm shadow-lg flex flex-col group transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl relative ${rotationClass} hover:rotate-0 hover:scale-105 hover:z-10 cursor-pointer`}
        onClick={() => setIsMobileExpanded(!isMobileExpanded)}
      >
        
        {/* Remove Button Badge */}
        {!isDerivedState && (
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsRemoveModalOpen(true);
            }}
            className={`absolute -top-2 -right-2 z-40 flex items-center justify-center w-7 h-7 bg-red-500 hover:bg-red-600 text-white rounded-full shadow-md transition-all hover:scale-110 border-2 border-white sm:pointer-events-auto sm:group-hover:opacity-100 ${isMobileExpanded ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
            title={dict?.placeCard?.removeFromAlbum || 'Quitar del Álbum'}
          >
            <X size={14} strokeWidth={3} />
          </button>
        )}

        {/* Botón Sutil Complementos en Postal Desbloqueada */}
        {!isProv && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsComplementosOpen(true);
            }}
            className={`absolute ${isPhotoAlbum && hasCommunityPhoto ? 'top-8 sm:top-10' : 'top-2'} left-2 z-30 flex items-center gap-1 px-2 py-0.5 sm:py-1 bg-stone-900/80 hover:bg-stone-900 text-white rounded-full shadow-md border border-white/20 backdrop-blur-md transition-all hover:scale-105 active:scale-95 group/comp cursor-pointer`}
            title={dict?.placeCard?.complementos || "Complementos"}
          >
            <Compass size={11} className="text-emerald-400 group-hover/comp:rotate-45 transition-transform duration-300" />
            <span className="text-[8px] sm:text-[9px] font-bold tracking-tight">
              {dict?.placeCard?.complementos || "Complementos"}
            </span>
          </button>
        )}

        {/* Botón Directo Proponer Nueva Foto en Polaroid Desbloqueada (Álbum de Comunidad) */}
        {isPhotoAlbum && hasCommunityPhoto && !isProv && (
          <Link
            href={`/${lang}/community/subir-foto?lugarId=${lugar.id}`}
            onClick={(e) => e.stopPropagation()}
            className={`absolute top-8 sm:top-10 right-2 z-30 flex items-center gap-1 px-2 py-0.5 sm:py-1 bg-stone-900/80 hover:bg-amber-500 text-amber-200 hover:text-stone-950 rounded-full shadow-md border border-amber-300/40 backdrop-blur-md transition-all hover:scale-105 active:scale-95 cursor-pointer sm:group-hover:opacity-0 sm:group-hover:pointer-events-none ${isMobileExpanded ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
            title={dict?.communityPage?.submitBetterPhoto || (isEnglish ? 'Suggest new photo' : 'Proponer nueva foto')}
          >
            <Camera size={11} className="shrink-0" />
            <span className="text-[8px] sm:text-[9px] font-bold tracking-tight sm:hidden">
              {isEnglish ? 'Photo' : 'Foto'}
            </span>
            <span className="text-[8px] sm:text-[9px] font-bold tracking-tight hidden sm:inline">
              {isEnglish ? 'Suggest photo' : 'Proponer foto'}
            </span>
          </Link>
        )}

        {polaroidHeaderBlock}

        <div 
          className={`relative aspect-[3/4] w-full overflow-hidden bg-stone-100 flex flex-col shrink-0 ${
            isGoldenPulpeFrame ? 'border border-amber-200/80 shadow-inner' : 'border-2 border-stone-100'
          }`}
        >
          
          <Image 
            src={displayImage} 
            alt={nameToUse}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={`object-cover ${isPhotoAlbum && hasCommunityPhoto ? photoPositionClass : 'object-top'} text-transparent transition-transform duration-700 group-hover:scale-105`} 
          />

          {/* Sello de Modo de Conquista en esquina inferior derecha */}
          {isCompleted && !isProv && ModeIcon && (
            <div className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 z-20">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsUnlockModalOpen(true);
                }}
                className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full border ${modeBadgeClass} shadow-md backdrop-blur-md cursor-pointer hover:scale-110 active:scale-95 transition-all pointer-events-auto`}
                title={dict?.categories?.ALL === 'All' ? "Click to change visit mode" : "Toca para cambiar modo de visita"}
              >
                <ModeIcon size={9} className="sm:w-2.5 sm:h-2.5 shrink-0" strokeWidth={2.5} />
                <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-wider whitespace-nowrap leading-none">
                  {modeLabel}
                </span>
              </button>
            </div>
          )}

          {/* Information Overlay on Hover/Tap */}
          <div 
            className={`absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-900/95 to-stone-900/40 transition-all duration-500 z-30 flex flex-col justify-end sm:pointer-events-auto sm:group-hover:opacity-100 ${isMobileExpanded ? 'opacity-100 pointer-events-auto cursor-pointer' : 'opacity-0 pointer-events-none'}`}
            onClick={(e) => {
              e.stopPropagation();
              setIsMemoriesOpen(true);
            }}
          >
            <div className={`transform transition-transform duration-500 ease-out p-2.5 sm:p-4 md:p-5 overflow-y-auto max-h-full w-full [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-white/20 [&::-webkit-scrollbar-thumb]:rounded-full sm:group-hover:translate-y-0 ${isMobileExpanded ? 'translate-y-0' : 'translate-y-8'}`}>
              {/* Mobile Close Area Hint */}
              <div 
                className="absolute top-1.5 right-1.5 sm:hidden p-1.5 text-white/60 active:text-white/90"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMobileExpanded(false);
                }}
              >
                <X size={15} />
              </div>
              <span className="inline-block px-2 sm:px-2.5 py-0.5 sm:py-1 bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider rounded mb-1 sm:mb-2">
                {categoryLabel}
              </span>
              <h3 className="font-bold text-white text-sm sm:text-xl leading-tight mb-0.5 sm:mb-1 line-clamp-2" title={nameToUse}>
                {cleanName}
              </h3>
              <p className="text-stone-300 text-[10px] sm:text-xs font-medium mb-2 sm:mb-3 flex items-center gap-1 sm:gap-1.5 truncate">
                <MapPin size={12} className="text-cyan-400 shrink-0 sm:w-3.5 sm:h-3.5" /> 
                <span className="truncate">{ubicacionToUse}</span>
              </p>
              
              <p className="hidden sm:block text-stone-200 text-sm mb-3 leading-relaxed font-serif italic line-clamp-3">
                "{descToUse}"
              </p>
              
              <div className="mt-2 sm:mt-4 mb-1 sm:mb-2 flex flex-col gap-1.5 sm:gap-2">
                {!isProv ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsComplementosOpen(true);
                    }}
                    className="w-full bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/40 text-emerald-300 py-2 rounded-lg font-bold shadow-sm transition-all text-xs sm:text-sm flex items-center justify-center gap-2"
                  >
                    <Compass size={15} />
                    {dict?.placeCard?.complementos || 'Complementos'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const hubEl = document.getElementById('hub-aliados-provincia');
                      if (hubEl) {
                        hubEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      } else {
                        window.location.href = `/${dict?.lang === 'en' ? 'en' : 'es'}/provincias`;
                      }
                    }}
                    className="w-full bg-amber-500/30 hover:bg-amber-500/50 border border-amber-400/50 text-amber-200 py-2 rounded-lg font-bold shadow-sm transition-all text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Store size={15} />
                    {dict?.categories?.ALL === 'All' ? 'View Province Partners' : 'Ver Aliados del Ride'}
                  </button>
                )}
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMemoriesOpen(true);
                  }}
                  className="w-full bg-white/10 hover:bg-white/20 border border-white/20 text-white py-2.5 rounded-lg font-bold shadow-sm transition-all text-sm flex items-center justify-center gap-2"
                >
                  <BookOpen size={16} />
                  {dict?.placeCard?.albumNotes || 'Mis Notas'}
                </button>
                {isPhotoAlbum && hasCommunityPhoto && (
                  <Link
                    href={`/${lang}/community/subir-foto?lugarId=${lugar.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 py-1.5 rounded-lg font-bold transition-all text-[11px] flex items-center justify-center gap-1.5"
                  >
                    <Camera size={13} />
                    <span>{dict?.communityPage?.submitBetterPhoto || (isEnglish ? 'Suggest better photo' : 'Proponer nueva foto')}</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
        {isProv ? provinceFooterBlock : (isPhotoAlbum && hasCommunityPhoto ? polaroidFooterBlock : communityRatingBlock)}
      {isPuzzleOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[110] flex flex-col items-center justify-center p-3 sm:p-4 bg-stone-900/80 backdrop-blur-md" onClick={() => setIsPuzzleOpen(false)}>
          <div className="bg-white rounded-[2rem] shadow-2xl p-5 sm:p-6 w-full max-w-sm max-h-[95vh] overflow-y-auto relative flex flex-col" onClick={(e) => e.stopPropagation()}>
            <button 
              onClick={() => setIsPuzzleOpen(false)}
              className="absolute top-4 right-4 z-20 w-8 h-8 flex items-center justify-center text-stone-400 hover:text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-full transition-colors shrink-0"
            >
              <X size={18} />
            </button>
            <div className="mt-1 mb-3 sm:mb-5 text-center shrink-0">
              <h2 className="text-xl sm:text-2xl font-black text-stone-800 tracking-tight leading-tight px-6 sm:px-2">
                {dict?.categories?.ALL === 'All' ? 'Unlock Puzzle!' : '¡Rompecabezas de Desbloqueo!'}
              </h2>
            </div>
            <SwapPuzzle 
              imageUrl={displayImage} 
              onSolve={async () => {
                try {
                  const profileStr = localStorage.getItem('userProfileData');
                  const localUsername = profileStr ? JSON.parse(profileStr).username : undefined;
                  const rawRes = await solvePuzzleAndAwardXP(lugar.id, localUsername);
                  const res = rawRes as any;
                  if (res?.success && res.xpAwarded > 0) {
                    toast.success(dict?.categories?.ALL === 'All' ? `You earned ${res.xpAwarded} XP!` : `¡Ganaste ${res.xpAwarded} XP por resolver el puzzle!`, { icon: '🏆' });
                  } else if (res?.success) {
                    toast.success(dict?.categories?.ALL === 'All' ? "Puzzle solved!" : "¡Puzzle resuelto!", { icon: '🧩' });
                  }
                } catch (e) {
                  console.error(e);
                }
                setTimeout(() => setIsPuzzleOpen(false), 2000);
              }}
            />
          </div>
        </div>,
        document.body
      )}
      <MemoriesModal 
        isOpen={isMemoriesOpen} 
        onClose={() => setIsMemoriesOpen(false)} 
        lugar={lugar}
        isProv={isProv}
        currentDetails={currentDetails}
        updatePlaceDetails={updatePlaceDetails}
        handleRate={handleRate}
        rating={rating}
        currentMode={resolvedMode || 'Curioso'}
        onUpdateMode={(mode) => updateUnlockMode && updateUnlockMode(lugar.id, mode)}
      />
      <ConfirmRemoveModal
        isOpen={isRemoveModalOpen}
        onClose={() => setIsRemoveModalOpen(false)}
        onConfirm={() => onCheckIn(lugar.id)}
        canRefundTicket={!hasRefundedTicketToday}
        isSpanish={dict?.categories?.ALL !== 'All'}
      />
      <ComplementosModal 
        isOpen={isComplementosOpen}
        onClose={() => setIsComplementosOpen(false)}
        lugar={lugar}
        provinceName={provinceName}
        dict={dict}
        lang={dict?.lang === 'en' ? 'en' : 'es'}
      />
      <UnlockModal 
        isOpen={isUnlockModalOpen} 
        onClose={() => setIsUnlockModalOpen(false)} 
        onSelectMode={handleSelectMode} 
        title={dict?.categories?.ALL === 'All' ? "Visit Mode" : "Modo de Visita"}
        subtitle={dict?.categories?.ALL === 'All' ? "Change how you visited this destination:" : "¿Cómo visitaste este destino?"}
      />
      </div>
    );
  }

  const isShowingBonusPrompt = !isDerivedState && estampillas === 0 && !hasReceivedBonusToday;

  // Estado No Completado (Postal Pendiente)
  return (
    <div ref={cardRef} id={`lugar-${lugar.id}`} className={`bg-white p-1.5 sm:p-2.5 pb-1 sm:pb-2 rounded-sm shadow-lg border border-gray-100 flex flex-col group transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl relative ${rotationClass} hover:rotate-0 hover:scale-105 hover:z-10`}>
      {polaroidHeaderBlock}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-stone-200 border-2 border-stone-100 flex flex-col shrink-0">
        
        {/* Dynamic Image with conditional grayscale */}
        <Image 
          src={displayImage} 
          alt={nameToUse}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className={`object-cover ${isPhotoAlbum && hasCommunityPhoto ? photoPositionClass : 'object-top'} text-transparent transition-all duration-700 group-hover:scale-105 ${
            isProv && progressPercentage !== undefined && progressPercentage >= 25
              ? 'grayscale-0 opacity-100 brightness-100' // Sin filtros para los bronces o superiores en estado "Por Coleccionar"
              : 'filter grayscale sepia-[0.2] brightness-50 opacity-70 group-hover:brightness-[0.6]' // Estado gris por defecto
          }`} 
        />

        {/* Botón Sutil Complementos en Postal Pendiente */}
        {!isProv && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsComplementosOpen(true);
            }}
            className="absolute top-2 left-2 z-30 flex items-center gap-1 px-2 py-0.5 sm:py-1 bg-stone-900/80 hover:bg-stone-900 text-white rounded-full shadow-md border border-white/20 backdrop-blur-md transition-all hover:scale-105 active:scale-95 group/comp cursor-pointer"
            title={dict?.placeCard?.complementos || "Complementos"}
          >
            <Compass size={11} className="text-emerald-400 group-hover/comp:rotate-45 transition-transform duration-300" />
            <span className="text-[8px] sm:text-[9px] font-bold tracking-tight">
              {dict?.placeCard?.complementos || "Complementos"}
            </span>
          </button>
        )}

        {/* Flag Icon (Bucket List) */}
        {!isDerivedState && (
          <button 
            onClick={(e) => {
              e.stopPropagation();
              if (toggleBucketList) toggleBucketList(lugar.id);
            }}
            className="absolute top-2 right-2 z-30 p-1.5 transition-all duration-300 hover:scale-110"
            title={isInBucketList ? (dict?.home?.removeFromBucketList || "Quitar de Próximos Destinos") : (dict?.home?.bucketListTitle || "Mis Próximos Destinos")}
          >
            <Flag 
              size={24} 
              className={`transition-colors duration-300 drop-shadow-md ${
                isInBucketList 
                  ? 'text-red-500 fill-current' 
                  : 'text-white/80 fill-transparent stroke-[2] hover:text-white'
              }`} 
            />
          </button>
        )}
        
        {/* Lock icon / Stamp overlay */}
        {!(isProv && progressPercentage !== undefined && progressPercentage >= 25) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-none">
            <div className="w-16 h-16 border-2 border-dashed border-stone-300 rounded-full flex flex-col items-center justify-center mb-3 opacity-60 rotate-[-15deg]">
               <Lock className="text-stone-300 mb-1" size={20} />
            </div>
            <p className="text-stone-300 font-bold uppercase tracking-widest text-[10px] bg-stone-900/60 px-3 py-1 rounded backdrop-blur-sm">{dict?.placeCard?.toCollect || 'Por Coleccionar'}</p>
          </div>
        )}

        {/* Metadata at the bottom */}
        <div className={`absolute bottom-0 inset-x-0 ${isShowingBonusPrompt ? 'p-1.5 sm:p-4' : 'p-2 sm:p-5'} bg-gradient-to-t from-stone-950 via-stone-900/95 to-transparent z-20`}>
          <span className={`${isShowingBonusPrompt ? 'hidden sm:inline-block' : 'inline-block'} px-1.5 sm:px-2.5 py-0.5 bg-stone-700/50 border border-stone-500/30 text-stone-300 text-[7px] sm:text-[9px] font-bold uppercase tracking-wider rounded mb-1 sm:mb-2`}>
            {categoryLabel}
          </span>
          <h3 className={`font-bold text-stone-100 leading-tight ${isShowingBonusPrompt ? 'text-[10px] sm:text-lg truncate sm:line-clamp-2 mb-0.5 sm:mb-0' : 'text-[11px] sm:text-lg line-clamp-2'}`}>{cleanName}</h3>
          
          <p className={`text-stone-400 text-[8px] sm:text-xs font-medium mt-0.5 sm:mt-2 items-center gap-1 sm:gap-1.5 truncate ${isShowingBonusPrompt ? 'hidden sm:flex' : 'flex'}`}>
            <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-stone-500 shrink-0" /> <span className="truncate">{ubicacionToUse}</span>
          </p>
          
          <p className="text-stone-300 text-[8px] sm:text-xs leading-snug italic font-serif mt-1 sm:mt-2.5 hidden sm:-webkit-box sm:line-clamp-3">
            "{descToUse}"
          </p>
          
          {!isDerivedState && estampillas > 0 && (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setIsUnlockModalOpen(true);
              }} 
              className="mt-1.5 sm:mt-4 w-full flex justify-center items-center gap-1 sm:gap-2 text-[9px] sm:text-sm leading-tight font-bold px-1 sm:px-4 py-1.5 sm:py-2 rounded text-white transition-all shadow-md hover:shadow-lg bg-emerald-700 hover:bg-emerald-600"
            >
              <Navigation2 className="w-2.5 h-2.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate hidden sm:inline">{dict?.placeCard?.addToAlbum || 'Pegar Postal'}</span>
              <span className="truncate sm:hidden">{dict?.placeCard?.add || 'Pegar'}</span>
            </button>
          )}

          {isPhotoAlbum && hasCommunityPhoto && !isProv && (
            <Link
              href={`/${lang}/community/subir-foto?lugarId=${lugar.id}`}
              onClick={(e) => e.stopPropagation()}
              className="mt-1 sm:mt-2 w-full bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-200 py-1 sm:py-1.5 rounded font-bold transition-all text-[8.5px] sm:text-[11px] flex items-center justify-center gap-1"
            >
              <Camera className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
              <span className="truncate">
                {dict?.communityPage?.submitBetterPhoto || (isEnglish ? 'Suggest new photo' : 'Proponer nueva foto')}
              </span>
            </Link>
          )}

          {isShowingBonusPrompt && (
            <div className="mt-1 sm:mt-2.5 bg-stone-900/90 sm:bg-stone-800/80 p-2 sm:p-3 rounded-lg border border-stone-600/50 backdrop-blur-md flex flex-col items-center text-center shadow-lg">
              <p className="text-stone-200 text-[8.5px] min-[360px]:text-[9px] sm:text-xs leading-tight sm:leading-snug mb-1.5 sm:mb-2 font-medium">
                {dict?.categories?.ALL === 'All' 
                  ? "We know your collector hunger wants more! 🦥 You've used your 3 daily tickets, but you'll get 3 new ones tomorrow. Rate the places you discovered today and Otico will give you 1 extra ticket to keep playing!" 
                  : "¡Sabemos que tu hambre de coleccionista quiere más! 🦥 Ya usaste tus 3 tiquetes de hoy, pero mañana tendrás 3 nuevos. ¡Califica los sitios que descubriste hoy y Otico te regalará 1 tiquete extra para seguir jugando!"}
              </p>
              <Link 
                href={dict?.categories?.ALL === 'All' ? "/en/destinos-visitados" : "/es/destinos-visitados"} 
                className="w-full py-1.5 sm:py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 text-[9.5px] min-[360px]:text-[10px] sm:text-sm font-bold sm:font-extrabold rounded transition-colors shadow-sm flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <Award size={13} className="sm:w-4 sm:h-4 shrink-0" />
                <span className="truncate">{dict?.categories?.ALL === 'All' ? "Rate a destination" : "Calificar un destino"}</span>
              </Link>
            </div>
          )}
        </div>
      </div>
      {isProv ? provinceFooterBlock : (isPhotoAlbum && hasCommunityPhoto ? polaroidFooterBlock : communityRatingBlock)}
      <UnlockModal 
        isOpen={isUnlockModalOpen} 
        onClose={() => setIsUnlockModalOpen(false)} 
        onSelectMode={handleSelectMode} 
        title={isCompleted ? (dict?.categories?.ALL === 'All' ? "Visit Mode" : "Modo de Visita") : undefined}
        subtitle={isCompleted ? (dict?.categories?.ALL === 'All' ? "Change how you visited this destination:" : "¿Cómo visitaste este destino?") : undefined}
      />
      {isPuzzleOpen && (
        <div className="fixed inset-0 z-[110] flex flex-col items-center justify-center p-3 sm:p-4 bg-stone-900/80 backdrop-blur-md" onClick={() => setIsPuzzleOpen(false)}>
          <div className="bg-white rounded-[2rem] shadow-2xl p-5 sm:p-6 w-full max-w-sm max-h-[95vh] overflow-y-auto relative flex flex-col" onClick={(e) => e.stopPropagation()}>
            <button 
              onClick={() => setIsPuzzleOpen(false)}
              className="absolute top-4 right-4 z-20 w-8 h-8 flex items-center justify-center text-stone-400 hover:text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-full transition-colors shrink-0"
            >
              <X size={18} />
            </button>
            <div className="mt-1 mb-3 sm:mb-5 text-center shrink-0">
              <h2 className="text-xl sm:text-2xl font-black text-stone-800 tracking-tight leading-tight px-6 sm:px-2">
                {dict?.categories?.ALL === 'All' ? 'Unlock Puzzle!' : '¡Rompecabezas de Desbloqueo!'}
              </h2>
            </div>
            <SwapPuzzle 
              imageUrl={displayImage} 
              onSolve={async () => {
                try {
                  const profileStr = localStorage.getItem('userProfileData');
                  const localUsername = profileStr ? JSON.parse(profileStr).username : undefined;
                  const rawRes = await solvePuzzleAndAwardXP(lugar.id, localUsername);
                  const res = rawRes as any;
                  if (res?.success && res.xpAwarded > 0) {
                    toast.success(dict?.categories?.ALL === 'All' ? `You earned ${res.xpAwarded} XP!` : `¡Ganaste ${res.xpAwarded} XP por resolver el puzzle!`, { icon: '🏆' });
                  } else if (res?.success) {
                    toast.success(dict?.categories?.ALL === 'All' ? "Puzzle solved!" : "¡Puzzle resuelto!", { icon: '🧩' });
                  }
                } catch (e) {
                  console.error(e);
                }
                setTimeout(() => setIsPuzzleOpen(false), 2000);
              }}
            />
          </div>
        </div>
      )}
      <ComplementosModal 
        isOpen={isComplementosOpen}
        onClose={() => setIsComplementosOpen(false)}
        lugar={lugar}
        provinceName={provinceName}
        dict={dict}
        lang={dict?.lang === 'en' ? 'en' : 'es'}
      />
    </div>
  );
}
