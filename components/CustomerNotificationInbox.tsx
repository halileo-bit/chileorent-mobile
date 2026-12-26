/* =========================================================
 * Log Notifikasi E-Commerce Customer Chileorent
 * Menggabungkan notifikasi masuk real-time (push/lokal) dengan
 * riwayat aktivitas pesanan sewa, pembayaran DP, pengiriman resi,
 * kurasi alih fungsi, serta info marketplace.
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
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import type { ReceivedNotificationLog } from "@/context/NotificationContext";
import { formatRupiah } from "@/functions";
import { fetchRentals, fetchRepurposing, triggerHaptic } from "@/services";
import type { RentalRecord, RepurposingRecord } from "@/types";

type NotifCategory = "all" | "pesanan" | "alih_fungsi" | "info";
type FeedCategory = Exclude<NotifCategory, "all">;

interface CustomerNotifItem {
  id: string;
  category: FeedCategory;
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

const CATEGORY_TABS: { key: NotifCategory; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "pesanan", label: "Pesanan" },
  { key: "alih_fungsi", label: "Alih Fungsi" },
  { key: "info", label: "Info & Promo" },
];

const MARKETPLACE_INFO_ITEMS: CustomerNotifItem[] = [
  {
    id: "info-escrow-protection",
    category: "info",
    icon: "🛡️",
    iconBg: "#eef2ff",
    badgeLabel: "Keamanan Escrow",
    badgeBg: "#eef2ff",
    badgeColor: "#4338ca",
    title: "Proteksi Rekening Bersama Aktif",
    body: "Setiap pembayaran sewa & uang jaminan ditahan aman di Escrow hingga kostum diterima dan dikembalikan sesuai kondisi.",
    timestampLabel: "Info Layanan",
    actionLabel: "Jelajahi Katalog",
    routeData: { route: "/catalog" },
    defaultRead: true,
  },
  {
    id: "info-alih-fungsi-promo",
    category: "info",
    icon: "🔄",
    iconBg: "#ecfdf5",
    badgeLabel: "Program Mitra",
    badgeBg: "#ecfdf5",
    badgeColor: "#047857",
    title: "Titip Sewa 70:30 & Nego 0–8%",
    body: "Punya kostum jarang dipakai? Ajukan program Alih Fungsi untuk bagi hasil sewa atau akuisisi langsung oleh Chileorent.",
    timestampLabel: "Promo Mitra",
    actionLabel: "Ajukan Sekarang",
    routeData: { route: "/alih-fungsi" },
    defaultRead: true,
  },
];

function formatNotifTimestamp(iso?: string, fallback = "Terbaru"): string {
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

function inferLogCategory(log: ReceivedNotificationLog): FeedCategory {
  const titleLower = log.title.toLowerCase();
  const route = String(log.data.route ?? "");
  const tab = String(log.data.tab ?? "");

  if (
    tab === "alih" ||
    log.data.kodePengajuan ||
    route === "/alih-fungsi" ||
    titleLower.includes("alih fungsi") ||
    titleLower.includes("kurasi")
  ) {
    return "alih_fungsi";
  }

  if (
    tab === "rent" ||
    route === "/dashboard" ||
    log.data.kodeBooking ||
    log.data.kodeEscrow ||
    log.data.resi ||
    titleLower.includes("booking") ||
    titleLower.includes("sewa") ||
    titleLower.includes("resi") ||
    titleLower.includes("pelunasan") ||
    titleLower.includes("escrow")
  ) {
    return "pesanan";
  }

  return "info";
}

function mapRealtimeLogToItem(log: ReceivedNotificationLog): CustomerNotifItem {
  const category = inferLogCategory(log);
  const visualByCategory: Record<
    FeedCategory,
    {
      icon: string;
      iconBg: string;
      badgeLabel: string;
      badgeBg: string;
      badgeColor: string;
      actionLabel: string;
    }
  > = {
    pesanan: {
      icon: "🔔",
      iconBg: "#eef2ff",
      badgeLabel: "Update Pesanan",
      badgeBg: "#eef2ff",
      badgeColor: "#4338ca",
      actionLabel: "Lihat Pesanan",
    },
    alih_fungsi: {
      icon: "🔄",
      iconBg: "#ecfdf5",
      badgeLabel: "Update Kurasi",
      badgeBg: "#ecfdf5",
      badgeColor: "#047857",
      actionLabel: "Cek Pengajuan",
    },
    info: {
      icon: "📣",
      iconBg: "#fffbeb",
      badgeLabel: "Pengumuman",
      badgeBg: "#fffbeb",
      badgeColor: "#b45309",
      actionLabel: "Buka Halaman",
    },
  };

  const visual = visualByCategory[category];
  return {
    id: log.id,
    category,
    icon: visual.icon,
    iconBg: visual.iconBg,
    badgeLabel: visual.badgeLabel,
    badgeBg: visual.badgeBg,
    badgeColor: visual.badgeColor,
    title: log.title,
    body: log.body,
    timestampLabel: `Baru · ${log.receivedAt}`,
    actionLabel: visual.actionLabel,
    routeData: log.data,
  };
}

function mapRentalToItem(rental: RentalRecord): CustomerNotifItem {
  const statusLower = rental.statusBarang.toLowerCase();
  const hasResi =
    Boolean(rental.nomorResi) &&
    !rental.nomorResi.toLowerCase().includes("menunggu pengiriman");

  if (statusLower.includes("dikirim") || (hasResi && !statusLower.includes("selesai"))) {
    return {
      id: `rental-${rental.idRental}-${rental.statusBarang}-${rental.nomorResi}`,
      category: "pesanan",
      icon: "🚚",
      iconBg: "#eef2ff",
      badgeLabel: "Pengiriman",
      badgeBg: "#eef2ff",
      badgeColor: "#4338ca",
      title: `${rental.statusBarang} · ${rental.kodeBooking}`,
      body: `${rental.namaKostum} via ${rental.kurir} (Resi: ${rental.nomorResi}).`,
      timestampLabel: formatNotifTimestamp(rental.createdAt, rental.tanggalMulai),
      actionLabel: "Lacak Resi",
      routeData: { route: "/dashboard", tab: "rent", kodeBooking: rental.kodeBooking },
    };
  }

  if (rental.sisaTagihan > 0) {
    return {
      id: `rental-${rental.idRental}-dp-${rental.sisaTagihan}`,
      category: "pesanan",
      icon: "💳",
      iconBg: "#fffbeb",
      badgeLabel: "Tagihan DP",
      badgeBg: "#fffbeb",
      badgeColor: "#b45309",
      title: `Menunggu Pelunasan · ${rental.kodeBooking}`,
      body: `${rental.namaKostum} memiliki sisa tagihan ${formatRupiah(rental.sisaTagihan)} (${rental.skemaBayar}).`,
      timestampLabel: formatNotifTimestamp(rental.createdAt, rental.tanggalMulai),
      actionLabel: "Lunasi Sekarang",
      routeData: { route: "/dashboard", tab: "rent", kodeBooking: rental.kodeBooking },
    };
  }

  if (statusLower.includes("selesai")) {
    return {
      id: `rental-${rental.idRental}-done`,
      category: "pesanan",
      icon: "✅",
      iconBg: "#ecfdf5",
      badgeLabel: "Selesai",
      badgeBg: "#ecfdf5",
      badgeColor: "#047857",
      title: `Sewa ${rental.kodeBooking} Selesai`,
      body: `${rental.namaKostum} diterima aman. ${rental.statusDeposit}.`,
      timestampLabel: formatNotifTimestamp(rental.createdAt, rental.tanggalSelesai),
      actionLabel: "Lihat Riwayat",
      routeData: { route: "/dashboard", tab: "rent", kodeBooking: rental.kodeBooking },
      defaultRead: true,
    };
  }

  return {
    id: `rental-${rental.idRental}-${rental.statusBarang}`,
    category: "pesanan",
    icon: "📦",
    iconBg: "#eef2ff",
    badgeLabel: "Status Sewa",
    badgeBg: "#eef2ff",
    badgeColor: "#4338ca",
    title: `${rental.statusBarang} · ${rental.kodeBooking}`,
    body: `${rental.namaKostum} · Jadwal pakai ${rental.tanggalMulai} s/d ${rental.tanggalSelesai}.`,
    timestampLabel: formatNotifTimestamp(rental.createdAt, rental.tanggalMulai),
    actionLabel: "Detail Pesanan",
    routeData: { route: "/dashboard", tab: "rent", kodeBooking: rental.kodeBooking },
  };
}

function mapRepurposingToItem(item: RepurposingRecord): CustomerNotifItem {
  const statusLower = item.status.toLowerCase();

  if (statusLower.includes("disetujui")) {
    return {
      id: `repurposing-${item.idRepurposing}-approved-${item.gradeAdmin}`,
      category: "alih_fungsi",
      icon: "🎉",
      iconBg: "#ecfdf5",
      badgeLabel: "Kurasi Disetujui",
      badgeBg: "#ecfdf5",
      badgeColor: "#047857",
      title: `Pengajuan ${item.kodePengajuan} Disetujui`,
      body: `${item.karakter} (${item.seri}) lolos ${item.gradeAdmin} · ${item.statusEscrow}.`,
      timestampLabel: formatNotifTimestamp(item.createdAt, "Terbaru"),
      actionLabel: "Lihat Status",
      routeData: { route: "/dashboard", tab: "alih", kodePengajuan: item.kodePengajuan },
    };
  }

  if (statusLower.includes("revisi")) {
    return {
      id: `repurposing-${item.idRepurposing}-rev`,
      category: "alih_fungsi",
      icon: "📝",
      iconBg: "#fef2f2",
      badgeLabel: "Perlu Revisi",
      badgeBg: "#fef2f2",
      badgeColor: "#dc2626",
      title: `Revisi Pengajuan ${item.kodePengajuan}`,
      body: `${item.karakter} perlu pembaruan foto atau kelengkapan: ${item.gradeAdmin}.`,
      timestampLabel: formatNotifTimestamp(item.createdAt, "Perlu Tindakan"),
      actionLabel: "Periksa Catatan",
      routeData: { route: "/dashboard", tab: "alih", kodePengajuan: item.kodePengajuan },
    };
  }

  return {
    id: `repurposing-${item.idRepurposing}-${item.status}`,
    category: "alih_fungsi",
    icon: "🔄",
    iconBg: "#fffbeb",
    badgeLabel: "Proses Kurasi",
    badgeBg: "#fffbeb",
    badgeColor: "#b45309",
    title: `${item.status} · ${item.kodePengajuan}`,
    body: `${item.karakter} (${item.labelSkema}) sedang ditinjau tim kurator Chileorent.`,
    timestampLabel: formatNotifTimestamp(item.createdAt, "Diproses"),
    actionLabel: "Pantau Kurasi",
    routeData: { route: "/dashboard", tab: "alih", kodePengajuan: item.kodePengajuan },
  };
}

export default function CustomerNotificationInbox() {
  const { user } = useAuth();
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

  const [selectedCategory, setSelectedCategory] = useState<NotifCategory>("all");
  const [rentals, setRentals] = useState<RentalRecord[]>([]);
  const [repurposing, setRepurposing] = useState<RepurposingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadActivities = useCallback(async () => {
    try {
      const [rentalRes, repurposingRes] = await Promise.all([
        fetchRentals({ userId: user?.id }),
        fetchRepurposing({ userId: user?.id }),
      ]);
      setRentals(rentalRes.data);
      setRepurposing(repurposingRes.data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      syncChangesNow().catch(() => {});
      loadActivities();
    }, [loadActivities, syncChangesNow])
  );

  const onRefresh = () => {
    setRefreshing(true);
    syncChangesNow().catch(() => {});
    loadActivities();
  };

  const allItems = useMemo<CustomerNotifItem[]>(() => {
    const realtimeItems = receivedLogs.map(mapRealtimeLogToItem);
    const rentalItems = rentals.map(mapRentalToItem);
    const repurposingItems = repurposing.map(mapRepurposingToItem);
    return [
      ...realtimeItems,
      ...rentalItems,
      ...repurposingItems,
      ...MARKETPLACE_INFO_ITEMS,
    ];
  }, [receivedLogs, rentals, repurposing]);

  const readSet = useMemo(() => new Set(readNotificationIds), [readNotificationIds]);

  const isItemRead = useCallback(
    (item: CustomerNotifItem) => Boolean(item.defaultRead || readSet.has(item.id)),
    [readSet]
  );

  const unreadCount = useMemo(
    () => allItems.filter((item) => !isItemRead(item)).length,
    [allItems, isItemRead]
  );

  const filteredItems = useMemo(() => {
    if (selectedCategory === "all") return allItems;
    return allItems.filter((item) => item.category === selectedCategory);
  }, [allItems, selectedCategory]);

  const handlePressItem = async (item: CustomerNotifItem) => {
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
      {/* TOP E-COMMERCE INBOX HEADER */}
      <View style={styles.topHeader}>
        <View style={styles.topHeaderRow}>
          <View style={styles.topTitleGroup}>
            <Text style={styles.headerTitle}>Log Notifikasi</Text>
            {unreadCount > 0 ? (
              <View style={styles.unreadPill}>
                <Text style={styles.unreadPillText}>{unreadCount} baru</Text>
              </View>
            ) : null}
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

        {/* FILTER KATEGORI ALA E-COMMERCE */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {CATEGORY_TABS.map((tab) => {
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
        {/* PROMPT IZIN NOTIFIKASI HANYA JIKA BELUM AKTIF */}
        {showPermissionPrompt && (
          <View style={styles.permissionCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.permissionTitle}>
                Notifikasi Perangkat Belum Aktif
              </Text>
              <Text style={styles.permissionDesc}>
                Aktifkan agar info resi pengiriman dan status kurasi langsung
                muncul di HP Anda.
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
            <Text style={styles.emptyTitle}>Belum ada notifikasi</Text>
            <Text style={styles.emptyDesc}>
              Aktivitas booking sewa, pelunasan DP, resi pengiriman, dan status
              alih fungsi Anda akan tercatat di sini.
            </Text>
            <Pressable
              style={styles.emptyBtn}
              onPress={() => router.push("/catalog" as any)}
            >
              <Text style={styles.emptyBtnText}>Jelajahi Katalog Kostum</Text>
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
                <View style={[styles.iconCircle, { backgroundColor: item.iconBg }]}>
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
          Tarik ke bawah untuk menyegarkan riwayat notifikasi pesanan &amp; kurasi.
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
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    paddingTop: 12,
    paddingBottom: 10,
  },
  topHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  topTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0f172a",
  },
  unreadPill: {
    backgroundColor: "#fee2e2",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  unreadPillText: {
    color: "#dc2626",
    fontSize: 11,
    fontWeight: "700",
  },
  markReadBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  markReadText: {
    color: "#4f46e5",
    fontSize: 12,
    fontWeight: "700",
  },
  markReadTextDisabled: {
    color: "#94a3b8",
  },
  filterRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  filterPillActive: {
    backgroundColor: "#4f46e5",
    borderColor: "#4f46e5",
  },
  filterText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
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
    backgroundColor: "#4f46e5",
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
