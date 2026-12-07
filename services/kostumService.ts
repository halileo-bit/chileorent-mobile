/* =========================================================
 * Service CRUD Database Kostum di Supabase PostgreSQL
 * Saran Aslab:
 * - Database Kostum & Login ke Supabase
 * - CRUD lengkap (Create, Read, Update, Delete) di Supabase
 * ========================================================= */

import { kostums as fallbackKostums } from "@/constants";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { Kostum, KostumInput, KostumStatus } from "@/types";

// Bentuk baris pada tabel public.kostums di Supabase PostgreSQL
interface KostumRow {
  id_kostum: number;
  nama_kostum: string;
  id_seri: number;
  id_kategori: number;
  id_ukuran: number;
  id_grade: number;
  id_pemilik: number;
  harga_sewa: number;
  status?: KostumStatus;
  deskripsi?: string | null;
  foto_verifikasi_uri?: string | null;
  lokasi_pickup?: string | null;
  dokumen_kurasi?: string | null;
  user_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

function mapRowToKostum(row: KostumRow): Kostum {
  return {
    idKostum: Number(row.id_kostum),
    namaKostum: row.nama_kostum,
    idSeri: Number(row.id_seri),
    idKategori: Number(row.id_kategori),
    idUkuran: Number(row.id_ukuran),
    idGrade: Number(row.id_grade),
    idPemilik: Number(row.id_pemilik),
    hargaSewa: Number(row.harga_sewa),
    status: row.status ?? "tersedia",
    deskripsi: row.deskripsi ?? "",
    fotoVerifikasiUri: row.foto_verifikasi_uri ?? null,
    lokasiPickup: row.lokasi_pickup ?? null,
    dokumenKurasi: row.dokumen_kurasi ?? null,
    userId: row.user_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapInputToRow(input: KostumInput) {
  return {
    nama_kostum: input.namaKostum.trim(),
    id_seri: input.idSeri,
    id_kategori: input.idKategori,
    id_ukuran: input.idUkuran,
    id_grade: input.idGrade,
    id_pemilik: input.idPemilik,
    harga_sewa: input.hargaSewa,
    status: input.status ?? "tersedia",
    deskripsi: (input.deskripsi ?? "").trim(),
    foto_verifikasi_uri: input.fotoVerifikasiUri ?? null,
    lokasi_pickup: input.lokasiPickup ?? null,
    dokumen_kurasi: input.dokumenKurasi ?? null,
  };
}

export interface KostumListResult {
  data: Kostum[];
  source: "supabase" | "fallback";
  errorMessage?: string;
}

export interface KostumSingleResult {
  data: Kostum | null;
  source: "supabase" | "fallback";
  errorMessage?: string;
}

/**
 * READ: Mengambil semua kostum dari tabel Supabase `public.kostums`.
 * Apabila Supabase belum dikonfigurasi / tabel belum tersedia / offline,
 * mengembalikan data fallback lokal agar katalog tetap dapat dilihat.
 */
export async function fetchKostums(): Promise<KostumListResult> {
  if (!isSupabaseConfigured()) {
    return {
      data: fallbackKostums,
      source: "fallback",
      errorMessage: "Kredensial Supabase belum dikonfigurasi di .env.",
    };
  }

  try {
    const { data, error } = await supabase
      .from("kostums")
      .select("*")
      .order("id_kostum", { ascending: true });

    if (error) {
      return {
        data: fallbackKostums,
        source: "fallback",
        errorMessage: error.message,
      };
    }

    const mapped = (data as KostumRow[]).map(mapRowToKostum);
    return {
      data: mapped,
      source: "supabase",
    };
  } catch (err: any) {
    return {
      data: fallbackKostums,
      source: "fallback",
      errorMessage: err?.message || "Gagal mengambil data dari Supabase.",
    };
  }
}

/**
 * READ (By ID): Mengambil satu kostum berdasarkan `id_kostum` dari Supabase.
 */
export async function fetchKostumById(
  idKostum: number
): Promise<KostumSingleResult> {
  const localMatch =
    fallbackKostums.find((item) => item.idKostum === idKostum) ?? null;

  if (!isSupabaseConfigured()) {
    return {
      data: localMatch,
      source: "fallback",
      errorMessage: "Kredensial Supabase belum dikonfigurasi.",
    };
  }

  try {
    const { data, error } = await supabase
      .from("kostums")
      .select("*")
      .eq("id_kostum", idKostum)
      .maybeSingle();

    if (error) {
      return {
        data: localMatch,
        source: "fallback",
        errorMessage: error.message,
      };
    }

    if (!data) {
      return {
        data: localMatch,
        source: localMatch ? "fallback" : "supabase",
      };
    }

    return {
      data: mapRowToKostum(data as KostumRow),
      source: "supabase",
    };
  } catch (err: any) {
    return {
      data: localMatch,
      source: "fallback",
      errorMessage: err?.message || "Gagal memuat detail kostum dari Supabase.",
    };
  }
}

/**
 * CREATE: Menyimpan kostum baru ke tabel Supabase `public.kostums`.
 */
export async function createKostum(
  input: KostumInput,
  userId?: string | null
): Promise<Kostum> {
  const payload = {
    ...mapInputToRow(input),
    ...(userId ? { user_id: userId } : {}),
  };

  const { data, error } = await supabase
    .from("kostums")
    .insert([payload])
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapRowToKostum(data as KostumRow);
}

/**
 * UPDATE: Memperbarui data kostum berdasarkan `id_kostum` di Supabase.
 */
export async function updateKostum(
  idKostum: number,
  input: Partial<KostumInput>
): Promise<Kostum> {
  const updatePayload: Record<string, unknown> = {};

  if (input.namaKostum !== undefined) {
    updatePayload.nama_kostum = input.namaKostum.trim();
  }
  if (input.idSeri !== undefined) updatePayload.id_seri = input.idSeri;
  if (input.idKategori !== undefined) {
    updatePayload.id_kategori = input.idKategori;
  }
  if (input.idUkuran !== undefined) updatePayload.id_ukuran = input.idUkuran;
  if (input.idGrade !== undefined) updatePayload.id_grade = input.idGrade;
  if (input.idPemilik !== undefined) updatePayload.id_pemilik = input.idPemilik;
  if (input.hargaSewa !== undefined) updatePayload.harga_sewa = input.hargaSewa;
  if (input.status !== undefined) updatePayload.status = input.status;
  if (input.deskripsi !== undefined) {
    updatePayload.deskripsi = input.deskripsi.trim();
  }
  if (input.fotoVerifikasiUri !== undefined) {
    updatePayload.foto_verifikasi_uri = input.fotoVerifikasiUri;
  }
  if (input.lokasiPickup !== undefined) {
    updatePayload.lokasi_pickup = input.lokasiPickup;
  }
  if (input.dokumenKurasi !== undefined) {
    updatePayload.dokumen_kurasi = input.dokumenKurasi;
  }

  const { data, error } = await supabase
    .from("kostums")
    .update(updatePayload)
    .eq("id_kostum", idKostum)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapRowToKostum(data as KostumRow);
}

/**
 * DELETE: Menghapus data kostum berdasarkan `id_kostum` dari Supabase.
 */
export async function deleteKostum(idKostum: number): Promise<void> {
  const { error } = await supabase
    .from("kostums")
    .delete()
    .eq("id_kostum", idKostum);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * SEED: Mengisi data awal 6 kostum Chileorent dari constants ke Supabase
 * menggunakan upsert agar aman dijalankan berulang kali.
 */
export async function seedInitialKostums(
  userId?: string | null
): Promise<Kostum[]> {
  const rows = fallbackKostums.map((k) => ({
    id_kostum: k.idKostum,
    nama_kostum: k.namaKostum,
    id_seri: k.idSeri,
    id_kategori: k.idKategori,
    id_ukuran: k.idUkuran,
    id_grade: k.idGrade,
    id_pemilik: k.idPemilik,
    harga_sewa: k.hargaSewa,
    status: "tersedia" as KostumStatus,
    deskripsi: `Kostum ${k.namaKostum} siap sewa di Chileorent.`,
    ...(userId ? { user_id: userId } : {}),
  }));

  const { data, error } = await supabase
    .from("kostums")
    .upsert(rows, { onConflict: "id_kostum" })
    .select()
    .order("id_kostum", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data as KostumRow[]).map(mapRowToKostum);
}
