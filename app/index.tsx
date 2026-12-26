/* =========================================================
 * Beranda Utama Chileorent (Customer Session)
 * Selaras E:\Programing Coding\Chileorent\index.html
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
import { fetchKostums, triggerHaptic } from "@/services";
import type { Kostum } from "@/types";

const PILLARS = [
  {
    icon: "🎭",
    title: "Katalog Terverifikasi",
    desc: "Kostum anime, game & VTuber lengkap dengan ukuran serta kelengkapan.",
  },
  {
    icon: "🤝",
    title: "Nego Fleksibel 0–8%",
    desc: "Tawar-menawar terkontrol pada proses alih fungsi kostum eks-rental.",
  },
  {
    icon: "🛡️",
    title: "Proteksi Escrow & DP",
    desc: "DP 30%/50% dan uang jaminan tersimpan aman di rekening bersama.",
  },
  {
    icon: "🔄",
    title: "Titip Sewa & Akuisisi",
    desc: "Putar kembali aset kostum lewat bagi hasil 70:30 atau jual putus.",
  },
];

export default function Index() {
  const { user } = useAuth();
  const [popularKostums, setPopularKostums] = useState<Kostum[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadBeranda = useCallback(async () => {
    try {
      const res = await fetchKostums();
      const sorted = [...res.data]
        .filter((k) => k.status !== "nonaktif")
        .sort((a, b) => (b.jumlahSewa ?? 0) - (a.jumlahSewa ?? 0));
      setTotalCount(sorted.length);
      setPopularKostums(sorted.slice(0, 4));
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
      {/* SALAM PENGGUNA RINGKAS */}
      {user && (
        <View style={styles.sessionBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sessionGreeting} numberOfLines={1}>
              Halo, <Text style={{ fontWeight: "800" }}>{callsign}</Text>
            </Text>
            <Text style={styles.sessionSub} numberOfLines={1}>
              {user.email}
            </Text>
          </View>
          <Pressable
            style={styles.dashboardChip}
            onPress={() => goTo("/dashboard")}
          >
            <Text style={styles.dashboardChipText}>Pesanan Saya</Text>
          </Pressable>
        </View>
      )}

      {/* HERO SECTION (SELARAS WEB index.html) */}
      <View style={styles.heroCard}>
        <Text style={styles.heroEyebrow}>CHILEORENT MARKETPLACE</Text>
        <Text style={styles.heroTitle}>
          Sewa &amp; Alih Fungsi Kostum Cosplay Terpercaya
        </Text>
        <Text style={styles.heroDesc}>
          Kostum siap event dengan perlindungan Escrow otomatis, opsi DP, dan
          sistem alih fungsi nego 0%–8%.
        </Text>

        <View style={styles.highlightRow}>
          <View style={styles.highlightItem}>
            <Text style={styles.highlightVal}>100%</Text>
            <Text style={styles.highlightLbl}>Aman Escrow</Text>
          </View>
          <View style={styles.highlightItem}>
            <Text style={styles.highlightVal}>0–8%</Text>
            <Text style={styles.highlightLbl}>Batas Nego</Text>
          </View>
          <View style={styles.highlightItem}>
            <Text style={styles.highlightVal}>Grade A–C</Text>
            <Text style={styles.highlightLbl}>Kurasi Fisik</Text>
          </View>
        </View>
      </View>

      {/* MENU CEPAT RINGKAS */}
      <View style={styles.quickNavGrid}>
        <Pressable
          style={styles.quickNavItem}
          onPress={() => goTo("/catalog")}
        >
          <Text style={styles.quickNavEmoji}>🎭</Text>
          <Text style={styles.quickNavLabel}>Katalog</Text>
        </Pressable>

        <Pressable
          style={styles.quickNavItem}
          onPress={() => goTo("/alih-fungsi")}
        >
          <Text style={styles.quickNavEmoji}>🔄</Text>
          <Text style={styles.quickNavLabel}>Alih Fungsi</Text>
        </Pressable>
      </View>

      {/* KATALOG TERPOPULER */}
      <View style={styles.sectionHeaderRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>Kostum Populer</Text>
          <Text style={styles.sectionSub}>{totalCount} kostum siap sewa</Text>
        </View>
        <Pressable onPress={() => goTo("/catalog")}>
          <Text style={styles.seeAllText}>Lihat Semua →</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={{ paddingVertical: 28, alignItems: "center" }}>
          <ActivityIndicator size="large" color="#4f46e5" />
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

      {/* KEUNGGULAN & ALUR ESCROW RINGKAS */}
      <Text style={[styles.sectionTitle, { marginTop: 10, marginBottom: 10 }]}>
        Ekosistem Chileorent
      </Text>
      <View style={styles.pillarGrid}>
        {PILLARS.map((p) => (
          <View key={p.title} style={styles.pillarCard}>
            <Text style={styles.pillarIcon}>{p.icon}</Text>
            <Text style={styles.pillarTitle}>{p.title}</Text>
            <Text style={styles.pillarDesc}>{p.desc}</Text>
          </View>
        ))}
      </View>

      <View style={styles.escrowCard}>
        <Text style={styles.escrowTitle}>Perlindungan Escrow 4 Langkah</Text>
        <Text style={styles.escrowStep}>
          1. Pembayaran sewa / DP &amp; deposit ditampung aman di Escrow.
        </Text>
        <Text style={styles.escrowStep}>
          2. Resi pengiriman tercatat dan dapat dipantau real-time.
        </Text>
        <Text style={styles.escrowStep}>
          3. Penyewa mengecek kelengkapan saat paket diterima.
        </Text>
        <Text style={styles.escrowStep}>
          4. Dana diteruskan &amp; deposit dikembalikan 100% setelah selesai.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 38,
    backgroundColor: "#f8fafc",
  },
  sessionBar: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  sessionGreeting: {
    fontSize: 14,
    color: "#0f172a",
  },
  sessionSub: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 1,
  },
  dashboardChip: {
    backgroundColor: "#eef2ff",
    paddingHorizontal: 12,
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
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
  },
  heroEyebrow: {
    color: "#a5b4fc",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  heroTitle: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "800",
    lineHeight: 26,
    marginBottom: 6,
  },
  heroDesc: {
    color: "#c7d2fe",
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 14,
  },
  highlightRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "rgba(165,180,252,0.22)",
    paddingTop: 12,
  },
  highlightItem: {
    flex: 1,
    alignItems: "center",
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
    gap: 10,
    marginBottom: 18,
  },
  quickNavItem: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  quickNavEmoji: {
    fontSize: 18,
  },
  quickNavLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1e293b",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
  },
  sectionSub: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#4f46e5",
  },
  pillarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  pillarCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  pillarIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  pillarTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 3,
  },
  pillarDesc: {
    fontSize: 11,
    color: "#64748b",
    lineHeight: 16,
  },
  escrowCard: {
    backgroundColor: "#0f172a",
    borderRadius: 14,
    padding: 16,
  },
  escrowTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#ffffff",
    marginBottom: 8,
  },
  escrowStep: {
    fontSize: 12,
    color: "#cbd5e1",
    lineHeight: 18,
    marginBottom: 4,
  },
});
