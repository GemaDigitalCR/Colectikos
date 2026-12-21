/**
 * Genera un nombre corto limpio para mostrar en la parte superior del marco Polaroid
 * Ej: "Playa Manuel Antonio" -> "Manuel Antonio", "Volcán Arenal" -> "Arenal"
 */
export function getShortPlaceTitle(name: string, isEnglish = false): string {
  if (!name) return '';
  let cleaned = name.trim();

  if (isEnglish) {
    cleaned = cleaned
      .replace(/^National Park\s+/i, '')
      .replace(/\s+National Park$/i, '')
      .replace(/\s+Volcano$/i, '')
      .replace(/\s+Beach$/i, '')
      .replace(/\s+Waterfalls?$/i, '')
      .replace(/\s+Lagoon$/i, '')
      .replace(/\s+Wildlife Refuge$/i, '')
      .replace(/\s+Botanical Garden$/i, '')
      .replace(/^Mount\s+/i, '')
      .replace(/^Parque Nacional Marino\s+/i, '')
      .replace(/^Parque Nacional\s+/i, '')
      .replace(/^Volc[aá]n\s+/i, '')
      .replace(/^Cataratas\s+de\s+/i, '')
      .replace(/^Catarata\s+/i, '')
      .replace(/^Laguna\s+de\s+/i, '')
      .replace(/^Laguna\s+/i, '')
      .replace(/^Playas\s+del\s+/i, 'El ')
      .replace(/^Playa\s+/i, '');
  } else {
    cleaned = cleaned
      .replace(/^Parque Nacional Marino\s+/i, '')
      .replace(/^Parque Nacional\s+/i, '')
      .replace(/^Volc[aá]n\s+/i, '')
      .replace(/^Playas\s+del\s+/i, 'El ')
      .replace(/^Playa\s+/i, '')
      .replace(/^Cataratas\s+de\s+/i, '')
      .replace(/^Catarata\s+/i, '')
      .replace(/^Laguna\s+de\s+/i, '')
      .replace(/^Laguna\s+/i, '')
      .replace(/^Reserva de Vida Silvestre\s+/i, '')
      .replace(/^Reserva Biol[oó]gica\s+/i, '')
      .replace(/^Jard[ií]n\s+Bot[aá]nico\s+/i, '')
      .replace(/^Monumento Nacional\s+/i, '');
  }

  return cleaned.trim() || name.trim();
}
