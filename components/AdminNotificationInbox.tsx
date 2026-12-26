/* =========================================================
 * Log Notifikasi Otomatis Admin Chileorent
 * Menampilkan pembaruan otomatis saat terjadi perubahan pada:
 * - Pesanan masuk, pelunasan DP, & pengiriman resi
 * - Pengajuan alih fungsi baru & hasil kurasi Grade A/B/C
 * - Transaksi Escrow menunggu approval Admin
 * - Perubahan inventaris katalog kostum
 * ========================================================= */

import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useNotifications } from "@/context/NotificationContext";
import type { ReceivedNotificationLog } from "@/context/NotificationContext";
import { formatRupiah } from "@/functions";
import {
  fetchEscrowTransactions,
  fetchKostums,
  fetchRentals,
  fetchRepurposing,
  triggerHaptic,
} from "@/services";
import type {
  EscrowTransaction,
  RentalRecord,
  RepurposingRecord,
} from "@/types";

type AdminNotifCategory =
  | "all"
  | "action_required"
  | "pesanan"
  | "kurasi_escrow"
  | "katalog";

type AdminFeedCategory = Exclude<AdminNotifCategory, "all" | "action_required">;

interface AdminNotifItem {
  id: string;
  category: AdminFeedCategory;
  needsAction?: boolean;
  icon: string;
  iconBg: string;
  badgeLabel: string;
  badgeBg: string;
  badgeColor: string;
  title: string;
  body: string;
  timestampLabel: string;
  actionLabel: string;
  routeData: Record<string, unknown>;
  defaultRead?: boolean;
}

const FILTER_TABS: { key: AdminNotifCategory; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "action_required", label: "Perlu Aksi" },
  { key: "pesanan", label: "Pesanan" },
  { key: "kurasi_escrow", label: "Kurasi & Escrow" },
  { key: "katalog", label: "Katalog" },
];

function formatAdminTime(iso?: string, fallback = "Terbaru"): string {
  if (!iso) return fallback;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function inferAdminLogMeta(log: ReceivedNotificationLog): {
  category: AdminFeedCategory;
  needsAction: boolean;
  icon: string;
  iconBg: string;
  badgeLabel: string;
  badgeBg: string;
  badgeColor: string;
  actionLabel: string;
} {
  const titleLower = log.title.toLowerCase();
  const tab = String(log.data.tab ?? "");

  if (
    tab === "kurasi" ||
    titleLower.includes("kurasi") ||
    titleLower.includes("alih fungsi") ||
    titleLower.includes("escrow")
  ) {
    const isPending =
      titleLower.includes("baru") ||
      titleLower.includes("masuk") ||
      titleLower.includes("pengajuan");
    return {
      category: "kurasi_escrow",
      needsAction: isPending,
      icon: titleLower.includes("escrow") ? "🛡️" : "🔄",
      iconBg: "#fffbeb",
      badgeLabel: log.source || "Kurasi & Escrow",
      badgeBg: "#fffbeb",
      badgeColor: "#b45309",
      actionLabel: tab === "kurasi" ? "Buka Antrean Kurasi" : "Buka Escrow",
    };
  }

  if (
    tab === "kostums" ||
    titleLower.includes("kostum") ||
    titleLower.includes("katalog") ||
    titleLower.includes("terbit")
  ) {
    return {
      category: "katalog",
      needsAction: false,
      icon: "🎭",
      iconBg: "#eef2ff",
      badgeLabel: log.source || "Katalog Kostum",
      badgeBg: "#eef2ff",
      badgeColor: "#4338ca",
      actionLabel: "Kelola Katalog",
    };
  }

  const isNewOrder =
    titleLower.includes("masuk") || titleLower.includes("pelunasan");
  return {
    category: "pesanan",
    needsAction: isNewOrder,
    icon: titleLower.includes("resi") ? "📦" : "🛒",
    iconBg: "#ecfdf5",
    badgeLabel: log.source || "Pesanan",
    badgeBg: "#ecfdf5",
    badgeColor: "#047857",
    actionLabel: "Kelola Pesanan",
  };
}

function mapRealtimeLogToAdminItem(
  log: ReceivedNotificationLog
): AdminNotifItem {
  const meta = inferAdminLogMeta(log);
  return {
    id: log.id,
    category: meta.category,
    needsAction: meta.needsAction,
    icon: meta.icon,
    iconBg: meta.iconBg,
    badgeLabel: meta.badgeLabel,
    badgeBg: meta.badgeBg,
    badgeColor: meta.badgeColor,
    title: log.title,
    body: log.body,
    timestampLabel: `Otomatis · ${log.receivedAt}`,
    actionLabel: meta.actionLabel,
    routeData: log.data,
  };
}

function mapRentalToAdminItem(r: RentalRecord): AdminNotifItem {
  const statusLower = r.statusBarang.toLowerCase();
  const needsResi =
    r.nomorResi.toLowerCase().includes("menunggu pengiriman") ||
    statusLower.includes("baru") ||
    statusLower.includes("terkunci");

  if (needsResi) {
    return {
      id: `adm-rental-${r.idRental}-resi-${r.statusBarang}`,
      category: "pesanan",
      needsAction: true,
      icon: "🛒",
      iconBg: "#eef2ff",
      badgeLabel: "Perlu Proses & Resi",
      badgeBg: "#eef2ff",
      badgeColor: "#4338ca",
      title: `Pesanan Sewa · ${r.kodeBooking}`,
      body: `${r.namaKostum} oleh ${r.namaPenyewa} (${r.skemaBayar}). Menunggu input resi pengiriman.`,
      timestampLabel: formatAdminTime(r.createdAt, r.tanggalMulai),
      actionLabel: "Input Resi",
      routeData: { route: "/admin", tab: "escrow", kodeBooking: r.kodeBooking },
    };
  }

  return {
    id: `adm-rental-${r.idRental}-hist-${r.statusBarang}-${r.nomorResi}`,
    category: "pesanan",
    needsAction: false,
    icon: statusLower.includes("selesai") ? "✅" : "🚚",
    iconBg: "#ecfdf5",
    badgeLabel: r.statusBarang,
    badgeBg: "#ecfdf5",
    badgeColor: "#047857",
    title: `${r.kodeBooking} · ${r.namaPenyewa}`,
    body: `${r.namaKostum} · ${r.kurir} (${r.nomorResi}).`,
    timestampLabel: formatAdminTime(r.createdAt, r.tanggalMulai),
    actionLabel: "Lihat Pesanan",
    routeData: { route: "/admin", tab: "escrow", kodeBooking: r.kodeBooking },
    defaultRead: true,
  };
}

function mapEscrowToAdminItem(e: EscrowTransaction): AdminNotifItem {
  const isSettled = e.statusDana.toLowerCase().includes("selesai");

  if (!isSettled) {
    return {
      id: `adm-escrow-${e.idEscrow}-${e.statusDana}`,
      category: "kurasi_escrow",
      needsAction: true,
      icon: "🛡️",
      iconBg: "#fffbeb",
      badgeLabel: "Escrow Menunggu",
      badgeBg: "#fffbeb",
      badgeColor: "#b45309",
      title: `Approval Escrow · ${e.kodeEscrow}`,
      body: `${e.jenisAlur} (${formatRupiah(e.nominalEscrow)}) · ${e.namaPerental} → ${e.namaPemilik}.`,
      timestampLabel: formatAdminTime(e.createdAt, "Menunggu Approval"),
      actionLabel: "Proses Escrow",
      routeData: { route: "/admin", tab: "escrow", kodeEscrow: e.kodeEscrow },
    };
  }

  return {
    id: `adm-escrow-${e.idEscrow}-done`,
    category: "kurasi_escrow",
    needsAction: false,
    icon: "💰",
    iconBg: "#ecfdf5",
    badgeLabel: "Escrow Selesai",
    badgeBg: "#ecfdf5",
    badgeColor: "#047857",
    title: `${e.kodeEscrow} · ${e.jenisAlur}`,
    body: `${formatRupiah(e.nominalEscrow)} selesai dicairkan ke ${e.namaPemilik}.`,
    timestampLabel: formatAdminTime(e.createdAt, "Selesai"),
    actionLabel: "Lihat Riwayat",
    routeData: { route: "/admin", tab: "escrow", kodeEscrow: e.kodeEscrow },
    defaultRead: true,
  };
}

function mapRepurposingToAdminItem(item: RepurposingRecord): AdminNotifItem {
  const statusLower = item.status.toLowerCase();
  const pendingKurasi =
    !statusLower.includes("disetujui") && !statusLower.includes("revisi");

  if (pendingKurasi) {
    return {
      id: `adm-rep-${item.idRepurposing}-pending-${item.status}`,
      category: "kurasi_escrow",
      needsAction: true,
      icon: "🔄",
      iconBg: "#fffbeb",
      badgeLabel: "Perlu Kurasi Fisik",
      badgeBg: "#fffbeb",
      badgeColor: "#b45309",
      title: `Pengajuan Baru · ${item.kodePengajuan}`,
      body: `${item.karakter} (${item.seri}) dari ${item.namaPemilik} · ${item.labelSkema}.`,
      timestampLabel: formatAdminTime(item.createdAt, "Antrean Kurasi"),
      actionLabel: "Nilai Kurasi",
      routeData: {
        route: "/admin",
        tab: "kurasi",
        kodePengajuan: item.kodePengajuan,
      },
    };
  }

  return {
    id: `adm-rep-${item.idRepurposing}-done-${item.status}`,
    category: "kurasi_escrow",
    needsAction: false,
    icon: statusLower.includes("disetujui") ? "✅" : "📝",
    iconBg: statusLower.includes("disetujui") ? "#ecfdf5" : "#fef2f2",
    badgeLabel: item.status,
    badgeBg: statusLower.includes("disetujui") ? "#ecfdf5" : "#fef2f2",
    badgeColor: statusLower.includes("disetujui") ? "#047857" : "#dc2626",
    title: `${item.kodePengajuan} · ${item.karakter}`,
    body: `${item.gradeAdmin} · ${item.statusEscrow}.`,
    timestampLabel: formatAdminTime(item.createdAt, "Terkurasi"),
    actionLabel: "Buka Kurasi",
    routeData: {
      route: "/admin",
      tab: "kurasi",
      kodePengajuan: item.kodePengajuan,
    },
    defaultRead: true,
  };
}

export default function AdminNotificationInbox() {
  const {
    registration,
    registering,
    receivedLogs,
    readNotificationIds,
    refreshRegistration,
    markNotificationRead,
    markAllNotificationsRead,
    routeFromNotificationData,
    syncChangesNow,
  } = useNotifications();

  const [selectedCategory, setSelectedCategory] =
    useState<AdminNotifCategory>("all");
  const [rentals, setRentals] = useState<RentalRecord[]>([]);
  const [repurposing, setRepurposing] = useState<RepurposingRecord[]>([]);
  const [escrows, setEscrows] = useState<EscrowTransaction[]>([]);
  const [kostumCount, setKostumCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadOperationalLogs = useCallback(async () => {
    try {
      const [rentRes, repRes, escRes, kosRes] = await Promise.all([
        fetchRentals({ includeAll: true }),
        fetchRepurposing({ includeAll: true }),
        fetchEscrowTransactions(),
        fetchKostums(),
      ]);
      setRentals(rentRes.data);
      setRepurposing(repRes.data);
      setEscrows(escRes.data);
      setKostumCount(kosRes.data.length);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      syncChangesNow().catch(() => {});
      loadOperationalLogs();
    }, [loadOperationalLogs, syncChangesNow])
  );

  const onRefresh = () => {
    setRefreshing(true);
    syncChangesNow().catch(() => {});
    loadOperationalLogs();
  };

  const allItems = useMemo<AdminNotifItem[]>(() => {
    const realtimeItems = receivedLogs.map(mapRealtimeLogToAdminItem);
    const pendingEscrows = escrows.map(mapEscrowToAdminItem);
    const repItems = repurposing.map(mapRepurposingToAdminItem);
    const rentalItems = rentals.map(mapRentalToAdminItem);

    const catalogSummary: AdminNotifItem = {
      id: `adm-catalog-summary-${kostumCount}`,
      category: "katalog",
      needsAction: false,
      icon: "🎭",
      iconBg: "#eef2ff",
      badgeLabel: "Inventaris Aktif",
      badgeBg: "#eef2ff",
      badgeColor: "#4338ca",
      title: `${kostumCount} Kostum Terdaftar di Katalog`,
      body: "Perubahan tambah, edit, hapus, atau penerbitan alih fungsi kostum tercatat otomatis di log.",
      timestampLabel: "Tersinkron",
      actionLabel: "Kelola Katalog",
      routeData: { route: "/admin", tab: "kostums" },
      defaultRead: true,
    };

    return [
      ...realtimeItems,
      ...pendingEscrows,
      ...repItems,
      ...rentalItems,
      catalogSummary,
    ];
  }, [escrows, kostumCount, receivedLogs, rentals, repurposing]);

  const readSet = useMemo(
    () => new Set(readNotificationIds),
    [readNotificationIds]
  );

  const isItemRead = useCallback(
    (item: AdminNotifItem) =>
      Boolean(item.defaultRead || readSet.has(item.id)),
    [readSet]
  );

  const unreadCount = useMemo(
    () => allItems.filter((item) => !isItemRead(item)).length,
    [allItems, isItemRead]
  );

  const filteredItems = useMemo(() => {
    if (selectedCategory === "all") return allItems;
    if (selectedCategory === "action_required") {
      return allItems.filter((item) => item.needsAction);
    }
    return allItems.filter((item) => item.category === selectedCategory);
  }, [allItems, selectedCategory]);

  const handlePressItem = async (item: AdminNotifItem) => {
    await triggerHaptic("light");
    markNotificationRead(item.id);
    routeFromNotificationData(item.routeData, {
      id: item.id,
      title: item.title,
      body: item.body,
      navigate: true,
    });
  };

  const handleMarkAllRead = async () => {
    await triggerHaptic("light");
    markAllNotificationsRead(allItems.map((item) => item.id));
  };

  const showPermissionPrompt =
    Platform.OS !== "web" &&
    registration !== null &&
    registration.permissionStatus !== "granted";

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      {/* HEADER LOG OTOMATIS ADMIN */}
      <View style={styles.topHeader}>
        <View style={styles.topHeaderRow}>
          <View style={styles.topTitleGroup}>
            <Text style={styles.headerTitle}>Log Notifikasi Admin</Text>
            {unreadCount > 0 ? (
              <View style={styles.unreadPill}>
                <Text style={styles.unreadPillText}>{unreadCount} baru</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.headerRightActions}>
            <View style={styles.autoSyncBadge}>
              <Text style={styles.autoSyncText}>Auto-Sync</Text>
            </View>
            <Pressable
              onPress={handleMarkAllRead}
              disabled={unreadCount === 0}
              style={styles.markReadBtn}
            >
              <Text
                style={[
                  styles.markReadText,
                  unreadCount === 0 && styles.markReadTextDisabled,
                ]}
              >
                Tandai dibaca
              </Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTER_TABS.map((tab) => {
            const active = selectedCategory === tab.key;
            return (
              <Pressable
                key={tab.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => {
                  triggerHaptic("light");
                  setSelectedCategory(tab.key);
                }}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {showPermissionPrompt && (
          <View style={styles.permissionCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.permissionTitle}>
                Notifikasi Push Perangkat Admin Nonaktif
              </Text>
              <Text style={styles.permissionDesc}>
                Aktifkan agar pesanan baru, DP lunas, &amp; pengajuan kurasi
                otomatis muncul sebagai notifikasi.
              </Text>
            </View>
            <Pressable
              style={styles.permissionBtn}
              onPress={() => {
                triggerHaptic("light");
                refreshRegistration();
              }}
              disabled={registering}
            >
              {registering ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.permissionBtnText}>Aktifkan</Text>
              )}
            </Pressable>
          </View>
        )}

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#4f46e5"
            style={{ marginVertical: 32 }}
          />
        ) : filteredItems.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🔔</Text>
            <Text style={styles.emptyTitle}>Tidak ada aktivitas baru</Text>
            <Text style={styles.emptyDesc}>
              Setiap perubahan pesanan, pembayaran DP, pengajuan alih fungsi,
              Escrow, dan katalog akan tercatat otomatis di sini.
            </Text>
            <Pressable
              style={styles.emptyBtn}
              onPress={() => router.replace("/admin" as any)}
            >
              <Text style={styles.emptyBtnText}>Kembali ke Admin Panel</Text>
            </Pressable>
          </View>
        ) : (
          filteredItems.map((item) => {
            const read = isItemRead(item);
            return (
              <Pressable
                key={item.id}
                style={({ pressed }) => [
                  styles.notifCard,
                  !read && styles.notifCardUnread,
                  pressed && styles.notifCardPressed,
                ]}
                onPress={() => handlePressItem(item)}
              >
                <View
                  style={[styles.iconCircle, { backgroundColor: item.iconBg }]}
                >
                  <Text style={styles.iconEmoji}>{item.icon}</Text>
                </View>

                <View style={styles.cardBodyCol}>
                  <View style={styles.metaTopRow}>
                    <View
                      style={[
                        styles.catBadge,
                        { backgroundColor: item.badgeBg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.catBadgeText,
                          { color: item.badgeColor },
                        ]}
                      >
                        {item.badgeLabel}
                      </Text>
                    </View>

                    <View style={styles.timeUnreadGroup}>
                      <Text style={styles.timeLabel}>{item.timestampLabel}</Text>
                      {!read ? <View style={styles.unreadDot} /> : null}
                    </View>
                  </View>

                  <Text
                    style={[styles.notifTitle, !read && styles.notifTitleUnread]}
                    numberOfLines={2}
                  >
                    {item.title}
                  </Text>

                  <Text style={styles.notifBody} numberOfLines={3}>
                    {item.body}
                  </Text>

                  <Text style={styles.actionLink}>{item.actionLabel} ›</Text>
                </View>
              </Pressable>
            );
          })
        )}

        <Text style={styles.footerHint}>
          Notifikasi terpicu otomatis saat ada pesanan baru, pelunasan DP,
          pengajuan kurasi, atau perubahan katalog.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  topHeader: {
    backgroundColor: "#0f172a",
    paddingTop: 12,
    paddingBottom: 12,
  },
  topHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 10,
    gap: 8,
  },
  topTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#ffffff",
  },
  unreadPill: {
    backgroundColor: "#ef4444",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  unreadPillText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "800",
  },
  headerRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  autoSyncBadge: {
    backgroundColor: "rgba(16, 185, 129, 0.2)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  autoSyncText: {
    color: "#6ee7b7",
    fontSize: 10,
    fontWeight: "800",
  },
  markReadBtn: {
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  markReadText: {
    color: "#a5b4fc",
    fontSize: 12,
    fontWeight: "700",
  },
  markReadTextDisabled: {
    color: "#475569",
  },
  filterRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#1e293b",
    borderWidth: 1,
    borderColor: "#334155",
  },
  filterPillActive: {
    backgroundColor: "#4f46e5",
    borderColor: "#6366f1",
  },
  filterText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#cbd5e1",
  },
  filterTextActive: {
    color: "#ffffff",
  },
  listContent: {
    padding: 14,
    paddingBottom: 32,
  },
  permissionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  permissionTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#1e1b4b",
    marginBottom: 2,
  },
  permissionDesc: {
    fontSize: 11,
    color: "#4338ca",
    lineHeight: 16,
  },
  permissionBtn: {
    backgroundColor: "#4f46e5",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  permissionBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  notifCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
  },
  notifCardUnread: {
    backgroundColor: "#f5f7ff",
    borderColor: "#c7d2fe",
  },
  notifCardPressed: {
    opacity: 0.85,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  iconEmoji: {
    fontSize: 20,
  },
  cardBodyCol: {
    flex: 1,
  },
  metaTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
    gap: 8,
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catBadgeText: {
    fontSize: 10,
    fontWeight: "800",
  },
  timeUnreadGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  timeLabel: {
    fontSize: 11,
    color: "#64748b",
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#ef4444",
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 3,
    lineHeight: 18,
  },
  notifTitleUnread: {
    fontWeight: "800",
    color: "#0f172a",
  },
  notifBody: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 17,
  },
  actionLink: {
    marginTop: 7,
    fontSize: 12,
    fontWeight: "700",
    color: "#4f46e5",
  },
  emptyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 26,
    alignItems: "center",
    marginTop: 8,
  },
  emptyEmoji: {
    fontSize: 34,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 14,
  },
  emptyBtn: {
    backgroundColor: "#0f172a",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  footerHint: {
    textAlign: "center",
    fontSize: 11,
    color: "#94a3b8",
    marginTop: 6,
  },
});
