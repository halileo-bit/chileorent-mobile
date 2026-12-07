/* =========================================================
 * Halaman Expo Device Access Hub (Modul 5)
 * Memenuhi Rubrik Penilaian Modul 5:
 * 1. Library Expo Device Access dari Modul 5:
 *    - expo-camera (CameraView, useCameraPermissions, takePictureAsync)
 *    - expo-location (requestForegroundPermissionsAsync, getCurrentPositionAsync)
 *    - expo-document-picker (getDocumentAsync)
 * 2. Library Expo Device Access Lainnya (di luar 3 library di atas):
 *    - expo-haptics (impactAsync, notificationAsync)
 *    - expo-clipboard (setStringAsync, getStringAsync)
 *    - expo-device (brand, modelName, osName, osVersion, isDevice)
 *    - expo-network (getNetworkStateAsync)
 * ========================================================= */

import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { CameraType, CameraView, useCameraPermissions } from "expo-camera";
import {
  copyTextWithFeedback,
  fetchCurrentPickupLocation,
  getDeviceHardwareProfile,
  getDeviceNetworkStatus,
  pickCuratedDocument,
  readClipboardText,
  triggerHaptic,
} from "@/services";
import type {
  DeviceHardwareProfile,
  NetworkStatusInfo,
  PickedDocumentInfo,
  PickupLocationInfo,
} from "@/services";
import { deviceAccessStyles } from "@/styles";

type DeviceTab = "camera" | "location" | "document" | "hardware";

export default function DeviceAccessScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab: DeviceTab =
    params.tab === "location" ||
    params.tab === "document" ||
    params.tab === "hardware"
      ? params.tab
      : "camera";

  const [selectedTab, setSelectedTab] = useState<DeviceTab | null>(null);
  const activeTab: DeviceTab = selectedTab ?? initialTab;

  // --- STATE 1: EXPO-CAMERA ---
  const cameraRef = useRef<CameraView | null>(null);
  const [facing, setFacing] = useState<CameraType>("back");
  const [permission, requestPermission] = useCameraPermissions();
  const [capturedPhotoUri, setCapturedPhotoUri] = useState<string | null>(null);
  const [takingPhoto, setTakingPhoto] = useState(false);

  // --- STATE 2: EXPO-LOCATION ---
  const [locationInfo, setLocationInfo] = useState<PickupLocationInfo | null>(
    null
  );
  const [loadingLocation, setLoadingLocation] = useState(false);

  // --- STATE 3: EXPO-DOCUMENT-PICKER ---
  const [pickedDoc, setPickedDoc] = useState<PickedDocumentInfo | null>(null);

  // --- STATE 4: EXPO-DEVICE, EXPO-NETWORK, EXPO-CLIPBOARD, EXPO-HAPTICS ---
  const [hardwareProfile] = useState<DeviceHardwareProfile>(() =>
    getDeviceHardwareProfile()
  );
  const [networkStatus, setNetworkStatus] = useState<NetworkStatusInfo | null>(
    null
  );
  const [clipboardSample, setClipboardSample] = useState(
    "CHILEORENT-QC-2026"
  );
  const [clipboardReadResult, setClipboardReadResult] = useState<string>("");

  useEffect(() => {
    getDeviceNetworkStatus().then(setNetworkStatus);
  }, []);

  const switchTab = async (tab: DeviceTab) => {
    await triggerHaptic("light");
    setSelectedTab(tab);
  };

  // HANDLER 1: EXPO-CAMERA
  const handleToggleFacing = async () => {
    await triggerHaptic("light");
    setFacing((prev) => (prev === "back" ? "front" : "back"));
  };

  const handleCapturePhoto = async () => {
    if (!cameraRef.current) return;
    setTakingPhoto(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.7,
      });
      if (photo?.uri) {
        setCapturedPhotoUri(photo.uri);
        await triggerHaptic("success");
        Alert.alert(
          "Foto QC Tersimpan",
          "Foto kondisi fisik kostum berhasil diambil."
        );
      }
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gagal Mengambil Foto",
        err?.message || "Perangkat kamera tidak merespons."
      );
    } finally {
      setTakingPhoto(false);
    }
  };

  // HANDLER 2: EXPO-LOCATION
  const handleGetLocation = async () => {
    setLoadingLocation(true);
    try {
      const info = await fetchCurrentPickupLocation();
      setLocationInfo(info);
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gagal Mengambil Lokasi",
        err?.message || "Pastikan GPS dan izin lokasi aktif."
      );
    } finally {
      setLoadingLocation(false);
    }
  };

  // HANDLER 3: EXPO-DOCUMENT-PICKER
  const handlePickDocument = async () => {
    try {
      const doc = await pickCuratedDocument();
      if (doc) {
        setPickedDoc(doc);
      }
    } catch (err: any) {
      await triggerHaptic("error");
      Alert.alert(
        "Gagal Memilih Dokumen",
        err?.message || "Tidak dapat membuka pemilih dokumen."
      );
    }
  };

  // HANDLER 4: EXPO-NETWORK & EXPO-CLIPBOARD
  const handleRefreshNetwork = async () => {
    await triggerHaptic("light");
    const status = await getDeviceNetworkStatus();
    setNetworkStatus(status);
  };

  const handleCopyText = async (text: string, title: string) => {
    const ok = await copyTextWithFeedback(text);
    Alert.alert(
      ok ? "Disalin ke Clipboard" : "Gagal Menyalin",
      ok ? `${title} berhasil disalin:\n${text}` : "Clipboard tidak tersedia."
    );
  };

  const handleReadClipboard = async () => {
    await triggerHaptic("light");
    const content = await readClipboardText();
    setClipboardReadResult(content || "(Clipboard kosong)");
  };

  return (
    <SafeAreaView style={deviceAccessStyles.safeArea} edges={["bottom"]}>
      <ScrollView contentContainerStyle={deviceAccessStyles.scrollContent}>
        {/* HEADER */}
        <View style={deviceAccessStyles.headerCard}>
          <Text style={deviceAccessStyles.headerBadge}>
            MODUL 5 · NATIVE DEVICE ACCESS
          </Text>
          <Text style={deviceAccessStyles.headerTitle}>
            Studio Verifikasi & Perangkat Chileorent
          </Text>
          <Text style={deviceAccessStyles.headerSubtitle}>
            Integrasi Camera, Location, Document Picker (Modul 5) serta Haptics,
            Clipboard, Device Info, dan Network Status.
          </Text>
        </View>

        {/* TABS */}
        <View style={deviceAccessStyles.tabRow}>
          {[
            { id: "camera" as DeviceTab, label: "📷 Camera QC" },
            { id: "location" as DeviceTab, label: "📍 Location COD" },
            { id: "document" as DeviceTab, label: "📄 Document" },
            { id: "hardware" as DeviceTab, label: "🛠️ Device & Tools" },
          ].map((tab) => (
            <Pressable
              key={tab.id}
              style={[
                deviceAccessStyles.tabButton,
                activeTab === tab.id && deviceAccessStyles.tabButtonActive,
              ]}
              onPress={() => switchTab(tab.id)}
            >
              <Text
                style={[
                  deviceAccessStyles.tabText,
                  activeTab === tab.id && deviceAccessStyles.tabTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* TAB 1: EXPO-CAMERA */}
        {activeTab === "camera" && (
          <View style={deviceAccessStyles.card}>
            <View
              style={[
                deviceAccessStyles.badgePill,
                { backgroundColor: "#eef2ff" },
              ]}
            >
              <Text
                style={[
                  deviceAccessStyles.badgePillText,
                  { color: "#4338ca" },
                ]}
              >
                expo-camera
              </Text>
            </View>
            <Text style={deviceAccessStyles.cardTitle}>
              Kamera Inspeksi Fisik Kostum (QC)
            </Text>
            <Text style={deviceAccessStyles.cardDesc}>
              Ambil foto bukti kondisi fisik kostum (jahitan, wig, aksesoris)
              sebelum pengiriman atau saat kurasi alih fungsi.
            </Text>

            {!permission ? (
              <ActivityIndicator size="small" color="#4f46e5" />
            ) : !permission.granted ? (
              <View style={deviceAccessStyles.resultBox}>
                <Text style={deviceAccessStyles.cardDesc}>
                  Aplikasi memerlukan izin kamera untuk mengambil foto bukti QC
                  kostum.
                </Text>
                <Pressable
                  style={deviceAccessStyles.primaryBtn}
                  onPress={requestPermission}
                >
                  <Text style={deviceAccessStyles.primaryBtnText}>
                    Izinkan Akses Kamera
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={deviceAccessStyles.cameraBox}>
                  <CameraView
                    ref={cameraRef}
                    style={deviceAccessStyles.cameraPreview}
                    facing={facing}
                  />
                </View>

                <View style={deviceAccessStyles.btnRow}>
                  <Pressable
                    style={deviceAccessStyles.secondaryBtn}
                    onPress={handleToggleFacing}
                  >
                    <Text style={deviceAccessStyles.secondaryBtnText}>
                      🔄 Flip ({facing === "back" ? "Belakang" : "Depan"})
                    </Text>
                  </Pressable>

                  <Pressable
                    style={deviceAccessStyles.primaryBtn}
                    onPress={handleCapturePhoto}
                    disabled={takingPhoto}
                  >
                    <Text style={deviceAccessStyles.primaryBtnText}>
                      {takingPhoto ? "Memproses..." : "📸 Ambil Foto QC"}
                    </Text>
                  </Pressable>
                </View>
              </>
            )}

            {capturedPhotoUri && (
              <View style={deviceAccessStyles.resultBox}>
                <Text style={deviceAccessStyles.resultLabel}>
                  HASIL FOTO INSPEKSI QC
                </Text>
                <Image
                  source={{ uri: capturedPhotoUri }}
                  style={deviceAccessStyles.capturedImage}
                  resizeMode="cover"
                />
                <Text style={deviceAccessStyles.resultLabel}>URI FOTO</Text>
                <Text style={deviceAccessStyles.resultValue} numberOfLines={2}>
                  {capturedPhotoUri}
                </Text>
                <Pressable
                  style={[deviceAccessStyles.secondaryBtn, { marginTop: 10 }]}
                  onPress={() =>
                    handleCopyText(capturedPhotoUri, "URI Foto QC")
                  }
                >
                  <Text style={deviceAccessStyles.secondaryBtnText}>
                    📋 Salin URI Foto ke Clipboard
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {/* TAB 2: EXPO-LOCATION */}
        {activeTab === "location" && (
          <View style={deviceAccessStyles.card}>
            <View
              style={[
                deviceAccessStyles.badgePill,
                { backgroundColor: "#ecfdf5" },
              ]}
            >
              <Text
                style={[
                  deviceAccessStyles.badgePillText,
                  { color: "#047857" },
                ]}
              >
                expo-location
              </Text>
            </View>
            <Text style={deviceAccessStyles.cardTitle}>
              GPS Titik COD & Pickup Rental
            </Text>
            <Text style={deviceAccessStyles.cardDesc}>
              Ambil koordinat GPS akurat untuk menandai lokasi serah-terima
              kostum antara pemilik rental dan penyewa.
            </Text>

            <Pressable
              style={deviceAccessStyles.primaryBtn}
              onPress={handleGetLocation}
              disabled={loadingLocation}
            >
              {loadingLocation ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={deviceAccessStyles.primaryBtnText}>
                  📍 Ambil Koordinat GPS Sekarang
                </Text>
              )}
            </Pressable>

            {locationInfo && (
              <View style={deviceAccessStyles.resultBox}>
                <Text style={deviceAccessStyles.resultLabel}>
                  RINGKASAN LOKASI PICKUP
                </Text>
                <Text style={deviceAccessStyles.resultValue}>
                  {locationInfo.formattedLabel}
                </Text>

                <Text style={deviceAccessStyles.resultLabel}>LATITUDE</Text>
                <Text style={deviceAccessStyles.resultValue}>
                  {locationInfo.latitude}
                </Text>

                <Text style={deviceAccessStyles.resultLabel}>LONGITUDE</Text>
                <Text style={deviceAccessStyles.resultValue}>
                  {locationInfo.longitude}
                </Text>

                <Text style={deviceAccessStyles.resultLabel}>AKURASI</Text>
                <Text style={deviceAccessStyles.resultValue}>
                  {locationInfo.accuracy
                    ? `${Math.round(locationInfo.accuracy)} meter`
                    : "Tidak diketahui"}
                </Text>

                <Pressable
                  style={[deviceAccessStyles.secondaryBtn, { marginTop: 12 }]}
                  onPress={() =>
                    handleCopyText(
                      locationInfo.formattedLabel,
                      "Koordinat GPS Pickup"
                    )
                  }
                >
                  <Text style={deviceAccessStyles.secondaryBtnText}>
                    📋 Salin Koordinat (Clipboard)
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {/* TAB 3: EXPO-DOCUMENT-PICKER */}
        {activeTab === "document" && (
          <View style={deviceAccessStyles.card}>
            <View
              style={[
                deviceAccessStyles.badgePill,
                { backgroundColor: "#fef3c7" },
              ]}
            >
              <Text
                style={[
                  deviceAccessStyles.badgePillText,
                  { color: "#b45309" },
                ]}
              >
                expo-document-picker
              </Text>
            </View>
            <Text style={deviceAccessStyles.cardTitle}>
              Pemilih Dokumen KYC & Nota Kurasi
            </Text>
            <Text style={deviceAccessStyles.cardDesc}>
              Pilih berkas PDF, kontrak alih fungsi, atau bukti pembelian kostum
              dari penyimpanan perangkat.
            </Text>

            <Pressable
              style={deviceAccessStyles.primaryBtn}
              onPress={handlePickDocument}
            >
              <Text style={deviceAccessStyles.primaryBtnText}>
                📄 Pilih Dokumen dari Perangkat
              </Text>
            </Pressable>

            {pickedDoc && (
              <View style={deviceAccessStyles.resultBox}>
                <Text style={deviceAccessStyles.resultLabel}>NAMA FILE</Text>
                <Text style={deviceAccessStyles.resultValue}>
                  {pickedDoc.name}
                </Text>

                <Text style={deviceAccessStyles.resultLabel}>UKURAN</Text>
                <Text style={deviceAccessStyles.resultValue}>
                  {pickedDoc.size !== null
                    ? `${pickedDoc.size.toLocaleString("id-ID")} bytes`
                    : "Tidak diketahui"}
                </Text>

                <Text style={deviceAccessStyles.resultLabel}>MIME TYPE</Text>
                <Text style={deviceAccessStyles.resultValue}>
                  {pickedDoc.mimeType}
                </Text>

                <Text style={deviceAccessStyles.resultLabel}>URI BERKAS</Text>
                <Text style={deviceAccessStyles.resultValue} numberOfLines={2}>
                  {pickedDoc.uri}
                </Text>

                <Pressable
                  style={[deviceAccessStyles.secondaryBtn, { marginTop: 12 }]}
                  onPress={() =>
                    handleCopyText(
                      `${pickedDoc.name} (${pickedDoc.mimeType})`,
                      "Info Dokumen"
                    )
                  }
                >
                  <Text style={deviceAccessStyles.secondaryBtnText}>
                    📋 Salin Metadata Dokumen
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {/* TAB 4: DEVICE ACCESS TAMBAHAN (HAPTICS, CLIPBOARD, DEVICE, NETWORK) */}
        {activeTab === "hardware" && (
          <>
            {/* EXPO-DEVICE */}
            <View style={deviceAccessStyles.card}>
              <View
                style={[
                  deviceAccessStyles.badgePill,
                  { backgroundColor: "#e0e7ff" },
                ]}
              >
                <Text
                  style={[
                    deviceAccessStyles.badgePillText,
                    { color: "#4338ca" },
                  ]}
                >
                  expo-device (Non-Excluded)
                </Text>
              </View>
              <Text style={deviceAccessStyles.cardTitle}>
                Audit Hardware Perangkat Verifikator
              </Text>
              <Text style={deviceAccessStyles.cardDesc}>
                Membaca spesifikasi perangkat secara langsung untuk log keamanan
                admin & kurator Chileorent.
              </Text>

              <View style={deviceAccessStyles.infoGrid}>
                <View style={deviceAccessStyles.infoRow}>
                  <Text style={deviceAccessStyles.infoKey}>Brand</Text>
                  <Text style={deviceAccessStyles.infoVal}>
                    {hardwareProfile.brand}
                  </Text>
                </View>
                <View style={deviceAccessStyles.infoRow}>
                  <Text style={deviceAccessStyles.infoKey}>Model</Text>
                  <Text style={deviceAccessStyles.infoVal}>
                    {hardwareProfile.modelName}
                  </Text>
                </View>
                <View style={deviceAccessStyles.infoRow}>
                  <Text style={deviceAccessStyles.infoKey}>Sistem Operasi</Text>
                  <Text style={deviceAccessStyles.infoVal}>
                    {hardwareProfile.osName} {hardwareProfile.osVersion}
                  </Text>
                </View>
                <View style={deviceAccessStyles.infoRow}>
                  <Text style={deviceAccessStyles.infoKey}>Tipe Perangkat</Text>
                  <Text style={deviceAccessStyles.infoVal}>
                    {hardwareProfile.deviceTypeLabel}
                  </Text>
                </View>
                <View style={deviceAccessStyles.infoRow}>
                  <Text style={deviceAccessStyles.infoKey}>Perangkat Fisik</Text>
                  <Text style={deviceAccessStyles.infoVal}>
                    {hardwareProfile.isPhysicalDevice
                      ? "Ya (Hardware Asli)"
                      : "Simulator / Web"}
                  </Text>
                </View>
              </View>
            </View>

            {/* EXPO-NETWORK */}
            <View style={deviceAccessStyles.card}>
              <View
                style={[
                  deviceAccessStyles.badgePill,
                  { backgroundColor: "#ecfdf5" },
                ]}
              >
                <Text
                  style={[
                    deviceAccessStyles.badgePillText,
                    { color: "#047857" },
                  ]}
                >
                  expo-network (Non-Excluded)
                </Text>
              </View>
              <Text style={deviceAccessStyles.cardTitle}>
                Monitor Jaringan Real-time
              </Text>
              <Text style={deviceAccessStyles.cardDesc}>
                Memeriksa kesiapan koneksi internet sebelum sinkronisasi CRUD
                Supabase & API ulasan.
              </Text>

              {networkStatus && (
                <View style={deviceAccessStyles.infoGrid}>
                  <View style={deviceAccessStyles.infoRow}>
                    <Text style={deviceAccessStyles.infoKey}>Terhubung</Text>
                    <Text style={deviceAccessStyles.infoVal}>
                      {networkStatus.isConnected ? "✅ Ya" : "❌ Tidak"}
                    </Text>
                  </View>
                  <View style={deviceAccessStyles.infoRow}>
                    <Text style={deviceAccessStyles.infoKey}>
                      Internet Aktif
                    </Text>
                    <Text style={deviceAccessStyles.infoVal}>
                      {networkStatus.isInternetReachable ? "✅ Ya" : "⚠️ Tidak"}
                    </Text>
                  </View>
                  <View style={deviceAccessStyles.infoRow}>
                    <Text style={deviceAccessStyles.infoKey}>
                      Jenis Jaringan
                    </Text>
                    <Text style={deviceAccessStyles.infoVal}>
                      {networkStatus.networkType}
                    </Text>
                  </View>
                </View>
              )}

              <Pressable
                style={[deviceAccessStyles.secondaryBtn, { marginTop: 12 }]}
                onPress={handleRefreshNetwork}
              >
                <Text style={deviceAccessStyles.secondaryBtnText}>
                  🔄 Cek Status Jaringan Ulang
                </Text>
              </Pressable>
            </View>

            {/* EXPO-HAPTICS & EXPO-CLIPBOARD */}
            <View style={deviceAccessStyles.card}>
              <View
                style={[
                  deviceAccessStyles.badgePill,
                  { backgroundColor: "#fce7f3" },
                ]}
              >
                <Text
                  style={[
                    deviceAccessStyles.badgePillText,
                    { color: "#be185d" },
                  ]}
                >
                  expo-haptics & expo-clipboard (Non-Excluded)
                </Text>
              </View>
              <Text style={deviceAccessStyles.cardTitle}>
                Tactile Haptics & Clipboard Utility
              </Text>
              <Text style={deviceAccessStyles.cardDesc}>
                Umpan balik getaran (Haptics) pada aksi kurasi dan salin-tempel
                (Clipboard) kode verifikasi/SKU kostum.
              </Text>

              <View style={[deviceAccessStyles.btnRow, { marginBottom: 12 }]}>
                <Pressable
                  style={deviceAccessStyles.secondaryBtn}
                  onPress={() => triggerHaptic("success")}
                >
                  <Text style={deviceAccessStyles.secondaryBtnText}>
                    📳 Haptic Sukses
                  </Text>
                </Pressable>
                <Pressable
                  style={deviceAccessStyles.secondaryBtn}
                  onPress={() => triggerHaptic("warning")}
                >
                  <Text style={deviceAccessStyles.secondaryBtnText}>
                    ⚡ Haptic Warning
                  </Text>
                </Pressable>
              </View>

              <TextInput
                value={clipboardSample}
                onChangeText={setClipboardSample}
                placeholder="Teks untuk disalin ke clipboard..."
                style={{
                  backgroundColor: "#f8fafc",
                  borderWidth: 1,
                  borderColor: "#cbd5e1",
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  marginBottom: 10,
                  fontSize: 14,
                }}
              />

              <View style={deviceAccessStyles.btnRow}>
                <Pressable
                  style={deviceAccessStyles.primaryBtn}
                  onPress={() =>
                    handleCopyText(clipboardSample, "Teks Verifikasi")
                  }
                >
                  <Text style={deviceAccessStyles.primaryBtnText}>
                    📋 Salin Teks
                  </Text>
                </Pressable>
                <Pressable
                  style={deviceAccessStyles.secondaryBtn}
                  onPress={handleReadClipboard}
                >
                  <Text style={deviceAccessStyles.secondaryBtnText}>
                    📥 Baca Clipboard
                  </Text>
                </Pressable>
              </View>

              {clipboardReadResult ? (
                <View style={deviceAccessStyles.resultBox}>
                  <Text style={deviceAccessStyles.resultLabel}>
                    ISI CLIPBOARD SAAT INI
                  </Text>
                  <Text style={deviceAccessStyles.resultValue}>
                    {clipboardReadResult}
                  </Text>
                </View>
              ) : null}

              {Platform.OS === "web" && (
                <Text
                  style={{
                    fontSize: 11,
                    color: "#94a3b8",
                    marginTop: 8,
                    textAlign: "center",
                  }}
                >
                  Catatan: Getaran Haptics aktif penuh di perangkat fisik iOS /
                  Android.
                </Text>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
