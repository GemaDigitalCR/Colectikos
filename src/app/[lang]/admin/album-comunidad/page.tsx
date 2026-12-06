"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import {
  Camera,
  CheckCircle2,
  XCircle,
  Trash2,
  Upload,
  Search,
  RefreshCw,
  Clock,
  Sparkles,
  ImagePlus,
  Loader2,
  X,
  PawPrint,
  Replace,
  ExternalLink,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getAdminCommunityAlbumData,
  uploadOfficialCommunityPhoto,
  setLugarCommunityPhoto,
  removeLugarCommunityPhoto,
  approvePhotoSubmission,
  rejectPhotoSubmission,
  deletePhotoSubmission,
  AdminLugarCommunityDTO,
  CommunityPhotoSubmissionDTO,
} from '../../../../actions/communityAlbum';
import { getShortPlaceTitle } from '../../../../utils/shortTitle';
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

export default function AdminCommunityAlbumPage() {
  const [loading, setLoading] = useState(true);
  const [lugares, setLugares] = useState<AdminLugarCommunityDTO[]>([]);
  const [submissions, setSubmissions] = useState<CommunityPhotoSubmissionDTO[]>([]);
  const [activeTab, setActiveTab] = useState<'submissions' | 'catalog'>('submissions');

  // Filtros
  const [submissionFilter, setSubmissionFilter] = useState<'PENDING' | 'ALL' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [catalogFilter, setCatalogFilter] = useState<'ALL' | 'EMPTY' | 'FILLED' | 'PENDING'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal de Edición / Carga directa en catálogo
  const [editingLugar, setEditingLugar] = useState<AdminLugarCommunityDTO | null>(null);
  const [modalAuthor, setModalAuthor] = useState('');
  const [modalInstagram, setModalInstagram] = useState('');
  const [modalShortEs, setModalShortEs] = useState('');
  const [modalShortEn, setModalShortEn] = useState('');
  const [modalPosition, setModalPosition] = useState<'top' | 'center' | 'bottom'>('center');
  const [modalImageUrl, setModalImageUrl] = useState('');
  const [modalLocalFile, setModalLocalFile] = useState<File | null>(null);
  const [modalLocalPreview, setModalLocalPreview] = useState<string | null>(null);
  const [modalSaving, setModalSaving] = useState(false);
  const modalFileRef = useRef<HTMLInputElement>(null);
  const adminCropperRef = useRef<PolaroidPhotoCropperHandle>(null);

  // Estado por envío en bandeja de revisión
  const [subEdits, setSubEdits] = useState<
    Record<string, { author: string; instagram: string; shortEs: string; shortEn: string; position: 'top' | 'center' | 'bottom' }>
  >({});
  const [previewLang, setPreviewLang] = useState<'es' | 'en'>('es');
  const [busyId, setBusyId] = useState<string | null>(null);

  const buildInitialSubEdit = (s: CommunityPhotoSubmissionDTO) => {
    const isActiveOfficial = s.status === 'APPROVED' && s.lugarCurrentCommunityPhoto === s.imageUrl;
    return {
      author: s.username,
      instagram: s.instagramHandle || '',
      shortEs:
        (isActiveOfficial ? s.lugarCurrentCommunityShortTitle : null) ||
        s.shortTitle ||
        getShortPlaceTitle(s.lugarNombre, false),
      shortEn:
        s.lugarCurrentCommunityShortTitleEn ||
        getShortPlaceTitle(s.lugarNombreEn || s.lugarNombre, true),
      position: (s.position as 'top' | 'center' | 'bottom') || 'center',
    };
  };

  const updateSubEdit = (
    sub: CommunityPhotoSubmissionDTO,
    patch: Partial<{ author: string; instagram: string; shortEs: string; shortEn: string; position: 'top' | 'center' | 'bottom' }>
  ) => {
    setSubEdits((prev) => {
      const current = prev[sub.id] ?? buildInitialSubEdit(sub);
      return {
        ...prev,
        [sub.id]: { ...current, ...patch },
      };
    });
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await getAdminCommunityAlbumData();
      if (res.success) {
        setLugares(res.lugares);
        setSubmissions(res.submissions);

        // Inicializar campos editables por envío respetando los títulos guardados en BD (ES y EN)
        const edits: typeof subEdits = {};
        res.submissions.forEach((s) => {
          edits[s.id] = buildInitialSubEdit(s);
        });
        setSubEdits(edits);

        // Si no hay pendientes en bandeja, abrir catálogo directamente en la primera carga
        const hasPending = res.submissions.some((s) => s.status === 'PENDING');
        if (!hasPending && res.submissions.length === 0) {
          setActiveTab('catalog');
        }
      } else {
        toast.error(res.error || 'No se pudieron cargar los datos');
      }
    } catch (e) {
      console.error(e);
      toast.error('Error cargando el gestor del Álbum de Comunidad');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stats = useMemo(() => {
    const total = lugares.length;
    const filled = lugares.filter((l) => Boolean(l.communityImageUrl)).length;
    const empty = total - filled;
    const pending = submissions.filter((s) => s.status === 'PENDING').length;
    const pct = total > 0 ? Math.round((filled / total) * 100) : 0;
    return { total, filled, empty, pending, pct };
  }, [lugares, submissions]);

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (submissionFilter !== 'ALL' && s.status !== submissionFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          s.lugarNombre.toLowerCase().includes(q) ||
          s.username.toLowerCase().includes(q) ||
          (s.instagramHandle || '').toLowerCase().includes(q) ||
          (s.lugarUbicacion || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [submissions, submissionFilter, searchQuery]);

  const filteredLugares = useMemo(() => {
    return lugares.filter((l) => {
      if (catalogFilter === 'EMPTY' && l.communityImageUrl) return false;
      if (catalogFilter === 'FILLED' && !l.communityImageUrl) return false;
      if (catalogFilter === 'PENDING' && l.pendingSubmissionsCount === 0) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          l.nombre.toLowerCase().includes(q) ||
          (l.nombre_en || '').toLowerCase().includes(q) ||
          (l.communityPhotoShortTitle || '').toLowerCase().includes(q) ||
          (l.communityPhotoShortTitleEn || '').toLowerCase().includes(q) ||
          (l.ubicacion || '').toLowerCase().includes(q) ||
          (l.communityPhotoAuthor || '').toLowerCase().includes(q) ||
          (l.communityPhotoInstagram || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [lugares, catalogFilter, searchQuery]);

  const openLugarModal = (lugar: AdminLugarCommunityDTO) => {
    if (modalLocalPreview && modalLocalPreview.startsWith('blob:')) {
      URL.revokeObjectURL(modalLocalPreview);
    }
    setEditingLugar(lugar);
    setModalImageUrl(lugar.communityImageUrl || '');
    setModalLocalFile(null);
    setModalLocalPreview(null);
    setModalAuthor(lugar.communityPhotoAuthor || '');
    setModalInstagram(lugar.communityPhotoInstagram || '');
    setModalShortEs(lugar.communityPhotoShortTitle || getShortPlaceTitle(lugar.nombre, false));
    setModalShortEn(lugar.communityPhotoShortTitleEn || getShortPlaceTitle(lugar.nombre_en || lugar.nombre, true));
    setModalPosition((lugar.communityPhotoPosition as 'top' | 'center' | 'bottom') || 'center');
  };

  const handleModalFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    if (modalFileRef.current) modalFileRef.current.value = '';

    const toastId = toast.loading('Preparando fotografía...');
    try {
      const { result, error } = await prepareUploadImage(rawFile, false);
      toast.dismiss(toastId);
      if (error || !result) {
        toast.error(error || 'No se pudo procesar la fotografía seleccionada.');
        return;
      }
      if (modalLocalPreview && modalLocalPreview.startsWith('blob:')) {
        URL.revokeObjectURL(modalLocalPreview);
      }
      setModalLocalFile(result.file);
      setModalLocalPreview(result.previewUrl);
      if (result.wasConvertedFromHeic) {
        toast.success('✨ Foto HEIC convertida a JPEG automáticamente.');
      }
    } catch {
      toast.dismiss(toastId);
      toast.error('Error preparando la fotografía.');
    }
  };

  const handleSaveLugarPhoto = async () => {
    if (!editingLugar) return;
    if (!modalLocalFile && !modalImageUrl) {
      toast.error('Selecciona primero una fotografía.');
      return;
    }
    if (!modalAuthor.trim()) {
      toast.error('Ingresa el nombre de usuario del autor.');
      return;
    }

    setModalSaving(true);
    try {
      let finalUrl = modalImageUrl;

      // Si hay un archivo nuevo seleccionado, recortarlo a 900x1200 (3:4) y subirlo optimizado a Vercel Blob
      if (modalLocalFile) {
        let fileToUpload: File = modalLocalFile;
        if (adminCropperRef.current) {
          const cropped = await adminCropperRef.current.exportCroppedFile(
            modalShortEs.trim() || editingLugar.nombre
          );
          if (cropped) {
            fileToUpload = cropped;
          }
        }
        const fd = new FormData();
        fd.append('file', fileToUpload);
        const uploadRes = await uploadOfficialCommunityPhoto(fd);
        if (uploadRes.error || !uploadRes.url) {
          toast.error(uploadRes.error || 'Error subiendo la fotografía recortada');
          setModalSaving(false);
          return;
        }
        finalUrl = uploadRes.url;
      }

      const res = await setLugarCommunityPhoto({
        lugarId: editingLugar.id,
        imageUrl: finalUrl,
        authorUsername: modalAuthor.trim(),
        instagramHandle: modalInstagram.trim(),
        shortTitle: modalShortEs.trim(),
        shortTitleEn: modalShortEn.trim(),
        position: modalLocalFile ? 'center' : modalPosition,
      });

      if (res.success) {
        toast.success(`📸 Foto recortada (3:4) y publicada en "${editingLugar.nombre}"`);
        setEditingLugar(null);
        await loadData();
      } else {
        toast.error(res.error || 'Error al guardar la fotografía');
      }
    } finally {
      setModalSaving(false);
    }
  };

  const handleRemoveLugarPhoto = async () => {
    if (!editingLugar) return;
    if (!confirm(`¿Quitar la foto comunitaria de "${editingLugar.nombre}"? Volverá a mostrarse como espacio vacío.`)) {
      return;
    }
    setModalSaving(true);
    try {
      const res = await removeLugarCommunityPhoto(editingLugar.id);
      if (res.success) {
        toast.success('Fotografía removida del álbum.');
        setEditingLugar(null);
        await loadData();
      } else {
        toast.error(res.error || 'No se pudo quitar la foto');
      }
    } finally {
      setModalSaving(false);
    }
  };

  const handleApproveSubmission = async (sub: CommunityPhotoSubmissionDTO) => {
    const ed = subEdits[sub.id] ?? buildInitialSubEdit(sub);
    const isMetadataOnly = sub.status === 'APPROVED' && sub.lugarCurrentCommunityPhoto === sub.imageUrl;
    setBusyId(sub.id);
    try {
      const res = await approvePhotoSubmission({
        submissionId: sub.id,
        authorUsername: ed.author || sub.username,
        instagramHandle: ed.instagram,
        shortTitle: ed.shortEs.trim() || sub.shortTitle || undefined,
        shortTitleEn: ed.shortEn.trim() || undefined,
        position: ed.position || sub.position || 'center',
      });
      if (res.success) {
        toast.success(
          isMetadataOnly
            ? `✅ Cambios guardados en "${sub.lugarNombre}" (ES: ${ed.shortEs.trim()} · EN: ${ed.shortEn.trim()})`
            : `✅ ¡Publicada en "${sub.lugarNombre}" con crédito @${ed.author || sub.username}!`
        );
        await loadData();
      } else {
        toast.error(res.error || 'Error al aprobar foto');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmission = async (sub: CommunityPhotoSubmissionDTO) => {
    if (!confirm(`¿Rechazar y eliminar del repositorio temporal la foto de @${sub.username} para "${sub.lugarNombre}"?`)) {
      return;
    }
    setBusyId(sub.id);
    try {
      const res = await rejectPhotoSubmission(sub.id, true);
      if (res.success) {
        toast.success('Envío rechazado y archivo temporal eliminado de Vercel Blob.');
        await loadData();
      } else {
        toast.error(res.error || 'Error al rechazar envío');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSubmission = async (sub: CommunityPhotoSubmissionDTO) => {
    if (!confirm(`¿Eliminar definitivamente este registro de envío?`)) return;
    setBusyId(sub.id);
    try {
      const res = await deletePhotoSubmission(sub.id);
      if (res.success) {
        toast.success('Registro eliminado.');
        await loadData();
      } else {
        toast.error(res.error || 'Error eliminando registro');
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-stone-900 tracking-tight flex items-center gap-2.5">
            <span className="p-2 rounded-2xl bg-stone-900 text-amber-300 shadow-sm">
              <Camera size={22} />
            </span>
            <span>Gestor del Álbum de Comunidad</span>
          </h1>
          <p className="text-stone-600 text-xs sm:text-sm mt-1">
            Aprueba fotografías del repositorio temporal en Vercel Blob, sube nuevas o reemplaza fotos existentes con marco Polaroid.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 text-stone-700 font-bold text-xs sm:text-sm shadow-2xs cursor-pointer shrink-0"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>Recargar</span>
        </button>
      </div>

      {/* Tarjetas de Estadísticas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Fotos Publicadas</p>
          <p className="text-2xl font-black text-emerald-700 mt-1">
            {stats.filled} <span className="text-sm font-bold text-stone-400">/ {stats.total}</span>
          </p>
          <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden mt-2">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${stats.pct}%` }} />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-amber-200 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Repositorio Temporal</p>
          <p className="text-2xl font-black text-amber-600 mt-1">{stats.pending}</p>
          <p className="text-[11px] text-stone-500 mt-1">Pendientes de revisión</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Lugares Sin Foto</p>
          <p className="text-2xl font-black text-stone-800 mt-1">{stats.empty}</p>
          <p className="text-[11px] text-stone-500 mt-1">Espacios vacíos en el álbum</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Avance Comunitario</p>
          <p className="text-2xl font-black text-stone-900 mt-1">{stats.pct}%</p>
          <p className="text-[11px] text-stone-500 mt-1">Álbum completado</p>
        </div>
      </div>

      {/* Pestañas + Buscador */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-stone-200 shadow-2xs mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:inline-flex p-1 bg-stone-100 rounded-xl border border-stone-200 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'submissions'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            <Clock size={15} className="text-amber-600" />
            <span>Bandeja Temporal</span>
            {stats.pending > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                {stats.pending}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            <Camera size={15} className="text-emerald-600" />
            <span>Catálogo ({stats.total})</span>
          </button>
        </div>

        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por lugar, provincia o @usuario..."
            className="w-full pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm text-stone-800 focus:bg-white focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* CONTENIDO PESTAÑA 1: BANDEJA TEMPORAL DE ENVÍOS */}
      {activeTab === 'submissions' && (
        <div>
          <div className="flex flex-wrap gap-2 mb-4">
            {([
              { id: 'PENDING', label: '⏳ Pendientes' },
              { id: 'ALL', label: 'Todas' },
              { id: 'APPROVED', label: '✅ Aprobadas' },
              { id: 'REJECTED', label: '❌ Rechazadas' },
            ] as const).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSubmissionFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  submissionFilter === f.id
                    ? 'bg-stone-900 text-white'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-16 text-center text-stone-500 flex flex-col items-center gap-2">
              <Loader2 size={28} className="animate-spin text-emerald-600" />
              <span className="text-sm font-semibold">Cargando repositorio temporal...</span>
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-stone-200">
              <p className="text-4xl mb-2">📭</p>
              <h3 className="text-lg font-extrabold text-stone-800">No hay fotos en esta vista</h3>
              <p className="text-xs sm:text-sm text-stone-500 mt-1">
                Cuando los usuarios envíen fotos desde <code>/community/subir-foto</code> aparecerán aquí para tu aprobación.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredSubmissions.map((sub) => {
                const ed = subEdits[sub.id] ?? buildInitialSubEdit(sub);
                const posCls =
                  ed.position === 'top' ? 'object-top' : ed.position === 'bottom' ? 'object-bottom' : 'object-center';
                const isBusy = busyId === sub.id;
                const isActiveOfficial =
                  sub.status === 'APPROVED' && sub.lugarCurrentCommunityPhoto === sub.imageUrl;
                const polaroidTitlePreview =
                  previewLang === 'en'
                    ? ed.shortEn || getShortPlaceTitle(sub.lugarNombreEn || sub.lugarNombre, true)
                    : ed.shortEs || getShortPlaceTitle(sub.lugarNombre, false);

                return (
                  <div
                    key={sub.id}
                    className="bg-white rounded-3xl p-4 sm:p-6 border border-stone-200 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                  >
                    {/* Polaroid Candidata */}
                    <div className="lg:col-span-4 flex flex-col items-center gap-2">
                      <div className="w-full max-w-[230px] bg-white p-2.5 pb-2 rounded-sm shadow-xl border-2 border-stone-200">
                        <p className="text-xs font-black text-stone-800 text-center truncate pb-1">
                          {polaroidTitlePreview}
                        </p>
                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-stone-100 border border-stone-200">
                          {sub.status !== 'REJECTED' ? (
                            <Image
                              src={sub.imageUrl}
                              alt={sub.lugarNombre}
                              fill
                              sizes="230px"
                              className={`object-cover ${posCls}`}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs font-bold">
                              Imagen eliminada
                            </div>
                          )}
                        </div>
                        <div className="pt-1.5 flex items-center justify-between">
                          <span className="text-[10px] font-extrabold text-stone-700 truncate flex items-center gap-1">
                            <Camera size={10} className="text-emerald-600" />@{ed.author}
                          </span>
                          <span className="text-[10px] text-stone-500 font-bold flex items-center gap-0.5">
                            -- <PawPrint size={9} className="text-emerald-500 fill-emerald-500" />
                          </span>
                        </div>
                      </div>
                      <div className="inline-flex p-0.5 rounded-lg bg-stone-100 border border-stone-200 text-[10px] font-extrabold">
                        <button
                          type="button"
                          onClick={() => setPreviewLang('es')}
                          className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                            previewLang === 'es' ? 'bg-stone-900 text-amber-300' : 'text-stone-500 hover:text-stone-800'
                          }`}
                        >
                          Vista ES
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewLang('en')}
                          className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                            previewLang === 'en' ? 'bg-stone-900 text-amber-300' : 'text-stone-500 hover:text-stone-800'
                          }`}
                        >
                          Vista EN
                        </button>
                      </div>
                    </div>

                    {/* Controles y Comparación */}
                    <div className="lg:col-span-8 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-1 ${
                              sub.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : sub.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-stone-100 text-stone-600'
                            }`}
                          >
                            {sub.status}
                          </span>
                          <h3 className="text-lg font-black text-stone-900">{sub.lugarNombre}</h3>
                          <p className="text-xs text-stone-500">
                            📍 {sub.lugarUbicacion} · Enviada el {new Date(sub.createdAt).toLocaleString('es-CR')}
                          </p>
                          {ed.instagram.trim() && (
                            <a
                              href={`https://instagram.com/${ed.instagram.trim().replace(/^@+/, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 text-[11px] font-extrabold transition-colors"
                            >
                              <InstagramIcon size={12} />
                              <span>@{ed.instagram.trim().replace(/^@+/, '')}</span>
                              <ExternalLink size={10} className="opacity-70" />
                            </a>
                          )}
                        </div>

                        {sub.lugarCurrentCommunityPhoto && (
                          <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl p-2">
                            <div className="w-10 h-12 rounded-md overflow-hidden relative bg-stone-200 shrink-0">
                              <Image
                                src={sub.lugarCurrentCommunityPhoto}
                                alt="Actual"
                                fill
                                sizes="40px"
                                className="object-cover"
                              />
                            </div>
                            <div className="text-[11px]">
                              <p className="font-extrabold text-amber-900">Foto actual</p>
                              <p className="text-amber-700">@{sub.lugarCurrentCommunityAuthor}</p>
                            </div>
                          </div>
                        )}
                      </div>

                      {sub.note && (
                        <p className="text-xs italic text-stone-600 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2">
                          “{sub.note}”
                        </p>
                      )}

                      {/* Campos ajustables antes de aprobar */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[10px] font-extrabold uppercase text-stone-500 mb-1">
                            Nombre corto (ES)
                          </label>
                          <input
                            type="text"
                            value={ed.shortEs}
                            onChange={(e) => updateSubEdit(sub, { shortEs: e.target.value })}
                            className="w-full px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-bold text-stone-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-extrabold uppercase text-stone-500 mb-1">
                            Short Title (EN)
                          </label>
                          <input
                            type="text"
                            value={ed.shortEn}
                            onChange={(e) => updateSubEdit(sub, { shortEn: e.target.value })}
                            placeholder="e.g. Manuel Antonio"
                            className="w-full px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-bold text-stone-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-extrabold uppercase text-stone-500 mb-1">
                            Usuario (@autor)
                          </label>
                          <input
                            type="text"
                            value={ed.author}
                            onChange={(e) => updateSubEdit(sub, { author: e.target.value.replace(/^@+/, '') })}
                            className="w-full px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-bold text-stone-800"
                          />
                        </div>
                        <div>
                          <label className="flex items-center gap-1 text-[10px] font-extrabold uppercase text-pink-700 mb-1">
                            <InstagramIcon size={11} />
                            <span>Instagram (opcional)</span>
                          </label>
                          <input
                            type="text"
                            value={ed.instagram}
                            onChange={(e) => updateSubEdit(sub, { instagram: e.target.value.replace(/^@+/, '') })}
                            placeholder="@sin_instagram"
                            className="w-full px-3 py-1.5 rounded-lg border border-pink-200 bg-pink-50/30 text-xs font-bold text-stone-800 focus:bg-white focus:outline-none focus:border-pink-400"
                          />
                        </div>
                      </div>

                      {/* Selector de Encuadre */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-stone-500">Encuadre:</span>
                        {(['top', 'center', 'bottom'] as const).map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() => updateSubEdit(sub, { position: pos })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              ed.position === pos
                                ? 'bg-stone-900 text-amber-300 border-stone-900'
                                : 'bg-stone-50 text-stone-600 border-stone-200'
                            }`}
                          >
                            {pos === 'top' ? 'Arriba' : pos === 'center' ? 'Centro' : 'Abajo'}
                          </button>
                        ))}
                      </div>

                      {/* Botones de Acción */}
                      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-stone-100">
                        {sub.status !== 'REJECTED' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApproveSubmission(sub)}
                            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                            <span>
                              {isActiveOfficial
                                ? 'Guardar Cambios (ES / EN / Datos)'
                                : sub.lugarCurrentCommunityPhoto
                                ? 'Aprobar y Reemplazar Foto Actual'
                                : 'Aprobar y Publicar en el Álbum'}
                            </span>
                          </button>
                        )}

                        {sub.status === 'PENDING' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRejectSubmission(sub)}
                            className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle size={14} />
                            <span>Rechazar y Borrar Temporal</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteSubmission(sub)}
                          className="ml-auto px-3 py-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          title="Eliminar registro"
                        >
                          <Trash2 size={14} />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CONTENIDO PESTAÑA 2: CATÁLOGO DE DESTINOS (SUBIR / REEMPLAZAR) */}
      {activeTab === 'catalog' && (
        <div>
          <div className="flex flex-wrap gap-2 mb-4">
            {([
              { id: 'ALL', label: `Todos (${stats.total})` },
              { id: 'EMPTY', label: `Sin foto (${stats.empty})` },
              { id: 'FILLED', label: `Con foto (${stats.filled})` },
              { id: 'PENDING', label: `Con envíos pendientes` },
            ] as const).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setCatalogFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  catalogFilter === f.id
                    ? 'bg-stone-900 text-white'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {filteredLugares.map((lugar) => {
              const hasPhoto = Boolean(lugar.communityImageUrl);
              const posCls =
                lugar.communityPhotoPosition === 'top'
                  ? 'object-top'
                  : lugar.communityPhotoPosition === 'bottom'
                  ? 'object-bottom'
                  : 'object-center';

              return (
                <div
                  key={lugar.id}
                  className={`rounded-2xl p-2.5 flex flex-col justify-between transition-all ${
                    hasPhoto
                      ? 'bg-white border-2 border-emerald-200 shadow-sm'
                      : 'bg-stone-50 border-2 border-dashed border-stone-300'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1 mb-1.5">
                      <div className="min-w-0">
                        <span className="block text-[10px] font-black text-stone-700 truncate">
                          {lugar.communityPhotoShortTitle || getShortPlaceTitle(lugar.nombre, false)}
                        </span>
                        {hasPhoto && (
                          <span className="block text-[9px] font-bold text-stone-400 truncate">
                            EN: {lugar.communityPhotoShortTitleEn || getShortPlaceTitle(lugar.nombre_en || lugar.nombre, true)}
                          </span>
                        )}
                      </div>
                      {lugar.pendingSubmissionsCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black shrink-0">
                          {lugar.pendingSubmissionsCount} nueva(s)
                        </span>
                      )}
                    </div>

                    <div className="relative aspect-[3/4] w-full rounded-lg overflow-hidden bg-stone-200/70 border border-stone-200 mb-2 flex items-center justify-center">
                      {hasPhoto ? (
                        <Image
                          src={lugar.communityImageUrl!}
                          alt={lugar.nombre}
                          fill
                          sizes="220px"
                          className={`object-cover ${posCls}`}
                        />
                      ) : (
                        <div className="p-3 text-center">
                          <Camera size={22} className="mx-auto text-stone-400 mb-1.5" />
                          <p className="text-[11px] font-extrabold text-stone-700 leading-tight line-clamp-3">
                            {lugar.nombre}
                          </p>
                          <p className="text-[9px] text-stone-500 mt-1">{lugar.ubicacion}</p>
                        </div>
                      )}
                    </div>

                    {hasPhoto && (
                      <div className="mb-2 space-y-0.5">
                        <p className="text-[10px] font-bold text-emerald-800 truncate flex items-center gap-1">
                          <Camera size={10} className="shrink-0" />@{lugar.communityPhotoAuthor}
                        </p>
                        {lugar.communityPhotoInstagram && (
                          <a
                            href={`https://instagram.com/${lugar.communityPhotoInstagram}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] font-bold text-pink-700 hover:underline truncate flex items-center gap-1"
                          >
                            <InstagramIcon size={10} className="shrink-0" />@{lugar.communityPhotoInstagram}
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openLugarModal(lugar)}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      hasPhoto
                        ? 'bg-stone-100 hover:bg-stone-200 text-stone-800'
                        : 'bg-emerald-700 hover:bg-emerald-600 text-white shadow-xs'
                    }`}
                  >
                    {hasPhoto ? <Replace size={13} /> : <Upload size={13} />}
                    <span>{hasPhoto ? 'Reemplazar / Editar' : 'Subir Foto'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL ADMIN: SUBIR O REEMPLAZAR FOTO DIRECTAMENTE */}
      {editingLugar && (
        <div
          className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingLugar(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-7 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setEditingLugar(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 cursor-pointer"
            >
              <X size={18} />
            </button>

            <h2 className="text-xl font-black text-stone-900 pr-10">{editingLugar.nombre}</h2>
            <p className="text-xs text-stone-500 mb-5">📍 {editingLugar.ubicacion}</p>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Recortador y Vista Previa Polaroid */}
              <div className="md:col-span-5 flex flex-col items-center gap-2">
                {modalLocalPreview ? (
                  <PolaroidPhotoCropper
                    ref={adminCropperRef}
                    imageSrc={modalLocalPreview}
                    shortTitle={
                      previewLang === 'en'
                        ? modalShortEn || getShortPlaceTitle(editingLugar.nombre_en || editingLugar.nombre, true)
                        : modalShortEs || getShortPlaceTitle(editingLugar.nombre, false)
                    }
                    authorUsername={modalAuthor || 'usuario'}
                    compact
                  />
                ) : (
                  <div className="w-full max-w-[235px] bg-white p-2.5 pb-2 rounded-sm shadow-xl border-2 border-stone-200">
                    <p className="text-xs font-black text-stone-800 text-center truncate pb-1">
                      {previewLang === 'en'
                        ? modalShortEn || getShortPlaceTitle(editingLugar.nombre_en || editingLugar.nombre, true)
                        : modalShortEs || getShortPlaceTitle(editingLugar.nombre, false)}
                    </p>
                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-stone-100 border border-stone-200 flex items-center justify-center">
                      {modalImageUrl ? (
                        <img
                          src={modalImageUrl}
                          alt={editingLugar.nombre}
                          className={`w-full h-full object-cover ${
                            modalPosition === 'top'
                              ? 'object-top'
                              : modalPosition === 'bottom'
                              ? 'object-bottom'
                              : 'object-center'
                          }`}
                        />
                      ) : (
                        <Camera size={30} className="text-stone-300" />
                      )}
                    </div>
                    <div className="pt-1.5 flex items-center justify-between">
                      <span className="text-[10px] font-extrabold text-stone-700 truncate flex items-center gap-1">
                        <Camera size={10} className="text-emerald-600" />@{modalAuthor || 'usuario'}
                      </span>
                      <span className="text-[10px] text-stone-500 font-bold flex items-center gap-0.5">
                        -- <PawPrint size={9} className="text-emerald-500 fill-emerald-500" />
                      </span>
                    </div>
                  </div>
                )}
                <div className="inline-flex p-0.5 rounded-lg bg-stone-100 border border-stone-200 text-[10px] font-extrabold">
                  <button
                    type="button"
                    onClick={() => setPreviewLang('es')}
                    className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                      previewLang === 'es' ? 'bg-stone-900 text-amber-300' : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    Vista ES
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewLang('en')}
                    className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                      previewLang === 'en' ? 'bg-stone-900 text-amber-300' : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    Vista EN
                  </button>
                </div>
              </div>

              {/* Formulario del Modal */}
              <div className="md:col-span-7 space-y-4">
                <div>
                  <input
                    ref={modalFileRef}
                    type="file"
                    accept="image/*,.heic,.heif"
                    onChange={handleModalFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={modalSaving}
                    onClick={() => modalFileRef.current?.click()}
                    className="w-full py-3.5 px-4 rounded-2xl border-2 border-dashed border-emerald-400 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-900 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ImagePlus size={16} />
                    <span>
                      {modalLocalFile
                        ? `Cambiar archivo (${modalLocalFile.name})`
                        : modalImageUrl
                        ? 'Seleccionar otra foto (Reemplazar y Recortar 3:4)'
                        : 'Seleccionar fotografía (Horizontal o Vertical)'}
                    </span>
                  </button>
                  {modalLocalPreview && (
                    <p className="text-[11px] text-emerald-700 font-bold mt-1.5">
                      ✨ Arrastrá y hacé zoom sobre la Polaroid de la izquierda. Al guardar se recorta a 900×1200 (~200 KB) automáticamente.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-stone-500 mb-1">
                      Usuario que facilitó la foto (@autor)
                    </label>
                    <input
                      type="text"
                      value={modalAuthor}
                      onChange={(e) => setModalAuthor(e.target.value.replace(/^@+/, ''))}
                      placeholder="Ej. Lorequi"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-bold text-stone-800"
                    />
                  </div>
                  <div>
                    <label className="flex items-center justify-between text-[11px] font-extrabold uppercase text-pink-700 mb-1">
                      <span className="inline-flex items-center gap-1">
                        <InstagramIcon size={12} />
                        <span>Instagram (opcional)</span>
                      </span>
                      {modalInstagram.trim() && (
                        <a
                          href={`https://instagram.com/${modalInstagram.trim().replace(/^@+/, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] font-bold normal-case text-pink-600 hover:underline inline-flex items-center gap-0.5"
                        >
                          <span>Abrir</span>
                          <ExternalLink size={10} />
                        </a>
                      )}
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-pink-500 font-bold text-sm">@</span>
                      <input
                        type="text"
                        value={modalInstagram}
                        onChange={(e) => setModalInstagram(e.target.value.replace(/^@+/, ''))}
                        placeholder="Ej. usuario_ig"
                        className="w-full pl-7 pr-3 py-2 rounded-xl border border-pink-200 bg-pink-50/30 text-sm font-bold text-stone-800 focus:bg-white focus:outline-none focus:border-pink-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-stone-500 mb-1">
                      Nombre corto (ES)
                    </label>
                    <input
                      type="text"
                      value={modalShortEs}
                      onChange={(e) => setModalShortEs(e.target.value)}
                      placeholder="Ej. Manuel Antonio"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-stone-500 mb-1">
                      Short Title (EN)
                    </label>
                    <input
                      type="text"
                      value={modalShortEn}
                      onChange={(e) => setModalShortEn(e.target.value)}
                      placeholder="e.g. Manuel Antonio"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-800"
                    />
                  </div>
                </div>

                {!modalLocalPreview && (
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase text-stone-500 mb-1">
                      Encuadre (3:4)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['top', 'center', 'bottom'] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => setModalPosition(pos)}
                          className={`py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                            modalPosition === pos
                              ? 'bg-stone-900 text-amber-300 border-stone-900'
                              : 'bg-stone-50 text-stone-600 border-stone-200'
                          }`}
                        >
                          {pos === 'top' ? 'Arriba' : pos === 'center' ? 'Centro' : 'Abajo'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-stone-100">
                  <button
                    type="button"
                    disabled={modalSaving || (!modalLocalFile && !modalImageUrl) || !modalAuthor.trim()}
                    onClick={handleSaveLugarPhoto}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:bg-stone-300 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {modalSaving ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                    <span>{modalLocalFile ? 'Recortar y Publicar en Álbum' : 'Guardar Cambios'}</span>
                  </button>

                  {editingLugar.communityImageUrl && (
                    <button
                      type="button"
                      disabled={modalSaving}
                      onClick={handleRemoveLugarPhoto}
                      className="py-2.5 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={14} />
                      <span>Quitar foto</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
