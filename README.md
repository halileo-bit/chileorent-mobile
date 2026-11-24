# 🎭 Chileorent Mobile (Modul 1, Modul 2, Modul 3 & Modul 4)

**Marketplace Sewa & Solusi Alih Fungsi Kostum Cosplay Terpercaya**

Aplikasi mobile menggunakan **Expo (React Native + TypeScript)** dengan tema dan data dari **Chileorent**.

---

## 🔐 Pemenuhan Implementasi Modul 4 (Authentication & Supabase Security)

Berikut adalah implementasi 4 pilar autentikasi sesuai modul:

| Komponen / Fitur | Lokasi File | Deskripsi Implementasi |
|---|---|---|
| **1. Secure Token Storage** | `lib/supabase.ts` | Menyimpan session JWT token Supabase secara aman menggunakan `expo-secure-store` (Hardware Vault terenkripsi pada Keychain iOS / Keystore Android) dengan fallback `localStorage` pada Web. Diintegrasikan langsung sebagai `storage` adapter saat inisialisasi singleton `createClient()`. |
| **2. Supabase Auth Flow (Sign Up, Sign In, Sign Out, Loading States)** | `app/(auth)/login.tsx`<br>`app/_layout.tsx` | - **Sign Up**: `supabase.auth.signUp()` dilengkapi dengan data metadata pengguna (`callsign` dan `role`).<br>- **Sign In**: `supabase.auth.signInWithPassword()` untuk otentikasi akun terdaftar.<br>- **Sign Out**: `supabase.auth.signOut()` yang dapat dipicu dari tombol Keluar di header navigation.<br>- **Loading States**: Mengelola state `loading` dengan `ActivityIndicator` dan disabling button saat proses berlangsung. |
| **3. Global AuthContext & Real-time Session Subscription** | `context/AuthContext.tsx` | - **Global State**: Mengelola `user`, `session`, dan status `isLoading` secara terpusat melalui `AuthProvider`.<br>- **Rehydration**: Mengambil session aktif dari SecureStore saat startup menggunakan `supabase.auth.getSession()`.<br>- **Real-time Listener**: Berlangganan event perubahan autentikasi secara live dengan `supabase.auth.onAuthStateChange()`.<br>- **Custom Hook**: Menyediakan `useAuth()` untuk konsumsi data autentikasi di seluruh komponen. |
| **4. Route Protection Guards** | `app/_layout.tsx` | - Menggunakan `useSegments()` dan `useRouter()` untuk mendeteksi rute aktif.<br>- Menghalangi akses pengguna belum terautentikasi (`!session`) ke halaman katalog/detail dan mengalihkannya otomatis ke `/(auth)/login`.<br>- Mengalihkan pengguna yang sudah terautentikasi (`session`) dari halaman auth langsung ke katalog utama (`/`).<br>- Menampilkan loading splash selama rehidrasi session berlangsung. |

---

## 🌟 Pemenuhan Kriteria Penilaian Modul 3 (Asynchronous & API Call)

| Kriteria Penilaian | Bobot | Lokasi Implementasi & Penjelasan |
|---|---|---|
| **1. Mengambil data dari External API dan memasukkannya ke dalam Object menggunakan Interface** | 10% | - **Interface**: `types/ulasan.ts` mendefinisikan `interface UlasanExternal`, `interface UserReviewer`, dan `interface ApiResponse<T>`.<br>- **External API**: `services/ulasanService.ts` memanggil endpoint publik `https://dummyjson.com/comments` dan memetakan datanya ke dalam Array of Object sesuai Interface. |
| **2. Menggunakan Custom & Pre-built Async Function** | 10% | - **Pre-built Async Function**: `fetch()` bawaan JavaScript runtime digunakan untuk HTTP request ke endpoint API.<br>- **Custom Async Function**: `fetchUlasanKostum(idKostum)` pada `services/ulasanService.ts` yang mengintegrasikan timeout request, fetching, dan validasi data. |
| **3. Menggunakan fungsi `.then()`, `.resolve()`, dan `.reject()`** | 10% | - **`resolve()` & `reject()`**: `services/api.ts` pada fungsi `requestDenganTimeout()` dan `validasiDataUlasan()` yang menggunakan constructor `new Promise((resolve, reject) => { ... })`. Menjalankan `resolve()` secara otomatis saat data berhasil diambil dari internet, dan `reject()` saat perangkat offline / koneksi timeout.<br>- **`.then()`**: Digunakan pada Promise chaining di `requestDenganTimeout()` dan `muatUlasan()` di `app/kostum/[idKostum].tsx` dengan `.catch()` untuk menangani rejection. |

---

## 📂 Struktur Folder

```text
chileorent-mobile/
├── app/
│   ├── _layout.tsx          # Root Layout + Route Protection Guard (Gatekeeper) & AuthProvider
│   ├── index.tsx            # Halaman utama katalog kostum + Banner user session & tombol Keluar
│   ├── (auth)/
│   │   └── login.tsx        # [Modul 4] Supabase Auth Flow (Sign In, Sign Up, Loading States)
│   └── kostum/
│       └── [idKostum].tsx   # Halaman detail kostum: filter sewa + ulasan External API (Modul 3)
├── components/
│   ├── index.ts             # Export seluruh komponen
│   ├── KostumCard.tsx       # Komponen kartu kostum cosplay (Pressable)
│   ├── KelengkapanCard.tsx  # Komponen kartu item kelengkapan kostum
│   ├── SewaCard.tsx         # Komponen kartu riwayat & status sewa (Escrow)
│   ├── UlasanCard.tsx       # [Modul 3] Komponen kartu ulasan penyewa dari API eksternal
│   ├── LoadingIndicator.tsx # [Modul 3] Komponen indikator loading saat fetch data
│   └── ErrorState.tsx       # [Modul 3] Komponen error state dengan tombol coba lagi (reject handler)
├── constants/
│   ├── index.ts             # Export seluruh data konstan
│   ├── grade.ts             # Data standar mutu fisik kostum (Grade A/B/C)
│   ├── kategori.ts          # Data kategori kostum (Anime, Game, VTuber, Tokusatsu)
│   ├── kelengkapan.ts       # Data item kelengkapan per kostum
│   ├── kostum.ts            # Data utama katalog kostum cosplay
│   ├── pemilik.ts           # Data pemilik / mitra toko rental & titip sewa
│   ├── seri.ts              # Data judul seri anime/game/vtuber
│   ├── sewa.ts              # Data riwayat jadwal sewa & status Escrow per kostum
│   └── ukuran.ts            # Data ukuran kostum (S, M, L, XL)
├── context/
│   ├── index.ts             # Export AuthContext & useAuth
│   └── AuthContext.tsx      # [Modul 4] Global AuthContext & Real-time Session Subscription
├── functions/
│   ├── index.ts             # Export seluruh fungsi pencocok ID, filter & helper
│   ├── formatHarga.ts       # Fungsi format angka ke Rupiah (Rp)
│   ├── grade.ts             # Fungsi getGrade(idGrade)
│   ├── kategori.ts          # Fungsi getKategori(idKategori)
│   ├── kelengkapan.ts       # Fungsi getKelengkapansByKostum(idKostum)
│   ├── pemilik.ts           # Fungsi getPemilik(idPemilik)
│   ├── seri.ts              # Fungsi getSeri(idSeri)
│   ├── sewa.ts              # Fungsi getSewasByKostum(idKostum) & filterSewas(data, filter)
│   └── ukuran.ts            # Fungsi getUkuran(idUkuran)
├── lib/
│   ├── index.ts             # Export Supabase client & helper
│   └── supabase.ts          # [Modul 4] Secure Token Storage (expo-secure-store) & Supabase Client
├── services/
│   ├── index.ts             # [Modul 3] Export seluruh service
│   ├── api.ts               # [Modul 3] Custom Promise constructor: new Promise((resolve, reject) => ...)
│   └── ulasanService.ts     # [Modul 3] Custom async function, fetch(), & .then() chaining
├── styles/
│   ├── index.ts             # Export seluruh style
│   ├── auth.ts              # [Modul 4] StyleSheet untuk formulir login & register
│   ├── kelengkapan.ts       # StyleSheet untuk KelengkapanCard
│   ├── kostum.ts            # StyleSheet untuk halaman utama, detail, dan tombol filter
│   ├── sewa.ts              # StyleSheet untuk SewaCard
│   └── ulasan.ts            # [Modul 3] StyleSheet untuk UlasanCard, status loading & error
└── types/
    ├── index.ts             # Export seluruh tipe data TypeScript
    ├── grade.ts             # Tipe Grade
    ├── kategori.ts          # Tipe Kategori
    ├── kelengkapan.ts       # Tipe Kelengkapan
    ├── kostum.ts            # Tipe Kostum
    ├── pemilik.ts           # Tipe Pemilik
    ├── seri.ts              # Tipe Seri
    ├── sewa.ts              # Tipe Sewa
    ├── ukuran.ts            # Tipe Ukuran
    └── ulasan.ts            # [Modul 3] Interface UserReviewer, UlasanExternal, & ApiResponse
```

---

## 🚀 Cara Menjalankan Aplikasi

1. Pastikan file konfigurasi `.env` telah berisi kredensial Supabase:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://ciyiahgvwskqukytteeo.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_boRFxJSI_RWya8jLyFb1hQ_KH8fkHh_
   ```

2. Jalankan aplikasi dengan Expo:
   ```bash
   npx expo start
   ```

3. Uji Alur Autentikasi & Proteksi Rute:
   - **Route Guard**: Saat pertama kali dibuka tanpa session aktif, aplikasi otomatis diarahkan ke `/(auth)/login`.
   - **Sign Up / Sign In**: Lakukan pendaftaran akun baru dengan nama/callsign dan role, atau login dengan akun terdaftar.
   - **Secure Vault**: Session dan JWT token otomatis disimpan di SecureStore / Hardware Vault perangkat.
   - **Katalog & Sign Out**: Setelah login, pengguna diarahkan ke beranda. Tombol **Keluar** di bagian kanan atas header akan memicu `signOut()`, menghapus session dari vault, dan secara otomatis mengembalikan tampilan ke layar login via Route Guard.
