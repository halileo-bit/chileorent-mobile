/* =========================================================
 * Root Layout & Role-Aware Route Protection Guards
 * Mengikuti Web Chileorent:
 * - Belum Login (!session) -> diarahkan ke /(auth)/login
 * - Session Role "admin" -> diarahkan ke /admin (Admin Dashboard),
 *   tidak mengakses menu publik Customer
 * - Session Role "customer" -> diarahkan ke / (Beranda, Katalog,
 *   Detail Kostum, Alih Fungsi, Dashboard Customer) & diblokir dari /admin
 * ========================================================= */

import React, { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  AuthProvider,
  NotificationProvider,
  useAuth,
  useNotifications,
} from "@/context";
import { InAppNotificationBanner } from "@/components";

function RootLayoutNav() {
  const { session, isAdmin, isLoading, signOut } = useAuth();
  const { unreadRealtimeCount } = useNotifications();
  const segments = useSegments();
  const router = useRouter();

  // ROUTE & ROLE PROTECTION GATEKEEPER
  useEffect(() => {
    if (isLoading) return;

    const rootSeg = (segments[0] as string) || "";
    const inAuthGroup = rootSeg === "(auth)";
    const isAdminRoute = rootSeg === "admin";
    const isCustomerOnlyRoute =
      rootSeg === "" ||
      rootSeg === "index" ||
      rootSeg === "catalog" ||
      rootSeg === "alih-fungsi" ||
      rootSeg === "dashboard";

    if (!session && !inAuthGroup) {
      // Belum login -> wajib masuk Portal Otentikasi
      router.replace("/(auth)/login" as any);
    } else if (session && inAuthGroup) {
      // Sudah login -> arahkan sesuai peran session (Admin vs Customer)
      router.replace((isAdmin ? "/admin" : "/") as any);
    } else if (session && !isAdmin && isAdminRoute) {
      // Customer mencoba mengakses Admin Dashboard -> blokir & kembalikan ke Beranda
      router.replace("/");
    } else if (session && isAdmin && isCustomerOnlyRoute) {
      // Sesuai Web Chileorent: Admin fokus di Admin Portal
      router.replace("/admin" as any);
    }
  }, [session, isAdmin, isLoading, segments, router]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4f46e5" />
        <Text style={styles.loadingText}>Memuat sesi aman...</Text>
      </View>
    );
  }

  const handleHeaderSignOut = () => {
    Alert.alert(
      "Konfirmasi Keluar",
      "Apakah Anda yakin ingin keluar dari sesi Chileorent?",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Keluar",
          style: "destructive",
          onPress: async () => {
            await signOut();
          },
        },
      ]
    );
  };

  const renderHeaderRight = () => (
    <View style={styles.headerRightRow}>
      <TouchableOpacity
        onPress={() => router.push("/notifications" as any)}
        style={[
          styles.headerNotifBtn,
          isAdmin && styles.headerNotifBtnAdmin,
        ]}
        activeOpacity={0.7}
      >
        <Text style={styles.headerNotifText}>🔔</Text>
        {unreadRealtimeCount > 0 ? (
          <View style={styles.notifBadge}>
            <Text style={styles.notifBadgeText}>
              {unreadRealtimeCount > 9 ? "9+" : unreadRealtimeCount}
            </Text>
          </View>
        ) : null}
      </TouchableOpacity>
      <View
        style={[
          styles.rolePill,
          isAdmin ? styles.rolePillAdmin : styles.rolePillCustomer,
        ]}
      >
        <Text
          style={[
            styles.rolePillText,
            isAdmin ? styles.roleTextAdmin : styles.roleTextCustomer,
          ]}
        >
          {isAdmin ? "Admin" : "Customer"}
        </Text>
      </View>
      <TouchableOpacity
        onPress={handleHeaderSignOut}
        style={styles.headerLogoutBtn}
        activeOpacity={0.7}
      >
        <Text style={styles.headerLogoutText}>Keluar</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <Stack
      screenOptions={{
        headerTitle: "Chileorent",
        headerBackTitle: "Kembali",
        headerTintColor: "#4f46e5",
        headerTitleStyle: {
          fontWeight: "bold",
        },
      }}
    >
      {/* Portal Login & Register */}
      <Stack.Screen
        name="(auth)/login"
        options={{ headerShown: false }}
      />

      {/* Layar Pengguna / Customer (Sesuai Web Chileorent) */}
      <Stack.Screen
        name="index"
        options={{
          headerTitle: "Chileorent",
          headerRight: renderHeaderRight,
        }}
      />
      <Stack.Screen
        name="catalog"
        options={{
          headerTitle: "Katalog Sewa",
          headerRight: renderHeaderRight,
        }}
      />
      <Stack.Screen
        name="kostum/[idKostum]"
        options={{
          headerTitle: "Detail Kostum",
        }}
      />
      <Stack.Screen
        name="alih-fungsi"
        options={{
          headerTitle: "Alih Fungsi Kostum",
        }}
      />
      <Stack.Screen
        name="dashboard"
        options={{
          headerTitle: "Dashboard Saya",
          headerRight: renderHeaderRight,
        }}
      />

      {/* Layar Khusus Admin (Role Guarded) */}
      <Stack.Screen
        name="admin"
        options={{
          headerTitle: "Chileorent Admin",
          headerStyle: { backgroundColor: "#0f172a" },
          headerTintColor: "#ffffff",
          headerRight: renderHeaderRight,
        }}
      />

      {/* Layar Verifikasi Perangkat & Pusat Notifikasi */}
      <Stack.Screen
        name="device-access"
        options={{
          headerTitle: "Verifikasi QC & COD",
        }}
      />

      <Stack.Screen
        name="notifications"
        options={{
          headerTitle: "Notifikasi",
        }}
      />
    </Stack>
  );
}

export default function Layout() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <RootLayoutNav />
        <InAppNotificationBanner />
      </NotificationProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#ffffff",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500",
  },
  headerRightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerNotifBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
  },
  headerNotifBtnAdmin: {
    backgroundColor: "rgba(255, 255, 255, 0.14)",
  },
  headerNotifText: {
    fontSize: 13,
  },
  notifBadge: {
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: "#ef4444",
    alignItems: "center",
    justifyContent: "center",
  },
  notifBadgeText: {
    color: "#ffffff",
    fontSize: 9,
    fontWeight: "800",
  },
  rolePill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  rolePillAdmin: {
    backgroundColor: "rgba(245, 158, 11, 0.2)",
  },
  rolePillCustomer: {
    backgroundColor: "#eef2ff",
  },
  rolePillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  roleTextAdmin: {
    color: "#fcd34d",
  },
  roleTextCustomer: {
    color: "#4338ca",
  },
  headerLogoutBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "#fee2e2",
  },
  headerLogoutText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#dc2626",
  },
});
