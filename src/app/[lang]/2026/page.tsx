import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getDbLugares } from '../../../actions/lugares';
import Resumen2026Client from '../../../components/Resumen2026Client';
import type { WrappedLugarItem } from '../../../utils/wrapped2026';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isEn = lang === 'en';

  const title = isEn
    ? 'Your 2026 Costa Rica Travel Wrapped 🇨🇷'
    : 'Tu Resumen Viajero 2026 🇨🇷';
  const description = isEn
    ? 'How much of Costa Rica did you explore in 2026? Pick the places you visited, discover your Traveler Level, and download your 9:16 card for Stories & TikTok.'
    : '¿Cuánto de Costa Rica conociste en 2026? Marcá los lugares que visitaste este año, descubrí tu nivel viajero y descargá tu tarjeta 9:16 para Stories y TikTok.';

  return {
    title,
    description,
    openGraph: {
      title: `${title} | Colectikos`,
      description,
      url: isEn ? 'https://colectikos.com/en/2026' : 'https://colectikos.com/2026',
      type: 'website',
      images: [
        {
          url: '/images/og-image.jpg',
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | Colectikos`,
      description,
      images: ['/images/og-image.jpg'],
    },
  };
}

export default async function Resumen2026Page({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const normalizedLang: 'es' | 'en' = lang === 'en' ? 'en' : 'es';

  const rawLugares = await getDbLugares();

  // Filtrar categorías de Provincia para calcular el % real sobre el catálogo de destinos
  const lugares: WrappedLugarItem[] = rawLugares
    .filter((l) => l.categoria !== 'PROVINCIA')
    .map((l) => ({
      id: l.id,
      nombre: l.nombre,
      nombre_en: l.nombre_en || undefined,
      categoria: l.categoria,
      ubicacion: l.ubicacion,
      imagenUrl: l.imagenUrl || '',
      communityImageUrl: (l as { communityImageUrl?: string | null }).communityImageUrl || null,
    }));

  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full bg-[#0d2219] flex items-center justify-center text-emerald-200 font-bold text-sm">
          {normalizedLang === 'en' ? 'Loading your 2026 Wrapped...' : 'Cargando tu Resumen 2026...'}
        </div>
      }
    >
      <Resumen2026Client lugares={lugares} lang={normalizedLang} />
    </Suspense>
  );
}
