/* =================== TABLE OF CONTENT ================= 
1.1: Import Section
1.2: Default Function
  2.1: Fetch Katalog Kostum dari Supabase + Network Check
  2.2: Function to Open Kostum Detail Page
  2.3: Main Render
    3.1: Authenticated User Banner (Modul 4: AuthContext)
    3.2: Quick Actions (Admin Page, Device Access, Notes)
    3.3: Status Database Supabase & Jaringan
    3.4: "Chileorent" Title & Subtitle Text
    3.5: Map Kostum Data
========================================================= */

// 1.1: Import Section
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
import { kostumStyles } from "@/styles";
import type { Kostum } from "@/types";

// 1.2: Default Function
export default function Index() {
  const { user } = useAuth();
  const [kostumList, setKostumList] = useState<Kostum[]>([]);
  const [dataSource, setDataSource] = useState<"supabase" | "fallback">(
    "supabase"
  );
  const [dbNote, setDbNote] = useState<string | undefined>(undefined);
  const [networkInfo, setNetworkInfo] = useState<NetworkStatusInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // 2.1: Fetch data kostum dari Supabase setiap halaman difokuskan
  const loadKatalog = useCallback(async () => {
    try {
      const [res, net] = await Promise.all([
        fetchKostums(),
        getDeviceNetworkStatus(),
      ]);
      setKostumList(res.data);
      setDataSource(res.source);
      setDbNote(res.errorMessage);
      setNetworkInfo(net);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadKatalog();
    }, [loadKatalog])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadKatalog();
  };

  // 2.2: Function to Open Kostum Detail Page
  async function openKostum(idKostum: number) {
    await triggerHaptic("light");
    router.push(`/kostum/${idKostum}` as RelativePathString);
  }

  async function navigateWithHaptic(path: string) {
    await triggerHaptic("light");
    router.push(path as RelativePathString);
  }

  const callsign =
    user?.user_metadata?.callsign || user?.email?.split("@")[0] || "Cosplayer";
  const userRole = String(user?.user_metadata?.role || "penyewa").toLowerCase();

  const roleBadgeLabel =
    userRole === "admin"
      ? "👑 ADMIN"
      : userRole === "pemilik"
        ? "🏪 PEMILIK"
        : "👤 PENYEWA";

  // 2.3: Main Render
  return (
    <ScrollView
      contentContainerStyle={kostumStyles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* 3.1: Authenticated User Banner (Modul 4) */}
      {user && (
        <View style={userBannerStyles.bannerCard}>
          <View style={userBannerStyles.leftSection}>
            <Text style={userBannerStyles.greetingLabel}>
              👋 Selamat Datang,
            </Text>
            <Text style={userBannerStyles.callsignText}>{callsign}</Text>
            <Text style={userBannerStyles.emailText}>{user.email}</Text>
          </View>
          <View style={userBannerStyles.roleBadge}>
            <Text style={userBannerStyles.roleBadgeText}>{roleBadgeLabel}</Text>
          </View>
        </View>
      )}

      {/* 3.2: Quick Actions (Admin Page, Device Access, Notes) */}
      <View style={userBannerStyles.actionRow}>
        <Pressable
          style={[userBannerStyles.actionButton, userBannerStyles.adminAction]}
          onPress={() => navigateWithHaptic("/admin")}
        >
          <Text style={userBannerStyles.adminActionText}>
            👑 Admin Page (CRUD)
          </Text>
        </Pressable>

        <Pressable
          style={[userBannerStyles.actionButton, userBannerStyles.deviceAction]}
          onPress={() => navigateWithHaptic("/device-access")}
        >
          <Text style={userBannerStyles.deviceActionText}>
            📱 Device Access
          </Text>
        </Pressable>
      </View>

      <Pressable
        style={userBannerStyles.notesButton}
        onPress={() => navigateWithHaptic("/notes")}
      >
        <Text style={userBannerStyles.notesButtonText}>
          📝 Buka Halaman Notes
        </Text>
      </Pressable>

      {/* 3.3: Status Database Supabase & Jaringan */}
      <View
        style={[
          userBannerStyles.dbBanner,
          dataSource === "supabase"
            ? userBannerStyles.dbBannerOk
            : userBannerStyles.dbBannerWarn,
        ]}
      >
        <Text style={userBannerStyles.dbTitle}>
          {dataSource === "supabase"
            ? `🟢 Database Supabase Aktif (${kostumList.length} kostum)`
            : "🟡 Mode Fallback Lokal (Supabase belum aktif/offline)"}
        </Text>
        <Text style={userBannerStyles.dbMeta}>
          Jaringan: {networkInfo?.isConnected ? "Online" : "Offline"} (
          {networkInfo?.networkType ?? "UNKNOWN"})
          {dbNote ? ` · ${dbNote}` : ""}
        </Text>
      </View>

      {/* 3.4: "Chileorent" Title & Subtitle Text */}
      <Text style={kostumStyles.title}>Daftar Kostum Chileorent</Text>
      <Text style={kostumStyles.subtitle}>
        Marketplace Sewa & Solusi Alih Fungsi Kostum Cosplay
      </Text>

      {/* 3.5: Map Kostum Data */}
      {loading ? (
        <View style={{ paddingVertical: 32, alignItems: "center" }}>
          <ActivityIndicator size="large" color="#4f46e5" />
          <Text style={{ marginTop: 10, color: "#64748b", fontSize: 13 }}>
            Memuat katalog kostum dari Supabase...
          </Text>
        </View>
      ) : kostumList.length === 0 ? (
        <View style={kostumStyles.card}>
          <Text style={{ fontWeight: "700", fontSize: 16, marginBottom: 4 }}>
            Katalog Supabase Masih Kosong
          </Text>
          <Text style={{ color: "#64748b", fontSize: 13 }}>
            Buka Admin Page untuk menambahkan kostum baru atau melakukan Seed 6
            data awal ke Supabase.
          </Text>
        </View>
      ) : (
        kostumList.map((kostum) => (
          <KostumCard
            key={kostum.idKostum}
            kostum={kostum}
            onPress={() => openKostum(kostum.idKostum)}
          />
        ))
      )}
    </ScrollView>
  );
}

const userBannerStyles = StyleSheet.create({
  bannerCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#e0e7ff",
    shadowColor: "#4f46e5",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  leftSection: {
    flex: 1,
    marginRight: 8,
  },
  greetingLabel: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: "500",
  },
  callsignText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1e1b4b",
    marginTop: 1,
  },
  emailText: {
    fontSize: 11,
    color: "#94a3b8",
    marginTop: 2,
  },
  roleBadge: {
    backgroundColor: "#eef2ff",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#c7d2fe",
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4338ca",
    letterSpacing: 0.5,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  actionButton: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  adminAction: {
    backgroundColor: "#4f46e5",
  },
  adminActionText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  deviceAction: {
    backgroundColor: "#0f172a",
  },
  deviceActionText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  notesButton: {
    backgroundColor: "#eef2ff",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginBottom: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#c7d2fe",
  },
  notesButtonText: {
    color: "#4338ca",
    fontSize: 13,
    fontWeight: "700",
  },
  dbBanner: {
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1,
  },
  dbBannerOk: {
    backgroundColor: "#ecfdf5",
    borderColor: "#a7f3d0",
  },
  dbBannerWarn: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a",
  },
  dbTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
  },
  dbMeta: {
    fontSize: 11,
    color: "#475569",
    marginTop: 2,
  },
});

/* ======================== EXPLANATION ========================
[1]: Mengambil daftar kostum cosplay dari tabel `kostums` Supabase melalui fetchKostums()
dengan fallback otomatis ke @/constants apabila offline/belum di-seed, lalu merender KostumCard.
=================================================================*/
