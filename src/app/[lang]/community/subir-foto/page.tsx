"use client";

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams, useSearchParams } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import {
  ArrowLeft,
  Camera,
  Upload,
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  Sparkles,
  PawPrint,
  ImagePlus,
  Loader2,
  Info,
  RefreshCw,
  FolderOpen,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useLugaresData } from '../../../../context/LugaresContext';
import { useProgress } from '../../../../context/ProgressContext';
import { mapLugaresByLocale } from '../../../../utils/getLugares';
import { getShortPlaceTitle } from '../../../../utils/shortTitle';
import {
  uploadCommunitySubmissionPhoto,
  createPhotoSubmission,
  getMyPhotoSubmissions,
  CommunityPhotoSubmissionDTO,
} from '../../../../actions/communityAlbum';
import PolaroidPhotoCropper, { PolaroidPhotoCropperHandle } from '../../../../components/PolaroidPhotoCropper';
import { prepareUploadImage } from '../../../../utils/prepareUploadImage';

function InstagramIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function SubirFotoComunidadContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const lang = params?.lang === 'en' ? 'en' : 'es';
  const isEn = lang === 'en';

  const { user, isLoaded: clerkLoaded } = useUser();
  const { userProfile } = useProgress();
  const dbLugares = useLugaresData();

  const destinations = useMemo(() => {
    const localized = mapLugaresByLocale(dbLugares, lang);
    return localized
      .filter((l) => l.categoria !== 'PROVINCIA')
      .sort((a, b) => a.nombre.localeCompare(b.nombre, lang));
  }, [dbLugares, lang]);

  const initialLugarId = searchParams?.get('lugarId') || '';

  const [selectedLugarId, setSelectedLugarId] = useState<string>(initialLugarId);
  const [placeSearch, setPlaceSearch] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [instagramHandle, setInstagramHandle] = useState<string>('');
  const [shortTitle, setShortTitle] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [consentChecked, setConsentChecked] = useState<boolean>(true);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isPreparingPhoto, setIsPreparingPhoto] = useState<boolean>(false);
  const [photoReadError, setPhotoReadError] = useState<{
    message: string;
    isPermissionIssue: boolean;
    debugInfo?: string;
  } | null>(null);
  const [isStandalonePwa, setIsStandalonePwa] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedSuccess, setSubmittedSuccess] = useState<boolean>(false);

  const [mySubmissions, setMySubmissions] = useState<CommunityPhotoSubmissionDTO[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const filesAltInputRef = useRef<HTMLInputElement>(null);
  const cropperRef = useRef<PolaroidPhotoCropperHandle>(null);
  const previewSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    setIsStandalonePwa(Boolean(standalone));
  }, []);

  // Pre-cargar el lugar desde la URL si viene especificado
  useEffect(() => {
    if (initialLugarId && destinations.some((d) => d.id === initialLugarId)) {
      setSelectedLugarId(initialLugarId);
    }
  }, [initialLugarId, destinations]);

  const selectedLugar = useMemo(
    () => destinations.find((d) => d.id === selectedLugarId) || null,
    [destinations, selectedLugarId]
  );

  const lastAutoFilledKeyRef = useRef<string>('');

  // Auto-sugerir nombre corto únicamente cuando cambia el destino elegido (nunca pisar edición manual)
  useEffect(() => {
    const nextKey = selectedLugar ? `${selectedLugar.id}:${isEn ? 'en' : 'es'}` : '';
    if (nextKey === lastAutoFilledKeyRef.current) return;
    lastAutoFilledKeyRef.current = nextKey;

    if (selectedLugar) {
      setShortTitle(getShortPlaceTitle(selectedLugar.nombre, isEn));
    } else {
      setShortTitle('');
    }
  }, [selectedLugar, isEn]);

  // Pre-cargar el nombre de usuario del explorador
  useEffect(() => {
    let resolved = '';
    if (userProfile?.username) {
      resolved = userProfile.username;
    } else if (user?.username) {
      resolved = user.username;
    } else if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('userProfileData');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.username) resolved = parsed.username;
        }
      } catch {}
    }
    if (resolved && !username) {
      setUsername(resolved);
    }
  }, [userProfile, user, username]);

  // Cargar historial de envíos del usuario
  const loadMySubmissions = async (resolvedUser?: string) => {
    if (!clerkLoaded) return;
    const uname = resolvedUser || username || userProfile?.username || user?.username;
    if (!uname && !user?.id) return;
    setLoadingSubmissions(true);
    try {
      const list = await getMyPhotoSubmissions(uname || undefined, user?.id);
      setMySubmissions(list);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  useEffect(() => {
    if (clerkLoaded && (user?.id || userProfile?.username)) {
      loadMySubmissions(userProfile?.username || user?.username || undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clerkLoaded, user?.id, userProfile?.username]);

  const filteredDestinations = useMemo(() => {
    const q = placeSearch.trim().toLowerCase();
    if (!q) return destinations;
    return destinations.filter(
      (d) =>
        d.nombre.toLowerCase().includes(q) ||
        (d.ubicacion || '').toLowerCase().includes(q)
    );
  }, [destinations, placeSearch]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setIsPreparingPhoto(true);
    setSubmittedSuccess(false);
    setPhotoReadError(null);
    try {
      const { result, error, isPermissionReadError, debugInfo } = await prepareUploadImage(rawFile, isEn);
      if (error || !result) {
        const msg =
          error ||
          (isEn
            ? 'Could not process this image. Please pick a JPG or PNG photo.'
            : 'No pudimos procesar esta foto. Por favor intentá con una foto JPG o PNG.');
        setPhotoReadError({
          message: msg,
          isPermissionIssue: Boolean(isPermissionReadError),
          debugInfo,
        });
        toast.error(msg, { duration: 6000 });
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (filesAltInputRef.current) filesAltInputRef.current.value = '';
        return;
      }

      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }

      setSelectedFile(result.file);
      setPreviewUrl(result.previewUrl);
      setPhotoReadError(null);

      if (result.wasConvertedFromHeic) {
        toast.success(
          isEn
            ? '✨ HEIC photo automatically converted and ready to crop!'
            : '✨ ¡Foto HEIC convertida automáticamente y lista para encuadrar!',
          { duration: 3500 }
        );
      }

      // En móvil, hacer scroll suave al recortador Polaroid para que el usuario encuadre de inmediato
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setTimeout(() => {
          previewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 180);
      }
    } finally {
      setIsPreparingPhoto(false);
    }
  };

  const handleCopyUploadLinkForBrowser = async () => {
    const url =
      typeof window !== 'undefined'
        ? window.location.href
        : `https://colectikos.com/${lang === 'en' ? 'en/' : ''}community/subir-foto`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(
        isEn
          ? '🔗 Link copied! Paste it in Chrome or Safari to upload smoothly.'
          : '🔗 ¡Enlace copiado! Pegalo en Google Chrome para subir tu foto sin bloqueos del celular.',
        { duration: 5000 }
      );
    } catch {
      toast.success(url, { duration: 6000 });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedLugarId) {
      toast.error(isEn ? 'Please choose a destination.' : 'Por favor elige un destino.');
      return;
    }
    if (!username.trim()) {
      toast.error(isEn ? 'Please enter your explorer username.' : 'Por favor ingresa tu nombre de usuario.');
      return;
    }
    if (!selectedFile) {
      toast.error(isEn ? 'Please select a photograph first.' : 'Por favor selecciona una fotografía primero.');
      return;
    }
    if (!consentChecked) {
      toast.error(isEn ? 'Please confirm the photo permission checkbox.' : 'Por favor confirma que autorizas publicar tu fotografía.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Recortar a formato exacto 3:4 (900x1200) y comprimir (~200KB) según el encuadre elegido
      let fileToUpload: File = selectedFile;
      if (cropperRef.current) {
        try {
          const cropped = await cropperRef.current.exportCroppedFile(
            shortTitle.trim() || selectedLugar?.nombre || 'colectikos-photo'
          );
          if (cropped) {
            fileToUpload = cropped;
          }
        } catch (cropErr) {
          console.warn('No se pudo recortar en canvas, usando archivo normalizado:', cropErr);
        }
      }

      // Guardia contra el límite de 4.5 MB de Vercel Serverless
      if (fileToUpload.size > 4 * 1024 * 1024) {
        toast.error(
          isEn
            ? 'The photo is too large to upload directly. Please wait for the Polaroid preview to load or pick a smaller photo.'
            : 'La fotografía es muy pesada para subirse directa. Esperá a que cargue la vista previa Polaroid o probá otra foto.',
          { duration: 6000 }
        );
        setIsSubmitting(false);
        return;
      }

      // 2. Subir archivo recortado y optimizado al repositorio temporal en Vercel Blob
      const formData = new FormData();
      formData.append('file', fileToUpload);

      const uploadRes = await uploadCommunitySubmissionPhoto(formData);
      if (uploadRes.error || !uploadRes.url) {
        toast.error(uploadRes.error || (isEn ? 'Error uploading image.' : 'Error subiendo la imagen.'));
        setIsSubmitting(false);
        return;
      }

      // 3. Registrar en Neon PostgreSQL (tabla CommunityPhotoSubmission)
      const saveRes = await createPhotoSubmission({
        lugarId: selectedLugarId,
        username: username.trim(),
        instagramHandle: instagramHandle.trim() || undefined,
        imageUrl: uploadRes.url,
        shortTitle: shortTitle.trim() || undefined,
        position: 'center',
        note: note.trim() || undefined,
        fallbackClerkId: user?.id,
      });

      if (!saveRes.success) {
        toast.error(saveRes.error || (isEn ? 'Could not save submission.' : 'No se pudo registrar tu envío.'));
        setIsSubmitting(false);
        return;
      }

      toast.success(
        isEn
          ? '🎉 Photo sent! Our team will review it for the Community Album.'
          : '🎉 ¡Foto enviada! La revisaremos pronto para publicarla en el Álbum de la Comunidad.',
        { duration: 6000 }
      );

      setSubmittedSuccess(true);
      setSelectedFile(null);
      setPreviewUrl(null);
      setPhotoReadError(null);
      setNote('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (filesAltInputRef.current) filesAltInputRef.current.value = '';
      await loadMySubmissions(username.trim());
    } catch (err: unknown) {
      console.error('Error enviando foto de comunidad:', err);
      const rawMsg = err instanceof Error ? err.message : '';
      const isPayloadLimit = /413|body exceeded|too large/i.test(rawMsg);
      toast.error(
        isPayloadLimit
          ? isEn
            ? 'The photo file is too large. Please try choosing it again so it compresses properly.'
            : 'La foto era demasiado pesada. Volvé a seleccionarla para comprimirla automáticamente.'
          : isEn
          ? 'Could not send photo. Please check your connection and try again.'
          : 'No pudimos enviar la fotografía. Revisá tu conexión e intentá de nuevo.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main
      className="flex-1 w-full min-h-screen pb-20 relative"
      style={{
        backgroundImage: 'url("/images/Imagenes_Pagina/fondo_pagina.png")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
      }}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
        {/* Navegación superior */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <Link
            href={`/${lang}?album=photos`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/90 hover:bg-white text-stone-700 hover:text-emerald-800 text-xs sm:text-sm font-bold shadow-xs border border-stone-200 transition-all"
          >
            <ArrowLeft size={15} />
            <span>{isEn ? 'Back to Community Album' : 'Volver al Álbum de Comunidad'}</span>
          </Link>
        </div>

        {/* Hero */}
        <div className="bg-gradient-to-br from-stone-900 via-emerald-950 to-stone-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-amber-400/25 mb-8 relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-64 h-64 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-extrabold uppercase tracking-wider mb-3">
              <Camera size={13} />
              <span>{isEn ? 'Community Photo Album' : 'Álbum de la Comunidad'}</span>
            </span>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white mb-2">
              {isEn ? 'Share Your Best Costa Rica Photo!' : '¡Enviá tu Mejor Fotografía de Costa Rica!'}
            </h1>
            <p className="text-stone-300 text-xs sm:text-base max-w-2xl leading-relaxed">
              {isEn
                ? 'Help us build the Community Album. Upload your original photo for any destination—if selected, it will be featured in a Polaroid frame with your @username credit!'
                : 'Ayudanos a llenar el Álbum de la Comunidad. Subí tu fotografía original de cualquier destino; al ser aprobada, aparecerá con marco estilo Polaroid y tu crédito de @usuario.'}
            </p>
          </div>
        </div>

        {/* Aviso si el usuario no ha iniciado sesión */}
        {clerkLoaded && !user && (
          <div className="mb-6 bg-amber-50/95 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-start gap-2.5 text-amber-950 text-xs sm:text-sm font-medium">
              <Info size={18} className="text-amber-600 shrink-0 mt-0.5" />
              <span>
                {isEn
                  ? 'Sign in so your explorer username is pre-filled automatically and you can track your submitted photos.'
                  : 'Iniciá sesión para precargar tu alias de explorador automáticamente y dar seguimiento a tus fotos enviadas.'}
              </span>
            </div>
            <Link
              href={`/${lang}/login`}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs text-center shrink-0 transition-colors"
            >
              {isEn ? 'Sign In' : 'Iniciar Sesión'}
            </Link>
          </div>
        )}

        {/* Formulario + Vista Previa Polaroid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Columna Izquierda: Formulario */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white/95 backdrop-blur-md rounded-3xl p-5 sm:p-7 shadow-lg border border-stone-200/90 space-y-5"
          >
            {submittedSuccess && (
              <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex items-start gap-3">
                <CheckCircle2 className="text-emerald-600 shrink-0 mt-0.5" size={20} />
                <div className="text-xs sm:text-sm text-emerald-950">
                  <p className="font-extrabold">
                    {isEn ? 'Photo received in our review queue!' : '¡Fotografía guardada en el repositorio de revisión!'}
                  </p>
                  <p className="text-emerald-800 mt-0.5">
                    {isEn
                      ? 'You can submit another photo below or return to the Community Album.'
                      : 'Podés enviar otra foto aquí mismo o volver al Álbum de la Comunidad.'}
                  </p>
                </div>
              </div>
            )}

            {/* 1. Selector de Destino */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-stone-600 mb-1.5">
                {isEn ? '1. Destination' : '1. Lugar / Postal'}
              </label>

              {selectedLugar ? (
                <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-black text-stone-900 text-sm sm:text-base truncate">
                      {selectedLugar.nombre}
                    </p>
                    <p className="text-xs text-stone-600 truncate">
                      📍 {selectedLugar.ubicacion}
                      {(selectedLugar as any).communityImageUrl && (
                        <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          {isEn ? 'Already has photo (will compete to replace)' : 'Ya tiene foto (participará para reemplazarla)'}
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLugarId('');
                      setPlaceSearch('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {isEn ? 'Change' : 'Cambiar'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      value={placeSearch}
                      onChange={(e) => setPlaceSearch(e.target.value)}
                      placeholder={isEn ? 'Search destination (e.g. Manuel Antonio, Arenal...)' : 'Buscar lugar (ej. Manuel Antonio, Arenal...)'}
                      className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="max-h-52 overflow-y-auto rounded-xl border border-stone-200 bg-white divide-y divide-stone-100">
                    {filteredDestinations.map((d) => {
                      const hasPhoto = Boolean((d as any).communityImageUrl);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setSelectedLugarId(d.id)}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-stone-800 truncate">{d.nombre}</p>
                            <p className="text-[11px] text-stone-500 truncate">{d.ubicacion}</p>
                          </div>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                              hasPhoto
                                ? 'bg-stone-100 text-stone-600'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {hasPhoto
                              ? (isEn ? 'Has photo' : 'Con foto')
                              : (isEn ? 'Needs photo!' : '¡Sin foto!')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 2. Nombre de usuario */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-stone-600 mb-1.5">
                  {isEn ? '2. Your Explorer Username' : '2. Tu Nombre de Usuario'}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 font-bold text-sm">@</span>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value.replace(/^@+/, ''))}
                    placeholder={isEn ? 'YourNickname' : 'TuAlias'}
                    maxLength={32}
                    className="w-full pl-8 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-bold text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  {isEn ? 'Shown at the bottom of the Polaroid frame.' : 'Aparecerá en la parte inferior del marco Polaroid.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-stone-600 mb-1.5">
                  {isEn ? 'Short Polaroid Title' : 'Nombre corto en Polaroid'}
                </label>
                <input
                  type="text"
                  value={shortTitle}
                  onChange={(e) => setShortTitle(e.target.value)}
                  placeholder={isEn ? 'e.g. Manuel Antonio' : 'Ej. Manuel Antonio'}
                  maxLength={32}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-bold text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-stone-500 mt-1">
                  {isEn ? 'Shown at the top of the Polaroid frame.' : 'Aparecerá arriba del marco blanco.'}
                </p>
              </div>
            </div>

            {/* 2b. Perfil de Instagram (Opcional) */}
            <div>
              <label className="flex items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-wider text-stone-600 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <InstagramIcon size={14} className="text-pink-600 shrink-0" />
                  <span>{isEn ? 'Instagram Profile' : 'Perfil de Instagram'}</span>
                </span>
                <span className="text-[10px] font-bold normal-case tracking-normal px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200">
                  {isEn ? 'Optional' : 'Opcional'}
                </span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-pink-500 font-bold text-sm">@</span>
                <input
                  type="text"
                  value={instagramHandle}
                  onChange={(e) => setInstagramHandle(e.target.value.replace(/^@+/, ''))}
                  placeholder={isEn ? 'e.g. your_instagram' : 'Ej. tu_instagram'}
                  maxLength={60}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="w-full pl-8 pr-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-bold text-stone-800 focus:bg-white focus:outline-none focus:border-pink-500"
                />
              </div>
              <p className="text-[11px] text-stone-500 mt-1">
                {isEn
                  ? 'So we can tag you on Instagram if your photo is selected as a winner.'
                  : 'Para poder etiquetarte en Instagram si tu fotografía resulta ganadora.'}
              </p>
            </div>

            {/* 3. Selector de archivo de fotografía */}
            <div className="space-y-2.5">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-stone-600">
                {isEn ? '3. Upload Your Photograph (Horizontal or Vertical)' : '3. Seleccioná tu Fotografía (Horizontal o Vertical)'}
              </label>

              {/* Input principal usando label nativo + sr-only (evita bugs de Android/Samsung PWA con display:none) */}
              <input
                id="community-photo-primary"
                ref={fileInputRef}
                type="file"
                accept="image/*"
                disabled={isPreparingPhoto}
                onChange={handleFileChange}
                className="sr-only"
              />

              {/* Input alternativo SIN accept: fuerza en Android el selector de Mis Archivos / Documentos en lugar del Photo Picker */}
              <input
                id="community-photo-files"
                ref={filesAltInputRef}
                type="file"
                disabled={isPreparingPhoto}
                onChange={handleFileChange}
                className="sr-only"
              />

              <label
                htmlFor="community-photo-primary"
                className={`w-full py-6 px-4 rounded-2xl border-2 border-dashed border-emerald-400/70 bg-emerald-50/40 hover:bg-emerald-50 transition-colors flex flex-col items-center justify-center gap-2 text-center ${
                  isPreparingPhoto ? 'opacity-65 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-inner">
                  {isPreparingPhoto ? <Loader2 size={24} className="animate-spin" /> : <ImagePlus size={24} />}
                </div>
                <span className="text-sm font-extrabold text-stone-800">
                  {isPreparingPhoto
                    ? (isEn ? 'Preparing your photo (HEIC/HD support)...' : 'Preparando tu fotografía (compatible con HEIC/HD)...')
                    : selectedFile
                    ? selectedFile.name
                    : (isEn ? 'Tap to choose a photo from your device' : 'Toca aquí para elegir una foto de tu celular o compu')}
                </span>
                <span className="text-xs text-stone-500">
                  {isEn
                    ? 'JPG, PNG, WebP or HEIC · Drag & zoom inside the Polaroid to crop 3:4!'
                    : 'JPG, PNG, WebP o HEIC · ¡Si es horizontal podés arrastrar y hacer zoom en la Polaroid!'}
                </span>
              </label>

              {/* Botón alternativo Android / Mis Archivos */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="community-photo-files"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-700 text-[11px] font-bold transition-colors ${
                    isPreparingPhoto ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                  }`}
                >
                  <FolderOpen size={13} className="text-emerald-700 shrink-0" />
                  <span>
                    {isEn
                      ? 'Trouble selecting? Choose from Files'
                      : '¿Problemas en celular? Elegir desde Mis Archivos'}
                  </span>
                </label>

                {isStandalonePwa && (
                  <button
                    type="button"
                    onClick={handleCopyUploadLinkForBrowser}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-900 underline underline-offset-2 cursor-pointer"
                  >
                    <ExternalLink size={12} />
                    <span>{isEn ? 'Open in Chrome/Safari' : 'Copiar link para Chrome'}</span>
                  </button>
                )}
              </div>

              {/* Tarjeta de ayuda persistente si Android/PWA bloquea el archivo */}
              {photoReadError && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 space-y-2.5 text-xs text-rose-950">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-extrabold leading-snug">{photoReadError.message}</p>
                      {photoReadError.isPermissionIssue && (
                        <p className="text-[11px] text-rose-800 leading-snug">
                          {isEn
                            ? 'Some Android phones block cloud/gallery photos inside installed apps. Using "Choose from Files" (DCIM/Camera) or opening in Chrome fixes it immediately.'
                            : 'Algunos celulares Android (Samsung) bloquean fotos desde la app instalada. Usar "Elegir desde Mis Archivos" (carpeta Cámara/DCIM) o abrir el link en Chrome lo resuelve al instante.'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="community-photo-files"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold text-[11px] cursor-pointer shadow-xs"
                    >
                      <FolderOpen size={13} />
                      <span>{isEn ? 'Choose from Files' : 'Elegir desde Mis Archivos'}</span>
                    </label>

                    <button
                      type="button"
                      onClick={handleCopyUploadLinkForBrowser}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-rose-100/60 text-rose-900 border border-rose-200 font-extrabold text-[11px] cursor-pointer"
                    >
                      <ExternalLink size={13} />
                      <span>{isEn ? 'Copy link for Chrome' : 'Copiar link para Chrome'}</span>
                    </button>
                  </div>

                  {photoReadError.debugInfo && (
                    <p className="text-[10px] font-mono text-rose-700/80 break-all bg-white/70 rounded-lg px-2 py-1 border border-rose-200/70">
                      Ref: {photoReadError.debugInfo}
                    </p>
                  )}
                </div>
              )}
            </div>

            {previewUrl && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-bold text-amber-900 flex items-center gap-2">
                <Sparkles size={15} className="text-amber-600 shrink-0" />
                <span>
                  {isEn
                    ? 'Photo loaded! Drag and zoom inside the Polaroid preview to choose your exact 3:4 crop before submitting.'
                    : '¡Foto cargada! Arrastrá y ajustá el zoom en el marco Polaroid para elegir el recorte exacto 3:4 antes de enviar.'}
                </span>
              </div>
            )}

            {/* 4. Nota opcional */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-stone-600 mb-1.5">
                {isEn ? 'Optional comment (e.g. date or story)' : 'Comentario opcional (ej. cuándo la tomaste)'}
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={220}
                placeholder={isEn ? 'Taken at sunset during our family trip...' : 'Tomada al atardecer en nuestro ride de fin de semana...'}
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            {/* Consentimiento */}
            <label className="flex items-start gap-2.5 text-xs text-stone-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                {isEn
                  ? 'I confirm this photo is mine and authorize Colectikos to publish it in the Community Album with my @username credit.'
                  : 'Confirmo que esta fotografía es de mi autoría y autorizo a Colectikos a publicarla en el Álbum de la Comunidad con mi crédito de @usuario.'}
              </span>
            </label>

            {/* Botón Enviar */}
            <button
              type="submit"
              disabled={isSubmitting || isPreparingPhoto || !selectedLugarId || !selectedFile || !username.trim()}
              className="w-full py-3.5 px-6 rounded-2xl bg-emerald-700 hover:bg-emerald-600 disabled:bg-stone-300 disabled:cursor-not-allowed text-white font-black text-sm sm:text-base shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>{isEn ? 'Uploading to Community Repository...' : 'Subiendo al repositorio temporal...'}</span>
                </>
              ) : (
                <>
                  <Upload size={18} />
                  <span>{isEn ? 'Submit Photo for Review' : 'Enviar Fotografía al Álbum'}</span>
                </>
              )}
            </button>
          </form>

          {/* Columna Derecha: Recortador y Vista Previa Polaroid en vivo */}
          <div ref={previewSectionRef} className="lg:col-span-5 flex flex-col items-center lg:sticky lg:top-28">
            <div className="w-full max-w-[300px]">
              <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-stone-700 mb-3 bg-white/85 backdrop-blur-sm py-1.5 px-3 rounded-full border border-stone-200 shadow-2xs">
                <Sparkles size={13} className="text-amber-600" />
                <span>{isEn ? 'Interactive Polaroid Cropper (3:4)' : 'Recortador Polaroid Interactivo (3:4)'}</span>
              </div>

              <PolaroidPhotoCropper
                ref={cropperRef}
                imageSrc={previewUrl}
                shortTitle={
                  shortTitle.trim() ||
                  (selectedLugar
                    ? getShortPlaceTitle(selectedLugar.nombre, isEn)
                    : (isEn ? 'Destination Name' : 'Nombre Corto'))
                }
                authorUsername={username.trim() || (isEn ? 'Explorer' : 'TuUsuario')}
                isEnglish={isEn}
              />

              <p className="text-[11px] text-center text-stone-600 mt-3.5 bg-white/80 backdrop-blur-xs rounded-xl p-2.5 border border-stone-200/80">
                {isEn
                  ? 'Automatically cropped to exact 3:4 postcard ratio (900×1200) and optimized before saving to our review queue.'
                  : 'Se recorta automáticamente a formato postal 3:4 (900×1200) y se optimiza antes de guardarse en el repositorio de revisión.'}
              </p>
            </div>
          </div>
        </div>

        {/* Sección: Mis Fotos Enviadas */}
        {(mySubmissions.length > 0 || loadingSubmissions) && (
          <section className="mt-10 bg-white/95 backdrop-blur-md rounded-3xl p-5 sm:p-7 shadow-lg border border-stone-200/90">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-lg sm:text-xl font-black text-stone-900">
                {isEn ? 'My Submitted Photos' : 'Mis Fotografías Enviadas'}
              </h2>
              <button
                type="button"
                onClick={() => loadMySubmissions()}
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer"
              >
                <RefreshCw size={13} className={loadingSubmissions ? 'animate-spin' : ''} />
                <span>{isEn ? 'Refresh' : 'Actualizar'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {mySubmissions.map((sub) => {
                const statusBadge =
                  sub.status === 'APPROVED'
                    ? {
                        cls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
                        icon: <CheckCircle2 size={12} />,
                        label: isEn ? 'Published in Album!' : '¡Publicada en el Álbum!',
                      }
                    : sub.status === 'REJECTED'
                    ? {
                        cls: 'bg-rose-100 text-rose-800 border-rose-200',
                        icon: <XCircle size={12} />,
                        label: isEn ? 'Not selected' : 'No seleccionada',
                      }
                    : sub.status === 'REPLACED'
                    ? {
                        cls: 'bg-stone-100 text-stone-700 border-stone-200',
                        icon: <Camera size={12} />,
                        label: isEn ? 'Previously featured' : 'Destacada anteriormente',
                      }
                    : {
                        cls: 'bg-amber-100 text-amber-900 border-amber-200',
                        icon: <Clock size={12} />,
                        label: isEn ? 'Pending review' : 'En revisión',
                      };

                return (
                  <div
                    key={sub.id}
                    className="flex items-center gap-3 p-3 rounded-2xl border border-stone-200 bg-stone-50/70"
                  >
                    <div className="w-16 h-20 rounded-xl overflow-hidden bg-stone-200 border border-stone-200 shrink-0 relative">
                      {sub.status !== 'REJECTED' ? (
                        <Image
                          src={sub.imageUrl}
                          alt={sub.lugarNombre}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-stone-400">
                          <Camera size={20} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-stone-900 text-xs sm:text-sm truncate">
                        {isEn && sub.lugarNombreEn ? sub.lugarNombreEn : sub.lugarNombre}
                      </p>
                      <p className="text-[11px] text-stone-500 truncate mb-1">
                        @{sub.username} · {new Date(sub.createdAt).toLocaleDateString(isEn ? 'en-US' : 'es-CR')}
                      </p>
                      {sub.instagramHandle && (
                        <p className="text-[10px] font-bold text-pink-700 truncate mb-1.5 flex items-center gap-1">
                          <InstagramIcon size={10} className="shrink-0" />
                          <span className="truncate">@{sub.instagramHandle}</span>
                        </p>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${statusBadge.cls}`}
                      >
                        {statusBadge.icon}
                        <span>{statusBadge.label}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export default function SubirFotoComunidadPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-stone-100 text-stone-500 font-bold text-sm">
          Cargando...
        </div>
      }
    >
      <SubirFotoComunidadContent />
    </Suspense>
  );
}
