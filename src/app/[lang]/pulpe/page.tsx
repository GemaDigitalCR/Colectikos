"use client";

import React, { useEffect, useState, use, useCallback, useRef } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { toast as sonnerToast } from "sonner";
import {
  Shield,
  Lock,
  Check,
  Sparkles,
  Ticket,
  Gamepad2,
  Crown,
  ArrowRight,
  Store,
  Palmtree,
  X,
  CheckCircle2,
} from "lucide-react";
import {
  PULPE_ITEMS,
  PulpeItem,
  CosmeticSlot,
  EMPTY_EQUIPPED,
  EquippedCosmetics,
  getPulpeTitleLabel,
  getAvatarFrameRingClass,
  getPostcardFrameClass,
  getAvatarBadgeEmoji,
  getNameStyleClass,
} from "../../../data/pulpeCatalog";
import {
  getPulpeState,
  purchasePulpeItem,
  equipPulpeItem,
  PulpeStateResponse,
} from "../../../actions/pulpe";
import { useProgress } from "../../../context/ProgressContext";

const COIN_SVG = (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <circle cx="12" cy="12.6" r="9.6" fill="#b45309" />
    <circle cx="12" cy="11.4" r="9.6" fill="#fbbf24" />
    <circle cx="12" cy="11.4" r="6.6" fill="none" stroke="#f59e0b" strokeWidth="1.6" />
    <path
      d="M8.8 8.7h6.4M12 8.7v6.2"
      stroke="#92400e"
      strokeWidth="2.2"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

const COIN_SM_SVG = (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 inline-block" aria-hidden="true">
    <circle cx="12" cy="12.6" r="9.6" fill="#b45309" />
    <circle cx="12" cy="11.4" r="9.6" fill="#fbbf24" />
    <path
      d="M8.8 8.7h6.4M12 8.7v6.2"
      stroke="#92400e"
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

function getFramePreviewStyle(itemId: string): string {
  const cls = getPostcardFrameClass(itemId);
  if (!cls) return "border border-stone-200";
  return `relative ${cls} p-1.5`;
}

export default function LaPulpePage(props: { params: Promise<{ lang: string }> }) {
  const resolved = use(props.params);
  const isEn = resolved?.lang === "en";
  const lang = isEn ? "en" : "es";

  const { user, isLoaded: clerkLoaded } = useUser();
  const {
    tikolones: contextTikolones,
    refreshGamification,
    setTikolonesLocal,
    setEquippedCosmeticsLocal,
  } = useProgress() as any;

  const [loading, setLoading] = useState(true);
  const hasLoadedOnceRef = useRef(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [state, setState] = useState<PulpeStateResponse>({
    success: true,
    isLoggedIn: false,
    tikolones: 0,
    xp: 0,
    level: 1,
    username: "Explorador",
    avatarUrl: null,
    estampillas: 3,
    ownedIds: [],
    equipped: { ...EMPTY_EQUIPPED },
    streakShields: 0,
    dailyBoughtIds: [],
  });
  const [previewTitleId, setPreviewTitleId] = useState<string | null>(null);
  const [fxDemo, setFxDemo] = useState<string | null>(null);
  const [confirmItem, setConfirmItem] = useState<PulpeItem | null>(null);
  const [successBanner, setSuccessBanner] = useState<{
    title: string;
    subtitle?: string;
    ctaHref?: string;
    ctaLabel?: string;
  } | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showSuccessBanner = useCallback(
    (payload: { title: string; subtitle?: string; ctaHref?: string; ctaLabel?: string }) => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      setSuccessBanner(payload);
      // Si tiene botón de acción (ej. "Ver mi álbum →" o "Ir a jugar →"), se queda abierto
      // hasta que el usuario lo toque o lo cierre; si es aviso simple, se cierra a los 4.5s.
      if (!payload.ctaHref) {
        bannerTimerRef.current = setTimeout(() => {
          setSuccessBanner(null);
        }, 4500);
      }
    },
    []
  );

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const getLocalUsername = useCallback(() => {
    let localUsername = user?.username || undefined;
    if (typeof window !== "undefined") {
      const profileData = localStorage.getItem("userProfileData");
      if (profileData) {
        try {
          const parsed = JSON.parse(profileData);
          if (parsed.username) localUsername = parsed.username;
        } catch {}
      }
    }
    return localUsername;
  }, [user?.username]);

  const syncContextFromPulpe = useCallback(
    (st: PulpeStateResponse) => {
      if (setTikolonesLocal) setTikolonesLocal(st.tikolones);
      if (setEquippedCosmeticsLocal) setEquippedCosmeticsLocal(st.equipped);
      if (refreshGamification) refreshGamification();
    },
    [refreshGamification, setTikolonesLocal, setEquippedCosmeticsLocal]
  );

  const loadState = useCallback(async (silent = false) => {
    if (!silent && !hasLoadedOnceRef.current) {
      setLoading(true);
    }
    try {
      const res = await getPulpeState(getLocalUsername(), user?.id);
      setState(res);
      hasLoadedOnceRef.current = true;
      if (res.equipped.profileTitle) {
        setPreviewTitleId(res.equipped.profileTitle);
      }
      if (res.isLoggedIn) {
        syncContextFromPulpe(res);
      }
    } catch (err) {
      console.warn("Error cargando La Pulpe:", err);
    } finally {
      setLoading(false);
    }
  }, [getLocalUsername, user?.id, syncContextFromPulpe]);

  useEffect(() => {
    if (clerkLoaded) {
      loadState(false);
    }
  }, [clerkLoaded, loadState]);

  // Mantener La Pulpe sincronizada en tiempo real si el usuario vuelve a la pestaña (silencioso, sin parpadeo)
  useEffect(() => {
    if (!clerkLoaded) return;
    const onFocus = () => {
      loadState(true);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [clerkLoaded, loadState]);

  // Sincronizar al instante con el saldo de ProgressContext para evitar cualquier discrepancia con el Navbar
  useEffect(() => {
    if (typeof contextTikolones === "number" && state.isLoggedIn && contextTikolones !== state.tikolones) {
      setState((prev) => ({ ...prev, tikolones: contextTikolones }));
    }
  }, [contextTikolones, state.isLoggedIn, state.tikolones]);

  const requestBuyConfirmation = (item: PulpeItem) => {
    if (!state.isLoggedIn) {
      sonnerToast.error(
        isEn ? "Sign in to redeem items at La Pulpe." : "Iniciá sesión para canjear artículos en La Pulpe."
      );
      return;
    }
    if (state.level < item.minLevel) {
      sonnerToast.error(
        isEn
          ? `Reach Level ${item.minLevel} to unlock this item.`
          : `Alcanzá el Nivel ${item.minLevel} para desbloquear este artículo.`
      );
      return;
    }
    if (state.tikolones < item.price) {
      sonnerToast.error(
        isEn
          ? `You need ${(item.price - state.tikolones).toLocaleString("es-CR")} more Tikolones. Play Tiko Beach to earn more!`
          : `Te faltan ${(item.price - state.tikolones).toLocaleString("es-CR")} Tikolones. ¡Jugá Tiko Playa para ganar más!`
      );
      return;
    }
    setConfirmItem(item);
  };

  const handleBuy = async (item: PulpeItem) => {
    setBusyId(item.id);
    try {
      const res = await purchasePulpeItem(item.id, getLocalUsername(), user?.id);
      if (res.success && res.state) {
        setState(res.state);
        syncContextFromPulpe(res.state);
        setConfirmItem(null);
        if (item.category === "unlock_effect") {
          setFxDemo(item.id);
          setTimeout(() => setFxDemo(null), 1800);
        }

        const cleanGameName = (isEn ? item.nameEn : item.nameEs).replace(
          /^Turno extra · |^Extra Turn · /,
          ""
        );
        const gameRoute =
          item.gameKey === "crucetikas"
            ? `/${lang}/community/crucetiko`
            : item.gameKey
            ? `/${lang}/community/${item.gameKey}`
            : undefined;

        const title =
          item.category === "game_turns"
            ? isEn
              ? `Done! +1 turn in ${cleanGameName}`
              : `¡Listo! +1 turno en ${cleanGameName}`
            : item.id === "extra_stamp"
            ? isEn
              ? "Done! +1 extra ticket added"
              : "¡Listo! +1 tiquete extra sumado"
            : item.id === "shield_streak"
            ? isEn
              ? "Done! Streak Shield saved"
              : "¡Listo! Seguro de Racha guardado"
            : isEn
            ? `Done! ${item.nameEn} redeemed`
            : `¡Listo! Canjeaste ${item.nameEs}`;

        const subtitle =
          item.category === "game_turns"
            ? isEn
              ? "Your extra rated turn for today is ready."
              : "Tu partida puntuada adicional de hoy ya está activa."
            : item.id === "extra_stamp"
            ? isEn
              ? "Ready to unlock another postcard in your album."
              : "Ya podés desbloquear una postal adicional en tu álbum."
            : item.slot
            ? isEn
              ? "Equipped automatically on your account."
              : "Se equipó automáticamente en tu cuenta."
            : undefined;

        showSuccessBanner({
          title,
          subtitle,
          ctaHref:
            gameRoute ||
            (item.id === "extra_stamp" ||
            item.category === "postcard_frame" ||
            item.category === "album_theme"
              ? `/${lang}`
              : undefined),
          ctaLabel: gameRoute
            ? isEn
              ? "Play now →"
              : "Ir a jugar →"
            : item.id === "extra_stamp" ||
              item.category === "postcard_frame" ||
              item.category === "album_theme"
            ? isEn
              ? "View album →"
              : "Ver mi álbum →"
            : undefined,
        });
      } else {
        setConfirmItem(null);
        sonnerToast.error(res.error || (isEn ? "Could not complete purchase." : "No se pudo completar el canje."));
      }
    } catch {
      sonnerToast.error(isEn ? "Connection error." : "Error de conexión.");
    } finally {
      setBusyId(null);
    }
  };

  const handleEquip = async (slot: CosmeticSlot, itemId: string | null) => {
    setBusyId(itemId || slot);
    try {
      const res = await equipPulpeItem(slot, itemId, getLocalUsername(), user?.id);
      if (res.success && res.state) {
        setState(res.state);
        syncContextFromPulpe(res.state);
        const msg = itemId
          ? isEn
            ? "Equipped! ✨"
            : "¡Equipado! ✨"
          : isEn
          ? "Reset to default style."
          : "Vuelto al estilo clásico.";
        showSuccessBanner({ title: msg });
      }
    } catch {
      sonnerToast.error(isEn ? "Could not update." : "No se pudo equipar.");
    } finally {
      setBusyId(null);
    }
  };

  const isOwned = (id: string) => state.ownedIds.includes(id);
  const isEquipped = (item: PulpeItem) =>
    Boolean(item.slot && state.equipped[item.slot] === item.id);
  const isBoughtToday = (id: string) => state.dailyBoughtIds.includes(id);

  const featuredItem = PULPE_ITEMS.find((i) => i.featured) || PULPE_ITEMS[0];
  const protectionItems = PULPE_ITEMS.filter((i) => i.category === "protection");
  const turnItems = PULPE_ITEMS.filter((i) => i.category === "game_turns");
  const frameItems = PULPE_ITEMS.filter((i) => i.category === "postcard_frame");
  const themeItems = PULPE_ITEMS.filter((i) => i.category === "album_theme");
  const titleItems = PULPE_ITEMS.filter((i) => i.category === "profile_title");
  const effectItems = PULPE_ITEMS.filter((i) => i.category === "unlock_effect");
  const avatarFrameItems = PULPE_ITEMS.filter((i) => i.category === "avatar_frame");
  const avatarBadgeItems = PULPE_ITEMS.filter((i) => i.category === "avatar_badge");
  const nameStyleItems = PULPE_ITEMS.filter((i) => i.category === "name_style");

  const activePreviewTitle =
    getPulpeTitleLabel(previewTitleId || state.equipped.profileTitle, isEn) ||
    (isEn ? "LEGEND OF THE VOLCANOES" : "LEYENDA DE LOS VOLCANES");
  const equippedBadgeEmoji = getAvatarBadgeEmoji(state.equipped.avatarBadge);
  const equippedNameClass = getNameStyleClass(state.equipped.nameStyle);

  const renderActionButton = (item: PulpeItem, compact = false) => {
    const owned = !item.consumable && isOwned(item.id);
    const equipped = isEquipped(item);
    const boughtToday = Boolean(item.dailyLimit && isBoughtToday(item.id));
    const maxShields = item.id === "shield_streak" && state.streakShields >= (item.maxStack || 3);
    const levelLocked = state.level < item.minLevel;
    const tooExpensive = state.tikolones < item.price;
    const isBusy = busyId === item.id;

    if (owned && item.slot) {
      return (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => handleEquip(item.slot!, equipped ? null : item.id)}
          className={`w-full min-h-[44px] rounded-full font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap px-3.5 text-xs sm:text-sm ${
            equipped
              ? "bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200/80"
              : "bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs"
          }`}
        >
          {equipped ? (
            <>
              <Check className="w-4 h-4 shrink-0" />
              <span>{isEn ? "Equipped" : "Equipado"}</span>
            </>
          ) : (
            <span>{isEn ? "Equip" : "Equipar"}</span>
          )}
        </button>
      );
    }

    if (boughtToday || maxShields) {
      return (
        <button
          type="button"
          disabled
          className="w-full min-h-[44px] rounded-full font-bold bg-stone-100 text-stone-500 border border-stone-200 cursor-not-allowed whitespace-nowrap px-3 text-xs sm:text-sm"
        >
          {maxShields
            ? isEn
              ? "Max 3/3"
              : "Máx. 3/3"
            : isEn
            ? "Bought today ✓"
            : "Listo hoy ✓"}
        </button>
      );
    }

    if (levelLocked) {
      return (
        <button
          type="button"
          disabled
          className="w-full min-h-[44px] rounded-full font-bold bg-stone-200/90 text-stone-600 flex items-center justify-center gap-1.5 cursor-not-allowed whitespace-nowrap px-3 text-xs"
        >
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>{isEn ? `Lvl ${item.minLevel}+` : `Nivel ${item.minLevel}+`}</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        disabled={isBusy || tooExpensive || !state.isLoggedIn}
        onClick={() => requestBuyConfirmation(item)}
        className={`w-full min-h-[44px] rounded-full font-extrabold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap px-3.5 text-xs sm:text-sm tabular-nums ${
          tooExpensive || !state.isLoggedIn
            ? "bg-stone-200 text-stone-500 cursor-not-allowed"
            : "bg-[#2e6f4e] hover:bg-[#23573d] active:scale-[0.98] text-white shadow-sm cursor-pointer"
        }`}
      >
        {isBusy ? (
          <span>...</span>
        ) : compact ? (
          <>
            {COIN_SM_SVG}
            <span>{item.price.toLocaleString("es-CR")}</span>
          </>
        ) : (
          <>
            {COIN_SM_SVG}
            <span>{`${isEn ? "Redeem" : "Canjear"} · ${item.price.toLocaleString("es-CR")}`}</span>
          </>
        )}
      </button>
    );
  };

  return (
    <main className="min-h-screen bg-[#f5efe2] pb-20">
      {/* Efecto visual en vivo al probar/comprar un efecto de desbloqueo */}
      {fxDemo && (
        <div className="fixed inset-0 pointer-events-none z-[120] flex items-center justify-center overflow-hidden">
          <div className="text-5xl sm:text-6xl animate-bounce drop-shadow-lg">
            {fxDemo === "fx_morpho"
              ? "🦋 ✨ 🦋"
              : fxDemo === "fx_wave"
              ? "🌊 🐚 🌊"
              : fxDemo === "fx_gold"
              ? "✨ ⭐ ✨"
              : "🎉 🌴 🎊"}
          </div>
        </div>
      )}

      {/* Contenedor estilo editorial centrado (móvil nativo + escritorio espacioso) */}
      <div className="max-w-3xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-7">
        {/* HERO HEADER VERDE BOSQUE CON OTICO */}
        <section className="relative overflow-hidden rounded-[1.8rem] bg-gradient-to-br from-[#194d38] via-[#1f5e44] to-[#123728] text-white p-5 sm:p-7 shadow-[0_14px_35px_rgba(18,55,40,0.28)] border border-emerald-400/20">
          <div className="flex items-start justify-between gap-3">
            <div className="max-w-[65%] sm:max-w-[70%]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 mb-2">
                <Store className="w-3 h-3" />
                {isEn ? "Colectikos Market" : "Mercado de Colectikos"}
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-none">
                {isEn ? "La Pulpe" : "La Pulpe"}
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-emerald-100/90 leading-snug">
                {isEn
                  ? "Redeem your Tikolones for album upgrades, streak shields, and extra game turns."
                  : "Canjeá tus Tikolones por mejoras para tu álbum, seguros de racha y nuevos turnos en tus juegos."}
              </p>
            </div>

            {/* Saldo de Tikolones + Nivel (esqueleto limpio durante la carga inicial) */}
            <div className="flex flex-col items-end shrink-0">
              {loading ? (
                <>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-black/25 border border-amber-300/30 px-3 py-1.5 shadow-inner">
                    {COIN_SVG}
                    <span className="h-5 w-14 rounded-md bg-amber-300/30 animate-pulse inline-block" />
                  </div>
                  <span className="mt-1.5 h-3 w-24 rounded bg-emerald-200/25 animate-pulse inline-block" />
                </>
              ) : (
                <>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-black/25 border border-amber-300/40 px-3 py-1.5 shadow-inner">
                    {COIN_SVG}
                    <span className="text-base sm:text-xl font-black text-amber-300 tabular-nums">
                      {state.tikolones.toLocaleString("es-CR")}
                    </span>
                  </div>
                  <span className="mt-1 text-[10px] font-bold text-emerald-200/85">
                    {isEn ? `Level ${state.level}` : `Nivel ${state.level}`} · {state.xp.toLocaleString("es-CR")} XP
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Otico asomándose + botón a Tiko Playa (con espacio reservado para Otico en desktop) */}
          <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:pr-28">
            <Link
              href={`/${lang}/community/playa`}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-white/12 hover:bg-white/20 border border-amber-300/35 text-xs font-extrabold text-amber-200 hover:text-amber-100 transition-colors"
            >
              <Palmtree className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? "Earn more Tikolones in Tiko Beach →"
                  : "Ganar más Tikolones en Tiko Playa →"}
              </span>
            </Link>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-100/90 tabular-nums">
              <span>{isEn ? "💡 Boutique Hotel in Tiko Beach:" : "💡 Hotel Boutique en Tiko Playa:"}</span>
              {COIN_SM_SVG}
              <strong className="text-amber-200">{(5000).toLocaleString("es-CR")}</strong>
            </span>
          </div>

          <img
            src="/images/Imagenes_Pagina/otico-manitas-banner.PNG"
            alt="Otico"
            className="pointer-events-none select-none hidden sm:block absolute -bottom-2 right-5 w-24 h-auto opacity-95 drop-shadow-md"
          />
        </section>

        {/* Esqueleto de carga para evitar mostrar Nivel 1 / botones bloqueados mientras responde el servidor */}
        {loading ? (
          <div className="mt-5 space-y-6 animate-pulse" aria-busy="true" aria-label={isEn ? "Loading La Pulpe" : "Cargando La Pulpe"}>
            <div className="rounded-[1.5rem] bg-[#fffdf8] border border-stone-200 p-5 flex flex-col sm:flex-row items-center gap-4">
              <div className="w-28 sm:w-32 aspect-[3/4] rounded-2xl bg-stone-200 shrink-0" />
              <div className="flex-1 w-full space-y-2.5">
                <div className="h-4 w-32 rounded-full bg-stone-200 mx-auto sm:mx-0" />
                <div className="h-6 w-56 rounded-lg bg-stone-200 mx-auto sm:mx-0" />
                <div className="h-4 w-full max-w-md rounded bg-stone-100 mx-auto sm:mx-0" />
                <div className="h-9 w-44 rounded-full bg-stone-200 mx-auto sm:mx-0 mt-3" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[1, 2].map((i) => (
                <div key={i} className="rounded-2xl bg-[#fffdf8] border border-stone-200 p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-11 h-11 rounded-2xl bg-stone-200 shrink-0" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-32 rounded bg-stone-200" />
                      <div className="h-3 w-44 rounded bg-stone-100" />
                    </div>
                  </div>
                  <div className="h-8 w-24 rounded-full bg-stone-200 shrink-0" />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="rounded-2xl bg-[#fffdf8] border border-stone-200 p-3 space-y-2.5">
                  <div className="w-full aspect-[3/4] rounded-xl bg-stone-200" />
                  <div className="h-4 w-24 rounded bg-stone-200" />
                  <div className="h-8 w-full rounded-full bg-stone-200" />
                </div>
              ))}
            </div>
          </div>
        ) : (
        <>
        {/* Banner si no ha iniciado sesión */}
        {!state.isLoggedIn && (
          <div className="mt-4 rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-semibold text-amber-950">
              {isEn
                ? "Sign in to check your Tikolones balance and redeem rewards in La Pulpe."
                : "Iniciá sesión para ver tus Tikolones y canjear artículos en La Pulpe."}
            </p>
            <Link
              href={`/${lang}/login`}
              className="shrink-0 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold px-4 py-2 transition-colors"
            >
              {isEn ? "Sign In" : "Iniciar Sesión"}
            </Link>
          </div>
        )}

        {/* TARJETA DESTACADA ASPIRACIONAL (Marco Conquistador Dorado) */}
        <section className="mt-5 rounded-[1.5rem] bg-[#fffdf8] border-2 border-amber-300/80 p-4 sm:p-5 shadow-[0_8px_24px_rgba(180,83,9,0.12)]">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div
              className={`w-28 sm:w-32 aspect-[3/4] rounded-2xl overflow-hidden shrink-0 ${getFramePreviewStyle(
                featuredItem.id
              )}`}
            >
              <img
                src={featuredItem.previewImage}
                alt={isEn ? featuredItem.nameEn : featuredItem.nameEs}
                className="w-full h-full object-cover rounded-lg"
              />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 text-amber-300 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                {isEn
                  ? `${featuredItem.badgeEn || "FEATURED"} · LVL ${featuredItem.minLevel}+`
                  : `${featuredItem.badgeEs || "DESTACADO"} · NIVEL ${featuredItem.minLevel}+`}
              </div>
              <h2 className="mt-1.5 text-lg sm:text-2xl font-black text-stone-900 leading-tight">
                {isEn ? featuredItem.nameEn : featuredItem.nameEs}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-stone-600 leading-snug">
                {isEn ? featuredItem.descEn : featuredItem.descEs}
              </p>
              <div className="mt-3 max-w-[230px] mx-auto sm:mx-0">
                {renderActionButton(featuredItem)}
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 1: PROTEGÉ TU RACHA Y ESTAMPILLAS */}
        <section className="mt-7">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="text-base sm:text-lg font-black text-stone-900 flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-700" />
              <span>{isEn ? "Protect your streak & tickets" : "Protegé tu racha y tiquetes"}</span>
            </h2>
            <span className="text-[11px] font-extrabold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
              🛡️ {state.streakShields}/3
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {protectionItems.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-[#fffdf8] border border-stone-200/90 p-3.5 shadow-2xs flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-xl shrink-0">
                    {item.emoji}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-stone-900 leading-tight">
                      {isEn ? item.nameEn : item.nameEs}
                    </h3>
                    <p className="text-[11.5px] text-stone-600 leading-snug mt-0.5">
                      {isEn ? item.descEn : item.descEs}
                    </p>
                  </div>
                </div>
                <div className="w-28 shrink-0">{renderActionButton(item, true)}</div>
              </div>
            ))}
          </div>
        </section>

        {/* SECCIÓN 2: NUEVOS TURNOS EN TUS JUEGOS (MÁX. 1 TURNO EXTRA POR DÍA) */}
        <section className="mt-7">
          <div className="flex items-center justify-between mb-1 px-1">
            <h2 className="text-base sm:text-lg font-black text-stone-900 flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-amber-600" />
              <span>{isEn ? "Extra game turns today" : "Nuevos turnos para tus juegos"}</span>
            </h2>
            <span className="text-[10.5px] font-bold text-stone-500 uppercase tracking-wide">
              {isEn ? "Max 1 / day" : "Máx. 1 por día"}
            </span>
          </div>
          <p className="text-xs text-stone-600 mb-3 px-1">
            {isEn
              ? "Unlock +1 extra rated turn today in your favorite Colectikos mini-game."
              : "Desbloqueá +1 partida puntuada adicional hoy en tu mini-juego favorito."}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {turnItems.map((item) => {
              const bought = isBoughtToday(item.id);
              const gameRoute =
                item.gameKey === "crucetikas"
                  ? `/${lang}/community/crucetiko`
                  : `/${lang}/community/${item.gameKey}`;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-[#fffdf8] border border-stone-200/90 p-3 shadow-2xs flex flex-col items-center text-center justify-between gap-2"
                >
                  <div>
                    <div className="w-10 h-10 mx-auto rounded-2xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-xl">
                      {item.emoji}
                    </div>
                    <h3 className="mt-2 text-xs font-extrabold text-stone-900 leading-tight">
                      {(isEn ? item.nameEn : item.nameEs).replace(/^Turno extra · |^Extra Turn · /, "")}
                    </h3>
                    <p className="mt-0.5 text-[10.5px] text-stone-500 leading-tight">
                      {isEn ? item.descEn : item.descEs}
                    </p>
                  </div>
                  <div className="w-full space-y-1.5">
                    {renderActionButton(item, true)}
                    {bought && (
                      <Link
                        href={gameRoute}
                        className="w-full min-h-[44px] px-3 rounded-full bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-stone-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1 shadow-xs transition-all whitespace-nowrap"
                      >
                        {isEn ? "Play now →" : "Ir a jugar →"}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECCIÓN 3: MARCOS PARA TUS POSTALES */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-1 px-1">
            <h2 className="text-base sm:text-lg font-black text-stone-900">
              🖼️ {isEn ? "Frames for your postcards" : "Marcos para tus postales"}
            </h2>
            {state.equipped.postcardFrame && (
              <button
                type="button"
                onClick={() => handleEquip("postcardFrame", null)}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-stone-200/80 hover:bg-stone-300/80 text-xs font-bold text-stone-700 cursor-pointer whitespace-nowrap"
              >
                {isEn ? "Remove frame" : "Quitar marco"}
              </button>
            )}
          </div>
          <p className="text-xs text-stone-600 mb-3 px-1">
            {isEn
              ? "Applied across all unlocked postcards in your album."
              : "Se lucen en todas las postales que ya conquistaste en tu álbum."}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {frameItems.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-[#fffdf8] border border-stone-200/90 p-3 shadow-2xs flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="relative">
                    <div
                      className={`w-full aspect-[3/4] rounded-xl overflow-hidden ${getFramePreviewStyle(
                        item.id
                      )}`}
                    >
                      <img
                        src={item.previewImage}
                        alt={isEn ? item.nameEn : item.nameEs}
                        className="w-full h-full object-cover rounded-md"
                      />
                    </div>
                    {item.minLevel > 1 && (
                      <span className="absolute bottom-1.5 right-1.5 rounded-full bg-stone-900/88 text-amber-300 text-[9.5px] font-black px-2 py-0.5 shadow-sm">
                        {isEn ? `Lvl ${item.minLevel}+` : `Nvl ${item.minLevel}+`}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2.5 text-xs sm:text-sm font-extrabold text-stone-900 leading-tight">
                    {isEn ? item.nameEn : item.nameEs}
                  </h3>
                  <p className="mt-1 text-[11px] text-stone-500 leading-snug">
                    {isEn ? item.descEn : item.descEs}
                  </p>
                </div>
                {renderActionButton(item, true)}
              </div>
            ))}
          </div>
        </section>

        {/* SECCIÓN 4: TEMAS PARA TU ÁLBUM */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="text-base sm:text-lg font-black text-stone-900">
              🎨 {isEn ? "Themes for your album" : "Temas para tu álbum"}
            </h2>
            {state.equipped.albumTheme && (
              <button
                type="button"
                onClick={() => handleEquip("albumTheme", null)}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-stone-200/80 hover:bg-stone-300/80 text-xs font-bold text-stone-700 cursor-pointer whitespace-nowrap"
              >
                {isEn ? "Classic paper" : "Papel clásico"}
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {themeItems.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl bg-gradient-to-r ${
                  item.gradient || "from-emerald-900 to-teal-700"
                } text-white p-4 shadow-sm flex items-center justify-between gap-3`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-black leading-tight">
                      {item.emoji} {isEn ? item.nameEn : item.nameEs}
                    </h3>
                    {item.minLevel > 1 && (
                      <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-extrabold text-amber-200">
                        {isEn ? `Lvl ${item.minLevel}+` : `Nivel ${item.minLevel}+`}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/85 mt-0.5 leading-snug">
                    {isEn ? item.descEn : item.descEs}
                  </p>
                </div>
                <div className="w-32 shrink-0">{renderActionButton(item, true)}</div>
              </div>
            ))}
          </div>
        </section>

        {/* SECCIÓN 5: TÍTULOS PARA TU PERFIL (CON VISTA PREVIA EN VIVO DE RANKING) */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-1 px-1">
            <h2 className="text-base sm:text-lg font-black text-stone-900">
              🏷️ {isEn ? "Profile titles" : "Títulos para tu perfil"}
            </h2>
            {state.equipped.profileTitle && (
              <button
                type="button"
                onClick={() => handleEquip("profileTitle", null)}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-stone-200/80 hover:bg-stone-300/80 text-xs font-bold text-stone-700 cursor-pointer whitespace-nowrap"
              >
                {isEn ? "Hide title" : "Quitar título"}
              </button>
            )}
          </div>
          <p className="text-xs text-stone-600 mb-3 px-1">
            {isEn
              ? "Shown beneath your explorer name in Rankings and your profile. Tap any title to preview it!"
              : "Aparecen bajo tu nombre en el Ranking y tu perfil. ¡Tocá cualquiera para ver la vista previa!"}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {titleItems.map((item) => {
              const selectedPreview = previewTitleId === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setPreviewTitleId(item.id)}
                  className={`rounded-2xl bg-[#fffdf8] border p-3 flex items-center justify-between gap-2.5 cursor-pointer transition-all ${
                    selectedPreview
                      ? "border-amber-400 ring-2 ring-amber-200/70"
                      : "border-stone-200/90 hover:border-emerald-300"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-extrabold text-stone-900">
                        {item.emoji} {isEn ? item.nameEn : item.nameEs}
                      </span>
                      {item.minLevel > 1 && (
                        <span className="text-[9.5px] font-black bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded-md">
                          {isEn ? `Lvl ${item.minLevel}+` : `Nvl ${item.minLevel}+`}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="w-28 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {renderActionButton(item, true)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tarjeta de vista previa en vivo estilo Ranking */}
          <div className="mt-3 rounded-2xl bg-white border border-stone-200 p-3.5 flex items-center gap-3 shadow-2xs">
            <div className="relative shrink-0">
              <div
                className={`w-10 h-10 rounded-full overflow-hidden bg-emerald-100 flex items-center justify-center font-black text-emerald-800 text-sm ${getAvatarFrameRingClass(
                  state.equipped.avatarFrame
                )}`}
              >
                {state.avatarUrl ? (
                  <img src={state.avatarUrl} alt={state.username} className="w-full h-full object-cover" />
                ) : (
                  state.username.slice(0, 2).toUpperCase()
                )}
              </div>
              {equippedBadgeEmoji && (
                <span className="pointer-events-none absolute -top-2 -left-2 text-base leading-none -rotate-12 drop-shadow-sm">
                  {equippedBadgeEmoji}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className={`text-sm font-extrabold truncate ${equippedNameClass || "text-stone-900"}`}>
                {state.username}
              </p>
              <p className="text-[11px] font-black tracking-wide uppercase text-emerald-700 truncate">
                {activePreviewTitle} · {isEn ? `LEVEL ${state.level}` : `NIVEL ${state.level}`}
              </p>
            </div>
            <span className="ml-auto text-[10px] font-bold text-stone-400 uppercase">
              {isEn ? "Preview" : "Vista previa"}
            </span>
          </div>
        </section>

        {/* SECCIÓN 6: EFECTOS AL PEGAR UNA POSTAL */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="text-base sm:text-lg font-black text-stone-900">
              ✨ {isEn ? "Postcard unlock effects" : "Efectos al pegar una postal"}
            </h2>
            {state.equipped.unlockEffect && (
              <button
                type="button"
                onClick={() => handleEquip("unlockEffect", null)}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-stone-200/80 hover:bg-stone-300/80 text-xs font-bold text-stone-700 cursor-pointer whitespace-nowrap"
              >
                {isEn ? "Default" : "Normal"}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {effectItems.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-[#fffdf8] border border-stone-200/90 p-3 flex flex-col justify-between gap-2 text-center"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setFxDemo(item.id);
                      setTimeout(() => setFxDemo(null), 1300);
                    }}
                    title={isEn ? "Tap to preview" : "Tocá para probar"}
                    className="w-11 h-11 mx-auto rounded-2xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-2xl hover:scale-110 transition-transform cursor-pointer"
                  >
                    {item.emoji}
                  </button>
                  <h3 className="mt-2 text-xs font-extrabold text-stone-900 leading-tight">
                    {isEn ? item.nameEn : item.nameEs}
                  </h3>
                  {item.minLevel > 1 && (
                    <span className="inline-block mt-0.5 text-[9.5px] font-black text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                      {isEn ? `Lvl ${item.minLevel}+` : `Nivel ${item.minLevel}+`}
                    </span>
                  )}
                </div>
                {renderActionButton(item, true)}
              </div>
            ))}
          </div>
        </section>

        {/* SECCIÓN 7: MARCOS DE AVATAR ASPIRACIONALES (ESTATUS POR NIVEL) */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="text-base sm:text-lg font-black text-stone-900 flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" />
              <span>{isEn ? "Prestige avatar rings" : "Marcos de avatar exclusivos"}</span>
            </h2>
            {state.equipped.avatarFrame && (
              <button
                type="button"
                onClick={() => handleEquip("avatarFrame", null)}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-stone-200/80 hover:bg-stone-300/80 text-xs font-bold text-stone-700 cursor-pointer whitespace-nowrap"
              >
                {isEn ? "Remove" : "Quitar"}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {avatarFrameItems.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl bg-[#fffdf8] border p-4 flex flex-col items-center text-center justify-between gap-3 ${
                  item.limited ? "border-amber-300 shadow-sm" : "border-stone-200/90"
                }`}
              >
                <div className="flex flex-col items-center">
                  {item.limited && (
                    <span className="mb-2 rounded-full bg-amber-400 text-stone-950 text-[9.5px] font-black px-2.5 py-0.5 uppercase tracking-wider">
                      {isEn ? item.badgeEn : item.badgeEs}
                    </span>
                  )}
                  <div
                    className={`w-14 h-14 rounded-full overflow-hidden bg-emerald-100 flex items-center justify-center text-xl font-black text-emerald-900 ${getAvatarFrameRingClass(
                      item.id
                    )}`}
                  >
                    {state.avatarUrl ? (
                      <img src={state.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      item.emoji
                    )}
                  </div>
                  <h3 className="mt-2.5 text-sm font-extrabold text-stone-900">
                    {item.emoji} {isEn ? item.nameEn : item.nameEs}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-stone-500 leading-snug">
                    {isEn ? item.descEn : item.descEs}
                  </p>
                </div>
                {renderActionButton(item, true)}
              </div>
            ))}
          </div>
        </section>

        {/* SECCIÓN 8: ADORNOS DE AVATAR (PÚBLICOS EN RANKING, MURO Y MENÚ) */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-1 px-1">
            <h2 className="text-base sm:text-lg font-black text-stone-900">
              👑 {isEn ? "Avatar crowns & pins" : "Coronas y adornos para tu avatar"}
            </h2>
            {state.equipped.avatarBadge && (
              <button
                type="button"
                onClick={() => handleEquip("avatarBadge", null)}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-stone-200/80 hover:bg-stone-300/80 text-xs font-bold text-stone-700 cursor-pointer whitespace-nowrap"
              >
                {isEn ? "Remove" : "Quitar"}
              </button>
            )}
          </div>
          <p className="text-xs text-stone-600 mb-3 px-1">
            {isEn
              ? "Perched right on your avatar circle in the Ranking Podium, Top 10 & Explorers' Wall!"
              : "¡Se posan en el borde de tu avatar para presumir en el Podio del Ranking, Top 10 y Muro!"}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {avatarBadgeItems.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl bg-[#fffdf8] border p-4 flex flex-col items-center text-center justify-between gap-3 ${
                  item.limited ? "border-amber-300 shadow-sm" : "border-stone-200/90"
                }`}
              >
                <div className="flex flex-col items-center">
                  {item.limited && (
                    <span className="mb-2 rounded-full bg-stone-900 text-amber-300 text-[9.5px] font-black px-2.5 py-0.5 uppercase tracking-wider">
                      {isEn ? item.badgeEn : item.badgeEs}
                    </span>
                  )}
                  <div className="relative mt-1">
                    <div
                      className={`w-14 h-14 rounded-full overflow-hidden bg-emerald-100 border-2 border-stone-200 flex items-center justify-center text-base font-black text-emerald-900 ${getAvatarFrameRingClass(
                        state.equipped.avatarFrame
                      )}`}
                    >
                      {state.avatarUrl ? (
                        <img src={state.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        state.username.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <span className="pointer-events-none absolute -top-2.5 -left-2.5 text-2xl leading-none -rotate-12 drop-shadow-md">
                      {item.emoji}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-xs sm:text-sm font-extrabold text-stone-900 leading-tight">
                    {isEn ? item.nameEn : item.nameEs}
                  </h3>
                  <p className="mt-0.5 text-[10.5px] text-stone-500 leading-snug">
                    {isEn ? item.descEn : item.descEs}
                  </p>
                </div>
                {renderActionButton(item, true)}
              </div>
            ))}
          </div>
        </section>

        {/* SECCIÓN 9: ESTILOS DE NOMBRE VIP (BRILLAN EN RANKING Y MURO) */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-1 px-1">
            <h2 className="text-base sm:text-lg font-black text-stone-900">
              ✨ {isEn ? "VIP Name Styles" : "Estilos de nombre VIP"}
            </h2>
            {state.equipped.nameStyle && (
              <button
                type="button"
                onClick={() => handleEquip("nameStyle", null)}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-stone-200/80 hover:bg-stone-300/80 text-xs font-bold text-stone-700 cursor-pointer whitespace-nowrap"
              >
                {isEn ? "Default color" : "Color normal"}
              </button>
            )}
          </div>
          <p className="text-xs text-stone-600 mb-3 px-1">
            {isEn
              ? "Make your explorer name stand out in Rankings, the Explorers' Wall, and your header."
              : "Hacé que tu nombre destaque con brillo propio en los Rankings, el Muro y tu perfil."}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {nameStyleItems.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl bg-[#fffdf8] border p-3.5 flex items-center justify-between gap-3 ${
                  item.limited ? "border-amber-300 shadow-xs" : "border-stone-200/90"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-stone-500">
                      {item.emoji} {isEn ? item.nameEn : item.nameEs}
                    </span>
                    <span className="text-[9.5px] font-black bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded">
                      {isEn ? `Lvl ${item.minLevel}+` : `Nvl ${item.minLevel}+`}
                    </span>
                  </div>
                  <p className={`mt-1 text-base font-black truncate ${getNameStyleClass(item.id)}`}>
                    {state.username}
                  </p>
                </div>
                <div className="w-28 shrink-0">{renderActionButton(item, true)}</div>
              </div>
            ))}
          </div>
        </section>

        {/* PRÓXIMAMENTE: CUPONES Y BENEFICIOS CON ALIADOS COMERCIALES */}
        <section className="mt-8 rounded-[1.5rem] bg-gradient-to-r from-stone-900 via-[#1a3c30] to-stone-900 text-white p-5 border border-emerald-500/30 shadow-md">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                <Ticket className="w-6 h-6 text-amber-300" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                  {isEn ? "Coming Soon" : "Muy Pronto"}
                </span>
                <h3 className="text-base sm:text-lg font-black leading-tight mt-0.5">
                  {isEn
                    ? "Real Discounts, 2-for-1 Passes & Partner Perks"
                    : "Descuentos Reales, Pases 2×1 y Beneficios con Aliados"}
                </h3>
                <p className="text-xs text-emerald-100/80 mt-1 leading-snug">
                  {isEn
                    ? "Keep saving Tikolones! Soon you will be able to redeem coffee, tours, hotels, and restaurants across Costa Rica."
                    : "¡Seguí ahorrando tus Tikolones! Pronto podrás canjear cafés, tours, hospedajes y restaurantes reales por todo el país."}
                </p>
              </div>
            </div>
            <Link
              href={`/${lang}/destinos/complementos`}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3.5 py-2 text-xs font-bold text-white transition-colors"
            >
              <span>{isEn ? "See Partners" : "Ver Aliados"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
        </>
        )}
      </div>

      {/* MODAL DE CONFIRMACIÓN DE CANJE */}
      {confirmItem && (
        <div
          className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4"
          onClick={() => {
            if (!busyId) setConfirmItem(null);
          }}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#fffdf8] border border-stone-200 p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-2xl shrink-0">
                  {confirmItem.emoji}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                    {isEn ? "Confirm redemption" : "Confirmar canje"}
                  </p>
                  <h3 className="text-base font-black text-stone-900 leading-tight">
                    {isEn ? confirmItem.nameEn : confirmItem.nameEs}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => setConfirmItem(null)}
                aria-label={isEn ? "Close" : "Cerrar"}
                className="w-9 h-9 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="mt-3 text-xs sm:text-sm text-stone-600 leading-snug">
              {isEn ? confirmItem.descEn : confirmItem.descEs}
            </p>

            {/* Resumen del costo y saldo restante */}
            <div className="mt-4 rounded-2xl bg-amber-50/80 border border-amber-200/90 p-3.5 space-y-2 text-xs sm:text-sm tabular-nums">
              <div className="flex items-center justify-between font-bold text-stone-800">
                <span>{isEn ? "Price" : "Costo del canje"}</span>
                <span className="inline-flex items-center gap-1.5 font-black text-amber-950">
                  {COIN_SM_SVG}
                  {confirmItem.price.toLocaleString("es-CR")}
                </span>
              </div>
              <div className="flex items-center justify-between text-stone-600 pt-2 border-t border-amber-200/70">
                <span>{isEn ? "Balance after" : "Saldo después del canje"}</span>
                <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-800">
                  {COIN_SM_SVG}
                  {Math.max(0, state.tikolones - confirmItem.price).toLocaleString("es-CR")}
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => setConfirmItem(null)}
                className="min-h-[44px] rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-sm transition-colors cursor-pointer"
              >
                {isEn ? "Cancel" : "Cancelar"}
              </button>
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => handleBuy(confirmItem)}
                className="min-h-[44px] rounded-full bg-[#2e6f4e] hover:bg-[#23573d] active:scale-[0.98] text-white font-extrabold text-sm shadow-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
              >
                {busyId === confirmItem.id ? (
                  <span>{isEn ? "Redeeming..." : "Canjeando..."}</span>
                ) : (
                  <>
                    <span>{isEn ? "Redeem" : "Canjear"}</span>
                    {COIN_SM_SVG}
                    <span className="tabular-nums">{confirmItem.price.toLocaleString("es-CR")}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BANNER FLOTANTE DE ÉXITO SIEMPRE VISIBLE EN PANTALLA */}
      {successBanner && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:right-6 sm:max-w-sm z-[140] rounded-2xl bg-[#164a35] text-white border border-emerald-400/40 shadow-[0_12px_32px_rgba(12,48,34,0.45)] p-3.5 flex items-start gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-400/20 text-emerald-200 flex items-center justify-center shrink-0 mt-0.5">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black leading-snug text-white">{successBanner.title}</p>
            {successBanner.subtitle && (
              <p className="text-xs text-emerald-100/90 mt-0.5 leading-snug">{successBanner.subtitle}</p>
            )}
            {successBanner.ctaHref && successBanner.ctaLabel && (
              <Link
                href={successBanner.ctaHref}
                className="inline-flex items-center gap-1 mt-2 px-3 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs transition-colors"
              >
                {successBanner.ctaLabel}
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            aria-label={isEn ? "Dismiss" : "Cerrar"}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-emerald-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </main>
  );
}
