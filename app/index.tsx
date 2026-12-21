/* =========================================================
 * Beranda Utama Chileorent (Customer Session)
 * Mengikuti struktur E:\Programing Coding\Chileorent\index.html:
 * - Hero Section & Highlight Ekosistem
 * - Navigasi 4 Menu Web (Beranda, Katalog Sewa, Alih Fungsi 0-8%, Dashboard)
 *   + Akses Modul 5 Device Studio
 * - 6 Pilar Solusi Cerdas Chileorent
 * - Katalog Terpopuler (Top 4 Kostum dari Supabase)
 * - Alur Rekening Bersama Escrow & Standar Grade A/B/C
 * ========================================================= */

import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { RelativePathString } from "expo-router";
import { router, useFocusEffect } from "expo-router";
import { KostumCard } from "@/components";
import { useAuth } from "@/context";
import {
  fetchKostums,
  getDeviceNetworkStatus,
  triggerHaptic,
} from "@/services";
import type { NetworkStatusInfo } from "@/services";
import type { Kostum } from "@/types";

const PILLARS = [
  {
    icon: "🎭",
    title: "1. Marketplace Sewa Kostum",
    desc: "Katalog anime, game, VTuber & tokusatsu lengkap dengan ukuran & kelengkapan.",
  },
  {
    icon: "🤝",
    title: "2. Sistem Nego Fleksibel (0% - 8%)",
    desc: "Tawar-menawar terkontrol agar nilai aset kostum tetap terlindungi.",
  },
  {
    icon: "🛡️",
    title: "3. Escrow & Fitur DP Booking",
    desc: "Dana sewa, DP 30%/50%, & deposit aman di rekening bersama otomatis.",
  },
  {
    icon: "🔄",
    title: "4. Alih Fungsi Kostum",
    desc: "Titip Sewa (70:30) atau Akuisisi Langsung Chileorent untuk rental tutup.",
  },
  {
    icon: "✅",
    title: "5. Pusat Verifikasi Grade A/B/C",
    desc: "Kurasi kondisi fisik transparan serta verifikasi identitas KYC.",
  },
  {
    icon: "📊",
    title: "6. Manajemen Rental Pintar",
    desc: "Lacak jadwal sewa, nomor resi pengiriman, dan status Escrow real-time.",
  },
];

export default function Index() {
  const { user } = useAuth();
  const [popularKostums, setPopularKostums] = useState<Kostum[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [dataSource, setDataSource] = useState<"supabase" | "fallback">(
    "supabase"
  );
  const [networkInfo, setNetworkInfo] = useState<NetworkStatusInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadBeranda = useCallback(async () => {
    try {
      const [res, net] = await Promise.all([
        fetchKostums(),
        getDeviceNetworkStatus(),
      ]);
      const sorted = [...res.data]
        .filter((k) => k.status !== "nonaktif")
        .sort((a, b) => (b.jumlahSewa ?? 0) - (a.jumlahSewa ?? 0));
      setTotalCount(sorted.length);
      setPopularKostums(sorted.slice(0, 4));
      setDataSource(res.source);
      setNetworkInfo(net);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadBeranda();
    }, [loadBeranda])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadBeranda();
  };

  async function goTo(path: string) {
    await triggerHaptic("light");
    router.push(path as RelativePathString);
  }

  const callsign =
    user?.user_metadata?.callsign || user?.email?.split("@")[0] || "Cosplayer";

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* USER SESSION BAR */}
      {user && (
        <View style={styles.sessionBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sessionGreeting}>
              Halo, <Text style={{ fontWeight: "800" }}>{callsign}</Text>
            </Text>
            <Text style={styles.sessionSub}>
              {user.email} · {dataSource === "supabase" ? "Supabase Live" : "Fallback Lokal"} ·{" "}
              {networkInfo?.isConnected ? networkInfo.networkType : "Offline"}
            </Text>
          </View>
          <Pressable
            style={styles.dashboardChip}
            onPress={() => goTo("/dashboard")}
          >
            <Text style={styles.dashboardChipText}>📊 Dashboard</Text>
          </Pressable>
        </View>
      )}

      {/* HERO SECTION (SESUAI WEB index.html) */}
      <View style={styles.heroCard}>
        <View style={styles.heroPill}>
          <Text style={styles.heroPillText}>
            Solusi Komunitas Cosplay &amp; Rental
          </Text>
        </View>
        <Text style={styles.heroTitle}>
          Temukan Kostum Impianmu atau Putar Kembali Aset Kostum yang Menumpuk
        </Text>
        <Text style={styles.heroDesc}>
          Ekosistem sewa kostum cosplay terverifikasi, perlindungan rekening
          bersama (Escrow), serta alur alih fungsi kostum dengan sistem nego
          fleksibel 0% hingga 8%.
        </Text>

        <View style={styles.heroActions}>
          <Pressable
            style={styles.heroPrimaryBtn}
            onPress={() => goTo("/catalog")}
          >
            <Text style={styles.heroPrimaryBtnText}>Cari Kostum Cosplay</Text>
          </Pressable>
          <Pressable
            style={styles.heroSecondaryBtn}
            onPress={() => goTo("/alih-fungsi")}
          >
            <Text style={styles.heroSecondaryBtnText}>
              Mulai Alih Fungsi
            </Text>
          </Pressable>
        </View>

        <View style={styles.highlightGrid}>
          <View style={styles.highlightBox}>
            <Text style={styles.highlightVal}>100% Aman</Text>
            <Text style={styles.highlightLbl}>Escrow Otomatis</Text>
          </View>
          <View style={styles.highlightBox}>
            <Text style={styles.highlightVal}>0% - 8%</Text>
            <Text style={styles.highlightLbl}>Nego Terkendali</Text>
          </View>
          <View style={styles.highlightBox}>
            <Text style={styles.highlightVal}>Terverifikasi</Text>
            <Text style={styles.highlightLbl}>Grade A / B / C</Text>
          </View>
          <View style={styles.highlightBox}>
            <Text style={styles.highlightVal}>Anti-Nimbun</Text>
            <Text style={styles.highlightLbl}>Reuse Eks-Rental</Text>
          </View>
        </View>
      </View>

      {/* MENU NAVIGASI CEPAT (SESUAI HEADER WEB + MODUL 5) */}
      <View style={styles.quickNavGrid}>
        <Pressable
          style={styles.quickNavItem}
          onPress={() => goTo("/catalog")}
        >
          <Text style={styles.quickNavEmoji}>🎭</Text>
          <Text style={styles.quickNavLabel}>Katalog Sewa</Text>
        </Pressable>

        <Pressable
          style={styles.quickNavItem}
          onPress={() => goTo("/alih-fungsi")}
        >
          <Text style={styles.quickNavEmoji}>🔄</Text>
          <Text style={styles.quickNavLabel}>Alih Fungsi</Text>
        </Pressable>

        <Pressable
          style={styles.quickNavItem}
          onPress={() => goTo("/dashboard")}
        >
          <Text style={styles.quickNavEmoji}>📊</Text>
          <Text style={styles.quickNavLabel}>Dashboard Saya</Text>
        </Pressable>

        <Pressable
          style={styles.quickNavItem}
          onPress={() => goTo("/device-access")}
        >
          <Text style={styles.quickNavEmoji}>📱</Text>
          <Text style={styles.quickNavLabel}>Device Access</Text>
        </Pressable>
      </View>

      {/* AKSES MODUL 6: NOTIFIKASI LOKAL, PUSH TOKEN & ROUTING */}
      <Pressable
        style={{
          backgroundColor: "#eef2ff",
          borderWidth: 1,
          borderColor: "#c7d2fe",
          borderRadius: 12,
          paddingVertical: 11,
          paddingHorizontal: 14,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: -8,
          marginBottom: 18,
        }}
        onPress={() => goTo("/notifications")}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, fontWeight: "800", color: "#312e81" }}>
            🔔 Notifikasi &amp; Push Notifications (Modul 6)
          </Text>
          <Text style={{ fontSize: 11, color: "#4338ca", marginTop: 2 }}>
            Uji notifikasi lokal terjadwal, token push, remote push &amp; routing
          </Text>
        </View>
        <Text style={{ fontSize: 14, fontWeight: "800", color: "#4f46e5" }}>
          Buka →
        </Text>
      </Pressable>

      {/* KATALOG TERPOPULER (TOP 4 DARI SUPABASE) */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionEyebrow}>KATALOG TERPOPULER</Text>
        <Text style={styles.sectionTitle}>Kostum Cosplay Siap Sewa</Text>
        <Text style={styles.sectionSub}>
          Semua kostum telah melalui verifikasi fisik dan siap dipakai untuk
          event atau sesi foto ({totalCount} tersedia).
        </Text>
      </View>

      {loading ? (
        <View style={{ paddingVertical: 28, alignItems: "center" }}>
          <ActivityIndicator size="large" color="#4f46e5" />
          <Text style={{ marginTop: 8, color: "#64748b", fontSize: 13 }}>
            Mengambil katalog kostum dari Supabase...
          </Text>
        </View>
      ) : (
        popularKostums.map((kostum) => (
          <KostumCard
            key={kostum.idKostum}
            kostum={kostum}
            onPress={() => goTo(`/kostum/${kostum.idKostum}`)}
          />
        ))
      )}

      <Pressable
        style={styles.allCatalogBtn}
        onPress={() => goTo("/catalog")}
      >
        <Text style={styles.allCatalogBtnText}>
          Lihat Seluruh Katalog Kostum ({totalCount}) →
        </Text>
      </Pressable>

      {/* 6 PILAR SOLUSI CERDAS CHILEORENT */}
      <View style={[styles.sectionHeader, { marginTop: 20 }]}>
        <Text style={styles.sectionEyebrow}>FITUR UNGGULAN</Text>
        <Text style={styles.sectionTitle}>6 Pilar Solusi Cerdas Chileorent</Text>
      </View>

      <View style={styles.pillarGrid}>
        {PILLARS.map((p) => (
          <View key={p.title} style={styles.pillarCard}>
            <Text style={styles.pillarIcon}>{p.icon}</Text>
            <Text style={styles.pillarTitle}>{p.title}</Text>
            <Text style={styles.pillarDesc}>{p.desc}</Text>
          </View>
        ))}
      </View>

      {/* ALUR REKENING BERSAMA OTOMATIS (ESCROW) */}
      <View style={styles.escrowCard}>
        <Text style={styles.escrowEyebrow}>PERLINDUNGAN FINANSIAL 100%</Text>
        <Text style={styles.escrowTitle}>
          Alur Rekening Bersama Otomatis (Escrow)
        </Text>
        <Text style={styles.escrowStep}>
          1. Pemesanan &amp; Pembayaran — Biaya sewa/DP + deposit ditampung aman di Escrow.
        </Text>
        <Text style={styles.escrowStep}>
          2. Verifikasi &amp; Pengiriman — Resi ekspedisi dicatat dan dipantau sistem.
        </Text>
        <Text style={styles.escrowStep}>
          3. Penerimaan &amp; Pengecekan — Penyewa cek kelengkapan &amp; kondisi fisik.
        </Text>
        <Text style={styles.escrowStep}>
          4. Pelepasan Dana &amp; Refund — Dana diteruskan ke pemilik &amp; deposit kembali 100%.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 40,
    backgroundColor: "#f8fafc",
  },
  sessionBar: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sessionGreeting: {
    fontSize: 14,
    color: "#0f172a",
  },
  sessionSub: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 2,
  },
  dashboardChip: {
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  dashboardChipText: {
    color: "#4338ca",
    fontSize: 12,
    fontWeight: "700",
  },
  heroCard: {
    backgroundColor: "#1e1b4b",
    borderRadius: 18,
    padding: 20,
    marginBottom: 14,
  },
  heroPill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(99, 102, 241, 0.28)",
    borderWidth: 1,
    borderColor: "rgba(165, 180, 252, 0.4)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  heroPillText: {
    color: "#e0e7ff",
    fontSize: 11,
    fontWeight: "700",
  },
  heroTitle: {
    color: "#ffffff",
    fontSize: 21,
    fontWeight: "800",
    lineHeight: 27,
    marginBottom: 8,
  },
  heroDesc: {
    color: "#c7d2fe",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  heroActions: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  heroPrimaryBtn: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
  },
  heroPrimaryBtnText: {
    color: "#1e1b4b",
    fontSize: 12,
    fontWeight: "800",
  },
  heroSecondaryBtn: {
    flex: 1,
    backgroundColor: "#4f46e5",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(199,210,254,0.35)",
  },
  heroSecondaryBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
  },
  highlightGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(165,180,252,0.22)",
    paddingTop: 12,
  },
  highlightBox: {
    width: "48%",
  },
  highlightVal: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  highlightLbl: {
    color: "#a5b4fc",
    fontSize: 11,
  },
  quickNavGrid: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 18,
  },
  quickNavItem: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 4,
    alignItems: "center",
  },
  quickNavEmoji: {
    fontSize: 18,
    marginBottom: 4,
  },
  quickNavLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1e293b",
    textAlign: "center",
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: "800",
    color: "#4f46e5",
    letterSpacing: 0.8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 2,
  },
  sectionSub: {
    fontSize: 13,
    color: "#64748b",
    marginTop: 3,
    lineHeight: 18,
  },
  allCatalogBtn: {
    backgroundColor: "#4f46e5",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 4,
    marginBottom: 8,
  },
  allCatalogBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  pillarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 18,
  },
  pillarCard: {
    width: "48%",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  pillarIcon: {
    fontSize: 22,
    marginBottom: 6,
  },
  pillarTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 4,
  },
  pillarDesc: {
    fontSize: 11,
    color: "#475569",
    lineHeight: 16,
  },
  escrowCard: {
    backgroundColor: "#0f172a",
    borderRadius: 16,
    padding: 18,
  },
  escrowEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    color: "#818cf8",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  escrowTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#ffffff",
    marginBottom: 10,
  },
  escrowStep: {
    fontSize: 12,
    color: "#cbd5e1",
    lineHeight: 18,
    marginBottom: 6,
  },
});
