"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import confetti from 'canvas-confetti';
import { Camera, Sparkles, X, ChevronRight } from 'lucide-react';
import {
  getMyApprovedPhotoNotifications,
  ApprovedPhotoNotificationItem,
} from '../actions/communityAlbum';
import { useProgress } from '../context/ProgressContext';

const EXCLUDED_ROUTES = [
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

export default function CommunityPhotoApprovedToast() {
  const [isVisible, setIsVisible] = useState(false);
  const [newApprovals, setNewApprovals] = useState<ApprovedPhotoNotificationItem[]>([]);
  const [allApprovedIds, setAllApprovedIds] = useState<string[]>([]);

  const pathname = usePathname();
  const { user, isLoaded: clerkLoaded } = useUser();
  const { userProfile } = useProgress();
  const hasCheckedRef = useRef<string | null>(null);

  const isEn = pathname ? pathname.startsWith('/en') : false;
  const currentLang = isEn ? 'en' : 'es';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!clerkLoaded || !user) return;

    const isExcluded = EXCLUDED_ROUTES.some((frag) => pathname?.includes(frag));
    if (isExcluded) {
      setIsVisible(false);
      return;
    }

    const searchParams = new URLSearchParams(window.location.search);
    const forcePreview = searchParams.get('previewPhotoApproved') === 'true';

    // Evitar consultar la BD en cada cambio de ruta para el mismo usuario en esta sesión
    const sessionCheckKey = `colectikos_photo_approved_checked_${user.id}`;
    if (!forcePreview && hasCheckedRef.current === user.id) return;
    if (!forcePreview && sessionStorage.getItem(sessionCheckKey) === 'true') return;

    let localUsername = userProfile?.username || user.username || undefined;
    if (!localUsername) {
      try {
        const saved = localStorage.getItem('userProfileData');
        if (saved) {
          const parsed = JSON.parse(saved) as { username?: string };
          if (parsed.username) localUsername = parsed.username;
        }
      } catch {}
    }

    let cancelled = false;
    let showTimer: ReturnType<typeof setTimeout> | null = null;

    const checkApprovedPhotos = async () => {
      try {
        hasCheckedRef.current = user.id;
        if (!forcePreview) {
          sessionStorage.setItem(sessionCheckKey, 'true');
        }

        const approvedList = await getMyApprovedPhotoNotifications(localUsername, user.id);
        if (cancelled) return;

        if (forcePreview && approvedList.length === 0) {
          setNewApprovals([
            {
              id: 'preview-demo',
              lugarId: 'demo',
              lugarNombre: 'Parque Nacional Chirripó',
              lugarNombreEn: 'Chirripó National Park',
              shortTitle: 'Chirripó',
              imageUrl: '/images/Postales_Generales/Parques Nacionales/Postales-parques-nacionales-chirripo.png',
              username: localUsername || 'Explorador',
              reviewedAt: new Date().toISOString(),
            },
          ]);
          setIsVisible(true);
          return;
        }

        if (approvedList.length === 0) return;

        const storageKey = `colectikos_seen_approved_photos_${user.id}`;
        let seenIds: string[] = [];
        try {
          const raw = localStorage.getItem(storageKey);
          if (raw) {
            const parsed: unknown = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              seenIds = parsed.filter((id): id is string => typeof id === 'string');
            }
          }
        } catch {}

        const seenSet = new Set(seenIds);
        const unseen = forcePreview
          ? approvedList.slice(0, 1)
          : approvedList.filter((item) => !seenSet.has(item.id));

        if (unseen.length === 0) return;

        setAllApprovedIds(approvedList.map((i) => i.id));
        setNewApprovals(unseen);

        showTimer = setTimeout(() => {
          if (cancelled) return;
          setIsVisible(true);
          try {
            confetti({
              particleCount: 45,
              spread: 60,
              origin: { x: 0.2, y: 0.8 },
              colors: ['#10b981', '#fbbf24', '#34d399'],
            });
          } catch {}
        }, forcePreview ? 300 : 1800);
      } catch (err) {
        console.error('Error checking approved community photos:', err);
      }
    };

    void checkApprovedPhotos();

    return () => {
      cancelled = true;
      if (showTimer) clearTimeout(showTimer);
    };
  }, [clerkLoaded, user, userProfile?.username, pathname]);

  const markAsSeen = () => {
    setIsVisible(false);
    if (typeof window === 'undefined' || !user) return;
    try {
      const storageKey = `colectikos_seen_approved_photos_${user.id}`;
      const raw = localStorage.getItem(storageKey);
      const existing: string[] = raw ? JSON.parse(raw) : [];
      const merged = Array.from(new Set([...existing, ...allApprovedIds]));
      localStorage.setItem(storageKey, JSON.stringify(merged));
    } catch {}
  };

  if (!isVisible || newApprovals.length === 0) return null;

  const latest = newApprovals[0];
  const count = newApprovals.length;
  const placeName = isEn && latest.lugarNombreEn ? latest.lugarNombreEn : latest.lugarNombre;
  const albumHref =
    latest.lugarId && latest.lugarId !== 'demo'
      ? `/${currentLang}?album=photos#lugar-${latest.lugarId}`
      : `/${currentLang}?album=photos`;

  return (
    <div className="fixed bottom-20 sm:bottom-6 left-4 sm:left-6 z-[95] max-w-sm w-[calc(100vw-2rem)] animate-in slide-in-from-bottom-6 duration-300 pointer-events-auto">
      <div className="bg-white/98 backdrop-blur-md rounded-2xl p-4 shadow-[0_18px_45px_-10px_rgba(6,78,59,0.35)] border-2 border-emerald-300/90 flex items-start gap-3.5 relative overflow-hidden">
        {/* Glow decorativo */}
        <div className="absolute -top-8 -right-8 w-28 h-28 bg-amber-300/20 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-8 -left-8 w-24 h-24 bg-emerald-400/15 rounded-full blur-xl pointer-events-none" />

        {/* Mini Polaroid con la foto real aprobada */}
        <div className="shrink-0 relative">
          <div className="w-14 bg-white p-1 pb-2.5 rounded-[3px] shadow-md border border-stone-200 transform -rotate-3">
            <div className="w-12 h-14 overflow-hidden bg-stone-100 rounded-[1px]">
              <img
                src={latest.imageUrl}
                alt={placeName}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm border-2 border-white">
            <Camera size={11} />
          </span>
        </div>

        {/* Contenido tico, amistoso y 100% gender-free */}
        <div className="flex-1 min-w-0 pr-3 relative z-10">
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300/70 text-[10px] font-black uppercase tracking-wider mb-1">
            <Sparkles size={10} className="text-amber-600" />
            <span>{isEn ? 'Pura Vida! Photo Approved' : '¡Pura vida! Foto aprobada'}</span>
          </div>

          <h4 className="text-sm font-black text-stone-900 leading-snug">
            {count === 1
              ? isEn
                ? `Your ${placeName} photo is live in the Album!`
                : `¡Tu foto de ${placeName} ya está en el Álbum!`
              : isEn
              ? `${count} of your photos are now live in the Album!`
              : `¡Tus ${count} fotos ya están en el Álbum!`}
          </h4>

          <p className="text-xs text-stone-600 mt-1 leading-snug font-medium">
            {count === 1
              ? isEn
                ? 'What an awesome shot! Your Polaroid is now shining with your @username in the Community Album. Go check it out!'
                : '¡Qué fotón te mandaste! Tu postal ya brilla con tu @usuario en el Álbum de Comunidad. ¡Andá a verla y presumila!'
              : isEn
              ? 'What awesome shots! Your Polaroids are now shining with your @username in the Community Album. Go check them out!'
              : '¡Qué fotones te mandaste! Tus nuevas postales ya brillan con tu @usuario en el Álbum de Comunidad. ¡Andá a verlas!'}
          </p>

          <Link
            href={albumHref}
            onClick={markAsSeen}
            className="mt-2.5 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold shadow-xs transition-colors group"
          >
            <span>{isEn ? 'See my Polaroid in the Album' : 'Ver mi Polaroid en el Álbum'}</span>
            <ChevronRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        {/* Botón cerrar */}
        <button
          type="button"
          onClick={markAsSeen}
          className="text-stone-400 hover:text-stone-700 p-1 rounded-lg hover:bg-stone-100 transition-colors shrink-0 relative z-10 cursor-pointer"
          aria-label={isEn ? 'Dismiss' : 'Cerrar'}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
