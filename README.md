# 🎭 Chileorent Mobile (Modul 1 – Modul 6 · Selaras Web Chileorent)

**Marketplace Sewa & Solusi Alih Fungsi Kostum Cosplay Terpercaya**

Aplikasi mobile **Expo (React Native + TypeScript)** yang mengikuti struktur, fitur, dan pemisahan sesi peran (`Customer` vs `Admin`) dari versi web (`E:\Programing Coding\Chileorent`) serta terintegrasi dengan **Supabase Auth**, **Supabase PostgreSQL CRUD**, **Expo SecureStore**, **Expo Device Access (Modul 5)**, dan **Expo Notifications & Push Routing (Modul 6)**.

---

## 🔐 Sistem Session Login Multi-Peran (`Customer` vs `Admin`)

Mengikuti alur portal otentikasi web (`login.html`, `register.html`, `app.js`):
1. **Portal Otentikasi (`app/(auth)/login.tsx`)**:
   - Pengguna dapat **Masuk (Sign In)** atau **Daftar Akun (Sign Up)** dengan memilih peran **`🎭 Pengguna / Customer`** (`customer`) atau **`👑 Admin`** (`admin`).
   - Session JWT disimpan terenkripsi menggunakan `expo-secure-store` (`lib/supabase.ts`) dan dipantau real-time oleh `AuthContext` (`context/AuthContext.tsx`).
2. **Route & Role Protection Guards (`app/_layout.tsx`)**:
   - **Belum Login (`!session`)**: Otomatis diarahkan ke `/(auth)/login`.
   - **Session Customer (`role === "customer"`)**: Diarahkan ke **Beranda (`/`), Katalog Sewa (`/catalog`), Detail Sewa & Escrow (`/kostum/[idKostum]`), Alih Fungsi 0–8% (`/alih-fungsi`), Dashboard Customer (`/dashboard`), Device Studio (`/device-access`), & Notifikasi (`/notifications`)**. Diblokir dari akses `/admin`.
   - **Session Admin (`role === "admin"`)**: Otomatis diarahkan ke **Admin Dashboard (`/admin`)** untuk fokus mengelola database kostum, antrean kurasi alih fungsi, serta pengawasan Escrow & Resi.

---

## 🛠️ Pemenuhan Saran Aslab & Fitur Web Chileorent

1. **Database Supabase (`supabase/schema.sql`, `services/kostumService.ts`, `services/chileorentService.ts`)**:
   - **`public.kostums`**: Katalog kostum cosplay (8 kostum awal sesuai `data/costumes.json` web).
   - **`public.rentals`**: Riwayat & booking sewa kostum (DP 30%, DP 50%, Lunas 100%, Jaminan Deposit, Nomor Resi).
   - **`public.repurposing`**: Pengajuan alih fungsi kostum (Titip Sewa 70:30 / Akuisisi Langsung) dengan batas nego 0%–8% & kurasi Grade Admin.
   - **`public.escrow_transactions`**: Pengawasan transaksi rekening bersama Escrow & pelepasan dana oleh Admin.
   - **`public.push_tokens`**: Penyimpanan `ExponentPushToken[...]` per akun Customer/Admin untuk pengiriman Push Notification.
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
   - `expo-haptics`, `expo-clipboard`, `expo-device`, dan `expo-network`.
3. **Dokumentasi PDF Alur Logika Kode (5–10 Halaman)**:
   - [`Dokumentasi_Alur_Logika_Chileorent_Mobile.pdf`](./Dokumentasi_Alur_Logika_Chileorent_Mobile.pdf) (**9 halaman**).

---

## 🔔 Pemenuhan Rubrik Penilaian Modul 6 (`expo-notifications`)

1. **Pemberitahuan Lokal & Terjadwal (`services/notificationService.ts`, `app/notifications.tsx`)**:
   - Pemicu instan & penjadwalan interval detik (`SchedulableTriggerInputTypes.TIME_INTERVAL`), 3 Android Notification Channels (`chileorent-transaksi`, `chileorent-pengingat`, `chileorent-kurasi`), manajemen antrean jadwal, serta pemicu otomatis saat Booking Escrow & Alih Fungsi.
2. **Pendaftaran Token Push (`registerForPushNotificationsAsync`, `public.push_tokens`)**:
   - Permintaan izin runtime, pemeriksaan `Device.isDevice`, pembuatan Android Notification Channels, pengambilan `ExponentPushToken[...]`, dan sinkronisasi otomatis ke Supabase `public.push_tokens`.
3. **Pengujian Pemberitahuan Push Jarak Jauh (`sendRemoteExpoPushNotification`)**:
   - Pengiriman langsung melalui Expo Push API (`POST https://exp.host/--/api/v2/push/send`) dari layar `/notifications` lengkap dengan status tiket & generator JSON payload untuk `expo.dev/notifications`.
4. **Penerima Pemberitahuan & Perutean Dalam Aplikasi (`context/NotificationContext.tsx`, `InAppNotificationBanner`)**:
   - Listener global `addNotificationReceivedListener`, `addNotificationResponseReceivedListener`, serta `getLastNotificationResponseAsync` (cold-start tap) yang membaca `data.route` / `data.idKostum` / `data.tab` dan meneruskan pengguna secara Role-Aware (`resolveNotificationRoute`).

---

## 🚀 Setup & Menjalankan Aplikasi

1. Jalankan seluruh SQL di [`supabase/schema.sql`](./supabase/schema.sql) pada **Supabase SQL Editor**.
2. Pastikan [.env](./.env) terisi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` proyek Supabase aktif Anda.
3. Jalankan `npx expo start`.
