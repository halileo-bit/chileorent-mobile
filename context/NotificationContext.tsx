/* =========================================================
 * NotificationContext (Modul 6)
 * - Mengelola Foreground Handler & Event Listeners global:
 *   1. addNotificationReceivedListener (Notifikasi masuk saat aktif)
 *   2. addNotificationResponseReceivedListener (Tap notifikasi)
 *   3. getLastNotificationResponseAsync (Cold-start notification tap)
 * - Auto-mendaftarkan Push Token & Android Channels saat sesi login aktif
 * - Menjalankan Role-Aware In-App Routing sesuai session Admin / Customer
 * ========================================================= */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import type { RelativePathString } from "expo-router";
import { isSupabaseConfigured, supabase } from "@/lib";
import { useAuth } from "./AuthContext";
import {
  configureForegroundNotificationHandler,
  fetchEscrowTransactions,
  fetchKostums,
  fetchRentals,
  fetchRepurposing,
  generateNotificationLogId,
  NOTIFICATION_CHANNELS,
  registerForPushNotificationsAsync,
  resolveNotificationRoute,
  sendLocalNotificationNow,
  triggerHaptic,
} from "@/services";
import type {
  NotificationChannelId,
  PushRegistrationResult,
  ResolvedNotificationRoute,
} from "@/services";
import type {
  EscrowTransaction,
  Kostum,
  RentalRecord,
  RepurposingRecord,
} from "@/types";

configureForegroundNotificationHandler();

export interface ReceivedNotificationLog {
  id: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  resolvedRoute: ResolvedNotificationRoute;
  source: string;
  receivedAt: string;
}

export interface NotificationRouteTrace {
  id: string;
  title: string;
  body: string;
  actionIdentifier: string;
  data: Record<string, unknown>;
  resolved: ResolvedNotificationRoute;
  handledAt: string;
}

export interface AutoNotificationTriggerInput {
  eventKey?: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  channelId?: NotificationChannelId;
  sourceLabel?: string;
  showSystemNotification?: boolean;
  showBanner?: boolean;
  markAsRead?: boolean;
}

export interface NotificationContextType {
  registration: PushRegistrationResult | null;
  registering: boolean;
  receivedLogs: ReceivedNotificationLog[];
  readNotificationIds: string[];
  unreadRealtimeCount: number;
  lastResponseTrace: NotificationRouteTrace | null;
  latestBanner: ReceivedNotificationLog | null;
  dismissBanner: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (ids?: string[]) => void;
  refreshRegistration: (
    manualProjectId?: string
  ) => Promise<PushRegistrationResult>;
  recordSimulatedForeground: (
    title: string,
    body: string,
    data?: Record<string, unknown>,
    sourceLabel?: string
  ) => ReceivedNotificationLog;
  triggerAutoNotification: (
    input: AutoNotificationTriggerInput
  ) => Promise<void>;
  syncChangesNow: () => Promise<void>;
  routeFromNotificationData: (
    data: Record<string, unknown>,
    meta?: { id?: string; title?: string; body?: string; navigate?: boolean }
  ) => ResolvedNotificationRoute;
  clearLogs: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined
);

function formatClockTime(): string {
  return new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

interface OperationalSnapshot {
  rentals?: Map<number, RentalRecord>;
  repurposing?: Map<number, RepurposingRecord>;
  escrow?: Map<number, EscrowTransaction>;
  kostums?: Map<number, Kostum>;
}

interface DetectedChangeEvent {
  eventKey: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  channelId: NotificationChannelId;
  sourceLabel: string;
}

function detectOperationalChanges(
  prev: OperationalSnapshot,
  next: OperationalSnapshot,
  ctx: { isAdmin: boolean; userId: string }
): DetectedChangeEvent[] {
  const events: DetectedChangeEvent[] = [];

  if (prev.rentals && next.rentals) {
    next.rentals.forEach((r) => {
      const oldR = prev.rentals?.get(r.idRental);
      if (ctx.isAdmin) {
        if (!oldR) {
          events.push({
            eventKey: `rental-new-${r.idRental}`,
            title: `🛒 Pesanan Masuk · ${r.kodeBooking}`,
            body: `${r.namaKostum} disewa oleh ${r.namaPenyewa} (${r.skemaBayar}).`,
            data: { route: "/admin", tab: "escrow", kodeBooking: r.kodeBooking },
            channelId: NOTIFICATION_CHANNELS.transaksi,
            sourceLabel: "Auto-Sync Pesanan",
          });
        } else if (oldR.sisaTagihan !== r.sisaTagihan && r.sisaTagihan === 0) {
          events.push({
            eventKey: `rental-dp-${r.idRental}-${r.sisaTagihan}`,
            title: `💳 Pelunasan DP · ${r.kodeBooking}`,
            body: `${r.namaPenyewa} melunasi sisa tagihan ${r.namaKostum}.`,
            data: { route: "/admin", tab: "escrow", kodeBooking: r.kodeBooking },
            channelId: NOTIFICATION_CHANNELS.transaksi,
            sourceLabel: "Auto-Sync Pembayaran",
          });
        } else if (
          oldR.statusBarang !== r.statusBarang ||
          oldR.nomorResi !== r.nomorResi
        ) {
          events.push({
            eventKey: `rental-stat-${r.idRental}-${r.statusBarang}-${r.nomorResi}`,
            title: `📦 Status Sewa · ${r.kodeBooking}`,
            body: `${r.namaKostum} → ${r.statusBarang} (Resi: ${r.nomorResi}).`,
            data: { route: "/admin", tab: "escrow", kodeBooking: r.kodeBooking },
            channelId: NOTIFICATION_CHANNELS.transaksi,
            sourceLabel: "Auto-Sync Pesanan",
          });
        }
      } else if (!r.userId || r.userId === ctx.userId) {
        if (oldR) {
          const isRealResi =
            Boolean(r.nomorResi) &&
            !r.nomorResi.toLowerCase().includes("menunggu pengiriman");
          if (oldR.nomorResi !== r.nomorResi && isRealResi) {
            events.push({
              eventKey: `cust-rental-resi-${r.idRental}-${r.nomorResi}`,
              title: `🚚 Resi Dikirim · ${r.kodeBooking}`,
              body: `${r.namaKostum} dikirim via ${r.kurir} (Resi: ${r.nomorResi}).`,
              data: { route: "/dashboard", tab: "rent", kodeBooking: r.kodeBooking },
              channelId: NOTIFICATION_CHANNELS.transaksi,
              sourceLabel: "Auto-Sync Pengiriman",
            });
          } else if (oldR.statusBarang !== r.statusBarang) {
            events.push({
              eventKey: `cust-rental-stat-${r.idRental}-${r.statusBarang}`,
              title: `📦 Update Pesanan · ${r.kodeBooking}`,
              body: `${r.namaKostum} kini berstatus ${r.statusBarang}.`,
              data: { route: "/dashboard", tab: "rent", kodeBooking: r.kodeBooking },
              channelId: NOTIFICATION_CHANNELS.transaksi,
              sourceLabel: "Auto-Sync Pesanan",
            });
          }
        }
      }
    });
  }

  if (prev.repurposing && next.repurposing) {
    next.repurposing.forEach((rep) => {
      const oldRep = prev.repurposing?.get(rep.idRepurposing);
      if (ctx.isAdmin) {
        if (!oldRep) {
          events.push({
            eventKey: `rep-new-${rep.idRepurposing}`,
            title: `🔄 Pengajuan Alih Fungsi · ${rep.kodePengajuan}`,
            body: `${rep.karakter} (${rep.seri}) dari ${rep.namaPemilik} menunggu kurasi fisik.`,
            data: {
              route: "/admin",
              tab: "kurasi",
              kodePengajuan: rep.kodePengajuan,
            },
            channelId: NOTIFICATION_CHANNELS.kurasi,
            sourceLabel: "Auto-Sync Kurasi",
          });
        } else if (
          oldRep.status !== rep.status ||
          oldRep.gradeAdmin !== rep.gradeAdmin
        ) {
          events.push({
            eventKey: `rep-upd-${rep.idRepurposing}-${rep.status}-${rep.gradeAdmin}`,
            title: `✅ Kurasi Diperbarui · ${rep.kodePengajuan}`,
            body: `${rep.karakter} → ${rep.status} (${rep.gradeAdmin}).`,
            data: {
              route: "/admin",
              tab: "kurasi",
              kodePengajuan: rep.kodePengajuan,
            },
            channelId: NOTIFICATION_CHANNELS.kurasi,
            sourceLabel: "Auto-Sync Kurasi",
          });
        }
      } else if (
        (!rep.userId || rep.userId === ctx.userId) &&
        oldRep &&
        (oldRep.status !== rep.status || oldRep.gradeAdmin !== rep.gradeAdmin)
      ) {
        events.push({
          eventKey: `cust-rep-upd-${rep.idRepurposing}-${rep.status}-${rep.gradeAdmin}`,
          title: `🔄 Update Alih Fungsi · ${rep.kodePengajuan}`,
          body: `${rep.karakter}: ${rep.status} (${rep.gradeAdmin}).`,
          data: {
            route: "/dashboard",
            tab: "alih",
            kodePengajuan: rep.kodePengajuan,
          },
          channelId: NOTIFICATION_CHANNELS.kurasi,
          sourceLabel: "Auto-Sync Kurasi",
        });
      }
    });
  }

  if (prev.escrow && next.escrow) {
    next.escrow.forEach((esc) => {
      const oldEsc = prev.escrow?.get(esc.idEscrow);
      if (ctx.isAdmin) {
        if (!oldEsc) {
          events.push({
            eventKey: `esc-new-${esc.idEscrow}`,
            title: `🛡️ Escrow Masuk · ${esc.kodeEscrow}`,
            body: `${esc.jenisAlur} dari ${esc.namaPerental} (${esc.statusDana}).`,
            data: { route: "/admin", tab: "escrow", kodeEscrow: esc.kodeEscrow },
            channelId: NOTIFICATION_CHANNELS.transaksi,
            sourceLabel: "Auto-Sync Escrow",
          });
        } else if (oldEsc.statusDana !== esc.statusDana) {
          events.push({
            eventKey: `esc-upd-${esc.idEscrow}-${esc.statusDana}`,
            title: `💰 Update Escrow · ${esc.kodeEscrow}`,
            body: `${esc.jenisAlur} → ${esc.statusDana}.`,
            data: { route: "/admin", tab: "escrow", kodeEscrow: esc.kodeEscrow },
            channelId: NOTIFICATION_CHANNELS.transaksi,
            sourceLabel: "Auto-Sync Escrow",
          });
        }
      } else if (
        (!esc.userId || esc.userId === ctx.userId) &&
        oldEsc &&
        oldEsc.statusDana !== esc.statusDana
      ) {
        events.push({
          eventKey: `cust-esc-upd-${esc.idEscrow}-${esc.statusDana}`,
          title: `🛡️ Dana Escrow · ${esc.kodeEscrow}`,
          body: `${esc.jenisAlur}: ${esc.statusDana}.`,
          data: { route: "/dashboard", tab: "rent", kodeEscrow: esc.kodeEscrow },
          channelId: NOTIFICATION_CHANNELS.transaksi,
          sourceLabel: "Auto-Sync Escrow",
        });
      }
    });
  }

  if (prev.kostums && next.kostums) {
    next.kostums.forEach((k) => {
      const oldK = prev.kostums?.get(k.idKostum);
      if (ctx.isAdmin) {
        if (!oldK) {
          events.push({
            eventKey: `kostum-new-${k.idKostum}`,
            title: `🎭 Kostum Baru Ditambahkan`,
            body: `${k.namaKostum} aktif di katalog (${k.status ?? "tersedia"}).`,
            data: { route: "/admin", tab: "kostums", idKostum: k.idKostum },
            channelId: NOTIFICATION_CHANNELS.kurasi,
            sourceLabel: "Auto-Sync Katalog",
          });
        } else if (
          oldK.status !== k.status ||
          oldK.hargaSewa !== k.hargaSewa ||
          oldK.namaKostum !== k.namaKostum
        ) {
          events.push({
            eventKey: `kostum-upd-${k.idKostum}-${k.namaKostum}-${k.status ?? "tersedia"}-${k.hargaSewa}`,
            title: `✏️ Kostum Diperbarui · #${k.idKostum}`,
            body: `${k.namaKostum} (status: ${k.status ?? "tersedia"}).`,
            data: { route: "/admin", tab: "kostums", idKostum: k.idKostum },
            channelId: NOTIFICATION_CHANNELS.kurasi,
            sourceLabel: "Auto-Sync Katalog",
          });
        }
      } else if (!oldK && k.status === "tersedia") {
        events.push({
          eventKey: `cust-kostum-new-${k.idKostum}`,
          title: `🎭 Kostum Baru Tersedia`,
          body: `${k.namaKostum} kini siap disewa di katalog Chileorent.`,
          data: { route: `/kostum/${k.idKostum}`, idKostum: k.idKostum },
          channelId: NOTIFICATION_CHANNELS.kurasi,
          sourceLabel: "Auto-Sync Katalog",
        });
      }
    });

    if (ctx.isAdmin) {
      prev.kostums.forEach((oldK, id) => {
        if (!next.kostums?.has(id)) {
          events.push({
            eventKey: `kostum-del-${id}`,
            title: `🗑️ Kostum Dihapus · #${id}`,
            body: `${oldK.namaKostum} dihapus dari inventaris katalog.`,
            data: { route: "/admin", tab: "kostums" },
            channelId: NOTIFICATION_CHANNELS.kurasi,
            sourceLabel: "Auto-Sync Katalog",
          });
        }
      });
    }
  }

  return events;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { session, user, role, isAdmin, isLoading } = useAuth();
  const router = useRouter();

  const [registration, setRegistration] =
    useState<PushRegistrationResult | null>(null);
  const [registering, setRegistering] = useState(false);
  const [receivedLogs, setReceivedLogs] = useState<ReceivedNotificationLog[]>(
    []
  );
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [lastResponseTrace, setLastResponseTrace] =
    useState<NotificationRouteTrace | null>(null);
  const [latestBanner, setLatestBanner] =
    useState<ReceivedNotificationLog | null>(null);

  const handledResponseIdsRef = useRef<Set<string>>(new Set());
  const autoRegisteredUserRef = useRef<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotRef = useRef<OperationalSnapshot>({});
  const emittedEventKeysRef = useRef<Set<string>>(new Set());
  const syncingSnapshotRef = useRef(false);

  const dismissBanner = useCallback(() => {
    if (bannerTimerRef.current) {
      clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setLatestBanner(null);
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setReadNotificationIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const markAllNotificationsRead = useCallback(
    (extraIds: string[] = []) => {
      setReadNotificationIds((prev) => {
        const nextSet = new Set(prev);
        for (const item of receivedLogs) {
          nextSet.add(item.id);
        }
        for (const id of extraIds) {
          nextSet.add(id);
        }
        return Array.from(nextSet);
      });
    },
    [receivedLogs]
  );

  // Isolasi riwayat log & snapshot setiap kali akun/sesi berganti
  useEffect(() => {
    const currentId = user?.id ?? null;
    if (activeUserIdRef.current !== currentId) {
      activeUserIdRef.current = currentId;
      snapshotRef.current = {};
      emittedEventKeysRef.current.clear();
      setReceivedLogs([]);
      setReadNotificationIds([]);
      setLastResponseTrace(null);
      dismissBanner();
    }
  }, [dismissBanner, user?.id]);

  const showBannerWithAutoDismiss = useCallback(
    (entry: ReceivedNotificationLog) => {
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
      setLatestBanner(entry);
      bannerTimerRef.current = setTimeout(() => {
        setLatestBanner(null);
      }, 6500);
    },
    []
  );

  const recordLog = useCallback(
    (
      id: string,
      title: string,
      body: string,
      data: Record<string, unknown>,
      source: string,
      options?: { showBanner?: boolean; markAsRead?: boolean }
    ): ReceivedNotificationLog => {
      const resolvedRoute = resolveNotificationRoute(data, isAdmin);
      const entry: ReceivedNotificationLog = {
        id,
        title,
        body,
        data,
        resolvedRoute,
        source,
        receivedAt: formatClockTime(),
      };
      setReceivedLogs((prev) => [entry, ...prev].slice(0, 30));
      if (options?.markAsRead) {
        markNotificationRead(id);
      }
      if (options?.showBanner !== false) {
        showBannerWithAutoDismiss(entry);
      }
      return entry;
    },
    [isAdmin, markNotificationRead, showBannerWithAutoDismiss]
  );

  const routeFromNotificationData = useCallback(
    (
      data: Record<string, unknown>,
      meta?: { id?: string; title?: string; body?: string; navigate?: boolean }
    ): ResolvedNotificationRoute => {
      const resolved = resolveNotificationRoute(data, isAdmin);
      if (meta?.id) {
        markNotificationRead(meta.id);
      }
      setLastResponseTrace({
        id: generateNotificationLogId(),
        title: meta?.title || "Perutean Notifikasi",
        body:
          meta?.body ||
          `Payload diarahkan ke ${resolved.targetPath} (${resolved.label})`,
        actionIdentifier: Notifications.DEFAULT_ACTION_IDENTIFIER,
        data,
        resolved,
        handledAt: formatClockTime(),
      });
      dismissBanner();
      if (meta?.navigate !== false && session) {
        router.push(resolved.targetPath as RelativePathString);
      }
      return resolved;
    },
    [dismissBanner, isAdmin, markNotificationRead, router, session]
  );

  const recordSimulatedForeground = useCallback(
    (
      title: string,
      body: string,
      data: Record<string, unknown> = {},
      sourceLabel = "Simulasi Foreground Web/Local"
    ) => {
      return recordLog(
        generateNotificationLogId(),
        title,
        body,
        data,
        sourceLabel
      );
    },
    [recordLog]
  );

  const triggerAutoNotification = useCallback(
    async (input: AutoNotificationTriggerInput) => {
      if (input.eventKey) {
        if (emittedEventKeysRef.current.has(input.eventKey)) return;
        emittedEventKeysRef.current.add(input.eventKey);
      }

      const sourceLabel = input.sourceLabel || "Chileorent Auto-Sync";
      const payloadData: Record<string, unknown> = {
        ...(input.data ?? {}),
        source: sourceLabel,
        ...(input.eventKey ? { eventKey: input.eventKey } : {}),
      };

      if (input.showSystemNotification === false) {
        recordLog(
          generateNotificationLogId(),
          input.title,
          input.body,
          payloadData,
          sourceLabel,
          {
            showBanner: input.showBanner ?? false,
            markAsRead: input.markAsRead ?? true,
          }
        );
        return;
      }

      try {
        const res = await sendLocalNotificationNow({
          title: input.title,
          body: input.body,
          data: payloadData,
          channelId: input.channelId ?? NOTIFICATION_CHANNELS.transaksi,
        });
        if (res.mode === "web-simulated") {
          recordLog(
            res.identifier,
            input.title,
            input.body,
            payloadData,
            sourceLabel,
            {
              showBanner: input.showBanner ?? true,
              markAsRead: input.markAsRead ?? false,
            }
          );
        }
      } catch {
        recordLog(
          generateNotificationLogId(),
          input.title,
          input.body,
          payloadData,
          sourceLabel,
          {
            showBanner: input.showBanner ?? true,
            markAsRead: input.markAsRead ?? false,
          }
        );
      }
    },
    [recordLog]
  );

  const syncChangesNow = useCallback(async () => {
    if (
      isLoading ||
      !session ||
      !user ||
      !isSupabaseConfigured() ||
      syncingSnapshotRef.current
    ) {
      return;
    }

    syncingSnapshotRef.current = true;
    try {
      const [rentalsRes, repRes, escrowRes, kostumsRes] = await Promise.all([
        fetchRentals(isAdmin ? { includeAll: true } : { userId: user.id }),
        fetchRepurposing(isAdmin ? { includeAll: true } : { userId: user.id }),
        fetchEscrowTransactions(),
        fetchKostums(),
      ]);

      const prevSnapshot = snapshotRef.current;
      const nextSnapshot: OperationalSnapshot = {
        ...(rentalsRes.source === "supabase"
          ? { rentals: new Map(rentalsRes.data.map((r) => [r.idRental, r])) }
          : prevSnapshot.rentals
            ? { rentals: prevSnapshot.rentals }
            : {}),
        ...(repRes.source === "supabase"
          ? {
              repurposing: new Map(
                repRes.data.map((r) => [r.idRepurposing, r])
              ),
            }
          : prevSnapshot.repurposing
            ? { repurposing: prevSnapshot.repurposing }
            : {}),
        ...(escrowRes.source === "supabase"
          ? { escrow: new Map(escrowRes.data.map((e) => [e.idEscrow, e])) }
          : prevSnapshot.escrow
            ? { escrow: prevSnapshot.escrow }
            : {}),
        ...(kostumsRes.source === "supabase"
          ? { kostums: new Map(kostumsRes.data.map((k) => [k.idKostum, k])) }
          : prevSnapshot.kostums
            ? { kostums: prevSnapshot.kostums }
            : {}),
      };

      const events = detectOperationalChanges(prevSnapshot, nextSnapshot, {
        isAdmin,
        userId: user.id,
      });

      snapshotRef.current = nextSnapshot;

      for (const evt of events) {
        await triggerAutoNotification({
          eventKey: evt.eventKey,
          title: evt.title,
          body: evt.body,
          data: evt.data,
          channelId: evt.channelId,
          sourceLabel: evt.sourceLabel,
        });
      }
    } finally {
      syncingSnapshotRef.current = false;
    }
  }, [isAdmin, isLoading, session, triggerAutoNotification, user]);

  const refreshRegistration = useCallback(
    async (manualProjectId?: string): Promise<PushRegistrationResult> => {
      setRegistering(true);
      try {
        const callsign =
          user?.user_metadata?.callsign ||
          user?.email?.split("@")[0] ||
          "Pengguna Chileorent";
        const result = await registerForPushNotificationsAsync({
          userId: user?.id ?? null,
          role,
          callsign,
          manualProjectId,
        });
        setRegistration(result);
        return result;
      } finally {
        setRegistering(false);
      }
    },
    [role, user]
  );

  // Auto-registrasi token & channel notifikasi setelah session autentikasi siap
  useEffect(() => {
    if (isLoading || !session || !user) {
      autoRegisteredUserRef.current = null;
      return;
    }
    if (autoRegisteredUserRef.current === user.id) return;
    autoRegisteredUserRef.current = user.id;

    refreshRegistration().catch(() => {
      // Tetap aman saat offline / emulator
    });
  }, [isLoading, refreshRegistration, session, user]);

  // Monitor perubahan otomatis via Supabase Realtime, AppState foreground, & sinkronisasi berkala
  useEffect(() => {
    if (isLoading || !session || !user || !isSupabaseConfigured()) return;

    syncChangesNow().catch(() => {});

    const channel = supabase
      .channel(`chileorent-ops-${user.id}-${isAdmin ? "admin" : "customer"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rentals" },
        () => {
          syncChangesNow().catch(() => {});
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "repurposing" },
        () => {
          syncChangesNow().catch(() => {});
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "escrow_transactions" },
        () => {
          syncChangesNow().catch(() => {});
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "kostums" },
        () => {
          syncChangesNow().catch(() => {});
        }
      )
      .subscribe();

    const intervalId = setInterval(() => {
      if (AppState.currentState === "active") {
        syncChangesNow().catch(() => {});
      }
    }, 15000);

    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        syncChangesNow().catch(() => {});
      }
    });

    return () => {
      clearInterval(intervalId);
      appStateSub.remove();
      supabase.removeChannel(channel);
    };
  }, [isAdmin, isLoading, session, syncChangesNow, user]);

  // Handler terpadu untuk setiap interaksi/tap notifikasi (foreground, background, cold-start)
  const handleResponseObject = useCallback(
    (response: Notifications.NotificationResponse) => {
      const id = response.notification.request.identifier;
      if (handledResponseIdsRef.current.has(id)) return;
      handledResponseIdsRef.current.add(id);

      const content = response.notification.request.content;
      const data = (content.data as Record<string, unknown>) ?? {};
      const resolved = resolveNotificationRoute(data, isAdmin);

      markNotificationRead(id);
      setLastResponseTrace({
        id,
        title: content.title ?? "Notifikasi Chileorent",
        body: content.body ?? "",
        actionIdentifier: response.actionIdentifier,
        data,
        resolved,
        handledAt: formatClockTime(),
      });

      dismissBanner();
      if (session) {
        router.push(resolved.targetPath as RelativePathString);
      }

      if (Platform.OS !== "web") {
        Notifications.clearLastNotificationResponseAsync().catch(() => {});
      }
    },
    [dismissBanner, isAdmin, markNotificationRead, router, session]
  );

  // Global Listeners: Notifikasi Masuk + Respon Tap Notifikasi + Cold-Start Response
  useEffect(() => {
    if (Platform.OS === "web") return;

    let receivedSub: Notifications.EventSubscription | null = null;
    let responseSub: Notifications.EventSubscription | null = null;

    try {
      receivedSub = Notifications.addNotificationReceivedListener(
        (notification) => {
          const { identifier, content } = notification.request;
          const data = (content.data as Record<string, unknown>) ?? {};
          const source =
            typeof data.source === "string" ? data.source : "Expo Notifications";

          recordLog(
            identifier,
            content.title ?? "Notifikasi Chileorent",
            content.body ?? "",
            data,
            source
          );
          triggerHaptic("success");
        }
      );

      responseSub = Notifications.addNotificationResponseReceivedListener(
        (response) => {
          handleResponseObject(response);
        }
      );
    } catch {
      // Aman saat listener native tidak tersedia
    }

    return () => {
      receivedSub?.remove();
      responseSub?.remove();
    };
  }, [handleResponseObject, recordLog]);

  // Cek Cold-Start Notification Tap setelah AuthContext selesai memuat session
  useEffect(() => {
    if (Platform.OS === "web" || isLoading || !session) return;

    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          handleResponseObject(response);
        }
      })
      .catch(() => {});
  }, [handleResponseObject, isLoading, session]);

  const clearLogs = useCallback(() => {
    setReceivedLogs([]);
    setReadNotificationIds([]);
    setLastResponseTrace(null);
    dismissBanner();
  }, [dismissBanner]);

  const unreadRealtimeCount = receivedLogs.filter(
    (log) => !readNotificationIds.includes(log.id)
  ).length;

  return (
    <NotificationContext.Provider
      value={{
        registration,
        registering,
        receivedLogs,
        readNotificationIds,
        unreadRealtimeCount,
        lastResponseTrace,
        latestBanner,
        dismissBanner,
        markNotificationRead,
        markAllNotificationsRead,
        refreshRegistration,
        recordSimulatedForeground,
        triggerAutoNotification,
        syncChangesNow,
        routeFromNotificationData,
        clearLogs,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      "useNotifications harus digunakan di dalam NotificationProvider"
    );
  }
  return ctx;
}
