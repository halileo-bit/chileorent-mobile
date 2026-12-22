/* =========================================================
 * Pusat Notifikasi & Push Notifications (Modul 6)
 * Memenuhi 4 Kriteria Penilaian Modul 6:
 * 1. Pemberitahuan Lokal & Terjadwal
 * 2. Pendaftaran Token Push
 * 3. Pengujian Pemberitahuan Push Jarak Jauh
 * 4. Penerima Pemberitahuan & Perutean Dalam Aplikasi
 * ========================================================= */

import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { useAuth, useNotifications } from "@/context";
import {
  buildExpoPushPayloadJson,
  cancelAllScheduledNotifications,
  cancelScheduledNotification,
  copyTextWithFeedback,
  fetchRegisteredPushTokens,
  getPendingScheduledNotifications,
  NOTIFICATION_CHANNELS,
  scheduleNotificationInSeconds,
  sendLocalNotificationNow,
  sendRemoteExpoPushNotification,
  triggerHaptic,
} from "@/services";
import type {
  NotificationChannelId,
  PushTokenRecord,
  RemotePushSendResult,
  ScheduledItemSummary,
} from "@/services";
import { notificationStyles as styles } from "@/styles";

type Module6Tab = "local" | "token" | "remote" | "routing";

const ROUTE_PRESETS = [
  { label: "Kostum #1 (Frieren)", route: "/kostum/1", idKostum: 1 },
  { label: "Kostum #2 (Raiden)", route: "/kostum/2", idKostum: 2 },
  { label: "Katalog Sewa", route: "/catalog" },
  { label: "Dashboard Sewa", route: "/dashboard", tab: "rent" },
  { label: "Alih Fungsi", route: "/dashboard", tab: "alih" },
  { label: "Admin Control", route: "/admin" },
  { label: "Device Access", route: "/device-access" },
];

const LOCAL_TEMPLATES = [
  {
    key: "booking",
    label: "Booking Escrow",
    title: "🛡️ Booking Escrow Chileorent Terkonfirmasi",
    body: "Pembayaran Frieren (Size M) aman di Rekening Bersama. Cek resi di Dashboard!",
    route: "/dashboard",
    tab: "rent",
    channelId: NOTIFICATION_CHANNELS.transaksi,
  },
  {
    key: "reminder",
    label: "Pengingat H-1",
    title: "⏰ Pengingat Pengembalian Kostum Besok",
    body: "Kostum Raiden Shogun (Baal) dijadwalkan kembali besok sebelum pukul 17.00 WIB.",
    route: "/kostum/2",
    channelId: NOTIFICATION_CHANNELS.pengingat,
  },
  {
    key: "kurasi",
    label: "Kurasi Admin",
    title: "✅ Kurasi Alih Fungsi Lolos Grade A!",
    body: "Pengajuan Kafka Honkai Star Rail resmi disetujui masuk katalog Chileorent.",
    route: "/dashboard",
    tab: "alih",
    channelId: NOTIFICATION_CHANNELS.kurasi,
  },
];

export default function NotificationsScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const { user, role, isAdmin } = useAuth();
  const {
    registration,
    registering,
    receivedLogs,
    lastResponseTrace,
    refreshRegistration,
    recordSimulatedForeground,
    routeFromNotificationData,
    clearLogs,
  } = useNotifications();

  const initialTab: Module6Tab =
    params.tab === "token" ||
    params.tab === "remote" ||
    params.tab === "routing"
      ? params.tab
      : "local";

  const [selectedTab, setSelectedTab] = useState<Module6Tab | null>(null);
  const activeTab: Module6Tab = selectedTab ?? initialTab;

  // --- TAB 1: LOKAL & TERJADWAL ---
  const [localTitle, setLocalTitle] = useState(LOCAL_TEMPLATES[0].title);
  const [localBody, setLocalBody] = useState(LOCAL_TEMPLATES[0].body);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(3);
  const [selectedChannel, setSelectedChannel] =
    useState<NotificationChannelId>(NOTIFICATION_CHANNELS.transaksi);
  const [delaySeconds, setDelaySeconds] = useState<number>(5);
  const [pendingList, setPendingList] = useState<ScheduledItemSummary[]>([]);
  const [loadingPending, setLoadingPending] = useState(true);

  // --- TAB 2: TOKEN PUSH ---
  const [manualProjectId, setManualProjectId] = useState("");
  const [registeredTokens, setRegisteredTokens] = useState<PushTokenRecord[]>(
    []
  );
  const [tokensNote, setTokensNote] = useState<string | undefined>(undefined);

  // --- TAB 3: PUSH JARAK JAUH ---
  const [customTargetToken, setCustomTargetToken] = useState<string | null>(
    null
  );
  const [remoteTitle, setRemoteTitle] = useState(
    "🚀 Update Real-time Chileorent"
  );
  const [remoteBody, setRemoteBody] = useState(
    "Kostum impianmu tersedia! Ketuk notifikasi untuk membuka detail kostum."
  );
  const [remoteRouteIdx, setRemoteRouteIdx] = useState(1);
  const [sendingRemote, setSendingRemote] = useState(false);
  const [remoteResult, setRemoteResult] =
    useState<RemotePushSendResult | null>(null);

  const effectiveTargetToken =
    customTargetToken ?? registration?.expoPushToken ?? "";

  const loadPendingSchedules = useCallback(async () => {
    setLoadingPending(true);
    try {
      const items = await getPendingScheduledNotifications();
      setPendingList(items);
    } finally {
      setLoadingPending(false);
    }
  }, []);

  const loadTokenDirectory = useCallback(async () => {
    const res = await fetchRegisteredPushTokens();
    setRegisteredTokens(res.tokens);
    setTokensNote(res.errorMessage);
  }, []);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      getPendingScheduledNotifications(),
      fetchRegisteredPushTokens(),
    ])
      .then(([items, tokRes]) => {
        if (!mounted) return;
        setPendingList(items);
        setRegisteredTokens(tokRes.tokens);
        setTokensNote(tokRes.errorMessage);
      })
      .finally(() => {
        if (mounted) setLoadingPending(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const switchTab = async (tab: Module6Tab) => {
    await triggerHaptic("light");
    setSelectedTab(tab);
  };

  const buildSelectedDataPayload = (idx: number): Record<string, unknown> => {
    const preset = ROUTE_PRESETS[idx] ?? ROUTE_PRESETS[0];
    return {
      route: preset.route,
      ...(preset.idKostum ? { idKostum: preset.idKostum } : {}),
      ...(preset.tab ? { tab: preset.tab } : {}),
    };
  };

  // HANDLER TAB 1A: KIRIM INSTAN
  const handleSendLocalNow = async () => {
    if (!localTitle.trim() || !localBody.trim()) {
      await triggerHaptic("warning");
      Alert.alert("Input Kosong", "Judul dan isi pesan tidak boleh kosong.");
      return;
    }

    try {
      const dataPayload = buildSelectedDataPayload(selectedRouteIndex);
      const res = await sendLocalNotificationNow({
        title: localTitle.trim(),
        body: localBody.trim(),
        data: dataPayload,
        channelId: selectedChannel,
      });

      if (res.mode === "web-simulated") {
        recordSimulatedForeground(
          localTitle.trim(),
          localBody.trim(),
          dataPayload,
          "Lokal Instan (Mode Web)"
        );
      }

      await triggerHaptic("success");
      Alert.alert(
        res.mode === "native"
          ? "Notifikasi Lokal Terkirim"
          : "Simulasi Notifikasi Web",
        res.mode === "native"
          ? `ID: ${res.identifier}\nChannel: ${res.channelId}\nKetuk notifikasi di status bar untuk menguji perutean.`
          : "Browser Web menampilkan banner in-app simulasi. Buka di Android/iOS untuk melihat notifikasi sistem OS."
      );
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Mengirim", err?.message || "Cek izin notifikasi.");
    }
  };

  // HANDLER TAB 1B: JADWALKAN NOTIFIKASI
  const handleScheduleNotification = async () => {
    if (!localTitle.trim() || !localBody.trim()) {
      await triggerHaptic("warning");
      Alert.alert("Input Kosong", "Judul dan isi pesan tidak boleh kosong.");
      return;
    }

    try {
      const dataPayload = buildSelectedDataPayload(selectedRouteIndex);
      const res = await scheduleNotificationInSeconds({
        title: localTitle.trim(),
        body: localBody.trim(),
        seconds: delaySeconds,
        data: dataPayload,
        channelId: selectedChannel,
      });

      if (res.mode === "web-simulated") {
        setTimeout(() => {
          recordSimulatedForeground(
            localTitle.trim(),
            localBody.trim(),
            dataPayload,
            `Terjadwal ${delaySeconds} dtk (Mode Web)`
          );
        }, delaySeconds * 1000);
      } else {
        await loadPendingSchedules();
      }

      await triggerHaptic("success");
      Alert.alert(
        "Notifikasi Dijadwalkan",
        `Akan muncul dalam ${delaySeconds} detik (~pukul ${res.scheduledFor ?? "-"}).\nChannel: ${res.channelId}`
      );
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Menjadwalkan", err?.message || "Cek izin notifikasi.");
    }
  };

  const handleCancelOneSchedule = async (id: string) => {
    await cancelScheduledNotification(id);
    await triggerHaptic("light");
    await loadPendingSchedules();
  };

  const handleCancelAllSchedules = async () => {
    await cancelAllScheduledNotifications();
    await triggerHaptic("warning");
    await loadPendingSchedules();
  };

  // HANDLER TAB 2: REGISTRASI TOKEN PUSH
  const handleRegisterToken = async () => {
    try {
      const res = await refreshRegistration(manualProjectId);
      if (res.expoPushToken) {
        await triggerHaptic("success");
        setCustomTargetToken(res.expoPushToken);
      } else {
        await triggerHaptic("warning");
      }
      await loadTokenDirectory();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Info Registrasi Push",
        err?.message ||
          "Pendaftaran token membutuhkan perangkat fisik / Development Build."
      );
    }
  };

  // HANDLER TAB 3: KIRIM REMOTE PUSH
  const handleSendRemotePush = async () => {
    setSendingRemote(true);
    try {
      const dataPayload = buildSelectedDataPayload(remoteRouteIdx);
      const res = await sendRemoteExpoPushNotification({
        to: effectiveTargetToken,
        title: remoteTitle,
        body: remoteBody,
        data: dataPayload,
        channelId: NOTIFICATION_CHANNELS.transaksi,
      });
      setRemoteResult(res);
      await triggerHaptic(res.ok ? "success" : "error");
    } finally {
      setSendingRemote(false);
    }
  };

  const remotePayloadJson = buildExpoPushPayloadJson({
    to: effectiveTargetToken,
    title: remoteTitle,
    body: remoteBody,
    data: buildSelectedDataPayload(remoteRouteIdx),
    channelId: NOTIFICATION_CHANNELS.transaksi,
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* HEADER */}
        <View style={styles.headerCard}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>
                MODUL 6 · EXPO NOTIFICATIONS
              </Text>
            </View>
            <Text style={{ color: "#c7d2fe", fontSize: 11, fontWeight: "700" }}>
              {isAdmin ? "👑 Admin" : "🎭 Customer"} · {role}
            </Text>
          </View>
          <Text style={styles.headerTitle}>
            Pusat Notifikasi, Push Token &amp; Routing
          </Text>
          <Text style={styles.headerSubtitle}>
            {user?.email || "Sesi Terautentikasi"} · Kelola notifikasi lokal
            terjadwal, registrasi ExpoPushToken + Supabase, uji push jarak jauh,
            dan perutean deep-link dalam aplikasi.
          </Text>
        </View>

        {/* 4 TAB RUBRIK MODUL 6 */}
        <View style={styles.tabGrid}>
          {[
            { id: "local" as Module6Tab, label: "🔔 Lokal & Jadwal" },
            { id: "token" as Module6Tab, label: "🪪 Token Push" },
            { id: "remote" as Module6Tab, label: "🚀 Push Jarak Jauh" },
            {
              id: "routing" as Module6Tab,
              label: `🧭 Listener (${receivedLogs.length})`,
            },
          ].map((t) => (
            <Pressable
              key={t.id}
              style={[
                styles.tabBtn,
                activeTab === t.id && styles.tabBtnActive,
              ]}
              onPress={() => switchTab(t.id)}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === t.id && styles.tabTextActive,
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* ============================================================
         * TAB 1: PEMBERITAHUAN LOKAL & TERJADWAL
         * ============================================================ */}
        {activeTab === "local" && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                1. Pemberitahuan Lokal &amp; Terjadwal
              </Text>
              <Text style={styles.cardDesc}>
                Uji pemicu instan maupun penjadwalan berbasis interval detik (
                <Text style={styles.monoInline}>TIME_INTERVAL</Text>) menggunakan 3 Android Notification
                Channels khusus Chileorent.
              </Text>

              <Text style={styles.label}>TEMPLATE CEPAT CHILEORENT</Text>
              <View style={styles.chipRow}>
                {LOCAL_TEMPLATES.map((tpl) => (
                  <Pressable
                    key={tpl.key}
                    style={styles.chip}
                    onPress={() => {
                      triggerHaptic("light");
                      setLocalTitle(tpl.title);
                      setLocalBody(tpl.body);
                      setSelectedChannel(tpl.channelId);
                    }}
                  >
                    <Text style={styles.chipText}>{tpl.label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>JUDUL NOTIFIKASI</Text>
              <TextInput
                style={styles.input}
                value={localTitle}
                onChangeText={setLocalTitle}
                placeholder="Judul notifikasi..."
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>ISI PESAN</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={localBody}
                onChangeText={setLocalBody}
                placeholder="Isi notifikasi..."
                placeholderTextColor="#94a3b8"
                multiline
              />

              <Text style={styles.label}>ANDROID NOTIFICATION CHANNEL</Text>
              <View style={styles.chipRow}>
                {[
                  {
                    id: NOTIFICATION_CHANNELS.transaksi,
                    label: "Transaksi & Escrow (MAX)",
                  },
                  {
                    id: NOTIFICATION_CHANNELS.pengingat,
                    label: "Pengingat Jadwal (HIGH)",
                  },
                  {
                    id: NOTIFICATION_CHANNELS.kurasi,
                    label: "Kurasi Admin (DEFAULT)",
                  },
                ].map((ch) => (
                  <Pressable
                    key={ch.id}
                    style={[
                      styles.chip,
                      selectedChannel === ch.id && styles.chipActive,
                    ]}
                    onPress={() => {
                      triggerHaptic("light");
                      setSelectedChannel(ch.id);
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selectedChannel === ch.id && styles.chipTextActive,
                      ]}
                    >
                      {ch.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>
                PAYLOAD PERUTEAN SAAT NOTIFIKASI DIKETUK
              </Text>
              <View style={styles.chipRow}>
                {ROUTE_PRESETS.map((preset, idx) => (
                  <Pressable
                    key={`${preset.label}-${idx}`}
                    style={[
                      styles.chip,
                      selectedRouteIndex === idx && styles.chipActive,
                    ]}
                    onPress={() => {
                      triggerHaptic("light");
                      setSelectedRouteIndex(idx);
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selectedRouteIndex === idx && styles.chipTextActive,
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>JEDA PENJADWALAN</Text>
              <View style={styles.chipRow}>
                {[5, 15, 60].map((sec) => (
                  <Pressable
                    key={sec}
                    style={[
                      styles.chip,
                      delaySeconds === sec && styles.chipActive,
                    ]}
                    onPress={() => {
                      triggerHaptic("light");
                      setDelaySeconds(sec);
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        delaySeconds === sec && styles.chipTextActive,
                      ]}
                    >
                      {sec} Detik
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.btnRow}>
                <Pressable
                  style={styles.primaryBtn}
                  onPress={handleSendLocalNow}
                >
                  <Text style={styles.primaryBtnText}>⚡ Kirim Sekarang</Text>
                </Pressable>
                <Pressable
                  style={styles.emeraldBtn}
                  onPress={handleScheduleNotification}
                >
                  <Text style={styles.primaryBtnText}>
                    ⏰ Jadwalkan ({delaySeconds}d)
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* ANTREAN NOTIFIKASI TERJADWAL */}
            <View style={styles.card}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={styles.cardTitle}>
                  Antrean Notifikasi Terjadwal ({pendingList.length})
                </Text>
                <Pressable
                  onPress={() => {
                    triggerHaptic("light");
                    loadPendingSchedules();
                  }}
                >
                  <Text
                    style={{
                      color: "#4f46e5",
                      fontSize: 12,
                      fontWeight: "700",
                    }}
                  >
                    🔄 Refresh
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.cardDesc}>
                Menampilkan daftar pengingat aktif dari{" "}
                <Text style={styles.monoInline}>getAllScheduledNotificationsAsync()</Text>.
              </Text>

              {loadingPending ? (
                <ActivityIndicator color="#4f46e5" />
              ) : pendingList.length === 0 ? (
                <Text style={{ fontSize: 12, color: "#64748b" }}>
                  Belum ada antrean notifikasi terjadwal saat ini.
                </Text>
              ) : (
                <>
                  {pendingList.map((item) => (
                    <View key={item.identifier} style={styles.listItem}>
                      <Text style={styles.listTitle}>{item.title}</Text>
                      <Text style={styles.listBody}>{item.body}</Text>
                      <Text style={styles.listMeta}>
                        Trigger: {item.triggerDescription} · Rute:{" "}
                        {String(item.data.route ?? "/dashboard")}
                      </Text>
                      <View style={{ marginTop: 8, alignItems: "flex-start" }}>
                        <Pressable
                          style={styles.dangerBtn}
                          onPress={() =>
                            handleCancelOneSchedule(item.identifier)
                          }
                        >
                          <Text style={styles.dangerBtnText}>
                            Batalkan Jadwal Ini
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}

                  <Pressable
                    style={[styles.dangerBtn, { marginTop: 12 }]}
                    onPress={handleCancelAllSchedules}
                  >
                    <Text style={styles.dangerBtnText}>
                      Batalkan Semua Jadwal ({pendingList.length})
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          </>
        )}

        {/* ============================================================
         * TAB 2: PENDAFTARAN TOKEN PUSH
         * ============================================================ */}
        {activeTab === "token" && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>2. Pendaftaran Token Push</Text>
              <Text style={styles.cardDesc}>
                Meminta izin notifikasi runtime, menyiapkan Channel Android,
                mengambil <Text style={styles.monoInline}>ExponentPushToken</Text>, dan menyinkronkan ke
                tabel Supabase <Text style={styles.monoInline}>public.push_tokens</Text>.
              </Text>

              <Text style={styles.label}>
                EAS PROJECT ID (OPSIONAL / AUTO DARI APP.JSON)
              </Text>
              <TextInput
                style={styles.input}
                value={manualProjectId}
                onChangeText={setManualProjectId}
                placeholder="Kosongkan agar otomatis membaca konfigurasi Expo..."
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
              />

              <View style={styles.btnRow}>
                <Pressable
                  style={styles.primaryBtn}
                  onPress={handleRegisterToken}
                  disabled={registering}
                >
                  {registering ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      🪪 Daftarkan &amp; Sinkronkan Token Push
                    </Text>
                  )}
                </Pressable>
              </View>

              {registration && (
                <View
                  style={
                    registration.expoPushToken
                      ? styles.successBox
                      : styles.warnBox
                  }
                >
                  <Text
                    style={{
                      fontWeight: "800",
                      fontSize: 13,
                      color: "#0f172a",
                      marginBottom: 6,
                    }}
                  >
                    {registration.expoPushToken
                      ? "✅ Token Push Terdaftar"
                      : "⚠️ Status Registrasi Push Token"}
                  </Text>
                  <Text style={styles.listBody}>
                    • Izin OS: {registration.permissionStatus}
                  </Text>
                  <Text style={styles.listBody}>
                    • Perangkat Fisik:{" "}
                    {registration.isPhysicalDevice ? "Ya (Physical)" : "Emulator/Web"}
                  </Text>
                  <Text style={styles.listBody}>
                    • Android Channels:{" "}
                    {registration.channelsReady
                      ? "3 Channel Siap"
                      : "Fallback Channel Sistem (Expo Go / Web)"}
                  </Text>
                  <Text style={styles.listBody}>
                    • EAS Project ID: {registration.projectId ?? "(belum diset)"}
                  </Text>
                  <Text style={[styles.listBody, { marginTop: 4 }]}>
                    • Status: {registration.statusMessage}
                  </Text>
                  <Text style={styles.listBody}>
                    • Supabase Sync:{" "}
                    {registration.syncedToSupabase ? "Tersinkron ✅" : "Belum"}{" "}
                    ({registration.supabaseSyncMessage})
                  </Text>

                  {registration.environmentHint && (
                    <Text
                      style={{
                        marginTop: 8,
                        fontSize: 11,
                        color: "#92400e",
                        lineHeight: 16,
                      }}
                    >
                      Catatan: {registration.environmentHint}
                    </Text>
                  )}

                  {registration.expoPushToken && (
                    <View style={{ marginTop: 10, gap: 8 }}>
                      <Text selectable style={styles.monoText}>
                        {registration.expoPushToken}
                      </Text>
                      <Pressable
                        style={styles.secondaryBtn}
                        onPress={async () => {
                          const ok = await copyTextWithFeedback(
                            registration.expoPushToken ?? ""
                          );
                          if (ok) {
                            Alert.alert(
                              "Token Disalin",
                              "ExponentPushToken disalin ke clipboard."
                            );
                          }
                        }}
                      >
                        <Text style={styles.secondaryBtnText}>
                          📋 Salin ExponentPushToken
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* DIREKTORI TOKEN SUPABASE */}
            <View style={styles.card}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={styles.cardTitle}>
                  Perangkat Terdaftar di Supabase ({registeredTokens.length})
                </Text>
                <Pressable
                  onPress={() => {
                    triggerHaptic("light");
                    loadTokenDirectory();
                  }}
                >
                  <Text
                    style={{
                      color: "#4f46e5",
                      fontSize: 12,
                      fontWeight: "700",
                    }}
                  >
                    🔄 Refresh
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.cardDesc}>
                Menampilkan token Customer &amp; Admin yang tersimpan pada{" "}
                <Text style={styles.monoInline}>public.push_tokens</Text>.
              </Text>

              {tokensNote && (
                <Text
                  style={{ fontSize: 11, color: "#b45309", marginBottom: 6 }}
                >
                  Info: {tokensNote}
                </Text>
              )}

              {registeredTokens.length === 0 ? (
                <Text style={{ fontSize: 12, color: "#64748b" }}>
                  Belum ada token tersimpan di Supabase (atau perangkat berjalan
                  di Web/Emulator).
                </Text>
              ) : (
                registeredTokens.map((item) => (
                  <View key={item.expoPushToken} style={styles.listItem}>
                    <Text style={styles.listTitle}>
                      {item.callsign} ({item.role.toUpperCase()})
                    </Text>
                    <Text style={styles.listBody}>
                      {item.deviceName} · {item.platform}
                    </Text>
                    <Text selectable style={[styles.monoText, { marginTop: 4 }]}>
                      {item.expoPushToken}
                    </Text>
                    <View style={{ marginTop: 8, flexDirection: "row", gap: 8 }}>
                      <Pressable
                        style={styles.secondaryBtn}
                        onPress={() => {
                          triggerHaptic("light");
                          setCustomTargetToken(item.expoPushToken);
                          setSelectedTab("remote");
                        }}
                      >
                        <Text style={styles.secondaryBtnText}>
                          🚀 Gunakan di Uji Push
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        )}

        {/* ============================================================
         * TAB 3: PENGUJIAN PEMBERITAHUAN PUSH JARAK JAUH
         * ============================================================ */}
        {activeTab === "remote" && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                3. Pengujian Pemberitahuan Push Jarak Jauh
              </Text>
              <Text style={styles.cardDesc}>
                Mengirim HTTP POST langsung ke Expo Push API (
                <Text style={styles.monoInline}>https://exp.host/--/api/v2/push/send</Text>) dengan payload
                deep-link menuju halaman Chileorent.
              </Text>

              <Text style={styles.label}>TARGET EXPONENT PUSH TOKEN</Text>
              <TextInput
                style={styles.input}
                value={effectiveTargetToken}
                onChangeText={setCustomTargetToken}
                placeholder="ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
              />

              <Text style={styles.label}>JUDUL REMOTE PUSH</Text>
              <TextInput
                style={styles.input}
                value={remoteTitle}
                onChangeText={setRemoteTitle}
                placeholder="Judul push jarak jauh..."
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>ISI PESAN REMOTE PUSH</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={remoteBody}
                onChangeText={setRemoteBody}
                placeholder="Isi pesan push..."
                placeholderTextColor="#94a3b8"
                multiline
              />

              <Text style={styles.label}>TARGET ROUTE DEEP-LINK DALAM DATA</Text>
              <View style={styles.chipRow}>
                {ROUTE_PRESETS.map((preset, idx) => (
                  <Pressable
                    key={`remote-${preset.label}-${idx}`}
                    style={[
                      styles.chip,
                      remoteRouteIdx === idx && styles.chipActive,
                    ]}
                    onPress={() => {
                      triggerHaptic("light");
                      setRemoteRouteIdx(idx);
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        remoteRouteIdx === idx && styles.chipTextActive,
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.btnRow}>
                <Pressable
                  style={styles.primaryBtn}
                  onPress={handleSendRemotePush}
                  disabled={sendingRemote}
                >
                  {sendingRemote ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <Text style={styles.primaryBtnText}>
                      📡 Kirim Remote Push (exp.host)
                    </Text>
                  )}
                </Pressable>
              </View>

              {remoteResult && (
                <View
                  style={remoteResult.ok ? styles.successBox : styles.warnBox}
                >
                  <Text
                    style={{
                      fontWeight: "800",
                      fontSize: 13,
                      color: "#0f172a",
                      marginBottom: 4,
                    }}
                  >
                    {remoteResult.ok
                      ? "✅ Tiket Push Diterima Expo Server"
                      : "⚠️ Gagal Mengirim Remote Push"}
                  </Text>
                  <Text style={styles.listBody}>{remoteResult.message}</Text>
                  {remoteResult.ticketId && (
                    <Text style={styles.listMeta}>
                      Ticket ID: {remoteResult.ticketId} (Status:{" "}
                      {remoteResult.ticketStatus})
                    </Text>
                  )}
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                Payload JSON untuk Expo Push Notifications Tool
              </Text>
              <Text style={styles.cardDesc}>
                Salin JSON berikut untuk pengujian manual melalui web{" "}
                <Text style={styles.monoInline}>https://expo.dev/notifications</Text>.
              </Text>
              <View style={styles.infoBox}>
                <Text selectable style={styles.monoText}>
                  {remotePayloadJson}
                </Text>
              </View>
              <View style={{ marginTop: 10 }}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={async () => {
                    const ok = await copyTextWithFeedback(remotePayloadJson);
                    if (ok) {
                      Alert.alert(
                        "JSON Disalin",
                        "Payload siap ditempel di Expo Push Tool."
                      );
                    }
                  }}
                >
                  <Text style={styles.secondaryBtnText}>
                    📋 Salin JSON Payload Push
                  </Text>
                </Pressable>
              </View>
            </View>
          </>
        )}

        {/* ============================================================
         * TAB 4: PENERIMA PEMBERITAHUAN & PERUTEAN DALAM APLIKASI
         * ============================================================ */}
        {activeTab === "routing" && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                4. Penerima Pemberitahuan &amp; Perutean Dalam Aplikasi
              </Text>
              <Text style={styles.cardDesc}>
                Listener global di <Text style={styles.monoInline}>NotificationContext</Text> menangkap{" "}
                <Text style={styles.monoInline}>addNotificationReceivedListener</Text>,{" "}
                <Text style={styles.monoInline}>addNotificationResponseReceivedListener</Text>, dan{" "}
                <Text style={styles.monoInline}>getLastNotificationResponseAsync</Text> lalu meneruskan
                ke layar tujuan sambil mematuhi Role Guard sesi aktif.
              </Text>

              <Text style={styles.label}>
                SIMULATOR KETUK NOTIFIKASI (UJI PERUTEAN &amp; ROLE GUARD)
              </Text>
              <View style={styles.chipRow}>
                {ROUTE_PRESETS.map((preset, idx) => (
                  <Pressable
                    key={`sim-${preset.label}-${idx}`}
                    style={styles.chip}
                    onPress={async () => {
                      await triggerHaptic("medium");
                      const data = buildSelectedDataPayload(idx);
                      routeFromNotificationData(data, {
                        title: `Simulasi Tap: ${preset.label}`,
                        body: `Menavigasi ke ${preset.route}`,
                        navigate: true,
                      });
                    }}
                  >
                    <Text style={styles.chipText}>🧭 {preset.label}</Text>
                  </Pressable>
                ))}
              </View>

              {lastResponseTrace && (
                <View
                  style={
                    lastResponseTrace.resolved.guardApplied
                      ? styles.warnBox
                      : styles.successBox
                  }
                >
                  <Text
                    style={{
                      fontWeight: "800",
                      fontSize: 13,
                      color: "#0f172a",
                      marginBottom: 4,
                    }}
                  >
                    Jejak Respon Ketuk Terakhir ({lastResponseTrace.handledAt})
                  </Text>
                  <Text style={styles.listBody}>
                    • Judul: {lastResponseTrace.title}
                  </Text>
                  <Text style={styles.listBody}>
                    • Requested Route:{" "}
                    {lastResponseTrace.resolved.requestedPath}
                  </Text>
                  <Text style={styles.listBody}>
                    • Final Target Route:{" "}
                    {lastResponseTrace.resolved.targetPath} (
                    {lastResponseTrace.resolved.label})
                  </Text>
                  <Text style={styles.listBody}>
                    • Role Guard:{" "}
                    {lastResponseTrace.resolved.guardApplied
                      ? lastResponseTrace.resolved.guardNote
                      : "Lolos langsung sesuai role sesi aktif"}
                  </Text>
                  <Text selectable style={[styles.monoText, { marginTop: 6 }]}>
                    Data: {JSON.stringify(lastResponseTrace.data)}
                  </Text>
                </View>
              )}
            </View>

            {/* LOG NOTIFIKASI MASUK REAL-TIME */}
            <View style={styles.card}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={styles.cardTitle}>
                  Inbox Notifikasi Diterima ({receivedLogs.length})
                </Text>
                {receivedLogs.length > 0 && (
                  <Pressable
                    onPress={() => {
                      triggerHaptic("light");
                      clearLogs();
                    }}
                  >
                    <Text
                      style={{
                        color: "#dc2626",
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      Bersihkan Log
                    </Text>
                  </Pressable>
                )}
              </View>
              <Text style={styles.cardDesc}>
                Setiap notifikasi lokal atau push yang masuk saat aplikasi aktif
                tercatat otomatis di sini dan memunculkan banner in-app.
              </Text>

              {receivedLogs.length === 0 ? (
                <Text style={{ fontSize: 12, color: "#64748b" }}>
                  Belum ada notifikasi yang diterima pada sesi ini. Coba kirim
                  notifikasi lokal di Tab 1 atau push jarak jauh di Tab 3.
                </Text>
              ) : (
                receivedLogs.map((log) => (
                  <View key={log.id} style={styles.listItem}>
                    <Text style={styles.listTitle}>{log.title}</Text>
                    <Text style={styles.listBody}>{log.body}</Text>
                    <Text style={styles.listMeta}>
                      Diterima pukul {log.receivedAt} · Sumber: {log.source}
                    </Text>
                    <Text style={styles.listMeta}>
                      Tujuan Rute: {log.resolvedRoute.targetPath} (
                      {log.resolvedRoute.label})
                    </Text>
                    <View style={{ marginTop: 8, alignItems: "flex-start" }}>
                      <Pressable
                        style={styles.secondaryBtn}
                        onPress={() => {
                          triggerHaptic("medium");
                          routeFromNotificationData(log.data, {
                            title: log.title,
                            body: log.body,
                            navigate: true,
                          });
                        }}
                      >
                        <Text style={styles.secondaryBtnText}>
                          Buka {log.resolvedRoute.targetPath}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
