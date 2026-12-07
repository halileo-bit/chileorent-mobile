/* =========================================================
 * Supabase Client & Secure Token Storage Adapter
 * Modul 4 & 5: Secure Hardware Vault Storage Adapter & Cloud Bridge
 * 
 * 1. Secure Token Storage: Menggunakan expo-secure-store untuk
 *    menyimpan JWT token di hardware vault (Keychain di iOS / Keystore di Android).
 *    Fallback ke localStorage pada mode Web.
 * 2. Supabase Client Singleton: Diinisialisasi dengan adapter storage aman.
 * 3. Cloud Health Check: Mengecek koneksi ke tabel public.kostums di Supabase.
 * ========================================================= */

import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// 1. HARDWARE-ENCRYPTED SECURE TOKEN STORAGE ADAPTER
const ExpoSecureStoreAdapter = {
  getItem: (key: string): Promise<string | null> | string | null => {
    if (Platform.OS === "web") {
      return typeof window !== "undefined" ? localStorage.getItem(key) : null;
    }
    return SecureStore.getItemAsync(key);
  },
  setItem: (key: string, value: string): Promise<void> | void => {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined") {
        localStorage.setItem(key, value);
      }
      return;
    }
    return SecureStore.setItemAsync(key, value);
  },
  removeItem: (key: string): Promise<void> | void => {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined") {
        localStorage.removeItem(key);
      }
      return;
    }
    return SecureStore.deleteItemAsync(key);
  },
};

export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || "";
export const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl.startsWith("http") && supabaseAnonKey.trim().length > 10
  );
}

if (!isSupabaseConfigured()) {
  console.warn("Supabase credentials missing or incomplete in .env file!");
}

// 2. INITIALIZE SUPABASE CLIENT SINGLETON WITH SECURE STORAGE
export const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-anon-key",
  {
    auth: {
      storage: ExpoSecureStoreAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);

export interface CloudBridgeResult {
  connected: boolean;
  tableReady: boolean;
  message: string;
}

// 3. LIVE CLOUD CONNECTION HEALTH CHECK HELPER
export async function testCloudBridge(): Promise<CloudBridgeResult> {
  if (!isSupabaseConfigured()) {
    return {
      connected: false,
      tableReady: false,
      message: "Konfigurasi EXPO_PUBLIC_SUPABASE_URL / ANON_KEY belum valid di .env.",
    };
  }

  try {
    const { error } = await supabase
      .from("kostums")
      .select("id_kostum")
      .limit(1);

    if (error) {
      const missingTable =
        error.code === "PGRST205" ||
        error.message.toLowerCase().includes("does not exist") ||
        error.message.toLowerCase().includes("could not find the table");

      return {
        connected: true,
        tableReady: !missingTable,
        message: missingTable
          ? "Terhubung ke Supabase, namun tabel 'kostums' belum dibuat. Jalankan supabase/schema.sql di SQL Editor."
          : `Error Supabase: ${error.message}`,
      };
    }

    return {
      connected: true,
      tableReady: true,
      message: "Terhubung ke PostgreSQL Supabase (tabel kostums siap).",
    };
  } catch (err: any) {
    return {
      connected: false,
      tableReady: false,
      message: err?.message || "Gagal menjangkau server Supabase.",
    };
  }
}
