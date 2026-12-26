# 🎭 Chileorent Mobile

**Marketplace Sewa & Solusi Alih Fungsi Kostum Cosplay Terpercaya**

Aplikasi mobile **Expo (React Native + TypeScript)** yang terintegrasi dengan **Supabase Auth & PostgreSQL**, **Expo SecureStore**, **Pembayaran QRIS + Unggah Bukti Bayar**, **Expo Device Access**, dan **Sistem Notifikasi & Push Otomatis Role-Aware** untuk sesi **Customer** maupun **Admin**.

---

## 🔐 Autentikasi & Proteksi Sesi (`Customer` vs `Admin`)

1. **Portal Autentikasi ([`app/(auth)/login.tsx`](app/(auth)/login.tsx))**
   - **Tab Masuk**: Form ringkas Email & Kata Sandi; peran akun (`customer` atau `admin`) dibaca otomatis dari sesi pengguna setelah login.
   - **Tab Daftar Akun**: Registrasi akun baru dengan pilihan peran **`🎭 Customer`** atau **`👑 Admin`**, disertai nama/rental, nomor WhatsApp, dan kota domisili.
   - Session JWT tersimpan terenkripsi menggunakan `expo-secure-store` ([`lib/supabase.ts`](lib/supabase.ts)) dengan pemantauan status login real-time di [`AuthContext`](context/AuthContext.tsx).
2. **Route & Role Guard ([`app/_layout.tsx`](app/_layout.tsx))**
   - **Belum Login (`!session`)**: Otomatis diarahkan ke `/(auth)/login`.
   - **Sesi Customer**: Akses ke Beranda (`/`), Katalog Sewa (`/catalog`), Detail Kostum & Checkout QRIS (`/kostum/[idKostum]`), Alih Fungsi (`/alih-fungsi`), Dashboard Customer (`/dashboard`), dan Log Notifikasi (`/notifications`); diblokir dari `/admin`.
   - **Sesi Admin**: Difokuskan ke Admin Dashboard (`/admin`) serta Log Notifikasi Otomatis Admin (`/notifications`), terisolasi dari menu publik Customer.

---

## ✨ Fitur Utama Aplikasi

### 1. Beranda, Katalog Sewa & Checkout QRIS
- **Beranda ([`app/index.tsx`](app/index.tsx))**: Ringkasan akun, shortcut menu **Katalog** & **Alih Fungsi**, daftar kostum populer, dan informasi alur Escrow 4 langkah.
- **Katalog Multi-Filter ([`app/catalog.tsx`](app/catalog.tsx))**: Pencarian karakter/seri/mitra serta filter Kategori (`anime`, `game`, `vtuber`, `tokusatsu`), Ukuran (`S`–`Custom`), Grade (`A`–`C`), dan urutan populer/harga/rating.
- **Detail Kostum & Pembayaran QRIS ([`app/kostum/[idKostum].tsx`](app/kostum/[idKostum].tsx), [`components/QrisPaymentSection.tsx`](components/QrisPaymentSection.tsx))**:
  - Pilihan durasi sewa (`3`, `5`, `7` hari), opsi deposit sewa pertama/terverifikasi, skema pembayaran (**Lunas 100%**, **DP 30%**, **DP 50%**), serta tambahan Proteksi & Bebas Cuci.
  - Menampilkan kode **QRIS CHILEO MERCH** (`assets/images/qris-payment.jpg`) lengkap dengan modal perbesaran saat scan.
  - Dilengkapi tombol **Pilih Gambar Bukti Pembayaran** (`pickPaymentProofImage` via `expo-document-picker`) di bawah QRIS untuk mengunggah screenshot/foto bukti transfer sebelum konfirmasi booking.

### 2. Dashboard Customer & Pelunasan DP ([`app/dashboard.tsx`](app/dashboard.tsx))
- **Tab Sewa Saya**: Memantau status pesanan aktif, deposit Escrow, nomor resi pengiriman (1-tap salin resi), lampiran bukti bayar, serta pelunasan sisa tagihan DP lewat modal **QRIS CHILEO MERCH** + unggah bukti bayar.
- **Tab Alih Fungsi**: Memantau pengajuan alih fungsi, batas minimal nego `0%–8%`, status kurasi Grade dari Admin, serta info rekening bank pencairan.

### 3. Alih Fungsi Kostum (Nego `0%–8%`) & Rekening Pencairan ([`app/alih-fungsi.tsx`](app/alih-fungsi.tsx))
- Mendukung skema **Titip Sewa (Bagi Hasil 70:30)** dan **Akuisisi Langsung oleh Chileorent**.
- Kalkulator batas aman nego otomatis (`0%`–`8%`) + pratinjau simulasi tawaran pembeli.
- **Rekening Pencairan Dana**: Pilihan cepat bank & e-wallet (**BCA**, **BRI**, **Mandiri**, **BNI**, **SeaBank**, **Jago**, **Jago Syariah**, **Blu**, **GoPay**, **ShopeePay**, **DANA**, **OVO**) atau input manual beserta nomor rekening.
- Lampiran lokasi titik COD (`expo-location`), dokumen KYC (`expo-document-picker`), dan foto kondisi fisik kostum (`expo-camera`).

### 4. Dashboard Admin ([`app/admin.tsx`](app/admin.tsx))
- **Tab Katalog**: CRUD penuh ke tabel `public.kostums` Supabase (tambah/edit/hapus kostum, sinkronisasi 8 data seed awal, lampiran GPS/dokumen/kamera).
- **Tab Kurasi**: Meninjau antrean pengajuan Alih Fungsi (termasuk rekening pencairan pemilik), memberikan keputusan **Grade A**, **Grade B**, atau **Revisi**, serta menerbitkan kostum lolos kurasi langsung ke katalog sewa.
- **Tab Escrow**: Melepas dana & refund deposit Escrow, memantau lampiran bukti bayar, menginput/mengenerate nomor resi pengiriman, dan menyelesaikan status sewa.

### 5. Sistem Notifikasi Otomatis & Cross-Device Push
- **Log Notifikasi Customer ([`components/CustomerNotificationInbox.tsx`](components/CustomerNotificationInbox.tsx))**: Tampilan log ala e-commerce dengan filter kategori (`Semua`, `Pesanan`, `Alih Fungsi`, `Info & Promo`), status belum dibaca, *Tandai dibaca*, *pull-to-refresh*, serta ketuk item untuk langsung membuka halaman terkait.
- **Log Notifikasi Otomatis Admin ([`components/AdminNotificationInbox.tsx`](components/AdminNotificationInbox.tsx))**: Memantau dan mencatat otomatis perubahan pada pesanan masuk, pelunasan DP, pengajuan alih fungsi baru, approval Escrow, dan katalog dengan filter (`Semua`, `Perlu Aksi`, `Pesanan`, `Kurasi & Escrow`, `Katalog`).
- **Auto-Sync & Push Lintas Perangkat ([`context/NotificationContext.tsx`](context/NotificationContext.tsx), [`services/notificationService.ts`](services/notificationService.ts))**:
  - Mendeteksi perubahan tabel `rentals`, `repurposing`, `escrow_transactions`, dan `kostums` secara otomatis lewat **Supabase Realtime** (`postgres_changes`), listener `AppState`, & sinkronisasi aktif berkala.
  - Mendaftarkan `ExponentPushToken` ke `public.push_tokens` dan mengirim remote push otomatis antar peran (`notifyPushTokensByRoleAsync` → Expo Push API) pada setiap perubahan transaksi/kurasi/resi, disertai [`InAppNotificationBanner`](components/InAppNotificationBanner.tsx) dan deep-link role-aware routing.

---

## 🗄️ Skema Database Supabase ([`supabase/schema.sql`](supabase/schema.sql))

- **`public.kostums`**: Inventaris katalog kostum cosplay (termasuk seed 8 kostum awal).
- **`public.rentals`**: Booking sewa, skema pembayaran/DP, deposit Escrow, nomor resi, dan lampiran bukti pembayaran (`bukti_pembayaran_uri`, `bukti_pembayaran_nama`).
- **`public.repurposing`**: Pengajuan alih fungsi, toleransi nego `0%–8%`, status kurasi Admin, dan info rekening pencairan (`nama_bank`, `no_rekening`).
- **`public.escrow_transactions`**: Transaksi rekening bersama Escrow & status pencairan dana.
- **`public.push_tokens`**: Direktori `ExponentPushToken` per pengguna (`customer` / `admin`).

> Catatan: [`services/chileorentService.ts`](services/chileorentService.ts) dilengkapi *schema-safe fallback* sehingga penyimpanan `nama_bank`/`no_rekening` dan `bukti_pembayaran_uri`/`bukti_pembayaran_nama` tetap berjalan meskipun skema tabel di Supabase live belum diperbarui dengan kolom terbaru.

---

## 📁 Struktur Proyek

```text
chileorent-mobile/
├── app/
│   ├── (auth)/login.tsx      # Portal Masuk & Daftar Akun (Customer / Admin)
│   ├── kostum/[idKostum].tsx # Detail kostum, kalkulator sewa, QRIS & unggah bukti bayar
│   ├── _layout.tsx           # Root Stack, Role Guard, badge notifikasi header & banner
│   ├── index.tsx             # Beranda Customer
│   ├── catalog.tsx           # Katalog sewa multi-filter & pencarian
│   ├── alih-fungsi.tsx       # Form Alih Fungsi (nego 0-8%, rekening bank/e-wallet, KYC/COD)
│   ├── dashboard.tsx         # Dashboard Customer (Sewa Saya + QRIS Pelunasan DP & Alih Fungsi)
│   ├── admin.tsx             # Admin Dashboard (Katalog CRUD, Kurasi, Escrow & Resi)
│   ├── notifications.tsx     # Pusat Notifikasi Role-Aware (Customer Inbox / Admin Auto-Log)
│   └── device-access.tsx     # Integrasi perangkat (Camera, Location, Document Picker, dll.)
├── components/               # Reusable UI (KostumCard, QrisPaymentSection, Notif Inboxes, Banner)
├── context/                  # AuthContext & NotificationContext (Realtime + Auto-Sync)
├── services/                 # kostumService, chileorentService, notificationService, deviceAccessService
├── styles/                   # StyleSheet modular per domain layar
├── assets/images/            # Ikon aplikasi & qris-payment.jpg (CHILEO MERCH)
├── supabase/schema.sql       # Skema SQL 5 tabel Supabase + RLS + data seed awal
├── eas.json                  # Profil EAS Build Android APK (development, preview, production)
├── app.json                  # Konfigurasi Expo & Android package (com.chileorent.mobile)
└── Dokumentasi_Alur_Logika_Chileorent_Mobile.pdf
```

---

## 🚀 Setup, Pengembangan & Build APK

### 1. Setup Lingkungan & Database
1. Jalankan seluruh query di [`supabase/schema.sql`](supabase/schema.sql) pada **Supabase SQL Editor**.
2. Pastikan file `.env` berisi kredensial proyek Supabase aktif:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
3. Install dependencies & jalankan server pengembangan:
   ```powershell
   npm install
   npx expo start
   ```

### 2. Verifikasi Kualitas Kode
```powershell
npx tsc --noEmit
npm run lint
```

### 3. Build Android `.apk` via EAS Build
Konfigurasi package Android (`com.chileorent.mobile`) di [`app.json`](app.json) dan profil `.apk` di [`eas.json`](eas.json) sudah disiapkan:
```powershell
npx -y eas-cli login
npx -y eas-cli init
npx -y eas-cli build -p android --profile preview
```
