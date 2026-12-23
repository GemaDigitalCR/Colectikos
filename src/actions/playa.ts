"use server";

import prisma from '../lib/prisma';
import { ensureDbUser } from './gamification';
import { getCRStartOfDayUTC } from '../lib/dateUtils';

const SERVER_BUILDING_STATS: Record<string, { w: number; h: number; attract: number; cat: 'lodging' | 'food' | 'fun' | 'eco'; cap: number; pol: number; comm: number }> = {
  sombrilla:   { w: 1, h: 1, attract: 2,   cat: 'fun',     cap: 15,  pol: 1,   comm: 2 },
  palmera:     { w: 1, h: 1, attract: 3,   cat: 'eco',     cap: 0,   pol: -5,  comm: 0 },
  pipas:       { w: 2, h: 1, attract: 5,   cat: 'food',    cap: 20,  pol: 4,   comm: 4 },
  soda:        { w: 2, h: 2, attract: 10,  cat: 'food',    cap: 60,  pol: 10,  comm: 7 },
  restaurante: { w: 3, h: 3, attract: 50,  cat: 'food',    cap: 250, pol: 25,  comm: 18 },
  cabanas:     { w: 2, h: 2, attract: 60,  cat: 'lodging', cap: 120, pol: 12,  comm: 16 },
  hotel:       { w: 3, h: 3, attract: 300, cat: 'lodging', cap: 600, pol: 35,  comm: 36 },
  deportes:    { w: 2, h: 2, attract: 20,  cat: 'fun',     cap: 40,  pol: 10,  comm: 9 },
  surf:        { w: 2, h: 2, attract: 15,  cat: 'fun',     cap: 30,  pol: 5,   comm: 8 },
  artesanias:  { w: 2, h: 1, attract: 8,   cat: 'fun',     cap: 20,  pol: 5,   comm: 5 },
  inflable:    { w: 2, h: 2, attract: 45,  cat: 'fun',     cap: 120, pol: 8,   comm: 16 },
  reciclaje1:  { w: 1, h: 1, attract: 5,   cat: 'eco',     cap: 0,   pol: -15, comm: 0 },
  reciclaje2:  { w: 1, h: 1, attract: 10,  cat: 'eco',     cap: 0,   pol: -35, comm: 0 },
};

function computeBlueFlagStarsServer(att: number, pollution: number, ecoCount: number, visitors: number): number {
  if (pollution > 0) return 0;
  if (ecoCount >= 5 && att >= 500 && visitors >= 100) return 5;
  if (ecoCount >= 4 && att >= 250 && visitors >= 55) return 4;
  if (ecoCount >= 3 && att >= 110 && visitors >= 28) return 3;
  if (ecoCount >= 2 && att >= 45 && visitors >= 12) return 2;
  if (ecoCount >= 1 && att >= 12) return 1;
  return 0;
}

function computeOfflineReward(rawGrid: any, currentVisitors: number, lastUpdated: Date | string) {
  let items: any[] = [];
  try {
    items = Array.isArray(rawGrid) ? rawGrid : (typeof rawGrid === 'string' ? JSON.parse(rawGrid) : []);
  } catch {
    items = [];
  }
  if (!items || items.length === 0) return null;

  const elapsedMs = Date.now() - new Date(lastUpdated).getTime();
  const minutesAway = Math.floor(elapsedMs / 60000);
  if (minutesAway < 10) return null;

  const cappedMinutes = Math.min(minutesAway, 720); // Máximo 12 horas acumuladas

  let att = 0, pol = 0, ecoCount = 0, commBase = 0;
  const caps = { lodging: 40, food: 40, fun: 40 };

  for (const it of items) {
    const b = SERVER_BUILDING_STATS[it?.type];
    if (!b) continue;
    att += b.attract;
    pol += b.pol;
    commBase += b.comm;
    if (b.cat === 'eco') ecoCount += 1;
    if (b.cat === 'lodging' || b.cat === 'food' || b.cat === 'fun') {
      caps[b.cat] += b.cap;
    }
  }

  const pollution = Math.max(0, pol);
  const pf = Math.max(0.1, 1 - 0.005 * pollution);
  const eff = Math.floor(att * pf);
  const minCap = Math.min(caps.lodging, caps.food, caps.fun);
  const blueFlagStars = computeBlueFlagStarsServer(att, pollution, ecoCount, currentVisitors);
  const blueFlagMult = 1 + blueFlagStars * 0.2;

  // Eficiencia offline controlada (35% de la tasa activa) para que volver se sienta muy gratificante sin romper el juego
  const offlineTicks = Math.max(1, Math.floor(cappedMinutes * 6 * 0.35));

  let offlineVisitors = 0;
  if (eff > 0 && currentVisitors < minCap) {
    const ratePerTick = Math.min(4, Math.max(0.35, Math.log2(eff + 1) * 0.28));
    const roomLeft = Math.max(0, minCap - currentVisitors);
    offlineVisitors = Math.min(roomLeft, 50, Math.floor(ratePerTick * Math.min(offlineTicks, 120) * 0.35));
  }

  const avgVisitors = currentVisitors + Math.floor(offlineVisitors / 2);
  const visIncome = avgVisitors > 0 ? Math.floor(4 * Math.pow(avgVisitors, 0.56)) : 0;
  const commIncome = avgVisitors > 0 ? Math.min(commBase, Math.ceil(avgVisitors * 1.4) + 4) : Math.ceil(commBase * 0.25);
  const perTickIncome = Math.max(3, Math.round((visIncome + commIncome) * blueFlagMult * 0.75));

  // Escala logarítmica más moderada para offline (~40% menos que antes, tope sano de 1,800 Tikolones)
  const effectiveChunks = Math.min(cappedMinutes, 60) * 0.42 + Math.max(0, cappedMinutes - 60) * 0.11;
  const offlineTikolones = Math.min(1800, Math.max(30, Math.round(perTickIncome * Math.max(2.5, effectiveChunks * 0.2))));

  return {
    minutesAway,
    cappedMinutes,
    tikolones: offlineTikolones,
    visitors: offlineVisitors,
    blueFlagStars,
  };
}

export async function loadBeachState(localUsername?: string) {
  const dbUser = await ensureDbUser(localUsername);
  if (!dbUser) return null;

  let beach = await prisma.beach.findUnique({ where: { userId: dbUser.id } });
  
  if (!beach) {
    beach = await prisma.beach.create({
      data: { userId: dbUser.id }
    });
  }

  // --- REGLA: Cada 500 XP = 500 Tikolones ---
  const totalXp = dbUser.xp;
  const alreadyClaimed = beach.xpClaimed;
  const availableToClaim = totalXp - alreadyClaimed;
  
  let newTikolones = 0;
  let newClaimed = alreadyClaimed;

  if (availableToClaim >= 500) {
    const chunks = Math.floor(availableToClaim / 500);
    newTikolones = chunks * 500;
    newClaimed += chunks * 500;
  }

  // --- REGLA: Recompensa Diaria 50 XP ---
  let dailyXpAwarded = 0;
  const now = new Date();
  const startOfDay = getCRStartOfDayUTC(); 
  
  let awardedDaily = false;
  if (!beach.lastDailyReward || new Date(beach.lastDailyReward) < startOfDay) {
    dailyXpAwarded = 50;
    awardedDaily = true;
  }

  let finalTikolones = dbUser.tikolones;
  let finalXp = dbUser.xp;

  if (newTikolones > 0 || awardedDaily) {
    let updatedXp = dbUser.xp + dailyXpAwarded;
    let updatedLevel = Math.floor(updatedXp / 100) + 1;
    let updatedTikolones = dbUser.tikolones + newTikolones;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: dbUser.id },
        data: {
          xp: updatedXp,
          level: updatedLevel,
          tikolones: updatedTikolones
        }
      });
      await tx.beach.update({
        where: { id: beach.id },
        data: {
          xpClaimed: newClaimed,
          lastDailyReward: awardedDaily ? now : beach.lastDailyReward
        }
      });

      if (awardedDaily) {
        await tx.userActionLog.create({
          data: {
            userId: dbUser.id,
            actionType: 'BEACH_DAILY_PLAY',
            targetId: 'playa_tikolones',
            xpAwarded: 50
          }
        });
      }
    });

    finalTikolones = updatedTikolones;
    finalXp = updatedXp;
  }

  const parsedGrid = typeof beach.gridState === 'string' ? JSON.parse(beach.gridState) : beach.gridState;
  const offlineReward = computeOfflineReward(parsedGrid, beach.visitors, beach.lastUpdated);

  // Cargar misiones exprés ya cobradas y lotes de terreno desbloqueados desde la BD
  const [completedMissionLogs, unlockedLandLogs] = await Promise.all([
    prisma.userActionLog.findMany({
      where: {
        userId: dbUser.id,
        actionType: 'BEACH_MISSION_COMPLETE'
      },
      select: { targetId: true }
    }),
    prisma.userActionLog.findMany({
      where: {
        userId: dbUser.id,
        actionType: 'BEACH_LAND_UNLOCK'
      },
      select: { targetId: true }
    })
  ]);
  const completedMissionIds = completedMissionLogs
    .map(log => log.targetId)
    .filter((id): id is string => Boolean(id));
  const unlockedPlots = Array.from(
    new Set(
      unlockedLandLogs
        .map(log => log.targetId)
        .filter((id): id is string => Boolean(id && SERVER_LAND_PLOTS[id]))
    )
  );

  return {
    success: true,
    gridState: parsedGrid,
    tikolones: finalTikolones,
    userXp: finalXp,
    visitors: beach.visitors,
    lifetimeVisitors: beach.lifetimeVisitors,
    offlineReward,
    completedMissionIds,
    unlockedPlots,
    alerts: {
      newTikolonesFromXp: newTikolones,
      dailyXp: dailyXpAwarded
    },
    name: beach.name || ""
  };
}

export async function claimBeachOfflineReward(
  requestedTikolones: number,
  requestedVisitors: number,
  localUsername?: string
) {
  const dbUser = await ensureDbUser(localUsername);
  if (!dbUser) return { success: false };

  const beach = await prisma.beach.findUnique({ where: { userId: dbUser.id } });
  if (!beach) return { success: false };

  // Revalidar desde el servidor para evitar doble cobro al refrescar
  const serverCalc = computeOfflineReward(beach.gridState, beach.visitors, beach.lastUpdated);
  if (!serverCalc) {
    return { success: false, alreadyClaimed: true };
  }

  const tikGain = Math.min(serverCalc.tikolones, Math.max(0, Math.floor(requestedTikolones)));
  const visGain = Math.min(serverCalc.visitors, Math.max(0, Math.floor(requestedVisitors)));

  const newLifetimeVisitors = beach.lifetimeVisitors + visGain;
  const newCurrentVisitors = beach.visitors + visGain;

  const oldChunks = Math.floor(beach.lifetimeVisitors / 50);
  const newChunks = Math.floor(newLifetimeVisitors / 50);
  const baseVisitorXp = Math.max(0, newChunks - oldChunks) * 10;

  let milestoneBonus = 0;
  let milestoneName = "";
  if (beach.lifetimeVisitors < 10 && newLifetimeVisitors >= 10) {
    milestoneBonus += 25;
    milestoneName = "¡Primeros 10 Visitantes!";
  } else if (beach.lifetimeVisitors < 25 && newLifetimeVisitors >= 25) {
    milestoneBonus += 50;
    milestoneName = "¡25 Visitantes Conquistados!";
  } else if (beach.lifetimeVisitors < 50 && newLifetimeVisitors >= 50) {
    milestoneBonus += 100;
    milestoneName = "¡Alcalde Playero (50 Visitantes)!";
  } else if (beach.lifetimeVisitors < 100 && newLifetimeVisitors >= 100) {
    milestoneBonus += 200;
    milestoneName = "¡Paraíso Tropical (100 Visitantes)!";
  }

  const totalXpAwarded = baseVisitorXp + milestoneBonus;
  const newXp = dbUser.xp + totalXpAwarded;
  const newLevel = Math.floor(newXp / 100) + 1;
  const newTikolones = dbUser.tikolones + tikGain;

  await prisma.$transaction(async (tx) => {
    await tx.beach.update({
      where: { id: beach.id },
      data: {
        visitors: newCurrentVisitors,
        lifetimeVisitors: newLifetimeVisitors,
        lastUpdated: new Date()
      }
    });
    await tx.user.update({
      where: { id: dbUser.id },
      data: {
        tikolones: newTikolones,
        xp: newXp,
        level: newLevel
      }
    });
    if (totalXpAwarded > 0) {
      await tx.userActionLog.create({
        data: {
          userId: dbUser.id,
          actionType: milestoneBonus > 0 ? 'BEACH_MILESTONE_UNLOCKED' : 'BEACH_VISITOR_MILESTONE',
          targetId: 'playa_tikolones',
          xpAwarded: totalXpAwarded
        }
      });
    }
  });

  return {
    success: true,
    tikolonesAwarded: tikGain,
    visitorsAwarded: visGain,
    newTikolones,
    newVisitors: newCurrentVisitors,
    xpAwarded: totalXpAwarded,
    milestoneName,
    newTotalXp: newXp,
    newLevel
  };
}

const VALID_EXPRESS_MISSIONS: Record<string, { tik: number; xp: number }> = {
  m_first_build: { tik: 200, xp: 15 },
  m_first_food:  { tik: 250, xp: 20 },
  m_clean_3:     { tik: 200, xp: 25 },
  m_tips_3:      { tik: 250, xp: 25 },
  m_blue_flag_1: { tik: 400, xp: 40 },
  m_vis_25:      { tik: 600, xp: 60 },
  m_lodging:     { tik: 800, xp: 80 },
};

const SERVER_LAND_PLOTS: Record<string, { cost: number; xpBonus: number; requiresPlot?: string; requiresBlueFlag?: number }> = {
  east_1:  { cost: 2500,  xpBonus: 50 },
  west_1:  { cost: 5000,  xpBonus: 60 },
  north_1: { cost: 8500,  xpBonus: 80 },
  east_2:  { cost: 15000, xpBonus: 120, requiresPlot: 'east_1', requiresBlueFlag: 2 },
};

export async function claimBeachMissionReward(missionId: string, localUsername?: string) {
  const reward = VALID_EXPRESS_MISSIONS[missionId];
  if (!reward) return { success: false, error: 'Misión no válida' };

  const dbUser = await ensureDbUser(localUsername);
  if (!dbUser) return { success: false, error: 'Usuario no autenticado' };

  const existing = await prisma.userActionLog.findFirst({
    where: {
      userId: dbUser.id,
      actionType: 'BEACH_MISSION_COMPLETE',
      targetId: missionId
    }
  });

  if (existing) {
    return { success: false, alreadyClaimed: true };
  }

  const newXp = dbUser.xp + reward.xp;
  const newLevel = Math.floor(newXp / 100) + 1;
  const newTikolones = dbUser.tikolones + reward.tik;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: dbUser.id },
      data: {
        tikolones: newTikolones,
        xp: newXp,
        level: newLevel
      }
    });
    await tx.userActionLog.create({
      data: {
        userId: dbUser.id,
        actionType: 'BEACH_MISSION_COMPLETE',
        targetId: missionId,
        xpAwarded: reward.xp
      }
    });
  });

  return {
    success: true,
    missionId,
    tikolonesAwarded: reward.tik,
    xpAwarded: reward.xp,
    newTikolones,
    newTotalXp: newXp,
    newLevel
  };
}

export async function purchaseBeachLand(plotId: string, localUsername?: string) {
  const plot = SERVER_LAND_PLOTS[plotId];
  if (!plot) return { success: false, error: 'Lote de terreno no válido.' };

  const dbUser = await ensureDbUser(localUsername);
  if (!dbUser) return { success: false, error: 'Usuario no autenticado.' };

  const beach = await prisma.beach.findUnique({ where: { userId: dbUser.id } });
  if (!beach) return { success: false, error: 'Playa no encontrada.' };

  const existingLogs = await prisma.userActionLog.findMany({
    where: {
      userId: dbUser.id,
      actionType: 'BEACH_LAND_UNLOCK'
    },
    select: { targetId: true }
  });
  const ownedSet = new Set(existingLogs.map(l => l.targetId));

  if (ownedSet.has(plotId)) {
    return { success: false, alreadyOwned: true, unlockedPlots: Array.from(ownedSet) };
  }

  if (plot.requiresPlot && !ownedSet.has(plot.requiresPlot)) {
    return { success: false, error: 'Primero debés desbloquear el lote costero anterior.' };
  }

  if (plot.requiresBlueFlag) {
    let items: any[] = [];
    try {
      items = Array.isArray(beach.gridState) ? beach.gridState : (typeof beach.gridState === 'string' ? JSON.parse(beach.gridState) : []);
    } catch {
      items = [];
    }
    let att = 0, pol = 0, ecoCount = 0;
    for (const it of items) {
      const b = SERVER_BUILDING_STATS[it?.type];
      if (!b) continue;
      att += b.attract;
      pol += b.pol;
      if (b.cat === 'eco') ecoCount += 1;
    }
    const stars = computeBlueFlagStarsServer(att, Math.max(0, pol), ecoCount, beach.visitors);
    if (stars < plot.requiresBlueFlag) {
      return { success: false, error: `Necesitás Bandera Azul ${plot.requiresBlueFlag}★ para desbloquear este lote.` };
    }
  }

  if (dbUser.tikolones < plot.cost) {
    return { success: false, error: 'No tenés suficientes Tikolones todavía.' };
  }

  const newTikolones = dbUser.tikolones - plot.cost;
  const newXp = dbUser.xp + plot.xpBonus;
  const newLevel = Math.floor(newXp / 100) + 1;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: dbUser.id },
      data: {
        tikolones: newTikolones,
        xp: newXp,
        level: newLevel
      }
    });
    await tx.userActionLog.create({
      data: {
        userId: dbUser.id,
        actionType: 'BEACH_LAND_UNLOCK',
        targetId: plotId,
        xpAwarded: plot.xpBonus
      }
    });
  });

  ownedSet.add(plotId);

  return {
    success: true,
    plotId,
    newTikolones,
    xpAwarded: plot.xpBonus,
    newTotalXp: newXp,
    newLevel,
    unlockedPlots: Array.from(ownedSet),
  };
}

export async function saveBeachName(name: string, localUsername?: string) {
  const dbUser = await ensureDbUser(localUsername);
  if (!dbUser) return { success: false };
  await prisma.beach.update({ where: { userId: dbUser.id }, data: { name } });
  return { success: true };
}

export async function saveBeachState(
  gridState: any, 
  currentTikolones: number, 
  currentVisitors: number,
  lifetimeVisitorsDelta: number,
  localUsername?: string
) {
  const dbUser = await ensureDbUser(localUsername);
  if (!dbUser) return { success: false };

  const beach = await prisma.beach.findUnique({ where: { userId: dbUser.id } });
  if (!beach) return { success: false };

  const newLifetimeVisitors = beach.lifetimeVisitors + lifetimeVisitorsDelta;
  const newCurrentVisitors = currentVisitors;

  // --- REGLA: Cada 50 visitantes = 10 XP ---
  const oldChunks = Math.floor(beach.lifetimeVisitors / 50);
  const newChunks = Math.floor(newLifetimeVisitors / 50);
  const chunksEarned = newChunks - oldChunks;

  let baseVisitorXp = chunksEarned * 10;

  // --- REGLA ENFOQUE 3: Hitos Especiales de Progreso de Visitantes ---
  let milestoneBonus = 0;
  let milestoneName = "";

  if (beach.lifetimeVisitors < 10 && newLifetimeVisitors >= 10) {
    milestoneBonus += 25;
    milestoneName = "¡Primeros 10 Visitantes!";
  } else if (beach.lifetimeVisitors < 25 && newLifetimeVisitors >= 25) {
    milestoneBonus += 50;
    milestoneName = "¡25 Visitantes Conquistados!";
  } else if (beach.lifetimeVisitors < 50 && newLifetimeVisitors >= 50) {
    milestoneBonus += 100;
    milestoneName = "¡Alcalde Playero (50 Visitantes)!";
  } else if (beach.lifetimeVisitors < 100 && newLifetimeVisitors >= 100) {
    milestoneBonus += 200;
    milestoneName = "¡Paraíso Tropical (100 Visitantes)!";
  }

  let totalXpAwarded = baseVisitorXp + milestoneBonus;
  let newXp = dbUser.xp + totalXpAwarded;
  let newLevel = Math.floor(newXp / 100) + 1;

  await prisma.$transaction(async (tx) => {
    await tx.beach.update({
      where: { id: beach.id },
      data: {
        gridState: gridState,
        visitors: newCurrentVisitors,
        lifetimeVisitors: newLifetimeVisitors,
        lastUpdated: new Date()
      }
    });
    
    await tx.user.update({
      where: { id: dbUser.id },
      data: {
        tikolones: currentTikolones,
        xp: newXp,
        level: newLevel
      }
    });

    if (totalXpAwarded > 0) {
      await tx.userActionLog.create({
        data: {
          userId: dbUser.id,
          actionType: milestoneBonus > 0 ? 'BEACH_MILESTONE_UNLOCKED' : 'BEACH_VISITOR_MILESTONE',
          targetId: 'playa_tikolones',
          xpAwarded: totalXpAwarded
        }
      });
    }
  });

  return { 
    success: true, 
    xpAwarded: totalXpAwarded, 
    milestoneBonus, 
    milestoneName, 
    newTotalXp: newXp, 
    newLevel 
  };
}

