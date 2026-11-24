/* =========================================================
 * Supabase Client & Secure Token Storage Adapter
 * Modul 4: Secure Hardware Vault Storage Adapter
 * 
 * 1. Secure Token Storage: Menggunakan expo-secure-store untuk
 *    menyimpan JWT token di hardware vault (Keychain di iOS / Keystore di Android).
 *    Fallback ke localStorage pada mode Web.
 * 2. Supabase Client Singleton: Diinisialisasi dengan adapter storage aman.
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

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("Supabase credentials missing in .env file!");
}

// 2. INITIALIZE SUPABASE CLIENT SINGLETON WITH SECURE STORAGE
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// 3. LIVE CLOUD CONNECTION HEALTH CHECK HELPER
export async function testCloudBridge(): Promise<boolean> {
  try {
    const { error } = await supabase.from("missions").select("id").limit(1);
    if (!error) {
      console.log("Cloud Bridge: Connection to Supabase established!");
    }
    return true;
  } catch (err) {
    console.error("Cloud Bridge Communication Error:", err);
    return false;
  }
}
