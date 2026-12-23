"use server";

import prisma from '../lib/prisma';
import { mockLugares } from '../data/mockData';
import { ensureDbUser } from './gamification';
import { getCRStartOfDayUTC } from '../lib/dateUtils';
import { hasExtraGameTurnToday } from './pulpe';

export interface GameWordPlace {
  id: string;
  word: string;          // Limpia para la sopa (ej. "ARENAL", "CORCOVADO")
  nombre: string;        // Nombre visible en español
  nombre_en: string;     // Nombre visible en inglés
  categoria: string;
  ubicacion: string;
  imagenUrl: string;
}

const MAX_DAILY_GAMES = 2;
const MAX_DAILY_XP = 100;

// Lista garantizada de destinos emblemáticos de Costa Rica con longitudes entre 4 y 10 letras
const FALLBACK_SOPITIKA_PLACES: GameWordPlace[] = [
  { id: "p-arenal", word: "ARENAL", nombre: "Volcán Arenal", nombre_en: "Arenal Volcano", categoria: "VOLCAN", ubicacion: "Alajuela", imagenUrl: "/images/Postales_Generales/Volcanes/Postales-volcanes-Arenal.png" },
  { id: "p-poas", word: "POAS", nombre: "Volcán Poás", nombre_en: "Poás Volcano", categoria: "VOLCAN", ubicacion: "Alajuela", imagenUrl: "/images/Postales_Generales/Volcanes/Postales-volcanes-Poas.png" },
  { id: "p-irazu", word: "IRAZU", nombre: "Volcán Irazú", nombre_en: "Irazú Volcano", categoria: "VOLCAN", ubicacion: "Cartago", imagenUrl: "/images/Postales_Generales/Volcanes/Postales-volcanes-Irazu.png" },
  { id: "p-turrialba", word: "TURRIALBA", nombre: "Volcán Turrialba", nombre_en: "Turrialba Volcano", categoria: "VOLCAN", ubicacion: "Cartago", imagenUrl: "/images/Postales_Generales/Volcanes/Postales-volcanes-Turrialba.png" },
  { id: "p-corcovado", word: "CORCOVADO", nombre: "Parque Corcovado", nombre_en: "Corcovado Park", categoria: "PARQUE_NACIONAL", ubicacion: "Puntarenas", imagenUrl: "/images/Postales_Generales/Parques Nacionales/Postales-parques-nacionales-corcovado.png" },
  { id: "p-tortuguero", word: "TORTUGUERO", nombre: "Tortuguero", nombre_en: "Tortuguero", categoria: "PARQUE_NACIONAL", ubicacion: "Limón", imagenUrl: "/images/Postales_Generales/Parques Nacionales/Postales-parques-nacionales-tortuguero.png" },
  { id: "p-cahuita", word: "CAHUITA", nombre: "Cahuita", nombre_en: "Cahuita", categoria: "PARQUE_NACIONAL", ubicacion: "Limón", imagenUrl: "/images/Postales_Generales/Parques Nacionales/Postales-parques-nacionales-cahuita.png" },
  { id: "p-chirripo", word: "CHIRRIPO", nombre: "Cerro Chirripó", nombre_en: "Mount Chirripó", categoria: "PARQUE_NACIONAL", ubicacion: "Pérez Zeledón", imagenUrl: "/images/Postales_Generales/Parques Nacionales/Postales-parques-nacionales-chirripo.png" },
  { id: "p-conchal", word: "CONCHAL", nombre: "Playa Conchal", nombre_en: "Conchal Beach", categoria: "PLAYA", ubicacion: "Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-Conchal.png" },
  { id: "p-tamarindo", word: "TAMARINDO", nombre: "Tamarindo", nombre_en: "Tamarindo", categoria: "PLAYA", ubicacion: "Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-Tamarindo.png" },
  { id: "p-samara", word: "SAMARA", nombre: "Sámara", nombre_en: "Sámara", categoria: "PLAYA", ubicacion: "Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-Samara.png" },
  { id: "p-flamingo", word: "FLAMINGO", nombre: "Playa Flamingo", nombre_en: "Flamingo Beach", categoria: "PLAYA", ubicacion: "Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-Flamingo.png" },
  { id: "p-monteverde", word: "MONTEVERDE", nombre: "Monteverde", nombre_en: "Monteverde", categoria: "BOSQUES_RESERVAS", ubicacion: "Puntarenas", imagenUrl: "/images/Postales_Generales/Bosques y Reservas/postales-bosques-y-reservas-monteverde.png" },
  { id: "p-uvita", word: "UVITA", nombre: "Playa Uvita", nombre_en: "Uvita Beach", categoria: "PLAYA", ubicacion: "Puntarenas", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-Uvita.png" },
  { id: "p-dominical", word: "DOMINICAL", nombre: "Dominical", nombre_en: "Dominical", categoria: "PLAYA", ubicacion: "Puntarenas", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-Dominical.png" },
  { id: "p-nosara", word: "NOSARA", nombre: "Nosara", nombre_en: "Nosara", categoria: "PLAYA", ubicacion: "Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-nosara-guiones.png" },
  { id: "p-barva", word: "BARVA", nombre: "Volcán Barva", nombre_en: "Barva Volcano", categoria: "VOLCAN", ubicacion: "Heredia", imagenUrl: "/images/Postales_Generales/Volcanes/Postales-volcanes-Barva.png" },
  { id: "p-tenorio", word: "TENORIO", nombre: "Volcán Tenorio", nombre_en: "Tenorio Volcano", categoria: "VOLCAN", ubicacion: "Guanacaste", imagenUrl: "/images/Postales_Generales/Volcanes/Postales-volcanes-Tenorio.png" },
  { id: "p-rincon", word: "RINCON", nombre: "Rincón de la Vieja", nombre_en: "Rincón de la Vieja", categoria: "PARQUE_NACIONAL", ubicacion: "Guanacaste", imagenUrl: "/images/Postales_Generales/Parques Nacionales/Postales-parques-nacionales-rincon-de-la-vieja.png" },
  { id: "p-canonegro", word: "CAÑONEGRO", nombre: "Caño Negro", nombre_en: "Caño Negro", categoria: "PARQUE_NACIONAL", ubicacion: "Alajuela", imagenUrl: "/images/Postales_Generales/Bosques y Reservas/postales-bosques-y-reservas-cano-negro.png" },
  { id: "p-cartago", word: "CARTAGO", nombre: "Cartago", nombre_en: "Cartago", categoria: "PROVINCIA", ubicacion: "Valle Central", imagenUrl: "/images/Postales_Provincias/Postales-provincias-cartago.png" },
  { id: "p-heredia", word: "HEREDIA", nombre: "Heredia", nombre_en: "Heredia", categoria: "PROVINCIA", ubicacion: "Valle Central", imagenUrl: "/images/Postales_Provincias/Postales-provincias-heredia.png" },
  { id: "p-alajuela", word: "ALAJUELA", nombre: "Alajuela", nombre_en: "Alajuela", categoria: "PROVINCIA", ubicacion: "Valle Central", imagenUrl: "/images/Postales_Provincias/Postales-provincias-alajuela.png" },
  { id: "p-limon", word: "LIMON", nombre: "Limón", nombre_en: "Limón", categoria: "PROVINCIA", ubicacion: "Caribe", imagenUrl: "/images/Postales_Provincias/Postales-provincias-limon.png" },
  { id: "p-hermosa", word: "HERMOSA", nombre: "Playa Hermosa", nombre_en: "Hermosa Beach", categoria: "PLAYA", ubicacion: "Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-hermosa-guanacaste.png" },
  { id: "p-biesanz", word: "BIESANZ", nombre: "Playa Biesanz", nombre_en: "Biesanz Beach", categoria: "PLAYA", ubicacion: "Quepos, Puntarenas", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-biesanz.png" },
  { id: "p-rajada", word: "RAJADA", nombre: "Playa Rajada", nombre_en: "Rajada Beach", categoria: "PLAYA", ubicacion: "La Cruz, Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-rajada.png" },
  { id: "p-junquillal", word: "JUNQUILLAL", nombre: "Playa Junquillal", nombre_en: "Junquillal Beach", categoria: "PLAYA", ubicacion: "La Cruz, Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-junquillal.png" },
  { id: "p-santamaria", word: "SANTAMARIA", nombre: "Museo Histórico Juan Santamaría", nombre_en: "Juan Santamaría Historical Museum", categoria: "CIUDAD_Y_CULTURA", ubicacion: "Alajuela Centro, Alajuela", imagenUrl: "/images/Postales_Generales/Cultura/Postales-cultura-museo-historico-juan-santamaria.png" },
  { id: "p-penca", word: "PENCA", nombre: "Playa Penca", nombre_en: "Penca Beach", categoria: "PLAYA", ubicacion: "Carrillo, Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-penca.png" },
  { id: "p-loschorros", word: "LOSCHORROS", nombre: "Catarata Los Chorros", nombre_en: "Los Chorros Waterfall", categoria: "RIOS_Y_CATARATAS", ubicacion: "Grecia, Alajuela", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-catarata-los-chorros.png" },
  { id: "p-cerrotortuguero", word: "TORTUGUERO", nombre: "Cerro del Tortuguero", nombre_en: "Tortuguero Hill", categoria: "VOLCAN", ubicacion: "Pococí, Limón", imagenUrl: "/images/Postales_Generales/Volcanes/Postales-volcanes-cerro-del-tortuguero.png" },
  { id: "p-cerropelado", word: "PELADO", nombre: "Cerro Pelado", nombre_en: "Cerro Pelado", categoria: "VOLCAN", ubicacion: "Cañas, Guanacaste", imagenUrl: "/images/Postales_Generales/Volcanes/Postales-volcanes-cerro-pelado.png" },
  { id: "p-saltodelanovia", word: "LANOVIA", nombre: "Catarata El Salto de la Novia", nombre_en: "El Salto de la Novia Waterfall", categoria: "RIOS_Y_CATARATAS", ubicacion: "Paraíso, Cartago", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-catarata-el-salto-de-la-novia.png" },
  { id: "p-campesinos", word: "CAMPESINOS", nombre: "Catarata Los Campesinos", nombre_en: "Los Campesinos Waterfall", categoria: "RIOS_Y_CATARATAS", ubicacion: "Quepos, Puntarenas", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-catarata-los-campesinos.png" },
  { id: "p-sixaola", word: "SIXAOLA", nombre: "Río Sixaola", nombre_en: "Sixaola River", categoria: "RIOS_Y_CATARATAS", ubicacion: "Talamanca, Limón", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-rio-sixaola.png" },
  { id: "p-terrabasierpe", word: "TERRABA", nombre: "Humedal Térraba-Sierpe", nombre_en: "Térraba-Sierpe Wetland", categoria: "BOSQUES_RESERVAS", ubicacion: "Osa, Puntarenas", imagenUrl: "/images/Postales_Generales/Bosques y Reservas/postales-bosques-y-reservas-humedal-nacional-terraba-sierpe.png" },
  { id: "p-bahiajunquillal", word: "JUNQUILLAL", nombre: "Reserva de Vida Silvestre Bahía Junquillal", nombre_en: "Bahía Junquillal Wildlife Refuge", categoria: "BOSQUES_RESERVAS", ubicacion: "La Cruz, Guanacaste", imagenUrl: "/images/Postales_Generales/Bosques y Reservas/postales-bosques-y-reservas-refugio-nacional-de-vida-silvestre-bahia-junquillal.png" },
  { id: "p-bosqueeterno", word: "LOSNIÑOS", nombre: "Bosque Eterno de los Niños", nombre_en: "Children's Eternal Rainforest", categoria: "BOSQUES_RESERVAS", ubicacion: "San Carlos, Alajuela", imagenUrl: "/images/Postales_Generales/Bosques y Reservas/postales-bosques-y-reservas-bosque-eterno-de-los-ninos.png" },
  { id: "p-estadionacional", word: "ESTADIO", nombre: "Estadio Nacional", nombre_en: "National Stadium", categoria: "CIUDAD_Y_CULTURA", ubicacion: "Mata Redonda, San José", imagenUrl: "/images/Postales_Generales/Cultura/Postales-cultura-estadio-nacional.png" },
  { id: "p-lankaster", word: "LANKASTER", nombre: "Jardín Botánico Lankaster", nombre_en: "Lankaster Botanical Garden", categoria: "BOSQUES_RESERVAS", ubicacion: "Paraíso, Cartago", imagenUrl: "/images/Postales_Generales/Bosques y Reservas/postales-bosques-y-reservas-Jardin-botanico-lankaster.png" },
  { id: "p-bosquedelnino", word: "DELNIÑO", nombre: "Bosque del Niño", nombre_en: "Bosque del Niño Forest", categoria: "BOSQUES_RESERVAS", ubicacion: "Grecia, Alajuela", imagenUrl: "/images/Postales_Generales/Bosques y Reservas/postales-bosques-y-reservas-bosque-del-nino.png" },
  { id: "p-iglesiaorosi", word: "OROSI", nombre: "Iglesia de Orosi", nombre_en: "Orosi Church", categoria: "CIUDAD_Y_CULTURA", ubicacion: "Orosi, Cartago", imagenUrl: "/images/Postales_Generales/Cultura/Postales-cultura-iglesia-de-orosi.png" },
  { id: "p-culturapopular", word: "POPULAR", nombre: "Museo de Cultura Popular", nombre_en: "Popular Culture Museum", categoria: "CIUDAD_Y_CULTURA", ubicacion: "Barva, Heredia", imagenUrl: "/images/Postales_Generales/Cultura/Postales-cultura-museo-de-cultura-popular-heredia.png" },
  { id: "p-mercadoalajuela", word: "MERCADO", nombre: "Mercado Central de Alajuela", nombre_en: "Alajuela Central Market", categoria: "CIUDAD_Y_CULTURA", ubicacion: "Alajuela Centro, Alajuela", imagenUrl: "/images/Postales_Generales/Cultura/Postales-cultura-mercado-central-de-alajuela.png" },
  { id: "p-isladelcoco", word: "ISLACOCO", nombre: "Parque Nacional Isla del Coco", nombre_en: "Cocos Island National Park", categoria: "PARQUE_NACIONAL", ubicacion: "Océano Pacífico, Puntarenas", imagenUrl: "/images/Postales_Generales/Parques Nacionales/Postales-parques-nacionales-isla-del-coco.png" },
  { id: "p-esterillosoeste", word: "ESTERILLOS", nombre: "Playa Esterillos Oeste", nombre_en: "Esterillos Oeste Beach", categoria: "PLAYA", ubicacion: "Parrita, Puntarenas", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-esterillos-oeste.png" },
  { id: "p-rioagrio", word: "RIOAGRIO", nombre: "Catarata Río Agrio", nombre_en: "Río Agrio Waterfall", categoria: "RIOS_Y_CATARATAS", ubicacion: "Bajos del Toro, Alajuela", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-catarata-rio-agrio.png" },
  { id: "p-eltigre", word: "ELTIGRE", nombre: "Catarata El Tigre", nombre_en: "El Tigre Waterfalls", categoria: "RIOS_Y_CATARATAS", ubicacion: "Monteverde, Puntarenas", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-catarata-el-tigre.png" },
  { id: "p-aquiares", word: "AQUIARES", nombre: "Catarata Aquiares", nombre_en: "Aquiares Waterfall", categoria: "RIOS_Y_CATARATAS", ubicacion: "Turrialba, Cartago", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-catarata-aquiares.png" },
  { id: "p-lasgemelas", word: "LASGEMELAS", nombre: "Catarata Las Gemelas", nombre_en: "Las Gemelas Waterfall", categoria: "RIOS_Y_CATARATAS", ubicacion: "Bajos del Toro, Alajuela", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-catarata-las-gemelas.png" },
  { id: "p-riosierpe", word: "RIOSIERPE", nombre: "Río Sierpe", nombre_en: "Sierpe River", categoria: "RIOS_Y_CATARATAS", ubicacion: "Osa, Puntarenas", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-rio-sierpe.png" },
  { id: "p-riosancarlos", word: "SANCARLOS", nombre: "Río San Carlos", nombre_en: "San Carlos River", categoria: "RIOS_Y_CATARATAS", ubicacion: "San Carlos, Alajuela", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-rio-san-carlos.png" },
  { id: "p-riotempisque", word: "TEMPISQUE", nombre: "Río Tempisque", nombre_en: "Tempisque River", categoria: "RIOS_Y_CATARATAS", ubicacion: "Nicoya / Cañas, Guanacaste", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-rio-tempisque.png" },
  { id: "p-riopenasblancas", word: "RIOPEÑAS", nombre: "Río Peñas Blancas", nombre_en: "Peñas Blancas River", categoria: "RIOS_Y_CATARATAS", ubicacion: "Pérez Zeledón, San José", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-rio-penas-blancas.png" },
  { id: "p-riogeneral", word: "RIOGENERAL", nombre: "Río General", nombre_en: "General River", categoria: "RIOS_Y_CATARATAS", ubicacion: "Pérez Zeledón, San José", imagenUrl: "/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-rio-general.png" },
  { id: "p-sanjuanillo", word: "JUANILLO", nombre: "Playa San Juanillo", nombre_en: "San Juanillo Beach", categoria: "PLAYA", ubicacion: "Santa Cruz, Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-san-juanillo.png" },
  { id: "p-puntauva", word: "PUNTAUVA", nombre: "Playa Punta Uva", nombre_en: "Punta Uva Beach", categoria: "PLAYA", ubicacion: "Talamanca, Limón", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-punta-uva.png" },
  { id: "p-chiquita", word: "CHIQUITA", nombre: "Playa Chiquita", nombre_en: "Chiquita Beach", categoria: "PLAYA", ubicacion: "Talamanca, Limón", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-chiquita.png" },
  { id: "p-cabuyal", word: "CABUYAL", nombre: "Playa Cabuyal", nombre_en: "Cabuyal Beach", categoria: "PLAYA", ubicacion: "Liberia, Guanacaste", imagenUrl: "/images/Postales_Generales/Playas/Postales-playas-cabuyal.png" },
  { id: "p-lagoarenal", word: "LAGOARENAL", nombre: "Laguna de Arenal", nombre_en: "Lake Arenal", categoria: "LAGUNAS", ubicacion: "Tilarán, Guanacaste / San Carlos, Alajuela", imagenUrl: "/images/Postales_Generales/Lagunas/Postales-lagunas-del-arenal.png" },
  { id: "p-penitencia", word: "PENITENCIA", nombre: "Laguna Penitencia", nombre_en: "Penitencia Lagoon", categoria: "LAGUNAS", ubicacion: "Pococí, Limón", imagenUrl: "/images/Postales_Generales/Lagunas/Postales-lagunas-penitencia.png" },
];

/**
 * Limpia el texto para la sopa de letras:
 * Remueve tildes de vocales (á, é, í, ó, ú, ü) PERO preserva con orgullo la letra Ñ.
 */
function cleanWordForGrid(text: string): string {
  return text
    .replace(/[áäàâ]/gi, "A")
    .replace(/[éëèê]/gi, "E")
    .replace(/[íïìî]/gi, "I")
    .replace(/[óöòô]/gi, "O")
    .replace(/[úüùû]/gi, "U")
    .replace(/ñ/gi, "Ñ")
    .replace(/[^A-ZÑ]/gi, "")
    .toUpperCase();
}

const GENERIC_PREFIXES = [
  /^volc[aá]n\s+/i,
  /^parque\s+nacional\s+/i,
  /^parque\s+/i,
  /^playa\s+/i,
  /^reserva\s+biol[oó]gica\s+/i,
  /^reserva\s+de\s+vida\s+silvestre\s+bah[ií]a\s+/i,
  /^reserva\s+de\s+vida\s+silvestre\s+/i,
  /^reserva\s+/i,
  /^bosque\s+eterno\s+de\s+/i,
  /^refugio\s+de\s+vida\s+silvestre\s+/i,
  /^refugio\s+/i,
  /^humedal\s+nacional\s+/i,
  /^humedal\s+/i,
  /^catarata\s+el\s+salto\s+de\s+/i,
  /^catarata\s+los\s+/i,
  /^catarata\s+/i,
  /^el\s+salto\s+de\s+/i,
  /^los\s+/i,
  /^cerro\s+del\s+/i,
  /^cerro\s+/i,
  /^isla\s+del\s+/i,
  /^isla\s+/i,
  /^monumento\s+nacional\s+/i,
  /^museo\s+hist[oó]rico\s+juan\s+/i,
  /^museo\s+hist[oó]rico\s+/i,
  /^museo\s+de\s+los\s+/i,
  /^museo\s+del\s+/i,
  /^museo\s+/i,
];

// Palabras que al quedar solas pierden sentido como destino turístico
const DISALLOWED_ORPHAN_WORDS = new Set([
  'VOLCAN', 'PARQUE', 'PLAYA', 'CERRO', 'ISLA', 'PUERTO', 'BAHIA',
  'VALLE', 'SANTA', 'MONTE', 'CIUDAD', 'NORTE', 'SUR', 'CANO', 'CAÑO',
  'BAJO', 'ALTO', 'SAN', 'DEL', 'LOS', 'LAS', 'GRAN', 'NUEVO', 'VIEJO'
]);

/**
 * Obtiene lugares para armar la sopa de letras Sopitika.
 * Retorna candidatos aptos para una cuadrícula 11x11 (entre 4 y 10 letras).
 */
export async function getPlacesForSopitika(): Promise<GameWordPlace[]> {
  try {
    let pool: any[] = [];
    try {
      pool = await prisma.lugar.findMany({
        where: { isVisible: true },
        select: {
          id: true,
          nombre: true,
          nombre_en: true,
          categoria: true,
          ubicacion: true,
          imagenUrl: true,
        }
      });
    } catch (e) {
      console.warn("Error consultando BD para Sopitika, usando mockLugares", e);
    }

    if (!pool || pool.length === 0) {
      pool = mockLugares;
    }

    // Convertir lugares a palabras válidas
    const processedMap = new Map<string, GameWordPlace>();

    for (const p of pool) {
      // 1. Probar nombre completo limpio (ej. "Caño Negro" -> "CAÑONEGRO")
      let clean = cleanWordForGrid(p.nombre);
      
      // Si el nombre completo es largo (>10), intentamos quitando prefijo genérico
      if (clean.length > 10) {
        let strippedName = p.nombre;
        for (const prefix of GENERIC_PREFIXES) {
          if (prefix.test(strippedName)) {
            strippedName = strippedName.replace(prefix, "").trim();
            break;
          }
        }
        clean = cleanWordForGrid(strippedName);
      }

      // Si aún es largo (>10) pero tiene partes compuestas (ej. "Playa Nosara / Playa Guiones")
      if (clean.length > 10 && (p.nombre.includes('/') || p.nombre.includes('-'))) {
        const primaryPart = p.nombre.split(/[\/-]/)[0].trim();
        let strippedPart = primaryPart;
        for (const prefix of GENERIC_PREFIXES) {
          if (prefix.test(strippedPart)) {
            strippedPart = strippedPart.replace(prefix, "").trim();
            break;
          }
        }
        const candidateClean = cleanWordForGrid(strippedPart);
        if (candidateClean.length >= 4 && candidateClean.length <= 10) {
          clean = candidateClean;
        }
      }

      // Validar que la palabra tenga entre 4 y 10 letras y no sea huérfana
      if (clean.length >= 4 && clean.length <= 10 && !DISALLOWED_ORPHAN_WORDS.has(clean) && !processedMap.has(clean)) {
        processedMap.set(clean, {
          id: p.id,
          word: clean,
          nombre: p.nombre,
          nombre_en: p.nombre_en || p.nombre,
          categoria: p.categoria || "EXPLORACION",
          ubicacion: p.ubicacion || "Costa Rica",
          imagenUrl: p.imagenUrl || "",
        });
      }
    }

    // Complementar con la lista garantizada
    for (const fb of FALLBACK_SOPITIKA_PLACES) {
      if (!processedMap.has(fb.word)) {
        processedMap.set(fb.word, fb);
      }
    }

    const allCandidates = Array.from(processedMap.values());

    // Barajar aleatoriamente
    for (let i = allCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allCandidates[i], allCandidates[j]] = [allCandidates[j], allCandidates[i]];
    }

    // Devolver un lote de hasta 20 para que el cliente elija 6 que quepan perfecto
    return allCandidates.slice(0, 20);
  } catch (error) {
    console.error("Error al obtener lugares para Sopitika:", error);
    return FALLBACK_SOPITIKA_PLACES;
  }
}

export interface DailySopitikaStatus {
  gamesPlayedToday: number;
  gamesRemaining: number;
  todayEarnedXp: number;
  maxDailyGames: number;
  maxDailyXp: number;
  canPlay: boolean;
}

/**
 * Consulta cuántas partidas ha jugado el usuario hoy en Sopitika (máx 2) y cuánto XP ha acumulado.
 */
export async function getSopitikaDailyStatus({
  localUsername,
  fallbackClerkId,
}: {
  localUsername?: string;
  fallbackClerkId?: string;
}): Promise<DailySopitikaStatus> {
  try {
    const dbUser = await ensureDbUser(localUsername, fallbackClerkId);
    if (!dbUser) {
      return {
        gamesPlayedToday: 0,
        gamesRemaining: MAX_DAILY_GAMES,
        todayEarnedXp: 0,
        maxDailyGames: MAX_DAILY_GAMES,
        maxDailyXp: MAX_DAILY_XP,
        canPlay: true,
      };
    }

    const startOfCRDay = getCRStartOfDayUTC();

    const [todayLogs, hasExtraTurn] = await Promise.all([
      prisma.userActionLog.findMany({
        where: {
          userId: dbUser.id,
          actionType: 'SOPITIKA_GAME',
          createdAt: { gte: startOfCRDay }
        },
        select: { xpAwarded: true }
      }),
      hasExtraGameTurnToday(dbUser.id, 'sopitika')
    ]);

    const effectiveMaxGames = MAX_DAILY_GAMES + (hasExtraTurn ? 1 : 0);
    const effectiveMaxXp = MAX_DAILY_XP + (hasExtraTurn ? 50 : 0);
    const gamesPlayedToday = todayLogs.length;
    const todayEarnedXp = todayLogs.reduce((sum, log) => sum + (log.xpAwarded || 0), 0);
    const gamesRemaining = Math.max(0, effectiveMaxGames - gamesPlayedToday);

    return {
      gamesPlayedToday,
      gamesRemaining,
      todayEarnedXp,
      maxDailyGames: effectiveMaxGames,
      maxDailyXp: effectiveMaxXp,
      canPlay: gamesRemaining > 0,
    };
  } catch (error) {
    console.error("Error al consultar estado diario de Sopitika:", error);
    return {
      gamesPlayedToday: 0,
      gamesRemaining: MAX_DAILY_GAMES,
      todayEarnedXp: 0,
      maxDailyGames: MAX_DAILY_GAMES,
      maxDailyXp: MAX_DAILY_XP,
      canPlay: true,
    };
  }
}

export interface AwardSopitikaXPResult {
  success: boolean;
  baseXp: number;
  xpAwarded: number;
  newTotalXp?: number;
  newLevel?: number;
  limitReached: boolean;
  gamesPlayedToday: number;
  gamesRemaining: number;
  todayEarnedXp: number;
  maxDailyGames: number;
  maxDailyXp: number;
  error?: string;
}

/**
 * Calcula y otorga los XPs al usuario según el tiempo empleado en resolver Sopitika:
 * - Máximo de 2 partidas puntuadas por día.
 * - <= 90 segundos: 50 XP ⭐⭐⭐ (Agilidad visual élite)
 * - <= 150 segundos: 40 XP ⭐⭐⭐ (Gran velocidad)
 * - <= 240 segundos: 30 XP ⭐⭐ (Buen explorador)
 * - <= 360 segundos: 20 XP ⭐ (Tablero resuelto)
 * - > 360 segundos: 10 XP (Buen entrenamiento mental)
 * Tope máximo de 2 partidas y 100 XP diarios acumulados.
 */
export async function awardSopitikaXP({
  timeSeconds,
  wordsCount,
  localUsername,
  fallbackClerkId,
}: {
  timeSeconds: number;
  wordsCount: number;
  localUsername?: string;
  fallbackClerkId?: string;
}): Promise<AwardSopitikaXPResult> {
  // Puntuación base según tiempo
  let baseXp = 20;
  if (timeSeconds <= 90) {
    baseXp = 50;
  } else if (timeSeconds <= 150) {
    baseXp = 40;
  } else if (timeSeconds <= 240) {
    baseXp = 30;
  } else if (timeSeconds <= 360) {
    baseXp = 20;
  } else {
    baseXp = 10;
  }

  try {
    const dbUser = await ensureDbUser(localUsername, fallbackClerkId);
    if (!dbUser) {
      return {
        success: false,
        baseXp,
        xpAwarded: 0,
        limitReached: false,
        gamesPlayedToday: 1,
        gamesRemaining: 1,
        todayEarnedXp: 0,
        maxDailyGames: MAX_DAILY_GAMES,
        maxDailyXp: MAX_DAILY_XP,
        error: 'Usuario no autenticado',
      };
    }

    const userId = dbUser.id;
    const startOfCRDay = getCRStartOfDayUTC();

    const [todayLogs, hasExtraTurn] = await Promise.all([
      prisma.userActionLog.findMany({
        where: {
          userId,
          actionType: 'SOPITIKA_GAME',
          createdAt: { gte: startOfCRDay }
        },
        select: { xpAwarded: true }
      }),
      hasExtraGameTurnToday(userId, 'sopitika')
    ]);

    const effectiveMaxGames = MAX_DAILY_GAMES + (hasExtraTurn ? 1 : 0);
    const effectiveMaxXp = MAX_DAILY_XP + (hasExtraTurn ? 50 : 0);
    const gamesPlayedToday = todayLogs.length;
    const todayEarnedXp = todayLogs.reduce((sum, log) => sum + (log.xpAwarded || 0), 0);

    if (gamesPlayedToday >= effectiveMaxGames) {
      return {
        success: false,
        baseXp,
        xpAwarded: 0,
        newTotalXp: dbUser.xp,
        newLevel: dbUser.level,
        limitReached: true,
        gamesPlayedToday,
        gamesRemaining: 0,
        todayEarnedXp,
        maxDailyGames: effectiveMaxGames,
        maxDailyXp: effectiveMaxXp,
        error: 'Límite alcanzado: Ya jugaste tus partidas de hoy.',
      };
    }

    const remainingXpQuota = Math.max(0, effectiveMaxXp - todayEarnedXp);
    const xpAwarded = Math.min(baseXp, remainingXpQuota);

    const newGamesPlayed = gamesPlayedToday + 1;
    const newGamesRemaining = Math.max(0, effectiveMaxGames - newGamesPlayed);
    const limitReached = newGamesRemaining === 0;

    const newTotalXp = dbUser.xp + xpAwarded;
    const newLevel = Math.floor(newTotalXp / 100) + 1;

    await prisma.$transaction(async (tx) => {
      await tx.userActionLog.create({
        data: {
          userId,
          actionType: 'SOPITIKA_GAME',
          targetId: `game_${newGamesPlayed}_time_${timeSeconds}_words_${wordsCount}`,
          xpAwarded
        }
      });

      await tx.user.update({
        where: { id: userId },
        data: {
          xp: newTotalXp,
          level: newLevel
        }
      });
    });

    return {
      success: true,
      baseXp,
      xpAwarded,
      newTotalXp,
      newLevel,
      limitReached,
      gamesPlayedToday: newGamesPlayed,
      gamesRemaining: newGamesRemaining,
      todayEarnedXp: todayEarnedXp + xpAwarded,
      maxDailyGames: effectiveMaxGames,
      maxDailyXp: effectiveMaxXp,
    };
  } catch (error: any) {
    console.error("Error en awardSopitikaXP:", error);
    return {
      success: false,
      baseXp,
      xpAwarded: 0,
      limitReached: false,
      gamesPlayedToday: 0,
      gamesRemaining: MAX_DAILY_GAMES,
      todayEarnedXp: 0,
      maxDailyGames: MAX_DAILY_GAMES,
      maxDailyXp: MAX_DAILY_XP,
      error: error.message || 'Error al procesar recompensa',
    };
  }
}
