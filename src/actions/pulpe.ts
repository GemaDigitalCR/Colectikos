"use server";

import prisma from '../lib/prisma';
import { ensureDbUser, checkAndResetStamps } from './gamification';
import { getCRStartOfDayUTC } from '../lib/dateUtils';
import {
  PULPE_ITEMS_MAP,
  CosmeticSlot,
  EquippedCosmetics,
  PublicCosmetics,
  EMPTY_EQUIPPED,
} from '../data/pulpeCatalog';

export interface PulpeStateResponse {
  success: boolean;
  isLoggedIn: boolean;
  tikolones: number;
  xp: number;
  level: number;
  username: string;
  avatarUrl: string | null;
  estampillas: number;
  ownedIds: string[];
  equipped: EquippedCosmetics;
  streakShields: number;
  dailyBoughtIds: string[];
}

export async function getUserPulpeSummary(userId: string): Promise<{
  ownedIds: string[];
  equipped: EquippedCosmetics;
  streakShields: number;
  dailyBoughtIds: string[];
}> {
  const startOfDay = getCRStartOfDayUTC();

  const [buyLogs, equipLogs, shieldBuys, shieldUses, dailyLogs] = await Promise.all([
    prisma.userActionLog.findMany({
      where: { userId, actionType: 'PULPE_BUY' },
      select: { targetId: true },
    }),
    prisma.userActionLog.findMany({
      where: { userId, actionType: 'PULPE_EQUIP' },
      orderBy: { createdAt: 'desc' },
      select: { targetId: true },
      take: 60,
    }),
    prisma.userActionLog.count({
      where: { userId, actionType: 'PULPE_STREAK_SHIELD_BUY' },
    }),
    prisma.userActionLog.count({
      where: { userId, actionType: 'PULPE_STREAK_SHIELD_USE' },
    }),
    prisma.userActionLog.findMany({
      where: {
        userId,
        actionType: { in: ['PULPE_EXTRA_TURN', 'PULPE_EXTRA_STAMP'] },
        createdAt: { gte: startOfDay },
      },
      select: { targetId: true },
    }),
  ]);

  const ownedSet = new Set(buyLogs.map((l) => l.targetId).filter((id) => Boolean(PULPE_ITEMS_MAP[id])));

  const equipped: EquippedCosmetics = { ...EMPTY_EQUIPPED };
  const seenSlots = new Set<string>();
  for (const log of equipLogs) {
    const [slot, val] = (log.targetId || '').split(':');
    if (!slot || seenSlots.has(slot)) continue;
    if (
      slot === 'postcardFrame' ||
      slot === 'albumTheme' ||
      slot === 'profileTitle' ||
      slot === 'unlockEffect' ||
      slot === 'avatarFrame' ||
      slot === 'avatarBadge' ||
      slot === 'nameStyle'
    ) {
      seenSlots.add(slot);
      if (val && val !== 'none' && ownedSet.has(val)) {
        equipped[slot] = val;
      } else {
        equipped[slot] = null;
      }
    }
  }

  const streakShields = Math.max(0, shieldBuys - shieldUses);
  const dailyBoughtIds = Array.from(new Set(dailyLogs.map((l) => l.targetId)));

  return {
    ownedIds: Array.from(ownedSet),
    equipped,
    streakShields,
    dailyBoughtIds,
  };
}

export async function getPulpeState(
  localUsername?: string,
  fallbackClerkId?: string
): Promise<PulpeStateResponse> {
  const dbUser = await ensureDbUser(localUsername, fallbackClerkId);
  if (!dbUser) {
    return {
      success: true,
      isLoggedIn: false,
      tikolones: 0,
      xp: 0,
      level: 1,
      username: 'Explorador',
      avatarUrl: null,
      estampillas: 3,
      ownedIds: [],
      equipped: { ...EMPTY_EQUIPPED },
      streakShields: 0,
      dailyBoughtIds: [],
    };
  }

  const activeUser = (await checkAndResetStamps(dbUser.id)) || dbUser;
  const summary = await getUserPulpeSummary(dbUser.id);

  return {
    success: true,
    isLoggedIn: true,
    tikolones: activeUser.tikolones,
    xp: activeUser.xp,
    level: activeUser.level,
    username: activeUser.username,
    avatarUrl: activeUser.avatarUrl,
    estampillas: activeUser.estampillasDisponibles,
    ...summary,
  };
}

export async function purchasePulpeItem(
  itemId: string,
  localUsername?: string,
  fallbackClerkId?: string
) {
  const item = PULPE_ITEMS_MAP[itemId];
  if (!item) {
    return { success: false, error: 'Artículo no encontrado en La Pulpe.' };
  }

  const dbUser = await ensureDbUser(localUsername, fallbackClerkId);
  if (!dbUser) {
    return { success: false, error: 'Iniciá sesión para canjear en La Pulpe.' };
  }

  const activeUser = (await checkAndResetStamps(dbUser.id)) || dbUser;

  if (activeUser.level < item.minLevel) {
    return {
      success: false,
      error: `Necesitás alcanzar el Nivel ${item.minLevel} para desbloquear este artículo.`,
    };
  }

  if (activeUser.tikolones < item.price) {
    return {
      success: false,
      error: `Te faltan ${(item.price - activeUser.tikolones).toLocaleString('es-CR')} Tikolones.`,
    };
  }

  const startOfDay = getCRStartOfDayUTC();

  // Validaciones por tipo
  if (item.id === 'shield_streak') {
    const [buys, uses] = await Promise.all([
      prisma.userActionLog.count({ where: { userId: dbUser.id, actionType: 'PULPE_STREAK_SHIELD_BUY' } }),
      prisma.userActionLog.count({ where: { userId: dbUser.id, actionType: 'PULPE_STREAK_SHIELD_USE' } }),
    ]);
    if (buys - uses >= (item.maxStack || 3)) {
      return { success: false, error: 'Ya tenés el máximo de 3 Seguros de Racha guardados.' };
    }
  } else if (item.id === 'extra_stamp') {
    const boughtToday = await prisma.userActionLog.findFirst({
      where: {
        userId: dbUser.id,
        actionType: 'PULPE_EXTRA_STAMP',
        createdAt: { gte: startOfDay },
      },
    });
    if (boughtToday) {
      return { success: false, error: 'Ya canjeaste tu tiquete extra de hoy. ¡Volvé mañana!' };
    }
  } else if (item.category === 'game_turns') {
    const boughtToday = await prisma.userActionLog.findFirst({
      where: {
        userId: dbUser.id,
        actionType: 'PULPE_EXTRA_TURN',
        targetId: item.id,
        createdAt: { gte: startOfDay },
      },
    });
    if (boughtToday) {
      return { success: false, error: 'Ya compraste el turno adicional de hoy para este juego (máx. 1/día).' };
    }
  } else {
    const alreadyOwned = await prisma.userActionLog.findFirst({
      where: {
        userId: dbUser.id,
        actionType: 'PULPE_BUY',
        targetId: item.id,
      },
    });
    if (alreadyOwned) {
      return { success: false, error: 'Ya tenés este artículo en tu colección.' };
    }
  }

  const newTikolones = activeUser.tikolones - item.price;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: dbUser.id },
      data: {
        tikolones: newTikolones,
        ...(item.id === 'extra_stamp' ? { estampillasDisponibles: { increment: 1 } } : {}),
      },
    });

    if (item.id === 'shield_streak') {
      await tx.userActionLog.create({
        data: {
          userId: dbUser.id,
          actionType: 'PULPE_STREAK_SHIELD_BUY',
          targetId: item.id,
          xpAwarded: 0,
        },
      });
    } else if (item.id === 'extra_stamp') {
      await tx.userActionLog.create({
        data: {
          userId: dbUser.id,
          actionType: 'PULPE_EXTRA_STAMP',
          targetId: item.id,
          xpAwarded: 0,
        },
      });
    } else if (item.category === 'game_turns') {
      await tx.userActionLog.create({
        data: {
          userId: dbUser.id,
          actionType: 'PULPE_EXTRA_TURN',
          targetId: item.id,
          xpAwarded: 0,
        },
      });
    } else {
      await tx.userActionLog.create({
        data: {
          userId: dbUser.id,
          actionType: 'PULPE_BUY',
          targetId: item.id,
          xpAwarded: 0,
        },
      });
      // Equipar automáticamente al comprar para gratificación instantánea
      if (item.slot) {
        await tx.userActionLog.create({
          data: {
            userId: dbUser.id,
            actionType: 'PULPE_EQUIP',
            targetId: `${item.slot}:${item.id}`,
            xpAwarded: 0,
          },
        });
      }
    }
  });

  const refreshed = await getPulpeState(localUsername, fallbackClerkId);
  return {
    success: true,
    itemId: item.id,
    state: refreshed,
  };
}

export async function equipPulpeItem(
  slot: CosmeticSlot,
  itemId: string | null,
  localUsername?: string,
  fallbackClerkId?: string
) {
  const dbUser = await ensureDbUser(localUsername, fallbackClerkId);
  if (!dbUser) {
    return { success: false, error: 'Usuario no autenticado.' };
  }

  if (itemId) {
    const item = PULPE_ITEMS_MAP[itemId];
    if (!item || item.slot !== slot) {
      return { success: false, error: 'Artículo no válido para esta ranura.' };
    }
    const owned = await prisma.userActionLog.findFirst({
      where: {
        userId: dbUser.id,
        actionType: 'PULPE_BUY',
        targetId: itemId,
      },
    });
    if (!owned) {
      return { success: false, error: 'Aún no tenés este artículo.' };
    }
  }

  await prisma.userActionLog.create({
    data: {
      userId: dbUser.id,
      actionType: 'PULPE_EQUIP',
      targetId: `${slot}:${itemId || 'none'}`,
      xpAwarded: 0,
    },
  });

  const refreshed = await getPulpeState(localUsername, fallbackClerkId);
  return {
    success: true,
    state: refreshed,
  };
}

/**
 * Helper reutilizable para los 4 mini-juegos:
 * Verifica si el usuario compró hoy un turno extra (máx. 1 por día) en La Pulpe.
 */
export async function hasExtraGameTurnToday(
  userId: string,
  gameKey: 'crucetikas' | 'sopitika' | 'parejitikas' | 'preguntikas'
): Promise<boolean> {
  const startOfDay = getCRStartOfDayUTC();
  const log = await prisma.userActionLog.findFirst({
    where: {
      userId,
      actionType: 'PULPE_EXTRA_TURN',
      targetId: `turn_${gameKey}`,
      createdAt: { gte: startOfDay },
    },
    select: { id: true },
  });
  return Boolean(log);
}

/**
 * Carga en lote (1 sola query) los cosméticos públicos equipados (Título, Marco Avatar,
 * Adorno de Avatar y Estilo de Nombre) para mostrar en Rankings y Muro de Exploradores.
 */
export async function getBatchPublicCosmetics(
  userIds: string[]
): Promise<Record<string, PublicCosmetics>> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  const out: Record<string, PublicCosmetics> = {};
  if (uniqueIds.length === 0) return out;

  const logs = await prisma.userActionLog.findMany({
    where: {
      userId: { in: uniqueIds },
      actionType: { in: ['PULPE_BUY', 'PULPE_EQUIP'] },
    },
    orderBy: { createdAt: 'desc' },
    select: {
      userId: true,
      actionType: true,
      targetId: true,
    },
  });

  const ownedByUser = new Map<string, Set<string>>();
  for (const l of logs) {
    if (l.actionType !== 'PULPE_BUY') continue;
    let set = ownedByUser.get(l.userId);
    if (!set) {
      set = new Set();
      ownedByUser.set(l.userId, set);
    }
    set.add(l.targetId);
  }

  const seenSlotsByUser = new Map<string, Set<string>>();
  for (const l of logs) {
    if (l.actionType !== 'PULPE_EQUIP') continue;
    const [slot, val] = (l.targetId || '').split(':');
    if (
      slot !== 'profileTitle' &&
      slot !== 'avatarFrame' &&
      slot !== 'avatarBadge' &&
      slot !== 'nameStyle'
    ) {
      continue;
    }
    let seen = seenSlotsByUser.get(l.userId);
    if (!seen) {
      seen = new Set();
      seenSlotsByUser.set(l.userId, seen);
    }
    if (seen.has(slot)) continue;
    seen.add(slot);

    if (!out[l.userId]) {
      out[l.userId] = {
        profileTitle: null,
        avatarFrame: null,
        avatarBadge: null,
        nameStyle: null,
      };
    }
    const owned = ownedByUser.get(l.userId);
    if (val && val !== 'none' && owned?.has(val)) {
      out[l.userId][slot] = val;
    }
  }

  return out;
}
