/* =========================================================
 * Layanan Pemberitahuan & Push (Modul 6)
 * 1. Pemberitahuan Lokal & Terjadwal (instant & TIME_INTERVAL)
 * 2. Pendaftaran Token Push (Permissions, Channel Android,
 *    ExpoPushToken, & sinkronisasi ke tabel public.push_tokens)
 * 3. Pengujian Pemberitahuan Push Jarak Jauh (Expo Push API)
 * 4. Resolusi Rute Dalam Aplikasi (Role-Aware Deep-Link Routing)
 * ========================================================= */

import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { isSupabaseConfigured, supabase } from "@/lib";

export const NOTIFICATION_CHANNELS = {
  transaksi: "chileorent-transaksi",
  pengingat: "chileorent-pengingat",
  kurasi: "chileorent-kurasi",
} as const;

export type NotificationChannelKey = keyof typeof NOTIFICATION_CHANNELS;
export type NotificationChannelId =
  (typeof NOTIFICATION_CHANNELS)[NotificationChannelKey];

export interface LocalNotificationPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
  channelId?: NotificationChannelId;
}

export interface ScheduledNotificationPayload
  extends LocalNotificationPayload {
  seconds: number;
  repeats?: boolean;
}

export interface LocalDispatchResult {
  identifier: string;
  mode: "native" | "web-simulated";
  channelId: NotificationChannelId;
  scheduledFor?: string;
}

export interface ScheduledItemSummary {
  identifier: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  triggerDescription: string;
}

export interface PushTokenRecord {
  idToken?: number;
  expoPushToken: string;
  devicePushToken?: string | null;
  userId?: string | null;
  callsign: string;
  role: "admin" | "customer";
  platform: string;
  deviceName: string;
  updatedAt?: string;
}

export interface PushRegistrationResult {
  permissionStatus: string;
  isPhysicalDevice: boolean;
  channelsReady: boolean;
  projectId: string | null;
  expoPushToken: string | null;
  devicePushToken: string | null;
  syncedToSupabase: boolean;
  supabaseSyncMessage: string;
  statusMessage: string;
  environmentHint?: string;
}

export interface RemotePushSendParams {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  channelId?: NotificationChannelId;
}

export interface RemotePushSendResult {
  ok: boolean;
  httpStatus?: number;
  ticketId?: string;
  ticketStatus?: string;
  message: string;
  rawResponse?: unknown;
}

export interface ResolvedNotificationRoute {
  requestedPath: string;
  targetPath: string;
  guardApplied: boolean;
  guardNote?: string;
  label: string;
}

let foregroundHandlerConfigured = false;

export function generateNotificationLogId(): string {
  return `ntf-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
}

/**
 * Mengonfigurasi perilaku notifikasi saat aplikasi berada di foreground.
 */
export function configureForegroundNotificationHandler(): void {
  if (foregroundHandlerConfigured || Platform.OS === "web") return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    foregroundHandlerConfigured = true;
  } catch {
    // Aman dilewati di environment non-native
  }
}

/**
 * Membuat Notification Channels khusus Android agar prioritas transaksi,
 * pengingat jadwal sewa, dan kurasi admin dibedakan sistem OS.
 */
export async function ensureNotificationChannelsAsync(): Promise<boolean> {
  if (Platform.OS !== "android") return Platform.OS !== "web";

  try {
    await Notifications.setNotificationChannelAsync(
      NOTIFICATION_CHANNELS.transaksi,
      {
        name: "Transaksi Sewa & Escrow",
        description:
          "Notifikasi konfirmasi booking sewa, DP, pelepasan Escrow, dan nomor resi.",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#4f46e5",
        sound: "default",
      }
    );

    await Notifications.setNotificationChannelAsync(
      NOTIFICATION_CHANNELS.pengingat,
      {
        name: "Pengingat Jadwal Sewa",
        description:
          "Pengingat otomatis jadwal pengiriman H-1 dan pengembalian kostum.",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: "#059669",
        sound: "default",
      }
    );

    await Notifications.setNotificationChannelAsync(
      NOTIFICATION_CHANNELS.kurasi,
      {
        name: "Kurasi Alih Fungsi & Admin",
        description:
          "Pembaruan status kurasi Grade A/B/C alih fungsi dan kontrol inventaris.",
        importance: Notifications.AndroidImportance.DEFAULT,
        vibrationPattern: [0, 250],
        lightColor: "#d97706",
        sound: "default",
      }
    );

    return true;
  } catch {
    // Pada Expo Go Android SDK tertentu, NotificationsChannelsProvider tidak tersedia;
    // notifikasi lokal tetap berjalan memakai default/fallback channel sistem OS.
    return false;
  }
}

/**
 * Memastikan izin notifikasi telah diberikan pengguna pada runtime.
 */
export async function requestNotificationPermissionAsync(): Promise<string> {
  if (Platform.OS === "web") {
    return "web-unsupported";
  }

  try {
    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;

    if (existing.status !== "granted") {
      const requested = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
      finalStatus = requested.status;
    }

    return finalStatus;
  } catch {
    return "denied";
  }
}

/**
 * Mengirim notifikasi lokal seketika (trigger instan).
 */
export async function sendLocalNotificationNow(
  payload: LocalNotificationPayload
): Promise<LocalDispatchResult> {
  const channelId = payload.channelId ?? NOTIFICATION_CHANNELS.transaksi;

  if (Platform.OS === "web") {
    return {
      identifier: generateNotificationLogId(),
      mode: "web-simulated",
      channelId,
    };
  }

  const channelsReady = await ensureNotificationChannelsAsync();
  const status = await requestNotificationPermissionAsync();
  if (status !== "granted") {
    throw new Error(
      "Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan perangkat."
    );
  }

  const trigger: Notifications.NotificationTriggerInput =
    Platform.OS === "android" && channelsReady ? { channelId } : null;

  const identifier = await Notifications.scheduleNotificationAsync({
    content: {
      title: payload.title,
      body: payload.body,
      data: {
        ...(payload.data ?? {}),
        source: "local-instant",
        channelId,
      },
      sound: "default",
    },
    trigger,
  });

  return {
    identifier,
    mode: "native",
    channelId,
  };
}

/**
 * Menjadwalkan notifikasi lokal berdasarkan interval detik (TIME_INTERVAL).
 */
export async function scheduleNotificationInSeconds(
  payload: ScheduledNotificationPayload
): Promise<LocalDispatchResult> {
  const channelId = payload.channelId ?? NOTIFICATION_CHANNELS.pengingat;
  const safeSeconds = Math.max(1, Math.round(payload.seconds));
  const scheduledFor = new Date(
    Date.now() + safeSeconds * 1000
  ).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  if (Platform.OS === "web") {
    return {
      identifier: generateNotificationLogId(),
      mode: "web-simulated",
      channelId,
      scheduledFor,
    };
  }

  const channelsReady = await ensureNotificationChannelsAsync();
  const status = await requestNotificationPermissionAsync();
  if (status !== "granted") {
    throw new Error(
      "Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan perangkat."
    );
  }

  const trigger: Notifications.TimeIntervalTriggerInput = {
    type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
    seconds: safeSeconds,
    repeats: Boolean(payload.repeats),
    ...(Platform.OS === "android" && channelsReady ? { channelId } : {}),
  };

  const identifier = await Notifications.scheduleNotificationAsync({
    content: {
      title: payload.title,
      body: payload.body,
      data: {
        ...(payload.data ?? {}),
        source: "local-scheduled",
        seconds: safeSeconds,
        channelId,
      },
      sound: "default",
    },
    trigger,
  });

  return {
    identifier,
    mode: "native",
    channelId,
    scheduledFor,
  };
}

/**
 * Membaca daftar notifikasi lokal yang masih menunggu jadwal eksekusi.
 */
export async function getPendingScheduledNotifications(): Promise<
  ScheduledItemSummary[]
> {
  if (Platform.OS === "web") return [];

  try {
    const list = await Notifications.getAllScheduledNotificationsAsync();
    return list.map((item) => {
      const triggerAny = item.trigger as unknown as Record<string, unknown> | null;
      const secs =
        triggerAny && typeof triggerAny.seconds === "number"
          ? `Setiap / dalam ${triggerAny.seconds} dtk`
          : String(triggerAny?.type ?? "Terjadwal");

      return {
        identifier: item.identifier,
        title: item.content.title ?? "(Tanpa Judul)",
        body: item.content.body ?? "",
        data: (item.content.data as Record<string, unknown>) ?? {},
        triggerDescription: secs,
      };
    });
  } catch {
    return [];
  }
}

export async function cancelScheduledNotification(
  identifier: string
): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // Aman dilewati
  }
}

export async function cancelAllScheduledNotifications(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Aman dilewati
  }
}

/**
 * Mengambil Project ID EAS dari konfigurasi Expo (jika tersedia).
 */
export function resolveExpoProjectId(manualProjectId?: string): string | null {
  const custom = manualProjectId?.trim();
  if (custom) return custom;

  const extraProjectId = (
    Constants?.expoConfig?.extra as { eas?: { projectId?: string } } | undefined
  )?.eas?.projectId;
  const easProjectId = Constants?.easConfig?.projectId;

  return extraProjectId || easProjectId || null;
}

/**
 * Menyimpan Expo Push Token milik sesi aktif ke tabel public.push_tokens Supabase.
 */
async function syncPushTokenToSupabase(
  record: PushTokenRecord
): Promise<{ synced: boolean; message: string }> {
  if (!isSupabaseConfigured()) {
    return {
      synced: false,
      message: "Supabase belum dikonfigurasi di .env (hanya tersimpan lokal).",
    };
  }

  try {
    const payload = {
      expo_push_token: record.expoPushToken,
      device_push_token: record.devicePushToken ?? null,
      user_id: record.userId ?? null,
      callsign: record.callsign,
      role: record.role,
      platform: record.platform,
      device_name: record.deviceName,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("push_tokens")
      .upsert(payload, { onConflict: "expo_push_token" });

    if (error) {
      if (error.code === "PGRST205") {
        return {
          synced: false,
          message:
            "Tabel 'push_tokens' belum dibuat di Supabase. Jalankan ulang supabase/schema.sql.",
        };
      }
      return {
        synced: false,
        message: `Gagal sinkronisasi ke Supabase: ${error.message}`,
      };
    }

    return {
      synced: true,
      message: "Token berhasil disimpan ke tabel Supabase public.push_tokens.",
    };
  } catch (err: any) {
    return {
      synced: false,
      message: err?.message || "Gagal menghubungi Supabase saat menyimpan token.",
    };
  }
}

/**
 * Mendaftarkan perangkat untuk Push Notifications (Permission, Android Channels,
 * ExpoPushToken, & Sinkronisasi ke Supabase).
 */
export async function registerForPushNotificationsAsync(params?: {
  userId?: string | null;
  role?: "admin" | "customer";
  callsign?: string;
  manualProjectId?: string;
}): Promise<PushRegistrationResult> {
  const isPhysicalDevice = Device.isDevice;
  const projectId = resolveExpoProjectId(params?.manualProjectId);
  const deviceName =
    [Device.brand, Device.modelName].filter(Boolean).join(" ") ||
    `${Platform.OS.toUpperCase()} Device`;

  if (Platform.OS === "web") {
    return {
      permissionStatus: "web-unsupported",
      isPhysicalDevice,
      channelsReady: false,
      projectId,
      expoPushToken: null,
      devicePushToken: null,
      syncedToSupabase: false,
      supabaseSyncMessage: "Push native tidak aktif pada mode browser Web.",
      statusMessage:
        "Mode Web terdeteksi. Gunakan perangkat Android/iOS (Development Build / iOS) untuk mengambil ExponentPushToken.",
      environmentHint:
        "Simulasi notifikasi lokal & route listener tetap dapat diuji di browser.",
    };
  }

  const channelsReady = await ensureNotificationChannelsAsync();
  const permissionStatus = await requestNotificationPermissionAsync();

  if (permissionStatus !== "granted") {
    return {
      permissionStatus,
      isPhysicalDevice,
      channelsReady,
      projectId,
      expoPushToken: null,
      devicePushToken: null,
      syncedToSupabase: false,
      supabaseSyncMessage: "Menunggu izin notifikasi.",
      statusMessage:
        "Izin notifikasi belum diberikan oleh pengguna (permission !== granted).",
    };
  }

  if (!isPhysicalDevice) {
    return {
      permissionStatus,
      isPhysicalDevice: false,
      channelsReady,
      projectId,
      expoPushToken: null,
      devicePushToken: null,
      syncedToSupabase: false,
      supabaseSyncMessage: "Emulator/Simulator tidak memiliki APNs/FCM token.",
      statusMessage:
        "Perangkat adalah Emulator/Simulator. Notifikasi lokal & terjadwal tetap berjalan, namun ExpoPushToken membutuhkan perangkat fisik.",
    };
  }

  let expoPushToken: string | null = null;
  let devicePushToken: string | null = null;
  let environmentHint: string | undefined;

  try {
    const tokenRes = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    expoPushToken = tokenRes.data;
  } catch (err: any) {
    const rawMsg = String(err?.message || err || "");
    const lower = rawMsg.toLowerCase();

    if (lower.includes("expo go") || lower.includes("removed from expo go")) {
      environmentHint =
        "Expo SDK 53+ menonaktifkan remote push di Expo Go Android. Gunakan EAS Development Build (`npx expo run:android` / `eas build --profile development`) untuk mengambil ExponentPushToken Android, sementara notifikasi lokal, terjadwal, dan perutean tetap berfungsi di Expo Go.";
    } else if (lower.includes("projectid")) {
      environmentHint =
        "EAS projectId belum ditemukan di app.json (extra.eas.projectId). Isi Project ID secara manual atau jalankan `eas project:init`.";
    } else {
      environmentHint = rawMsg;
    }
  }

  try {
    const nativeToken = await Notifications.getDevicePushTokenAsync();
    if (nativeToken?.data) {
      devicePushToken = String(nativeToken.data);
    }
  } catch {
    // Opsional untuk diagnostik FCM/APNs
  }

  if (!expoPushToken) {
    return {
      permissionStatus,
      isPhysicalDevice,
      channelsReady,
      projectId,
      expoPushToken: null,
      devicePushToken,
      syncedToSupabase: false,
      supabaseSyncMessage: "Tidak ada ExpoPushToken untuk disinkronkan.",
      statusMessage: channelsReady
        ? "Izin & Android Notification Channels aktif, namun ExpoPushToken belum dapat diterbitkan pada environment saat ini."
        : "Izin notifikasi aktif (memakai fallback channel sistem Expo Go), namun ExpoPushToken membutuhkan Development Build.",
      environmentHint:
        environmentHint ??
        (Platform.OS === "android" && !channelsReady
          ? "Expo Go Android SDK 57 membatasi NotificationsChannelsProvider & remote push. Notifikasi lokal/terjadwal tetap berjalan, sedangkan custom channels & ExponentPushToken penuh aktif di Development Build."
          : undefined),
    };
  }

  const syncRes = await syncPushTokenToSupabase({
    expoPushToken,
    devicePushToken,
    userId: params?.userId ?? null,
    callsign: params?.callsign?.trim() || "Pengguna Chileorent",
    role: params?.role ?? "customer",
    platform: Platform.OS,
    deviceName,
  });

  return {
    permissionStatus,
    isPhysicalDevice,
    channelsReady,
    projectId,
    expoPushToken,
    devicePushToken,
    syncedToSupabase: syncRes.synced,
    supabaseSyncMessage: syncRes.message,
    statusMessage: `ExponentPushToken berhasil didaftarkan (${expoPushToken.slice(0, 26)}...).`,
    environmentHint,
  };
}

/**
 * Mengambil daftar perangkat yang telah mendaftarkan token ke Supabase.
 */
export async function fetchRegisteredPushTokens(): Promise<{
  tokens: PushTokenRecord[];
  errorMessage?: string;
}> {
  if (!isSupabaseConfigured()) {
    return { tokens: [], errorMessage: "Supabase belum dikonfigurasi." };
  }

  try {
    const { data, error } = await supabase
      .from("push_tokens")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(20);

    if (error) {
      return { tokens: [], errorMessage: error.message };
    }

    const mapped: PushTokenRecord[] = (data ?? []).map((row: any) => ({
      idToken: row.id_token,
      expoPushToken: row.expo_push_token,
      devicePushToken: row.device_push_token,
      userId: row.user_id,
      callsign: row.callsign ?? "Pengguna",
      role: row.role === "admin" ? "admin" : "customer",
      platform: row.platform ?? "unknown",
      deviceName: row.device_name ?? "Perangkat Mobile",
      updatedAt: row.updated_at,
    }));

    return { tokens: mapped };
  } catch (err: any) {
    return {
      tokens: [],
      errorMessage: err?.message || "Gagal memuat daftar token push.",
    };
  }
}

/**
 * Mengirim Remote Push Notification melalui Expo Push API
 * (https://exp.host/--/api/v2/push/send).
 */
export async function sendRemoteExpoPushNotification(
  params: RemotePushSendParams
): Promise<RemotePushSendResult> {
  const token = params.to.trim();
  const isExpoToken =
    token.startsWith("ExponentPushToken[") ||
    token.startsWith("ExpoPushToken[");

  if (!isExpoToken) {
    return {
      ok: false,
      message:
        "Format token tidak valid. Gunakan format ExponentPushToken[xxxxxx].",
    };
  }

  if (!params.title.trim() || !params.body.trim()) {
    return {
      ok: false,
      message: "Judul dan isi pesan push tidak boleh kosong.",
    };
  }

  const messagePayload = {
    to: token,
    sound: "default",
    title: params.title.trim(),
    body: params.body.trim(),
    channelId: params.channelId ?? NOTIFICATION_CHANNELS.transaksi,
    data: {
      ...(params.data ?? {}),
      source: "remote-expo-push",
    },
  };

  try {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messagePayload),
    });

    const json = await response.json();
    const ticket = Array.isArray(json?.data) ? json.data[0] : json?.data;

    if (!response.ok || ticket?.status === "error") {
      return {
        ok: false,
        httpStatus: response.status,
        ticketStatus: ticket?.status ?? "error",
        ticketId: ticket?.id,
        message:
          ticket?.message ||
          json?.errors?.[0]?.message ||
          `HTTP ${response.status} saat mengirim push ke Expo Push Service.`,
        rawResponse: json,
      };
    }

    return {
      ok: true,
      httpStatus: response.status,
      ticketStatus: ticket?.status ?? "ok",
      ticketId: ticket?.id,
      message: `Tiket push diterima server Expo (${ticket?.id ?? "ok"}).`,
      rawResponse: json,
    };
  } catch (err: any) {
    return {
      ok: false,
      message:
        err?.message || "Gagal menghubungi server https://exp.host/--/api/v2/push/send.",
    };
  }
}

export interface RolePushDispatchParams {
  targetRole: "admin" | "customer";
  targetUserId?: string | null;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  channelId?: NotificationChannelId;
  excludeToken?: string | null;
}

/**
 * Mengirim push notification otomatis ke token perangkat ber-role target
 * di tabel public.push_tokens (non-blocking).
 */
export async function notifyPushTokensByRoleAsync(
  params: RolePushDispatchParams
): Promise<number> {
  if (!isSupabaseConfigured()) return 0;

  try {
    const { tokens } = await fetchRegisteredPushTokens();
    const exclude = params.excludeToken?.trim();
    const roleMatches = tokens.filter(
      (t) =>
        t.role === params.targetRole &&
        Boolean(t.expoPushToken) &&
        (!exclude || t.expoPushToken !== exclude)
    );

    const userMatches = params.targetUserId
      ? roleMatches.filter((t) => t.userId === params.targetUserId)
      : [];
    const targets = (userMatches.length > 0 ? userMatches : roleMatches).slice(
      0,
      10
    );

    if (targets.length === 0) return 0;

    const results = await Promise.allSettled(
      targets.map((target) =>
        sendRemoteExpoPushNotification({
          to: target.expoPushToken,
          title: params.title,
          body: params.body,
          data: params.data,
          channelId: params.channelId ?? NOTIFICATION_CHANNELS.transaksi,
        })
      )
    );

    return results.filter(
      (r) => r.status === "fulfilled" && r.value.ok
    ).length;
  } catch {
    return 0;
  }
}

export function buildExpoPushPayloadJson(
  params: RemotePushSendParams
): string {
  return JSON.stringify(
    {
      to: params.to.trim() || "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]",
      sound: "default",
      title: params.title.trim(),
      body: params.body.trim(),
      channelId: params.channelId ?? NOTIFICATION_CHANNELS.transaksi,
      data: params.data ?? { route: "/kostum/1", idKostum: 1 },
    },
    null,
    2
  );
}

/**
 * Menerjemahkan payload `data` notifikasi menjadi rute Expo Router
 * yang menghormati Session Role Guard (Admin vs Customer).
 */
export function resolveNotificationRoute(
  data: Record<string, unknown> | undefined | null,
  isAdmin: boolean
): ResolvedNotificationRoute {
  const safeData = data ?? {};
  const rawRoute =
    typeof safeData.route === "string"
      ? safeData.route.trim()
      : typeof safeData.screen === "string"
        ? safeData.screen.trim()
        : "";
  const idKostumRaw = safeData.idKostum;
  const tabParam =
    typeof safeData.tab === "string" ? safeData.tab.trim() : "";

  let requestedPath = rawRoute;
  if (!requestedPath && idKostumRaw !== undefined && idKostumRaw !== null) {
    requestedPath = `/kostum/${String(idKostumRaw)}`;
  }
  if (!requestedPath) {
    requestedPath = isAdmin ? "/admin" : "/dashboard";
  }

  if (!requestedPath.startsWith("/")) {
    requestedPath = `/${requestedPath}`;
  }

  // Tambahkan parameter tab bila relevan dan belum ada di query string
  if (
    tabParam &&
    !requestedPath.includes("?") &&
    (requestedPath === "/dashboard" ||
      requestedPath === "/device-access" ||
      requestedPath === "/notifications" ||
      requestedPath === "/admin")
  ) {
    requestedPath = `${requestedPath}?tab=${encodeURIComponent(tabParam)}`;
  }

  // Evaluasi Role Guard agar tap notifikasi tidak memicu loop/blokir
  const basePath = requestedPath.split("?")[0];

  if (basePath === "/admin" && !isAdmin) {
    return {
      requestedPath,
      targetPath: "/dashboard",
      guardApplied: true,
      guardNote:
        "Sesi Customer tidak memiliki akses ke /admin; dialihkan aman ke /dashboard.",
      label: "Dashboard Customer (Role Guard)",
    };
  }

  const isCustomerRoute =
    basePath === "/" ||
    basePath === "/index" ||
    basePath === "/catalog" ||
    basePath === "/alih-fungsi" ||
    basePath === "/dashboard";

  if (isCustomerRoute && isAdmin) {
    return {
      requestedPath,
      targetPath: "/admin",
      guardApplied: true,
      guardNote:
        "Sesi Admin fokus pada Admin Control Center; dialihkan otomatis ke /admin.",
      label: "Admin Control Center (Role Guard)",
    };
  }

  if (basePath.startsWith("/kostum/")) {
    return {
      requestedPath,
      targetPath: requestedPath,
      guardApplied: false,
      label: `Detail Kostum (${basePath})`,
    };
  }

  const labelMap: Record<string, string> = {
    "/": "Beranda Chileorent",
    "/catalog": "Katalog Sewa Multi-Filter",
    "/alih-fungsi": "Pengajuan Alih Fungsi (0–8%)",
    "/dashboard": "Dashboard Customer",
    "/admin": "Admin Control Center",
    "/device-access": "Verifikasi QC & COD",
    "/notifications": "Notifikasi",
  };

  return {
    requestedPath,
    targetPath: requestedPath,
    guardApplied: false,
    label: labelMap[basePath] ?? basePath,
  };
}
