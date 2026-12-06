import webpush from 'web-push';
import prisma from './prisma';

const DEFAULT_VAPID_PUBLIC_KEY = 'BGkm1u0NLuvbr-A952op62SgBgBdHWOIP1EdWLAyCW7x6UFBFCjdWy-umnaMt1ipxSiXd9OCAsYfmO453DG1lAs';
const DEFAULT_VAPID_PRIVATE_KEY = 's71kbvKI87wCgrKm9XPCdqkuOYerZcJt3I4gYadPAW0';
const DEFAULT_VAPID_SUBJECT = 'mailto:contacto@colectikos.com';

export function getVapidKeys() {
  return {
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || DEFAULT_VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY || DEFAULT_VAPID_PRIVATE_KEY,
    subject: process.env.VAPID_SUBJECT || DEFAULT_VAPID_SUBJECT,
  };
}

let isVapidInitialized = false;
function ensureVapid() {
  if (isVapidInitialized) return;
  const { publicKey, privateKey, subject } = getVapidKeys();
  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    isVapidInitialized = true;
  } catch (error) {
    console.warn('Advertencia configurando VAPID en webpush:', error);
  }
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  titleEn?: string;
  bodyEn?: string;
  icon?: string;
  badge?: string;
  url?: string;
  urlEn?: string;
  tag?: string;
}

/**
 * Envía una notificación push a una suscripción específica.
 * Si la suscripción expiró o fue desinstalada (410/404), la elimina automáticamente de la BD.
 */
export async function sendPushToSubscription(
  sub: { id?: string; endpoint: string; p256dh: string; auth: string },
  payload: PushNotificationPayload
) {
  ensureVapid();

  const pushSubscription = {
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.p256dh,
      auth: sub.auth,
    },
  };

  const notificationString = JSON.stringify({
    title: payload.title || 'Colectikos',
    body: payload.body || '¡Tenés novedades en tu aventura!',
    icon: payload.icon || '/icon-192x192.png',
    badge: payload.badge || '/icon-192x192.png',
    data: {
      url: payload.url || '/',
      tag: payload.tag || 'general',
    },
  });

  try {
    await webpush.sendNotification(pushSubscription, notificationString);
    return { success: true };
  } catch (err: any) {
    console.warn(`Error enviando notificación push a ${sub.endpoint.slice(0, 30)}...:`, err.statusCode || err.message);

    // 404 o 410 indica que el usuario desinstaló la app o revocó el permiso
    if (err.statusCode === 404 || err.statusCode === 410) {
      if (sub.id) {
        try {
          await prisma.pushSubscription.delete({ where: { id: sub.id } });
          console.log(`Suscripción expirada eliminada de BD: ${sub.id}`);
        } catch {}
      } else {
        try {
          await prisma.pushSubscription.deleteMany({ where: { endpoint: sub.endpoint } });
        } catch {}
      }
    }
    return { 
      success: false, 
      error: err.message ? String(err.message) : 'Error enviando push', 
      statusCode: err.statusCode 
    };
  }
}

/**
 * Envía una notificación push a todos los dispositivos registrados de un usuario.
 */
export async function sendPushToUser(
  userId: string,
  payload: PushNotificationPayload
) {
  try {
    if (!prisma.pushSubscription) {
      return { success: false, sentCount: 0, error: 'Tabla de suscripciones no disponible en el cliente de base de datos' };
    }

    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userId },
    });

    if (!subscriptions || subscriptions.length === 0) {
      return { success: false, sentCount: 0, reason: 'Usuario sin suscripciones push activas en este navegador' };
    }

    const results = await Promise.all(
      subscriptions.map((sub) => {
        let finalPayload = payload;
        const isEn = sub.userAgent?.includes('lang:en');
        if (isEn && payload.titleEn && payload.bodyEn) {
          finalPayload = {
            ...payload,
            title: payload.titleEn,
            body: payload.bodyEn,
            url: payload.urlEn || payload.url?.replace('/es/', '/en/'),
          };
        }
        return sendPushToSubscription(sub, finalPayload);
      })
    );

    const successCount = results.filter((r) => r.success).length;
    
    if (successCount === 0 && results.length > 0) {
      const firstError = results.find(r => r.error)?.error || 'Fallo al entregar la notificación al dispositivo';
      return { success: false, sentCount: 0, error: firstError, total: subscriptions.length };
    }

    return { success: true, sentCount: successCount, total: subscriptions.length };
  } catch (error: any) {
    console.error('Error enviando push a usuario:', error);
    return { 
      success: false, 
      sentCount: 0,
      error: error?.message ? String(error.message) : 'Error inesperado enviando push' 
    };
  }
}

/**
 * Fase 4: Envía notificación social en vivo cuando otro explorador le da corazón ❤️
 * a una reseña o consejo en el Muro de Exploradores.
 */
export async function sendReviewLikeNotification(
  authorUserId: string,
  likerName?: string,
  placeName?: string,
  placeNameEn?: string
) {
  try {
    const displayName = likerName ? likerName.trim() : null;
    const resolvedPlaceEs = placeName ? ` sobre ${placeName}` : '';
    const resolvedPlaceEn = (placeNameEn || placeName) ? ` on ${placeNameEn || placeName}` : '';

    const payload: PushNotificationPayload = {
      title: '❤️ ¡Nuevo corazón en el Muro!',
      body: displayName 
        ? `A ${displayName} le gustó tu consejo${resolvedPlaceEs}.`
        : `A un explorador le gustó tu consejo${resolvedPlaceEs}.`,
      titleEn: '❤️ New heart on the Wall!',
      bodyEn: displayName
        ? `${displayName} liked your recommendation${resolvedPlaceEn}.`
        : `An explorer liked your travel recommendation${resolvedPlaceEn}.`,
      url: '/es/community/muro',
      urlEn: '/en/community/muro',
      tag: 'community-like',
    };

    return await sendPushToUser(authorUserId, payload);
  } catch (error) {
    console.warn('Error enviando notificación de corazón en el muro:', error);
    return { success: false };
  }
}

/**
 * Envía una notificación push amistosa, tica y gender-free cuando la fotografía
 * de una persona es aprobada y publicada en el Álbum de Comunidad.
 */
export async function sendCommunityPhotoApprovedNotification(
  authorUserId: string,
  placeNameEs: string,
  placeNameEn?: string | null,
  lugarId?: string
) {
  try {
    const cleanEs = placeNameEs.trim();
    const cleanEn = (placeNameEn || placeNameEs).trim();
    const anchor = lugarId ? `#lugar-${lugarId}` : '';

    const payload: PushNotificationPayload = {
      title: '📸 ¡Tu foto ya es postal oficial!',
      body: `¡Pura vida! Tu foto de ${cleanEs} fue aprobada y ya brilla en el Álbum de Comunidad. ¡Entrá a presumirla!`,
      titleEn: '📸 Your photo is now an official postcard!',
      bodyEn: `Pura vida! Your photo of ${cleanEn} was approved and is live in the Community Album. Come check it out!`,
      url: `/es?album=photos${anchor}`,
      urlEn: `/en?album=photos${anchor}`,
      tag: `community-photo-approved-${lugarId || Date.now()}`,
    };

    return await sendPushToUser(authorUserId, payload);
  } catch (error) {
    console.warn('Error enviando push de foto aprobada en Álbum de Comunidad:', error);
    return { success: false };
  }
}

/**
 * Envía el recordatorio diario de Mini-Juegos en Comunidad a todos los suscriptores,
 * adaptando el idioma (español o inglés) de manera concisa para evitar que se corte en pantalla.
 */
export async function sendDailyCommunityGamesReminder() {
  try {
    if (!prisma.pushSubscription) {
      return { success: false, sentCount: 0, error: 'Tabla de suscripciones no disponible' };
    }

    const subscriptions = await prisma.pushSubscription.findMany();
    if (!subscriptions || subscriptions.length === 0) {
      return { success: true, sentCount: 0, total: 0 };
    }

    const results = await Promise.all(
      subscriptions.map((sub) => {
        const isEn = sub.userAgent?.includes('lang:en');
        const payload: PushNotificationPayload = isEn
          ? {
              title: '🎮 Community Mini-Games',
              body: 'Earn more XPs today in Community mini-games!',
              url: '/en/community',
              tag: 'daily-community-games',
            }
          : {
              title: '🎮 Mini-Juegos en Comunidad',
              body: '¡Entrá a ganar más XPs en los mini-juegos de Comunidad!',
              url: '/es/community',
              tag: 'daily-community-games',
            };
        return sendPushToSubscription(sub, payload);
      })
    );

    const successCount = results.filter((r) => r.success).length;
    return { success: true, sentCount: successCount, total: subscriptions.length };
  } catch (error: any) {
    console.error('Error enviando recordatorio matutino de mini-juegos:', error);
    return { success: false, error: error?.message ? String(error.message) : 'Error inesperado' };
  }
}

/**
 * Envía una notificación push a TODOS los dispositivos registrados activos en la plataforma.
 */
export async function sendPushToAllSubscribers(payload: PushNotificationPayload) {
  try {
    if (!prisma.pushSubscription) {
      return { success: false, sentCount: 0, error: 'Tabla de suscripciones no disponible' };
    }

    const subscriptions = await prisma.pushSubscription.findMany();
    if (!subscriptions || subscriptions.length === 0) {
      return { success: true, sentCount: 0, total: 0 };
    }

    const results = await Promise.all(
      subscriptions.map((sub) => sendPushToSubscription(sub, payload))
    );

    const successCount = results.filter((r) => r.success).length;
    return { success: true, sentCount: successCount, total: subscriptions.length };
  } catch (error: any) {
    console.error('Error enviando push masivo:', error);
    return { success: false, error: error?.message ? String(error.message) : 'Error inesperado' };
  }
}

/**
 * Envía un recordatorio de racha inteligente (7:00 PM CR) ÚNICAMENTE a los exploradores
 * que tengan racha activa y que NO hayan ingresado hoy (bilingüe y conciso).
 */
export async function sendStreakReminderToAtRiskUsers() {
  try {
    if (!prisma.user || !prisma.pushSubscription) {
      return { success: false, contactedCount: 0, error: 'Modelos no disponibles' };
    }

    const todayCR = new Date();
    const users = await prisma.user.findMany({
      where: {
        currentStreak: { gt: 0 },
        pushSubscriptions: { some: {} },
      },
      include: {
        pushSubscriptions: true,
      },
    });

    let contactedCount = 0;

    for (const user of users) {
      // Si el usuario ya inició sesión hoy en horario de CR, su racha está segura
      if (user.lastLoginDate) {
        const lastLogin = new Date(user.lastLoginDate);
        const crToday = new Date(todayCR.getTime() - 6 * 60 * 60 * 1000);
        const crLogin = new Date(lastLogin.getTime() - 6 * 60 * 60 * 1000);
        const isSameDay = 
          crToday.getUTCFullYear() === crLogin.getUTCFullYear() &&
          crToday.getUTCMonth() === crLogin.getUTCMonth() &&
          crToday.getUTCDate() === crLogin.getUTCDate();
        
        if (isSameDay) continue;
      }

      const streakDays = user.currentStreak;
      await Promise.all(
        user.pushSubscriptions.map((sub) => {
          const isEn = sub.userAgent?.includes('lang:en');
          const payload: PushNotificationPayload = isEn
            ? {
                title: '🔥 Explorer Streak',
                body: streakDays > 1
                  ? `You have a ${streakDays}-day streak! Visit Colectikos before midnight to keep it.`
                  : `Keep your explorer streak safe! Visit Colectikos before midnight.`,
                url: '/en/',
                tag: 'streak-protection',
              }
            : {
                title: '🔥 Racha de Explorador',
                body: streakDays > 1
                  ? `Llevás ${streakDays} días de racha. ¡Entrá a Colectikos hoy y protegé tu racha activa!`
                  : `¡Entrá a Colectikos hoy y protegé tu racha activa!`,
                url: '/es/',
                tag: 'streak-protection',
              };
          return sendPushToSubscription(sub, payload);
        })
      );
      contactedCount++;
    }

    return { success: true, contactedCount, evaluatedCandidates: users.length };
  } catch (error: any) {
    console.error('Error enviando recordatorios de racha:', error);
    return { success: false, error: error?.message ? String(error.message) : 'Error inesperado' };
  }
}

