/* =========================================================
 * Root Layout & Route Protection Guards
 * Modul 4 & 5: Route Protection Guards, Global Auth Provider,
 * serta Registrasi Halaman Admin & Expo Device Access
 * ========================================================= */

import React, { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import {
  View,
  ActivityIndicator,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { AuthProvider, useAuth } from "@/context";

function RootLayoutNav() {
  const { session, isLoading, signOut } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  // ROUTE PROTECTION GUARD (GATEKEEPER)
  useEffect(() => {
    if (isLoading) return;

    // Periksa apakah pengguna sedang berada di rute grup (auth)
    const inAuthGroup = (segments[0] as string) === "(auth)";

    if (!session && !inAuthGroup) {
      // Pengguna belum login mencoba membuka halaman terproteksi -> redirect ke login
      router.replace("/(auth)/login" as any);
    } else if (session && inAuthGroup) {
      // Pengguna sudah login mencoba membuka layar login/register -> redirect ke beranda
      router.replace("/");
    }
  }, [session, isLoading, segments, router]);

  // LOADING STATE SAAT MEMBACA HARDWARE VAULT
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
      "Apakah Anda yakin ingin keluar dari akun Chileorent?",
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

  // NAVIGATION STACK DENGAN ROUTE GUARDS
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
      {/* Layar Autentikasi (Sign In & Sign Up) */}
      <Stack.Screen
        name="(auth)/login"
        options={{
          headerShown: false,
        }}
      />

      {/* Layar Terproteksi: Katalog Utama */}
      <Stack.Screen
        name="index"
        options={{
          headerTitle: "Chileorent",
          headerRight: () => (
            <TouchableOpacity
              onPress={handleHeaderSignOut}
              style={styles.headerLogoutBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.headerLogoutText}>Keluar</Text>
            </TouchableOpacity>
          ),
        }}
      />

      {/* Layar Terproteksi: Detail Kostum */}
      <Stack.Screen
        name="kostum/[idKostum]"
        options={{
          headerTitle: "Detail Kostum",
        }}
      />

      {/* Layar Terproteksi: Admin Page (CRUD Kostum Supabase) */}
      <Stack.Screen
        name="admin"
        options={{
          headerTitle: "Admin Panel - CRUD Supabase",
        }}
      />

      {/* Layar Terproteksi: Studio Expo Device Access (Modul 5) */}
      <Stack.Screen
        name="device-access"
        options={{
          headerTitle: "Device Access (Modul 5)",
        }}
      />

      {/* Layar Terproteksi: Catatan */}
      <Stack.Screen
        name="notes"
        options={{
          headerTitle: "Catatan",
        }}
      />
    </Stack>
  );
}

// WRAPPER ROOT UTAMA DENGAN AUTH PROVIDER
export default function Layout() {
  return (
    <AuthProvider>
      <RootLayoutNav />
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
  headerLogoutBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#fee2e2",
  },
  headerLogoutText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#dc2626",
  },
});
