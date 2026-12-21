import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";

import { useCallback, useEffect, useState } from "react";

import {
  ErrorState,
  KelengkapanCard,
  LoadingIndicator,
  SewaCard,
  UlasanCard,
} from "@/components";

import { useAuth } from "@/context";
import {
  copyTextWithFeedback,
  createRentalBooking,
  fetchKostumById,
  fetchUlasanKostum,
  generateBookingCode,
  NOTIFICATION_CHANNELS,
  scheduleNotificationInSeconds,
  triggerHaptic,
} from "@/services";
import { kostumStyles } from "@/styles";
import type { Kostum, UlasanExternal } from "@/types";

import {
  filterSewas,
  formatRupiah,
  getGrade,
  getKategori,
  getKelengkapansByKostum,
  getPemilik,
  getSeri,
  getSewasByKostum,
  getUkuran,
} from "@/functions";

type Filter = "semua" | "selesai" | "aktif";
type DurationDays = 3 | 5 | 7;
type PaymentScheme = "full" | "dp_30" | "dp_50";

export default function KostumDetail() {
  const { user, isAdmin } = useAuth();
  const { idKostum } = useLocalSearchParams<{
    idKostum: string;
  }>();

  const numericId = Number(idKostum);

  const [kostum, setKostum] = useState<Kostum | null>(null);
  const [kostumSource, setKostumSource] = useState<"supabase" | "fallback">(
    "supabase"
  );
  const [loadingKostum, setLoadingKostum] = useState<boolean>(true);

  const [filter, setFilter] = useState<Filter>("semua");
  const [filteredSewas, setFilteredSewas] = useState(
    getSewasByKostum(numericId)
  );

  // State Booking Sewa & Escrow (Sesuai Web detail-kostum.html)
  const [durationDays, setDurationDays] = useState<DurationDays>(3);
  const [isFirstTimeRenter, setIsFirstTimeRenter] = useState<boolean>(true);
  const [paymentScheme, setPaymentScheme] = useState<PaymentScheme>("full");
  const [addLaundry, setAddLaundry] = useState<boolean>(false);
  const [addProtection, setAddProtection] = useState<boolean>(true);
  const [bookingSubmitting, setBookingSubmitting] = useState<boolean>(false);

  // State untuk ulasan dari External API (Modul 3)
  const [ulasans, setUlasans] = useState<UlasanExternal[]>([]);
  const [isLoadingUlasan, setIsLoadingUlasan] = useState<boolean>(true);
  const [errorUlasan, setErrorUlasan] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoadingKostum(true);
      fetchKostumById(numericId).then((res) => {
        if (active) {
          setKostum(res.data);
          setKostumSource(res.source);
          setLoadingKostum(false);
        }
      });
      return () => {
        active = false;
      };
    }, [numericId])
  );

  function muatUlasan() {
    setIsLoadingUlasan(true);
    setErrorUlasan(null);

    fetchUlasanKostum(numericId)
      .then((data: UlasanExternal[]) => {
        setUlasans(data);
        setIsLoadingUlasan(false);
      })
      .catch((err: Error) => {
        setErrorUlasan(err.message || "Gagal memuat ulasan eksternal.");
        setIsLoadingUlasan(false);
      });
  }

  useEffect(() => {
    let isMounted = true;

    fetchUlasanKostum(numericId)
      .then((data: UlasanExternal[]) => {
        if (isMounted) {
          setUlasans(data);
          setIsLoadingUlasan(false);
        }
      })
      .catch((err: Error) => {
        if (isMounted) {
          setErrorUlasan(err.message || "Gagal memuat ulasan eksternal.");
          setIsLoadingUlasan(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [numericId]);

  useEffect(() => {
    const data = getSewasByKostum(numericId);
    const result = filterSewas(data, filter);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilteredSewas(result);
  }, [filter, numericId]);

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    }
  }

  async function handleCopyKostumDetail() {
    if (!kostum) return;
    const sizeText = kostum.ukuran || getUkuran(kostum.idUkuran);
    const seriText = kostum.seri || getSeri(kostum.idSeri);
    const text = `Chileorent - ${kostum.namaKostum} (Size ${sizeText}) | Seri: ${seriText} | Harga: ${formatRupiah(kostum.hargaSewa)} / 3 Hari${kostum.lokasiPickup ? ` | Pickup: ${kostum.lokasiPickup}` : ""}`;
    const ok = await copyTextWithFeedback(text);
    Alert.alert(
      ok ? "Info Kostum Disalin" : "Gagal Menyalin",
      ok
        ? "Informasi sewa kostum berhasil disalin ke Clipboard perangkat."
        : "Clipboard tidak tersedia."
    );
  }

  async function handleSelectFilter(nextFilter: Filter) {
    await triggerHaptic("light");
    setFilter(nextFilter);
  }

  if (loadingKostum) {
    return (
      <ScrollView contentContainerStyle={kostumStyles.container}>
        <ActivityIndicator
          size="large"
          color="#4f46e5"
          style={{ marginTop: 40 }}
        />
        <Text style={{ textAlign: "center", marginTop: 12, color: "#64748b" }}>
          Memuat detail kostum dari Supabase...
        </Text>
      </ScrollView>
    );
  }

  if (!kostum) {
    return (
      <ScrollView contentContainerStyle={kostumStyles.container}>
        <Text>Kostum tidak ditemukan.</Text>

        {router.canGoBack() && (
          <Pressable onPress={handleBack}>
            <Text style={{ marginTop: 20, fontWeight: "bold" }}>← Kembali</Text>
          </Pressable>
        )}
      </ScrollView>
    );
  }

  const kelengkapans = getKelengkapansByKostum(kostum.idKostum);
  const sizeLabel = kostum.ukuran || getUkuran(kostum.idUkuran);
  const seriLabel = kostum.seri || getSeri(kostum.idSeri);
  const kategoriLabel = kostum.kategori
    ? kostum.kategori.toUpperCase()
    : getKategori(kostum.idKategori);
  const pemilikLabel = kostum.pemilik || getPemilik(kostum.idPemilik);

  // KALKULASI RINCIAN ESCROW (PERSIS WEB detail-kostum.html lines 380-418)
  const rentPrice =
    durationDays === 5
      ? kostum.hargaSewa + 50000
      : durationDays === 7
        ? kostum.hargaSewa + 100000
        : kostum.hargaSewa;
  const laundryFee = addLaundry ? 25000 : 0;
  const protectionFee = addProtection ? 15000 : 0;
  const serviceFee = 5000;
  const depositAmount = isFirstTimeRenter ? 100000 : 0;

  let currentPayment = 0;
  let remainingBill = 0;
  let schemeLabel = "Lunas 100%";

  if (paymentScheme === "dp_30") {
    const dpPart = Math.round(rentPrice * 0.3);
    currentPayment =
      dpPart + laundryFee + protectionFee + serviceFee + depositAmount;
    remainingBill = rentPrice - dpPart;
    schemeLabel = "DP 30% Kunci Tanggal";
  } else if (paymentScheme === "dp_50") {
    const dpPart = Math.round(rentPrice * 0.5);
    currentPayment =
      dpPart + laundryFee + protectionFee + serviceFee + depositAmount;
    remainingBill = rentPrice - dpPart;
    schemeLabel = "DP 50% Kunci Tanggal";
  } else {
    currentPayment =
      rentPrice + laundryFee + protectionFee + serviceFee + depositAmount;
    remainingBill = 0;
    schemeLabel = "Lunas 100%";
  }

  const handleConfirmBooking = async () => {
    setBookingSubmitting(true);
    try {
      const start = new Date();
      start.setDate(start.getDate() + 1);
      const end = new Date(start);
      end.setDate(end.getDate() + durationDays);

      const startStr = start.toISOString().split("T")[0];
      const endStr = end.toISOString().split("T")[0];
      const kodeBooking = generateBookingCode();

      const renterName =
        user?.user_metadata?.callsign ||
        user?.email?.split("@")[0] ||
        "Alisa Putri";

      await createRentalBooking(
        {
          kodeBooking,
          idKostum: kostum.idKostum,
          namaKostum: `${kostum.namaKostum} (Size ${sizeLabel})`,
          namaPenyewa: renterName,
          teleponPenyewa: user?.user_metadata?.phone || "0812-3456-7890",
          tanggalMulai: startStr,
          durasiHari: durationDays,
          tanggalSelesai: endStr,
          skemaBayar: schemeLabel,
          totalDibayar: currentPayment,
          sisaTagihan: remainingBill,
          uangJaminan: depositAmount,
          statusDeposit:
            depositAmount > 0
              ? "Tertahan di Escrow (Refund Saat Selesai)"
              : "Bebas Deposit (Akun Terverifikasi)",
          statusBarang: "Booking Baru Terkonfirmasi",
          kurir: "JNE Express",
          nomorResi: "Menunggu Pengiriman H-1",
        },
        pemilikLabel,
        user?.id
      );

      await triggerHaptic("success");
      scheduleNotificationInSeconds({
        title: `⏰ Pengingat Jadwal Sewa ${kodeBooking}`,
        body: `${kostum.namaKostum} aktif di Escrow (${schemeLabel}). Ketuk untuk cek resi di Dashboard.`,
        seconds: 5,
        channelId: NOTIFICATION_CHANNELS.pengingat,
        data: {
          route: "/dashboard",
          tab: "rent",
          idKostum: kostum.idKostum,
          kodeBooking,
        },
      }).catch(() => {});

      Alert.alert(
        "✅ Booking Escrow Dikonfirmasi!",
        `ID Booking: ${kodeBooking}\nKostum: ${kostum.namaKostum}\nSkema: ${schemeLabel}\nTotal Transfer ke Escrow: ${formatRupiah(currentPayment)}\n\nNotifikasi pengingat jadwal dijadwalkan dalam 5 detik.`,
        [
          {
            text: "Lihat Dashboard Saya",
            onPress: () => router.replace("/dashboard" as any),
          },
        ]
      );
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gagal Menyimpan Booking",
        err?.message ||
          "Pastikan tabel 'rentals' & 'escrow_transactions' sudah dibuat via supabase/schema.sql."
      );
    } finally {
      setBookingSubmitting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={kostumStyles.container}>
      {kostum.gambarUrl ? (
        <Image
          source={{ uri: kostum.gambarUrl }}
          style={detailStyles.heroImage}
          resizeMode="cover"
        />
      ) : null}

      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 6,
        }}
      >
        <Text style={kostumStyles.title}>Kostum #{kostum.idKostum}</Text>
        <View
          style={{
            backgroundColor:
              kostumSource === "supabase" ? "#dcfce7" : "#fef3c7",
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 6,
          }}
        >
          <Text
            style={{
              fontSize: 11,
              fontWeight: "700",
              color: kostumSource === "supabase" ? "#166534" : "#b45309",
            }}
          >
            {kostumSource === "supabase" ? "Supabase Live" : "Fallback Lokal"}
          </Text>
        </View>
      </View>

      <Text style={{ marginBottom: 6, fontSize: 18, fontWeight: "bold" }}>
        {kostum.namaKostum} (Size {sizeLabel})
      </Text>

      <Text style={kostumStyles.text}>
        Seri: {seriLabel} ({kategoriLabel})
      </Text>
      <Text style={kostumStyles.text}>
        Kondisi: {getGrade(kostum.idGrade)}
      </Text>
      <Text style={kostumStyles.text}>Pemilik: {pemilikLabel}</Text>

      {kostum.lokasiPickup ? (
        <Text style={kostumStyles.text}>
          📍 Titik Pickup/COD: {kostum.lokasiPickup}
        </Text>
      ) : null}

      {kostum.deskripsi ? (
        <View style={[kostumStyles.card, { marginTop: 8, marginBottom: 12 }]}>
          <Text style={{ fontWeight: "700", marginBottom: 4 }}>
            Deskripsi Kostum
          </Text>
          <Text style={{ color: "#334155", lineHeight: 20 }}>
            {kostum.deskripsi}
          </Text>
        </View>
      ) : null}

      <Text
        style={{
          marginBottom: 12,
          fontSize: 16,
          fontWeight: "bold",
          color: "#4338ca",
        }}
      >
        Harga Pokok: {formatRupiah(kostum.hargaSewa)} / 3 Hari
      </Text>

      {/* EXPO-CLIPBOARD & EXPO-HAPTICS */}
      <Pressable
        onPress={handleCopyKostumDetail}
        style={detailStyles.copyButton}
      >
        <Text style={detailStyles.copyButtonText}>
          📋 Salin Info Sewa Kostum (Clipboard + Haptics)
        </Text>
      </Pressable>

      {/* FORMULIR BOOKING SEWA & ESCROW (KHUSUS PENGGUNA / CUSTOMER) */}
      {!isAdmin && (
        <View style={detailStyles.bookingCard}>
          <Text style={detailStyles.bookingTitle}>
            🛡️ Formulir Booking Sewa &amp; Escrow
          </Text>

          <Text style={detailStyles.fieldLabel}>DURASI SEWA</Text>
          <View style={detailStyles.chipRow}>
            {([3, 5, 7] as DurationDays[]).map((d) => (
              <Pressable
                key={d}
                style={[
                  detailStyles.chip,
                  durationDays === d && detailStyles.chipActive,
                ]}
                onPress={() => {
                  triggerHaptic("light");
                  setDurationDays(d);
                }}
              >
                <Text
                  style={[
                    detailStyles.chipText,
                    durationDays === d && detailStyles.chipTextActive,
                  ]}
                >
                  {d} Hari
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={detailStyles.fieldLabel}>STATUS UANG JAMINAN (DEPOSIT)</Text>
          <View style={detailStyles.chipRow}>
            <Pressable
              style={[
                detailStyles.chip,
                isFirstTimeRenter && detailStyles.chipActive,
              ]}
              onPress={() => setIsFirstTimeRenter(true)}
            >
              <Text
                style={[
                  detailStyles.chipText,
                  isFirstTimeRenter && detailStyles.chipTextActive,
                ]}
              >
                Pertama Kali (+Rp 100rb)
              </Text>
            </Pressable>
            <Pressable
              style={[
                detailStyles.chip,
                !isFirstTimeRenter && detailStyles.chipActive,
              ]}
              onPress={() => setIsFirstTimeRenter(false)}
            >
              <Text
                style={[
                  detailStyles.chipText,
                  !isFirstTimeRenter && detailStyles.chipTextActive,
                ]}
              >
                Langganan / KYC (Rp 0)
              </Text>
            </Pressable>
          </View>

          <Text style={detailStyles.fieldLabel}>SKEMA PEMBAYARAN</Text>
          <View style={detailStyles.chipRow}>
            {(
              [
                { id: "full", lbl: "Lunas 100%" },
                { id: "dp_30", lbl: "DP 30%" },
                { id: "dp_50", lbl: "DP 50%" },
              ] as { id: PaymentScheme; lbl: string }[]
            ).map((s) => (
              <Pressable
                key={s.id}
                style={[
                  detailStyles.chip,
                  paymentScheme === s.id && detailStyles.chipActive,
                ]}
                onPress={() => setPaymentScheme(s.id)}
              >
                <Text
                  style={[
                    detailStyles.chipText,
                    paymentScheme === s.id && detailStyles.chipTextActive,
                  ]}
                >
                  {s.lbl}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={detailStyles.fieldLabel}>LAYANAN TAMBAHAN</Text>
          <View style={detailStyles.chipRow}>
            <Pressable
              style={[
                detailStyles.chip,
                addProtection && detailStyles.chipActive,
              ]}
              onPress={() => setAddProtection(!addProtection)}
            >
              <Text
                style={[
                  detailStyles.chipText,
                  addProtection && detailStyles.chipTextActive,
                ]}
              >
                {addProtection ? "✓ " : ""}Proteksi (+15rb)
              </Text>
            </Pressable>
            <Pressable
              style={[detailStyles.chip, addLaundry && detailStyles.chipActive]}
              onPress={() => setAddLaundry(!addLaundry)}
            >
              <Text
                style={[
                  detailStyles.chipText,
                  addLaundry && detailStyles.chipTextActive,
                ]}
              >
                {addLaundry ? "✓ " : ""}Bebas Cuci (+25rb)
              </Text>
            </Pressable>
          </View>

          <View style={detailStyles.summaryBox}>
            <Text style={detailStyles.summaryLine}>
              Sewa ({durationDays} Hari): {formatRupiah(rentPrice)}
            </Text>
            <Text style={detailStyles.summaryLine}>
              Proteksi + Laundry + Layanan Escrow:{" "}
              {formatRupiah(protectionFee + laundryFee + serviceFee)}
            </Text>
            <Text style={detailStyles.summaryLine}>
              Uang Jaminan Deposit: {formatRupiah(depositAmount)}
            </Text>
            {remainingBill > 0 ? (
              <Text style={detailStyles.summaryLine}>
                Sisa Pelunasan H-2: {formatRupiah(remainingBill)}
              </Text>
            ) : null}
            <Text style={detailStyles.summaryTotal}>
              Total ke Escrow: {formatRupiah(currentPayment)}
            </Text>
          </View>

          <Pressable
            style={[
              detailStyles.bookBtn,
              bookingSubmitting && { opacity: 0.6 },
            ]}
            onPress={handleConfirmBooking}
            disabled={bookingSubmitting}
          >
            {bookingSubmitting ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={detailStyles.bookBtnText}>
                Booking &amp; Simpan ke Dashboard Saya →
              </Text>
            )}
          </Pressable>
        </View>
      )}

      {/* KELENGKAPAN KOSTUM (MODUL 2) */}
      <Text style={kostumStyles.sectionTitle}>Kelengkapan Kostum</Text>

      {kelengkapans.length === 0 ? (
        <Text
          style={[kostumStyles.text, { color: "#64748b", marginBottom: 12 }]}
        >
          Kelengkapan: {kostum.kelengkapan?.join(", ") || "Lihat deskripsi"}
        </Text>
      ) : (
        kelengkapans.map((kelengkapan) => (
          <KelengkapanCard
            key={kelengkapan.idKelengkapan}
            kelengkapan={kelengkapan}
          />
        ))
      )}

      {/* RIWAYAT & STATUS SEWA (MODUL 2) */}
      <Text style={kostumStyles.sectionTitle}>Riwayat &amp; Status Sewa</Text>
      <Text style={{ fontWeight: "bold", marginBottom: 10 }}>
        Filter Status Sewa
      </Text>

      <Pressable
        onPress={() => handleSelectFilter("semua")}
        style={kostumStyles.filterButton}
      >
        <Text>Semua</Text>
      </Pressable>
      <Pressable
        onPress={() => handleSelectFilter("selesai")}
        style={kostumStyles.filterButton}
      >
        <Text>Selesai (Escrow Cair)</Text>
      </Pressable>
      <Pressable
        onPress={() => handleSelectFilter("aktif")}
        style={kostumStyles.filterButton}
      >
        <Text>Aktif Disewa (Escrow Tertahan)</Text>
      </Pressable>

      {filteredSewas.length === 0 ? (
        <Text
          style={[kostumStyles.text, { color: "#64748b", marginBottom: 14 }]}
        >
          Belum ada riwayat sewa untuk filter ini.
        </Text>
      ) : (
        filteredSewas.map((sewa) => <SewaCard key={sewa.idSewa} sewa={sewa} />)
      )}

      {/* ULASAN EXTERNAL API (MODUL 3) */}
      <Text style={kostumStyles.sectionTitle}>
        Ulasan Penyewa (External API)
      </Text>

      {isLoadingUlasan && (
        <LoadingIndicator pesan="Mengambil ulasan penyewa dari External API..." />
      )}

      {errorUlasan && (
        <ErrorState pesan={errorUlasan} onRetry={muatUlasan} />
      )}

      {!isLoadingUlasan && !errorUlasan && (
        <>
          {ulasans.length === 0 ? (
            <Text style={kostumStyles.text}>
              Belum ada ulasan untuk kostum ini.
            </Text>
          ) : (
            ulasans.map((item) => <UlasanCard key={item.id} ulasan={item} />)
          )}
        </>
      )}
    </ScrollView>
  );
}

const detailStyles = StyleSheet.create({
  heroImage: {
    width: "100%",
    height: 210,
    borderRadius: 14,
    marginBottom: 14,
    backgroundColor: "#e2e8f0",
  },
  copyButton: {
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    marginBottom: 16,
  },
  copyButtonText: {
    color: "#4338ca",
    fontWeight: "700",
    fontSize: 13,
  },
  bookingCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#4f46e5",
    marginBottom: 20,
  },
  bookingTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1e1b4b",
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#475569",
    marginTop: 8,
    marginBottom: 6,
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
    paddingHorizontal: 10,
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
  summaryBox: {
    backgroundColor: "#eef2ff",
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
    marginBottom: 12,
  },
  summaryLine: {
    fontSize: 12,
    color: "#312e81",
    marginBottom: 3,
  },
  summaryTotal: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1e1b4b",
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: "#c7d2fe",
  },
  bookBtn: {
    backgroundColor: "#4f46e5",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
  },
  bookBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
});
