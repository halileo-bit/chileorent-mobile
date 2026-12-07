/* =========================================================
 * Halaman Admin Dashboard (Admin Page) - CRUD Kostum di Supabase
 * Saran Aslab:
 * 1. Tambahkan Admin Page
 * 2. Database Kostum, Login ke Supabase
 * 3. CRUD in Supabase (Create, Read, Update, Delete)
 * Terintegrasi dengan Expo Device Access (Location, Document Picker,
 * Camera, Haptics, Clipboard, Device, Network)
 * ========================================================= */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { router } from "expo-router";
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
import { supabase, testCloudBridge } from "@/lib/supabase";
import type { CloudBridgeResult } from "@/lib/supabase";
import {
  copyTextWithFeedback,
  createKostum,
  deleteKostum,
  fetchCurrentPickupLocation,
  fetchKostums,
  getDeviceHardwareProfile,
  getDeviceNetworkStatus,
  pickCuratedDocument,
  seedInitialKostums,
  triggerHaptic,
  updateKostum,
} from "@/services";
import type { NetworkStatusInfo } from "@/services";
import { adminStyles } from "@/styles";
import type { Kostum, KostumStatus } from "@/types";

const STATUS_OPTIONS: { value: KostumStatus; label: string }[] = [
  { value: "tersedia", label: "Tersedia" },
  { value: "disewa", label: "Disewa" },
  { value: "alih_fungsi", label: "Alih Fungsi" },
  { value: "nonaktif", label: "Nonaktif" },
];

export default function AdminDashboardScreen() {
  const { user, signOut } = useAuth();
  const scrollRef = useRef<ScrollView | null>(null);

  const userRole = String(user?.user_metadata?.role ?? "penyewa").toLowerCase();
  const isAdmin = userRole === "admin";
  const hardware = useMemo(() => getDeviceHardwareProfile(), []);

  // STATE DATA & KONEKSI
  const [kostums, setKostums] = useState<Kostum[]>([]);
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
  const [upgradingRole, setUpgradingRole] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // STATE FORM CRUD KOSTUM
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

  const loadAdminData = useCallback(async () => {
    try {
      const [bridge, result, net] = await Promise.all([
        testCloudBridge(),
        fetchKostums(),
        getDeviceNetworkStatus(),
      ]);
      setCloudStatus(bridge);
      setKostums(result.data);
      setDataSource(result.source);
      setNetworkInfo(net);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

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

  // ROLE GUARD HANDLER: AKTIFKAN MODE ADMIN DI SUPABASE AUTH
  const handleActivateAdminRole = async () => {
    setUpgradingRole(true);
    try {
      const { error } = await supabase.auth.updateUser({
        data: { role: "admin" },
      });
      if (error) throw error;
      await triggerHaptic("success");
      Alert.alert(
        "Akses Admin Aktif",
        "Metadata akun Anda di Supabase Auth berhasil diperbarui menjadi role Admin."
      );
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gagal Mengubah Role",
        err?.message || "Pastikan perangkat terhubung ke Supabase Auth."
      );
    } finally {
      setUpgradingRole(false);
    }
  };

  // DEVICE ACCESS DI FORM ADMIN: GPS COD (expo-location)
  const handleAttachGps = async () => {
    setLocatingGps(true);
    try {
      const loc = await fetchCurrentPickupLocation();
      setLokasiPickup(loc.formattedLabel);
      Alert.alert("GPS Berhasil Diambil", loc.formattedLabel);
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Mengakses GPS", err?.message || "Izin lokasi ditolak.");
    } finally {
      setLocatingGps(false);
    }
  };

  // DEVICE ACCESS DI FORM ADMIN: DOKUMEN KURASI (expo-document-picker)
  const handleAttachDocument = async () => {
    try {
      const doc = await pickCuratedDocument();
      if (doc) {
        setDokumenKurasi(`${doc.name} (${doc.mimeType})`);
        Alert.alert("Dokumen Dilampirkan", doc.name);
      }
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gagal Memilih Dokumen",
        err?.message || "Pemilih dokumen gagal dibuka."
      );
    }
  };

  // CREATE & UPDATE KE SUPABASE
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
      Alert.alert("Validasi", "Harga sewa harus berupa angka lebih dari 0.");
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
          `Kostum #${editingId} berhasil diupdate di Supabase.`
        );
      } else {
        const created = await createKostum(payload, user?.id);
        await triggerHaptic("success");
        Alert.alert(
          "Kostum Ditambahkan",
          `"${created.namaKostum}" (#${created.idKostum}) berhasil disimpan ke Supabase.`
        );
      }

      resetForm();
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Operasi Supabase Gagal",
        err?.message ||
          "Pastikan tabel 'kostums' sudah dibuat di Supabase (supabase/schema.sql) dan koneksi aktif."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // PERSIAPAN MODE EDIT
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

  // DELETE DARI SUPABASE
  const handleConfirmDelete = (item: Kostum) => {
    triggerHaptic("warning");
    Alert.alert(
      "Hapus Kostum dari Supabase?",
      `Anda yakin ingin menghapus "${item.namaKostum}" (#${item.idKostum}) secara permanen?`,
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
              Alert.alert(
                "Gagal Menghapus",
                err?.message || "Terjadi kesalahan saat menghapus dari Supabase."
              );
            }
          },
        },
      ]
    );
  };

  // SEED 6 DATA AWAL KE SUPABASE
  const handleSeedKostums = async () => {
    setSeeding(true);
    try {
      const inserted = await seedInitialKostums(user?.id);
      await triggerHaptic("success");
      Alert.alert(
        "Seed Berhasil",
        `${inserted.length} data kostum Chileorent telah disinkronkan ke Supabase.`
      );
      await loadAdminData();
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Seed Gagal",
        err?.message ||
          "Pastikan tabel 'kostums' sudah dibuat via supabase/schema.sql."
      );
    } finally {
      setSeeding(false);
    }
  };

  // SALIN INFO KOSTUM KE CLIPBOARD
  const handleCopyKostum = async (item: Kostum) => {
    const summary = `[Chileorent #${item.idKostum}] ${item.namaKostum} | ${getSeri(item.idSeri)} | Size ${getUkuran(item.idUkuran)} | ${formatRupiah(item.hargaSewa)}/3hr | Status: ${item.status ?? "tersedia"}`;
    const ok = await copyTextWithFeedback(summary);
    if (ok) {
      Alert.alert("Disalin", "Ringkasan kostum berhasil disalin ke Clipboard.");
    }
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

  const availableCount = kostums.filter(
    (k) => (k.status ?? "tersedia") === "tersedia"
  ).length;
  const alihFungsiCount = kostums.filter(
    (k) => k.status === "alih_fungsi" || k.status === "disewa"
  ).length;

  // ROLE PROTECTION GUARD SCREEN JIKA BUKAN ADMIN
  if (!isAdmin) {
    return (
      <SafeAreaView style={adminStyles.guardContainer}>
        <View style={adminStyles.guardCard}>
          <Text style={adminStyles.guardEmoji}>🛡️</Text>
          <Text style={adminStyles.guardTitle}>
            Akses Terbatas — Khusus Admin
          </Text>
          <Text style={adminStyles.guardDesc}>
            Halaman Admin Panel & CRUD Database Supabase hanya dapat dibuka oleh
            pengguna dengan role Admin. Role Anda saat ini:{" "}
            <Text style={{ fontWeight: "800", color: "#0f172a" }}>
              {userRole.toUpperCase()}
            </Text>
            .
          </Text>

          <Pressable
            style={[adminStyles.primaryBtn, { width: "100%" }]}
            onPress={handleActivateAdminRole}
            disabled={upgradingRole}
          >
            {upgradingRole ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={adminStyles.primaryBtnText}>
                👑 Aktifkan Role Admin (Supabase Auth)
              </Text>
            )}
          </Pressable>

          <Pressable
            style={[adminStyles.secondaryBtn, { width: "100%" }]}
            onPress={() => router.replace("/")}
          >
            <Text style={adminStyles.secondaryBtnText}>
              ← Kembali ke Katalog Kostum
            </Text>
          </Pressable>

          <Pressable
            style={[adminStyles.actionBtnDelete, { width: "100%", marginTop: 10 }]}
            onPress={signOut}
          >
            <Text style={adminStyles.actionBtnDeleteText}>
              Keluar & Login Akun Admin Lain
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={adminStyles.safeArea} edges={["bottom"]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={adminStyles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* HEADER ADMIN */}
        <View style={adminStyles.headerBanner}>
          <View style={adminStyles.headerTopRow}>
            <View style={adminStyles.adminBadge}>
              <Text style={adminStyles.adminBadgeText}>👑 ADMIN PANEL</Text>
            </View>
            <Text style={{ color: "#a5b4fc", fontSize: 11, fontWeight: "700" }}>
              {hardware.modelName} · {networkInfo?.networkType ?? "..."}
            </Text>
          </View>
          <Text style={adminStyles.headerTitle}>
            Manajemen Database Kostum
          </Text>
          <Text style={adminStyles.headerSubtitle}>
            Pengelola: {user?.user_metadata?.callsign || user?.email} · Operasi
            Create, Read, Update & Delete langsung ke PostgreSQL Supabase.
          </Text>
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
                ? "✅ Supabase Database Terhubung (Live)"
                : "⚠️ Status Koneksi Supabase / Fallback Lokal"}
            </Text>
            <Text style={adminStyles.statusBannerText}>
              {cloudStatus.message} (Sumber daftar saat ini:{" "}
              {dataSource === "supabase" ? "PostgreSQL Supabase" : "Fallback Lokal"}
              )
            </Text>
          </View>
        )}

        {/* METRICS RINGKASAN */}
        <View style={adminStyles.metricsRow}>
          <View style={adminStyles.metricCard}>
            <Text style={adminStyles.metricValue}>{kostums.length}</Text>
            <Text style={adminStyles.metricLabel}>Total Kostum</Text>
          </View>
          <View style={adminStyles.metricCard}>
            <Text style={[adminStyles.metricValue, { color: "#059669" }]}>
              {availableCount}
            </Text>
            <Text style={adminStyles.metricLabel}>Tersedia</Text>
          </View>
          <View style={adminStyles.metricCard}>
            <Text style={[adminStyles.metricValue, { color: "#d97706" }]}>
              {alihFungsiCount}
            </Text>
            <Text style={adminStyles.metricLabel}>Disewa / Alih Fungsi</Text>
          </View>
        </View>

        {/* TOMBOL SEED DATA AWAL KE SUPABASE */}
        <Pressable
          style={adminStyles.seedBtn}
          onPress={handleSeedKostums}
          disabled={seeding}
        >
          {seeding ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text style={adminStyles.seedBtnText}>
              🌱 Sinkronkan / Seed 6 Data Awal Kostum ke Supabase
            </Text>
          )}
        </Pressable>

        {/* FORM CREATE / UPDATE KOSTUM */}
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
            <Text style={adminStyles.fieldLabel}>DESKRIPSI & KELENGKAPAN</Text>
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
                    Size {u.namaUkuran}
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

          {/* INTEGRASI DEVICE ACCESS UNTUK KURASI KOSTUM */}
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
                {locatingGps ? "Mengambil GPS..." : "📍 Ambil GPS COD"}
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
              onPress={() =>
                router.push("/device-access?tab=camera" as any)
              }
            >
              <Text style={adminStyles.deviceAttachBtnText}>
                📷 Buka Kamera QC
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
            <Text style={adminStyles.fieldLabel}>
              DOKUMEN KURASI / URI FOTO QC
            </Text>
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
                Batal Edit & Buat Baru
              </Text>
            </Pressable>
          )}
        </View>

        {/* DAFTAR KOSTUM (READ, UPDATE, DELETE) */}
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
          style={[adminStyles.textInput, { marginBottom: 12, backgroundColor: "#fff" }]}
          placeholder="Cari nama kostum, seri, atau lokasi pickup..."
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
        ) : filteredKostums.length === 0 ? (
          <View style={adminStyles.itemCard}>
            <Text style={adminStyles.itemTitle}>Belum ada data kostum</Text>
            <Text style={adminStyles.itemMeta}>
              Tambahkan kostum baru melalui formulir di atas atau tekan tombol
              Seed 6 Data Awal ke Supabase.
            </Text>
          </View>
        ) : (
          filteredKostums.map((item) => {
            const st = item.status ?? "tersedia";
            const badgeBg =
              st === "tersedia"
                ? "#dcfce7"
                : st === "disewa"
                  ? "#fef3c7"
                  : st === "alih_fungsi"
                    ? "#e0e7ff"
                    : "#f1f5f9";
            const badgeColor =
              st === "tersedia"
                ? "#166534"
                : st === "disewa"
                  ? "#b45309"
                  : st === "alih_fungsi"
                    ? "#4338ca"
                    : "#475569";

            return (
              <View key={item.idKostum} style={adminStyles.itemCard}>
                <View style={adminStyles.itemTopRow}>
                  <Text style={adminStyles.itemTitle}>
                    #{item.idKostum} · {item.namaKostum}
                  </Text>
                  <View
                    style={[
                      adminStyles.statusBadge,
                      { backgroundColor: badgeBg },
                    ]}
                  >
                    <Text
                      style={[
                        adminStyles.statusBadgeText,
                        { color: badgeColor },
                      ]}
                    >
                      {st.replace("_", " ")}
                    </Text>
                  </View>
                </View>

                <Text style={adminStyles.itemMeta}>
                  {getSeri(item.idSeri)} · {getKategori(item.idKategori)} · Size{" "}
                  {getUkuran(item.idUkuran)} · {getGrade(item.idGrade)}
                </Text>
                <Text style={adminStyles.itemMeta}>
                  Pemilik: {getPemilik(item.idPemilik)}
                </Text>
                {item.lokasiPickup ? (
                  <Text style={adminStyles.itemMeta}>
                    📍 COD: {item.lokasiPickup}
                  </Text>
                ) : null}
                {item.dokumenKurasi ? (
                  <Text style={adminStyles.itemMeta}>
                    📄 Dokumen: {item.dokumenKurasi}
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
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
