/* =========================================================
 * Portal Otentikasi Chileorent (Sign In & Sign Up)
 * Mengikuti E:\Programing Coding\Chileorent\login.html & register.html
 * Mendukung 2 Peran Session:
 * - "customer": Pengguna (Cosplayer / Pemilik Rental Lama)
 * - "admin": Administrator & Kurator Verifikasi Chileorent
 * Menggunakan Supabase Auth + Expo SecureStore
 * ========================================================= */

import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { supabase, testCloudBridge } from "@/lib/supabase";
import type { CloudBridgeResult } from "@/lib/supabase";
import { triggerHaptic } from "@/services";
import { authStyles } from "@/styles";

type AuthRole = "customer" | "admin";

export default function LoginScreen() {
  const [selectedRole, setSelectedRole] = useState<AuthRole>("customer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [callsign, setCallsign] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Kota Bandung");
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudBridgeResult | null>(
    null
  );

  useEffect(() => {
    testCloudBridge().then(setCloudStatus);
  }, []);

  const handleSelectRole = async (role: AuthRole) => {
    await triggerHaptic("light");
    setSelectedRole(role);
  };

  const handleAuth = async () => {
    const cleanEmail = email.trim();
    const cleanPassword = password.trim();
    const cleanCallsign = callsign.trim();

    if (!cleanEmail || !cleanPassword) {
      await triggerHaptic("warning");
      Alert.alert(
        "Form Belum Lengkap",
        "Silakan masukkan email dan kata sandi untuk melanjutkan."
      );
      return;
    }

    if (cleanPassword.length < 6) {
      await triggerHaptic("warning");
      Alert.alert(
        "Kata Sandi Terlalu Pendek",
        "Kata sandi minimal harus 6 karakter."
      );
      return;
    }

    if (isRegistering && !cleanCallsign) {
      await triggerHaptic("warning");
      Alert.alert(
        "Nama / Bisnis Diperlukan",
        "Silakan masukkan nama lengkap atau nama rental Anda."
      );
      return;
    }

    setLoading(true);
    try {
      if (isRegistering) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: cleanPassword,
          options: {
            data: {
              callsign: cleanCallsign,
              role: selectedRole,
              phone: phone.trim() || "0812-3456-7890",
              city: city.trim() || "Kota Bandung",
            },
          },
        });

        if (error) {
          await triggerHaptic("error");
          Alert.alert("Pendaftaran Gagal", error.message);
        } else if (data.session) {
          await triggerHaptic("success");
          const targetRoute = selectedRole === "admin" ? "/admin" : "/";
          router.replace(targetRoute as any);
        } else {
          await triggerHaptic("success");
          Alert.alert(
            "Pendaftaran Berhasil!",
            `Akun ${selectedRole === "admin" ? "Admin" : "Customer"} Anda telah terdaftar di Supabase. Silakan Masuk.`,
            [
              {
                text: "Masuk Sekarang",
                onPress: () => {
                  setIsRegistering(false);
                  setPassword("");
                },
              },
            ]
          );
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPassword,
        });

        if (error) {
          await triggerHaptic("error");
          Alert.alert("Gagal Masuk", error.message);
        } else {
          await triggerHaptic("success");
          const accountRole = String(
            data.user?.user_metadata?.role ?? "customer"
          ).toLowerCase();
          const targetRoute = accountRole === "admin" ? "/admin" : "/";
          router.replace(targetRoute as any);
        }
      }
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gangguan Koneksi Supabase",
        err?.message ||
          "Tidak dapat menjangkau server Supabase. Periksa internet & konfigurasi .env."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={authStyles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={authStyles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={authStyles.cardWrapper}>
            {/* HEADER BRANDING CHILEORENT */}
            <View style={authStyles.headerArea}>
              <View style={authStyles.brandBadge}>
                <Text style={authStyles.brandBadgeText}>
                  🔐 PORTAL OTENTIKASI CHILEORENT
                </Text>
              </View>
              <Text style={authStyles.headingTitle}>
                {isRegistering
                  ? "Daftar Akun Chileorent"
                  : "Masuk ke Akun Anda"}
              </Text>
              <Text style={authStyles.subtitle}>
                {isRegistering
                  ? "Pilih peran akun (Pengguna atau Admin) untuk mendapatkan akses dasbor yang sesuai."
                  : "Masuk dengan sesi Pengguna (Customer) atau Admin Pengelola melalui Supabase Auth."}
              </Text>
            </View>

            {/* CLOUD BRIDGE NOTICE JIKA .ENV BELUM AKTIF */}
            {cloudStatus && !cloudStatus.connected && (
              <View
                style={{
                  backgroundColor: "#fffbeb",
                  borderWidth: 1,
                  borderColor: "#fde68a",
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 14,
                }}
              >
                <Text
                  style={{ fontSize: 12, fontWeight: "700", color: "#92400e" }}
                >
                  ⚠️ Koneksi Supabase Belum Terjangkau
                </Text>
                <Text
                  style={{ fontSize: 11, color: "#78350f", marginTop: 2 }}
                >
                  {cloudStatus.message}
                </Text>
              </View>
            )}

            {/* FORM CARD */}
            <View style={authStyles.formCard}>
              {/* PILIH PERAN AKUN (SESUAI WEB login.html & register.html) */}
              <View style={authStyles.inputGroup}>
                <Text style={authStyles.inputLabel}>
                  {isRegistering
                    ? "PILIH PERAN AKUN ANDA"
                    : "PERAN SESI (PETUNJUK LOGIN)"}
                </Text>
                <View style={authStyles.roleSelectorRow}>
                  <TouchableOpacity
                    style={[
                      authStyles.roleChip,
                      selectedRole === "customer" && authStyles.roleChipActive,
                    ]}
                    onPress={() => handleSelectRole("customer")}
                    disabled={loading}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        authStyles.roleChipText,
                        selectedRole === "customer" &&
                          authStyles.roleChipTextActive,
                      ]}
                    >
                      🎭 Pengguna / Customer
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      authStyles.roleChip,
                      selectedRole === "admin" && authStyles.roleChipActive,
                    ]}
                    onPress={() => handleSelectRole("admin")}
                    disabled={loading}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        authStyles.roleChipText,
                        selectedRole === "admin" &&
                          authStyles.roleChipTextActive,
                      ]}
                    >
                      👑 Admin
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text
                  style={{
                    fontSize: 11,
                    color: selectedRole === "admin" ? "#4338ca" : "#64748b",
                    marginTop: 4,
                    lineHeight: 16,
                  }}
                >
                  {selectedRole === "admin"
                    ? "Akses Admin: Dashboard Pengelola, CRUD Database Kostum Supabase, Kurasi Grade A/B/C, & Pengawasan Escrow."
                    : "Akses Pengguna: Beranda, Katalog Sewa, Booking DP/Escrow, Form Alih Fungsi (Nego 0-8%), & Dashboard Customer."}
                </Text>
              </View>

              {/* FIELD TAMBAHAN SAAT REGISTER (SESUAI register.html) */}
              {isRegistering && (
                <>
                  <View style={authStyles.inputGroup}>
                    <Text style={authStyles.inputLabel}>
                      NAMA LENGKAP / NAMA RENTAL
                    </Text>
                    <TextInput
                      style={authStyles.textInput}
                      placeholder={
                        selectedRole === "admin"
                          ? "Contoh: Kurogane Hub Admin"
                          : "Contoh: Alisa Putri / Sakura Wardrobe"
                      }
                      placeholderTextColor="#94a3b8"
                      value={callsign}
                      onChangeText={setCallsign}
                      autoCapitalize="words"
                      editable={!loading}
                    />
                  </View>

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <View style={[authStyles.inputGroup, { flex: 1 }]}>
                      <Text style={authStyles.inputLabel}>NO. WHATSAPP</Text>
                      <TextInput
                        style={authStyles.textInput}
                        placeholder="081234567890"
                        placeholderTextColor="#94a3b8"
                        value={phone}
                        onChangeText={setPhone}
                        keyboardType="phone-pad"
                        editable={!loading}
                      />
                    </View>

                    <View style={[authStyles.inputGroup, { flex: 1 }]}>
                      <Text style={authStyles.inputLabel}>KOTA / DOMISILI</Text>
                      <TextInput
                        style={authStyles.textInput}
                        placeholder="Kota Bandung"
                        placeholderTextColor="#94a3b8"
                        value={city}
                        onChangeText={setCity}
                        editable={!loading}
                      />
                    </View>
                  </View>
                </>
              )}

              {/* INPUT EMAIL */}
              <View style={authStyles.inputGroup}>
                <Text style={authStyles.inputLabel}>ALAMAT EMAIL</Text>
                <TextInput
                  style={authStyles.textInput}
                  placeholder={
                    selectedRole === "admin"
                      ? "admin@chileorent.com"
                      : "alisa@cosplay.id"
                  }
                  placeholderTextColor="#94a3b8"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
              </View>

              {/* INPUT PASSWORD */}
              <View style={authStyles.inputGroup}>
                <Text style={authStyles.inputLabel}>KATA SANDI</Text>
                <TextInput
                  style={authStyles.textInput}
                  placeholder="Minimal 6 karakter"
                  placeholderTextColor="#94a3b8"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  editable={!loading}
                />
              </View>

              {/* TOMBOL AKSI UTAMA */}
              <TouchableOpacity
                style={[
                  authStyles.primaryBtn,
                  loading && authStyles.primaryBtnDisabled,
                ]}
                onPress={handleAuth}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={authStyles.primaryBtnText}>
                    {isRegistering
                      ? `Daftar sebagai ${selectedRole === "admin" ? "Admin" : "Customer"} →`
                      : "Masuk ke Dashboard Akun →"}
                  </Text>
                )}
              </TouchableOpacity>

              {/* SWITCH LOGIN <-> REGISTER */}
              <TouchableOpacity
                style={authStyles.switchModeBtn}
                onPress={() => {
                  setIsRegistering(!isRegistering);
                  setPassword("");
                }}
                disabled={loading}
                activeOpacity={0.7}
              >
                <Text style={authStyles.switchModeText}>
                  {isRegistering
                    ? "Sudah memiliki akun? Masuk Portal di sini"
                    : "Belum memiliki akun? Daftar Akun Baru →"}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={authStyles.footerSecurityText}>
              🔒 Sesi autentikasi Admin & Customer diamankan di Hardware Vault
              (Expo SecureStore + Supabase Auth).
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
