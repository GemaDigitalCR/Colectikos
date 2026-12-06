"use server";

import prisma from '../lib/prisma';
import { put, del } from '@vercel/blob';
import { revalidatePath, revalidateTag, updateTag } from 'next/cache';
import { auth } from '@clerk/nextjs/server';
import { checkIsAdmin } from './moderation';
import { ensureDbUser } from './gamification';
import { getShortPlaceTitle } from '../utils/shortTitle';
import { sendCommunityPhotoApprovedNotification } from '../lib/pushNotifications';
import { mockLugares } from '../data/mockData';

const MOCK_NOMBRE_EN_BY_NAME = new Map<string, string>();
for (const m of mockLugares) {
  if (m.nombre && m.nombre_en) {
    MOCK_NOMBRE_EN_BY_NAME.set(m.nombre.trim().toLowerCase(), m.nombre_en);
  }
}

function resolveLugarNombreEn(nombre: string, nombreEn?: string | null): string | null {
  if (nombreEn && nombreEn.trim()) return nombreEn.trim();
  const matched = MOCK_NOMBRE_EN_BY_NAME.get((nombre || '').trim().toLowerCase());
  return matched || null;
}

export interface CommunityPhotoSubmissionDTO {
  id: string;
  lugarId: string;
  lugarNombre: string;
  lugarNombreEn: string | null;
  lugarUbicacion: string;
  lugarCategoria: string;
  lugarCurrentCommunityPhoto: string | null;
  lugarCurrentCommunityAuthor: string | null;
  lugarCurrentCommunityShortTitle: string | null;
  lugarCurrentCommunityShortTitleEn: string | null;
  userId: string | null;
  username: string;
  instagramHandle: string | null;
  imageUrl: string;
  shortTitle: string | null;
  position: string;
  note: string | null;
  status: string;
  createdAt: string;
  reviewedAt: string | null;
}

export interface AdminLugarCommunityDTO {
  id: string;
  nombre: string;
  nombre_en: string | null;
  categoria: string;
  ubicacion: string;
  imagenUrl: string;
  communityImageUrl: string | null;
  communityPhotoAuthor: string | null;
  communityPhotoInstagram: string | null;
  communityPhotoShortTitle: string | null;
  communityPhotoShortTitleEn: string | null;
  communityPhotoPosition: string;
  pendingSubmissionsCount: number;
}

function sanitizeInstagramHandle(raw?: string | null): string | null {
  if (!raw) return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;
  // Si el usuario pegó la URL completa de Instagram, extraer el handle
  cleaned = cleaned
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .split(/[/?#]/)[0]
    .replace(/^@+/, '')
    .trim();
  return cleaned || null;
}

function invalidateLugares() {
  try {
    updateTag('lugares');
  } catch (e) {
    console.warn('updateTag warning:', e);
  }
  try {
    revalidateTag('lugares', { expire: 0 });
  } catch (e) {
    console.warn('revalidateTag warning:', e);
  }
  try {
    revalidatePath('/', 'layout');
    revalidatePath('/es', 'page');
    revalidatePath('/en', 'page');
  } catch (e) {
    console.warn('revalidatePath warning:', e);
  }
}

function isVercelBlobUrl(url?: string | null): boolean {
  return Boolean(url && url.includes('.blob.vercel-storage.com'));
}

async function safeDeleteBlob(url?: string | null) {
  if (!url || !isVercelBlobUrl(url)) return;
  try {
    await del(url);
  } catch (e) {
    console.warn('No se pudo eliminar blob anterior:', e);
  }
}

/**
 * Sube una foto enviada por un usuario al repositorio temporal en Vercel Blob
 * (carpeta community-submissions/)
 */
export async function uploadCommunitySubmissionPhoto(
  formData: FormData
): Promise<{ url?: string; error?: string }> {
  try {
    const file = formData.get('file') as File | null;
    if (!file || !(file instanceof File) || file.size === 0) {
      return { error: 'No se recibió ningún archivo válido.' };
    }
    if (!file.type.startsWith('image/')) {
      return { error: 'El archivo debe ser una imagen válida (JPG, PNG, WebP).' };
    }
    const MAX_SIZE_BYTES = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      return { error: 'La fotografía excede el tamaño máximo permitido (10 MB).' };
    }

    const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const pathname = `community-submissions/${Date.now()}-${cleanName}`;

    const blob = await put(pathname, file, {
      access: 'public',
      addRandomSuffix: true,
    });

    return { url: blob.url };
  } catch (error: any) {
    console.error('Error subiendo foto de comunidad a Vercel Blob:', error);
    if (error?.message?.includes('No token found') || error?.message?.includes('BLOB_READ_WRITE_TOKEN')) {
      return {
        error: 'No se encontró BLOB_READ_WRITE_TOKEN. Verifica la configuración de Vercel Blob.'
      };
    }
    return { error: error?.message || 'Error al subir la fotografía.' };
  }
}

/**
 * Sube una foto oficial directamente desde el panel de administración a Vercel Blob
 * (carpeta community-album/)
 */
export async function uploadOfficialCommunityPhoto(
  formData: FormData
): Promise<{ url?: string; error?: string }> {
  const isAdmin = await checkIsAdmin();
  if (!isAdmin) {
    return { error: 'Acceso denegado: solo administradores.' };
  }

  try {
    const file = formData.get('file') as File | null;
    if (!file || !(file instanceof File) || file.size === 0) {
      return { error: 'No se recibió ningún archivo válido.' };
    }
    if (!file.type.startsWith('image/')) {
      return { error: 'El archivo debe ser una imagen válida (JPG, PNG, WebP).' };
    }
    const MAX_SIZE_BYTES = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      return { error: 'La fotografía excede el límite máximo de 10 MB.' };
    }

    const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const pathname = `community-album/${Date.now()}-${cleanName}`;

    const blob = await put(pathname, file, {
      access: 'public',
      addRandomSuffix: true,
    });

    return { url: blob.url };
  } catch (error: any) {
    console.error('Error subiendo foto oficial a Vercel Blob:', error);
    return { error: error?.message || 'Error al subir la fotografía oficial.' };
  }
}

/**
 * Registra una fotografía enviada por un usuario en el repositorio temporal (PENDING)
 */
export async function createPhotoSubmission(input: {
  lugarId: string;
  username: string;
  instagramHandle?: string;
  imageUrl: string;
  shortTitle?: string;
  position?: string;
  note?: string;
  fallbackClerkId?: string;
}) {
  try {
    if (!input.lugarId || !input.imageUrl || !input.username?.trim()) {
      return { success: false, error: 'Faltan datos obligatorios (destino, usuario o imagen).' };
    }

    const cleanUsername = input.username.trim().replace(/^@+/, '');
    const cleanInstagram = sanitizeInstagramHandle(input.instagramHandle);
    let userId: string | null = null;
    try {
      const { userId: clerkId } = await auth();
      const dbUser = await ensureDbUser(cleanUsername, clerkId || input.fallbackClerkId);
      if (dbUser) userId = dbUser.id;
    } catch {}

    const lugar = await prisma.lugar.findUnique({ where: { id: input.lugarId } });
    if (!lugar) {
      return { success: false, error: 'El destino seleccionado no existe.' };
    }

    const submission = await prisma.communityPhotoSubmission.create({
      data: {
        lugarId: input.lugarId,
        userId,
        username: cleanUsername,
        instagramHandle: cleanInstagram,
        imageUrl: input.imageUrl,
        shortTitle: input.shortTitle?.trim() || getShortPlaceTitle(lugar.nombre, false),
        position: input.position || 'center',
        note: input.note?.trim() || null,
        status: 'PENDING',
      },
    });

    return { success: true, id: submission.id };
  } catch (error: any) {
    console.error('Error creando solicitud de foto comunitaria:', error);
    return { success: false, error: error?.message || 'No se pudo enviar tu fotografía.' };
  }
}

/**
 * Lista las fotos enviadas por el usuario actual para mostrar su estado
 */
export async function getMyPhotoSubmissions(
  localUsername?: string,
  fallbackClerkId?: string
): Promise<CommunityPhotoSubmissionDTO[]> {
  try {
    let userId: string | null = null;
    let resolvedUsername = localUsername?.trim().replace(/^@+/, '') || '';

    try {
      const { userId: clerkId } = await auth();
      const dbUser = await ensureDbUser(resolvedUsername || undefined, clerkId || fallbackClerkId);
      if (dbUser) {
        userId = dbUser.id;
        if (!resolvedUsername) resolvedUsername = dbUser.username;
      }
    } catch {}

    if (!userId && !resolvedUsername) return [];

    const orFilters: any[] = [];
    if (userId) orFilters.push({ userId });
    if (resolvedUsername) {
      orFilters.push({ username: { equals: resolvedUsername, mode: 'insensitive' } });
    }

    const rows = await prisma.communityPhotoSubmission.findMany({
      where: { OR: orFilters },
      include: {
        lugar: {
          select: {
            nombre: true,
            nombre_en: true,
            ubicacion: true,
            categoria: true,
            communityImageUrl: true,
            communityPhotoAuthor: true,
            communityPhotoShortTitle: true,
            communityPhotoShortTitleEn: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    return rows.map((r) => ({
      id: r.id,
      lugarId: r.lugarId,
      lugarNombre: r.lugar.nombre,
      lugarNombreEn: resolveLugarNombreEn(r.lugar.nombre, r.lugar.nombre_en),
      lugarUbicacion: r.lugar.ubicacion,
      lugarCategoria: r.lugar.categoria,
      lugarCurrentCommunityPhoto: r.lugar.communityImageUrl,
      lugarCurrentCommunityAuthor: r.lugar.communityPhotoAuthor,
      lugarCurrentCommunityShortTitle: r.lugar.communityPhotoShortTitle,
      lugarCurrentCommunityShortTitleEn: r.lugar.communityPhotoShortTitleEn,
      userId: r.userId,
      username: r.username,
      instagramHandle: r.instagramHandle || null,
      imageUrl: r.imageUrl,
      shortTitle: r.shortTitle,
      position: r.position || 'center',
      note: r.note,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    }));
  } catch (error) {
    console.error('Error consultando envíos del usuario:', error);
    return [];
  }
}

export interface ApprovedPhotoNotificationItem {
  id: string;
  lugarId: string;
  lugarNombre: string;
  lugarNombreEn: string | null;
  shortTitle: string | null;
  imageUrl: string;
  username: string;
  reviewedAt: string | null;
}

/**
 * Devuelve las fotos aprobadas del usuario autenticado (ya sea vía envío comunitario
 * o publicación directa del admin) para celebrarlas dentro de la app al iniciar sesión.
 */
export async function getMyApprovedPhotoNotifications(
  localUsername?: string,
  fallbackClerkId?: string
): Promise<ApprovedPhotoNotificationItem[]> {
  try {
    let userId: string | null = null;
    let resolvedUsername = localUsername?.trim().replace(/^@+/, '') || '';

    try {
      const { userId: clerkId } = await auth();
      const dbUser = await ensureDbUser(resolvedUsername || undefined, clerkId || fallbackClerkId);
      if (dbUser) {
        userId = dbUser.id;
        if (!resolvedUsername) resolvedUsername = dbUser.username;
      }
    } catch {}

    if (!userId && !resolvedUsername) return [];

    const orFilters: Array<{ userId: string } | { username: { equals: string; mode: 'insensitive' } }> = [];
    if (userId) orFilters.push({ userId });
    if (resolvedUsername) {
      orFilters.push({ username: { equals: resolvedUsername, mode: 'insensitive' } });
    }

    const [approvedSubs, directLugares] = await Promise.all([
      prisma.communityPhotoSubmission.findMany({
        where: {
          status: 'APPROVED',
          OR: orFilters,
        },
        include: {
          lugar: {
            select: {
              nombre: true,
              nombre_en: true,
            },
          },
        },
        orderBy: { reviewedAt: 'desc' },
        take: 10,
      }),
      resolvedUsername
        ? prisma.lugar.findMany({
            where: {
              communityImageUrl: { not: null },
              communityPhotoAuthor: { equals: resolvedUsername, mode: 'insensitive' },
            },
            select: {
              id: true,
              nombre: true,
              nombre_en: true,
              communityImageUrl: true,
              communityPhotoAuthor: true,
              communityPhotoShortTitle: true,
            },
            take: 10,
          })
        : Promise.resolve([]),
    ]);

    const items: ApprovedPhotoNotificationItem[] = approvedSubs.map((r) => ({
      id: r.id,
      lugarId: r.lugarId,
      lugarNombre: r.lugar.nombre,
      lugarNombreEn: r.lugar.nombre_en,
      shortTitle: r.shortTitle,
      imageUrl: r.imageUrl,
      username: r.username,
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : r.createdAt.toISOString(),
    }));

    const coveredLugarIds = new Set(items.map((i) => i.lugarId));
    directLugares.forEach((l) => {
      if (!coveredLugarIds.has(l.id) && l.communityImageUrl) {
        items.push({
          id: `direct-${l.id}-${l.communityImageUrl.slice(-16)}`,
          lugarId: l.id,
          lugarNombre: l.nombre,
          lugarNombreEn: l.nombre_en,
          shortTitle: l.communityPhotoShortTitle,
          imageUrl: l.communityImageUrl,
          username: l.communityPhotoAuthor || resolvedUsername,
          reviewedAt: null,
        });
      }
    });

    return items;
  } catch (error) {
    console.error('Error consultando fotos aprobadas para notificación:', error);
    return [];
  }
}

/**
 * Obtiene todos los destinos y las fotografías temporales enviadas para el Panel Admin
 */
export async function getAdminCommunityAlbumData(): Promise<{
  success: boolean;
  error?: string;
  lugares: AdminLugarCommunityDTO[];
  submissions: CommunityPhotoSubmissionDTO[];
}> {
  const isAdmin = await checkIsAdmin();
  if (!isAdmin) {
    return { success: false, error: 'No autorizado', lugares: [], submissions: [] };
  }

  try {
    const [lugaresRaw, submissionsRaw] = await Promise.all([
      prisma.lugar.findMany({
        where: { isVisible: true, categoria: { not: 'PROVINCIA' } },
        select: {
          id: true,
          nombre: true,
          nombre_en: true,
          categoria: true,
          ubicacion: true,
          imagenUrl: true,
          communityImageUrl: true,
          communityPhotoAuthor: true,
          communityPhotoInstagram: true,
          communityPhotoShortTitle: true,
          communityPhotoShortTitleEn: true,
          communityPhotoPosition: true,
          _count: {
            select: {
              photoSubmissions: {
                where: { status: 'PENDING' },
              },
            },
          },
        },
        orderBy: { nombre: 'asc' },
      }),
      prisma.communityPhotoSubmission.findMany({
        include: {
          lugar: {
            select: {
              nombre: true,
              nombre_en: true,
              ubicacion: true,
              categoria: true,
              communityImageUrl: true,
              communityPhotoAuthor: true,
              communityPhotoShortTitle: true,
              communityPhotoShortTitleEn: true,
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }],
        take: 150,
      }),
    ]);

    const lugares: AdminLugarCommunityDTO[] = lugaresRaw.map((l) => ({
      id: l.id,
      nombre: l.nombre,
      nombre_en: resolveLugarNombreEn(l.nombre, l.nombre_en),
      categoria: l.categoria,
      ubicacion: l.ubicacion,
      imagenUrl: l.imagenUrl || '',
      communityImageUrl: l.communityImageUrl,
      communityPhotoAuthor: l.communityPhotoAuthor,
      communityPhotoInstagram: l.communityPhotoInstagram || null,
      communityPhotoShortTitle: l.communityPhotoShortTitle,
      communityPhotoShortTitleEn: l.communityPhotoShortTitleEn,
      communityPhotoPosition: l.communityPhotoPosition || 'center',
      pendingSubmissionsCount: l._count.photoSubmissions,
    }));

    const submissions: CommunityPhotoSubmissionDTO[] = submissionsRaw.map((r) => ({
      id: r.id,
      lugarId: r.lugarId,
      lugarNombre: r.lugar.nombre,
      lugarNombreEn: resolveLugarNombreEn(r.lugar.nombre, r.lugar.nombre_en),
      lugarUbicacion: r.lugar.ubicacion,
      lugarCategoria: r.lugar.categoria,
      lugarCurrentCommunityPhoto: r.lugar.communityImageUrl,
      lugarCurrentCommunityAuthor: r.lugar.communityPhotoAuthor,
      lugarCurrentCommunityShortTitle: r.lugar.communityPhotoShortTitle,
      lugarCurrentCommunityShortTitleEn: r.lugar.communityPhotoShortTitleEn,
      userId: r.userId,
      username: r.username,
      instagramHandle: r.instagramHandle || null,
      imageUrl: r.imageUrl,
      shortTitle: r.shortTitle,
      position: r.position || 'center',
      note: r.note,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    }));

    // Ordenar pendientes primero
    submissions.sort((a, b) => {
      if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
      if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return { success: true, lugares, submissions };
  } catch (error: any) {
    console.error('Error cargando datos admin del Álbum de Comunidad:', error);
    return { success: false, error: error?.message || 'Error interno', lugares: [], submissions: [] };
  }
}

/**
 * Establece o reemplaza la fotografía oficial comunitaria de un destino (Admin)
 */
export async function setLugarCommunityPhoto(input: {
  lugarId: string;
  imageUrl: string;
  authorUsername: string;
  instagramHandle?: string;
  shortTitle?: string;
  shortTitleEn?: string;
  position?: string;
}) {
  const isAdmin = await checkIsAdmin();
  if (!isAdmin) return { success: false, error: 'No autorizado' };

  try {
    const existing = await prisma.lugar.findUnique({ where: { id: input.lugarId } });
    if (!existing) return { success: false, error: 'Destino no encontrado.' };

    const cleanAuthor = input.authorUsername.trim().replace(/^@+/, '');
    const cleanInstagram = sanitizeInstagramHandle(input.instagramHandle);
    if (!cleanAuthor || !input.imageUrl) {
      return { success: false, error: 'La imagen y el nombre de usuario son obligatorios.' };
    }

    const oldUrl = existing.communityImageUrl;
    const isNewOrReplacedPhoto = !oldUrl || oldUrl !== input.imageUrl;
    const effectiveNombreEn = resolveLugarNombreEn(existing.nombre, existing.nombre_en);

    await prisma.lugar.update({
      where: { id: input.lugarId },
      data: {
        communityImageUrl: input.imageUrl,
        communityPhotoAuthor: cleanAuthor,
        communityPhotoInstagram: cleanInstagram,
        communityPhotoShortTitle:
          input.shortTitle?.trim() || getShortPlaceTitle(existing.nombre, false),
        communityPhotoShortTitleEn:
          input.shortTitleEn?.trim() ||
          getShortPlaceTitle(effectiveNombreEn || existing.nombre, true),
        communityPhotoPosition: input.position || 'center',
      },
    });

    // Si había una foto previa en Vercel Blob distinta y no está referenciada en envíos pendientes, limpiarla
    if (oldUrl && oldUrl !== input.imageUrl && isVercelBlobUrl(oldUrl)) {
      const stillReferenced = await prisma.communityPhotoSubmission.count({
        where: { imageUrl: oldUrl },
      });
      if (stillReferenced === 0) {
        await safeDeleteBlob(oldUrl);
      }
    }

    invalidateLugares();

    // Notificar por Web Push únicamente cuando se publica o reemplaza la foto (no al editar solo títulos)
    if (isNewOrReplacedPhoto) {
      try {
        const matchedUser = await prisma.user.findFirst({
          where: { username: { equals: cleanAuthor, mode: 'insensitive' } },
          select: { id: true },
        });
        if (matchedUser) {
          await sendCommunityPhotoApprovedNotification(
            matchedUser.id,
            existing.nombre,
            effectiveNombreEn,
            existing.id
          );
        }
      } catch (pushErr) {
        console.warn('Aviso push opcional (setLugarCommunityPhoto):', pushErr);
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error guardando foto oficial comunitaria:', error);
    return { success: false, error: error?.message || 'Error al guardar la foto.' };
  }
}

/**
 * Quita la fotografía oficial comunitaria de un destino (vuelve a espacio vacío)
 */
export async function removeLugarCommunityPhoto(lugarId: string) {
  const isAdmin = await checkIsAdmin();
  if (!isAdmin) return { success: false, error: 'No autorizado' };

  try {
    const existing = await prisma.lugar.findUnique({ where: { id: lugarId } });
    if (!existing) return { success: false, error: 'Destino no encontrado.' };

    const oldUrl = existing.communityImageUrl;

    await prisma.lugar.update({
      where: { id: lugarId },
      data: {
        communityImageUrl: null,
        communityPhotoAuthor: null,
        communityPhotoInstagram: null,
        communityPhotoShortTitle: null,
        communityPhotoShortTitleEn: null,
        communityPhotoPosition: 'center',
      },
    });

    if (oldUrl && isVercelBlobUrl(oldUrl)) {
      const stillReferenced = await prisma.communityPhotoSubmission.count({
        where: { imageUrl: oldUrl },
      });
      if (stillReferenced === 0) {
        await safeDeleteBlob(oldUrl);
      }
    }

    invalidateLugares();
    return { success: true };
  } catch (error: any) {
    console.error('Error quitando foto comunitaria:', error);
    return { success: false, error: error?.message || 'Error al quitar la foto.' };
  }
}

/**
 * Aprueba una foto del repositorio temporal y la publica como la foto oficial del destino
 */
export async function approvePhotoSubmission(input: {
  submissionId: string;
  authorUsername?: string;
  instagramHandle?: string;
  shortTitle?: string;
  shortTitleEn?: string;
  position?: string;
}) {
  const isAdmin = await checkIsAdmin();
  if (!isAdmin) return { success: false, error: 'No autorizado' };

  try {
    const submission = await prisma.communityPhotoSubmission.findUnique({
      where: { id: input.submissionId },
      include: { lugar: true },
    });
    if (!submission) return { success: false, error: 'Envío no encontrado.' };

    const finalAuthor = (input.authorUsername || submission.username).trim().replace(/^@+/, '');
    const finalInstagram = sanitizeInstagramHandle(
      input.instagramHandle !== undefined ? input.instagramHandle : submission.instagramHandle
    );
    const effectiveNombreEn = resolveLugarNombreEn(
      submission.lugar.nombre,
      submission.lugar.nombre_en
    );
    const finalShortEs =
      input.shortTitle?.trim() ||
      submission.shortTitle?.trim() ||
      getShortPlaceTitle(submission.lugar.nombre, false);
    const finalShortEn =
      input.shortTitleEn?.trim() ||
      getShortPlaceTitle(effectiveNombreEn || submission.lugar.nombre, true);
    const finalPos = input.position || submission.position || 'center';

    const oldOfficialUrl = submission.lugar.communityImageUrl;
    const isMetadataOnlyUpdate =
      submission.status === 'APPROVED' && oldOfficialUrl === submission.imageUrl;

    await prisma.$transaction([
      prisma.lugar.update({
        where: { id: submission.lugarId },
        data: {
          communityImageUrl: submission.imageUrl,
          communityPhotoAuthor: finalAuthor,
          communityPhotoInstagram: finalInstagram,
          communityPhotoShortTitle: finalShortEs,
          communityPhotoShortTitleEn: finalShortEn,
          communityPhotoPosition: finalPos,
        },
      }),
      prisma.communityPhotoSubmission.updateMany({
        where: {
          lugarId: submission.lugarId,
          status: 'APPROVED',
          id: { not: submission.id },
        },
        data: { status: 'REPLACED' },
      }),
      prisma.communityPhotoSubmission.update({
        where: { id: submission.id },
        data: {
          status: 'APPROVED',
          username: finalAuthor,
          instagramHandle: finalInstagram,
          shortTitle: finalShortEs,
          position: finalPos,
          reviewedAt: new Date(),
        },
      }),
    ]);

    // Limpiar automáticamente del Blob la foto anterior reemplazada para no ocupar espacio innecesario
    if (oldOfficialUrl && oldOfficialUrl !== submission.imageUrl && isVercelBlobUrl(oldOfficialUrl)) {
      await safeDeleteBlob(oldOfficialUrl);
    }

    invalidateLugares();

    // Enviar notificación push al autor únicamente cuando se aprueba/publica la foto (no al editar solo texto)
    if (!isMetadataOnlyUpdate) {
      try {
        let targetUserId: string | null = submission.userId || null;
        if (!targetUserId && finalAuthor) {
          const matchedUser = await prisma.user.findFirst({
            where: { username: { equals: finalAuthor, mode: 'insensitive' } },
            select: { id: true },
          });
          targetUserId = matchedUser?.id || null;
        }
        if (targetUserId) {
          await sendCommunityPhotoApprovedNotification(
            targetUserId,
            submission.lugar.nombre,
            effectiveNombreEn,
            submission.lugarId
          );
        }
      } catch (pushErr) {
        console.warn('Aviso push opcional (approvePhotoSubmission):', pushErr);
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error aprobando foto comunitaria:', error);
    return { success: false, error: error?.message || 'Error al aprobar fotografía.' };
  }
}

/**
 * Rechaza y elimina del repositorio temporal una foto enviada por un usuario
 */
export async function rejectPhotoSubmission(submissionId: string, deleteFromBlob = true) {
  const isAdmin = await checkIsAdmin();
  if (!isAdmin) return { success: false, error: 'No autorizado' };

  try {
    const submission = await prisma.communityPhotoSubmission.findUnique({
      where: { id: submissionId },
      include: { lugar: { select: { communityImageUrl: true } } },
    });
    if (!submission) return { success: false, error: 'Envío no encontrado.' };

    await prisma.communityPhotoSubmission.update({
      where: { id: submissionId },
      data: {
        status: 'REJECTED',
        reviewedAt: new Date(),
      },
    });

    if (deleteFromBlob && submission.lugar.communityImageUrl !== submission.imageUrl) {
      await safeDeleteBlob(submission.imageUrl);
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error rechazando foto:', error);
    return { success: false, error: error?.message || 'Error al rechazar envío.' };
  }
}

/**
 * Elimina definitivamente el registro de un envío (y su archivo en Blob si no está publicado)
 */
export async function deletePhotoSubmission(submissionId: string) {
  const isAdmin = await checkIsAdmin();
  if (!isAdmin) return { success: false, error: 'No autorizado' };

  try {
    const submission = await prisma.communityPhotoSubmission.findUnique({
      where: { id: submissionId },
      include: { lugar: { select: { communityImageUrl: true } } },
    });
    if (!submission) return { success: false, error: 'Envío no encontrado.' };

    await prisma.communityPhotoSubmission.delete({
      where: { id: submissionId },
    });

    if (submission.lugar.communityImageUrl !== submission.imageUrl) {
      await safeDeleteBlob(submission.imageUrl);
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error eliminando envío:', error);
    return { success: false, error: error?.message || 'Error al eliminar envío.' };
  }
}
