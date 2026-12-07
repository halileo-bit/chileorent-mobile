/* =========================================================
 * Dashboard Customer (Mirrors Web dashboard-rental.html #view-customer)
 * - Sub-tab 1: Sewa Kostum Saya (Booking, Deposit Escrow, Resi Kurir)
 * - Sub-tab 2: Alih Fungsi Kostum Saya (Nego 0-8% & Grade Kurasi Admin)
 * ========================================================= */

import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/context";
import { formatRupiah } from "@/functions";
import {
  copyTextWithFeedback,
  fetchRentals,
  fetchRepurposing,
  triggerHaptic,
} from "@/services";
import type { RentalRecord, RepurposingRecord } from "@/types";

type SubTab = "rent" | "alih";

export default function CustomerDashboardScreen() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab: SubTab = params.tab === "alih" ? "alih" : "rent";

  const [selectedTab, setSelectedTab] = useState<SubTab | null>(null);
  const activeTab: SubTab = selectedTab ?? initialTab;

  const [rentals, setRentals] = useState<RentalRecord[]>([]);
  const [repurposing, setRepurposing] = useState<RepurposingRecord[]>([]);
  const [dataSource, setDataSource] = useState<"supabase" | "fallback">(
    "supabase"
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const [rRes, aRes] = await Promise.all([
        fetchRentals(),
        fetchRepurposing(),
      ]);
      setRentals(rRes.data);
      setRepurposing(aRes.data);
      setDataSource(rRes.source === "supabase" ? "supabase" : aRes.source);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const handleCopyResi = async (item: RentalRecord) => {
    const text = `[${item.kodeBooking}] ${item.namaKostum} | ${item.kurir} | Resi: ${item.nomorResi}`;
    const ok = await copyTextWithFeedback(text);
    if (ok) {
      Alert.alert("Resi Disalin", text);
    }
  };

  const callsign =
    user?.user_metadata?.callsign ||
    user?.email?.split("@")[0] ||
    "Alisa Putri";

  const totalDepositEscrow = rentals.reduce(
    (sum, r) => sum + (r.uangJaminan || 0),
    0
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* CUSTOMER HEADER */}
        <View style={styles.headerCard}>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>
              🎭 MODE AKSES: CUSTOMER (PENGGUNA)
            </Text>
          </View>
          <Text style={styles.title}>Halo, {callsign}!</Text>
          <Text style={styles.subtitle}>
            ✓ Terverifikasi KYC · Sumber Data:{" "}
            {dataSource === "supabase" ? "Supabase Live" : "Fallback Lokal"}
          </Text>
        </View>

        {/* SUB-TAB SWITCHER (SESUAI WEB dashboard-rental.html) */}
        <View style={styles.tabRow}>
          <Pressable
            style={[
              styles.tabBtn,
              activeTab === "rent" && styles.tabBtnActive,
            ]}
            onPress={() => {
              triggerHaptic("light");
              setSelectedTab("rent");
            }}
          >
            <Text
              style={[
                styles.tabBtnText,
                activeTab === "rent" && styles.tabBtnTextActive,
              ]}
            >
              📦 Sewa Kostum Saya ({rentals.length})
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.tabBtn,
              activeTab === "alih" && styles.tabBtnActive,
            ]}
            onPress={() => {
              triggerHaptic("light");
              setSelectedTab("alih");
            }}
          >
            <Text
              style={[
                styles.tabBtnText,
                activeTab === "alih" && styles.tabBtnTextActive,
              ]}
            >
              🔄 Alih Fungsi Saya ({repurposing.length})
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#4f46e5"
            style={{ marginVertical: 28 }}
          />
        ) : activeTab === "rent" ? (
          <>
            {/* METRICS RENTALS */}
            <View style={styles.metricsRow}>
              <View style={styles.metricCard}>
                <Text style={styles.metricVal}>{rentals.length}</Text>
                <Text style={styles.metricLbl}>Booking Aktif</Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={[styles.metricVal, { color: "#059669" }]}>
                  {formatRupiah(totalDepositEscrow)}
                </Text>
                <Text style={styles.metricLbl}>Deposit di Escrow</Text>
              </View>
            </View>

            {rentals.map((r) => (
              <View key={r.idRental} style={styles.itemCard}>
                <View style={styles.itemTop}>
                  <Text style={styles.itemCode}>{r.kodeBooking}</Text>
                  <View style={styles.statusChip}>
                    <Text style={styles.statusChipText}>{r.statusBarang}</Text>
                  </View>
                </View>

                <Text style={styles.itemTitle}>{r.namaKostum}</Text>
                <Text style={styles.itemMeta}>
                  Jadwal: {r.tanggalMulai} s/d {r.tanggalSelesai} ({r.durasiHari} hari)
                </Text>
                <Text style={styles.itemMeta}>
                  Skema: {r.skemaBayar} · Dibayar: {formatRupiah(r.totalDibayar)}
                </Text>
                {r.sisaTagihan > 0 ? (
                  <Text style={[styles.itemMeta, { color: "#b45309", fontWeight: "700" }]}>
                    Sisa Pelunasan H-2: {formatRupiah(r.sisaTagihan)}
                  </Text>
                ) : null}
                <Text style={styles.itemMeta}>
                  Jaminan: {r.uangJaminan > 0 ? formatRupiah(r.uangJaminan) : "Rp 0 (Bebas Deposit)"} ·{" "}
                  {r.statusDeposit}
                </Text>
                <Text style={styles.resiText}>
                  🚚 {r.kurir}: {r.nomorResi}
                </Text>

                <Pressable
                  style={styles.copyBtn}
                  onPress={() => handleCopyResi(r)}
                >
                  <Text style={styles.copyBtnText}>
                    📋 Salin Info Booking &amp; Resi
                  </Text>
                </Pressable>
              </View>
            ))}

            <Pressable
              style={styles.ctaBtn}
              onPress={() => router.push("/catalog" as any)}
            >
              <Text style={styles.ctaBtnText}>
                + Cari &amp; Sewa Kostum Lainnya
              </Text>
            </Pressable>
          </>
        ) : (
          <>
            {/* ALIH FUNGSI LIST */}
            <View style={styles.metricsRow}>
              <View style={styles.metricCard}>
                <Text style={styles.metricVal}>{repurposing.length}</Text>
                <Text style={styles.metricLbl}>Total Pengajuan</Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={[styles.metricVal, { color: "#d97706" }]}>
                  {
                    repurposing.filter((x) =>
                      x.gradeAdmin.includes("Menunggu")
                    ).length
                  }
                </Text>
                <Text style={styles.metricLbl}>Menunggu Kurasi</Text>
              </View>
            </View>

            {repurposing.map((a) => (
              <View key={a.idRepurposing} style={styles.itemCard}>
                <View style={styles.itemTop}>
                  <Text style={[styles.itemCode, { color: "#6d28d9" }]}>
                    {a.kodePengajuan}
                  </Text>
                  <View
                    style={[
                      styles.statusChip,
                      {
                        backgroundColor: a.status.includes("Disetujui")
                          ? "#dcfce7"
                          : "#fef3c7",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        {
                          color: a.status.includes("Disetujui")
                            ? "#166534"
                            : "#b45309",
                        },
                      ]}
                    >
                      {a.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.itemTitle}>
                  {a.karakter} ({a.seri}) · Size {a.ukuran}
                </Text>
                <Text style={styles.itemMeta}>Skema: {a.labelSkema}</Text>
                <Text style={styles.itemMeta}>
                  Harga Awal: {formatRupiah(a.hargaAwal)} · Nego Maks:{" "}
                  {a.toleransiNego}% (Min {formatRupiah(a.hargaTerendah)})
                </Text>
                <Text style={styles.gradeResult}>
                  Grade Kurasi Admin: {a.gradeAdmin}
                </Text>
              </View>
            ))}

            <Pressable
              style={styles.ctaBtn}
              onPress={() => router.push("/alih-fungsi" as any)}
            >
              <Text style={styles.ctaBtnText}>
                + Ajukan Alih Fungsi Kostum Baru (Nego 0-8%)
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  headerCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 12,
  },
  roleBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#e0e7ff",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 6,
  },
  roleBadgeText: {
    color: "#4338ca",
    fontSize: 10,
    fontWeight: "800",
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 12,
    color: "#475569",
    marginTop: 3,
  },
  tabRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  tabBtnActive: {
    backgroundColor: "#4f46e5",
    borderColor: "#4f46e5",
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    textAlign: "center",
  },
  tabBtnTextActive: {
    color: "#ffffff",
  },
  metricsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  metricCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
  },
  metricVal: {
    fontSize: 17,
    fontWeight: "800",
    color: "#4f46e5",
  },
  metricLbl: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 2,
  },
  itemCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 12,
  },
  itemTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  itemCode: {
    fontSize: 12,
    fontWeight: "800",
    color: "#047857",
  },
  statusChip: {
    backgroundColor: "#dbeafe",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusChipText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#1d4ed8",
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 4,
  },
  itemMeta: {
    fontSize: 12,
    color: "#475569",
    marginBottom: 3,
  },
  resiText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#4338ca",
    marginTop: 4,
  },
  gradeResult: {
    fontSize: 12,
    fontWeight: "700",
    color: "#047857",
    marginTop: 4,
  },
  copyBtn: {
    marginTop: 10,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  copyBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  ctaBtn: {
    backgroundColor: "#4f46e5",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 4,
  },
  ctaBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
});
