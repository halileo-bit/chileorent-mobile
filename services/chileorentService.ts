/* =========================================================
 * Service Operasional Chileorent (Web-Aligned)
 * Mengelola tabel Supabase:
 * - public.rentals (Booking Sewa & Resi Pengiriman)
 * - public.repurposing (Pengajuan Alih Fungsi & Kurasi Grade Admin)
 * - public.escrow_transactions (Rekening Bersama & Pelepasan Dana)
 * Dilengkapi fallback lokal dari INITIAL_DATA Web Chileorent.
 * ========================================================= */

import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type {
  EscrowTransaction,
  RentalInput,
  RentalRecord,
  RepurposingInput,
  RepurposingRecord,
  RepurposingScheme,
} from "@/types";

export const FALLBACK_RENTALS: RentalRecord[] = [
  {
    idRental: 1,
    kodeBooking: "BK-2026-081",
    idKostum: 1,
    namaKostum: "Frieren - Beyond Journey's End (Size M)",
    namaPenyewa: "Alisa Putri",
    teleponPenyewa: "0812-3456-7890",
    tanggalMulai: "2026-09-24",
    durasiHari: 3,
    tanggalSelesai: "2026-09-27",
    skemaBayar: "Lunas 100%",
    totalDibayar: 240000,
    sisaTagihan: 0,
    uangJaminan: 100000,
    statusDeposit: "Tertahan di Escrow (Refund Saat Barang Tiba)",
    statusBarang: "Sedang Dipakai",
    kurir: "JNE Express",
    nomorResi: "JNE-882910481",
  },
  {
    idRental: 2,
    kodeBooking: "BK-2026-094",
    idKostum: 2,
    namaKostum: "Raiden Shogun (Baal) Archon Uwowo (Size S)",
    namaPenyewa: "Alisa Putri",
    teleponPenyewa: "0812-3456-7890",
    tanggalMulai: "2026-10-10",
    durasiHari: 3,
    tanggalSelesai: "2026-10-12",
    skemaBayar: "DP 30% Kunci Tanggal",
    totalDibayar: 42000,
    sisaTagihan: 98000,
    uangJaminan: 0,
    statusDeposit: "Bebas Deposit (Akun Terverifikasi)",
    statusBarang: "Booking Terkunci",
    kurir: "SiCepat Halu",
    nomorResi: "Menunggu Pengiriman H-1",
  },
];

export const FALLBACK_REPURPOSING: RepurposingRecord[] = [
  {
    idRepurposing: 1,
    kodePengajuan: "AF-2026-012",
    namaPemilik: "Sakura Wardrobe (Eks Rental Bandung)",
    kategoriPemilik: "Pemilik Usaha Rental Tutup",
    karakter: "Raiden Shogun Uwowo",
    seri: "Genshin Impact",
    ukuran: "S",
    skema: "akuisisi_chileorent",
    labelSkema: "Akuisisi Langsung oleh Chileorent",
    hargaAwal: 1200000,
    toleransiNego: 8,
    hargaTerendah: 1104000,
    gradePengajuan: "A",
    gradeAdmin: "Grade A (95%)",
    status: "Disetujui Chileorent",
    statusEscrow: "Dana Ditransfer ke Rekening Penjual",
  },
  {
    idRepurposing: 2,
    kodePengajuan: "AF-2026-018",
    namaPemilik: "Sakura Wardrobe (Eks Rental Bandung)",
    kategoriPemilik: "Pemilik Usaha Rental Tutup",
    karakter: "Kafka Honkai Star Rail",
    seri: "Honkai: Star Rail",
    ukuran: "M",
    skema: "titip_sewa",
    labelSkema: "Titip Sewa (Bagi Hasil 70:30)",
    hargaAwal: 150000,
    toleransiNego: 4,
    hargaTerendah: 144000,
    gradePengajuan: "A",
    gradeAdmin: "Menunggu Kurasi Fisik Admin",
    status: "Proses Verifikasi Fisik",
    statusEscrow: "Menunggu Review Admin",
  },
];

export const FALLBACK_ESCROW: EscrowTransaction[] = [
  {
    idEscrow: 1,
    kodeEscrow: "ESC-8841",
    jenisAlur: "Sewa Kostum",
    namaPerental: "Alisa Putri",
    namaPemilik: "Kurogane Rental (Toko Kami)",
    nominalEscrow: 240000,
    nominalDeposit: 100000,
    statusDana: "Menunggu Approval Admin",
    kondisiBarang: "Barang Kembali Aman",
  },
  {
    idEscrow: 2,
    kodeEscrow: "ESC-8849",
    jenisAlur: "Akuisisi Alih Fungsi",
    namaPerental: "Pihak Chileorent",
    namaPemilik: "Sakura Wardrobe",
    nominalEscrow: 1104000,
    nominalDeposit: 0,
    statusDana: "Selesai Dicairkan",
    kondisiBarang: "Barang Diterima Gudang",
  },
];

function mapRentalRow(r: any): RentalRecord {
  return {
    idRental: Number(r.id_rental),
    kodeBooking: r.kode_booking,
    idKostum: r.id_kostum ? Number(r.id_kostum) : null,
    namaKostum: r.nama_kostum,
    namaPenyewa: r.nama_penyewa,
    teleponPenyewa: r.telepon_penyewa ?? "",
    tanggalMulai: r.tanggal_mulai,
    durasiHari: Number(r.durasi_hari || 3),
    tanggalSelesai: r.tanggal_selesai,
    skemaBayar: r.skema_bayar,
    totalDibayar: Number(r.total_dibayar || 0),
    sisaTagihan: Number(r.sisa_tagihan || 0),
    uangJaminan: Number(r.uang_jaminan || 0),
    statusDeposit: r.status_deposit,
    statusBarang: r.status_barang,
    kurir: r.kurir,
    nomorResi: r.nomor_resi,
    userId: r.user_id ?? null,
    createdAt: r.created_at,
  };
}

function mapRepurposingRow(r: any): RepurposingRecord {
  return {
    idRepurposing: Number(r.id_repurposing),
    kodePengajuan: r.kode_pengajuan,
    namaPemilik: r.nama_pemilik,
    kategoriPemilik: r.kategori_pemilik,
    karakter: r.karakter,
    seri: r.seri,
    ukuran: r.ukuran || "M",
    skema: r.skema as RepurposingScheme,
    labelSkema: r.label_skema,
    hargaAwal: Number(r.harga_awal || 0),
    toleransiNego: Number(r.toleransi_nego || 0),
    hargaTerendah: Number(r.harga_terendah || 0),
    gradePengajuan: r.grade_pengajuan || "A",
    gradeAdmin: r.grade_admin || "Menunggu Kurasi Fisik Admin",
    status: r.status,
    statusEscrow: r.status_escrow,
    catatanMinus: r.catatan_minus ?? "",
    fotoVerifikasiUri: r.foto_verifikasi_uri ?? null,
    lokasiPickup: r.lokasi_pickup ?? null,
    dokumenKyc: r.dokumen_kyc ?? null,
    userId: r.user_id ?? null,
    createdAt: r.created_at,
  };
}

function mapEscrowRow(r: any): EscrowTransaction {
  return {
    idEscrow: Number(r.id_escrow),
    kodeEscrow: r.kode_escrow,
    jenisAlur: r.jenis_alur,
    namaPerental: r.nama_perental,
    namaPemilik: r.nama_pemilik,
    nominalEscrow: Number(r.nominal_escrow || 0),
    nominalDeposit: Number(r.nominal_deposit || 0),
    statusDana: r.status_dana,
    kondisiBarang: r.kondisi_barang,
    userId: r.user_id ?? null,
    createdAt: r.created_at,
  };
}

export async function fetchRentals(): Promise<{
  data: RentalRecord[];
  source: "supabase" | "fallback";
}> {
  if (!isSupabaseConfigured()) {
    return { data: FALLBACK_RENTALS, source: "fallback" };
  }
  try {
    const { data, error } = await supabase
      .from("rentals")
      .select("*")
      .order("id_rental", { ascending: false });
    if (error) return { data: FALLBACK_RENTALS, source: "fallback" };
    return { data: (data || []).map(mapRentalRow), source: "supabase" };
  } catch {
    return { data: FALLBACK_RENTALS, source: "fallback" };
  }
}

export async function createRentalBooking(
  input: RentalInput,
  ownerName: string,
  userId?: string | null
): Promise<RentalRecord> {
  const { data, error } = await supabase
    .from("rentals")
    .insert([
      {
        kode_booking: input.kodeBooking,
        id_kostum: input.idKostum ?? null,
        nama_kostum: input.namaKostum,
        nama_penyewa: input.namaPenyewa,
        telepon_penyewa: input.teleponPenyewa ?? "",
        tanggal_mulai: input.tanggalMulai,
        durasi_hari: input.durasiHari,
        tanggal_selesai: input.tanggalSelesai,
        skema_bayar: input.skemaBayar,
        total_dibayar: input.totalDibayar,
        sisa_tagihan: input.sisaTagihan,
        uang_jaminan: input.uangJaminan,
        status_deposit: input.statusDeposit,
        status_barang: input.statusBarang,
        kurir: input.kurir,
        nomor_resi: input.nomorResi,
        ...(userId ? { user_id: userId } : {}),
      },
    ])
    .select()
    .single();

  if (error) throw new Error(error.message);

  // Otomatis catat dana masuk ke rekening bersama Escrow (sesuai ChileoDB.addRental di Web)
  await supabase.from("escrow_transactions").insert([
    {
      kode_escrow: "ESC-" + Math.floor(1000 + Math.random() * 9000),
      jenis_alur: "Sewa Kostum",
      nama_perental: input.namaPenyewa,
      nama_pemilik: ownerName,
      nominal_escrow: input.totalDibayar,
      nominal_deposit: input.uangJaminan,
      status_dana: "Menunggu Approval Admin",
      kondisi_barang: "Kostum Siap Kirim",
      ...(userId ? { user_id: userId } : {}),
    },
  ]);

  return mapRentalRow(data);
}

export async function updateRentalTracking(
  idRental: number,
  nomorResi: string,
  statusBarang: string = "Sedang Dikirim via Kurir"
): Promise<RentalRecord> {
  const { data, error } = await supabase
    .from("rentals")
    .update({
      nomor_resi: nomorResi.trim(),
      status_barang: statusBarang,
    })
    .eq("id_rental", idRental)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return mapRentalRow(data);
}

export async function fetchRepurposing(): Promise<{
  data: RepurposingRecord[];
  source: "supabase" | "fallback";
}> {
  if (!isSupabaseConfigured()) {
    return { data: FALLBACK_REPURPOSING, source: "fallback" };
  }
  try {
    const { data, error } = await supabase
      .from("repurposing")
      .select("*")
      .order("id_repurposing", { ascending: false });
    if (error) return { data: FALLBACK_REPURPOSING, source: "fallback" };
    return { data: (data || []).map(mapRepurposingRow), source: "supabase" };
  } catch {
    return { data: FALLBACK_REPURPOSING, source: "fallback" };
  }
}

export async function createRepurposingSubmission(
  input: RepurposingInput,
  userId?: string | null
): Promise<RepurposingRecord> {
  const { data, error } = await supabase
    .from("repurposing")
    .insert([
      {
        kode_pengajuan: input.kodePengajuan,
        nama_pemilik: input.namaPemilik,
        kategori_pemilik: input.kategoriPemilik,
        karakter: input.karakter,
        seri: input.seri,
        ukuran: input.ukuran,
        skema: input.skema,
        label_skema: input.labelSkema,
        harga_awal: input.hargaAwal,
        toleransi_nego: input.toleransiNego,
        harga_terendah: input.hargaTerendah,
        grade_pengajuan: input.gradePengajuan,
        grade_admin: input.gradeAdmin,
        status: input.status,
        status_escrow: input.statusEscrow,
        catatan_minus: input.catatanMinus ?? "",
        foto_verifikasi_uri: input.fotoVerifikasiUri ?? null,
        lokasi_pickup: input.lokasiPickup ?? null,
        dokumen_kyc: input.dokumenKyc ?? null,
        ...(userId ? { user_id: userId } : {}),
      },
    ])
    .select()
    .single();

  if (error) throw new Error(error.message);
  return mapRepurposingRow(data);
}

export async function updateRepurposingCurator(
  idRepurposing: number,
  gradeAdmin: string,
  status: string
): Promise<RepurposingRecord> {
  const { data, error } = await supabase
    .from("repurposing")
    .update({
      grade_admin: gradeAdmin,
      status,
      status_escrow: status.includes("Disetujui")
        ? "Terverifikasi & Listing Aktif"
        : "Menunggu Perbaikan Penjual",
    })
    .eq("id_repurposing", idRepurposing)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return mapRepurposingRow(data);
}

export async function fetchEscrowTransactions(): Promise<{
  data: EscrowTransaction[];
  source: "supabase" | "fallback";
}> {
  if (!isSupabaseConfigured()) {
    return { data: FALLBACK_ESCROW, source: "fallback" };
  }
  try {
    const { data, error } = await supabase
      .from("escrow_transactions")
      .select("*")
      .order("id_escrow", { ascending: false });
    if (error) return { data: FALLBACK_ESCROW, source: "fallback" };
    return { data: (data || []).map(mapEscrowRow), source: "supabase" };
  } catch {
    return { data: FALLBACK_ESCROW, source: "fallback" };
  }
}

export async function releaseEscrowTransaction(
  idEscrow: number
): Promise<EscrowTransaction> {
  const { data, error } = await supabase
    .from("escrow_transactions")
    .update({
      status_dana: "Dana Dilepas & Refund Selesai",
    })
    .eq("id_escrow", idEscrow)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return mapEscrowRow(data);
}

export function generateBookingCode(): string {
  return "BK-2026-" + Math.floor(100 + Math.random() * 900);
}

export function generateRepurposingCode(): string {
  return "AF-2026-" + Math.floor(100 + Math.random() * 900);
}

export function generateResiNumber(): string {
  return "JNE-" + Math.floor(100000000 + Math.random() * 900000000);
}

