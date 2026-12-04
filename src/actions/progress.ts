"use server";

import prisma from '../lib/prisma';
import { isSameCRDay } from '../lib/dateUtils';
import { ensureDbUser } from './gamification';
import { sendReviewLikeNotification } from '../lib/pushNotifications';

export async function updateUserProgressNote(
  lugarId: string, 
  note: string, 
  dateStr?: string, 
  localUsername?: string, 
  fallbackClerkId?: string,
  isPublic?: boolean
) {
  try {
    const user = await ensureDbUser(localUsername, fallbackClerkId);
    if (!user) {
      return { success: false, error: 'User not found' };
    }

    let parsedDate: Date | undefined = undefined;
    if (dateStr && typeof dateStr === 'string' && dateStr.trim() !== '') {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        parsedDate = d;
      }
    }

    let progress;
    try {
      progress = await prisma.userProgress.upsert({
        where: {
          userId_lugarId: {
            userId: user.id,
            lugarId: lugarId,
          }
        },
        update: {
          notas: note,
          ...(isPublic !== undefined && { esPublico: isPublic }),
          ...(parsedDate && { fechaCompletado: parsedDate })
        },
        create: {
          userId: user.id,
          lugarId: lugarId,
          notas: note,
          completado: true,
          esPublico: isPublic !== undefined ? isPublic : false,
          ...(parsedDate ? { fechaCompletado: parsedDate } : { fechaCompletado: new Date() })
        }
      });
    } catch (upsertError: any) {
      console.warn("Prisma upsert falló con esPublico, aplicando fallback SQL:", upsertError?.message);
      // Fallback: si el proceso de Next.js aún tiene en memoria el cliente Prisma previo al generate
      progress = await prisma.userProgress.upsert({
        where: {
          userId_lugarId: {
            userId: user.id,
            lugarId: lugarId,
          }
        },
        update: {
          notas: note,
          ...(parsedDate && { fechaCompletado: parsedDate })
        },
        create: {
          userId: user.id,
          lugarId: lugarId,
          notas: note,
          completado: true,
          ...(parsedDate ? { fechaCompletado: parsedDate } : { fechaCompletado: new Date() })
        }
      });

      if (isPublic !== undefined) {
        await prisma.$executeRawUnsafe(
          `UPDATE "UserProgress" SET "esPublico" = $1 WHERE "userId" = $2 AND "lugarId" = $3`,
          Boolean(isPublic),
          user.id,
          lugarId
        );
      }
    }

    return { success: true, progress };
  } catch (error: any) {
    console.error("Error updating progress note:", error);
    return { success: false, error: error?.message || 'Error al persistir la nota' };
  }
}

export async function updateUserProgressMode(
  lugarId: string,
  mode: string,
  localUsername?: string,
  fallbackClerkId?: string
) {
  try {
    const user = await ensureDbUser(localUsername, fallbackClerkId);
    if (!user) return { success: false, error: 'User not found' };

    let targetLugarId = lugarId;
    const directProgress = await prisma.userProgress.findUnique({
      where: {
        userId_lugarId: {
          userId: user.id,
          lugarId: targetLugarId
        }
      }
    });

    if (!directProgress) {
      const matchedLugar = await prisma.lugar.findFirst({
        where: {
          OR: [
            { id: lugarId },
            { nombre: { equals: lugarId, mode: 'insensitive' } }
          ]
        }
      });
      if (matchedLugar) {
        targetLugarId = matchedLugar.id;
      }
    }

    const progress = await prisma.userProgress.upsert({
      where: {
        userId_lugarId: {
          userId: user.id,
          lugarId: targetLugarId
        }
      },
      update: {
        modo: mode,
        completado: true
      },
      create: {
        userId: user.id,
        lugarId: targetLugarId,
        completado: true,
        fechaCompletado: new Date(),
        modo: mode
      }
    });

    return { success: true, progress };
  } catch (error: any) {
    console.error("Error updating progress mode:", error);
    return { success: false, error: error?.message || 'Error al persistir el modo' };
  }
}

export async function getUserProgress(localUsername?: string, fallbackClerkId?: string) {
  try {
    const user = await ensureDbUser(localUsername, fallbackClerkId);
    if (!user) return { success: false, error: 'User not found' };
    
    const checkins = await prisma.userProgress.findMany({
      where: { userId: user.id },
      include: {
        lugar: {
          select: {
            nombre: true
          }
        }
      }
    });
    
    const userRatings = await prisma.rating.findMany({
      where: { userId: user.id },
      select: { placeId: true, score: true }
    });
    
    return { success: true, checkins, userRatings };
  } catch (error) {
    console.error("Error fetching progress:", error);
    return { success: false, error: 'Internal server error' };
  }
}

export async function removeUserProgress(lugarId: string, localUsername?: string, fallbackClerkId?: string) {
  try {
    const user = await ensureDbUser(localUsername, fallbackClerkId);
    if (!user) return { success: false, error: 'User not found' };

    // Check refund eligibility (1 per day)
    let refundedTicket = false;
    const now = new Date();
    const lastRefund = user.fechaDevolucionTicket ? new Date(user.fechaDevolucionTicket) : null;
    
    const canRefund = !lastRefund || !isSameCRDay(now, lastRefund);

    let newTotalXp = user.xp;
    let newLevel = user.level;

    // Execute deletion and optional refund in a transaction
    await prisma.$transaction(async (tx) => {
      // 1. Delete user progress
      await tx.userProgress.delete({
        where: {
          userId_lugarId: {
            userId: user.id,
            lugarId: lugarId
          }
        }
      });

      // 2. Anti-Farming: Reverse XP if they earned any from this postcard
      const actionLog = await tx.userActionLog.findFirst({
        where: {
          userId: user.id,
          actionType: 'UNLOCK_POSTCARD',
          targetId: lugarId
        }
      });

      let xpToDeduct = 0;
      if (actionLog) {
        xpToDeduct = actionLog.xpAwarded || 0;
        await tx.userActionLog.delete({
          where: { id: actionLog.id }
        });
      }

      // 3. Update User (Refund ticket if applicable, and deduct XP)
      newTotalXp = Math.max(0, user.xp - xpToDeduct);
      newLevel = Math.floor(newTotalXp / 100) + 1;

      await tx.user.update({
        where: { id: user.id },
        data: {
          xp: newTotalXp,
          level: newLevel,
          ...(canRefund && {
            estampillasDisponibles: { increment: 1 },
            fechaDevolucionTicket: now
          })
        }
      });

      if (canRefund) {
        refundedTicket = true;
      }
    });

    return { success: true, refundedTicket, newTotalXp, newLevel };
  } catch (error) {
    console.error("Error removing progress:", error);
    return { success: false, error: 'Internal server error' };
  }
}

export async function updateUserBucketList(bucketList: string[], localUsername?: string, fallbackClerkId?: string) {
  try {
    const user = await ensureDbUser(localUsername, fallbackClerkId);
    if (!user) {
      return { success: false, error: 'User not found' };
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { bucketList: bucketList }
    });

    return { success: true, user: updatedUser };
  } catch (error) {
    console.error("Error updating bucket list:", error);
    return { success: false, error: 'Internal server error' };
  }
}

export interface PublicReviewItem {
  id: string;
  lugarId: string;
  lugarNombre: string;
  lugarNombreEn?: string | null;
  lugarCategoria: string;
  lugarUbicacion: string;
  lugarImagenUrl?: string | null;
  userId: string;
  username: string;
  name: string;
  avatarUrl?: string | null;
  userLevel: number;
  userXp: number;
  notas: string;
  fechaCompletado: string | null;
  ratingScore?: number;
  likesCount?: number;
  hasLiked?: boolean;
}

export async function getPublicReviews(filters?: {
  categoria?: string;
  provincia?: string;
  search?: string;
  limit?: number;
  offset?: number;
  sortBy?: 'recent' | 'rating' | 'popular';
  currentUsername?: string;
  fallbackClerkId?: string;
}) {
  try {
    const limit = filters?.limit ?? 20;
    const offset = filters?.offset ?? 0;
    const sortBy = filters?.sortBy ?? 'recent';

    let currentDbUser: { id: string } | null = null;
    if (filters?.currentUsername || filters?.fallbackClerkId) {
      try {
        currentDbUser = await ensureDbUser(filters.currentUsername, filters.fallbackClerkId);
      } catch (e) {
        // Ignorar si no se puede resolver
      }
    }

    const whereClause: any = {
      esPublico: true,
      notas: {
        not: null,
      },
      NOT: {
        notas: '',
      },
    };

    if (filters?.categoria && filters.categoria !== 'ALL') {
      whereClause.lugar = {
        ...whereClause.lugar,
        categoria: filters.categoria as any,
      };
    }

    if (filters?.provincia && filters.provincia !== 'ALL') {
      whereClause.lugar = {
        ...whereClause.lugar,
        ubicacion: {
          contains: filters.provincia,
          mode: 'insensitive',
        },
      };
    }

    if (filters?.search && filters.search.trim() !== '') {
      const q = filters.search.trim();
      whereClause.AND = [
        {
          OR: [
            { lugar: { nombre: { contains: q, mode: 'insensitive' } } },
            { lugar: { nombre_en: { contains: q, mode: 'insensitive' } } },
            { notas: { contains: q, mode: 'insensitive' } },
            { user: { username: { contains: q, mode: 'insensitive' } } },
            { user: { name: { contains: q, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const totalCount = await prisma.userProgress.count({
      where: whereClause,
    });

    const isRatingSort = sortBy === 'rating';

    const orderByClause: any =
      sortBy === 'popular'
        ? [
            { likes: { _count: 'desc' } },
            { fechaCompletado: 'desc' },
            { id: 'desc' },
          ]
        : [
            { fechaCompletado: 'desc' },
            { id: 'desc' },
          ];

    const records = await prisma.userProgress.findMany({
      where: whereClause,
      include: {
        lugar: true,
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            avatarUrl: true,
            level: true,
            xp: true,
          },
        },
        _count: {
          select: {
            likes: true,
          },
        },
        ...(currentDbUser ? {
          likes: {
            where: {
              userId: currentDbUser.id,
            },
            select: {
              id: true,
            },
          },
        } : {}),
      },
      orderBy: orderByClause,
      ...(isRatingSort ? {} : { take: limit, skip: offset }),
    });

    // Fetch ratings for these reviews
    const userPlacePairs = records.map((r) => ({
      userId: r.userId,
      placeId: r.lugarId,
    }));

    let ratingMap = new Map<string, number>();
    if (userPlacePairs.length > 0) {
      const ratings = await prisma.rating.findMany({
        where: {
          OR: userPlacePairs.map((p) => ({
            userId: p.userId,
            placeId: p.placeId,
          })),
        },
        select: {
          userId: true,
          placeId: true,
          score: true,
        },
      });

      ratings.forEach((rt) => {
        ratingMap.set(`${rt.userId}_${rt.placeId}`, rt.score);
      });
    }

    let items: PublicReviewItem[] = records.map((r: any) => ({
      id: r.id,
      lugarId: r.lugarId,
      lugarNombre: r.lugar.nombre,
      lugarNombreEn: r.lugar.nombre_en,
      lugarCategoria: r.lugar.categoria,
      lugarUbicacion: r.lugar.ubicacion,
      lugarImagenUrl: r.lugar.imagenUrl,
      userId: r.userId,
      username: r.user.username,
      name: r.user.name,
      avatarUrl: r.user.avatarUrl,
      userLevel: r.user.level,
      userXp: r.user.xp,
      notas: r.notas || '',
      fechaCompletado: r.fechaCompletado ? r.fechaCompletado.toISOString() : null,
      ratingScore: ratingMap.get(`${r.userId}_${r.lugarId}`) || 0,
      likesCount: r._count?.likes ?? 0,
      hasLiked: Boolean(r.likes && r.likes.length > 0),
    }));

    if (isRatingSort) {
      items.sort(
        (a, b) =>
          (b.ratingScore || 0) - (a.ratingScore || 0) ||
          (b.likesCount || 0) - (a.likesCount || 0)
      );
      items = items.slice(offset, offset + limit);
    } else if (sortBy === 'popular') {
      items.sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0));
    }

    return {
      success: true,
      reviews: items,
      totalCount,
      hasMore: offset + items.length < totalCount,
    };
  } catch (error: any) {
    console.error('Error fetching public reviews:', error);
    return { success: false, error: error?.message || 'Error cargando las reseñas', reviews: [], totalCount: 0, hasMore: false };
  }
}

export async function toggleReviewLike(
  userProgressId: string,
  localUsername?: string,
  fallbackClerkId?: string
) {
  try {
    const user = await ensureDbUser(localUsername, fallbackClerkId);
    if (!user) {
      return { success: false, error: 'unauthenticated' };
    }

    const existingLike = await prisma.reviewLike.findUnique({
      where: {
        userProgressId_userId: {
          userProgressId,
          userId: user.id,
        },
      },
    });

    let liked = false;
    if (existingLike) {
      await prisma.reviewLike.delete({
        where: { id: existingLike.id },
      });
      liked = false;
    } else {
      await prisma.reviewLike.create({
        data: {
          userProgressId,
          userId: user.id,
        },
      });
      liked = true;

      // Fase 4: Notificación social en vivo al autor de la reseña en el Muro
      try {
        const reviewProgress = await prisma.userProgress.findUnique({
          where: { id: userProgressId },
          include: { lugar: true },
        });

        if (reviewProgress && reviewProgress.userId && reviewProgress.userId !== user.id) {
          sendReviewLikeNotification(
            reviewProgress.userId,
            user.username || undefined,
            reviewProgress.lugar?.nombre,
            reviewProgress.lugar?.nombre_en || undefined
          ).catch((e) => console.warn('Background push like error:', e));
        }
      } catch (err) {
        console.warn('Error disparando notificación de like:', err);
      }
    }

    const likesCount = await prisma.reviewLike.count({
      where: { userProgressId },
    });

    return { success: true, liked, likesCount };
  } catch (error: any) {
    console.error('Error toggling review like:', error);
    return { success: false, error: error?.message || 'Error al procesar el like' };
  }
}

export interface UserReviewStats {
  totalLikesReceived: number;
  totalPublicReviews: number;
  communityRank: {
    level: 'seed' | 'bronze' | 'silver' | 'gold';
    titleEs: string;
    titleEn: string;
    badgeEmoji: string;
  };
  reviews: Array<{
    id: string;
    lugarId: string;
    lugarNombre: string;
    lugarNombreEn?: string | null;
    lugarCategoria: string;
    lugarImagenUrl?: string | null;
    notas: string;
    likesCount: number;
    fechaCompletado: string | null;
  }>;
}

export async function getUserReviewStats(
  localUsername?: string,
  fallbackClerkId?: string
): Promise<{ success: boolean; stats?: UserReviewStats; error?: string }> {
  try {
    const user = await ensureDbUser(localUsername, fallbackClerkId);
    if (!user) {
      return { success: false, error: 'User not found' };
    }

    const publicRecords = await prisma.userProgress.findMany({
      where: {
        userId: user.id,
        esPublico: true,
        notas: {
          not: null,
        },
        NOT: {
          notas: '',
        },
      },
      include: {
        lugar: {
          select: {
            id: true,
            nombre: true,
            nombre_en: true,
            categoria: true,
            imagenUrl: true,
          },
        },
        _count: {
          select: {
            likes: true,
          },
        },
      },
      orderBy: {
        fechaCompletado: 'desc',
      },
    });

    const reviews = publicRecords.map((r) => ({
      id: r.id,
      lugarId: r.lugarId,
      lugarNombre: r.lugar?.nombre || 'Destino',
      lugarNombreEn: r.lugar?.nombre_en || null,
      lugarCategoria: r.lugar?.categoria || '',
      lugarImagenUrl: r.lugar?.imagenUrl || null,
      notas: r.notas || '',
      likesCount: r._count?.likes ?? 0,
      fechaCompletado: r.fechaCompletado ? r.fechaCompletado.toISOString() : null,
    }));

    const totalLikesReceived = reviews.reduce((sum, r) => sum + r.likesCount, 0);
    const totalPublicReviews = reviews.length;

    let communityRank: UserReviewStats['communityRank'] = {
      level: 'seed',
      titleEs: 'Semillero de la Comunidad',
      titleEn: 'Community Seedling',
      badgeEmoji: '🌱',
    };

    if (totalLikesReceived >= 15) {
      communityRank = {
        level: 'gold',
        titleEs: 'Leyenda del Muro',
        titleEn: 'Wall Legend',
        badgeEmoji: '🥇',
      };
    } else if (totalLikesReceived >= 5) {
      communityRank = {
        level: 'silver',
        titleEs: 'Guía Local Destacado',
        titleEn: 'Top Local Guide',
        badgeEmoji: '🥈',
      };
    } else if (totalLikesReceived >= 1) {
      communityRank = {
        level: 'bronze',
        titleEs: 'Colaborador Activo',
        titleEn: 'Active Contributor',
        badgeEmoji: '🥉',
      };
    }

    return {
      success: true,
      stats: {
        totalLikesReceived,
        totalPublicReviews,
        communityRank,
        reviews,
      },
    };
  } catch (error: any) {
    console.error('Error fetching user review stats:', error);
    return { success: false, error: error?.message || 'Error al obtener estadísticas comunitarias' };
  }
}

export interface SyncWrapped2026Result {
  success: boolean;
  savedCount: number;
  alreadySavedCount: number;
  validLugarIds: string[];
  error?: string;
}

/**
 * Sincroniza de forma segura e idempotente las postales seleccionadas en "Tu Resumen Viajero 2026"
 * hacia el Pasaporte del usuario autenticado (sin duplicar registros en UserProgress).
 */
export async function syncWrapped2026Postcards(
  lugarIds: string[],
  localUsername?: string,
  fallbackClerkId?: string
): Promise<SyncWrapped2026Result> {
  try {
    const uniqueInputIds = Array.from(
      new Set(
        (lugarIds || [])
          .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id) => id.trim())
      )
    );

    if (uniqueInputIds.length === 0) {
      return { success: true, savedCount: 0, alreadySavedCount: 0, validLugarIds: [] };
    }

    const user = await ensureDbUser(localUsername, fallbackClerkId);
    if (!user) {
      return {
        success: false,
        savedCount: 0,
        alreadySavedCount: 0,
        validLugarIds: [],
        error: 'Usuario no autenticado',
      };
    }

    // Validar que los IDs correspondan a destinos reales (no provincias)
    const validLugares = await prisma.lugar.findMany({
      where: {
        id: { in: uniqueInputIds },
        categoria: { not: 'PROVINCIA' },
      },
      select: { id: true },
    });

    const validIds = validLugares.map((l) => l.id);
    if (validIds.length === 0) {
      return { success: true, savedCount: 0, alreadySavedCount: 0, validLugarIds: [] };
    }

    // Consultar cuáles ya existían para no duplicar ni sobrescribir notas/fechas
    const existingRows = await prisma.userProgress.findMany({
      where: {
        userId: user.id,
        lugarId: { in: validIds },
      },
      select: { id: true, lugarId: true, completado: true },
    });

    const existingMap = new Map<string, { id: string; completado: boolean }>();
    existingRows.forEach((row) => {
      existingMap.set(row.lugarId, { id: row.id, completado: row.completado });
    });

    const idsToInsert = validIds.filter((id) => !existingMap.has(id));
    const idsToReactivate = validIds.filter((id) => {
      const existing = existingMap.get(id);
      return existing !== undefined && !existing.completado;
    });

    const now = new Date();
    let newlySaved = 0;

    if (idsToInsert.length > 0) {
      const created = await prisma.userProgress.createMany({
        data: idsToInsert.map((lugarId) => ({
          userId: user.id,
          lugarId,
          completado: true,
          fechaCompletado: now,
          modo: 'Curioso',
        })),
        skipDuplicates: true,
      });
      newlySaved += created.count;
    }

    if (idsToReactivate.length > 0) {
      const updated = await prisma.userProgress.updateMany({
        where: {
          userId: user.id,
          lugarId: { in: idsToReactivate },
          completado: false,
        },
        data: {
          completado: true,
          fechaCompletado: now,
        },
      });
      newlySaved += updated.count;
    }

    return {
      success: true,
      savedCount: newlySaved,
      alreadySavedCount: validIds.length - newlySaved,
      validLugarIds: validIds,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error sincronizando postales 2026';
    console.error('Error in syncWrapped2026Postcards:', error);
    return {
      success: false,
      savedCount: 0,
      alreadySavedCount: 0,
      validLugarIds: [],
      error: message,
    };
  }
}
