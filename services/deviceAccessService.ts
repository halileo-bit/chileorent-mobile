/* =========================================================
 * Service Expo Device Access (Modul 5)
 * Menggabungkan:
 * - Modul 5 Core: expo-location, expo-document-picker (plus expo-camera di UI)
 * - Modul 5 Tambahan (Non-excluded): expo-haptics, expo-clipboard,
 *   expo-device, dan expo-network
 * ========================================================= */

import * as Clipboard from "expo-clipboard";
import * as Device from "expo-device";
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import * as Network from "expo-network";
import { Platform } from "react-native";

export interface DeviceHardwareProfile {
  brand: string;
  modelName: string;
  osName: string;
  osVersion: string;
  deviceTypeLabel: string;
  isPhysicalDevice: boolean;
}

export interface NetworkStatusInfo {
  isConnected: boolean;
  isInternetReachable: boolean;
  networkType: string;
}

export interface PickupLocationInfo {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  formattedLabel: string;
}

export interface PickedDocumentInfo {
  name: string;
  size: number | null;
  mimeType: string;
  uri: string;
}

/**
 * 1. EXPO-HAPTICS: Memberikan feedback getaran taktil pada perangkat fisik
 */
export async function triggerHaptic(
  kind: "light" | "medium" | "success" | "warning" | "error" = "light"
): Promise<void> {
  if (Platform.OS === "web") return;

  try {
    switch (kind) {
      case "success":
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case "warning":
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case "error":
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
      case "medium":
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      default:
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
    }
  } catch {
    // Abaikan jika perangkat/emulator tidak mendukung haptic engine
  }
}

/**
 * 2. EXPO-CLIPBOARD: Menyalin teks ke clipboard perangkat + trigger haptic
 */
export async function copyTextWithFeedback(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    await triggerHaptic("success");
    return true;
  } catch {
    await triggerHaptic("error");
    return false;
  }
}

/**
 * EXPO-CLIPBOARD: Membaca teks terkini dari clipboard
 */
export async function readClipboardText(): Promise<string> {
  try {
    return await Clipboard.getStringAsync();
  } catch {
    return "";
  }
}

/**
 * 3. EXPO-DEVICE: Mengambil profil hardware perangkat pengguna/admin
 */
export function getDeviceHardwareProfile(): DeviceHardwareProfile {
  const typeMap: Record<number, string> = {
    [Device.DeviceType.UNKNOWN]: "Tidak Diketahui",
    [Device.DeviceType.PHONE]: "Smartphone",
    [Device.DeviceType.TABLET]: "Tablet",
    [Device.DeviceType.DESKTOP]: "Desktop / Web",
    [Device.DeviceType.TV]: "TV",
  };

  return {
    brand: Device.brand ?? (Platform.OS === "web" ? "Web Browser" : "Unknown"),
    modelName: Device.modelName ?? Platform.OS,
    osName: Device.osName ?? Platform.OS,
    osVersion: Device.osVersion ?? "-",
    deviceTypeLabel:
      Device.deviceType != null
        ? (typeMap[Device.deviceType] ?? "Lainnya")
        : "Tidak Diketahui",
    isPhysicalDevice: Device.isDevice,
  };
}

/**
 * 4. EXPO-NETWORK: Memeriksa status konektivitas jaringan perangkat
 */
export async function getDeviceNetworkStatus(): Promise<NetworkStatusInfo> {
  try {
    const state = await Network.getNetworkStateAsync();
    return {
      isConnected: Boolean(state.isConnected),
      isInternetReachable: Boolean(state.isInternetReachable),
      networkType: String(state.type ?? "UNKNOWN"),
    };
  } catch {
    return {
      isConnected: false,
      isInternetReachable: false,
      networkType: "UNKNOWN",
    };
  }
}

/**
 * 5. EXPO-LOCATION (Modul 5): Mengambil koordinat GPS untuk titik COD/Pickup
 */
export async function fetchCurrentPickupLocation(): Promise<PickupLocationInfo> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    throw new Error("Izin akses lokasi (GPS) ditolak oleh pengguna.");
  }

  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  const lat = Number(pos.coords.latitude.toFixed(5));
  const lng = Number(pos.coords.longitude.toFixed(5));
  let placeLabel = `${lat}, ${lng}`;

  try {
    const addresses = await Location.reverseGeocodeAsync({
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    });
    if (addresses && addresses.length > 0) {
      const addr = addresses[0];
      const cityPart = [addr.district, addr.city, addr.region]
        .filter(Boolean)
        .join(", ");
      if (cityPart) {
        placeLabel = `${cityPart} (${lat}, ${lng})`;
      }
    }
  } catch {
    // Reverse geocode dapat gagal saat offline; koordinat tetap tersedia
  }

  await triggerHaptic("success");

  return {
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
    accuracy: pos.coords.accuracy,
    formattedLabel: placeLabel,
  };
}

/**
 * 6. EXPO-DOCUMENT-PICKER (Modul 5): Memilih dokumen kurasi/KYC/nota
 */
export async function pickCuratedDocument(): Promise<PickedDocumentInfo | null> {
  const result = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  await triggerHaptic("success");

  return {
    name: asset.name,
    size: asset.size ?? null,
    mimeType: asset.mimeType ?? "application/octet-stream",
    uri: asset.uri,
  };
}

/**
 * 7. EXPO-DOCUMENT-PICKER (Gambar Bukti Bayar): Memilih gambar bukti transfer/QRIS
 */
export async function pickPaymentProofImage(): Promise<PickedDocumentInfo | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: "image/*",
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  await triggerHaptic("success");

  return {
    name: asset.name,
    size: asset.size ?? null,
    mimeType: asset.mimeType ?? "image/jpeg",
    uri: asset.uri,
  };
}
