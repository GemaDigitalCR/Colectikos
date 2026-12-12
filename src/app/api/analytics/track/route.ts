import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";

let tableEnsured = false;

const BOT_UA_REGEX =
  /bot|crawl|spider|slurp|facebookexternalhit|meta-externalagent|googleother|adsbot|bingpreview|lighthouse|pagespeed|headlesschrome|playwright|puppeteer|phantomjs|uptimerobot|pingdom|betterstack|checkly|curl|wget|python-requests|axios|node-fetch|go-http-client|semrush|ahrefs|mj12bot|dotbot|yandex|baiduspider|duckduckbot|applebot|whatsapp|telegrambot|twitterbot|linkedinbot|slackbot|discordbot|prerender|screaming frog|gtmetrix/i;

const EXCLUDED_TRACK_PATHS = ["/login", "/sign-up", "/sso-callback"];

async function ensurePageViewTable() {
  if (tableEnsured) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "PageViewLog" (
        "id" TEXT PRIMARY KEY,
        "path" TEXT NOT NULL,
        "userId" TEXT,
        "referrer" TEXT,
        "device" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "PageViewLog_path_idx" ON "PageViewLog"("path");
      CREATE INDEX IF NOT EXISTS "PageViewLog_createdAt_idx" ON "PageViewLog"("createdAt");
    `);
    tableEnsured = true;
  } catch (e) {
    console.warn("Could not ensure PageViewLog table:", e);
  }
}

export async function POST(req: NextRequest) {
  try {
    // 1. Filtrar bots, crawlers, monitores de uptime y User-Agents vacíos antes de tocar la BD
    const ua = req.headers.get("user-agent") || "";
    if (!ua.trim() || BOT_UA_REGEX.test(ua)) {
      return NextResponse.json({ success: true, ignored: "bot" });
    }

    const body = await req.json().catch(() => ({}));
    const rawPath = typeof body.path === "string" ? body.path : "/";
    const referrer = typeof body.referrer === "string" ? body.referrer.slice(0, 300) : null;

    // 2. Normalizar la ruta eliminando el prefijo de idioma (/es o /en) para unificar métricas de pantalla
    const cleanPath = rawPath.replace(/^\/(es|en)(\/|$)/, "/") || "/";

    // 3. Ignorar pantallas de login/registro y panel de administración
    if (
      EXCLUDED_TRACK_PATHS.some((p) => cleanPath === p || cleanPath.startsWith(`${p}/`)) ||
      cleanPath === "/admin" ||
      cleanPath.startsWith("/admin/")
    ) {
      return NextResponse.json({ success: true, ignored: "excluded_path" });
    }

    await ensurePageViewTable();

    // 4. Detectar tipo de dispositivo desde el User-Agent
    let device = "Desktop";
    if (/tablet|ipad|playbook|silk/i.test(ua)) {
      device = "Tablet";
    } else if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) {
      device = "Mobile";
    }

    // 5. Identificar usuario si está autenticado (sesión Clerk o userId enviado por el cliente)
    let userId: string | null = null;
    try {
      const { userId: clerkId } = await auth();
      userId = clerkId || null;
    } catch {}
    if (!userId && typeof body.userId === "string" && /^user_[a-zA-Z0-9]{8,64}$/.test(body.userId)) {
      userId = body.userId;
    }

    const id = `pv_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO "PageViewLog" ("id", "path", "userId", "referrer", "device", "createdAt")
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      id,
      cleanPath,
      userId,
      referrer,
      device
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    // Falla silenciosa para no bloquear al usuario
    return NextResponse.json({ success: false }, { status: 200 });
  }
}

