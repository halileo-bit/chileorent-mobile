/* =========================================================
 * Supabase Auth Flow (Sign Up, Sign In, Sign Out, Loading States)
 * Modul 4: Autentikasi Pengguna & Penanganan State Loading
 * 
 * 1. Sign Up (supabase.auth.signUp): Pendaftaran user baru dengan
 *    user metadata (callsign/nama dan role).
 * 2. Sign In (supabase.auth.signInWithPassword): Login dengan email dan password.
 * 3. Loading States: Pengelolaan status proses (loading spinner, disabled button).
 * 4. Error Handling: Menampilkan pesan kesalahan yang informatif saat gagal.
 * ========================================================= */

import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { authStyles } from "@/styles";

export default function LoginScreen() {
  // STATE MANAGEMENT
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [callsign, setCallsign] = useState("");
  const [selectedRole, setSelectedRole] = useState<"penyewa" | "pemilik" | "admin">("penyewa");
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);

  // CORE SUPABASE AUTH HANDLER
  const handleAuth = async () => {
    const cleanEmail = email.trim();
    const cleanPassword = password.trim();
    const cleanCallsign = callsign.trim();

    // 1. Validasi Input
    if (!cleanEmail || !cleanPassword) {
      Alert.alert(
        "Form Belum Lengkap",
        "Silakan masukkan email dan password untuk melanjutkan."
      );
      return;
    }

    if (cleanPassword.length < 6) {
      Alert.alert(
        "Password Kurang Aman",
        "Password harus memiliki minimal 6 karakter."
      );
      return;
    }

    if (isRegistering && !cleanCallsign) {
      Alert.alert(
        "Nama / Callsign Diperlukan",
        "Silakan masukkan nama lengkap atau callsign cosplayer Anda."
      );
      return;
    }

    // 2. Set Loading State: Aktifkan indikator loading
    setLoading(true);

    try {
      if (isRegistering) {
        // =====================================================
        // FLOW 1: SIGN UP (PENDAFTARAN AKUN DENGAN METADATA)
        // =====================================================
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: cleanPassword,
          options: {
            data: {
              callsign: cleanCallsign,
              role: selectedRole,
            },
          },
        });

        if (error) {
          Alert.alert("Pendaftaran Gagal", error.message);
        } else {
          Alert.alert(
            "Pendaftaran Berhasil!",
            "Akun Anda telah terdaftar di Chileorent. Silakan Masuk untuk melanjutkan ke katalog kostum.",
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
        // =====================================================
        // FLOW 2: SIGN IN (MASUK DENGAN EMAIL & PASSWORD)
        // =====================================================
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPassword,
        });

        if (error) {
          Alert.alert("Gagal Masuk", error.message);
        } else {
          // Navigasi ke Halaman Utama Chileorent
          router.replace("/");
        }
      }
    } catch (err: any) {
      Alert.alert(
        "Gangguan Sistem",
        err?.message || "Tidak dapat terhubung ke server autentikasi."
      );
    } finally {
      // 3. Reset Loading State: Nonaktifkan indikator loading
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
                  🎭 CHILEORENT AUTHENTICATION
                </Text>
              </View>
              <Text style={authStyles.headingTitle}>
                {isRegistering ? "Daftar Akun Baru" : "Masuk ke Chileorent"}
              </Text>
              <Text style={authStyles.subtitle}>
                {isRegistering
                  ? "Bergabunglah untuk menyewa atau mengalihfungsikan kostum cosplay favoritmu."
                  : "Akses katalog lengkap, riwayat sewa, dan ulasan terverifikasi."}
              </Text>
            </View>

            {/* FORM CARD */}
            <View style={authStyles.formCard}>
              {/* INPUT NAMA / CALLSIGN (HANYA MUNCUL SAAT REGISTER) */}
              {isRegistering && (
                <>
                  <View style={authStyles.inputGroup}>
                    <Text style={authStyles.inputLabel}>NAMA / CALLSIGN</Text>
                    <TextInput
                      style={authStyles.textInput}
                      placeholder="Contoh: KeqingLover, Ren, Budi"
                      placeholderTextColor="#94a3b8"
                      value={callsign}
                      onChangeText={setCallsign}
                      autoCapitalize="words"
                      editable={!loading}
                    />
                  </View>

                  {/* SELECTOR ROLE PENGGUNA */}
                  <View style={authStyles.inputGroup}>
                    <Text style={authStyles.inputLabel}>TIPE PENGGUNA</Text>
                    <View style={authStyles.roleSelectorRow}>
                      <TouchableOpacity
                        style={[
                          authStyles.roleChip,
                          selectedRole === "penyewa" && authStyles.roleChipActive,
                        ]}
                        onPress={() => setSelectedRole("penyewa")}
                        disabled={loading}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            authStyles.roleChipText,
                            selectedRole === "penyewa" &&
                              authStyles.roleChipTextActive,
                          ]}
                        >
                          👤 Penyewa
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          authStyles.roleChip,
                          selectedRole === "pemilik" && authStyles.roleChipActive,
                        ]}
                        onPress={() => setSelectedRole("pemilik")}
                        disabled={loading}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            authStyles.roleChipText,
                            selectedRole === "pemilik" &&
                              authStyles.roleChipTextActive,
                          ]}
                        >
                          🏪 Pemilik
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          authStyles.roleChip,
                          selectedRole === "admin" && authStyles.roleChipActive,
                        ]}
                        onPress={() => setSelectedRole("admin")}
                        disabled={loading}
                        activeOpacity={0.7}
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
                  </View>
                </>
              )}

              {/* INPUT EMAIL */}
              <View style={authStyles.inputGroup}>
                <Text style={authStyles.inputLabel}>EMAIL PENGGUNA</Text>
                <TextInput
                  style={authStyles.textInput}
                  placeholder="nama@email.com"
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

              {/* TOMBOL AKSI UTAMA DENGAN LOADING STATE */}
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
                      ? "Daftar Akun Sekarang"
                      : "Masuk ke Katalog"}
                  </Text>
                )}
              </TouchableOpacity>

              {/* TOGGLE ANTARA MASUK DAN DAFTAR */}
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
                    ? "Sudah punya akun? Masuk di sini"
                    : "Belum punya akun? Daftar sekarang"}
                </Text>
              </TouchableOpacity>
            </View>

            {/* FOOTER INFORMASI KEAMANAN TOKEN */}
            <Text style={authStyles.footerSecurityText}>
              🔒 Sesi login diamankan dengan enkripsi hardware (Hardware Vault) melalui Supabase Auth & SecureStore.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
