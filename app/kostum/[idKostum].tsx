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
  QrisPaymentBox,
  SewaCard,
  UlasanCard,
} from "@/components";

import { useAuth, useNotifications } from "@/context";
import {
  copyTextWithFeedback,
  createRentalBooking,
  fetchKostumById,
  fetchUlasanKostum,
  generateBookingCode,
  NOTIFICATION_CHANNELS,
  notifyPushTokensByRoleAsync,
  pickPaymentProofImage,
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
  const { registration, triggerAutoNotification } = useNotifications();
  const { idKostum } = useLocalSearchParams<{
    idKostum: string;
  }>();

  const numericId = Number(idKostum);

  const [kostum, setKostum] = useState<Kostum | null>(null);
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
  const [paymentProof, setPaymentProof] = useState<{
    uri: string;
    name: string;
  } | null>(null);

  // State untuk ulasan dari External API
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

  const handlePickProof = async () => {
    try {
      const img = await pickPaymentProofImage();
      if (img) {
        setPaymentProof({ uri: img.uri, name: img.name });
      }
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gagal Memilih Gambar",
        err?.message || "Pastikan izin akses galeri/file diizinkan."
      );
    }
  };

  const submitBookingNow = async () => {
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

      const createdRental = await createRentalBooking(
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
          buktiPembayaranUri: paymentProof?.uri ?? null,
          buktiPembayaranNama: paymentProof?.name ?? null,
        },
        pemilikLabel,
        user?.id
      );

      setPaymentProof(null);
      await triggerHaptic("success");
      await triggerAutoNotification({
        eventKey: `cust-booking-${createdRental.idRental}`,
        title: `🛡️ Booking ${kodeBooking} Terkonfirmasi`,
        body: `${kostum.namaKostum} (${schemeLabel}) diamankan di Escrow.`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        sourceLabel: "Booking Sewa",
        showSystemNotification: false,
        showBanner: false,
        markAsRead: false,
        data: {
          route: "/dashboard",
          tab: "rent",
          idKostum: kostum.idKostum,
          kodeBooking,
        },
      });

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

      notifyPushTokensByRoleAsync({
        targetRole: "admin",
        title: `🛒 Pesanan Masuk · ${kodeBooking}`,
        body: `${renterName} menyewa ${kostum.namaKostum} (${schemeLabel}).`,
        channelId: NOTIFICATION_CHANNELS.transaksi,
        data: {
          route: "/admin",
          tab: "escrow",
          kodeBooking,
          idKostum: kostum.idKostum,
        },
        excludeToken: registration?.expoPushToken,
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

  const handleConfirmBooking = () => {
    if (!paymentProof) {
      triggerHaptic("warning");
      Alert.alert(
        "Bukti Pembayaran Belum Dipilih",
        "Pilih gambar bukti pembayaran QRIS terlebih dahulu, atau lanjutkan konfirmasi sementara.",
        [
          { text: "Pilih Gambar", onPress: handlePickProof },
          { text: "Lanjut Booking", onPress: submitBookingNow },
        ]
      );
      return;
    }
    submitBookingNow();
  };

  const gradeLetter =
    kostum.grade ||
    (kostum.idGrade === 2 ? "B" : kostum.idGrade === 3 ? "C" : "A");

  return (
    <ScrollView contentContainerStyle={kostumStyles.container}>
      {kostum.gambarUrl ? (
        <View style={detailStyles.heroWrap}>
          <Image
            source={{ uri: kostum.gambarUrl }}
            style={detailStyles.heroImage}
            resizeMode="cover"
          />
          <View
            style={[
              detailStyles.heroBadge,
              {
                backgroundColor:
                  gradeLetter === "A"
                    ? "#059669"
                    : gradeLetter === "B"
                      ? "#2563eb"
                      : "#d97706",
              },
            ]}
          >
            <Text style={detailStyles.heroBadgeText}>Grade {gradeLetter}</Text>
          </View>
        </View>
      ) : null}

      {/* KARTU INFO UTAMA KOSTUM */}
      <View style={detailStyles.infoCard}>
        <Text style={detailStyles.eyebrow}>
          {seriLabel} · {kategoriLabel} · Size {sizeLabel}
        </Text>
        <Text style={detailStyles.title}>{kostum.namaKostum}</Text>
        <Text style={detailStyles.meta}>
          {getGrade(kostum.idGrade)} · {pemilikLabel}
        </Text>
        {kostum.lokasiPickup ? (
          <Text style={detailStyles.meta}>📍 COD: {kostum.lokasiPickup}</Text>
        ) : null}

        {kostum.deskripsi ? (
          <Text style={detailStyles.desc}>{kostum.deskripsi}</Text>
        ) : null}

        <View style={detailStyles.priceRow}>
          <View>
            <Text style={detailStyles.price}>
              {formatRupiah(kostum.hargaSewa)}
              <Text style={detailStyles.priceUnit}> / 3 Hari</Text>
            </Text>
          </View>
          <Pressable
            onPress={handleCopyKostumDetail}
            style={detailStyles.copyButton}
          >
            <Text style={detailStyles.copyButtonText}>📋 Salin</Text>
          </Pressable>
        </View>
      </View>

      {/* FORMULIR BOOKING SEWA & ESCROW (KHUSUS CUSTOMER) */}
      {!isAdmin && (
        <View style={detailStyles.bookingCard}>
          <Text style={detailStyles.bookingTitle}>
            Formulir Sewa &amp; Escrow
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

          <Text style={detailStyles.fieldLabel}>DEPOSIT JAMINAN</Text>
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
                Sewa Pertama (+100rb)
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
                Terverifikasi (Rp 0)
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

          <Text style={detailStyles.fieldLabel}>TAMBAHAN OPSIONAL</Text>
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
              Tambahan + Layanan Escrow:{" "}
              {formatRupiah(protectionFee + laundryFee + serviceFee)}
            </Text>
            <Text style={detailStyles.summaryLine}>
              Deposit: {formatRupiah(depositAmount)}
            </Text>
            {remainingBill > 0 ? (
              <Text style={detailStyles.summaryLine}>
                Sisa Pelunasan H-2: {formatRupiah(remainingBill)}
              </Text>
            ) : null}
            <Text style={detailStyles.summaryTotal}>
              Bayar ke Escrow: {formatRupiah(currentPayment)}
            </Text>
          </View>

          <QrisPaymentBox
            amount={currentPayment}
            proofImage={paymentProof}
            onPickProof={handlePickProof}
            onClearProof={() => setPaymentProof(null)}
          />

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
              <Text style={detailStyles.bookBtnText}>Konfirmasi Booking</Text>
            )}
          </Pressable>
        </View>
      )}

      {/* KELENGKAPAN KOSTUM */}
      <Text style={detailStyles.sectionTitle}>Kelengkapan Kostum</Text>
      {kelengkapans.length === 0 ? (
        <Text
          style={{ fontSize: 13, color: "#64748b", marginBottom: 14 }}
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

      {/* RIWAYAT SEWA (CHIP FILTER HORIZONTAL RAPI) */}
      <Text style={[detailStyles.sectionTitle, { marginTop: 8 }]}>
        Riwayat Sewa
      </Text>
      <View style={detailStyles.filterTabRow}>
        {(
          [
            { id: "semua", lbl: "Semua" },
            { id: "selesai", lbl: "Selesai" },
            { id: "aktif", lbl: "Aktif" },
          ] as { id: Filter; lbl: string }[]
        ).map((tab) => (
          <Pressable
            key={tab.id}
            onPress={() => handleSelectFilter(tab.id)}
            style={[
              detailStyles.filterPill,
              filter === tab.id && detailStyles.filterPillActive,
            ]}
          >
            <Text
              style={[
                detailStyles.filterPillText,
                filter === tab.id && detailStyles.filterPillTextActive,
              ]}
            >
              {tab.lbl}
            </Text>
          </Pressable>
        ))}
      </View>

      {filteredSewas.length === 0 ? (
        <Text style={{ fontSize: 13, color: "#64748b", marginBottom: 16 }}>
          Belum ada riwayat sewa untuk filter ini.
        </Text>
      ) : (
        filteredSewas.map((sewa) => <SewaCard key={sewa.idSewa} sewa={sewa} />)
      )}

      {/* ULASAN PENYEWA */}
      <Text style={[detailStyles.sectionTitle, { marginTop: 8 }]}>
        Ulasan Penyewa
      </Text>

      {isLoadingUlasan && (
        <LoadingIndicator pesan="Memuat ulasan penyewa..." />
      )}

      {errorUlasan && (
        <ErrorState pesan={errorUlasan} onRetry={muatUlasan} />
      )}

      {!isLoadingUlasan && !errorUlasan && (
        <>
          {ulasans.length === 0 ? (
            <Text style={{ fontSize: 13, color: "#64748b" }}>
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
  heroWrap: {
    position: "relative",
    marginBottom: 12,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#e2e8f0",
  },
  heroImage: {
    width: "100%",
    height: 210,
  },
  heroBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  heroBadgeText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
  infoCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4f46e5",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 4,
  },
  meta: {
    fontSize: 12,
    color: "#475569",
    marginBottom: 2,
  },
  desc: {
    fontSize: 13,
    color: "#334155",
    lineHeight: 19,
    marginTop: 8,
  },
  priceRow: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  price: {
    fontSize: 18,
    fontWeight: "800",
    color: "#4f46e5",
  },
  priceUnit: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748b",
  },
  copyButton: {
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  copyButtonText: {
    color: "#334155",
    fontWeight: "700",
    fontSize: 12,
  },
  bookingCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#c7d2fe",
    marginBottom: 18,
  },
  bookingTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
    marginTop: 10,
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
  summaryBox: {
    backgroundColor: "#eef2ff",
    borderRadius: 10,
    padding: 12,
    marginTop: 14,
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
    paddingVertical: 12,
    alignItems: "center",
  },
  bookBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 10,
  },
  filterTabRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  filterPill: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  filterPillActive: {
    backgroundColor: "#4f46e5",
    borderColor: "#4f46e5",
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  filterPillTextActive: {
    color: "#ffffff",
  },
});
