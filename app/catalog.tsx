/* =========================================================
 * Katalog Sewa Kostum Cosplay (Mirrors Web catalog.html)
 * - Fetch data kostum dari Supabase PostgreSQL
 * - Filter: Pencarian teks, Kategori, Ukuran, Grade, dan Sort
 * - Monitor koneksi via expo-network & feedback via expo-haptics
 * ========================================================= */

import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { RelativePathString } from "expo-router";
import { router, useFocusEffect } from "expo-router";
import { KostumCard } from "@/components";
import {
  fetchKostums,
  getDeviceNetworkStatus,
  triggerHaptic,
} from "@/services";
import type { NetworkStatusInfo } from "@/services";
import type { Kostum } from "@/types";

type CategoryFilter = "all" | "anime" | "game" | "vtuber" | "tokusatsu";
type SizeFilter = "all" | "S" | "M" | "L" | "XL" | "Custom";
type GradeFilter = "all" | "A" | "B" | "C";
type SortMode = "popular" | "price_asc" | "price_desc" | "rating";

export default function CatalogScreen() {
  const [kostumList, setKostumList] = useState<Kostum[]>([]);
  const [source, setSource] = useState<"supabase" | "fallback">("supabase");
  const [errorMsg, setErrorMsg] = useState<string | undefined>(undefined);
  const [networkInfo, setNetworkInfo] = useState<NetworkStatusInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [size, setSize] = useState<SizeFilter>("all");
  const [grade, setGrade] = useState<GradeFilter>("all");
  const [sortBy, setSortBy] = useState<SortMode>("popular");

  const loadCatalog = useCallback(async () => {
    try {
      const [res, net] = await Promise.all([
        fetchKostums(),
        getDeviceNetworkStatus(),
      ]);
      setKostumList(res.data);
      setSource(res.source);
      setErrorMsg(res.errorMessage);
      setNetworkInfo(net);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCatalog();
    }, [loadCatalog])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadCatalog();
  };

  const filteredKostums = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = kostumList.filter((item) => {
      if (item.status === "nonaktif") return false;
      if (category !== "all" && item.kategori !== category) return false;
      if (size !== "all" && item.ukuran !== size) return false;
      if (grade !== "all" && item.grade !== grade) return false;
      if (q) {
        const hay = `${item.namaKostum} ${item.karakter ?? ""} ${item.seri ?? ""} ${item.pemilik ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === "price_asc") return a.hargaSewa - b.hargaSewa;
      if (sortBy === "price_desc") return b.hargaSewa - a.hargaSewa;
      if (sortBy === "rating") return (b.rating ?? 0) - (a.rating ?? 0);
      return (b.jumlahSewa ?? 0) - (a.jumlahSewa ?? 0);
    });
  }, [kostumList, query, category, size, grade, sortBy]);

  const resetFilters = async () => {
    await triggerHaptic("light");
    setQuery("");
    setCategory("all");
    setSize("all");
    setGrade("all");
    setSortBy("popular");
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* BANNER STATUS SUPABASE & NETWORK */}
      <View
        style={[
          styles.statusBanner,
          source === "supabase" ? styles.statusOk : styles.statusWarn,
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.statusTitle}>
            {source === "supabase"
              ? "🟢 Terhubung ke Database Kostum Supabase"
              : "🟡 Mode Fallback Lokal (Offline / Tabel Belum Ada)"}
          </Text>
          <Text style={styles.statusSub}>
            Jaringan: {networkInfo?.isConnected ? "Online" : "Offline"} (
            {networkInfo?.networkType ?? "UNKNOWN"})
            {errorMsg ? ` · ${errorMsg}` : ""}
          </Text>
        </View>
        <Pressable
          style={styles.reloadBtn}
          onPress={() => {
            triggerHaptic("light");
            loadCatalog();
          }}
        >
          <Text style={styles.reloadBtnText}>🔄 Muat Ulang</Text>
        </Pressable>
      </View>

      {/* SEARCH BAR */}
      <TextInput
        style={styles.searchInput}
        placeholder="Cari karakter, anime/game, atau pemilik..."
        placeholderTextColor="#94a3b8"
        value={query}
        onChangeText={setQuery}
      />

      {/* FILTER KATEGORI */}
      <View style={styles.filterBlock}>
        <Text style={styles.filterLabel}>KATEGORI SERI</Text>
        <View style={styles.chipRow}>
          {(
            [
              { k: "all", l: "Semua" },
              { k: "anime", l: "Anime" },
              { k: "game", l: "Game" },
              { k: "vtuber", l: "VTuber" },
              { k: "tokusatsu", l: "Tokusatsu" },
            ] as { k: CategoryFilter; l: string }[]
          ).map((item) => (
            <Pressable
              key={item.k}
              style={[
                styles.chip,
                category === item.k && styles.chipActive,
              ]}
              onPress={() => {
                triggerHaptic("light");
                setCategory(item.k);
              }}
            >
              <Text
                style={[
                  styles.chipText,
                  category === item.k && styles.chipTextActive,
                ]}
              >
                {item.l}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* FILTER UKURAN & GRADE */}
      <View style={styles.filterBlock}>
        <Text style={styles.filterLabel}>UKURAN &amp; GRADE FISIK</Text>
        <View style={styles.chipRow}>
          {(["all", "S", "M", "L", "XL", "Custom"] as SizeFilter[]).map((sz) => (
            <Pressable
              key={sz}
              style={[styles.chip, size === sz && styles.chipActive]}
              onPress={() => {
                triggerHaptic("light");
                setSize(sz);
              }}
            >
              <Text
                style={[styles.chipText, size === sz && styles.chipTextActive]}
              >
                {sz === "all" ? "Semua Size" : sz}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={[styles.chipRow, { marginTop: 6 }]}>
          {(["all", "A", "B", "C"] as GradeFilter[]).map((gr) => (
            <Pressable
              key={gr}
              style={[styles.chip, grade === gr && styles.chipActive]}
              onPress={() => {
                triggerHaptic("light");
                setGrade(gr);
              }}
            >
              <Text
                style={[styles.chipText, grade === gr && styles.chipTextActive]}
              >
                {gr === "all" ? "Semua Grade" : `Grade ${gr}`}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* SORTIR */}
      <View style={styles.filterBlock}>
        <Text style={styles.filterLabel}>URUTKAN</Text>
        <View style={styles.chipRow}>
          {(
            [
              { id: "popular", l: "Paling Populer" },
              { id: "price_asc", l: "Termurah" },
              { id: "price_desc", l: "Termahal" },
              { id: "rating", l: "Rating Tertinggi" },
            ] as { id: SortMode; l: string }[]
          ).map((s) => (
            <Pressable
              key={s.id}
              style={[styles.chip, sortBy === s.id && styles.chipActive]}
              onPress={() => {
                triggerHaptic("light");
                setSortBy(s.id);
              }}
            >
              <Text
                style={[
                  styles.chipText,
                  sortBy === s.id && styles.chipTextActive,
                ]}
              >
                {s.l}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.resultBar}>
        <Text style={styles.resultText}>
          Menampilkan <Text style={{ fontWeight: "800" }}>{filteredKostums.length}</Text>{" "}
          kostum siap sewa
        </Text>
        <Pressable onPress={resetFilters}>
          <Text style={styles.resetText}>Reset Filter</Text>
        </Pressable>
      </View>

      {/* LIST KATALOG */}
      {loading ? (
        <ActivityIndicator
          size="large"
          color="#4f46e5"
          style={{ marginVertical: 30 }}
        />
      ) : filteredKostums.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={{ fontSize: 32, marginBottom: 6 }}>🔍</Text>
          <Text style={styles.emptyTitle}>Kostum Tidak Ditemukan</Text>
          <Text style={styles.emptyDesc}>
            Tidak ada kostum yang sesuai kriteria filter Anda.
          </Text>
          <Pressable style={styles.resetBtn} onPress={resetFilters}>
            <Text style={styles.resetBtnText}>Reset Semua Filter</Text>
          </Pressable>
        </View>
      ) : (
        filteredKostums.map((kostum) => (
          <KostumCard
            key={kostum.idKostum}
            kostum={kostum}
            onPress={() => {
              triggerHaptic("light");
              router.push(`/kostum/${kostum.idKostum}` as RelativePathString);
            }}
          />
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 40,
    backgroundColor: "#f8fafc",
  },
  statusBanner: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  statusOk: {
    backgroundColor: "#ecfdf5",
    borderColor: "#a7f3d0",
  },
  statusWarn: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a",
  },
  statusTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
  },
  statusSub: {
    fontSize: 11,
    color: "#475569",
    marginTop: 2,
  },
  reloadBtn: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  reloadBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4338ca",
  },
  searchInput: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: "#0f172a",
    marginBottom: 12,
  },
  filterBlock: {
    marginBottom: 12,
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#475569",
    marginBottom: 6,
    letterSpacing: 0.4,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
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
  resultBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  resultText: {
    fontSize: 13,
    color: "#334155",
  },
  resetText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#4f46e5",
  },
  emptyBox: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  emptyDesc: {
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
    marginTop: 4,
    marginBottom: 14,
  },
  resetBtn: {
    backgroundColor: "#4f46e5",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  resetBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
});
