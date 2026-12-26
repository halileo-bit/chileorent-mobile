/* =========================================================
 * Admin Dashboard Pusat (Selaras Web admin-dashboard.html &
 * dashboard-rental.html #view-owner-luas)
 * - STRICT Role Protection Guard (Hanya role === "admin")
 * - Tab 1: Katalog & CRUD Kostum Supabase (Collapsible Form)
 * - Tab 2: Kurasi Alih Fungsi & Terbitkan ke Katalog
 * - Tab 3: Pengawasan Escrow, Status Sewa, & Input Resi
 * ========================================================= */

import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  grades,
  kategoris,
  pemiliks,
  seris,
  ukurans,
} from "@/constants";
import { useAuth, useNotifications } from "@/context";
import {
  formatRupiah,
  getGrade,
  getKategori,
  getPemilik,
  getSeri,
  getUkuran,
} from "@/functions";
import { testCloudBridge } from "@/lib/supabase";
import type { CloudBridgeResult } from "@/lib/supabase";
import {
  copyTextWithFeedback,
  createKostum,
  deleteKostum,
  fetchCurrentPickupLocation,
  fetchEscrowTransactions,
  fetchKostums,
  fetchRentals,
  fetchRepurposing,
  generateResiNumber,
  NOTIFICATION_CHANNELS,
  notifyPushTokensByRoleAsync,
  pickCuratedDocument,
  publishRepurposingToKostum,
  releaseEscrowTransaction,
  seedInitialKostums,
  triggerHaptic,
  updateKostum,
  updateRentalStatus,
  updateRentalTracking,
  updateRepurposingCurator,
} from "@/services";
import { adminStyles } from "@/styles";
import type {
  EscrowTransaction,
  Kostum,
  KostumStatus,
  RentalRecord,
  RepurposingRecord,
} from "@/types";

type AdminTab = "kostums" | "kurasi" | "escrow";

const STATUS_OPTIONS: { value: KostumStatus; label: string }[] = [
  { value: "tersedia", label: "Tersedia" },
  { value: "disewa", label: "Disewa" },
  { value: "alih_fungsi", label: "Alih Fungsi" },
  { value: "nonaktif", label: "Nonaktif" },
];

export default function AdminDashboardScreen() {
  const { user, isAdmin } = useAuth();
  const {
    registration,
    triggerAutoNotification,
    syncChangesNow,
  } = useNotifications();
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab: AdminTab =
    params.tab === "kurasi" || params.tab === "escrow"
      ? params.tab
      : "kostums";
  const scrollRef = useRef<ScrollView | null>(null);

  const [selectedTab, setSelectedTab] = useState<AdminTab | null>(null);
  const activeTab: AdminTab = selectedTab ?? initialTab;
  const [kostums, setKostums] = useState<Kostum[]>([]);
  const [repurposingList, setRepurposingList] = useState<RepurposingRecord[]>(
    []
  );
  const [escrowList, setEscrowList] = useState<EscrowTransaction[]>([]);
  const [rentalsList, setRentalsList] = useState<RentalRecord[]>([]);
  const [cloudStatus, setCloudStatus] = useState<CloudBridgeResult | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // CRUD FORM STATE
  const [editingId, setEditingId] = useState<number | null>(null);
  const [namaKostum, setNamaKostum] = useState("");
  const [hargaSewa, setHargaSewa] = useState("125000");
  const [deskripsi, setDeskripsi] = useState("");
  const [idSeri, setIdSeri] = useState<number>(1);
  const [idKategori, setIdKategori] = useState<number>(1);
  const [idUkuran, setIdUkuran] = useState<number>(2);
  const [idGrade, setIdGrade] = useState<number>(1);
  const [idPemilik, setIdPemilik] = useState<number>(1);
  const [status, setStatus] = useState<KostumStatus>("tersedia");
  const [lokasiPickup, setLokasiPickup] = useState("");
  const [dokumenKurasi, setDokumenKurasi] = useState("");
  const [fotoVerifikasiUri, setFotoVerifikasiUri] = useState("");
  const [locatingGps, setLocatingGps] = useState(false);

  const [resiDrafts, setResiDrafts] = useState<Record<number, string>>({});

  const loadAdminData = useCallback(async () => {
    try {
      const [bridge, kRes, repRes, escRes, rentRes] = await Promise.all([
        testCloudBridge(),
        fetchKostums(),
        fetchRepurposing({ includeAll: true }),
        fetchEscrowTransactions(),
        fetchRentals({ includeAll: true }),
      ]);
      setCloudStatus(bridge);
      setKostums(kRes.data);
      setRepurposingList(repRes.data);
      setEscrowList(escRes.data);
      setRentalsList(rentRes.data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAdminData();
    }, [loadAdminData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    syncChangesNow().catch(() => {});
    loadAdminData();
  };

  const resetForm = () => {
    setEditingId(null);
    setNamaKostum("");
    setHargaSewa("125000");
    setDeskripsi("");
    setIdSeri(1);
    setIdKategori(1);
    setIdUkuran(2);
    setIdGrade(1);
    setIdPemilik(1);
    setStatus("tersedia");
    setLokasiPickup("");
    setDokumenKurasi("");
    setFotoVerifikasiUri("");
  };

  const filteredKostums = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return kostums;
    return kostums.filter(
      (k) =>
        k.namaKostum.toLowerCase().includes(q) ||
        getSeri(k.idSeri).toLowerCase().includes(q) ||
        (k.lokasiPickup ?? "").toLowerCase().includes(q)
    );
  }, [kostums, searchQuery]);

  // STRICT ROLE GUARD
  if (!isAdmin) {
    return (
      <SafeAreaView style={adminStyles.guardContainer}>
        <View style={adminStyles.guardCard}>
          <Text style={adminStyles.guardEmoji}>🛡️</Text>
          <Text style={adminStyles.guardTitle}>
            Akses Khusus Administrator
          </Text>
          <Text style={adminStyles.guardDesc}>
            Silakan masuk dengan akun ber-role Admin untuk mengelola katalog &amp;
            transaksi.
          </Text>
          <Pressable
            style={[adminStyles.primaryBtn, { width: "100%" }]}
            onPress={() => router.replace("/")}
          >
            <Text style={adminStyles.primaryBtnText}>
              Kembali ke Beranda
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const handleAttachGps = async () => {
    setLocatingGps(true);
    try {
      const loc = await fetchCurrentPickupLocation();
      setLokasiPickup(loc.formattedLabel);
      Alert.alert("GPS COD Diambil", loc.formattedLabel);
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Akses GPS", err?.message || "Izin lokasi ditolak.");
    } finally {
      setLocatingGps(false);
    }
  };

  const handleAttachDocument = async () => {
    try {
      const doc = await pickCuratedDocument();
      if (doc) {
        setDokumenKurasi(`${doc.name} (${doc.mimeType})`);
        Alert.alert("Dokumen Dilampirkan", doc.name);
      }
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Memilih Dokumen", err?.message || "Picker gagal.");
    }
  };

  const handleSaveKostum = async () => {
    const cleanName = namaKostum.trim();
    const numericPrice = parseInt(hargaSewa.replace(/\D/g, ""), 10);

    if (!cleanName) {
      await triggerHaptic("warning");
      Alert.alert("Validasi", "Nama kostum wajib diisi.");
      return;
    }

    if (isNaN(numericPrice) || numericPrice <= 0) {
      await triggerHaptic("warning");
      Alert.alert("Validasi", "Harga sewa harus angka > 0.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        namaKostum: cleanName,
        idSeri,
        idKategori,
        idUkuran,
        idGrade,
        idPemilik,
        hargaSewa: numericPrice,
        status,
        deskripsi: deskripsi.trim(),
        lokasiPickup: lokasiPickup.trim() || null,
        dokumenKurasi: dokumenKurasi.trim() || null,
        fotoVerifikasiUri: fotoVerifikasiUri.trim() || null,
      };

      if (editingId !== null) {
        const updated = await updateKostum(editingId, payload);
        await triggerHaptic("success");
        await triggerAutoNotification({
          eventKey: `kostum-upd-${updated.idKostum}-${updated.namaKostum}-${updated.status ?? "tersedia"}-${updated.hargaSewa}`,
          title: `✏️ Kostum Diperbarui · #${editingId}`,
          body: `${cleanName} (${status}, ${formatRupiah(numericPrice)}).`,
          channelId: NOTIFICATION_CHANNELS.kurasi,
          sourceLabel: "Perubahan Katalog Admin",
          showSystemNotification: false,
          showBanner: false,
          markAsRead: true,
          data: { route: "/admin", tab: "kostums", idKostum: editingId },
        });
        Alert.alert(
          "Diperbarui",
          `Kostum #${editingId} berhasil diperbarui.`
        );
      } else {
        const created = await createKostum(payload, user?.id);
        await triggerHaptic("success");
        await triggerAutoNotification({
          eventKey: `kostum-new-${created.idKostum}`,
          title: "🎭 Kostum Baru Ditambahkan",
          body: `${created.namaKostum} masuk katalog (${created.status ?? "tersedia"}).`,
          channelId: NOTIFICATION_CHANNELS.kurasi,
          sourceLabel: "Perubahan Katalog Admin",
          showSystemNotification: false,
          showBanner: false,
          markAsRead: true,
          data: { route: "/admin", tab: "kostums", idKostum: created.idKostum },
        });
        if (created.status === "tersedia") {
          notifyPushTokensByRoleAsync({
            targetRole: "customer",
            title: "🎭 Kostum Baru Siap Sewa!",
            body: `${created.namaKostum} (${formatRupiah(created.hargaSewa)}/3hr) kini tersedia di katalog.`,
            channelId: NOTIFICATION_CHANNELS.kurasi,
            data: {
              route: `/kostum/${created.idKostum}`,
              idKostum: created.idKostum,
            },
            excludeToken: registration?.expoPushToken,
          }).catch(() => {});
        }
        Alert.alert(
          "Ditambahkan",
          `"${created.namaKostum}" berhasil ditambahkan.`
        );
      }

      resetForm();
      setShowForm(false);
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gagal Menyimpan",
        err?.message || "Periksa koneksi & skema Supabase."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = async (item: Kostum) => {
    await triggerHaptic("light");
    setEditingId(item.idKostum);
    setNamaKostum(item.namaKostum);
    setHargaSewa(String(item.hargaSewa));
    setDeskripsi(item.deskripsi ?? "");
    setIdSeri(item.idSeri);
    setIdKategori(item.idKategori);
    setIdUkuran(item.idUkuran);
    setIdGrade(item.idGrade);
    setIdPemilik(item.idPemilik);
    setStatus(item.status ?? "tersedia");
    setLokasiPickup(item.lokasiPickup ?? "");
    setDokumenKurasi(item.dokumenKurasi ?? "");
    setFotoVerifikasiUri(item.fotoVerifikasiUri ?? "");
    setShowForm(true);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleConfirmDelete = (item: Kostum) => {
    triggerHaptic("warning");
    Alert.alert("Hapus Kostum?", `Hapus "${item.namaKostum}"?`, [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteKostum(item.idKostum);
            await triggerHaptic("success");
            await triggerAutoNotification({
              eventKey: `kostum-del-${item.idKostum}`,
              title: `🗑️ Kostum Dihapus · #${item.idKostum}`,
              body: `${item.namaKostum} dihapus dari inventaris katalog.`,
              channelId: NOTIFICATION_CHANNELS.kurasi,
              sourceLabel: "Perubahan Katalog Admin",
              showSystemNotification: false,
              showBanner: false,
              markAsRead: true,
              data: { route: "/admin", tab: "kostums" },
            });
            if (editingId === item.idKostum) {
              resetForm();
              setShowForm(false);
            }
            await loadAdminData();
          } catch (err: any) {
            await triggerHaptic("error");
            Alert.alert("Gagal Menghapus", err?.message || "Error Supabase.");
          }
        },
      },
    ]);
  };

  const handleSeedKostums = async () => {
    setSeeding(true);
    try {
      const inserted = await seedInitialKostums(user?.id);
      await triggerHaptic("success");
      Alert.alert(
        "Sinkronisasi Berhasil",
        `${inserted.length} kostum disinkronkan ke Supabase.`
      );
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Sinkronisasi Gagal", err?.message || "Error Supabase.");
    } finally {
      setSeeding(false);
    }
  };

  const handleCurateRepurposing = async (
    item: RepurposingRecord,
    gradeLabel: string,
    approve: boolean
  ) => {
    try {
      const updated = await updateRepurposingCurator(
        item.idRepurposing,
        approve ? gradeLabel : "Perlu Revisi Foto/Kelengkapan",
        approve
          ? "Disetujui Masuk Listing Chileorent"
          : "Menunggu Revisi Penjual"
      );
      await triggerHaptic("success");

      const notifTitle = approve
        ? `✅ Kurasi Disetujui · ${item.kodePengajuan}`
        : `📝 Revisi Kurasi · ${item.kodePengajuan}`;
      const notifBody = `${item.karakter} → ${updated.gradeAdmin}`;

      await triggerAutoNotification({
        eventKey: `rep-upd-${updated.idRepurposing}-${updated.status}-${updated.gradeAdmin}`,
        title: notifTitle,
        body: notifBody,
        channelId: NOTIFICATION_CHANNELS.kurasi,
        sourceLabel: "Kurasi Admin",
        showSystemNotification: false,
        showBanner: false,
        markAsRead: true,
        data: {
          route: "/admin",
          tab: "kurasi",
          kodePengajuan: item.kodePengajuan,
        },
      });

      notifyPushTokensByRoleAsync({
        targetRole: "customer",
        targetUserId: item.userId,
        title: approve
          ? `🎉 Alih Fungsi ${item.kodePengajuan} Disetujui!`
          : `📝 Revisi Alih Fungsi ${item.kodePengajuan}`,
        body: `${item.karakter} (${item.seri}): ${updated.gradeAdmin}. Ketuk untuk melihat detail.`,
        channelId: NOTIFICATION_CHANNELS.kurasi,
        data: {
          route: "/dashboard",
          tab: "alih",
          kodePengajuan: item.kodePengajuan,
        },
        excludeToken: registration?.expoPushToken,
      }).catch(() => {});

      Alert.alert(
        approve ? "Kurasi Disetujui" : "Revisi Dikirim",
        `${item.kodePengajuan} diperbarui.`
      );
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Update", err?.message || "Error Supabase.");
    }
  };

  const handlePublishToCatalog = async (item: RepurposingRecord) => {
    try {
      await publishRepurposingToKostum(item, user?.id);
      await triggerHaptic("success");
      await triggerAutoNotification({
        eventKey: `rep-pub-${item.idRepurposing}-${item.kodePengajuan}`,
        title: `🌟 Terbit di Katalog · ${item.kodePengajuan}`,
        body: `${item.karakter} (${item.seri}) kini aktif di katalog sewa.`,
        channelId: NOTIFICATION_CHANNELS.kurasi,
        sourceLabel: "Penerbitan Katalog",
        showSystemNotification: false,
        showBanner: false,
        markAsRead: true,
        data: { route: "/admin", tab: "kostums" },
      });

      notifyPushTokensByRoleAsync({
        targetRole: "customer",
        title: `🌟 Kostum Baru Rilis: ${item.karakter}`,
        body: `${item.karakter} (${item.seri}) hasil alih fungsi kini siap disewa!`,
        channelId: NOTIFICATION_CHANNELS.kurasi,
        data: { route: "/catalog" },
        excludeToken: registration?.expoPushToken,
      }).catch(() => {});

      Alert.alert(
        "Terbit di Katalog",
        `${item.karakter} (${item.seri}) kini tampil di katalog sewa.`
      );
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Menerbitkan", err?.message || "Error Supabase.");
    }
  };

  const handleReleaseEscrow = async (eItem: EscrowTransaction) => {
    try {
      const updated = await releaseEscrowTransaction(eItem.idEscrow);
      await triggerHaptic("success");
      await triggerAutoNotification({
        eventKey: `esc-upd-${updated.idEscrow}-${updated.statusDana}`,
        title: `🛡️ Dana Escrow ${eItem.kodeEscrow} Dilepas`,
        body: `${formatRupiah(eItem.nominalEscrow)} dicairkan ke ${eItem.namaPemilik}.`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        sourceLabel: "Approval Escrow",
        showSystemNotification: false,
        showBanner: false,
        markAsRead: true,
        data: { route: "/admin", tab: "escrow", kodeEscrow: eItem.kodeEscrow },
      });

      notifyPushTokensByRoleAsync({
        targetRole: "customer",
        targetUserId: eItem.userId,
        title: `🛡️ Dana Escrow ${eItem.kodeEscrow} Selesai Dicairkan`,
        body: `${eItem.jenisAlur} (${formatRupiah(eItem.nominalEscrow)}) telah diproses Admin.`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        data: { route: "/dashboard", tab: "rent", kodeEscrow: eItem.kodeEscrow },
        excludeToken: registration?.expoPushToken,
      }).catch(() => {});

      Alert.alert("Escrow Dilepas", `Dana ${eItem.kodeEscrow} dicairkan.`);
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Update", err?.message || "Error Supabase.");
    }
  };

  const handleSaveResi = async (r: RentalRecord) => {
    const resi = (resiDrafts[r.idRental] ?? "").trim() || generateResiNumber();
    try {
      const updated = await updateRentalTracking(r.idRental, resi);
      await triggerHaptic("success");
      await triggerAutoNotification({
        eventKey: `rental-stat-${updated.idRental}-${updated.statusBarang}-${updated.nomorResi}`,
        title: `📦 Resi ${r.kodeBooking} Diperbarui`,
        body: `${r.namaKostum} dikirim dengan resi ${resi}.`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        sourceLabel: "Pengiriman Pesanan",
        showSystemNotification: false,
        showBanner: false,
        markAsRead: true,
        data: { route: "/admin", tab: "escrow", kodeBooking: r.kodeBooking, resi },
      });

      notifyPushTokensByRoleAsync({
        targetRole: "customer",
        targetUserId: r.userId,
        title: `🚚 Pesanan ${r.kodeBooking} Sedang Dikirim!`,
        body: `${r.namaKostum} dikirim via ${r.kurir} · Resi: ${resi}.`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        data: {
          route: "/dashboard",
          tab: "rent",
          kodeBooking: r.kodeBooking,
          resi,
        },
        excludeToken: registration?.expoPushToken,
      }).catch(() => {});

      Alert.alert("Resi Disimpan", `Nomor resi ${resi} tersimpan.`);
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Update Resi", err?.message || "Error Supabase.");
    }
  };

  const handleMarkRentalDone = async (r: RentalRecord) => {
    try {
      const updated = await updateRentalStatus(
        r.idRental,
        "Selesai (Barang Aman)"
      );
      await triggerHaptic("success");
      await triggerAutoNotification({
        eventKey: `rental-stat-${updated.idRental}-${updated.statusBarang}-${updated.nomorResi}`,
        title: `✅ Sewa Selesai · ${r.kodeBooking}`,
        body: `${r.namaKostum} telah diterima kembali dengan aman.`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        sourceLabel: "Penyelesaian Sewa",
        showSystemNotification: false,
        showBanner: false,
        markAsRead: true,
        data: { route: "/admin", tab: "escrow", kodeBooking: r.kodeBooking },
      });

      notifyPushTokensByRoleAsync({
        targetRole: "customer",
        targetUserId: r.userId,
        title: `✅ Sewa ${r.kodeBooking} Selesai`,
        body: `${r.namaKostum} telah dikonfirmasi selesai oleh Admin. Terima kasih telah menyewa di Chileorent!`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        data: { route: "/dashboard", tab: "rent", kodeBooking: r.kodeBooking },
        excludeToken: registration?.expoPushToken,
      }).catch(() => {});

      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Update Status", err?.message || "Error Supabase.");
    }
  };

  const handleCopyKostum = async (item: Kostum) => {
    const summary = `[Chileorent #${item.idKostum}] ${item.namaKostum} | ${getSeri(item.idSeri)} | Size ${getUkuran(item.idUkuran)} | ${formatRupiah(item.hargaSewa)}/3hr`;
    const ok = await copyTextWithFeedback(summary);
    if (ok) {
      Alert.alert("Disalin", "Ringkasan kostum berhasil disalin.");
    }
  };

  const pendingKurasiCount = repurposingList.filter(
    (x) => x.status.includes("Menunggu") || x.status.includes("Proses")
  ).length;
  const totalEscrowAmount = escrowList.reduce(
    (acc, cur) => acc + (cur.nominalEscrow || 0),
    0
  );

  const cloudOk = cloudStatus?.connected && cloudStatus?.tableReady;

  return (
    <SafeAreaView style={adminStyles.safeArea} edges={["bottom"]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={adminStyles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* HEADER ADMIN BERSIH (SELARAS admin-dashboard.html) */}
        <View style={[adminStyles.headerBanner, { backgroundColor: "#0f172a" }]}>
          <View style={adminStyles.headerTopRow}>
            <View style={adminStyles.adminBadge}>
              <Text style={adminStyles.adminBadgeText}>👑 ADMIN</Text>
            </View>
            <Pressable
              onPress={() => {
                triggerHaptic("light");
                if (!cloudOk && cloudStatus?.message) {
                  Alert.alert("Status Database", cloudStatus.message, [
                    { text: "Muat Ulang", onPress: onRefresh },
                    { text: "Tutup", style: "cancel" },
                  ]);
                } else {
                  onRefresh();
                }
              }}
              style={{
                backgroundColor: cloudOk
                  ? "rgba(16, 185, 129, 0.18)"
                  : "rgba(245, 158, 11, 0.22)",
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 999,
              }}
            >
              <Text
                style={{
                  color: cloudOk ? "#6ee7b7" : "#fcd34d",
                  fontSize: 11,
                  fontWeight: "700",
                }}
              >
                {cloudOk ? "● Supabase Live" : "● Fallback (Cek)"}
              </Text>
            </Pressable>
          </View>

          <Text style={adminStyles.headerTitle}>Dashboard Administrator</Text>
          <Text style={adminStyles.headerSubtitle} numberOfLines={1}>
            {user?.user_metadata?.callsign || user?.email}
          </Text>
        </View>

        {/* METRICS */}
        <View style={adminStyles.metricsRow}>
          <View style={adminStyles.metricCard}>
            <Text style={adminStyles.metricValue}>{kostums.length}</Text>
            <Text style={adminStyles.metricLabel}>Kostum</Text>
          </View>
          <View style={adminStyles.metricCard}>
            <Text style={[adminStyles.metricValue, { color: "#d97706" }]}>
              {pendingKurasiCount}
            </Text>
            <Text style={adminStyles.metricLabel}>Kurasi</Text>
          </View>
          <View style={adminStyles.metricCard}>
            <Text
              style={[
                adminStyles.metricValue,
                { color: "#059669", fontSize: 13 },
              ]}
            >
              {formatRupiah(totalEscrowAmount)}
            </Text>
            <Text style={adminStyles.metricLabel}>Escrow</Text>
          </View>
        </View>

        {/* SUB-TAB NAVIGASI ADMIN */}
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
          {[
            { id: "kostums" as AdminTab, icon: "🎭", label: "Katalog" },
            {
              id: "kurasi" as AdminTab,
              icon: "✅",
              label: `Kurasi (${repurposingList.length})`,
            },
            { id: "escrow" as AdminTab, icon: "🛡️", label: "Escrow" },
          ].map((t) => {
            const active = activeTab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  triggerHaptic("light");
                  setSelectedTab(t.id);
                }}
                style={[
                  adminStyles.optionChip,
                  {
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                    paddingHorizontal: 8,
                    paddingVertical: 9,
                  },
                  active && {
                    backgroundColor: "#0f172a",
                    borderColor: "#0f172a",
                  },
                ]}
              >
                <Text style={{ fontSize: 12 }}>{t.icon}</Text>
                <Text
                  style={[
                    adminStyles.optionChipText,
                    active && { color: "#ffffff" },
                  ]}
                  numberOfLines={1}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* ==================== TAB 1: KATALOG & CRUD ==================== */}
        {activeTab === "kostums" && (
          <>
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
              <Pressable
                style={[adminStyles.primaryBtn, { flex: 1, marginTop: 0 }]}
                onPress={() => {
                  triggerHaptic("light");
                  if (showForm) {
                    resetForm();
                    setShowForm(false);
                  } else {
                    resetForm();
                    setShowForm(true);
                  }
                }}
              >
                <Text style={adminStyles.primaryBtnText}>
                  {showForm ? "✕ Tutup Form" : "+ Tambah Kostum"}
                </Text>
              </Pressable>

              <Pressable
                style={{
                  backgroundColor: "#059669",
                  borderRadius: 10,
                  paddingHorizontal: 14,
                  justifyContent: "center",
                  alignItems: "center",
                }}
                onPress={handleSeedKostums}
                disabled={seeding}
              >
                {seeding ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text
                    style={{
                      color: "#ffffff",
                      fontSize: 12,
                      fontWeight: "700",
                    }}
                  >
                    Sync 8 Seed
                  </Text>
                )}
              </Pressable>
            </View>

            {showForm && (
              <View style={adminStyles.formCard}>
                <Text style={adminStyles.sectionHeading}>
                  {editingId !== null
                    ? `Edit Kostum #${editingId}`
                    : "Tambah Kostum Baru"}
                </Text>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>NAMA KOSTUM</Text>
                  <TextInput
                    style={adminStyles.textInput}
                    placeholder="Contoh: Nahida - Genshin Impact"
                    placeholderTextColor="#94a3b8"
                    value={namaKostum}
                    onChangeText={setNamaKostum}
                  />
                </View>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>
                    HARGA SEWA / 3 HARI (RP)
                  </Text>
                  <TextInput
                    style={adminStyles.textInput}
                    placeholder="150000"
                    placeholderTextColor="#94a3b8"
                    value={hargaSewa}
                    onChangeText={setHargaSewa}
                    keyboardType="numeric"
                  />
                </View>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>
                    DESKRIPSI &amp; KELENGKAPAN
                  </Text>
                  <TextInput
                    style={[adminStyles.textInput, adminStyles.textArea]}
                    placeholder="Detail wig, props, sepatu..."
                    placeholderTextColor="#94a3b8"
                    value={deskripsi}
                    onChangeText={setDeskripsi}
                    multiline
                  />
                </View>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>SERI</Text>
                  <View style={adminStyles.chipWrap}>
                    {seris.map((s) => (
                      <Pressable
                        key={s.idSeri}
                        style={[
                          adminStyles.optionChip,
                          idSeri === s.idSeri && adminStyles.optionChipActive,
                        ]}
                        onPress={() => setIdSeri(s.idSeri)}
                      >
                        <Text
                          style={[
                            adminStyles.optionChipText,
                            idSeri === s.idSeri &&
                              adminStyles.optionChipTextActive,
                          ]}
                        >
                          {s.namaSeri}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>KATEGORI</Text>
                  <View style={adminStyles.chipWrap}>
                    {kategoris.map((k) => (
                      <Pressable
                        key={k.idKategori}
                        style={[
                          adminStyles.optionChip,
                          idKategori === k.idKategori &&
                            adminStyles.optionChipActive,
                        ]}
                        onPress={() => setIdKategori(k.idKategori)}
                      >
                        <Text
                          style={[
                            adminStyles.optionChipText,
                            idKategori === k.idKategori &&
                              adminStyles.optionChipTextActive,
                          ]}
                        >
                          {k.namaKategori}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>UKURAN</Text>
                  <View style={adminStyles.chipWrap}>
                    {ukurans.map((u) => (
                      <Pressable
                        key={u.idUkuran}
                        style={[
                          adminStyles.optionChip,
                          idUkuran === u.idUkuran &&
                            adminStyles.optionChipActive,
                        ]}
                        onPress={() => setIdUkuran(u.idUkuran)}
                      >
                        <Text
                          style={[
                            adminStyles.optionChipText,
                            idUkuran === u.idUkuran &&
                              adminStyles.optionChipTextActive,
                          ]}
                        >
                          {u.namaUkuran}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>GRADE FISIK</Text>
                  <View style={adminStyles.chipWrap}>
                    {grades.map((g) => (
                      <Pressable
                        key={g.idGrade}
                        style={[
                          adminStyles.optionChip,
                          idGrade === g.idGrade && adminStyles.optionChipActive,
                        ]}
                        onPress={() => setIdGrade(g.idGrade)}
                      >
                        <Text
                          style={[
                            adminStyles.optionChipText,
                            idGrade === g.idGrade &&
                              adminStyles.optionChipTextActive,
                          ]}
                        >
                          {g.namaGrade}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>PEMILIK</Text>
                  <View style={adminStyles.chipWrap}>
                    {pemiliks.map((p) => (
                      <Pressable
                        key={p.idPemilik}
                        style={[
                          adminStyles.optionChip,
                          idPemilik === p.idPemilik &&
                            adminStyles.optionChipActive,
                        ]}
                        onPress={() => setIdPemilik(p.idPemilik)}
                      >
                        <Text
                          style={[
                            adminStyles.optionChipText,
                            idPemilik === p.idPemilik &&
                              adminStyles.optionChipTextActive,
                          ]}
                        >
                          {p.namaPemilik}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>STATUS</Text>
                  <View style={adminStyles.chipWrap}>
                    {STATUS_OPTIONS.map((st) => (
                      <Pressable
                        key={st.value}
                        style={[
                          adminStyles.optionChip,
                          status === st.value && adminStyles.optionChipActive,
                        ]}
                        onPress={() => setStatus(st.value)}
                      >
                        <Text
                          style={[
                            adminStyles.optionChipText,
                            status === st.value &&
                              adminStyles.optionChipTextActive,
                          ]}
                        >
                          {st.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <Text style={adminStyles.fieldLabel}>LAMPIRAN COD &amp; KURASI</Text>
                <View style={adminStyles.deviceAttachRow}>
                  <Pressable
                    style={adminStyles.deviceAttachBtn}
                    onPress={handleAttachGps}
                    disabled={locatingGps}
                  >
                    <Text style={adminStyles.deviceAttachBtnText}>
                      {locatingGps ? "GPS..." : "📍 GPS"}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={adminStyles.deviceAttachBtn}
                    onPress={handleAttachDocument}
                  >
                    <Text style={adminStyles.deviceAttachBtnText}>
                      📄 Dokumen
                    </Text>
                  </Pressable>
                  <Pressable
                    style={adminStyles.deviceAttachBtn}
                    onPress={() =>
                      router.push("/device-access?tab=camera" as any)
                    }
                  >
                    <Text style={adminStyles.deviceAttachBtnText}>
                      📷 Kamera
                    </Text>
                  </Pressable>
                </View>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>LOKASI COD</Text>
                  <TextInput
                    style={adminStyles.textInput}
                    placeholder="Isi dari GPS atau ketik manual"
                    placeholderTextColor="#94a3b8"
                    value={lokasiPickup}
                    onChangeText={setLokasiPickup}
                  />
                </View>

                <View style={adminStyles.fieldGroup}>
                  <Text style={adminStyles.fieldLabel}>DOKUMEN KURASI</Text>
                  <TextInput
                    style={adminStyles.textInput}
                    placeholder="Nota kurasi / berkas"
                    placeholderTextColor="#94a3b8"
                    value={dokumenKurasi}
                    onChangeText={setDokumenKurasi}
                  />
                </View>

                <Pressable
                  style={[
                    adminStyles.primaryBtn,
                    submitting && { opacity: 0.65 },
                  ]}
                  onPress={handleSaveKostum}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <Text style={adminStyles.primaryBtnText}>
                      {editingId !== null ? "Simpan Perubahan" : "Simpan Kostum"}
                    </Text>
                  )}
                </Pressable>

                {editingId !== null && (
                  <Pressable
                    style={adminStyles.secondaryBtn}
                    onPress={() => {
                      resetForm();
                      setShowForm(false);
                    }}
                  >
                    <Text style={adminStyles.secondaryBtnText}>Batal Edit</Text>
                  </Pressable>
                )}
              </View>
            )}

            <View style={adminStyles.listHeaderRow}>
              <Text style={adminStyles.sectionHeading}>
                Inventaris ({filteredKostums.length})
              </Text>
              <Pressable onPress={loadAdminData}>
                <Text
                  style={{ color: "#4f46e5", fontWeight: "700", fontSize: 12 }}
                >
                  🔄 Muat Ulang
                </Text>
              </Pressable>
            </View>

            <TextInput
              style={[
                adminStyles.textInput,
                { marginBottom: 12, backgroundColor: "#fff" },
              ]}
              placeholder="Cari kostum, seri, atau lokasi..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />

            {loading ? (
              <ActivityIndicator
                size="large"
                color="#4f46e5"
                style={{ marginVertical: 24 }}
              />
            ) : (
              filteredKostums.map((item) => (
                <View key={item.idKostum} style={adminStyles.itemCard}>
                  <View style={adminStyles.itemTopRow}>
                    <Text style={adminStyles.itemTitle}>
                      #{item.idKostum} · {item.namaKostum}
                    </Text>
                    <View
                      style={[
                        adminStyles.statusBadge,
                        { backgroundColor: "#eef2ff" },
                      ]}
                    >
                      <Text
                        style={[
                          adminStyles.statusBadgeText,
                          { color: "#4338ca" },
                        ]}
                      >
                        {(item.status ?? "tersedia").replace("_", " ")}
                      </Text>
                    </View>
                  </View>

                  <Text style={adminStyles.itemMeta}>
                    {item.seri || getSeri(item.idSeri)} ·{" "}
                    {getKategori(item.idKategori)} · Size{" "}
                    {item.ukuran || getUkuran(item.idUkuran)} ·{" "}
                    {getGrade(item.idGrade)}
                  </Text>
                  <Text style={adminStyles.itemMeta}>
                    {item.pemilik || getPemilik(item.idPemilik)}
                  </Text>
                  {item.lokasiPickup ? (
                    <Text style={adminStyles.itemMeta}>
                      📍 {item.lokasiPickup}
                    </Text>
                  ) : null}
                  <Text style={adminStyles.itemPrice}>
                    {formatRupiah(item.hargaSewa)} / 3 Hari
                  </Text>

                  <View style={adminStyles.itemActionRow}>
                    <Pressable
                      style={adminStyles.actionBtnEdit}
                      onPress={() => handleStartEdit(item)}
                    >
                      <Text style={adminStyles.actionBtnEditText}>Edit</Text>
                    </Pressable>
                    <Pressable
                      style={adminStyles.actionBtnCopy}
                      onPress={() => handleCopyKostum(item)}
                    >
                      <Text style={adminStyles.actionBtnCopyText}>Salin</Text>
                    </Pressable>
                    <Pressable
                      style={adminStyles.actionBtnDelete}
                      onPress={() => handleConfirmDelete(item)}
                    >
                      <Text style={adminStyles.actionBtnDeleteText}>Hapus</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </>
        )}

        {/* ==================== TAB 2: KURASI ALIH FUNGSI ==================== */}
        {activeTab === "kurasi" && (
          <View>
            <Text style={adminStyles.sectionHeading}>
              Antrean Kurasi Alih Fungsi
            </Text>
            {repurposingList.map((item) => (
              <View key={item.idRepurposing} style={adminStyles.itemCard}>
                <View style={adminStyles.itemTopRow}>
                  <Text style={adminStyles.itemTitle}>
                    {item.kodePengajuan} · {item.karakter}
                  </Text>
                  <View
                    style={[
                      adminStyles.statusBadge,
                      {
                        backgroundColor: item.status.includes("Disetujui")
                          ? "#dcfce7"
                          : "#fef3c7",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        adminStyles.statusBadgeText,
                        {
                          color: item.status.includes("Disetujui")
                            ? "#166534"
                            : "#b45309",
                        },
                      ]}
                    >
                      {item.status}
                    </Text>
                  </View>
                </View>

                <Text style={adminStyles.itemMeta}>
                  {item.namaPemilik} · {item.seri} · Size {item.ukuran}
                </Text>
                <Text style={adminStyles.itemMeta}>
                  {item.labelSkema} · {formatRupiah(item.hargaAwal)} (Nego{" "}
                  {item.toleransiNego}%)
                </Text>
                <Text
                  style={[
                    adminStyles.itemMeta,
                    { fontWeight: "700", color: "#4338ca" },
                  ]}
                >
                  Kurasi: {item.gradeAdmin}
                </Text>
                {(item.namaBank || item.noRekening) ? (
                  <Text style={adminStyles.itemMeta}>
                    🏦 Rekening: {item.namaBank || "-"} ·{" "}
                    {item.noRekening || "-"}
                  </Text>
                ) : null}

                <View style={adminStyles.itemActionRow}>
                  <Pressable
                    style={adminStyles.actionBtnEdit}
                    onPress={() =>
                      handleCurateRepurposing(item, "Grade A (95%)", true)
                    }
                  >
                    <Text style={adminStyles.actionBtnEditText}>Grade A</Text>
                  </Pressable>
                  <Pressable
                    style={adminStyles.actionBtnCopy}
                    onPress={() =>
                      handleCurateRepurposing(item, "Grade B (85%)", true)
                    }
                  >
                    <Text style={adminStyles.actionBtnCopyText}>Grade B</Text>
                  </Pressable>
                  <Pressable
                    style={adminStyles.actionBtnDelete}
                    onPress={() => handleCurateRepurposing(item, "", false)}
                  >
                    <Text style={adminStyles.actionBtnDeleteText}>Revisi</Text>
                  </Pressable>
                </View>

                {item.status.includes("Disetujui") && (
                  <Pressable
                    style={[adminStyles.secondaryBtn, { marginTop: 8 }]}
                    onPress={() => handlePublishToCatalog(item)}
                  >
                    <Text style={adminStyles.secondaryBtnText}>
                      + Terbitkan ke Katalog Sewa
                    </Text>
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        )}

        {/* ==================== TAB 3: ESCROW & RESI ==================== */}
        {activeTab === "escrow" && (
          <View>
            <Text style={adminStyles.sectionHeading}>
              Rekening Bersama Escrow
            </Text>
            {escrowList.map((e) => (
              <View key={e.idEscrow} style={adminStyles.itemCard}>
                <View style={adminStyles.itemTopRow}>
                  <Text style={adminStyles.itemTitle}>
                    {e.kodeEscrow} · {e.jenisAlur}
                  </Text>
                  <View
                    style={[
                      adminStyles.statusBadge,
                      {
                        backgroundColor: e.statusDana.includes("Selesai")
                          ? "#dcfce7"
                          : "#fef3c7",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        adminStyles.statusBadgeText,
                        {
                          color: e.statusDana.includes("Selesai")
                            ? "#166534"
                            : "#b45309",
                        },
                      ]}
                    >
                      {e.statusDana}
                    </Text>
                  </View>
                </View>
                <Text style={adminStyles.itemMeta}>
                  {e.namaPerental} → {e.namaPemilik}
                </Text>
                <Text style={adminStyles.itemMeta}>
                  Kondisi: {e.kondisiBarang}
                </Text>
                <Text style={adminStyles.itemPrice}>
                  {formatRupiah(e.nominalEscrow)} (Deposit{" "}
                  {formatRupiah(e.nominalDeposit)})
                </Text>

                {!e.statusDana.includes("Selesai") && (
                  <Pressable
                    style={[adminStyles.primaryBtn, { marginTop: 10 }]}
                    onPress={() => handleReleaseEscrow(e)}
                  >
                    <Text style={adminStyles.primaryBtnText}>
                      Lepaskan Dana &amp; Refund
                    </Text>
                  </Pressable>
                )}
              </View>
            ))}

            <Text style={[adminStyles.sectionHeading, { marginTop: 12 }]}>
              Jadwal Sewa &amp; Resi
            </Text>
            {rentalsList.map((r) => (
              <View key={r.idRental} style={adminStyles.itemCard}>
                <Text style={adminStyles.itemTitle}>
                  {r.kodeBooking} · {r.namaKostum}
                </Text>
                <Text style={adminStyles.itemMeta}>
                  {r.namaPenyewa} · {r.tanggalMulai} s/d {r.tanggalSelesai}
                </Text>
                <Text style={adminStyles.itemMeta}>
                  {r.statusBarang} · Resi: {r.nomorResi}
                </Text>
                {r.buktiPembayaranUri ? (
                  <Text style={[adminStyles.itemMeta, { color: "#047857", fontWeight: "700" }]}>
                    📎 Bukti Bayar: {r.buktiPembayaranNama || "Terlampir"}
                  </Text>
                ) : null}
                <TextInput
                  style={[
                    adminStyles.textInput,
                    { marginTop: 8, marginBottom: 8 },
                  ]}
                  placeholder="Nomor resi (cth: JNE-88991122)"
                  placeholderTextColor="#94a3b8"
                  value={resiDrafts[r.idRental] ?? ""}
                  onChangeText={(txt) =>
                    setResiDrafts((prev) => ({ ...prev, [r.idRental]: txt }))
                  }
                />
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Pressable
                    style={[
                      adminStyles.secondaryBtn,
                      { flex: 1, marginTop: 0 },
                    ]}
                    onPress={() => handleSaveResi(r)}
                  >
                    <Text style={adminStyles.secondaryBtnText}>Simpan Resi</Text>
                  </Pressable>
                  <Pressable
                    style={[
                      adminStyles.actionBtnEdit,
                      {
                        paddingHorizontal: 14,
                        justifyContent: "center",
                        alignItems: "center",
                      },
                    ]}
                    onPress={() => handleMarkRentalDone(r)}
                  >
                    <Text style={adminStyles.actionBtnEditText}>✓ Selesai</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
