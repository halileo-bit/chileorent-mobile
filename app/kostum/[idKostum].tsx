import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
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

import {
  copyTextWithFeedback,
  fetchKostumById,
  fetchUlasanKostum,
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

export default function KostumDetail() {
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

  // State untuk ulasan dari External API (Modul 3)
  const [ulasans, setUlasans] = useState<UlasanExternal[]>([]);
  const [isLoadingUlasan, setIsLoadingUlasan] = useState<boolean>(true);
  const [errorUlasan, setErrorUlasan] = useState<string | null>(null);

  // Muat data kostum dari Supabase (dengan fallback lokal) saat halaman dibuka/difokuskan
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

  // Mengambil ulasan dari External API (otomatis tergantung koneksi internet)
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

  // Load awal ulasan saat halaman dibuka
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

  // Efek filter status sewa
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
    const text = `Chileorent - ${kostum.namaKostum} (Size ${getUkuran(kostum.idUkuran)}) | Seri: ${getSeri(kostum.idSeri)} | Harga: ${formatRupiah(kostum.hargaSewa)} / 3 Hari${kostum.lokasiPickup ? ` | Pickup: ${kostum.lokasiPickup}` : ""}`;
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
        <ActivityIndicator size="large" color="#4f46e5" style={{ marginTop: 40 }} />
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
            <Text
              style={{
                marginTop: 20,
                fontWeight: "bold",
              }}
            >
              ← Kembali
            </Text>
          </Pressable>
        )}
      </ScrollView>
    );
  }

  const kelengkapans = getKelengkapansByKostum(kostum.idKostum);

  return (
    <ScrollView contentContainerStyle={kostumStyles.container}>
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

      <Text
        style={{
          marginBottom: 6,
          fontSize: 18,
          fontWeight: "bold",
        }}
      >
        {kostum.namaKostum} (Size {getUkuran(kostum.idUkuran)})
      </Text>

      <Text style={kostumStyles.text}>
        Seri: {getSeri(kostum.idSeri)} ({getKategori(kostum.idKategori)})
      </Text>

      <Text style={kostumStyles.text}>
        Kondisi: {getGrade(kostum.idGrade)}
      </Text>

      <Text style={kostumStyles.text}>
        Pemilik: {getPemilik(kostum.idPemilik)}
      </Text>

      {kostum.status ? (
        <Text style={kostumStyles.text}>
          Status Katalog: {kostum.status.toUpperCase().replace("_", " ")}
        </Text>
      ) : null}

      {kostum.lokasiPickup ? (
        <Text style={kostumStyles.text}>
          📍 Titik Pickup/COD: {kostum.lokasiPickup}
        </Text>
      ) : null}

      {kostum.dokumenKurasi ? (
        <Text style={kostumStyles.text}>
          📄 Dokumen Kurasi: {kostum.dokumenKurasi}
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
        Harga Sewa: {formatRupiah(kostum.hargaSewa)} / 3 Hari
      </Text>

      {/* EXPO-CLIPBOARD & EXPO-HAPTICS ACTION */}
      <Pressable
        onPress={handleCopyKostumDetail}
        style={{
          backgroundColor: "#eef2ff",
          borderWidth: 1,
          borderColor: "#c7d2fe",
          borderRadius: 10,
          paddingVertical: 11,
          alignItems: "center",
          marginBottom: 20,
        }}
      >
        <Text style={{ color: "#4338ca", fontWeight: "700", fontSize: 13 }}>
          📋 Salin Info Sewa Kostum (Clipboard + Haptics)
        </Text>
      </Pressable>

      {/* KELENGKAPAN KOSTUM */}
      <Text style={kostumStyles.sectionTitle}>Kelengkapan Kostum</Text>

      {kelengkapans.length === 0 ? (
        <Text style={[kostumStyles.text, { color: "#64748b", marginBottom: 12 }]}>
          Belum ada item kelengkapan terpisah; periksa deskripsi kostum di atas.
        </Text>
      ) : (
        kelengkapans.map((kelengkapan) => (
          <KelengkapanCard
            key={kelengkapan.idKelengkapan}
            kelengkapan={kelengkapan}
          />
        ))
      )}

      {/* RIWAYAT & STATUS SEWA (ESCROW) */}
      <Text style={kostumStyles.sectionTitle}>Riwayat & Status Sewa</Text>

      {/* FILTER */}
      <Text
        style={{
          fontWeight: "bold",
          marginBottom: 10,
        }}
      >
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

      {/* HASIL FILTER */}
      {filteredSewas.length === 0 ? (
        <Text style={[kostumStyles.text, { color: "#64748b", marginBottom: 14 }]}>
          Belum ada riwayat sewa untuk filter ini.
        </Text>
      ) : (
        filteredSewas.map((sewa) => <SewaCard key={sewa.idSewa} sewa={sewa} />)
      )}

      {/* =========================================================
          ULASAN & TESTIMONI PENYEWA (EXTERNAL API - MODUL 3)
         ========================================================= */}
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
