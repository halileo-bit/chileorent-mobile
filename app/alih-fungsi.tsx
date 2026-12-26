/* =========================================================
 * Alur Alih Fungsi Kostum & Fitur Nego Fleksibel (0% - 8%)
 * Mengikuti E:\Programing Coding\Chileorent\alih-fungsi.html:
 * - Skema 1: Titip Sewa (Bagi Hasil 70:30)
 * - Skema 2: Akuisisi Langsung oleh Chileorent
 * - Auto-fill Identitas dari Session Customer Supabase
 * - Kontrol Batas Nego (0%, 2%, 4%, 6%, 8%) + Simulasi Tawaran Pembeli
 * - Lampiran Device Access (Location GPS, Document Picker, Camera QC)
 * - Simpan pengajuan ke Supabase `public.repurposing`
 * ========================================================= */

import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuth, useNotifications } from "@/context";
import { formatRupiah } from "@/functions";
import {
  createRepurposingSubmission,
  fetchCurrentPickupLocation,
  generateRepurposingCode,
  NOTIFICATION_CHANNELS,
  notifyPushTokensByRoleAsync,
  pickCuratedDocument,
  scheduleNotificationInSeconds,
  triggerHaptic,
} from "@/services";
import type { RepurposingScheme } from "@/types";

const NEGO_PRESETS = [0, 2, 4, 6, 8];
const SIZES = ["S", "M", "L", "XL", "Custom"];
const BANK_PRESETS = [
  "BCA",
  "BRI",
  "Mandiri",
  "BNI",
  "SeaBank",
  "Jago",
  "Jago Syariah",
  "Blu",
  "GoPay",
  "ShopeePay",
  "DANA",
  "OVO",
];

export default function AlihFungsiScreen() {
  const { user } = useAuth();
  const { registration, triggerAutoNotification } = useNotifications();

  const defaultOwner =
    user?.user_metadata?.callsign ||
    user?.email?.split("@")[0] ||
    "Sakura Wardrobe";
  const defaultCity = user?.user_metadata?.city || "Kota Bandung";

  // FORM STATE
  const [ownerCategory, setOwnerCategory] = useState<
    "Pemilik Usaha Rental Tutup" | "Cosplayer Individu"
  >("Pemilik Usaha Rental Tutup");
  const [namaPemilik, setNamaPemilik] = useState(defaultOwner);
  const [kotaDomisili, setKotaDomisili] = useState(defaultCity);
  const [skema, setSkema] = useState<RepurposingScheme>("titip_sewa");
  const [karakter, setKarakter] = useState("");
  const [seri, setSeri] = useState("");
  const [ukuran, setUkuran] = useState("M");
  const [catatanMinus, setCatatanMinus] = useState("");
  const [hargaAwalStr, setHargaAwalStr] = useState("500000");
  const [toleransiNego, setToleransiNego] = useState<number>(8);
  const [namaBank, setNamaBank] = useState("");
  const [noRekening, setNoRekening] = useState("");

  // SIMULASI TAWARAN PEMBELI (SESUAI BAGIAN 5 WEB)
  const [mockBidStr, setMockBidStr] = useState("470000");
  const [mockBidEval, setMockBidEval] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // DEVICE ACCESS ATTACHMENTS
  const [lokasiPickup, setLokasiPickup] = useState("");
  const [dokumenKyc, setDokumenKyc] = useState("");
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const hargaAwal = useMemo(() => {
    const val = parseInt(hargaAwalStr.replace(/\D/g, ""), 10);
    return isNaN(val) ? 0 : val;
  }, [hargaAwalStr]);

  const potonganMaks = Math.round(hargaAwal * (toleransiNego / 100));
  const hargaTerendah = Math.max(0, hargaAwal - potonganMaks);

  const handleSelectNego = async (pct: number) => {
    await triggerHaptic("light");
    setToleransiNego(pct);
    setMockBidEval(null);
  };

  const handleTestBuyerBid = async () => {
    const bidVal = parseInt(mockBidStr.replace(/\D/g, ""), 10) || 0;
    if (hargaAwal <= 0) return;

    if (bidVal < hargaTerendah) {
      await triggerHaptic("warning");
      setMockBidEval({
        ok: false,
        message: `❌ Tawaran ${formatRupiah(bidVal)} DITOLAK otomatis karena di bawah batas minimal toleransi (${formatRupiah(hargaTerendah)}).`,
      });
    } else if (bidVal > hargaAwal) {
      await triggerHaptic("light");
      setMockBidEval({
        ok: true,
        message: `ℹ️ Tawaran ${formatRupiah(bidVal)} melebihi harga buka (${formatRupiah(hargaAwal)}).`,
      });
    } else {
      const pct = (((hargaAwal - bidVal) / hargaAwal) * 100).toFixed(1);
      await triggerHaptic("success");
      setMockBidEval({
        ok: true,
        message: `✓ Tawaran ${formatRupiah(bidVal)} DITERIMA! Dalam batas toleransi aman (turun ${pct}%).`,
      });
    }
  };

  const handleAttachLocation = async () => {
    setLocating(true);
    try {
      const loc = await fetchCurrentPickupLocation();
      setLokasiPickup(loc.formattedLabel);
      setKotaDomisili(loc.formattedLabel);
      Alert.alert("Lokasi GPS Tersimpan", loc.formattedLabel);
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Mengakses GPS", err?.message || "Izin lokasi ditolak.");
    } finally {
      setLocating(false);
    }
  };

  const handleAttachKyc = async () => {
    try {
      const doc = await pickCuratedDocument();
      if (doc) {
        setDokumenKyc(`${doc.name} (${doc.mimeType})`);
        Alert.alert("Dokumen KYC Dipilih", doc.name);
      }
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert("Gagal Memilih Dokumen", err?.message || "Error picker.");
    }
  };

  const handleSubmit = async () => {
    if (!karakter.trim() || !seri.trim()) {
      await triggerHaptic("warning");
      Alert.alert(
        "Data Belum Lengkap",
        "Silakan isi nama karakter dan asal seri anime/game."
      );
      return;
    }

    if (hargaAwal < 50000) {
      await triggerHaptic("warning");
      Alert.alert(
        "Harga Tidak Valid",
        "Harga patokan awal minimal Rp 50.000."
      );
      return;
    }

    if (!namaBank.trim() || !noRekening.trim()) {
      await triggerHaptic("warning");
      Alert.alert(
        "Rekening Belum Lengkap",
        "Silakan isi nama bank / e-wallet beserta nomor rekening untuk pencairan dana."
      );
      return;
    }

    setSubmitting(true);
    try {
      const kodePengajuan = generateRepurposingCode();
      const labelSkema =
        skema === "titip_sewa"
          ? "Titip Sewa (Bagi Hasil 70:30)"
          : "Akuisisi Langsung oleh Chileorent";

      const createdSubmission = await createRepurposingSubmission(
        {
          kodePengajuan,
          namaPemilik: `${namaPemilik.trim()} (${kotaDomisili.trim()})`,
          kategoriPemilik: ownerCategory,
          karakter: karakter.trim(),
          seri: seri.trim(),
          ukuran,
          skema,
          labelSkema,
          hargaAwal,
          toleransiNego,
          hargaTerendah,
          gradePengajuan: "A",
          gradeAdmin: "Menunggu Kurasi Fisik Admin",
          status: "Menunggu Verifikasi Admin",
          statusEscrow: "Proses Kurasi Escrow",
          catatanMinus: catatanMinus.trim(),
          lokasiPickup: lokasiPickup.trim() || kotaDomisili.trim(),
          dokumenKyc: dokumenKyc.trim() || null,
          namaBank: namaBank.trim(),
          noRekening: noRekening.trim(),
        },
        user?.id
      );

      await triggerHaptic("success");
      await triggerAutoNotification({
        eventKey: `cust-alih-${createdSubmission.idRepurposing}`,
        title: `🔄 Pengajuan Alih Fungsi · ${kodePengajuan}`,
        body: `${karakter.trim()} (${labelSkema}) masuk antrean Kurasi Admin.`,
        channelId: NOTIFICATION_CHANNELS.kurasi,
        sourceLabel: "Pengajuan Alih Fungsi",
        showSystemNotification: false,
        showBanner: false,
        markAsRead: false,
        data: {
          route: "/dashboard",
          tab: "alih",
          kodePengajuan,
        },
      });

      scheduleNotificationInSeconds({
        title: `🔄 Pengajuan Alih Fungsi ${kodePengajuan}`,
        body: `${karakter.trim()} (${labelSkema}) sedang dalam proses Kurasi Admin.`,
        seconds: 5,
        channelId: NOTIFICATION_CHANNELS.kurasi,
        data: {
          route: "/dashboard",
          tab: "alih",
          kodePengajuan,
        },
      }).catch(() => {});

      notifyPushTokensByRoleAsync({
        targetRole: "admin",
        title: `🔄 Pengajuan Kurasi Baru · ${kodePengajuan}`,
        body: `${karakter.trim()} (${seri.trim()}) dari ${namaPemilik.trim()} menunggu verifikasi.`,
        channelId: NOTIFICATION_CHANNELS.kurasi,
        data: {
          route: "/admin",
          tab: "kurasi",
          kodePengajuan,
        },
        excludeToken: registration?.expoPushToken,
      }).catch(() => {});

      Alert.alert(
        "✅ Pengajuan Alih Fungsi Terkirim!",
        `ID: ${kodePengajuan}\nKarakter: ${karakter}\nSkema: ${labelSkema}\nBatas Nego: ${toleransiNego}% (Min ${formatRupiah(hargaTerendah)})\nRekening: ${namaBank.trim()} · ${noRekening.trim()}\n\nPengajuan masuk ke Antrean Kurasi Admin.`,
        [
          {
            text: "Lihat Dashboard Saya",
            onPress: () => router.replace("/dashboard?tab=alih" as any),
          },
        ]
      );
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gagal Mengirim ke Supabase",
        err?.message ||
          "Pastikan tabel 'repurposing' sudah dibuat via supabase/schema.sql."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* INTRO */}
        <View style={styles.introCard}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>
              Solusi Pemilik Rental Tutup &amp; Cosplayer
            </Text>
          </View>
          <Text style={styles.introTitle}>
            Alih Fungsikan Kostum Cosplay Anda
          </Text>
          <Text style={styles.introDesc}>
            Jangan biarkan kostum menumpuk di lemari! Pilih skema Titip Sewa
            (70:30) atau Akuisisi Langsung oleh Chileorent dengan batas nego
            terkendali 0% hingga 8%.
          </Text>
        </View>

        {/* IDENTITAS AUTOFILL BANNER */}
        <View style={styles.autofillBanner}>
          <Text style={styles.autofillText}>
            ✓ Identitas Terisi Otomatis dari Session:{" "}
            <Text style={{ fontWeight: "800" }}>{namaPemilik}</Text> (
            {user?.email})
          </Text>
        </View>

        {/* PILIH SKEMA */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>1. Pilih Skema Alih Fungsi</Text>
          <View style={styles.schemeRow}>
            <Pressable
              style={[
                styles.schemeCard,
                skema === "titip_sewa" && styles.schemeCardActive,
              ]}
              onPress={() => {
                triggerHaptic("light");
                setSkema("titip_sewa");
              }}
            >
              <Text style={styles.schemeTitle}>🤝 Titip Sewa (70:30)</Text>
              <Text style={styles.schemeDesc}>
                Kostum dirawat &amp; disewakan, bagi hasil 70% pemilik : 30%
                platform.
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.schemeCard,
                skema === "akuisisi_chileorent" && styles.schemeCardActive,
              ]}
              onPress={() => {
                triggerHaptic("light");
                setSkema("akuisisi_chileorent");
              }}
            >
              <Text style={styles.schemeTitle}>🏢 Akuisisi Chileorent</Text>
              <Text style={styles.schemeDesc}>
                Dibeli langsung oleh Chileorent (satuan/borongan) dengan dana
                cepat Escrow.
              </Text>
            </Pressable>
          </View>

          <Text style={styles.label}>KATEGORI PENGIRIM</Text>
          <View style={styles.chipRow}>
            {(
              [
                "Pemilik Usaha Rental Tutup",
                "Cosplayer Individu",
              ] as const
            ).map((cat) => (
              <Pressable
                key={cat}
                style={[
                  styles.chip,
                  ownerCategory === cat && styles.chipActive,
                ]}
                onPress={() => setOwnerCategory(cat)}
              >
                <Text
                  style={[
                    styles.chipText,
                    ownerCategory === cat && styles.chipTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* SPESIFIKASI KOSTUM */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>2. Spesifikasi Kostum</Text>

          <Text style={styles.label}>NAMA PEMILIK / RENTAL</Text>
          <TextInput
            style={styles.input}
            value={namaPemilik}
            onChangeText={setNamaPemilik}
          />

          <Text style={styles.label}>NAMA KARAKTER COSPLAY</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Raiden Shogun"
            placeholderTextColor="#94a3b8"
            value={karakter}
            onChangeText={setKarakter}
          />

          <Text style={styles.label}>ASAL ANIME / GAME / SERI</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Genshin Impact"
            placeholderTextColor="#94a3b8"
            value={seri}
            onChangeText={setSeri}
          />

          <Text style={styles.label}>UKURAN KOSTUM</Text>
          <View style={styles.chipRow}>
            {SIZES.map((s) => (
              <Pressable
                key={s}
                style={[styles.chip, ukuran === s && styles.chipActive]}
                onPress={() => setUkuran(s)}
              >
                <Text
                  style={[
                    styles.chipText,
                    ukuran === s && styles.chipTextActive,
                  ]}
                >
                  {s}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.label, { marginTop: 10 }]}>
            CATATAN MINUS / KONDISI FISIK
          </Text>
          <TextInput
            style={[styles.input, { minHeight: 68, textAlignVertical: "top" }]}
            placeholder="Jelaskan jika ada minus atau kondisi khusus..."
            placeholderTextColor="#94a3b8"
            value={catatanMinus}
            onChangeText={setCatatanMinus}
            multiline
          />
        </View>

        {/* PENGATURAN HARGA & NEGO 0-8% */}
        <View style={[styles.card, styles.negoCard]}>
          <Text style={styles.sectionTitle}>
            3. Fitur Nego Fleksibel (0% - 8%)
          </Text>
          <Text style={styles.label}>HARGA PATOKAN AWAL (RP)</Text>
          <TextInput
            style={styles.input}
            value={hargaAwalStr}
            onChangeText={setHargaAwalStr}
            keyboardType="numeric"
          />

          <Text style={styles.label}>
            BATAS TOLERANSI NEGO (PILIHAN 0% S.D. 8%)
          </Text>
          <View style={styles.chipRow}>
            {NEGO_PRESETS.map((pct) => (
              <Pressable
                key={pct}
                style={[
                  styles.chip,
                  toleransiNego === pct && styles.chipActive,
                ]}
                onPress={() => handleSelectNego(pct)}
              >
                <Text
                  style={[
                    styles.chipText,
                    toleransiNego === pct && styles.chipTextActive,
                  ]}
                >
                  {pct === 0 ? "0% (Pas)" : pct === 8 ? "8% (Maks)" : `${pct}%`}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.calcBox}>
            <Text style={styles.calcTitle}>Kalkulasi Batas Aman Sistem:</Text>
            <View style={styles.calcRow}>
              <Text style={styles.calcKey}>Harga Awal:</Text>
              <Text style={styles.calcVal}>{formatRupiah(hargaAwal)}</Text>
            </View>
            <View style={styles.calcRow}>
              <Text style={styles.calcKey}>Toleransi Nego:</Text>
              <Text style={styles.calcVal}>{toleransiNego}%</Text>
            </View>
            <View style={styles.calcRow}>
              <Text style={styles.calcKey}>Potongan Maksimal:</Text>
              <Text style={styles.calcVal}>{formatRupiah(potonganMaks)}</Text>
            </View>
            <View style={[styles.calcRow, styles.calcBorderTop]}>
              <Text style={[styles.calcKey, { fontWeight: "800" }]}>
                Batas Terendah Aman:
              </Text>
              <Text
                style={[
                  styles.calcVal,
                  { color: "#4338ca", fontWeight: "800" },
                ]}
              >
                {formatRupiah(hargaTerendah)}
              </Text>
            </View>
          </View>

          {/* SIMULASI TAWARAN PEMBELI */}
          <View style={styles.simBox}>
            <Text style={styles.simTitle}>
              Pratinjau: Simulasi Tawaran Pembeli
            </Text>
            <TextInput
              style={styles.simInput}
              value={mockBidStr}
              onChangeText={setMockBidStr}
              keyboardType="numeric"
              placeholder="Masukkan nominal tawaran..."
              placeholderTextColor="#94a3b8"
            />
            <Pressable style={styles.simBtn} onPress={handleTestBuyerBid}>
              <Text style={styles.simBtnText}>Uji Tawaran Nego</Text>
            </Pressable>
            {mockBidEval && (
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: mockBidEval.ok ? "#34d399" : "#fda4af",
                  marginTop: 8,
                }}
              >
                {mockBidEval.message}
              </Text>
            )}
          </View>
        </View>

        {/* REKENING PENCAIRAN DANA */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            4. Rekening Pencairan Dana
          </Text>
          <Text style={styles.label}>PILIH CEPAT / NAMA BANK &amp; E-WALLET</Text>
          <View style={[styles.chipRow, { marginBottom: 8 }]}>
            {BANK_PRESETS.map((bank) => (
              <Pressable
                key={bank}
                style={[styles.chip, namaBank === bank && styles.chipActive]}
                onPress={() => {
                  triggerHaptic("light");
                  setNamaBank(bank);
                }}
              >
                <Text
                  style={[
                    styles.chipText,
                    namaBank === bank && styles.chipTextActive,
                  ]}
                >
                  {bank}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={styles.input}
            placeholder="Contoh: BCA / BRI / Mandiri / BNI / GoPay"
            placeholderTextColor="#94a3b8"
            value={namaBank}
            onChangeText={setNamaBank}
          />

          <Text style={styles.label}>NOMOR REKENING / NO. E-WALLET</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: 1234567890"
            placeholderTextColor="#94a3b8"
            keyboardType="number-pad"
            value={noRekening}
            onChangeText={setNoRekening}
          />
        </View>

        {/* LAMPIRAN VERIFIKASI COD & KYC */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            5. Lokasi COD &amp; Dokumen KYC
          </Text>
          <View style={styles.deviceRow}>
            <Pressable
              style={styles.deviceBtn}
              onPress={handleAttachLocation}
              disabled={locating}
            >
              <Text style={styles.deviceBtnText}>
                {locating ? "GPS..." : "📍 Lokasi COD"}
              </Text>
            </Pressable>
            <Pressable style={styles.deviceBtn} onPress={handleAttachKyc}>
              <Text style={styles.deviceBtnText}>📄 Dokumen KYC</Text>
            </Pressable>
            <Pressable
              style={styles.deviceBtn}
              onPress={() => router.push("/device-access?tab=camera" as any)}
            >
              <Text style={styles.deviceBtnText}>📷 Foto Fisik</Text>
            </Pressable>
          </View>

          {lokasiPickup ? (
            <Text style={styles.attachInfo}>📍 Lokasi: {lokasiPickup}</Text>
          ) : null}
          {dokumenKyc ? (
            <Text style={styles.attachInfo}>📄 KYC: {dokumenKyc}</Text>
          ) : null}
        </View>

        <Pressable
          style={[styles.submitBtn, submitting && { opacity: 0.65 }]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text style={styles.submitBtnText}>Kirim Pengajuan</Text>
          )}
        </Pressable>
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
  introCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 12,
  },
  pill: {
    alignSelf: "flex-start",
    backgroundColor: "#e0e7ff",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 8,
  },
  pillText: {
    color: "#4338ca",
    fontSize: 11,
    fontWeight: "700",
  },
  introTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 6,
  },
  introDesc: {
    fontSize: 13,
    color: "#475569",
    lineHeight: 19,
  },
  autofillBanner: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  autofillText: {
    color: "#065f46",
    fontSize: 12,
    lineHeight: 17,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 14,
  },
  negoCard: {
    borderWidth: 1.5,
    borderColor: "#6366f1",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 10,
  },
  schemeRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  schemeCard: {
    flex: 1,
    backgroundColor: "#f8fafc",
    borderWidth: 1.5,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    padding: 12,
  },
  schemeCardActive: {
    borderColor: "#4f46e5",
    backgroundColor: "#eef2ff",
  },
  schemeTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 4,
  },
  schemeDesc: {
    fontSize: 11,
    color: "#475569",
    lineHeight: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0f172a",
    marginBottom: 10,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: "#4f46e5",
    borderColor: "#4f46e5",
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
  },
  chipTextActive: {
    color: "#ffffff",
  },
  calcBox: {
    marginTop: 12,
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  calcTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 6,
  },
  calcRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  calcBorderTop: {
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#cbd5e1",
  },
  calcKey: {
    fontSize: 12,
    color: "#475569",
  },
  calcVal: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
  },
  simBox: {
    marginTop: 12,
    backgroundColor: "#0f172a",
    borderRadius: 12,
    padding: 14,
  },
  simTitle: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },
  simInput: {
    backgroundColor: "#1e293b",
    color: "#ffffff",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    marginBottom: 8,
  },
  simBtn: {
    backgroundColor: "#4f46e5",
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: "center",
  },
  simBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  deviceRow: {
    flexDirection: "row",
    gap: 8,
  },
  deviceBtn: {
    flex: 1,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  deviceBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1e293b",
    textAlign: "center",
  },
  attachInfo: {
    fontSize: 12,
    color: "#334155",
    marginTop: 8,
  },
  submitBtn: {
    backgroundColor: "#4f46e5",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  submitBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
});
