/* =================== TABLE OF CONTENT ================= 
1.1: Import Section
1.2: Default Function
  2.1: Function to Open Kostum Detail Page
  2.2: Main Render
    3.1: Authenticated User Banner (Modul 4: AuthContext)
    3.2: "Chileorent" Title & Subtitle Text
    3.3: Map Kostum Data
========================================================= */

// 1.1: Import Section
import { ScrollView, Text, View, StyleSheet } from "react-native";
import type { RelativePathString } from "expo-router";
import { router } from "expo-router";
import { KostumCard } from "@/components";
import { kostums } from "@/constants";
import { kostumStyles } from "@/styles";
import { useAuth } from "@/context";

// 1.2: Default Function
export default function Index() {
  const { user } = useAuth();

  // 2.1: Function to Open Kostum Detail Page
  function openKostum(idKostum: number) {
    router.push(`/kostum/${idKostum}` as RelativePathString);
  }

  const callsign =
    user?.user_metadata?.callsign ||
    user?.email?.split("@")[0] ||
    "Cosplayer";
  const userRole = user?.user_metadata?.role || "Penyewa";

  // 2.2: Main Render
  return (
    <ScrollView contentContainerStyle={kostumStyles.container}>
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
            <Text style={userBannerStyles.roleBadgeText}>
              {userRole === "pemilik" ? "🏪 PEMILIK" : "👤 PENYEWA"}
            </Text>
          </View>
        </View>
      )}

      {/* 3.2: "Chileorent" Title & Subtitle Text */}
      <Text style={kostumStyles.title}>Daftar Kostum Chileorent</Text>
      <Text style={kostumStyles.subtitle}>
        Marketplace Sewa & Solusi Alih Fungsi Kostum Cosplay
      </Text>

      {/* 3.3: Map Kostum Data */}
      {kostums.map(
        (kostum) => (
          <KostumCard
            key={kostum.idKostum}
            kostum={kostum}
            onPress={() => openKostum(kostum.idKostum)}
          />
        ) // [1]
      )}
    </ScrollView>
  );
}

const userBannerStyles = StyleSheet.create({
  bannerCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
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
});

/* ======================== EXPLANATION ========================
[1]: Mengambil data kostum cosplay dari @/constants dan menampilkannya satu per satu
dengan map() menggunakan KostumCard, serta mengirimkan prop onPress untuk membuka halaman detail /kostum/[idKostum].
=================================================================*/
