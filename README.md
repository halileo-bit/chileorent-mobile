# 🎭 Chileorent Mobile (Modul 1 – Modul 5)

**Marketplace Sewa & Solusi Alih Fungsi Kostum Cosplay Terpercaya**

Aplikasi mobile menggunakan **Expo (React Native + TypeScript)** dengan tema dan data dari **Chileorent**.

---

## 🛠️ Pemenuhan Saran Aslab & Rubrik Penilaian Modul 5

### A. Saran Aslab
1. **Admin Page (`app/admin.tsx`)**
   - Dilengkapi **Role Protection Guard** (`user?.user_metadata?.role === "admin"`), ringkasan metrik katalog, form tambah/edit kostum, pencarian, tombol seed data awal, dan verifikasi koneksi Supabase.
   - Akun `admin` dapat langsung didaftarkan di halaman Register (`app/(auth)/login.tsx`) atau diaktifkan melalui tombol **Aktifkan Role Admin** (`supabase.auth.updateUser`).
2. **Database Kostum & Login ke Supabase (`supabase/schema.sql`, `lib/supabase.ts`, `services/kostumService.ts`)**
   - Skema tabel PostgreSQL `public.kostums` lengkap dengan Row Level Security (RLS), trigger `updated_at`, dan seed 6 data awal Chileorent.
   - Katalog utama (`app/index.tsx`) dan detail kostum (`app/kostum/[idKostum].tsx`) membaca data langsung dari Supabase dengan fallback otomatis ke data lokal apabila tabel belum dibuat atau perangkat offline.
3. **CRUD in Supabase (`services/kostumService.ts` & `app/admin.tsx`)**
   - **Create**: `createKostum()` via `supabase.from("kostums").insert(...)`
   - **Read**: `fetchKostums()` & `fetchKostumById()` via `supabase.from("kostums").select(...)`
   - **Update**: `updateKostum()` via `supabase.from("kostums").update(...).eq("id_kostum", id)`
   - **Delete**: `deleteKostum()` via `supabase.from("kostums").delete().eq("id_kostum", id)`

### B. Rubrik Penilaian Modul 5 (Native Device Access & Dokumentasi)
1. **Library Expo Device Access yang dibahas di Modul 5 (`app/device-access.tsx` & `app/admin.tsx`)**:
   - `expo-camera`: Kamera QC kondisi fisik kostum (permission request, flip front/back, `takePictureAsync`, dan preview hasil foto).
   - `expo-location`: Pengambilan titik koordinat GPS untuk lokasi COD/pickup (`requestForegroundPermissionsAsync`, `getCurrentPositionAsync`, `reverseGeocodeAsync`).
   - `expo-document-picker`: Pemilih berkas dokumen kurasi/KYC/nota (`getDocumentAsync`).
2. **Library Expo Device Access lainnya (di luar `location`, `camera`, `document-picker`)**:
   - `expo-haptics`: Umpan balik getaran taktil pada aksi CRUD Supabase, filter status sewa, navigasi, dan salin clipboard.
   - `expo-clipboard`: Salin-tempel informasi sewa kostum (`[idKostum].tsx`), koordinat GPS, metadata dokumen, dan ringkasan katalog.
   - `expo-device`: Pembacaan profil hardware perangkat verifikator (`brand`, `modelName`, `osName`, `osVersion`, `isDevice`).
   - `expo-network`: Pemantauan status koneksi internet dan tipe jaringan (`Wi-Fi`/`Cellular`) sebelum sinkronisasi database.
3. **Dokumentasi PDF Alur Logika Kode (5–10 Halaman)**:
   - Tersedia pada berkas [`Dokumentasi_Alur_Logika_Chileorent_Mobile.pdf`](./Dokumentasi_Alur_Logika_Chileorent_Mobile.pdf) sebanyak **8 halaman** yang mendokumentasikan arsitektur, alur autentikasi & route guard, alur data & async API, CRUD Supabase, serta integrasi Expo Device Access.

---

## 🔐 Pemenuhan Implementasi Modul 4 (Authentication & Supabase Security)

| Komponen / Fitur | Lokasi File | Deskripsi Implementasi |
|---|---|---|
| **1. Secure Token Storage** | `lib/supabase.ts` | Menyimpan session JWT token Supabase secara aman menggunakan `expo-secure-store` (Hardware Vault terenkripsi pada Keychain iOS / Keystore Android) dengan fallback `localStorage` pada Web. |
| **2. Supabase Auth Flow** | `app/(auth)/login.tsx`<br>`app/_layout.tsx` | Sign Up dengan metadata (`callsign` & `role`: `penyewa`, `pemilik`, `admin`), Sign In (`signInWithPassword`), Sign Out (`signOut`), serta loading states. |
| **3. Global AuthContext** | `context/AuthContext.tsx` | Rehidrasi session saat startup (`getSession`), langganan event real-time (`onAuthStateChange`), dan custom hook `useAuth()`. |
| **4. Route Protection Guards** | `app/_layout.tsx`<br>`app/admin.tsx` | Gatekeeper navigasi (`!session` -> `/(auth)/login`, `session` di `(auth)` -> `/`) serta Role Guard pada Admin Panel. |

---

## 🌟 Pemenuhan Kriteria Penilaian Modul 3 (Asynchronous & API Call)

- **Interface & External API**: `types/ulasan.ts` (`UlasanExternal`, `UserReviewer`, `ApiResponse<T>`) & `services/ulasanService.ts` (`https://dummyjson.com/comments`).
- **Custom & Pre-built Async Function**: `fetch()` bawaan JavaScript & `fetchUlasanKostum(idKostum)`.
- **Promise `.then()`, `resolve()`, `reject()`**: `services/api.ts` (`requestDenganTimeout`, `validasiDataUlasan`) & `app/kostum/[idKostum].tsx`.

---

## 🚀 Cara Menjalankan & Setup Supabase

1. Pastikan dependensi terpasang:
   ```bash
   npm install
   ```

2. Buat proyek aktif di [Supabase](https://supabase.com), lalu buka **SQL Editor** dan jalankan seluruh isi berkas [`supabase/schema.sql`](./supabase/schema.sql) untuk membuat tabel `public.kostums`, RLS policies, dan 6 data awal.

3. Isi berkas `.env` dengan URL dan Anon Key proyek Supabase Anda:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```

4. Jalankan aplikasi Expo:
   ```bash
   npx expo start
   ```
