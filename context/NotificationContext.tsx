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
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import type { RelativePathString } from "expo-router";
import { useAuth } from "./AuthContext";
import {
  configureForegroundNotificationHandler,
  generateNotificationLogId,
  registerForPushNotificationsAsync,
  resolveNotificationRoute,
  triggerHaptic,
} from "@/services";
import type {
  PushRegistrationResult,
  ResolvedNotificationRoute,
} from "@/services";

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

export interface NotificationContextType {
  registration: PushRegistrationResult | null;
  registering: boolean;
  receivedLogs: ReceivedNotificationLog[];
  lastResponseTrace: NotificationRouteTrace | null;
  latestBanner: ReceivedNotificationLog | null;
  dismissBanner: () => void;
  refreshRegistration: (
    manualProjectId?: string
  ) => Promise<PushRegistrationResult>;
  recordSimulatedForeground: (
    title: string,
    body: string,
    data?: Record<string, unknown>,
    sourceLabel?: string
  ) => ReceivedNotificationLog;
  routeFromNotificationData: (
    data: Record<string, unknown>,
    meta?: { title?: string; body?: string; navigate?: boolean }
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

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { session, user, role, isAdmin, isLoading } = useAuth();
  const router = useRouter();

  const [registration, setRegistration] =
    useState<PushRegistrationResult | null>(null);
  const [registering, setRegistering] = useState(false);
  const [receivedLogs, setReceivedLogs] = useState<ReceivedNotificationLog[]>(
    []
  );
  const [lastResponseTrace, setLastResponseTrace] =
    useState<NotificationRouteTrace | null>(null);
  const [latestBanner, setLatestBanner] =
    useState<ReceivedNotificationLog | null>(null);

  const handledResponseIdsRef = useRef<Set<string>>(new Set());
  const autoRegisteredUserRef = useRef<string | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissBanner = useCallback(() => {
    if (bannerTimerRef.current) {
      clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setLatestBanner(null);
  }, []);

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
      source: string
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
      setReceivedLogs((prev) => [entry, ...prev].slice(0, 25));
      showBannerWithAutoDismiss(entry);
      return entry;
    },
    [isAdmin, showBannerWithAutoDismiss]
  );

  const routeFromNotificationData = useCallback(
    (
      data: Record<string, unknown>,
      meta?: { title?: string; body?: string; navigate?: boolean }
    ): ResolvedNotificationRoute => {
      const resolved = resolveNotificationRoute(data, isAdmin);
      setLastResponseTrace({
        id: generateNotificationLogId(),
        title: meta?.title || "Simulasi Perutean Notifikasi",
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
    [dismissBanner, isAdmin, router, session]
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

  // Handler terpadu untuk setiap interaksi/tap notifikasi (foreground, background, cold-start)
  const handleResponseObject = useCallback(
    (response: Notifications.NotificationResponse) => {
      const id = response.notification.request.identifier;
      if (handledResponseIdsRef.current.has(id)) return;
      handledResponseIdsRef.current.add(id);

      const content = response.notification.request.content;
      const data = (content.data as Record<string, unknown>) ?? {};
      const resolved = resolveNotificationRoute(data, isAdmin);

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
    [dismissBanner, isAdmin, router, session]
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
    setLastResponseTrace(null);
    dismissBanner();
  }, [dismissBanner]);

  return (
    <NotificationContext.Provider
      value={{
        registration,
        registering,
        receivedLogs,
        lastResponseTrace,
        latestBanner,
        dismissBanner,
        refreshRegistration,
        recordSimulatedForeground,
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
