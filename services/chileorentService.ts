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
    namaBank: "BCA",
    noRekening: "8810293847",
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
    namaBank: "Mandiri",
    noRekening: "1300019283746",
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
  const rawDeposit =
    typeof r.status_deposit === "string" ? r.status_deposit : "";
  const proofMatch = rawDeposit.match(/\[Bukti:\s*(.*?)\s*\|\s*(.*?)\]/);
  const cleanDeposit = rawDeposit
    .replace(/\s*\[Bukti:\s*.*?\s*\|\s*.*?\]/, "")
    .trim();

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
    statusDeposit: cleanDeposit,
    statusBarang: r.status_barang,
    kurir: r.kurir,
    nomorResi: r.nomor_resi,
    buktiPembayaranUri: r.bukti_pembayaran_uri || proofMatch?.[2] || null,
    buktiPembayaranNama: r.bukti_pembayaran_nama || proofMatch?.[1] || null,
    userId: r.user_id ?? null,
    createdAt: r.created_at,
  };
}

function mapRepurposingRow(r: any): RepurposingRecord {
  const rawDoc = typeof r.dokumen_kyc === "string" ? r.dokumen_kyc : "";
  const payoutMatch = rawDoc.match(/\[Rekening:\s*(.*?)\s*\|\s*(.*?)\]/);
  const cleanDoc = rawDoc
    .replace(/\s*\[Rekening:\s*.*?\s*\|\s*.*?\]/, "")
    .trim();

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
    dokumenKyc: cleanDoc || null,
    namaBank: r.nama_bank || payoutMatch?.[1] || "",
    noRekening: r.no_rekening || payoutMatch?.[2] || "",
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

export async function fetchRentals(options?: {
  userId?: string | null;
  includeAll?: boolean;
}): Promise<{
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
    const mapped = (data || []).map(mapRentalRow);
    const filtered =
      !options?.includeAll && options?.userId
        ? mapped.filter((r) => !r.userId || r.userId === options.userId)
        : mapped;
    return { data: filtered, source: "supabase" };
  } catch {
    return { data: FALLBACK_RENTALS, source: "fallback" };
  }
}

export async function createRentalBooking(
  input: RentalInput,
  ownerName: string,
  userId?: string | null
): Promise<RentalRecord> {
  const proofUri = input.buktiPembayaranUri ?? null;
  const proofName = input.buktiPembayaranNama ?? null;
  const basePayload = {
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
  };

  let insertedRow: any = null;
  const firstAttempt = await supabase
    .from("rentals")
    .insert([
      {
        ...basePayload,
        bukti_pembayaran_uri: proofUri,
        bukti_pembayaran_nama: proofName,
      },
    ])
    .select()
    .single();

  if (!firstAttempt.error) {
    insertedRow = firstAttempt.data;
  } else {
    const errMsg = firstAttempt.error.message.toLowerCase();
    const missingProofCols =
      firstAttempt.error.code === "PGRST204" ||
      errMsg.includes("bukti_pembayaran");
    if (!missingProofCols) {
      throw new Error(firstAttempt.error.message);
    }

    const encodedProof = proofUri
      ? ` [Bukti: ${proofName || "bukti-bayar.jpg"} | ${proofUri}]`
      : "";
    const fallbackAttempt = await supabase
      .from("rentals")
      .insert([
        {
          ...basePayload,
          status_deposit: `${input.statusDeposit}${encodedProof}`,
        },
      ])
      .select()
      .single();

    if (fallbackAttempt.error) {
      throw new Error(fallbackAttempt.error.message);
    }
    insertedRow = fallbackAttempt.data;
  }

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

  // Sinkronkan counter jumlah_sewa kostum jika ID kostum tersedia
  if (input.idKostum) {
    try {
      const { data: kostumRow } = await supabase
        .from("kostums")
        .select("jumlah_sewa")
        .eq("id_kostum", input.idKostum)
        .single();
      if (kostumRow) {
        await supabase
          .from("kostums")
          .update({ jumlah_sewa: Number(kostumRow.jumlah_sewa || 0) + 1 })
          .eq("id_kostum", input.idKostum);
      }
    } catch {
      // Tetap lanjut bila kolom belum tersinkron
    }
  }

  return mapRentalRow(insertedRow);
}

export async function settleRentalRemainingBill(
  rental: RentalRecord,
  userId?: string | null,
  paymentProof?: { uri: string; name: string } | null
): Promise<RentalRecord> {
  const updatedPaid = (rental.totalDibayar || 0) + (rental.sisaTagihan || 0);
  const updatePayload: Record<string, unknown> = {
    total_dibayar: updatedPaid,
    sisa_tagihan: 0,
    skema_bayar: "Lunas (Pelunasan DP)",
  };

  if (paymentProof) {
    updatePayload.bukti_pembayaran_uri = paymentProof.uri;
    updatePayload.bukti_pembayaran_nama = paymentProof.name;
  }

  let updatedRow: any = null;
  const firstAttempt = await supabase
    .from("rentals")
    .update(updatePayload)
    .eq("id_rental", rental.idRental)
    .select()
    .single();

  if (!firstAttempt.error) {
    updatedRow = firstAttempt.data;
  } else {
    const errMsg = firstAttempt.error.message.toLowerCase();
    const missingProofCols =
      firstAttempt.error.code === "PGRST204" ||
      errMsg.includes("bukti_pembayaran");
    if (!missingProofCols) {
      throw new Error(firstAttempt.error.message);
    }

    const encodedProof = paymentProof
      ? ` [Bukti: ${paymentProof.name || "bukti-pelunasan.jpg"} | ${paymentProof.uri}]`
      : "";
    const fallbackAttempt = await supabase
      .from("rentals")
      .update({
        total_dibayar: updatedPaid,
        sisa_tagihan: 0,
        skema_bayar: "Lunas (Pelunasan DP)",
        ...(encodedProof
          ? { status_deposit: `${rental.statusDeposit}${encodedProof}` }
          : {}),
      })
      .eq("id_rental", rental.idRental)
      .select()
      .single();

    if (fallbackAttempt.error) {
      throw new Error(fallbackAttempt.error.message);
    }
    updatedRow = fallbackAttempt.data;
  }

  if (rental.sisaTagihan > 0) {
    await supabase.from("escrow_transactions").insert([
      {
        kode_escrow: "ESC-" + Math.floor(1000 + Math.random() * 9000),
        jenis_alur: `Pelunasan DP (${rental.kodeBooking})`,
        nama_perental: rental.namaPenyewa,
        nama_pemilik: "Kurogane Rental (Mitra)",
        nominal_escrow: rental.sisaTagihan,
        nominal_deposit: 0,
        status_dana: "Menunggu Approval Admin",
        kondisi_barang: rental.statusBarang,
        ...(userId ? { user_id: userId } : {}),
      },
    ]);
  }

  return mapRentalRow(updatedRow);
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

export async function updateRentalStatus(
  idRental: number,
  statusBarang: string
): Promise<RentalRecord> {
  const { data, error } = await supabase
    .from("rentals")
    .update({ status_barang: statusBarang })
    .eq("id_rental", idRental)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return mapRentalRow(data);
}

export async function fetchRepurposing(options?: {
  userId?: string | null;
  includeAll?: boolean;
}): Promise<{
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
    const mapped = (data || []).map(mapRepurposingRow);
    const filtered =
      !options?.includeAll && options?.userId
        ? mapped.filter((r) => !r.userId || r.userId === options.userId)
        : mapped;
    return { data: filtered, source: "supabase" };
  } catch {
    return { data: FALLBACK_REPURPOSING, source: "fallback" };
  }
}

export async function createRepurposingSubmission(
  input: RepurposingInput,
  userId?: string | null
): Promise<RepurposingRecord> {
  const bankName = (input.namaBank ?? "").trim();
  const accountNo = (input.noRekening ?? "").trim();
  const basePayload = {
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
  };

  const firstAttempt = await supabase
    .from("repurposing")
    .insert([
      {
        ...basePayload,
        nama_bank: bankName,
        no_rekening: accountNo,
      },
    ])
    .select()
    .single();

  if (!firstAttempt.error) {
    return mapRepurposingRow(firstAttempt.data);
  }

  const errMsg = firstAttempt.error.message.toLowerCase();
  const missingBankColumns =
    firstAttempt.error.code === "PGRST204" ||
    errMsg.includes("nama_bank") ||
    errMsg.includes("no_rekening");

  if (!missingBankColumns) {
    throw new Error(firstAttempt.error.message);
  }

  const encodedPayout =
    bankName || accountNo ? `[Rekening: ${bankName} | ${accountNo}]` : "";
  const combinedDoc = [input.dokumenKyc?.trim(), encodedPayout]
    .filter(Boolean)
    .join(" ");

  const fallbackAttempt = await supabase
    .from("repurposing")
    .insert([
      {
        ...basePayload,
        dokumen_kyc: combinedDoc || null,
      },
    ])
    .select()
    .single();

  if (fallbackAttempt.error) throw new Error(fallbackAttempt.error.message);
  return mapRepurposingRow(fallbackAttempt.data);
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

export async function publishRepurposingToKostum(
  item: RepurposingRecord,
  userId?: string | null
): Promise<void> {
  const hargaSewa =
    item.skema === "titip_sewa"
      ? item.hargaAwal
      : Math.max(85000, Math.round((item.hargaAwal * 0.12) / 5000) * 5000);
  const gradeLetter = item.gradeAdmin.includes("B")
    ? "B"
    : item.gradeAdmin.includes("C")
      ? "C"
      : "A";

  const { error } = await supabase.from("kostums").insert([
    {
      kode_kostum: item.kodePengajuan.toLowerCase(),
      nama_kostum: `${item.karakter} - ${item.seri}`,
      karakter: item.karakter,
      seri: item.seri,
      kategori: "anime",
      ukuran: ["S", "M", "L", "XL", "Custom"].includes(item.ukuran)
        ? item.ukuran
        : "M",
      gender: "unisex",
      grade: gradeLetter,
      pemilik: item.namaPemilik,
      id_seri: 1,
      id_kategori: 1,
      id_ukuran: 2,
      id_grade: gradeLetter === "B" ? 2 : gradeLetter === "C" ? 3 : 1,
      id_pemilik: 2,
      harga_sewa: hargaSewa,
      kelengkapan: ["wig", "accessories"],
      rating: 4.9,
      jumlah_sewa: 0,
      status: "tersedia",
      deskripsi:
        item.catatanMinus?.trim() ||
        `Kostum alih fungsi (${item.labelSkema}) · Kurasi ${item.gradeAdmin}`,
      lokasi_pickup: item.lokasiPickup ?? "Bandung Hub",
      dokumen_kurasi: item.dokumenKyc ?? item.kodePengajuan,
      ...(userId ? { user_id: userId } : {}),
    },
  ]);

  if (error) throw new Error(error.message);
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
      kondisi_barang: "Barang Kembali Aman",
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

