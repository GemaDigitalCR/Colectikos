export type PulpeCategory =
  | 'protection'
  | 'game_turns'
  | 'postcard_frame'
  | 'album_theme'
  | 'profile_title'
  | 'unlock_effect'
  | 'avatar_frame'
  | 'avatar_badge'
  | 'name_style';

export type CosmeticSlot =
  | 'postcardFrame'
  | 'albumTheme'
  | 'profileTitle'
  | 'unlockEffect'
  | 'avatarFrame'
  | 'avatarBadge'
  | 'nameStyle';

export type PriceTier = 'cheap' | 'mid' | 'aspirational';

export interface PulpeItem {
  id: string;
  category: PulpeCategory;
  slot?: CosmeticSlot;
  consumable?: boolean;
  dailyLimit?: number;
  maxStack?: number;
  gameKey?: 'crucetikas' | 'sopitika' | 'parejitikas' | 'preguntikas';
  price: number;
  minLevel: number;
  tier: PriceTier;
  featured?: boolean;
  limited?: boolean;
  emoji: string;
  nameEs: string;
  nameEn: string;
  descEs: string;
  descEn: string;
  previewImage?: string;
  gradient?: string;
  badgeEs?: string;
  badgeEn?: string;
}

export const PULPE_ITEMS: PulpeItem[] = [
  // =========================================================================
  // 1. PROTEGÉ TU RACHA Y ESTAMPILLAS (Baratos / Utilidad diaria)
  // =========================================================================
  {
    id: 'shield_streak',
    category: 'protection',
    consumable: true,
    maxStack: 3,
    price: 650,
    minLevel: 1,
    tier: 'cheap',
    emoji: '🛡️',
    nameEs: 'Seguro de racha',
    nameEn: 'Streak Shield',
    descEs: 'Si un día se te olvida entrar, protege automáticamente tu racha consecutiva (máx. 3 guardados).',
    descEn: 'Automatically protects your daily streak if you miss a day (max 3 stacked).',
  },
  {
    id: 'extra_stamp',
    category: 'protection',
    consumable: true,
    dailyLimit: 1,
    price: 450,
    minLevel: 1,
    tier: 'cheap',
    emoji: '🎟️',
    nameEs: 'Tiquete extra de hoy',
    nameEn: 'Extra Ticket Today',
    descEs: 'Suma +1 tiquete al instante para desbloquear una postal adicional hoy (máx. 1 por día).',
    descEn: 'Instantly adds +1 ticket to unlock an extra postcard today (max 1 per day).',
  },

  // =========================================================================
  // 2. NUEVOS TURNOS EN TUS JUEGOS (Baratos · Máx 1 turno adicional por día)
  // =========================================================================
  {
    id: 'turn_crucetikas',
    category: 'game_turns',
    consumable: true,
    dailyLimit: 1,
    gameKey: 'crucetikas',
    price: 200,
    minLevel: 1,
    tier: 'cheap',
    emoji: '🦥',
    nameEs: 'Turno extra · Crucetiko',
    nameEn: 'Extra Turn · Crucetiko',
    descEs: '+1 partida puntuada hoy (+30 XP máx.).',
    descEn: '+1 rated game today (+30 max XP).',
  },
  {
    id: 'turn_sopitika',
    category: 'game_turns',
    consumable: true,
    dailyLimit: 1,
    gameKey: 'sopitika',
    price: 220,
    minLevel: 1,
    tier: 'cheap',
    emoji: '🍲',
    nameEs: 'Turno extra · Sopitika',
    nameEn: 'Extra Turn · Sopitika',
    descEs: '+1 partida puntuada hoy (+50 XP máx.).',
    descEn: '+1 rated game today (+50 max XP).',
  },
  {
    id: 'turn_parejitikas',
    category: 'game_turns',
    consumable: true,
    dailyLimit: 1,
    gameKey: 'parejitikas',
    price: 220,
    minLevel: 1,
    tier: 'cheap',
    emoji: '🧩',
    nameEs: 'Turno extra · Parejitikas',
    nameEn: 'Extra Turn · Parejitikas',
    descEs: '+1 partida puntuada hoy (+50 XP máx.).',
    descEn: '+1 rated game today (+50 max XP).',
  },
  {
    id: 'turn_preguntikas',
    category: 'game_turns',
    consumable: true,
    dailyLimit: 1,
    gameKey: 'preguntikas',
    price: 220,
    minLevel: 1,
    tier: 'cheap',
    emoji: '🦜',
    nameEs: 'Turno extra · Preguntikas',
    nameEn: 'Extra Turn · Preguntikas',
    descEs: '+1 intento puntuado hoy (+50 XP máx.).',
    descEn: '+1 rated quiz today (+50 max XP).',
  },

  // =========================================================================
  // 3. MARCOS PARA TUS POSTALES (Barato -> Medios -> Aspiracional)
  // =========================================================================
  {
    id: 'frame_cafe',
    category: 'postcard_frame',
    slot: 'postcardFrame',
    price: 700,
    minLevel: 2,
    tier: 'cheap',
    emoji: '☕',
    nameEs: 'Café de altura',
    nameEn: 'Highland Coffee',
    descEs: 'Acabado artesanal en tonos café tostado y papel crema del Valle Central.',
    descEn: 'Artisanal roasted coffee and warm cream border from the Central Valley.',
    previewImage: '/images/Postales_Generales/Cultura/Postales-cultura-iglesia-de-orosi.png',
  },
  {
    id: 'frame_vintage',
    category: 'postcard_frame',
    slot: 'postcardFrame',
    price: 900,
    minLevel: 1,
    tier: 'mid',
    emoji: '📮',
    nameEs: 'Estampilla vintage',
    nameEn: 'Vintage Stamp',
    descEs: 'Borde dentado clásico «Correo Tico» para tus postales conquistadas.',
    descEn: 'Classic perforated "Correo Tico" postage edge for unlocked postcards.',
    previewImage: '/images/Postales_Generales/Parques Nacionales/Postales-parques-nacionales-manuel-antonio.png',
  },
  {
    id: 'frame_caribe',
    category: 'postcard_frame',
    slot: 'postcardFrame',
    price: 1150,
    minLevel: 5,
    tier: 'mid',
    emoji: '🐚',
    nameEs: 'Brisa del Caribe',
    nameEn: 'Caribbean Breeze',
    descEs: 'Marco turquesa cristalino con reflejos de mar y arena blanca.',
    descEn: 'Crystal turquoise border with tropical sea glow and white sand.',
    previewImage: '/images/Postales_Generales/Playas/Postales-playas-chiquita.png',
  },
  {
    id: 'frame_jungle',
    category: 'postcard_frame',
    slot: 'postcardFrame',
    price: 1400,
    minLevel: 4,
    tier: 'mid',
    emoji: '🌿',
    nameEs: 'Hojas de selva',
    nameEn: 'Rainforest Leaves',
    descEs: 'Marco botánico verde profundo con acentos de bosque tropical.',
    descEn: 'Deep rainforest botanical border with tropical leaf accents.',
    previewImage: '/images/Postales_Generales/Rios y Cataratas/Postales-rios-y-cataratas-rio-celeste.png',
  },
  {
    id: 'frame_carreta',
    category: 'postcard_frame',
    slot: 'postcardFrame',
    price: 1850,
    minLevel: 9,
    tier: 'mid',
    emoji: '🎨',
    nameEs: 'Carreta de Sarchí',
    nameEn: 'Sarchí Oxcart',
    descEs: 'Doble marco típico en rojo vivo y oro artesanal inspirado en Sarchí.',
    descEn: 'Vibrant crimson and artisan gold double frame inspired by Sarchí oxcarts.',
    previewImage: '/images/Postales_Generales/Cultura/Postales-cultura-teatro-nacional-de-costa-rica.png',
  },
  {
    id: 'frame_neon',
    category: 'postcard_frame',
    slot: 'postcardFrame',
    price: 2200,
    minLevel: 8,
    tier: 'mid',
    emoji: '🌙',
    nameEs: 'Neón nocturno',
    nameEn: 'Night Bioluminescence',
    descEs: 'Halo turquesa bioluminiscente inspirado en las noches de playa.',
    descEn: 'Bioluminescent turquoise glow inspired by Costa Rican beaches at night.',
    previewImage: '/images/Postales_Generales/Playas/Postales-playas-jaco.png',
  },
  {
    id: 'frame_magma',
    category: 'postcard_frame',
    slot: 'postcardFrame',
    price: 3600,
    minLevel: 14,
    tier: 'aspirational',
    emoji: '🌋',
    nameEs: 'Magma volcánico',
    nameEn: 'Volcanic Magma',
    descEs: 'Marco obsidiana con resplandor incandescente digno de la cordillera.',
    descEn: 'Obsidian volcanic frame with glowing lava aura for top explorers.',
    previewImage: '/images/Postales_Generales/Volcanes/Postales-volcanes-Poas.png',
  },
  {
    id: 'frame_golden',
    category: 'postcard_frame',
    slot: 'postcardFrame',
    price: 4800,
    minLevel: 15,
    tier: 'aspirational',
    featured: true,
    limited: true,
    emoji: '✨',
    nameEs: 'Marco Conquistador Dorado',
    nameEn: 'Golden Conqueror Frame',
    descEs: 'Solo para postales que ya conquistaste. Brilla en todo tu álbum con acabado dorado metálico.',
    descEn: 'Exclusively for postcards you have conquered. Shines across your album in metallic gold.',
    previewImage: '/images/Postales_Generales/Volcanes/Postales-volcanes-Arenal.png',
    badgeEs: 'EDICIÓN LIMITADA',
    badgeEn: 'LIMITED EDITION',
  },

  // =========================================================================
  // 4. TEMAS PARA TU ÁLBUM (Medios)
  // =========================================================================
  {
    id: 'theme_monteverde',
    category: 'album_theme',
    slot: 'albumTheme',
    price: 1200,
    minLevel: 3,
    tier: 'mid',
    emoji: '🌲',
    nameEs: 'Noche en Monteverde',
    nameEn: 'Monteverde Mist',
    descEs: 'Niebla, luciérnagas y verde bosque profundo en el fondo de tu álbum.',
    descEn: 'Cloud-forest mist, fireflies, and deep emerald tones across your album.',
    gradient: 'from-[#0c3b2e] via-[#1c5c46] to-[#398366]',
  },
  {
    id: 'theme_guanacaste',
    category: 'album_theme',
    slot: 'albumTheme',
    price: 1600,
    minLevel: 6,
    tier: 'mid',
    emoji: '🌅',
    nameEs: 'Atardecer en Guanacaste',
    nameEn: 'Guanacaste Sunset',
    descEs: 'Tonos naranja cálido, arena dorada y sol de playa del Pacífico Norte.',
    descEn: 'Warm amber, golden sand, and sunset hues from the North Pacific.',
    gradient: 'from-[#7c2d12] via-[#c2592c] to-[#e59254]',
  },
  {
    id: 'theme_caribe',
    category: 'album_theme',
    slot: 'albumTheme',
    price: 2400,
    minLevel: 10,
    tier: 'mid',
    emoji: '🌊',
    nameEs: 'Lluvia en el Caribe',
    nameEn: 'Caribbean Breeze',
    descEs: 'Turquesa profundo, brisa marina y calma con ritmo de calypso.',
    descEn: 'Deep turquoise, sea breeze, and relaxed calypso vibes.',
    gradient: 'from-[#114b5f] via-[#1f7a8c] to-[#4ea8b8]',
  },
  {
    id: 'theme_orquidea',
    category: 'album_theme',
    slot: 'albumTheme',
    price: 1900,
    minLevel: 8,
    tier: 'mid',
    emoji: '🌸',
    nameEs: 'Jardín de Guarias',
    nameEn: 'Orchid Garden',
    descEs: 'Tonos lavanda, orquídea y brisa fresca de montaña del Valle Central.',
    descEn: 'Soft lavender, national orchid hues, and fresh Central Valley breeze.',
    gradient: 'from-[#5b21b6] via-[#9333ea] to-[#d946ef]',
  },
  {
    id: 'theme_chirripo',
    category: 'album_theme',
    slot: 'albumTheme',
    price: 3400,
    minLevel: 16,
    tier: 'aspirational',
    limited: true,
    emoji: '🌌',
    nameEs: 'Estrellas del Chirripó',
    nameEn: 'Chirripó Starlight',
    descEs: 'Cielo nocturno índigo y madrugada sobre la cima más alta del país (Nivel 16+).',
    descEn: 'Deep indigo night sky from Costa Rica\'s highest peak (Level 16+).',
    gradient: 'from-[#0f172a] via-[#1e1b4b] to-[#3730a3]',
    badgeEs: 'NIVEL 16+',
    badgeEn: 'LVL 16+',
  },

  // =========================================================================
  // 5. TÍTULOS PARA TU PERFIL (Baratos -> Aspiracional por Nivel)
  // =========================================================================
  {
    id: 'title_arena',
    category: 'profile_title',
    slot: 'profileTitle',
    price: 250,
    minLevel: 1,
    tier: 'cheap',
    emoji: '🏖️',
    nameEs: 'Patas de Arena',
    nameEn: 'Sandy Feet',
    descEs: 'Aparece bajo tu nombre en el Ranking y tu perfil.',
    descEn: 'Displayed under your name in Rankings and your profile.',
  },
  {
    id: 'title_puravida',
    category: 'profile_title',
    slot: 'profileTitle',
    price: 300,
    minLevel: 1,
    tier: 'cheap',
    emoji: '🦥',
    nameEs: 'Alma Pura Vida',
    nameEn: 'Pura Vida Soul',
    descEs: 'Un clásico tico para lucir en toda la comunidad.',
    descEn: 'A timeless Costa Rican badge to wear across the community.',
  },
  {
    id: 'title_cataratas',
    category: 'profile_title',
    slot: 'profileTitle',
    price: 550,
    minLevel: 4,
    tier: 'cheap',
    emoji: '💧',
    nameEs: 'Cazacataratas',
    nameEn: 'Waterfall Chaser',
    descEs: 'Para quienes no se pierden ni una poza ni catarata.',
    descEn: 'For explorers who chase every waterfall across the country.',
  },
  {
    id: 'title_caribe',
    category: 'profile_title',
    slot: 'profileTitle',
    price: 750,
    minLevel: 6,
    tier: 'mid',
    emoji: '🌴',
    nameEs: 'Coleccionista de Caribe',
    nameEn: 'Caribbean Collector',
    descEs: 'Insignia especial para amantes del Caribe Sur y Norte.',
    descEn: 'Special title for lovers of the Caribbean coast.',
  },
  {
    id: 'title_nocturno',
    category: 'profile_title',
    slot: 'profileTitle',
    price: 1100,
    minLevel: 10,
    tier: 'mid',
    emoji: '🦉',
    nameEs: 'Alma Nocturna',
    nameEn: 'Night Explorer',
    descEs: 'Solo para exploradores con Nivel 10 o superior.',
    descEn: 'Reserved for explorers who reached Level 10+.',
  },
  {
    id: 'title_volcanes',
    category: 'profile_title',
    slot: 'profileTitle',
    price: 3500,
    minLevel: 20,
    tier: 'aspirational',
    limited: true,
    emoji: '🌋',
    nameEs: 'Leyenda de los Volcanes',
    nameEn: 'Legend of the Volcanoes',
    descEs: 'Título élite desbloqueable únicamente desde Nivel 20.',
    descEn: 'Elite title unlocked exclusively from Level 20.',
    badgeEs: 'NIVEL 20+',
    badgeEn: 'LVL 20+',
  },

  // =========================================================================
  // 6. EFECTOS AL PEGAR UNA POSTAL (Baratos -> Aspiracional)
  // =========================================================================
  {
    id: 'fx_confetti',
    category: 'unlock_effect',
    slot: 'unlockEffect',
    price: 350,
    minLevel: 1,
    tier: 'cheap',
    emoji: '🎉',
    nameEs: 'Confeti tropical',
    nameEn: 'Tropical Confetti',
    descEs: 'Lluvia de colores cada vez que desbloqueás una postal.',
    descEn: 'Burst of colorful confetti every time you unlock a postcard.',
  },
  {
    id: 'fx_wave',
    category: 'unlock_effect',
    slot: 'unlockEffect',
    price: 600,
    minLevel: 3,
    tier: 'cheap',
    emoji: '🌊',
    nameEs: 'Ola de playa',
    nameEn: 'Ocean Wave',
    descEs: 'Destello de espuma turquesa al agregar un destino.',
    descEn: 'Turquoise wave splash whenever you stamp a new destination.',
  },
  {
    id: 'fx_morpho',
    category: 'unlock_effect',
    slot: 'unlockEffect',
    price: 1500,
    minLevel: 7,
    tier: 'mid',
    emoji: '🦋',
    nameEs: 'Mariposas Morpho',
    nameEn: 'Blue Morpho Butterflies',
    descEs: 'Mariposas azul eléctrico vuelan sobre tu pantalla al conquistar un lugar.',
    descEn: 'Electric blue Morpho butterflies flutter across your screen on unlock.',
  },
  {
    id: 'fx_gold',
    category: 'unlock_effect',
    slot: 'unlockEffect',
    price: 2800,
    minLevel: 12,
    tier: 'aspirational',
    emoji: '✨',
    nameEs: 'Brillo dorado',
    nameEn: 'Golden Shimmer',
    descEs: 'Estrellas y destellos dorados de colección (Nivel 12+).',
    descEn: 'Luxury golden stars and shimmer animation (Level 12+).',
  },

  // =========================================================================
  // 7. MARCOS DE AVATAR (Estatus en Navbar, Perfil y Ranking)
  // =========================================================================
  {
    id: 'avatar_caribe',
    category: 'avatar_frame',
    slot: 'avatarFrame',
    price: 550,
    minLevel: 1,
    tier: 'cheap',
    emoji: '🌊',
    nameEs: 'Olas del Caribe',
    nameEn: 'Caribbean Waves',
    descEs: 'Anillo turquesa cristalino con brillo de mar tropical.',
    descEn: 'Crystal turquoise ring with tropical ocean glow.',
  },
  {
    id: 'avatar_emerald',
    category: 'avatar_frame',
    slot: 'avatarFrame',
    price: 850,
    minLevel: 2,
    tier: 'mid',
    emoji: '🍃',
    nameEs: 'Halo Bosque Nuboso',
    nameEn: 'Cloud Forest Halo',
    descEs: 'Anillo esmeralda luminoso alrededor de tu avatar.',
    descEn: 'Luminous emerald ring around your avatar.',
  },
  {
    id: 'avatar_morpho',
    category: 'avatar_frame',
    slot: 'avatarFrame',
    price: 1450,
    minLevel: 6,
    tier: 'mid',
    emoji: '🦋',
    nameEs: 'Alas de Morpho',
    nameEn: 'Morpho Wings',
    descEs: 'Halo azul eléctrico iridiscente inspirado en la mariposa Morpho.',
    descEn: 'Electric blue iridescent ring inspired by the Blue Morpho.',
  },
  {
    id: 'avatar_orquidea',
    category: 'avatar_frame',
    slot: 'avatarFrame',
    price: 2200,
    minLevel: 10,
    tier: 'mid',
    emoji: '🌸',
    nameEs: 'Guaria Morada',
    nameEn: 'Guaria Orchid',
    descEs: 'Anillo violeta luminoso en honor a la flor nacional de Costa Rica.',
    descEn: 'Radiant orchid purple ring honoring Costa Rica\'s national flower.',
  },
  {
    id: 'avatar_volcano',
    category: 'avatar_frame',
    slot: 'avatarFrame',
    price: 3200,
    minLevel: 12,
    tier: 'aspirational',
    emoji: '🔥',
    nameEs: 'Aura Volcánica',
    nameEn: 'Volcanic Aura',
    descEs: 'Resplandor ardiente digno de la cordillera volcánica (Nivel 12+).',
    descEn: 'Fiery volcanic glow around your avatar (Level 12+).',
  },
  {
    id: 'avatar_crown',
    category: 'avatar_frame',
    slot: 'avatarFrame',
    price: 6500,
    minLevel: 25,
    tier: 'aspirational',
    limited: true,
    emoji: '👑',
    nameEs: 'Corona Pura Vida',
    nameEn: 'Pura Vida Crown',
    descEs: 'El máximo símbolo de estatus en Colectikos. Solo para Nivel 25+.',
    descEn: 'The ultimate prestige avatar ring in Colectikos. Level 25+ only.',
    badgeEs: 'EDICIÓN LIMITADA · NVL 25+',
    badgeEn: 'LIMITED · LVL 25+',
  },

  // =========================================================================
  // 8. ADORNOS DE AVATAR (Públicos en Podio del Ranking, Muro y Navbar)
  // =========================================================================
  {
    id: 'badge_flag',
    category: 'avatar_badge',
    slot: 'avatarBadge',
    price: 500,
    minLevel: 3,
    tier: 'cheap',
    emoji: '🇨🇷',
    nameEs: 'Orgullo Tico',
    nameEn: 'Tico Pride',
    descEs: 'Llevá la bandera de Costa Rica con orgullo en el borde de tu avatar.',
    descEn: 'Wear the Costa Rican flag proudly on your avatar border.',
  },
  {
    id: 'badge_chonete',
    category: 'avatar_badge',
    slot: 'avatarBadge',
    price: 650,
    minLevel: 5,
    tier: 'cheap',
    emoji: '🐊',
    nameEs: 'Cocodrilo del Tárcoles',
    nameEn: 'Tárcoles Crocodile',
    descEs: 'El guardián más famoso del puente del Tárcoles posado en tu avatar.',
    descEn: 'Costa Rica\'s iconic Tárcoles River crocodile perched on your avatar.',
  },
  {
    id: 'badge_guaria',
    category: 'avatar_badge',
    slot: 'avatarBadge',
    price: 1300,
    minLevel: 10,
    tier: 'mid',
    emoji: '🌺',
    nameEs: 'Broche Guaria Morada',
    nameEn: 'Orchid Pin',
    descEs: 'Flor tropical prendida en el borde de tu avatar para lucir en el Ranking.',
    descEn: 'Tropical flower pinned to your avatar border across Rankings.',
  },
  {
    id: 'badge_otico',
    category: 'avatar_badge',
    slot: 'avatarBadge',
    price: 2100,
    minLevel: 15,
    tier: 'mid',
    emoji: '🦥',
    nameEs: 'Mini-Otico Explorador',
    nameEn: 'Mini-Otico Buddy',
    descEs: 'Otico te acompaña en el borde de tu avatar en toda la comunidad.',
    descEn: 'Otico tags along on your avatar border across the community.',
  },
  {
    id: 'badge_crown',
    category: 'avatar_badge',
    slot: 'avatarBadge',
    price: 4200,
    minLevel: 25,
    tier: 'aspirational',
    limited: true,
    emoji: '👑',
    nameEs: 'Corona Pura Vida',
    nameEn: 'Pura Vida Crown',
    descEs: 'Corona real visible en el Podio, Top 10 y Muro (Nivel 25+).',
    descEn: 'Royal crown shown on the Podium, Top 10 & Wall (Level 25+).',
    badgeEs: 'NIVEL 25+',
    badgeEn: 'LVL 25+',
  },
  {
    id: 'badge_diamond',
    category: 'avatar_badge',
    slot: 'avatarBadge',
    price: 7500,
    minLevel: 50,
    tier: 'aspirational',
    limited: true,
    emoji: '💎',
    nameEs: 'Diamante Leyenda CR',
    nameEn: 'CR Legend Diamond',
    descEs: 'La máxima joya de prestigio en Colectikos. Exclusivo para Nivel 50+.',
    descEn: 'The ultimate prestige gem in Colectikos. Exclusively Level 50+.',
    badgeEs: 'LEYENDA · NVL 50+',
    badgeEn: 'LEGEND · LVL 50+',
  },

  // =========================================================================
  // 9. ESTILOS DE NOMBRE VIP (Brillan en Ranking, Muro y Menú)
  // =========================================================================
  {
    id: 'name_cafe',
    category: 'name_style',
    slot: 'nameStyle',
    price: 650,
    minLevel: 5,
    tier: 'cheap',
    emoji: '☕',
    nameEs: 'Café Chorreado',
    nameEn: 'Tico Coffee',
    descEs: 'Tono café tostado y caramelo inspirado en el buen café costarricense.',
    descEn: 'Rich roasted coffee and caramel tones inspired by Costa Rican coffee.',
  },
  {
    id: 'name_pina',
    category: 'name_style',
    slot: 'nameStyle',
    price: 950,
    minLevel: 8,
    tier: 'mid',
    emoji: '🍍',
    nameEs: 'Amarillo Piña',
    nameEn: 'Golden Pineapple',
    descEs: 'Amarillo dorado tropical imposible de pasar por alto.',
    descEn: 'Vibrant tropical pineapple gold that pops everywhere.',
  },
  {
    id: 'name_azul_caribe',
    category: 'name_style',
    slot: 'nameStyle',
    price: 1300,
    minLevel: 10,
    tier: 'mid',
    emoji: '🌊',
    nameEs: 'Azul Caribe',
    nameEn: 'Caribbean Blue',
    descEs: 'Azul eléctrico profundo a turquesa luminoso del Caribe.',
    descEn: 'Electric ocean blue fading into luminous Caribbean turquoise.',
  },
  {
    id: 'name_rojo_lapa',
    category: 'name_style',
    slot: 'nameStyle',
    price: 1900,
    minLevel: 14,
    tier: 'mid',
    emoji: '🦜',
    nameEs: 'Rojo Lapa',
    nameEn: 'Scarlet Macaw Red',
    descEs: 'Rojo escarlata intenso en honor a nuestra lapa roja.',
    descEn: 'Bold scarlet crimson inspired by Costa Rica\'s Scarlet Macaw.',
  },
  {
    id: 'name_sunset',
    category: 'name_style',
    slot: 'nameStyle',
    price: 2600,
    minLevel: 18,
    tier: 'aspirational',
    emoji: '🌅',
    nameEs: 'Atardecer Tico',
    nameEn: 'Tico Sunset',
    descEs: 'Degradado vibrante naranja, coral y fucsia de atardecer en la playa.',
    descEn: 'Vibrant orange, coral, and magenta beach sunset gradient.',
  },
  {
    id: 'name_tricolor',
    category: 'name_style',
    slot: 'nameStyle',
    price: 4500,
    minLevel: 25,
    tier: 'aspirational',
    limited: true,
    emoji: '🇨🇷',
    nameEs: 'Tricolor Tico',
    nameEn: 'Costa Rica Tricolor',
    descEs: 'Azul, blanco y rojo con los colores de nuestra bandera (Nivel 25+).',
    descEn: 'Blue, white, and red with the colors of Costa Rica\'s flag (Level 25+).',
    badgeEs: 'EDICIÓN LIMITADA · NVL 25+',
    badgeEn: 'LIMITED · LVL 25+',
  },
];

export const PULPE_ITEMS_MAP: Record<string, PulpeItem> = Object.fromEntries(
  PULPE_ITEMS.map((item) => [item.id, item])
);

export interface EquippedCosmetics {
  postcardFrame: string | null;
  albumTheme: string | null;
  profileTitle: string | null;
  unlockEffect: string | null;
  avatarFrame: string | null;
  avatarBadge: string | null;
  nameStyle: string | null;
}

export interface PublicCosmetics {
  profileTitle: string | null;
  avatarFrame: string | null;
  avatarBadge: string | null;
  nameStyle: string | null;
}

export const EMPTY_EQUIPPED: EquippedCosmetics = {
  postcardFrame: null,
  albumTheme: null,
  profileTitle: null,
  unlockEffect: null,
  avatarFrame: null,
  avatarBadge: null,
  nameStyle: null,
};

export function getPulpeTitleLabel(titleId: string | null | undefined, isEn = false): string | null {
  if (!titleId) return null;
  const item = PULPE_ITEMS_MAP[titleId];
  if (!item || item.category !== 'profile_title') return null;
  return isEn ? item.nameEn : item.nameEs;
}

export function getPostcardFrameClass(frameId: string | null | undefined): string {
  switch (frameId) {
    case 'frame_cafe':
      return 'ring-[3px] ring-[#78350f] border-2 border-[#d6b38c] bg-[#f7efe4] shadow-[0_8px_18px_rgba(120,53,15,0.28)]';
    case 'frame_vintage':
      return 'border-dashed border-[3px] border-amber-800/70 bg-[#fbf5e6] shadow-md';
    case 'frame_caribe':
      return 'ring-[3px] ring-teal-500 border-2 border-cyan-200 bg-gradient-to-b from-cyan-50 via-white to-teal-50 shadow-[0_8px_22px_rgba(20,184,166,0.35)]';
    case 'frame_jungle':
      return 'ring-[3px] ring-emerald-700 border-2 border-emerald-400 bg-emerald-50/40 shadow-[0_10px_24px_rgba(6,95,70,0.32)]';
    case 'frame_carreta':
      return 'ring-[3px] ring-red-600 border-[3px] border-amber-400 bg-gradient-to-b from-amber-50 via-white to-red-50/50 shadow-[0_10px_24px_rgba(220,38,38,0.32)]';
    case 'frame_neon':
      return 'ring-[3px] ring-cyan-400 border-2 border-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.58)]';
    case 'frame_magma':
      return 'ring-[3px] ring-orange-500 border-2 border-red-400 bg-gradient-to-b from-stone-900 via-stone-800 to-orange-950 shadow-[0_0_24px_rgba(249,115,22,0.55)]';
    case 'frame_golden':
      return 'ring-[3px] ring-amber-400 border-2 border-amber-300 bg-gradient-to-b from-amber-50 via-white to-amber-50 shadow-[0_10px_28px_rgba(245,158,11,0.5)]';
    default:
      return '';
  }
}

export function getAvatarFrameRingClass(frameId: string | null | undefined): string {
  switch (frameId) {
    case 'avatar_caribe':
      return 'ring-2 ring-cyan-400 ring-offset-1 shadow-[0_0_11px_rgba(34,211,238,0.65)]';
    case 'avatar_emerald':
      return 'ring-2 ring-emerald-500 ring-offset-1 shadow-[0_0_10px_rgba(16,185,129,0.55)]';
    case 'avatar_morpho':
      return 'ring-[2.5px] ring-blue-500 ring-offset-1 shadow-[0_0_13px_rgba(59,130,246,0.72)]';
    case 'avatar_orquidea':
      return 'ring-[2.5px] ring-fuchsia-500 ring-offset-1 shadow-[0_0_14px_rgba(217,70,239,0.72)]';
    case 'avatar_volcano':
      return 'ring-2 ring-orange-500 ring-offset-1 shadow-[0_0_12px_rgba(249,115,22,0.65)]';
    case 'avatar_crown':
      return 'ring-[2.5px] ring-amber-400 ring-offset-1 shadow-[0_0_14px_rgba(251,191,36,0.85)]';
    default:
      return '';
  }
}

export function getAvatarBadgeEmoji(badgeId: string | null | undefined): string | null {
  if (!badgeId) return null;
  const item = PULPE_ITEMS_MAP[badgeId];
  if (!item || item.category !== 'avatar_badge') return null;
  return item.emoji;
}

export function getNameStyleClass(nameStyleId: string | null | undefined): string {
  switch (nameStyleId) {
    case 'name_cafe':
      return 'bg-gradient-to-r from-[#5c2c16] via-[#8b4513] to-[#b45309] bg-clip-text text-transparent';
    case 'name_pina':
      return 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_1px_1px_rgba(146,64,14,0.38)]';
    case 'name_azul_caribe':
      return 'bg-gradient-to-r from-blue-700 via-sky-500 to-cyan-500 bg-clip-text text-transparent';
    case 'name_rojo_lapa':
      return 'bg-gradient-to-r from-red-700 via-red-500 to-rose-500 bg-clip-text text-transparent';
    case 'name_sunset':
      return 'bg-gradient-to-r from-orange-600 via-rose-500 to-fuchsia-600 bg-clip-text text-transparent';
    case 'name_tricolor':
      return 'pulpe-name-tricolor';
    default:
      return '';
  }
}
