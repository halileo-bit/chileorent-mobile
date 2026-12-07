# 🎭 Chileorent Mobile (Modul 1 – Modul 5 · Selaras Web Chileorent)

**Marketplace Sewa & Solusi Alih Fungsi Kostum Cosplay Terpercaya**

Aplikasi mobile **Expo (React Native + TypeScript)** yang mengikuti struktur, fitur, dan pemisahan sesi peran (`Customer` vs `Admin`) dari versi web (`E:\Programing Coding\Chileorent`) serta terintegrasi dengan **Supabase Auth**, **Supabase PostgreSQL CRUD**, **Expo SecureStore**, dan **Expo Device Access (Modul 5)**.

---

## 🔐 Sistem Session Login Multi-Peran (`Customer` vs `Admin`)

Mengikuti alur portal otentikasi web (`login.html`, `register.html`, `app.js`):
1. **Portal Otentikasi (`app/(auth)/login.tsx`)**:
   - Pengguna dapat **Masuk (Sign In)** atau **Daftar Akun (Sign Up)** dengan memilih peran **`🎭 Pengguna / Customer`** (`customer`) atau **`👑 Admin`** (`admin`).
   - Session JWT disimpan terenkripsi menggunakan `expo-secure-store` (`lib/supabase.ts`) dan dipantau real-time oleh `AuthContext` (`context/AuthContext.tsx`).
2. **Route & Role Protection Guards (`app/_layout.tsx`)**:
   - **Belum Login (`!session`)**: Otomatis diarahkan ke `/(auth)/login`.
   - **Session Customer (`role === "customer"`)**: Diarahkan ke **Beranda (`/`), Katalog Sewa (`/catalog`), Detail Sewa & Escrow (`/kostum/[idKostum]`), Alih Fungsi 0–8% (`/alih-fungsi`), Dashboard Customer (`/dashboard`), & Device Studio (`/device-access`)**. Diblokir dari akses `/admin`.
   - **Session Admin (`role === "admin"`)**: Otomatis diarahkan ke **Admin Dashboard (`/admin`)** untuk fokus mengelola database kostum, antrean kurasi alih fungsi, serta pengawasan Escrow & Resi.

---

## 🛠️ Pemenuhan Saran Aslab & Fitur Web Chileorent

1. **Database Supabase (`supabase/schema.sql`, `services/kostumService.ts`, `services/chileorentService.ts`)**:
   - **`public.kostums`**: Katalog kostum cosplay (8 kostum awal sesuai `data/costumes.json` web).
   - **`public.rentals`**: Riwayat & booking sewa kostum (DP 30%, DP 50%, Lunas 100%, Jaminan Deposit, Nomor Resi).
   - **`public.repurposing`**: Pengajuan alih fungsi kostum (Titip Sewa 70:30 / Akuisisi Langsung) dengan batas nego 0%–8% & kurasi Grade Admin.
   - **`public.escrow_transactions`**: Pengawasan transaksi rekening bersama Escrow & pelepasan dana oleh Admin.
2. **Admin Dashboard (`app/admin.tsx`)**:
   - **CRUD Kostum Supabase**: Create, Read, Update, Delete & 1-klik Seed 8 kostum awal.
   - **Kurasi Alih Fungsi**: Menentukan Grade resmi (A/B/C) atau revisi pengajuan customer.
   - **Escrow & Resi**: Melepas dana & refund deposit Escrow serta input resi pengiriman ke Customer.

---

## 📱 Pemenuhan Rubrik Penilaian Modul 5

1. **Expo Device Access dari Modul 5 (`app/device-access.tsx` & integrasi form)**:
   - `expo-camera`: Kamera QC fisik kostum (`CameraView`, `useCameraPermissions`, flip kamera, `takePictureAsync`).
   - `expo-location`: GPS titik COD / lokasi pickup gudang (`requestForegroundPermissionsAsync`, `getCurrentPositionAsync`, `reverseGeocodeAsync`).
   - `expo-document-picker`: Pemilih dokumen KYC & nota kurasi (`getDocumentAsync`).
2. **Expo Device Access Lainnya (di luar `location`, `camera`, `document-picker`)**:
   - `expo-haptics`: Getaran taktil pada navigasi, booking, CRUD Supabase, filter sewa, dan salin clipboard.
   - `expo-clipboard`: Salin info sewa kostum, nomor resi booking, koordinat GPS COD, dan metadata dokumen.
   - `expo-device`: Audit profil hardware perangkat Admin/Pengelola (`brand`, `modelName`, `osName`, `osVersion`, `isDevice`).
   - `expo-network`: Pemantauan status koneksi internet (`isConnected`, `isInternetReachable`, `networkType`).
3. **Dokumentasi PDF Alur Logika Kode (5–10 Halaman)**:
   - [`Dokumentasi_Alur_Logika_Chileorent_Mobile.pdf`](./Dokumentasi_Alur_Logika_Chileorent_Mobile.pdf) (**8 halaman**).

---

## 🚀 Setup & Menjalankan Aplikasi

1. Jalankan seluruh SQL di [`supabase/schema.sql`](./supabase/schema.sql) pada **Supabase SQL Editor**.
2. Pastikan [.env](./.env) terisi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` proyek Supabase aktif Anda.
3. Jalankan `npx expo start`.
