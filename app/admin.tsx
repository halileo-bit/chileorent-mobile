/* =========================================================
 * Admin Dashboard Pusat (Mirrors Web admin-dashboard.html &
 * dashboard-rental.html #view-owner-luas)
 * - STRICT Role Protection Guard (Hanya role === "admin")
 * - Sub-tab 1: CRUD Database Kostum di Supabase (Create, Read, Update, Delete + Seed)
 * - Sub-tab 2: Antrean Kurasi Alih Fungsi (Setujui Grade A/B/C atau Revisi)
 * - Sub-tab 3: Pengawasan Escrow & Input Resi Sewa
 * - Terintegrasi penuh dengan Expo Device Access (Location, Document, Camera,
 *   Haptics, Clipboard, Device, Network)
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
import { router, useFocusEffect } from "expo-router";
import {
  grades,
  kategoris,
  pemiliks,
  seris,
  ukurans,
} from "@/constants";
import { useAuth } from "@/context";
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
  getDeviceHardwareProfile,
  getDeviceNetworkStatus,
  NOTIFICATION_CHANNELS,
  pickCuratedDocument,
  releaseEscrowTransaction,
  seedInitialKostums,
  sendLocalNotificationNow,
  triggerHaptic,
  updateKostum,
  updateRentalTracking,
  updateRepurposingCurator,
} from "@/services";
import type { NetworkStatusInfo } from "@/services";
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
  const scrollRef = useRef<ScrollView | null>(null);
  const hardware = useMemo(() => getDeviceHardwareProfile(), []);

  const [activeTab, setActiveTab] = useState<AdminTab>("kostums");

  // DATA STATE
  const [kostums, setKostums] = useState<Kostum[]>([]);
  const [repurposingList, setRepurposingList] = useState<RepurposingRecord[]>(
    []
  );
  const [escrowList, setEscrowList] = useState<EscrowTransaction[]>([]);
  const [rentalsList, setRentalsList] = useState<RentalRecord[]>([]);
  const [dataSource, setDataSource] = useState<"supabase" | "fallback">(
    "supabase"
  );
  const [cloudStatus, setCloudStatus] = useState<CloudBridgeResult | null>(
    null
  );
  const [networkInfo, setNetworkInfo] = useState<NetworkStatusInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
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

  // INPUT RESI SEWA STATE
  const [resiDrafts, setResiDrafts] = useState<Record<number, string>>({});

  const loadAdminData = useCallback(async () => {
    try {
      const [bridge, kRes, repRes, escRes, rentRes, net] = await Promise.all([
        testCloudBridge(),
        fetchKostums(),
        fetchRepurposing(),
        fetchEscrowTransactions(),
        fetchRentals(),
        getDeviceNetworkStatus(),
      ]);
      setCloudStatus(bridge);
      setKostums(kRes.data);
      setDataSource(kRes.source);
      setRepurposingList(repRes.data);
      setEscrowList(escRes.data);
      setRentalsList(rentRes.data);
      setNetworkInfo(net);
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

  // STRICT ROLE GUARD (Customer tidak boleh mengakses halaman Admin)
  if (!isAdmin) {
    return (
      <SafeAreaView style={adminStyles.guardContainer}>
        <View style={adminStyles.guardCard}>
          <Text style={adminStyles.guardEmoji}>🛡️</Text>
          <Text style={adminStyles.guardTitle}>
            Akses Ditolak — Khusus Administrator
          </Text>
          <Text style={adminStyles.guardDesc}>
            Halaman ini hanya tersedia untuk sesi Admin. Silakan masuk
            menggunakan akun ber-role Admin.
          </Text>
          <Pressable
            style={[adminStyles.primaryBtn, { width: "100%" }]}
            onPress={() => router.replace("/")}
          >
            <Text style={adminStyles.primaryBtnText}>
              ← Kembali ke Beranda Customer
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
      Alert.alert("Gagal Mengakses GPS", err?.message || "Izin lokasi ditolak.");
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

  // CRUD: CREATE / UPDATE KOSTUM KE SUPABASE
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
      Alert.alert("Validasi", "Harga sewa harus berupa angka > 0.");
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
        await updateKostum(editingId, payload);
        await triggerHaptic("success");
        Alert.alert(
          "Berhasil Diperbarui",
          `Kostum #${editingId} berhasil diperbarui di Supabase.`
        );
      } else {
        const created = await createKostum(payload, user?.id);
        await triggerHaptic("success");
        Alert.alert(
          "Kostum Ditambahkan",
          `"${created.namaKostum}" (#${created.idKostum}) disimpan ke Supabase.`
        );
      }

      resetForm();
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Operasi Supabase Gagal",
        err?.message || "Periksa koneksi dan skema tabel kostums di Supabase."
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
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleConfirmDelete = (item: Kostum) => {
    triggerHaptic("warning");
    Alert.alert(
      "Hapus Kostum?",
      `Hapus "${item.namaKostum}" (#${item.idKostum}) dari Supabase?`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteKostum(item.idKostum);
              await triggerHaptic("success");
              if (editingId === item.idKostum) resetForm();
              await loadAdminData();
            } catch (err: any) {
              await triggerHaptic("error");
              Alert.alert("Gagal Menghapus", err?.message || "Error Supabase.");
            }
          },
        },
      ]
    );
  };

  const handleSeedKostums = async () => {
    setSeeding(true);
    try {
      const inserted = await seedInitialKostums(user?.id);
      await triggerHaptic("success");
      Alert.alert(
        "Seed Berhasil",
        `${inserted.length} kostum Chileorent disinkronkan ke Supabase.`
      );
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Seed Gagal", err?.message || "Error Supabase.");
    } finally {
      setSeeding(false);
    }
  };

  // KURASI GRADE ALIH FUNGSI (ADMIN WEB admin-dashboard.html)
  const handleCurateRepurposing = async (
    item: RepurposingRecord,
    gradeLabel: string,
    approve: boolean
  ) => {
    try {
      await updateRepurposingCurator(
        item.idRepurposing,
        approve ? gradeLabel : "Perlu Revisi Foto/Kelengkapan",
        approve
          ? "Disetujui Masuk Listing Chileorent"
          : "Menunggu Revisi Penjual"
      );
      await triggerHaptic("success");
      sendLocalNotificationNow({
        title: approve ? "✅ Kurasi Alih Fungsi Disetujui" : "📝 Revisi Kurasi Dikirim",
        body: `${item.kodePengajuan} (${item.karakter}) → ${approve ? gradeLabel : "Perlu Revisi"}`,
        channelId: NOTIFICATION_CHANNELS.kurasi,
        data: { route: "/admin", kodePengajuan: item.kodePengajuan },
      }).catch(() => {});
      Alert.alert(
        approve ? "Kurasi Disetujui" : "Catatan Revisi Dikirim",
        `${item.kodePengajuan} diperbarui menjadi ${approve ? gradeLabel : "Perlu Revisi"}.`
      );
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Update Kurasi", err?.message || "Error Supabase.");
    }
  };

  // PELEPASAN DANA ESCROW (ADMIN WEB admin-dashboard.html)
  const handleReleaseEscrow = async (eItem: EscrowTransaction) => {
    try {
      await releaseEscrowTransaction(eItem.idEscrow);
      await triggerHaptic("success");
      sendLocalNotificationNow({
        title: `🛡️ Dana Escrow ${eItem.kodeEscrow} Dilepas`,
        body: `Dana sebesar ${formatRupiah(eItem.nominalEscrow)} dicairkan ke ${eItem.namaPemilik}.`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        data: { route: "/admin", kodeEscrow: eItem.kodeEscrow },
      }).catch(() => {});
      Alert.alert(
        "Escrow Dilepas",
        `Dana ${eItem.kodeEscrow} diteruskan ke pemilik & deposit di-refund.`
      );
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Update Escrow", err?.message || "Error Supabase.");
    }
  };

  // INPUT NOMOR RESI PENGIRIMAN (ADMIN WEB dashboard-rental.html)
  const handleSaveResi = async (r: RentalRecord) => {
    const resi = (resiDrafts[r.idRental] ?? "").trim() || generateResiNumber();
    try {
      await updateRentalTracking(r.idRental, resi);
      await triggerHaptic("success");
      sendLocalNotificationNow({
        title: `📦 Resi Pengiriman ${r.kodeBooking} Diperbarui`,
        body: `${r.namaKostum} dikirim dengan resi ${resi}.`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        data: { route: "/admin", kodeBooking: r.kodeBooking, resi },
      }).catch(() => {});
      Alert.alert(
        "Resi Disimpan",
        `Nomor resi ${resi} untuk ${r.kodeBooking} tersinkron ke Dashboard Customer.`
      );
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Update Resi", err?.message || "Error Supabase.");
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

  return (
    <SafeAreaView style={adminStyles.safeArea} edges={["bottom"]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={adminStyles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* HEADER ADMIN GELAP (SESUAI admin-dashboard.html) */}
        <View style={[adminStyles.headerBanner, { backgroundColor: "#0f172a" }]}>
          <View style={adminStyles.headerTopRow}>
            <View style={adminStyles.adminBadge}>
              <Text style={adminStyles.adminBadgeText}>
                👑 ADMIN CONTROL CENTER
              </Text>
            </View>
            <Text style={{ color: "#94a3b8", fontSize: 11, fontWeight: "700" }}>
              {hardware.modelName} · {networkInfo?.networkType ?? "..."}
            </Text>
          </View>
          <Text style={adminStyles.headerTitle}>
            Dashboard Administrator &amp; Kurator
          </Text>
          <Text style={adminStyles.headerSubtitle}>
            {user?.user_metadata?.callsign || user?.email} · Pusat Kendali
            Database Kostum (Supabase CRUD), Kurasi Grade, &amp; Escrow.
          </Text>

          <Pressable
            style={{
              marginTop: 12,
              backgroundColor: "#1e293b",
              borderWidth: 1,
              borderColor: "#334155",
              borderRadius: 10,
              paddingVertical: 9,
              alignItems: "center",
            }}
            onPress={() => {
              triggerHaptic("light");
              router.push("/device-access" as any);
            }}
          >
            <Text style={{ color: "#e2e8f0", fontSize: 12, fontWeight: "700" }}>
              📱 Buka Studio Device Access (Camera QC, GPS, Document, Hardware)
            </Text>
          </Pressable>

          <Pressable
            style={{
              marginTop: 8,
              backgroundColor: "#312e81",
              borderWidth: 1,
              borderColor: "#4f46e5",
              borderRadius: 10,
              paddingVertical: 9,
              alignItems: "center",
            }}
            onPress={() => {
              triggerHaptic("light");
              router.push("/notifications" as any);
            }}
          >
            <Text style={{ color: "#e0e7ff", fontSize: 12, fontWeight: "700" }}>
              🔔 Pusat Notifikasi, Token Push &amp; Remote Push (Modul 6)
            </Text>
          </Pressable>
        </View>

        {/* STATUS CLOUD BRIDGE SUPABASE */}
        {cloudStatus && (
          <View
            style={[
              adminStyles.statusBanner,
              cloudStatus.connected && cloudStatus.tableReady
                ? adminStyles.statusBannerOk
                : adminStyles.statusBannerWarn,
            ]}
          >
            <Text style={adminStyles.statusBannerTitle}>
              {cloudStatus.connected && cloudStatus.tableReady
                ? "✅ PostgreSQL Supabase Terhubung (Live)"
                : "⚠️ Status Koneksi Supabase / Fallback Lokal"}
            </Text>
            <Text style={adminStyles.statusBannerText}>
              {cloudStatus.message} (Sumber:{" "}
              {dataSource === "supabase" ? "Supabase" : "Fallback Lokal"})
            </Text>
            {(!cloudStatus.connected || !cloudStatus.tableReady) && (
              <Pressable
                style={{
                  marginTop: 8,
                  alignSelf: "flex-start",
                  backgroundColor: "#92400e",
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 6,
                }}
                onPress={() => {
                  triggerHaptic("light");
                  onRefresh();
                }}
              >
                <Text style={{ color: "#ffffff", fontSize: 11, fontWeight: "700" }}>
                  🔄 Cek Ulang Koneksi Supabase
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* METRICS PLATFORM (SESUAI admin-dashboard.html) */}
        <View style={adminStyles.metricsRow}>
          <View style={adminStyles.metricCard}>
            <Text style={adminStyles.metricValue}>{kostums.length}</Text>
            <Text style={adminStyles.metricLabel}>Total Kostum</Text>
          </View>
          <View style={adminStyles.metricCard}>
            <Text style={[adminStyles.metricValue, { color: "#d97706" }]}>
              {pendingKurasiCount}
            </Text>
            <Text style={adminStyles.metricLabel}>Antrean Kurasi</Text>
          </View>
          <View style={adminStyles.metricCard}>
            <Text style={[adminStyles.metricValue, { color: "#059669", fontSize: 14 }]}>
              {formatRupiah(totalEscrowAmount)}
            </Text>
            <Text style={adminStyles.metricLabel}>Dana Escrow</Text>
          </View>
        </View>

        {/* SUB-TAB NAVIGASI ADMIN */}
        <View style={{ flexDirection: "row", gap: 6, marginBottom: 14 }}>
          {[
            { id: "kostums" as AdminTab, label: "🎭 CRUD Kostum" },
            { id: "kurasi" as AdminTab, label: `✅ Kurasi (${repurposingList.length})` },
            { id: "escrow" as AdminTab, label: `🛡️ Escrow & Resi` },
          ].map((t) => (
            <Pressable
              key={t.id}
              onPress={() => {
                triggerHaptic("light");
                setActiveTab(t.id);
              }}
              style={[
                adminStyles.optionChip,
                { flex: 1, alignItems: "center", paddingVertical: 10 },
                activeTab === t.id && {
                  backgroundColor: "#0f172a",
                  borderColor: "#0f172a",
                },
              ]}
            >
              <Text
                style={[
                  adminStyles.optionChipText,
                  activeTab === t.id && { color: "#ffffff" },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* ==================== TAB 1: CRUD KOSTUM SUPABASE ==================== */}
        {activeTab === "kostums" && (
          <>
            <Pressable
              style={adminStyles.seedBtn}
              onPress={handleSeedKostums}
              disabled={seeding}
            >
              {seeding ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={adminStyles.seedBtnText}>
                  🌱 Sinkronkan / Seed 8 Kostum Web ke Supabase
                </Text>
              )}
            </Pressable>

            <View style={adminStyles.formCard}>
              <Text style={adminStyles.sectionHeading}>
                {editingId !== null
                  ? `✏️ Edit Kostum #${editingId} (Update Supabase)`
                  : "➕ Tambah Kostum Baru (Create Supabase)"}
              </Text>

              <View style={adminStyles.fieldGroup}>
                <Text style={adminStyles.fieldLabel}>NAMA KOSTUM</Text>
                <TextInput
                  style={adminStyles.textInput}
                  placeholder="Contoh: Nahida - Genshin Impact Sumeru"
                  placeholderTextColor="#94a3b8"
                  value={namaKostum}
                  onChangeText={setNamaKostum}
                />
              </View>

              <View style={adminStyles.fieldGroup}>
                <Text style={adminStyles.fieldLabel}>HARGA SEWA / 3 HARI (RP)</Text>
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
                <Text style={adminStyles.fieldLabel}>DESKRIPSI &amp; KELENGKAPAN</Text>
                <TextInput
                  style={[adminStyles.textInput, adminStyles.textArea]}
                  placeholder="Deskripsikan detail wig, props, sepatu, atau kondisi minus..."
                  placeholderTextColor="#94a3b8"
                  value={deskripsi}
                  onChangeText={setDeskripsi}
                  multiline
                />
              </View>

              {/* SERI */}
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
                          idSeri === s.idSeri && adminStyles.optionChipTextActive,
                        ]}
                      >
                        {s.namaSeri}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* KATEGORI */}
              <View style={adminStyles.fieldGroup}>
                <Text style={adminStyles.fieldLabel}>KATEGORI</Text>
                <View style={adminStyles.chipWrap}>
                  {kategoris.map((k) => (
                    <Pressable
                      key={k.idKategori}
                      style={[
                        adminStyles.optionChip,
                        idKategori === k.idKategori && adminStyles.optionChipActive,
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

              {/* UKURAN */}
              <View style={adminStyles.fieldGroup}>
                <Text style={adminStyles.fieldLabel}>UKURAN</Text>
                <View style={adminStyles.chipWrap}>
                  {ukurans.map((u) => (
                    <Pressable
                      key={u.idUkuran}
                      style={[
                        adminStyles.optionChip,
                        idUkuran === u.idUkuran && adminStyles.optionChipActive,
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

              {/* GRADE */}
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
                          idGrade === g.idGrade && adminStyles.optionChipTextActive,
                        ]}
                      >
                        {g.namaGrade}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* PEMILIK */}
              <View style={adminStyles.fieldGroup}>
                <Text style={adminStyles.fieldLabel}>PEMILIK / MITRA</Text>
                <View style={adminStyles.chipWrap}>
                  {pemiliks.map((p) => (
                    <Pressable
                      key={p.idPemilik}
                      style={[
                        adminStyles.optionChip,
                        idPemilik === p.idPemilik && adminStyles.optionChipActive,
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

              {/* STATUS */}
              <View style={adminStyles.fieldGroup}>
                <Text style={adminStyles.fieldLabel}>STATUS KOSTUM</Text>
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
                          status === st.value && adminStyles.optionChipTextActive,
                        ]}
                      >
                        {st.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* DEVICE ACCESS ATTACH */}
              <Text style={adminStyles.fieldLabel}>
                LAMPIRAN DEVICE ACCESS (GPS COD / DOKUMEN / KAMERA QC)
              </Text>
              <View style={adminStyles.deviceAttachRow}>
                <Pressable
                  style={adminStyles.deviceAttachBtn}
                  onPress={handleAttachGps}
                  disabled={locatingGps}
                >
                  <Text style={adminStyles.deviceAttachBtnText}>
                    {locatingGps ? "GPS..." : "📍 Ambil GPS COD"}
                  </Text>
                </Pressable>
                <Pressable
                  style={adminStyles.deviceAttachBtn}
                  onPress={handleAttachDocument}
                >
                  <Text style={adminStyles.deviceAttachBtnText}>
                    📄 Pilih Dokumen
                  </Text>
                </Pressable>
                <Pressable
                  style={adminStyles.deviceAttachBtn}
                  onPress={() => router.push("/device-access?tab=camera" as any)}
                >
                  <Text style={adminStyles.deviceAttachBtnText}>
                    📷 Kamera QC
                  </Text>
                </Pressable>
              </View>

              <View style={adminStyles.fieldGroup}>
                <Text style={adminStyles.fieldLabel}>LOKASI PICKUP / COD</Text>
                <TextInput
                  style={adminStyles.textInput}
                  placeholder="Terisi otomatis dari GPS atau ketik manual"
                  placeholderTextColor="#94a3b8"
                  value={lokasiPickup}
                  onChangeText={setLokasiPickup}
                />
              </View>

              <View style={adminStyles.fieldGroup}>
                <Text style={adminStyles.fieldLabel}>DOKUMEN KURASI / NOTA</Text>
                <TextInput
                  style={adminStyles.textInput}
                  placeholder="Nama dokumen kurasi / nota"
                  placeholderTextColor="#94a3b8"
                  value={dokumenKurasi}
                  onChangeText={setDokumenKurasi}
                />
              </View>

              <Pressable
                style={[adminStyles.primaryBtn, submitting && { opacity: 0.65 }]}
                onPress={handleSaveKostum}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={adminStyles.primaryBtnText}>
                    {editingId !== null
                      ? "💾 Simpan Perubahan ke Supabase"
                      : "➕ Simpan Kostum Baru ke Supabase"}
                  </Text>
                )}
              </Pressable>

              {editingId !== null && (
                <Pressable style={adminStyles.secondaryBtn} onPress={resetForm}>
                  <Text style={adminStyles.secondaryBtnText}>
                    Batal Edit &amp; Buat Baru
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={adminStyles.listHeaderRow}>
              <Text style={adminStyles.sectionHeading}>
                📦 Daftar Kostum ({filteredKostums.length})
              </Text>
              <Pressable onPress={loadAdminData}>
                <Text style={{ color: "#4f46e5", fontWeight: "700", fontSize: 13 }}>
                  🔄 Muat Ulang
                </Text>
              </Pressable>
            </View>

            <TextInput
              style={[
                adminStyles.textInput,
                { marginBottom: 12, backgroundColor: "#fff" },
              ]}
              placeholder="Cari nama kostum, seri, atau lokasi..."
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
                    Pemilik: {item.pemilik || getPemilik(item.idPemilik)}
                  </Text>
                  {item.lokasiPickup ? (
                    <Text style={adminStyles.itemMeta}>
                      📍 COD: {item.lokasiPickup}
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
                      <Text style={adminStyles.actionBtnEditText}>✏️ Edit</Text>
                    </Pressable>
                    <Pressable
                      style={adminStyles.actionBtnCopy}
                      onPress={() => handleCopyKostum(item)}
                    >
                      <Text style={adminStyles.actionBtnCopyText}>📋 Salin</Text>
                    </Pressable>
                    <Pressable
                      style={adminStyles.actionBtnDelete}
                      onPress={() => handleConfirmDelete(item)}
                    >
                      <Text style={adminStyles.actionBtnDeleteText}>
                        🗑️ Hapus
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </>
        )}

        {/* ==================== TAB 2: ANTREAN KURASI ALIH FUNGSI ==================== */}
        {activeTab === "kurasi" && (
          <View>
            <Text style={adminStyles.sectionHeading}>
              ✅ Antrean Verifikasi &amp; Kurasi Alih Fungsi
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
                  Pemilik: {item.namaPemilik} ({item.kategoriPemilik})
                </Text>
                <Text style={adminStyles.itemMeta}>
                  Seri: {item.seri} · Size {item.ukuran} · {item.labelSkema}
                </Text>
                <Text style={adminStyles.itemMeta}>
                  Harga: {formatRupiah(item.hargaAwal)} (Nego{" "}
                  {item.toleransiNego}% → Min {formatRupiah(item.hargaTerendah)})
                </Text>
                <Text
                  style={[
                    adminStyles.itemMeta,
                    { fontWeight: "700", color: "#4338ca" },
                  ]}
                >
                  Grade Kurasi Saat Ini: {item.gradeAdmin}
                </Text>

                <View style={adminStyles.itemActionRow}>
                  <Pressable
                    style={adminStyles.actionBtnEdit}
                    onPress={() =>
                      handleCurateRepurposing(item, "Grade A (95%)", true)
                    }
                  >
                    <Text style={adminStyles.actionBtnEditText}>
                      ✓ Setujui Grade A
                    </Text>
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
              </View>
            ))}
          </View>
        )}

        {/* ==================== TAB 3: PENGAWASAN ESCROW & RESI ==================== */}
        {activeTab === "escrow" && (
          <View>
            <Text style={adminStyles.sectionHeading}>
              🛡️ Pengawasan Rekening Bersama Escrow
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
                  Perental: {e.namaPerental} → Pemilik: {e.namaPemilik}
                </Text>
                <Text style={adminStyles.itemMeta}>
                  Kondisi: {e.kondisiBarang}
                </Text>
                <Text style={adminStyles.itemPrice}>
                  {formatRupiah(e.nominalEscrow)} (Deposit:{" "}
                  {formatRupiah(e.nominalDeposit)})
                </Text>

                {!e.statusDana.includes("Selesai") && (
                  <Pressable
                    style={[adminStyles.primaryBtn, { marginTop: 10 }]}
                    onPress={() => handleReleaseEscrow(e)}
                  >
                    <Text style={adminStyles.primaryBtnText}>
                      ✓ Lepaskan Dana &amp; Refund Deposit
                    </Text>
                  </Pressable>
                )}
              </View>
            ))}

            <Text style={[adminStyles.sectionHeading, { marginTop: 12 }]}>
              🚚 Jadwal Sewa &amp; Input Nomor Resi
            </Text>
            {rentalsList.map((r) => (
              <View key={r.idRental} style={adminStyles.itemCard}>
                <Text style={adminStyles.itemTitle}>
                  {r.kodeBooking} · {r.namaKostum}
                </Text>
                <Text style={adminStyles.itemMeta}>
                  Penyewa: {r.namaPenyewa} · {r.tanggalMulai} s/d{" "}
                  {r.tanggalSelesai}
                </Text>
                <Text style={adminStyles.itemMeta}>
                  Status: {r.statusBarang} · Resi: {r.nomorResi}
                </Text>
                <TextInput
                  style={[adminStyles.textInput, { marginTop: 8, marginBottom: 8 }]}
                  placeholder="Masukkan nomor resi baru (cth: JNE-88991122)"
                  placeholderTextColor="#94a3b8"
                  value={resiDrafts[r.idRental] ?? ""}
                  onChangeText={(txt) =>
                    setResiDrafts((prev) => ({ ...prev, [r.idRental]: txt }))
                  }
                />
                <Pressable
                  style={adminStyles.secondaryBtn}
                  onPress={() => handleSaveResi(r)}
                >
                  <Text style={adminStyles.secondaryBtnText}>
                    💾 Simpan &amp; Sinkronkan Resi ke Customer
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
