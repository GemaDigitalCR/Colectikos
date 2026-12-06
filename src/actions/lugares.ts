"use server";
import { unstable_cache } from 'next/cache';
import prisma from '../lib/prisma';
import { mockLugares } from '../data/mockData';

const fetchCachedLugares = unstable_cache(
  async () => {
    const lugares = await prisma.lugar.findMany({
      where: { isVisible: true },
      select: {
        id: true,
        nombre: true,
        nombre_en: true,
        categoria: true,
        descripcion: true,
        descripcion_en: true,
        ubicacion: true,
        imagenUrl: true,
        grupo_variante: true,
        communityImageUrl: true,
        communityPhotoAuthor: true,
        communityPhotoShortTitle: true,
        communityPhotoShortTitleEn: true,
        communityPhotoPosition: true,
      }
    });

    if (!lugares || lugares.length === 0) {
      throw new Error("Empty lugares result from DB - do not cache fallback");
    }

    const orderMap = new Map<string, number>();
    const mockByName = new Map<string, (typeof mockLugares)[number]>();
    mockLugares.forEach((l, index) => {
      orderMap.set(l.id, index);
      orderMap.set(l.nombre, index);
      mockByName.set(l.nombre.trim().toLowerCase(), l);
    });

    const sortedLugares = lugares.sort((a, b) => {
      const orderA = orderMap.has(a.id) ? orderMap.get(a.id)! : (orderMap.has(a.nombre) ? orderMap.get(a.nombre)! : 9999);
      const orderB = orderMap.has(b.id) ? orderMap.get(b.id)! : (orderMap.has(b.nombre) ? orderMap.get(b.nombre)! : 9999);
      return orderA - orderB;
    });

    return sortedLugares.map(l => {
      const mockMatch = mockByName.get((l.nombre || '').trim().toLowerCase());
      return {
        ...l,
        imagenUrl: l.imagenUrl || '',
        grupo_variante: l.grupo_variante || undefined,
        nombre_en: l.nombre_en || mockMatch?.nombre_en || undefined,
        descripcion_en: l.descripcion_en || mockMatch?.descripcion_en || undefined,
        ubicacion_en: undefined,
        communityImageUrl: l.communityImageUrl || null,
        communityPhotoAuthor: l.communityPhotoAuthor || null,
        communityPhotoShortTitle: l.communityPhotoShortTitle || null,
        communityPhotoShortTitleEn: l.communityPhotoShortTitleEn || null,
        communityPhotoPosition: l.communityPhotoPosition || 'center',
      };
    });
  },
  ['db-lugares-v7'],
  { revalidate: 3600, tags: ['lugares'] }
);

export async function getDbLugares() {
  try {
    return await fetchCachedLugares();
  } catch (error) {
    console.error("Error fetching places from DB, using mockLugares fallback:", error);
    return mockLugares;
  }
}
