import { resolveLugarImageUrl } from './postcardImages';
import { getShortPlaceTitle } from './shortTitle';

export interface WrappedLugarItem {
  id: string;
  nombre: string;
  nombre_en?: string;
  categoria: string;
  ubicacion: string;
  imagenUrl: string;
  communityImageUrl?: string | null;
}

export type TravelerLevelId =
  | 'sofa'
  | 'finde'
  | 'pata_caliente'
  | 'viajero_pro'
  | 'leyenda_tica';

export interface TravelerLevelConfig {
  id: TravelerLevelId;
  emoji: string;
  titleEs: string;
  titleEsFem?: string;
  titleEn: string;
  oticoMessageEs: string;
  oticoMessageEn: string;
  oticoImage: string;
  bgGradientClass: string;
  canvasStops: [string, string, string];
  accentHex: string;
  accentSoftHex: string;
  pillClass: string;
}

export function getLocalizedLevelTitle(
  level: TravelerLevelConfig,
  isEn: boolean,
  gender?: string | null
): string {
  if (isEn) return level.titleEn;
  const isFemale = typeof gender === 'string' && gender.toUpperCase() === 'FEMENINO';
  if (isFemale && level.titleEsFem) {
    return level.titleEsFem;
  }
  return level.titleEs;
}

export interface Wrapped2026Stats {
  selectedCount: number;
  totalCount: number;
  percentage: number;
  level: TravelerLevelConfig;
  provincesVisited: string[];
  favoritePlaces: WrappedLugarItem[];
  topCategoryEmoji: string;
  topCategoryLabelEs: string;
  topCategoryLabelEn: string;
}

export const COSTA_RICA_PROVINCES = [
  { key: 'SAN JOSE', short: 'SJ', label: 'San José' },
  { key: 'ALAJUELA', short: 'AL', label: 'Alajuela' },
  { key: 'CARTAGO', short: 'CA', label: 'Cartago' },
  { key: 'HEREDIA', short: 'HE', label: 'Heredia' },
  { key: 'GUANACASTE', short: 'GU', label: 'Guanacaste' },
  { key: 'PUNTARENAS', short: 'PU', label: 'Puntarenas' },
  { key: 'LIMON', short: 'LI', label: 'Limón' },
] as const;

/**
 * 24 destinos más icónicos de Costa Rica (cubriendo las 7 provincias)
 * para mostrar de entrada en el Paso 1 antes de expandir el catálogo completo.
 */
export const ICONIC_2026_NAMES: readonly string[] = [
  'Volcán Arenal',
  'Volcán Poás',
  'Volcán Irazú',
  'Cerro Pelado',
  'Monteverde',
  'Parque Nacional Manuel Antonio',
  'Playa Manuel Antonio',
  'Playa Tamarindo',
  'Playa Conchal',
  'Playa Santa Teresa',
  'Playa Jacó',
  'Playa Puerto Viejo / Cocles',
  'Playa Uvita',
  'Parque Nacional Marino Ballena',
  'Parque Nacional Cahuita',
  'Parque Nacional Tortuguero',
  'Parque Nacional Chirripó',
  'Parque Nacional Corcovado',
  'Río Celeste',
  'Catarata La Fortuna',
  'Catarata Nauyaca',
  'Catarata Del Toro',
  'Teatro Nacional de Costa Rica',
  'Basílica de Nuestra Señora de los Ángeles',
];

export const TRAVELER_LEVELS: Record<TravelerLevelId, TravelerLevelConfig> = {
  sofa: {
    id: 'sofa',
    emoji: '🛋️',
    titleEs: 'Turista de Sofá',
    titleEn: 'Couch Tourist',
    oticoMessageEs:
      '¡Alistá la mochila! Hay que sacar ese pasaporte a pasear; Costa Rica te espera con café, playa y volcán.',
    oticoMessageEn:
      'Time to take that passport outside! Costa Rica is waiting for you with beaches, volcanoes, and pura vida.',
    oticoImage: '/images/Imagenes_Pagina/Otico-modos-curoiso.png',
    bgGradientClass: 'from-[#102533] via-[#1b3b4b] to-[#0d1f26]',
    canvasStops: ['#102533', '#1c4052', '#0d1e27'],
    accentHex: '#38bdf8',
    accentSoftHex: 'rgba(56, 189, 248, 0.20)',
    pillClass: 'bg-sky-400/20 text-sky-200 border-sky-300/40',
  },
  finde: {
    id: 'finde',
    emoji: '🎒',
    titleEs: 'Explorador de Finde',
    titleEsFem: 'Exploradora de Finde',
    titleEn: 'Weekend Explorer',
    oticoMessageEs:
      '¡Buen arranque! Ya probaste el sabor del ride tico; ahora toca agarrar carretera y sumar más provincias.',
    oticoMessageEn:
      'Great start! You already caught the Costa Rica road-trip bug — time to explore even more provinces.',
    oticoImage: '/images/Imagenes_Pagina/Otico_de_viaje.png',
    bgGradientClass: 'from-[#0d2f24] via-[#134e3a] to-[#0a231c]',
    canvasStops: ['#0d2f24', '#14523d', '#09211a'],
    accentHex: '#34d399',
    accentSoftHex: 'rgba(52, 211, 153, 0.22)',
    pillClass: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40',
  },
  pata_caliente: {
    id: 'pata_caliente',
    emoji: '🔥',
    titleEs: 'Pata Caliente',
    titleEn: 'Restless Wanderer',
    oticoMessageEs:
      '¡Qué nivel de ride! No parás en casa ni un domingo, tenés alma pura de roadtrip tico.',
    oticoMessageEn:
      'What a pace! You can barely stay home on a Sunday — pure Costa Rican road-trip energy.',
    oticoImage: '/images/Imagenes_Pagina/Otico-modos-nomada.png',
    bgGradientClass: 'from-[#2f1708] via-[#6b2d0c] to-[#1f1008]',
    canvasStops: ['#301708', '#73310d', '#1c0f07'],
    accentHex: '#fb923c',
    accentSoftHex: 'rgba(251, 146, 60, 0.24)',
    pillClass: 'bg-orange-400/20 text-orange-200 border-orange-300/40',
  },
  viajero_pro: {
    id: 'viajero_pro',
    emoji: '🧭',
    titleEs: 'Viajero Pro',
    titleEsFem: 'Viajera Pro',
    titleEn: 'Pro Traveler',
    oticoMessageEs:
      '¡Respeto total! Conocés rincones mágicos que muchos solo ven en fotos. ¡Dominás el mapa tico!',
    oticoMessageEn:
      'Total respect! You have visited hidden gems most people only see in photos. True map master!',
    oticoImage: '/images/Imagenes_Pagina/Otico-modos-nomada2.PNG',
    bgGradientClass: 'from-[#1a1238] via-[#341f6b] to-[#111830]',
    canvasStops: ['#1a1238', '#362070', '#101933'],
    accentHex: '#c084fc',
    accentSoftHex: 'rgba(192, 132, 252, 0.24)',
    pillClass: 'bg-purple-400/20 text-purple-200 border-purple-300/40',
  },
  leyenda_tica: {
    id: 'leyenda_tica',
    emoji: '👑',
    titleEs: 'Leyenda Tica',
    titleEn: 'Tico Legend',
    oticoMessageEs:
      '¡Nivel legendario desbloqueado! Conocés Costa Rica como la palma de tu mano. ¡Pura vida al máximo!',
    oticoMessageEn:
      'Legendary status unlocked! You know Costa Rica like the back of your hand. Peak Pura Vida!',
    oticoImage: '/images/Imagenes_Pagina/Otico-modos-conquitador.png',
    bgGradientClass: 'from-[#281e06] via-[#4c3809] to-[#11241a]',
    canvasStops: ['#2b2006', '#57400a', '#0f2419'],
    accentHex: '#fbbf24',
    accentSoftHex: 'rgba(251, 191, 36, 0.25)',
    pillClass: 'bg-amber-400/20 text-amber-200 border-amber-300/50',
  },
};

export function getTravelerLevelByPercentage(percentage: number): TravelerLevelConfig {
  if (percentage <= 5) return TRAVELER_LEVELS.sofa;
  if (percentage <= 15) return TRAVELER_LEVELS.finde;
  if (percentage <= 35) return TRAVELER_LEVELS.pata_caliente;
  if (percentage <= 60) return TRAVELER_LEVELS.viajero_pro;
  return TRAVELER_LEVELS.leyenda_tica;
}

export function normalizeText(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function extractProvincesFromUbicacion(ubicacion: string): string[] {
  const norm = normalizeText(ubicacion);
  const found: string[] = [];
  if (norm.includes('san jose')) found.push('SAN JOSE');
  if (norm.includes('alajuela')) found.push('ALAJUELA');
  if (norm.includes('cartago')) found.push('CARTAGO');
  if (norm.includes('heredia')) found.push('HEREDIA');
  if (norm.includes('guanacaste')) found.push('GUANACASTE');
  if (norm.includes('puntarenas')) found.push('PUNTARENAS');
  if (norm.includes('limon')) found.push('LIMON');
  return found;
}

export function getCategoryEmoji(categoria: string): string {
  switch (categoria) {
    case 'VOLCAN':
      return '🌋';
    case 'PARQUE_NACIONAL':
      return '🌲';
    case 'PLAYA':
      return '🏖️';
    case 'RIOS_Y_CATARATAS':
      return '💧';
    case 'LAGUNAS':
      return '🏞️';
    case 'BOSQUES_RESERVAS':
      return '🌳';
    case 'CIUDAD_Y_CULTURA':
    case 'HITOS_CULTURALES':
      return '🏛️';
    default:
      return '📍';
  }
}

export function getCategoryDisplayName(categoria: string): { es: string; en: string } {
  switch (categoria) {
    case 'VOLCAN':
      return { es: 'Volcanes', en: 'Volcanoes' };
    case 'PARQUE_NACIONAL':
      return { es: 'Parques Nacionales', en: 'National Parks' };
    case 'PLAYA':
      return { es: 'Playas', en: 'Beaches' };
    case 'RIOS_Y_CATARATAS':
      return { es: 'Ríos y Cataratas', en: 'Rivers & Waterfalls' };
    case 'LAGUNAS':
      return { es: 'Lagunas', en: 'Lagoons' };
    case 'BOSQUES_RESERVAS':
      return { es: 'Bosques y Reservas', en: 'Forests & Reserves' };
    case 'CIUDAD_Y_CULTURA':
    case 'HITOS_CULTURALES':
      return { es: 'Ciudad y Cultura', en: 'City & Culture' };
    default:
      return { es: 'Destinos', en: 'Destinations' };
  }
}

export function getThumbnailForWrappedLugar(lugar: WrappedLugarItem): string {
  return resolveLugarImageUrl({
    nombre: lugar.nombre,
    nombre_en: lugar.nombre_en,
    categoria: lugar.categoria,
    imagenUrl: lugar.imagenUrl,
  });
}

export function computeWrapped2026Stats(
  selectedIds: string[],
  allLugares: WrappedLugarItem[]
): Wrapped2026Stats {
  const idSet = new Set(selectedIds);
  const selectedPlaces = allLugares.filter((l) => idSet.has(l.id));
  const totalCount = Math.max(1, allLugares.length);
  const selectedCount = selectedPlaces.length;
  const percentage =
    selectedCount === 0
      ? 0
      : Math.min(100, Math.max(1, Math.round((selectedCount / totalCount) * 100)));

  const level = getTravelerLevelByPercentage(percentage);

  const provinceSet = new Set<string>();
  const categoryCount = new Map<string, number>();

  selectedPlaces.forEach((p) => {
    extractProvincesFromUbicacion(p.ubicacion).forEach((prov) => provinceSet.add(prov));
    categoryCount.set(p.categoria, (categoryCount.get(p.categoria) || 0) + 1);
  });

  let topCategory = 'PLAYA';
  let topCatMax = -1;
  categoryCount.forEach((cnt, cat) => {
    if (cnt > topCatMax) {
      topCatMax = cnt;
      topCategory = cat;
    }
  });

  // Priorizar destinos icónicos en la lista de destacados de la tarjeta
  const iconicOrder = new Map<string, number>();
  ICONIC_2026_NAMES.forEach((name, idx) => iconicOrder.set(normalizeText(name), idx));

  const favoritePlaces = [...selectedPlaces]
    .sort((a, b) => {
      const ia = iconicOrder.has(normalizeText(a.nombre)) ? iconicOrder.get(normalizeText(a.nombre))! : 999;
      const ib = iconicOrder.has(normalizeText(b.nombre)) ? iconicOrder.get(normalizeText(b.nombre))! : 999;
      return ia - ib;
    })
    .slice(0, 6);

  const catLabel = getCategoryDisplayName(topCategory);

  return {
    selectedCount,
    totalCount,
    percentage,
    level,
    provincesVisited: Array.from(provinceSet),
    favoritePlaces,
    topCategoryEmoji: getCategoryEmoji(topCategory),
    topCategoryLabelEs: catLabel.es,
    topCategoryLabelEn: catLabel.en,
  };
}

/* -------------------------------------------------------------------------- */
/*  Generador HD 1080×1920 PNG (Canvas 2D nativo — 100% compatible iOS/TikTok) */
/* -------------------------------------------------------------------------- */

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface RenderWrapped2026Params {
  stats: Wrapped2026Stats;
  username?: string | null;
  gender?: string | null;
  isEn: boolean;
}

export async function renderWrapped2026Canvas({
  stats,
  username,
  gender,
  isEn,
}: RenderWrapped2026Params): Promise<{ blob: Blob; dataUrl: string }> {
  const W = 1080;
  const H = 1920;

  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await document.fonts.ready;
    } catch {}
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const { level } = stats;
  const fontStack = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  // 1. Fondo degradado vertical-diagonal estilo Spotify Wrapped
  const bgGrad = ctx.createLinearGradient(0, 0, W * 0.8, H);
  bgGrad.addColorStop(0, level.canvasStops[0]);
  bgGrad.addColorStop(0.52, level.canvasStops[1]);
  bgGrad.addColorStop(1, level.canvasStops[2]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Orbes luminosos decorativos
  const orb1 = ctx.createRadialGradient(W * 0.85, H * 0.14, 20, W * 0.85, H * 0.14, 460);
  orb1.addColorStop(0, level.accentSoftHex);
  orb1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, W, H);

  const orb2 = ctx.createRadialGradient(W * 0.14, H * 0.72, 20, W * 0.14, H * 0.72, 480);
  orb2.addColorStop(0, 'rgba(16, 185, 129, 0.18)');
  orb2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, W, H);

  // Cuadrícula muy sutil de textura editorial
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= W; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy <= H; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Marco interior sutil
  drawRoundedRect(ctx, 38, 38, W - 76, H - 76, 48);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Cargar assets locales (Otico + Logo Colectikos) en paralelo
  const [oticoImg, logoImg] = await Promise.all([
    loadImageElement(level.oticoImage),
    loadImageElement('/images/Imagenes_Pagina/logo_colectikos_oro.PNG'),
  ]);

  // 3. Encabezado superior (Pill "TU RESUMEN VIAJERO 2026")
  const headerText = isEn ? '🇨🇷  YOUR 2026 TRAVEL WRAPPED' : '🇨🇷  TU RESUMEN VIAJERO 2026';
  ctx.font = `900 30px ${fontStack}`;
  const headerPillW = Math.min(W - 140, ctx.measureText(headerText).width + 88);
  const headerPillX = (W - headerPillW) / 2;
  drawRoundedRect(ctx, headerPillX, 92, headerPillW, 74, 37);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(headerText, W / 2, 130);

  // Sub-badge de @usuario si existe
  let cursorY = 205;
  if (username && username.trim()) {
    const cleanHandle = `@${username.trim().replace(/^@+/, '')}`;
    ctx.font = `800 34px ${fontStack}`;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(cleanHandle, W / 2, cursorY);
    cursorY += 42;
  } else {
    cursorY += 12;
  }

  // 4. Porcentaje Gigante Hero
  const pctY = cursorY + 135;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.font = `900 228px ${fontStack}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${stats.percentage}%`, W / 2, pctY);
  ctx.restore();

  // Subtítulo debajo del porcentaje
  ctx.font = `800 42px ${fontStack}`;
  ctx.fillStyle = level.accentHex;
  ctx.fillText(
    isEn ? 'of Costa Rica explored in 2026' : 'de Costa Rica explorado en 2026',
    W / 2,
    pctY + 138
  );

  // Barra de progreso de Costa Rica
  const barW = 780;
  const barX = (W - barW) / 2;
  const barY = pctY + 186;
  drawRoundedRect(ctx, barX, barY, barW, 22, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();

  const fillW = Math.max(stats.percentage > 0 ? 34 : 0, Math.round((barW * stats.percentage) / 100));
  if (fillW > 0) {
    const barGrad = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
    barGrad.addColorStop(0, level.accentHex);
    barGrad.addColorStop(1, '#fde047');
    drawRoundedRect(ctx, barX, barY, fillW, 22, 11);
    ctx.fillStyle = barGrad;
    ctx.fill();
  }

  ctx.font = `700 30px ${fontStack}`;
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillText(
    isEn
      ? `${stats.selectedCount} of ${stats.totalCount} destinations  •  ${stats.provincesVisited.length}/7 provinces`
      : `${stats.selectedCount} de ${stats.totalCount} destinos  •  ${stats.provincesVisited.length}/7 provincias`,
    W / 2,
    barY + 56
  );

  // 5. Tarjeta de Nivel Viajero + Mascota Otico
  const cardX = 76;
  const cardY = barY + 104;
  const cardW = W - 152;
  const cardH = 330;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fill();
  ctx.strokeStyle = level.accentHex;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Otico a la izquierda dentro de la tarjeta
  const oticoBoxSize = 230;
  const oticoX = cardX + 36;
  const oticoY = cardY + (cardH - oticoBoxSize) / 2;
  drawRoundedRect(ctx, oticoX, oticoY, oticoBoxSize, oticoBoxSize, 32);
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  ctx.fill();

  if (oticoImg) {
    const scale = Math.min(
      (oticoBoxSize - 24) / oticoImg.naturalWidth,
      (oticoBoxSize - 24) / oticoImg.naturalHeight
    );
    const drawW = oticoImg.naturalWidth * scale;
    const drawH = oticoImg.naturalHeight * scale;
    ctx.drawImage(
      oticoImg,
      oticoX + (oticoBoxSize - drawW) / 2,
      oticoY + (oticoBoxSize - drawH) / 2,
      drawW,
      drawH
    );
  }

  // Texto del nivel a la derecha
  const textStartX = oticoX + oticoBoxSize + 36;
  const textMaxW = cardX + cardW - textStartX - 36;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `800 24px ${fontStack}`;
  ctx.fillStyle = level.accentHex;
  ctx.fillText(isEn ? 'YOUR TRAVELER LEVEL' : 'TU NIVEL VIAJERO', textStartX, cardY + 42);

  ctx.font = `900 48px ${fontStack}`;
  ctx.fillStyle = '#ffffff';
  const levelTitle = `${level.emoji} ${getLocalizedLevelTitle(level, isEn, gender)}`;
  ctx.fillText(levelTitle, textStartX, cardY + 80);

  ctx.font = `600 27px ${fontStack}`;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  const oticoQuote = `"${isEn ? level.oticoMessageEn : level.oticoMessageEs}"`;
  const quoteLines = wrapCanvasText(ctx, oticoQuote, textMaxW).slice(0, 4);
  quoteLines.forEach((line, idx) => {
    ctx.fillText(line, textStartX, cardY + 152 + idx * 36);
  });

  // 6. Sección de Destinos Favoritos / Visitados
  const favSectionY = cardY + cardH + 54;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 26px ${fontStack}`;
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillText(
    stats.favoritePlaces.length > 0
      ? isEn
        ? 'HIGHLIGHTED STOPS IN 2026'
        : 'MIS DESTINOS DESTACADOS 2026'
      : isEn
      ? 'NEXT ADVENTURES WAITING IN 2027'
      : 'MIS PRÓXIMOS RIDES ME ESPERAN',
    W / 2,
    favSectionY
  );

  if (stats.favoritePlaces.length > 0) {
    const cols = 2;
    const gapX = 22;
    const gapY = 20;
    const pillW = (cardW - gapX) / cols;
    const pillH = 78;
    const startY = favSectionY + 42;

    stats.favoritePlaces.forEach((place, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const px = cardX + col * (pillW + gapX);
      const py = startY + row * (pillH + gapY);

      drawRoundedRect(ctx, px, py, pillW, pillH, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.11)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const shortName = getShortPlaceTitle(
        isEn && place.nombre_en ? place.nombre_en : place.nombre,
        isEn
      );
      const emoji = getCategoryEmoji(place.categoria);
      ctx.font = `800 28px ${fontStack}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      let label = `${emoji}  ${shortName}`;
      while (ctx.measureText(label).width > pillW - 44 && label.length > 8) {
        label = `${label.slice(0, -2)}…`;
      }
      ctx.fillText(label, px + 24, py + pillH / 2 + 1);
    });

    if (stats.selectedCount > stats.favoritePlaces.length) {
      const extraCount = stats.selectedCount - stats.favoritePlaces.length;
      const rowsUsed = Math.ceil(stats.favoritePlaces.length / cols);
      const extraY = startY + rowsUsed * (pillH + gapY) + 18;
      ctx.textAlign = 'center';
      ctx.font = `800 28px ${fontStack}`;
      ctx.fillStyle = level.accentHex;
      ctx.fillText(
        isEn ? `+ ${extraCount} more destinations unlocked` : `+ ${extraCount} destinos más desbloqueados`,
        W / 2,
        extraY
      );
    }
  } else {
    drawRoundedRect(ctx, cardX + 60, favSectionY + 48, cardW - 120, 140, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.font = `700 30px ${fontStack}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(
      isEn ? '🏖️ Beaches • 🌋 Volcanoes • 💧 Waterfalls' : '🏖️ Playas • 🌋 Volcanes • 💧 Cataratas',
      W / 2,
      favSectionY + 118
    );
  }

  // 7. Mini tracker de las 7 provincias
  const provY = 1525;
  const provPillW = 114;
  const provGap = 18;
  const totalProvW = COSTA_RICA_PROVINCES.length * provPillW + (COSTA_RICA_PROVINCES.length - 1) * provGap;
  const provStartX = (W - totalProvW) / 2;

  ctx.textAlign = 'center';
  ctx.font = `800 22px ${fontStack}`;
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.fillText(isEn ? 'PROVINCES VISITED' : 'PROVINCIAS CONQUISTADAS', W / 2, provY - 38);

  COSTA_RICA_PROVINCES.forEach((prov, idx) => {
    const isVisited = stats.provincesVisited.includes(prov.key);
    const px = provStartX + idx * (provPillW + provGap);

    drawRoundedRect(ctx, px, provY, provPillW, 66, 20);
    ctx.fillStyle = isVisited ? level.accentHex : 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = isVisited ? '#ffffff' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `900 28px ${fontStack}`;
    ctx.fillStyle = isVisited ? '#0c0a09' : 'rgba(255,255,255,0.45)';
    ctx.fillText(prov.short, px + provPillW / 2, provY + 34);
  });

  // 8. Footer Viral + Logo Colectikos
  const footerY = 1655;
  if (logoImg) {
    const logoH = 84;
    const logoW = (logoImg.naturalWidth / logoImg.naturalHeight) * logoH;
    ctx.drawImage(logoImg, (W - logoW) / 2, footerY, logoW, logoH);
  } else {
    ctx.font = `900 44px ${fontStack}`;
    ctx.fillStyle = '#fde047';
    ctx.fillText('COLECTIKOS', W / 2, footerY + 42);
  }

  // Pill CTA viral
  const ctaText = isEn ? 'Make yours at colectikos.com/2026' : 'Hacé el tuyo en colectikos.com/2026';
  ctx.font = `900 32px ${fontStack}`;
  const ctaW = Math.min(W - 140, ctx.measureText(ctaText).width + 90);
  const ctaX = (W - ctaW) / 2;
  const ctaY = footerY + 114;

  drawRoundedRect(ctx, ctaX, ctaY, ctaW, 76, 38);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.fillStyle = '#0c0a09';
  ctx.fillText(ctaText, W / 2, ctaY + 39);

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Could not generate PNG blob'));
      },
      'image/png',
      1.0
    );
  });

  return { blob, dataUrl };
}
