/**
 * Lógica determinística y justa para la rotación diaria de "El Aliado del Día".
 * Siempre usa hora oficial de Costa Rica (UTC-6, sin horario de verano).
 */

export interface CostaRicaDayInfo {
  dateKey: string; // YYYY-MM-DD en hora de Costa Rica
  epochDay: number; // Día entero consecutivo desde 1970-01-01 (CR)
}

export function getCostaRicaDayInfo(now: Date = new Date()): CostaRicaDayInfo {
  const crMs = now.getTime() - 6 * 60 * 60 * 1000;
  const crDate = new Date(crMs);
  const year = crDate.getUTCFullYear();
  const month = crDate.getUTCMonth();
  const day = crDate.getUTCDate();

  const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const epochDay = Math.floor(Date.UTC(year, month, day) / 86_400_000);

  return { dateKey, epochDay };
}

/**
 * Ordena los patrocinadores de forma determinística (del más antiguo al más reciente,
 * desempatando por ID) para que la rotación secuencial nunca salte turnos al agregar nuevos aliados.
 */
export function sortSponsorsForRotation<T extends { id: string; createdAt?: string | Date }>(
  sponsors: T[]
): T[] {
  return [...sponsors].sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (timeA !== timeB) return timeA - timeB;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Calcula qué patrocinador corresponde hoy y cuántos días faltan para el turno de cada uno.
 */
export function getDailyAllyIndex(totalSponsors: number, epochDay: number): number {
  if (totalSponsors <= 0) return -1;
  return ((epochDay % totalSponsors) + totalSponsors) % totalSponsors;
}

export function getDaysUntilSponsorTurn(
  sponsorRotationIndex: number,
  todayIndex: number,
  totalSponsors: number
): number {
  if (totalSponsors <= 0 || sponsorRotationIndex < 0) return -1;
  return ((sponsorRotationIndex - todayIndex) + totalSponsors) % totalSponsors;
}
