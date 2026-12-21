"use client";

import React, {
  useState,
  useRef,
  useEffect,
  useImperativeHandle,
  forwardRef,
  useCallback,
} from 'react';
import { Camera, PawPrint, ZoomIn, ZoomOut, Move, RotateCcw } from 'lucide-react';

export interface PolaroidPhotoCropperHandle {
  exportCroppedFile: (baseFileName?: string) => Promise<File | null>;
}

interface PolaroidPhotoCropperProps {
  imageSrc: string | null;
  shortTitle: string;
  authorUsername: string;
  isEnglish?: boolean;
  emptyPlaceholder?: string;
  compact?: boolean;
}

const TARGET_WIDTH = 900;
const TARGET_HEIGHT = 1200; // Exact 3:4 postcard ratio
const TARGET_RATIO = TARGET_WIDTH / TARGET_HEIGHT; // 0.75

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

const PolaroidPhotoCropper = forwardRef<PolaroidPhotoCropperHandle, PolaroidPhotoCropperProps>(
  function PolaroidPhotoCropper(
    {
      imageSrc,
      shortTitle,
      authorUsername,
      isEnglish = false,
      emptyPlaceholder,
      compact = false,
    },
    ref
  ) {
    const viewportRef = useRef<HTMLDivElement>(null);
    const imgRef = useRef<HTMLImageElement | null>(null);

    const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
    const [loadError, setLoadError] = useState<boolean>(false);
    const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 240, h: 320 });

    // panX, panY en rango normalizado [-1, 1] para ser 100% independiente del tamaño de pantalla
    const [panX, setPanX] = useState<number>(0);
    const [panY, setPanY] = useState<number>(0);
    const [zoom, setZoom] = useState<number>(1);
    const [isDragging, setIsDragging] = useState<boolean>(false);

    const dragStartRef = useRef<{
      pointerX: number;
      pointerY: number;
      startPanX: number;
      startPanY: number;
    } | null>(null);

    const touchStateRef = useRef<
      | {
          mode: 'pan';
          startX: number;
          startY: number;
          startPanX: number;
          startPanY: number;
        }
      | {
          mode: 'pinch';
          startDist: number;
          startZoom: number;
          startMidX: number;
          startMidY: number;
          startPanX: number;
          startPanY: number;
        }
      | null
    >(null);

    // Resetear encuadre al cambiar de imagen y recuperar dimensiones si ya cargó en caché/dataURL
    useEffect(() => {
      setPanX(0);
      setPanY(0);
      setZoom(1);
      setLoadError(false);

      const el = imgRef.current;
      if (imageSrc && el && el.complete && el.naturalWidth > 0 && el.naturalHeight > 0) {
        setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
      } else {
        setNaturalSize(null);
      }
    }, [imageSrc]);

    // Medir el tamaño real del recuadro 3:4
    const updateViewportSize = useCallback(() => {
      if (!viewportRef.current) return;
      const rect = viewportRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ w: rect.width, h: rect.height });
      }
    }, []);

    useEffect(() => {
      updateViewportSize();
      if (typeof ResizeObserver !== 'undefined' && viewportRef.current) {
        const obs = new ResizeObserver(updateViewportSize);
        obs.observe(viewportRef.current);
        return () => obs.disconnect();
      }
      window.addEventListener('resize', updateViewportSize);
      return () => window.removeEventListener('resize', updateViewportSize);
    }, [updateViewportSize, imageSrc]);

    // Calcular dimensiones exactas de cobertura (cover) dentro del recuadro 3:4
    const imgRatio = naturalSize ? naturalSize.w / naturalSize.h : TARGET_RATIO;
    const isLandscape = naturalSize ? naturalSize.w > naturalSize.h : false;

    const baseW = imgRatio > TARGET_RATIO ? viewportSize.h * imgRatio : viewportSize.w;
    const baseH = imgRatio > TARGET_RATIO ? viewportSize.h : viewportSize.w / imgRatio;

    const dispW = baseW * zoom;
    const dispH = baseH * zoom;

    const maxShiftX = Math.max(0, (dispW - viewportSize.w) / 2);
    const maxShiftY = Math.max(0, (dispH - viewportSize.h) / 2);
    const canPan = maxShiftX > 0.5 || maxShiftY > 0.5;

    const shiftX = panX * maxShiftX;
    const shiftY = panY * maxShiftY;

    // Refs sincronizadas para listeners táctiles nativos (passive: false) sin cierres obsoletos
    const liveMetricsRef = useRef({
      imageSrc,
      hasNaturalSize: Boolean(naturalSize),
      panX,
      panY,
      zoom,
      maxShiftX,
      maxShiftY,
      baseW,
      baseH,
      viewportW: viewportSize.w,
      viewportH: viewportSize.h,
    });
    liveMetricsRef.current = {
      imageSrc,
      hasNaturalSize: Boolean(naturalSize),
      panX,
      panY,
      zoom,
      maxShiftX,
      maxShiftY,
      baseW,
      baseH,
      viewportW: viewportSize.w,
      viewportH: viewportSize.h,
    };

    // Listeners táctiles nativos (passive: false) para iOS Safari, Android Chrome y PWA:
    // - 1 dedo: arrastre fluido sin que la página haga scroll ni dispare pointercancel
    // - 2 dedos: pellizco (pinch-to-zoom) + encuadre simultáneo
    useEffect(() => {
      const el = viewportRef.current;
      if (!el) return;

      const getTouchDist = (t1: Touch, t2: Touch) =>
        Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

      const onTouchStart = (e: TouchEvent) => {
        const m = liveMetricsRef.current;
        if (!m.imageSrc) return;

        // Recuperar naturalSize si la imagen ya estaba lista
        if (!m.hasNaturalSize && imgRef.current && imgRef.current.naturalWidth > 0) {
          setNaturalSize({ w: imgRef.current.naturalWidth, h: imgRef.current.naturalHeight });
        }

        if (e.touches.length === 1) {
          e.preventDefault();
          const t = e.touches[0];
          setIsDragging(true);
          touchStateRef.current = {
            mode: 'pan',
            startX: t.clientX,
            startY: t.clientY,
            startPanX: m.panX,
            startPanY: m.panY,
          };
        } else if (e.touches.length >= 2) {
          e.preventDefault();
          const t1 = e.touches[0];
          const t2 = e.touches[1];
          setIsDragging(true);
          touchStateRef.current = {
            mode: 'pinch',
            startDist: Math.max(10, getTouchDist(t1, t2)),
            startZoom: m.zoom,
            startMidX: (t1.clientX + t2.clientX) / 2,
            startMidY: (t1.clientY + t2.clientY) / 2,
            startPanX: m.panX,
            startPanY: m.panY,
          };
        }
      };

      const onTouchMove = (e: TouchEvent) => {
        const ts = touchStateRef.current;
        if (!ts) return;
        const m = liveMetricsRef.current;
        e.preventDefault();

        if (e.touches.length === 1 && ts.mode === 'pan') {
          const t = e.touches[0];
          const dx = t.clientX - ts.startX;
          const dy = t.clientY - ts.startY;

          if (m.maxShiftX > 0.5) {
            setPanX(clamp(ts.startPanX + dx / m.maxShiftX, -1, 1));
          }
          if (m.maxShiftY > 0.5) {
            setPanY(clamp(ts.startPanY + dy / m.maxShiftY, -1, 1));
          }
        } else if (e.touches.length >= 2) {
          const t1 = e.touches[0];
          const t2 = e.touches[1];
          const dist = Math.max(10, getTouchDist(t1, t2));
          const midX = (t1.clientX + t2.clientX) / 2;
          const midY = (t1.clientY + t2.clientY) / 2;

          if (ts.mode !== 'pinch') {
            touchStateRef.current = {
              mode: 'pinch',
              startDist: dist,
              startZoom: m.zoom,
              startMidX: midX,
              startMidY: midY,
              startPanX: m.panX,
              startPanY: m.panY,
            };
            return;
          }

          const nextZoom = clamp(Number((ts.startZoom * (dist / ts.startDist)).toFixed(2)), 1, 3);
          setZoom(nextZoom);

          const nextMaxShiftX = Math.max(0, (m.baseW * nextZoom - m.viewportW) / 2);
          const nextMaxShiftY = Math.max(0, (m.baseH * nextZoom - m.viewportH) / 2);
          const dx = midX - ts.startMidX;
          const dy = midY - ts.startMidY;

          if (nextMaxShiftX > 0.5) {
            setPanX(clamp(ts.startPanX + dx / nextMaxShiftX, -1, 1));
          }
          if (nextMaxShiftY > 0.5) {
            setPanY(clamp(ts.startPanY + dy / nextMaxShiftY, -1, 1));
          }
        }
      };

      const onTouchEnd = (e: TouchEvent) => {
        if (e.touches.length === 1) {
          // Si levantó uno de los dos dedos, continuar en modo pan suavemente sin salto
          const t = e.touches[0];
          const m = liveMetricsRef.current;
          touchStateRef.current = {
            mode: 'pan',
            startX: t.clientX,
            startY: t.clientY,
            startPanX: m.panX,
            startPanY: m.panY,
          };
          return;
        }
        touchStateRef.current = null;
        setIsDragging(false);
      };

      el.addEventListener('touchstart', onTouchStart, { passive: false });
      el.addEventListener('touchmove', onTouchMove, { passive: false });
      el.addEventListener('touchend', onTouchEnd);
      el.addEventListener('touchcancel', onTouchEnd);

      return () => {
        el.removeEventListener('touchstart', onTouchStart);
        el.removeEventListener('touchmove', onTouchMove);
        el.removeEventListener('touchend', onTouchEnd);
        el.removeEventListener('touchcancel', onTouchEnd);
      };
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      // En pantallas táctiles, los listeners nativos (touchstart/touchmove) manejan 100% el gesto
      if (e.pointerType === 'touch') return;
      if (!imageSrc) return;
      if (!naturalSize && imgRef.current && imgRef.current.naturalWidth > 0) {
        setNaturalSize({ w: imgRef.current.naturalWidth, h: imgRef.current.naturalHeight });
      }
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      setIsDragging(true);
      dragStartRef.current = {
        pointerX: e.clientX,
        pointerY: e.clientY,
        startPanX: panX,
        startPanY: panY,
      };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch') return;
      if (!isDragging || !dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.pointerX;
      const dy = e.clientY - dragStartRef.current.pointerY;

      if (maxShiftX > 0.5) {
        setPanX(clamp(dragStartRef.current.startPanX + dx / maxShiftX, -1, 1));
      }
      if (maxShiftY > 0.5) {
        setPanY(clamp(dragStartRef.current.startPanY + dy / maxShiftY, -1, 1));
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch') return;
      if (!isDragging) return;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      setIsDragging(false);
      dragStartRef.current = null;
    };

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
      if (!imageSrc || !naturalSize) return;
      e.preventDefault();
      const delta = -e.deltaY * 0.0015;
      setZoom((prev) => clamp(Number((prev + delta).toFixed(2)), 1, 3));
    };

    const handleReset = () => {
      setPanX(0);
      setPanY(0);
      setZoom(1);
    };

    // Exportar imagen recortada exactamente a 900x1200 (3:4) y comprimida (~180-280KB)
    useImperativeHandle(
      ref,
      () => ({
        exportCroppedFile: async (baseFileName = 'polaroid') => {
          if (!imageSrc || loadError) return null;

          // Cargar imagen para dibujo seguro en canvas (sin crossOrigin en blob:/data: para evitar fallos en Android)
          const isRemoteUrl = /^https?:\/\//i.test(imageSrc);
          const img = await new Promise<HTMLImageElement | null>((resolve) => {
            if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
              resolve(imgRef.current);
              return;
            }
            const loader = new window.Image();
            if (isRemoteUrl) {
              loader.crossOrigin = 'anonymous';
            }
            loader.onload = () => {
              if (loader.naturalWidth > 0 && loader.naturalHeight > 0) {
                resolve(loader);
              } else {
                resolve(null);
              }
            };
            loader.onerror = () => resolve(null);
            loader.src = imageSrc;
          });

          if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) {
            return null;
          }

          const natW = img.naturalWidth;
          const natH = img.naturalHeight;
          const ratio = natW / natH;

          const canvas = document.createElement('canvas');
          canvas.width = TARGET_WIDTH;
          canvas.height = TARGET_HEIGHT;
          const ctx = canvas.getContext('2d');
          if (!ctx) return null;

          // Fondo neutro por seguridad
          ctx.fillStyle = '#f5f5f4';
          ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

          // Misma fórmula exacta usada en el visor
          const cBaseW = ratio > TARGET_RATIO ? TARGET_HEIGHT * ratio : TARGET_WIDTH;
          const cBaseH = ratio > TARGET_RATIO ? TARGET_HEIGHT : TARGET_WIDTH / ratio;
          const cDispW = cBaseW * zoom;
          const cDispH = cBaseH * zoom;

          const cMaxShiftX = Math.max(0, (cDispW - TARGET_WIDTH) / 2);
          const cMaxShiftY = Math.max(0, (cDispH - TARGET_HEIGHT) / 2);

          const drawX = (TARGET_WIDTH - cDispW) / 2 + panX * cMaxShiftX;
          const drawY = (TARGET_HEIGHT - cDispH) / 2 + panY * cMaxShiftY;

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, drawX, drawY, cDispW, cDispH);

          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
          );
          if (!blob) return null;

          const safeName = baseFileName
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'polaroid';

          return new File([blob], `${safeName}-3x4.jpg`, { type: 'image/jpeg' });
        },
      }),
      [imageSrc, loadError, zoom, panX, panY]
    );

    return (
      <div className={`w-full ${compact ? 'max-w-[235px]' : 'max-w-[295px]'} mx-auto flex flex-col items-center`}>
        {/* Marco Blanco Estilo Polaroid */}
        <div className="w-full bg-white p-2.5 sm:p-3 pb-2 rounded-[3px] shadow-2xl border-2 border-stone-200/90 flex flex-col">
          {/* Parte superior: Nombre corto */}
          <div className="pt-0.5 pb-1.5 px-1 text-center">
            <p className="text-xs sm:text-sm font-black tracking-tight text-stone-800 truncate leading-tight">
              {shortTitle || (isEnglish ? 'Destination Name' : 'Nombre Corto')}
            </p>
          </div>

          {/* Visor interactivo 3:4 */}
          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            style={{
              touchAction: 'none',
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
            }}
            className={`relative aspect-[3/4] w-full overflow-hidden bg-stone-100 border border-stone-200 select-none touch-none ${
              imageSrc
                ? isDragging
                  ? 'cursor-grabbing'
                  : 'cursor-grab'
                : 'flex items-center justify-center'
            }`}
          >
            {imageSrc && !loadError ? (
              <>
                <img
                  ref={imgRef}
                  src={imageSrc}
                  alt="Crop preview"
                  draggable={false}
                  crossOrigin={/^https?:\/\//i.test(imageSrc) ? 'anonymous' : undefined}
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                      setLoadError(false);
                      setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                    }
                  }}
                  onError={() => {
                    setLoadError(true);
                    setNaturalSize(null);
                  }}
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: `${dispW}px`,
                    height: `${dispH}px`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    transform: `translate(calc(-50% + ${shiftX}px), calc(-50% + ${shiftY}px))`,
                    pointerEvents: 'none',
                    userSelect: 'none',
                  }}
                />

                {/* Guías de tercios sutiles mientras arrastra */}
                {isDragging && (
                  <div className="absolute inset-0 pointer-events-none z-20">
                    <div className="absolute inset-x-0 top-1/3 border-t border-white/50" />
                    <div className="absolute inset-x-0 top-2/3 border-t border-white/50" />
                    <div className="absolute inset-y-0 left-1/3 border-l border-white/50" />
                    <div className="absolute inset-y-0 left-2/3 border-l border-white/50" />
                  </div>
                )}

                {/* Indicador flotante de arrastre */}
                {!isDragging && (
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 pointer-events-none px-2.5 py-1 rounded-full bg-stone-950/70 text-white backdrop-blur-xs text-[10px] font-bold whitespace-nowrap flex items-center gap-1 shadow-md border border-white/15">
                    <Move size={11} className="text-amber-300 shrink-0" />
                    <span>
                      {!canPan
                        ? isEnglish
                          ? '3:4 exact fit · Pinch or zoom to move'
                          : 'Encuadre 3:4 exacto · Hacé zoom para mover'
                        : isLandscape
                        ? isEnglish
                          ? 'Drag ↔ or pinch to frame'
                          : 'Arrastra ↔ o pellizca para encuadrar'
                        : isEnglish
                        ? 'Drag or pinch to adjust frame'
                        : 'Arrastra o pellizca para encuadrar'}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center p-5 text-stone-400 flex flex-col items-center gap-2">
                <Camera size={32} className="opacity-50" />
                <p className="text-xs font-bold leading-snug">
                  {loadError
                    ? isEnglish
                      ? 'Could not preview this photo format on your device. Please pick a JPG or PNG photo.'
                      : 'No pudimos previsualizar este formato en tu dispositivo. Probá seleccionando una foto JPG o PNG.'
                    : emptyPlaceholder ||
                      (isEnglish
                        ? 'Your photo will appear here in 3:4 postcard format'
                        : 'Tu foto aparecerá aquí con dimensiones exactas de postal (3:4)')}
                </p>
              </div>
            )}
          </div>

          {/* Parte inferior: Crédito @usuario */}
          <div className="pt-2 pb-0.5 px-1 flex justify-between items-center gap-2">
            <div className="flex items-center gap-1 min-w-0">
              <Camera size={11} className="text-emerald-600 shrink-0" />
              <span className="text-[11px] sm:text-xs font-extrabold text-stone-700 truncate">
                @{authorUsername || (isEnglish ? 'Explorer' : 'TuUsuario')}
              </span>
            </div>
            <div className="flex items-center gap-1 bg-stone-100 px-2 py-0.5 rounded-full border border-stone-200 shrink-0">
              <span className="text-[10px] font-bold text-stone-600">--</span>
              <PawPrint size={9.5} className="text-emerald-500 fill-emerald-500" />
            </div>
          </div>
        </div>

        {/* Controles de Zoom + Reset (solo visibles cuando hay imagen cargada) */}
        {imageSrc && (
          <div className="w-full mt-3 bg-white/90 backdrop-blur-sm rounded-2xl p-2.5 sm:p-3 border border-stone-200 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
              <span>
                {isLandscape
                  ? isEnglish
                    ? '↔ Horizontal photo · Auto 3:4 crop'
                    : '↔ Foto horizontal · Recorte 3:4'
                  : isEnglish
                  ? '↕ Vertical photo · Auto 3:4 crop'
                  : '↕ Foto vertical · Recorte 3:4'}
              </span>
              <span className="text-emerald-700">{zoom.toFixed(1)}x</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoom((z) => clamp(Number((z - 0.15).toFixed(2)), 1, 3))}
                className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer shrink-0"
                title={isEnglish ? 'Zoom out' : 'Alejar'}
              >
                <ZoomOut size={14} />
              </button>

              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                aria-label={isEnglish ? 'Zoom photo' : 'Zoom de la foto'}
                className="flex-1 accent-emerald-600 h-1.5 bg-stone-200 rounded-lg cursor-pointer"
              />

              <button
                type="button"
                onClick={() => setZoom((z) => clamp(Number((z + 0.15).toFixed(2)), 1, 3))}
                className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer shrink-0"
                title={isEnglish ? 'Zoom in' : 'Acercar'}
              >
                <ZoomIn size={14} />
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 cursor-pointer shrink-0"
                title={isEnglish ? 'Center photo' : 'Centrar foto'}
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
);

export default PolaroidPhotoCropper;
