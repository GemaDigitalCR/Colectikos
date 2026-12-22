import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "../globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL('https://colectikos.com'),
  title: {
    default: "Colectikos | Conquistando el país más bello del mundo",
    template: "%s | Colectikos",
  },
  applicationName: "Colectikos",
  description: "Si te gusta coleccionar, jugar, y presumir todo lo que conocés de Costa Rica... ¡Descargá COLECTIKOS ya en www.colectikos.com!",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Colectikos",
  },
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/images/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/images/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  openGraph: {
    type: 'website',
    locale: 'es_CR',
    url: 'https://colectikos.com',
    siteName: 'Colectikos',
    title: 'Colectikos | Conquistando el país más bello del mundo',
    description: 'Si te gusta coleccionar, jugar, y presumir todo lo que conocés de Costa Rica... ¡Descargá COLECTIKOS ya en www.colectikos.com!',
    images: [
      {
        url: '/images/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Colectikos - Colección Oficial de Postales de Costa Rica',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Colectikos | Conquistando el país más bello del mundo',
    description: 'Si te gusta coleccionar, jugar, y presumir todo lo que conocés de Costa Rica... ¡Descargá COLECTIKOS ya en www.colectikos.com!',
    images: ['/images/og-image.jpg'],
  },
};

export const viewport: Viewport = {
  themeColor: "#059669",
};

import { ProgressProvider } from "../../context/ProgressContext";
import { DictionaryProvider } from "../../context/DictionaryContext";
import { Toaster } from 'react-hot-toast';
import { Toaster as SonnerToaster } from 'sonner';
import { Analytics } from '@vercel/analytics/react';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import { ClerkProvider } from '@clerk/nextjs';
import { esES, enUS } from '@clerk/localizations';
import Navbar from "../../components/Navbar";
import InstallBanner from "../../components/InstallBanner";
import { getDictionary } from "../../dictionaries/getDictionary";
import WelcomeModal from "../../components/WelcomeModal";
import PassportRaffleModal from "../../components/PassportRaffleModal";
import SocialFollowModal from "../../components/SocialFollowModal";
import DailyAllyModal from "../../components/DailyAllyModal";
import ProfileReminderToast from "../../components/ProfileReminderToast";
import CommunityLikesToast from "../../components/CommunityLikesToast";
import CommunityPhotoApprovedToast from "../../components/CommunityPhotoApprovedToast";
import Wrapped2026PromoModal from "../../components/Wrapped2026PromoModal";
import TikoPlayaPromoModal from "../../components/TikoPlayaPromoModal";
import { getDbLugares } from "../../actions/lugares";
import { LugaresProvider } from "../../context/LugaresContext";

export default async function RootLayout({
  children,
  params
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}>) {
  const resolvedParams = await params;
  const lang = resolvedParams.lang as 'es' | 'en';
  const dict = await getDictionary(lang);
  // @ts-ignore - Agregamos lang dinámicamente al diccionario
  dict.lang = lang;

  const lugares = await getDbLugares();

  const activeLocalization = lang === 'es' ? {
    ...esES,
    signIn: {
      ...esES.signIn,
      start: {
        ...esES.signIn?.start,
        title: 'Ingresá',
        actionText: '¿No tenés cuenta?',
        actionLink: 'Registrate',
      }
    },
    signUp: {
      ...esES.signUp,
      start: {
        ...esES.signUp?.start,
        actionText: '¿Ya tenés una cuenta?',
        actionLink: 'Ingresá',
      }
    },
    formFieldLabel__username: 'Alias de Explorador',
    formFieldInputPlaceholder__username: 'Elegí tu alias (ej. JuanExplora)',
    formFieldLabel__emailAddress_username: 'Correo electrónico o Alias de Explorador',
    formFieldInputPlaceholder__emailAddress_username: 'Ingresá tu correo o alias de explorador',
    formFieldLabel__password: 'Contraseña (mínimo 10 caracteres)',
    formFieldLabel__newPassword: 'Nueva contraseña (mínimo 10 caracteres)',
    formFieldInputPlaceholder__signUpPassword: 'Mínimo 10 caracteres',
    formFieldInputPlaceholder__password: 'Mínimo 10 caracteres',
    'unstable__errors.form_identifier_exists__username': 'Ya existe una cuenta con este alias de explorador.',
    'unstable__errors.form_username_invalid_character': 'El alias de explorador contiene caracteres inválidos.',
    'unstable__errors.form_username_invalid_length': 'El alias de explorador debe tener entre 3 y 20 caracteres.',
    'unstable__errors.form_username_needs_non_number_char': 'Tu alias de explorador debe contener al menos un carácter no numérico.',
    'signIn.start.actionLink__use_email_username': 'Usar correo electrónico o alias de explorador',
    'signIn.start.actionLink__use_username': 'Usar alias de explorador',
    'userProfile.start.usernameSection.title': 'Alias de Explorador',
  } : {
    ...enUS,
    signIn: {
      ...enUS.signIn,
      start: {
        ...enUS.signIn?.start,
        subtitle: 'Welcome! Please sign in to continue',
      }
    },
    formFieldLabel__username: "Explorer's Nickname",
    formFieldInputPlaceholder__username: "Choose your nickname (e.g. JuanExplores)",
    formFieldLabel__emailAddress_username: "Email address or Explorer's Nickname",
    formFieldInputPlaceholder__emailAddress_username: "Enter your email or explorer's nickname",
    formFieldLabel__password: 'Password (minimum 10 characters)',
    formFieldLabel__newPassword: 'New password (minimum 10 characters)',
    formFieldInputPlaceholder__signUpPassword: 'Minimum 10 characters',
    formFieldInputPlaceholder__password: 'Minimum 10 characters',
    'unstable__errors.form_identifier_exists__username': "An account with this explorer's nickname already exists.",
    'unstable__errors.form_username_invalid_character': "Your explorer's nickname contains invalid characters.",
    'unstable__errors.form_username_invalid_length': "Your explorer's nickname must be between 3 and 20 characters.",
    'unstable__errors.form_username_needs_non_number_char': "Your explorer's nickname must contain at least one non-numeric character.",
    'signIn.start.actionLink__use_email_username': "Use email or explorer's nickname",
    'signIn.start.actionLink__use_username': "Use explorer's nickname",
    'userProfile.start.usernameSection.title': "Explorer's Nickname",
  };

  return (
    <ClerkProvider localization={activeLocalization}>
      <html lang={resolvedParams.lang} suppressHydrationWarning>
        <body className={`${inter.className} text-stone-800 antialiased min-h-screen flex flex-col`} suppressHydrationWarning>
          {/* Textura sutil de ruido para emular papel/acuarela */}
          <div 
            className="fixed inset-0 pointer-events-none z-50 opacity-[0.04] mix-blend-multiply"
            style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.8%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }}
          ></div>
          
          {/* Envoltorio principal para asegurar que el contenido quede por encima de la textura */}
          <div className="relative z-10 flex flex-col min-h-screen">
            <LugaresProvider lugares={lugares}>
              <DictionaryProvider dict={dict}>
                <ProgressProvider>
                <Navbar dict={dict.navbar} dictLevels={dict.levels} />
              <InstallBanner />
              <Wrapped2026PromoModal />
              <TikoPlayaPromoModal />
              <WelcomeModal />
              <PassportRaffleModal />
              <SocialFollowModal />
              <DailyAllyModal />
              <ProfileReminderToast />
              <CommunityLikesToast />
              <CommunityPhotoApprovedToast />
              {children}
              <Toaster 
                position="bottom-right"
              toastOptions={{
                duration: 10000,
                className: 'font-semibold',
                style: {
                  borderRadius: '16px',
                  background: '#333',
                  color: '#fff',
                }
              }}
            />
              <SonnerToaster position="top-center" richColors closeButton />
              <AnalyticsTracker />
              <Analytics />
              </ProgressProvider>
            </DictionaryProvider>
            </LugaresProvider>
          </div>
        </body>
      </html>
    </ClerkProvider>
  );
}
