"use server";

import prisma from '../lib/prisma';
import { Prisma } from '@prisma/client';
import { getCRDate, getCRStartOfMonthUTC } from '../lib/dateUtils';
import { getBatchPublicCosmetics } from './pulpe';
import { PublicCosmetics } from '../data/pulpeCatalog';

export type UserRankingEntry = {
  id: string;
  username: string;
  avatarUrl: string | null;
  level: number;
  currentStreak: number;
  score: number; // XP or count of postales
  rank?: number;
  isFounder?: boolean;
  provincia?: string | null;
  gapToAhead?: number;
  cosmetics?: PublicCosmetics;
};

async function withPublicCosmetics(
  top10: UserRankingEntry[],
  currentUserRank: UserRankingEntry | null,
  periodName: { es: string; en: string }
) {
  try {
    const ids = [...top10.map((u) => u.id), ...(currentUserRank ? [currentUserRank.id] : [])];
    const map = await getBatchPublicCosmetics(ids);
    for (const u of top10) {
      if (map[u.id]) u.cosmetics = map[u.id];
    }
    if (currentUserRank && map[currentUserRank.id]) {
      currentUserRank.cosmetics = map[currentUserRank.id];
    }
  } catch (e) {
    console.warn('No se pudieron adjuntar cosméticos públicos en ranking:', e);
  }
  return { top10, currentUserRank, periodName };
}

const FOUNDER_CUTOFF = new Date('2026-12-01T00:00:00Z');

function checkIsFounder(createdAt?: Date | string | null): boolean {
  if (!createdAt) return false;
  return new Date(createdAt) < FOUNDER_CUTOFF;
}

function getEffectiveCurrentStreak(currentStreak: number, lastLoginDate?: Date | string | null): number {
  if (!currentStreak || currentStreak <= 0) return 0;
  if (!lastLoginDate) return 0;
  const now = new Date();
  const todayCR = getCRDate(now).toISOString().split('T')[0];
  const yesterdayCR = getCRDate(new Date(now.getTime() - 24 * 60 * 60 * 1000)).toISOString().split('T')[0];
  const lastCR = getCRDate(new Date(lastLoginDate)).toISOString().split('T')[0];
  return lastCR === todayCR || lastCR === yesterdayCR ? currentStreak : 0;
}

function getCurrentCRPeriodName(): { es: string; en: string } {
  const monthsEs = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const monthsEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const crDate = getCRDate();
  return {
    es: `${monthsEs[crDate.getUTCMonth()]} ${crDate.getUTCFullYear()}`,
    en: `${monthsEn[crDate.getUTCMonth()]} ${crDate.getUTCFullYear()}`
  };
}

export async function getGlobalXPRanking(
  currentUserId?: string,
  timeframe: 'month' | 'all' = 'month',
  provincia?: string
): Promise<{ 
  top10: UserRankingEntry[], 
  currentUserRank: UserRankingEntry | null,
  periodName: { es: string; en: string }
}> {
  const periodName = getCurrentCRPeriodName();

  if (timeframe === 'month') {
    const startOfMonth = getCRStartOfMonthUTC();
    const conditions: Prisma.Sql[] = [Prisma.sql`1=1`];
    if (provincia && provincia !== 'Todas') {
      conditions.push(Prisma.sql`u."provinciaResidencia" = ${provincia}`);
    }
    const userWhereClause = Prisma.join(conditions, ' AND ');

    const topUsers = await prisma.$queryRaw<any[]>`
      SELECT 
        u.id, 
        u.username, 
        u."avatarUrl", 
        u.level, 
        u."currentStreak", 
        u."lastLoginDate",
        u."provinciaResidencia" as provincia,
        u."createdAt",
        COALESCE(SUM(l."xpAwarded"), 0)::int as score
      FROM "User" u
      JOIN "UserActionLog" l ON u.id = l."userId" AND l."createdAt" >= ${startOfMonth}
      WHERE ${userWhereClause}
      GROUP BY u.id
      ORDER BY score DESC, u.xp DESC
      LIMIT 10
    `;

    const top10: UserRankingEntry[] = topUsers.map((u, i) => ({
      id: u.id,
      username: u.username,
      avatarUrl: u.avatarUrl,
      level: u.level,
      currentStreak: getEffectiveCurrentStreak(u.currentStreak, u.lastLoginDate),
      score: Number(u.score),
      rank: i + 1,
      isFounder: checkIsFounder(u.createdAt)
    }));

    let currentUserRank: UserRankingEntry | null = null;
    if (currentUserId) {
      const user = await prisma.user.findUnique({ where: { id: currentUserId } });
      if (user) {
        const matchesProvince = !provincia || provincia === 'Todas' || user.provinciaResidencia === provincia;

        if (!matchesProvince) {
          currentUserRank = {
            id: user.id,
            username: user.username,
            avatarUrl: user.avatarUrl,
            level: user.level,
            currentStreak: user.currentStreak,
            score: 0,
            rank: 0,
            isFounder: checkIsFounder(user.createdAt),
            provincia: user.provinciaResidencia
          };
        } else {
          const myScoreRes = await prisma.$queryRaw<any[]>`
            SELECT COALESCE(SUM("xpAwarded"), 0)::int as score
            FROM "UserActionLog"
            WHERE "userId" = ${currentUserId} AND "createdAt" >= ${startOfMonth}
          `;
          const myScore = myScoreRes.length > 0 ? Number(myScoreRes[0].score) : 0;

          if (myScore > 0) {
            const usersAheadRes = await prisma.$queryRaw<any[]>`
              WITH monthly_scores AS (
                SELECT u.id, u.xp, COALESCE(SUM(l."xpAwarded"), 0)::int as score
                FROM "User" u
                JOIN "UserActionLog" l ON u.id = l."userId" AND l."createdAt" >= ${startOfMonth}
                WHERE ${userWhereClause}
                GROUP BY u.id, u.xp
              )
              SELECT COUNT(*)::int as ahead
              FROM monthly_scores
              WHERE score > ${myScore} OR (score = ${myScore} AND xp > ${user.xp})
            `;
            const ahead = usersAheadRes.length > 0 ? Number(usersAheadRes[0].ahead) : 0;

            currentUserRank = {
              id: user.id,
              username: user.username,
              avatarUrl: user.avatarUrl,
              level: user.level,
              currentStreak: user.currentStreak,
              score: myScore,
              rank: ahead + 1,
              isFounder: checkIsFounder(user.createdAt),
              provincia: user.provinciaResidencia
            };
          } else {
            currentUserRank = {
              id: user.id,
              username: user.username,
              avatarUrl: user.avatarUrl,
              level: user.level,
              currentStreak: user.currentStreak,
              score: 0,
              rank: 0,
              isFounder: checkIsFounder(user.createdAt),
              provincia: user.provinciaResidencia
            };
          }
        }
      }
    }

    return await withPublicCosmetics(top10, currentUserRank, periodName);
  }

  // Timeframe: 'all' (Histórico Global)
  const userWhere: any = {};
  if (provincia && provincia !== 'Todas') {
    userWhere.provinciaResidencia = provincia;
  }

  const topUsers = await prisma.user.findMany({
    where: userWhere,
    orderBy: { xp: 'desc' },
    take: 10,
    select: { id: true, username: true, avatarUrl: true, level: true, currentStreak: true, lastLoginDate: true, xp: true, createdAt: true, provinciaResidencia: true }
  });

  const top10: UserRankingEntry[] = topUsers.map((u, i) => ({
    id: u.id,
    username: u.username,
    avatarUrl: u.avatarUrl,
    level: u.level,
    currentStreak: getEffectiveCurrentStreak(u.currentStreak, u.lastLoginDate),
    score: u.xp,
    rank: i + 1,
    isFounder: checkIsFounder(u.createdAt)
  }));

  let currentUserRank: UserRankingEntry | null = null;
  if (currentUserId) {
    const user = await prisma.user.findUnique({ where: { id: currentUserId } });
    if (user) {
      const matchesProvince = !provincia || provincia === 'Todas' || user.provinciaResidencia === provincia;
      if (!matchesProvince) {
        currentUserRank = {
          id: user.id,
          username: user.username,
          avatarUrl: user.avatarUrl,
          level: user.level,
          currentStreak: user.currentStreak,
          score: user.xp,
          rank: 0,
          isFounder: checkIsFounder(user.createdAt),
          provincia: user.provinciaResidencia
        };
      } else {
        const usersAhead = await prisma.user.count({
          where: {
            ...userWhere,
            xp: { gt: user.xp }
          }
        });
        currentUserRank = {
          id: user.id,
          username: user.username,
          avatarUrl: user.avatarUrl,
          level: user.level,
          currentStreak: user.currentStreak,
          score: user.xp,
          rank: usersAhead + 1,
          isFounder: checkIsFounder(user.createdAt),
          provincia: user.provinciaResidencia
        };
      }
    }
  }

  return await withPublicCosmetics(top10, currentUserRank, periodName);
}

export async function getPostalesRanking(
  currentUserId?: string, 
  province?: string, 
  category?: string,
  timeframe: 'month' | 'all' = 'month'
): Promise<{
  top10: UserRankingEntry[],
  currentUserRank: UserRankingEntry | null,
  periodName: { es: string; en: string }
}> {
  const periodName = getCurrentCRPeriodName();
  const conditions: Prisma.Sql[] = [Prisma.sql`p.completado = true`];

  if (timeframe === 'month') {
    const startOfMonth = getCRStartOfMonthUTC();
    conditions.push(Prisma.sql`(
      p."fechaCompletado" >= ${startOfMonth}
      OR EXISTS (
        SELECT 1
        FROM "UserActionLog" al
        WHERE al."userId" = p."userId"
          AND al."actionType" = 'UNLOCK_POSTCARD'
          AND al."targetId" = p."lugarId"
          AND al."createdAt" >= ${startOfMonth}
      )
    )`);
  }
  
  if (province && province !== 'Todas') {
    conditions.push(Prisma.sql`l."ubicacion" ILIKE ${'%' + province + '%'}`);
  }
  if (category && category !== 'Todas') {
    conditions.push(Prisma.sql`l."categoria"::text = ${category}`);
  }

  const whereClause = Prisma.join(conditions, ' AND ');

  const topUsers = await prisma.$queryRaw<any[]>`
    SELECT u.id, u.username, u."avatarUrl", u.level, u."currentStreak", u."lastLoginDate", u."provinciaResidencia" as provincia, u."createdAt", COUNT(p.id)::int as score
    FROM "User" u
    JOIN "UserProgress" p ON u.id = p."userId"
    JOIN "Lugar" l ON p."lugarId" = l.id
    WHERE ${whereClause}
    GROUP BY u.id
    ORDER BY score DESC, u.xp DESC
    LIMIT 10
  `;

  const top10: UserRankingEntry[] = topUsers.map((u, i) => ({
    id: u.id,
    username: u.username,
    avatarUrl: u.avatarUrl,
    level: u.level,
    currentStreak: getEffectiveCurrentStreak(u.currentStreak, u.lastLoginDate),
    score: Number(u.score),
    rank: i + 1,
    isFounder: checkIsFounder(u.createdAt)
  }));

  let currentUserRank: UserRankingEntry | null = null;
  if (currentUserId) {
    const userScoreRes = await prisma.$queryRaw<any[]>`
      SELECT COUNT(p.id)::int as score
      FROM "UserProgress" p
      JOIN "Lugar" l ON p."lugarId" = l.id
      WHERE p."userId" = ${currentUserId} AND ${whereClause}
    `;
    const userScore = userScoreRes.length > 0 ? Number(userScoreRes[0].score) : 0;

    const user = await prisma.user.findUnique({ where: { id: currentUserId } });
    
    if (user && userScore > 0) {
      const usersAheadRes = await prisma.$queryRaw<any[]>`
        WITH user_scores AS (
          SELECT u.id, u.xp, COUNT(p.id)::int as score
          FROM "User" u
          JOIN "UserProgress" p ON u.id = p."userId"
          JOIN "Lugar" l ON p."lugarId" = l.id
          WHERE ${whereClause}
          GROUP BY u.id, u.xp
        )
        SELECT COUNT(*)::int as ahead
        FROM user_scores
        WHERE score > ${userScore} OR (score = ${userScore} AND xp > ${user.xp})
      `;
      const usersAhead = usersAheadRes.length > 0 ? Number(usersAheadRes[0].ahead) : 0;

      currentUserRank = {
        id: user.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        level: user.level,
        currentStreak: user.currentStreak,
        score: userScore,
        rank: usersAhead + 1,
        isFounder: checkIsFounder(user.createdAt),
        provincia: user.provinciaResidencia
      };
    } else if (user) {
      currentUserRank = {
        id: user.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        level: user.level,
        currentStreak: user.currentStreak,
        score: 0,
        rank: 0,
        isFounder: checkIsFounder(user.createdAt),
        provincia: user.provinciaResidencia
      };
    }
  }

  return await withPublicCosmetics(top10, currentUserRank, periodName);
}

export async function getStreakRanking(
  currentUserId?: string,
  provincia?: string,
  timeframe: 'month' | 'all' = 'month'
): Promise<{
  top10: UserRankingEntry[],
  currentUserRank: UserRankingEntry | null,
  periodName: { es: string; en: string }
}> {
  const periodName = getCurrentCRPeriodName();
  const conditions: Prisma.Sql[] = [Prisma.sql`1=1`];
  if (provincia && provincia !== 'Todas') {
    conditions.push(Prisma.sql`u."provinciaResidencia" = ${provincia}`);
  }
  const userWhereClause = Prisma.join(conditions, ' AND ');

  if (timeframe === 'month') {
    const startOfMonth = getCRStartOfMonthUTC();

    const topUsers = await prisma.$queryRaw<any[]>`
      WITH daily_activity AS (
        SELECT DISTINCT
          l."userId",
          ((l."createdAt" - interval '6 hours')::date) AS cr_day
        FROM "UserActionLog" l
        WHERE l."createdAt" >= ${startOfMonth}
      ),
      grouped AS (
        SELECT
          "userId",
          cr_day,
          (cr_day - (ROW_NUMBER() OVER (PARTITION BY "userId" ORDER BY cr_day))::int) AS grp
        FROM daily_activity
      ),
      streaks AS (
        SELECT "userId", grp, COUNT(*)::int AS run_len
        FROM grouped
        GROUP BY "userId", grp
      ),
      monthly_best_streak AS (
        SELECT "userId", MAX(run_len)::int AS score
        FROM streaks
        GROUP BY "userId"
      )
      SELECT
        u.id,
        u.username,
        u."avatarUrl",
        u.level,
        u."currentStreak",
        u."lastLoginDate",
        u."provinciaResidencia" as provincia,
        u."createdAt",
        m.score
      FROM "User" u
      JOIN monthly_best_streak m ON u.id = m."userId"
      WHERE ${userWhereClause}
      ORDER BY m.score DESC, u."currentStreak" DESC, u.xp DESC
      LIMIT 10
    `;

    const top10: UserRankingEntry[] = topUsers.map((u, i) => ({
      id: u.id,
      username: u.username,
      avatarUrl: u.avatarUrl,
      level: u.level,
      currentStreak: getEffectiveCurrentStreak(u.currentStreak, u.lastLoginDate),
      score: Number(u.score),
      rank: i + 1,
      isFounder: checkIsFounder(u.createdAt)
    }));

    let currentUserRank: UserRankingEntry | null = null;
    if (currentUserId) {
      const user = await prisma.user.findUnique({ where: { id: currentUserId } });
      if (user) {
        const matchesProvince = !provincia || provincia === 'Todas' || user.provinciaResidencia === provincia;
        if (!matchesProvince) {
          currentUserRank = {
            id: user.id,
            username: user.username,
            avatarUrl: user.avatarUrl,
            level: user.level,
            currentStreak: user.currentStreak,
            score: 0,
            rank: 0,
            isFounder: checkIsFounder(user.createdAt),
            provincia: user.provinciaResidencia
          };
        } else {
          const myStreakRes = await prisma.$queryRaw<any[]>`
            WITH daily_activity AS (
              SELECT DISTINCT
                ((l."createdAt" - interval '6 hours')::date) AS cr_day
              FROM "UserActionLog" l
              WHERE l."userId" = ${currentUserId}
                AND l."createdAt" >= ${startOfMonth}
            ),
            grouped AS (
              SELECT
                cr_day,
                (cr_day - (ROW_NUMBER() OVER (ORDER BY cr_day))::int) AS grp
              FROM daily_activity
            ),
            streaks AS (
              SELECT grp, COUNT(*)::int AS run_len
              FROM grouped
              GROUP BY grp
            )
            SELECT COALESCE(MAX(run_len), 0)::int AS score
            FROM streaks
          `;
          const myScore = myStreakRes.length > 0 ? Number(myStreakRes[0].score) : 0;

          if (myScore > 0) {
            const aheadRes = await prisma.$queryRaw<any[]>`
              WITH daily_activity AS (
                SELECT DISTINCT
                  l."userId",
                  ((l."createdAt" - interval '6 hours')::date) AS cr_day
                FROM "UserActionLog" l
                WHERE l."createdAt" >= ${startOfMonth}
              ),
              grouped AS (
                SELECT
                  "userId",
                  cr_day,
                  (cr_day - (ROW_NUMBER() OVER (PARTITION BY "userId" ORDER BY cr_day))::int) AS grp
                FROM daily_activity
              ),
              streaks AS (
                SELECT "userId", grp, COUNT(*)::int AS run_len
                FROM grouped
                GROUP BY "userId", grp
              ),
              monthly_best_streak AS (
                SELECT "userId", MAX(run_len)::int AS score
                FROM streaks
                GROUP BY "userId"
              )
              SELECT COUNT(*)::int AS ahead
              FROM "User" u
              JOIN monthly_best_streak m ON u.id = m."userId"
              WHERE ${userWhereClause}
                AND (
                  m.score > ${myScore}
                  OR (m.score = ${myScore} AND u."currentStreak" > ${user.currentStreak})
                  OR (m.score = ${myScore} AND u."currentStreak" = ${user.currentStreak} AND u.xp > ${user.xp})
                )
            `;
            const ahead = aheadRes.length > 0 ? Number(aheadRes[0].ahead) : 0;

            currentUserRank = {
              id: user.id,
              username: user.username,
              avatarUrl: user.avatarUrl,
              level: user.level,
              currentStreak: user.currentStreak,
              score: myScore,
              rank: ahead + 1,
              isFounder: checkIsFounder(user.createdAt),
              provincia: user.provinciaResidencia
            };
          } else {
            currentUserRank = {
              id: user.id,
              username: user.username,
              avatarUrl: user.avatarUrl,
              level: user.level,
              currentStreak: user.currentStreak,
              score: 0,
              rank: 0,
              isFounder: checkIsFounder(user.createdAt),
              provincia: user.provinciaResidencia
            };
          }
        }
      }
    }

    return await withPublicCosmetics(top10, currentUserRank, periodName);
  }

  // Timeframe: 'all' (Histórico Global — Récord de racha más larga de todos los tiempos)
  const topUsers = await prisma.$queryRaw<any[]>`
    SELECT
      u.id,
      u.username,
      u."avatarUrl",
      u.level,
      u."currentStreak",
      u."lastLoginDate",
      u."provinciaResidencia" as provincia,
      u."createdAt",
      GREATEST(u."longestStreak", u."currentStreak")::int as score
    FROM "User" u
    WHERE ${userWhereClause}
      AND GREATEST(u."longestStreak", u."currentStreak") > 0
    ORDER BY score DESC, u."currentStreak" DESC, u.xp DESC
    LIMIT 10
  `;

  const top10: UserRankingEntry[] = topUsers.map((u, i) => ({
    id: u.id,
    username: u.username,
    avatarUrl: u.avatarUrl,
    level: u.level,
    currentStreak: getEffectiveCurrentStreak(u.currentStreak, u.lastLoginDate),
    score: Number(u.score),
    rank: i + 1,
    isFounder: checkIsFounder(u.createdAt)
  }));

  let currentUserRank: UserRankingEntry | null = null;
  if (currentUserId) {
    const user = await prisma.user.findUnique({ where: { id: currentUserId } });
    if (user) {
      const myBestStreak = Math.max(user.longestStreak, user.currentStreak);
      const matchesProvince = !provincia || provincia === 'Todas' || user.provinciaResidencia === provincia;
      if (!matchesProvince || myBestStreak === 0) {
        currentUserRank = {
          id: user.id,
          username: user.username,
          avatarUrl: user.avatarUrl,
          level: user.level,
          currentStreak: user.currentStreak,
          score: matchesProvince ? myBestStreak : 0,
          rank: 0,
          isFounder: checkIsFounder(user.createdAt),
          provincia: user.provinciaResidencia
        };
      } else {
        const aheadRes = await prisma.$queryRaw<any[]>`
          SELECT COUNT(*)::int as ahead
          FROM "User" u
          WHERE ${userWhereClause}
            AND (
              GREATEST(u."longestStreak", u."currentStreak") > ${myBestStreak}
              OR (GREATEST(u."longestStreak", u."currentStreak") = ${myBestStreak} AND u."currentStreak" > ${user.currentStreak})
              OR (GREATEST(u."longestStreak", u."currentStreak") = ${myBestStreak} AND u."currentStreak" = ${user.currentStreak} AND u.xp > ${user.xp})
            )
        `;
        const usersAhead = aheadRes.length > 0 ? Number(aheadRes[0].ahead) : 0;
        currentUserRank = {
          id: user.id,
          username: user.username,
          avatarUrl: user.avatarUrl,
          level: user.level,
          currentStreak: user.currentStreak,
          score: myBestStreak,
          rank: usersAhead + 1,
          isFounder: checkIsFounder(user.createdAt),
          provincia: user.provinciaResidencia
        };
      }
    }
  }

  return await withPublicCosmetics(top10, currentUserRank, periodName);
}
