/* =========================================================
 * Katalog Sewa Kostum Cosplay (Selaras Web catalog.html)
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
import { fetchKostums, triggerHaptic } from "@/services";
import type { Kostum } from "@/types";

type CategoryFilter = "all" | "anime" | "game" | "vtuber" | "tokusatsu";
type SizeFilter = "all" | "S" | "M" | "L" | "XL" | "Custom";
type GradeFilter = "all" | "A" | "B" | "C";
type SortMode = "popular" | "price_asc" | "price_desc" | "rating";

export default function CatalogScreen() {
  const [kostumList, setKostumList] = useState<Kostum[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [size, setSize] = useState<SizeFilter>("all");
  const [grade, setGrade] = useState<GradeFilter>("all");
  const [sortBy, setSortBy] = useState<SortMode>("popular");

  const loadCatalog = useCallback(async () => {
    try {
      const res = await fetchKostums();
      setKostumList(res.data);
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

  const activeExtraFilterCount =
    (size !== "all" ? 1 : 0) +
    (grade !== "all" ? 1 : 0) +
    (sortBy !== "popular" ? 1 : 0);

  const filteredKostums = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = kostumList.filter((item) => {
      if (item.status === "nonaktif") return false;
      if (category !== "all" && item.kategori !== category) return false;
      if (size !== "all" && item.ukuran !== size) return false;
      if (grade !== "all" && item.grade !== grade) return false;
      if (q) {
        const hay =
          `${item.namaKostum} ${item.karakter ?? ""} ${item.seri ?? ""} ${item.pemilik ?? ""}`.toLowerCase();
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
      {/* SEARCH & COMPACT FILTER TOGGLE */}
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Cari karakter, seri, atau mitra..."
          placeholderTextColor="#94a3b8"
          value={query}
          onChangeText={setQuery}
        />
        <Pressable
          style={[
            styles.filterToggleBtn,
            (filtersOpen || activeExtraFilterCount > 0) &&
              styles.filterToggleActive,
          ]}
          onPress={() => {
            triggerHaptic("light");
            setFiltersOpen(!filtersOpen);
          }}
        >
          <Text
            style={[
              styles.filterToggleText,
              (filtersOpen || activeExtraFilterCount > 0) && {
                color: "#4338ca",
              },
            ]}
          >
            🎛️ Filter
            {activeExtraFilterCount > 0 ? ` (${activeExtraFilterCount})` : ""}
          </Text>
        </Pressable>
      </View>

      {/* KATEGORI HORIZONTAL CHIPS (RINGKAS 1 BARIS) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryScroll}
      >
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
              styles.catChip,
              category === item.k && styles.catChipActive,
            ]}
            onPress={() => {
              triggerHaptic("light");
              setCategory(item.k);
            }}
          >
            <Text
              style={[
                styles.catChipText,
                category === item.k && styles.catChipTextActive,
              ]}
            >
              {item.l}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* FILTER LANJUTAN (COLLAPSIBLE) */}
      {filtersOpen && (
        <View style={styles.drawer}>
          <Text style={styles.filterLabel}>UKURAN</Text>
          <View style={styles.chipRow}>
            {(["all", "S", "M", "L", "XL", "Custom"] as SizeFilter[]).map(
              (sz) => (
                <Pressable
                  key={sz}
                  style={[styles.chip, size === sz && styles.chipActive]}
                  onPress={() => {
                    triggerHaptic("light");
                    setSize(sz);
                  }}
                >
                  <Text
                    style={[
                      styles.chipText,
                      size === sz && styles.chipTextActive,
                    ]}
                  >
                    {sz === "all" ? "Semua" : sz}
                  </Text>
                </Pressable>
              )
            )}
          </View>

          <Text style={[styles.filterLabel, { marginTop: 10 }]}>
            GRADE KONDISI
          </Text>
          <View style={styles.chipRow}>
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
                  style={[
                    styles.chipText,
                    grade === gr && styles.chipTextActive,
                  ]}
                >
                  {gr === "all" ? "Semua" : `Grade ${gr}`}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.filterLabel, { marginTop: 10 }]}>URUTKAN</Text>
          <View style={styles.chipRow}>
            {(
              [
                { id: "popular", l: "Populer" },
                { id: "price_asc", l: "Termurah" },
                { id: "price_desc", l: "Termahal" },
                { id: "rating", l: "Rating" },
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
      )}

      {/* RESULT HEADER */}
      <View style={styles.resultBar}>
        <Text style={styles.resultText}>
          Menampilkan <Text style={{ fontWeight: "800" }}>{filteredKostums.length}</Text>{" "}
          kostum
        </Text>
        {(query || category !== "all" || activeExtraFilterCount > 0) && (
          <Pressable onPress={resetFilters}>
            <Text style={styles.resetText}>Reset Filter</Text>
          </Pressable>
        )}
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
          <Text style={{ fontSize: 30, marginBottom: 6 }}>🔍</Text>
          <Text style={styles.emptyTitle}>Kostum Tidak Ditemukan</Text>
          <Text style={styles.emptyDesc}>
            Ubah kata kunci pencarian atau reset filter aktif.
          </Text>
          <Pressable style={styles.resetBtn} onPress={resetFilters}>
            <Text style={styles.resetBtnText}>Reset Filter</Text>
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
    paddingBottom: 38,
    backgroundColor: "#f8fafc",
  },
  searchRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 9,
    fontSize: 13,
    color: "#0f172a",
  },
  filterToggleBtn: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  filterToggleActive: {
    backgroundColor: "#eef2ff",
    borderColor: "#4f46e5",
  },
  filterToggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  categoryScroll: {
    gap: 8,
    paddingBottom: 10,
  },
  catChip: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  catChipActive: {
    backgroundColor: "#4f46e5",
    borderColor: "#4f46e5",
  },
  catChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  catChipTextActive: {
    color: "#ffffff",
    fontWeight: "700",
  },
  drawer: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 12,
  },
  filterLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748b",
    marginBottom: 6,
    letterSpacing: 0.4,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: "#eef2ff",
    borderColor: "#4f46e5",
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  chipTextActive: {
    color: "#4338ca",
    fontWeight: "700",
  },
  resultBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  resultText: {
    fontSize: 12,
    color: "#475569",
  },
  resetText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#4f46e5",
  },
  emptyBox: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 14,
  },
  resetBtn: {
    backgroundColor: "#4f46e5",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  resetBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
});
