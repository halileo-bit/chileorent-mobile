/* =========================================================
 * Dashboard Customer (Selaras Web dashboard-rental.html)
 * - Sewa Saya: Booking aktif, sisa DP, pelunasan, & resi
 * - Alih Fungsi: Pengajuan, batas nego 0-8%, & status kurasi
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
import { QrisPaymentModal } from "@/components";
import { useAuth, useNotifications } from "@/context";
import { formatRupiah } from "@/functions";
import {
  copyTextWithFeedback,
  fetchRentals,
  fetchRepurposing,
  NOTIFICATION_CHANNELS,
  notifyPushTokensByRoleAsync,
  pickPaymentProofImage,
  settleRentalRemainingBill,
  triggerHaptic,
} from "@/services";
import type { RentalRecord, RepurposingRecord } from "@/types";

type SubTab = "rent" | "alih";

export default function CustomerDashboardScreen() {
  const { user } = useAuth();
  const { registration, triggerAutoNotification } = useNotifications();
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab: SubTab = params.tab === "alih" ? "alih" : "rent";

  const [selectedTab, setSelectedTab] = useState<SubTab | null>(null);
  const activeTab: SubTab = selectedTab ?? initialTab;

  const [rentals, setRentals] = useState<RentalRecord[]>([]);
  const [repurposing, setRepurposing] = useState<RepurposingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [settlingId, setSettlingId] = useState<number | null>(null);
  const [payingRental, setPayingRental] = useState<RentalRecord | null>(null);
  const [dpProof, setDpProof] = useState<{ uri: string; name: string } | null>(
    null
  );

  const loadDashboard = useCallback(async () => {
    try {
      const [rRes, aRes] = await Promise.all([
        fetchRentals({ userId: user?.id }),
        fetchRepurposing({ userId: user?.id }),
      ]);
      setRentals(rRes.data);
      setRepurposing(aRes.data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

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

  const handlePickDpProof = async () => {
    try {
      const picked = await pickPaymentProofImage();
      if (picked) {
        setDpProof({ uri: picked.uri, name: picked.name });
      }
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gagal Memilih Gambar",
        err?.message || "Pastikan izin akses file/galeri diizinkan."
      );
    }
  };

  const handleConfirmPayRemaining = async (item: RentalRecord) => {
    setSettlingId(item.idRental);
    try {
      await settleRentalRemainingBill(item, user?.id, dpProof);
      await triggerHaptic("success");

      const notifTitle = `💳 Pelunasan DP ${item.kodeBooking} Berhasil`;
      const notifBody = `Sisa tagihan ${formatRupiah(item.sisaTagihan)} untuk ${item.namaKostum} telah diterima Escrow.`;
      await triggerAutoNotification({
        eventKey: `cust-dp-${item.idRental}`,
        title: notifTitle,
        body: notifBody,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        sourceLabel: "Pelunasan Pesanan",
        data: {
          route: "/dashboard",
          tab: "rent",
          kodeBooking: item.kodeBooking,
        },
      });

      notifyPushTokensByRoleAsync({
        targetRole: "admin",
        title: `💳 Pelunasan DP · ${item.kodeBooking}`,
        body: `${item.namaPenyewa} melunasi sisa ${formatRupiah(item.sisaTagihan)} (${item.namaKostum}).`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        data: {
          route: "/admin",
          tab: "escrow",
          kodeBooking: item.kodeBooking,
        },
        excludeToken: registration?.expoPushToken,
      }).catch(() => {});

      setPayingRental(null);
      setDpProof(null);
      Alert.alert(
        "Pelunasan Berhasil",
        `Sisa tagihan ${formatRupiah(item.sisaTagihan)} untuk ${item.kodeBooking} masuk ke Escrow.`
      );
      await loadDashboard();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Melunasi", err?.message || "Coba lagi nanti.");
    } finally {
      setSettlingId(null);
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
        {/* HEADER PELANGGAN */}
        <View style={styles.headerCard}>
          <Text style={styles.title}>Halo, {callsign}</Text>
          <Text style={styles.subtitle}>
            ✓ Akun Terverifikasi · Pantau pesanan sewa &amp; alih fungsi kostum
          </Text>
        </View>

        {/* TAB SWITCHER */}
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
              📦 Sewa Saya ({rentals.length})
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
              🔄 Alih Fungsi ({repurposing.length})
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
            <View style={styles.metricsRow}>
              <View style={styles.metricCard}>
                <Text style={styles.metricVal}>{rentals.length}</Text>
                <Text style={styles.metricLbl}>Pesanan</Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={[styles.metricVal, { color: "#059669" }]}>
                  {formatRupiah(totalDepositEscrow)}
                </Text>
                <Text style={styles.metricLbl}>Deposit Escrow</Text>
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
                  {r.tanggalMulai} s/d {r.tanggalSelesai} ({r.durasiHari} hari)
                </Text>
                <Text style={styles.itemMeta}>
                  {r.skemaBayar} · Dibayar: {formatRupiah(r.totalDibayar)}
                </Text>
                {r.sisaTagihan > 0 ? (
                  <Text
                    style={[
                      styles.itemMeta,
                      { color: "#b45309", fontWeight: "700" },
                    ]}
                  >
                    Sisa Tagihan: {formatRupiah(r.sisaTagihan)}
                  </Text>
                ) : null}
                <Text style={styles.resiText}>
                  🚚 {r.kurir}: {r.nomorResi}
                </Text>
                {r.buktiPembayaranUri ? (
                  <Text style={[styles.itemMeta, { color: "#047857", fontWeight: "700", marginTop: 3 }]}>
                    📎 Bukti Bayar: {r.buktiPembayaranNama || "Terlampir"}
                  </Text>
                ) : null}

                <View style={styles.cardActionRow}>
                  <Pressable
                    style={styles.copyBtn}
                    onPress={() => handleCopyResi(r)}
                  >
                    <Text style={styles.copyBtnText}>📋 Salin Resi</Text>
                  </Pressable>

                  {r.sisaTagihan > 0 && (
                    <Pressable
                      style={styles.payBtn}
                      onPress={() => {
                        triggerHaptic("light");
                        setPayingRental(r);
                      }}
                      disabled={settlingId === r.idRental}
                    >
                      <Text style={styles.payBtnText}>
                        {settlingId === r.idRental
                          ? "Memproses..."
                          : "💳 Lunasi Sisa"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            ))}

            <Pressable
              style={styles.ctaBtn}
              onPress={() => router.push("/catalog" as any)}
            >
              <Text style={styles.ctaBtnText}>+ Cari Kostum Lainnya</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.metricsRow}>
              <View style={styles.metricCard}>
                <Text style={styles.metricVal}>{repurposing.length}</Text>
                <Text style={styles.metricLbl}>Pengajuan</Text>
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
                <Text style={styles.itemMeta}>{a.labelSkema}</Text>
                <Text style={styles.itemMeta}>
                  {formatRupiah(a.hargaAwal)} · Nego {a.toleransiNego}% (Min{" "}
                  {formatRupiah(a.hargaTerendah)})
                </Text>
                <Text style={styles.gradeResult}>
                  Kurasi: {a.gradeAdmin}
                </Text>
                {(a.namaBank || a.noRekening) ? (
                  <Text style={styles.itemMeta}>
                    🏦 Pencairan: {a.namaBank || "-"} · {a.noRekening || "-"}
                  </Text>
                ) : null}
              </View>
            ))}

            <Pressable
              style={styles.ctaBtn}
              onPress={() => router.push("/alih-fungsi" as any)}
            >
              <Text style={styles.ctaBtnText}>+ Ajukan Alih Fungsi</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      <QrisPaymentModal
        visible={Boolean(payingRental)}
        amount={payingRental?.sisaTagihan ?? 0}
        title={
          payingRental
            ? `Pelunasan DP · ${payingRental.kodeBooking}`
            : "Pelunasan QRIS"
        }
        subtitle={
          payingRental
            ? `Scan QRIS CHILEO MERCH untuk melunasi ${payingRental.namaKostum}.`
            : undefined
        }
        confirmLabel="Konfirmasi Sudah Bayar"
        submitting={settlingId !== null}
        proofImage={dpProof}
        onPickProof={handlePickDpProof}
        onClearProof={() => setDpProof(null)}
        onConfirm={() => {
          if (payingRental) {
            handleConfirmPayRemaining(payingRental);
          }
        }}
        onClose={() => {
          if (settlingId === null) {
            setPayingRental(null);
            setDpProof(null);
          }
        }}
      />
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
    paddingBottom: 38,
  },
  headerCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 12,
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 12,
    color: "#059669",
    fontWeight: "600",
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
    paddingVertical: 10,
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
    fontWeight: "700",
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
    marginBottom: 2,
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
  cardActionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  copyBtn: {
    flex: 1,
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
  payBtn: {
    flex: 1,
    backgroundColor: "#4f46e5",
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  payBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ffffff",
  },
  ctaBtn: {
    backgroundColor: "#4f46e5",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 4,
  },
  ctaBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
});
