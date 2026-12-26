/* =========================================================
 * Portal Otentikasi Chileorent (Sign In & Sign Up)
 * Selaras E:\Programing Coding\Chileorent\login.html & register.html
 * ========================================================= */

import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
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
        "Silakan masukkan email dan kata sandi."
      );
      return;
    }

    if (cleanPassword.length < 6) {
      await triggerHaptic("warning");
      Alert.alert(
        "Kata Sandi Terlalu Pendek",
        "Kata sandi minimal 6 karakter."
      );
      return;
    }

    if (isRegistering && !cleanCallsign) {
      await triggerHaptic("warning");
      Alert.alert(
        "Nama Diperlukan",
        "Masukkan nama lengkap atau nama rental Anda."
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
            `Akun ${selectedRole === "admin" ? "Admin" : "Customer"} terdaftar. Silakan masuk.`,
            [
              {
                text: "Masuk",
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
        "Gangguan Koneksi",
        err?.message ||
          "Tidak dapat menghubungi server Supabase. Periksa internet Anda."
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
            {/* BRAND HEADER */}
            <View style={authStyles.headerArea}>
              <Text style={authStyles.headingTitle}>Chileorent</Text>
              <Text style={authStyles.subtitle}>
                Marketplace Sewa &amp; Alih Fungsi Kostum Cosplay
              </Text>
            </View>

            {/* FORM CARD */}
            <View style={authStyles.formCard}>
              {/* TAB MASUK / DAFTAR */}
              <View
                style={{
                  flexDirection: "row",
                  backgroundColor: "#f1f5f9",
                  borderRadius: 10,
                  padding: 4,
                  gap: 4,
                }}
              >
                <Pressable
                  style={{
                    flex: 1,
                    paddingVertical: 9,
                    borderRadius: 8,
                    alignItems: "center",
                    backgroundColor: !isRegistering ? "#ffffff" : "transparent",
                  }}
                  onPress={() => {
                    triggerHaptic("light");
                    setIsRegistering(false);
                    setPassword("");
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "700",
                      color: !isRegistering ? "#4338ca" : "#64748b",
                    }}
                  >
                    Masuk
                  </Text>
                </Pressable>
                <Pressable
                  style={{
                    flex: 1,
                    paddingVertical: 9,
                    borderRadius: 8,
                    alignItems: "center",
                    backgroundColor: isRegistering ? "#ffffff" : "transparent",
                  }}
                  onPress={() => {
                    triggerHaptic("light");
                    setIsRegistering(true);
                    setPassword("");
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "700",
                      color: isRegistering ? "#4338ca" : "#64748b",
                    }}
                  >
                    Daftar Akun
                  </Text>
                </Pressable>
              </View>

              {/* FIELD PERAN & IDENTITAS KHUSUS SAAT DAFTAR AKUN */}
              {isRegistering && (
                <>
                  <View style={authStyles.inputGroup}>
                    <Text style={authStyles.inputLabel}>PERAN AKUN</Text>
                    <View style={authStyles.roleSelectorRow}>
                      <TouchableOpacity
                        style={[
                          authStyles.roleChip,
                          selectedRole === "customer" &&
                            authStyles.roleChipActive,
                        ]}
                        onPress={() => handleSelectRole("customer")}
                        disabled={loading}
                        activeOpacity={0.75}
                      >
                        <Text style={{ fontSize: 14 }}>🎭</Text>
                        <Text
                          style={[
                            authStyles.roleChipText,
                            selectedRole === "customer" &&
                              authStyles.roleChipTextActive,
                          ]}
                        >
                          Customer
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
                        <Text style={{ fontSize: 14 }}>👑</Text>
                        <Text
                          style={[
                            authStyles.roleChipText,
                            selectedRole === "admin" &&
                              authStyles.roleChipTextActive,
                          ]}
                        >
                          Admin
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={authStyles.inputGroup}>
                    <Text style={authStyles.inputLabel}>
                      NAMA LENGKAP / RENTAL
                    </Text>
                    <TextInput
                      style={authStyles.textInput}
                      placeholder={
                        selectedRole === "admin"
                          ? "Kurogane Hub Admin"
                          : "Alisa Putri"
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
                      <Text style={authStyles.inputLabel}>WHATSAPP</Text>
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
                      <Text style={authStyles.inputLabel}>KOTA</Text>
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
                <Text style={authStyles.inputLabel}>EMAIL</Text>
                <TextInput
                  style={authStyles.textInput}
                  placeholder={
                    isRegistering && selectedRole === "admin"
                      ? "admin@chileorent.com"
                      : "nama@email.com"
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
                    {isRegistering ? "Daftar Sekarang" : "Masuk"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
