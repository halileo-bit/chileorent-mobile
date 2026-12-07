/* =========================================================
 * Service CRUD Database Kostum di Supabase PostgreSQL
 * Mengikuti struktur data/costumes.json (Web Chileorent) & Modul 2-5
 * ========================================================= */

import { kostums as fallbackKostums } from "@/constants";
import {
  getGrade,
  getKategori,
  getPemilik,
  getSeri,
  getUkuran,
} from "@/functions";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type {
  Kostum,
  KostumGenderKey,
  KostumGradeKey,
  KostumInput,
  KostumKategoriKey,
  KostumStatus,
  KostumUkuranKey,
} from "@/types";

interface KostumRow {
  id_kostum: number;
  kode_kostum?: string | null;
  nama_kostum: string;
  karakter?: string | null;
  seri?: string | null;
  kategori?: KostumKategoriKey | null;
  ukuran?: KostumUkuranKey | null;
  gender?: KostumGenderKey | null;
  grade?: KostumGradeKey | null;
  pemilik?: string | null;
  id_seri: number;
  id_kategori: number;
  id_ukuran: number;
  id_grade: number;
  id_pemilik: number;
  harga_sewa: number;
  kelengkapan?: string[] | null;
  rating?: number | null;
  jumlah_sewa?: number | null;
  gambar_url?: string | null;
  status?: KostumStatus;
  deskripsi?: string | null;
  foto_verifikasi_uri?: string | null;
  lokasi_pickup?: string | null;
  dokumen_kurasi?: string | null;
  user_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

function kategoriFromId(idKategori: number): KostumKategoriKey {
  switch (idKategori) {
    case 1:
      return "anime";
    case 2:
      return "game";
    case 3:
      return "vtuber";
    case 4:
      return "tokusatsu";
    default:
      return "original";
  }
}

function ukuranFromId(idUkuran: number): KostumUkuranKey {
  switch (idUkuran) {
    case 1:
      return "S";
    case 2:
      return "M";
    case 3:
      return "L";
    case 4:
      return "XL";
    default:
      return "Custom";
  }
}

function gradeFromId(idGrade: number): KostumGradeKey {
  if (idGrade === 2) return "B";
  if (idGrade === 3) return "C";
  return "A";
}

function mapRowToKostum(row: KostumRow): Kostum {
  const idSeri = Number(row.id_seri || 1);
  const idKategori = Number(row.id_kategori || 1);
  const idUkuran = Number(row.id_ukuran || 2);
  const idGrade = Number(row.id_grade || 1);
  const idPemilik = Number(row.id_pemilik || 1);

  return {
    idKostum: Number(row.id_kostum),
    kodeKostum: row.kode_kostum ?? `c${row.id_kostum}`,
    namaKostum: row.nama_kostum,
    karakter: row.karakter || row.nama_kostum.split(" - ")[0],
    seri: row.seri || getSeri(idSeri),
    kategori: row.kategori || kategoriFromId(idKategori),
    ukuran: row.ukuran || ukuranFromId(idUkuran),
    gender: row.gender || "unisex",
    grade: row.grade || gradeFromId(idGrade),
    pemilik: row.pemilik || getPemilik(idPemilik),
    idSeri,
    idKategori,
    idUkuran,
    idGrade,
    idPemilik,
    hargaSewa: Number(row.harga_sewa),
    kelengkapan: row.kelengkapan ?? ["wig", "accessories"],
    rating: Number(row.rating ?? 4.9),
    jumlahSewa: Number(row.jumlah_sewa ?? 0),
    gambarUrl: row.gambar_url ?? null,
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
  const seriLabel = input.seri?.trim() || getSeri(input.idSeri);
  const kategoriKey = input.kategori || kategoriFromId(input.idKategori);
  const ukuranKey =
    input.ukuran ||
    (getUkuran(input.idUkuran) as KostumUkuranKey) ||
    ukuranFromId(input.idUkuran);
  const gradeKey = input.grade || gradeFromId(input.idGrade);
  const pemilikLabel =
    input.pemilik?.trim() || getPemilik(input.idPemilik) || getKategori(input.idKategori);

  return {
    nama_kostum: input.namaKostum.trim(),
    karakter: (input.karakter ?? input.namaKostum.split(" - ")[0]).trim(),
    seri: seriLabel,
    kategori: kategoriKey,
    ukuran: ukuranKey,
    gender: input.gender ?? "unisex",
    grade: gradeKey,
    pemilik: pemilikLabel,
    id_seri: input.idSeri,
    id_kategori: input.idKategori,
    id_ukuran: input.idUkuran,
    id_grade: input.idGrade,
    id_pemilik: input.idPemilik,
    harga_sewa: input.hargaSewa,
    kelengkapan: input.kelengkapan ?? ["wig", "accessories"],
    rating: input.rating ?? 5.0,
    jumlah_sewa: input.jumlahSewa ?? 0,
    gambar_url: input.gambarUrl ?? null,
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

export async function updateKostum(
  idKostum: number,
  input: Partial<KostumInput>
): Promise<Kostum> {
  const updatePayload: Record<string, unknown> = {};

  if (input.namaKostum !== undefined) {
    updatePayload.nama_kostum = input.namaKostum.trim();
  }
  if (input.karakter !== undefined) {
    updatePayload.karakter = input.karakter.trim();
  }
  if (input.seri !== undefined) updatePayload.seri = input.seri.trim();
  if (input.kategori !== undefined) updatePayload.kategori = input.kategori;
  if (input.ukuran !== undefined) updatePayload.ukuran = input.ukuran;
  if (input.gender !== undefined) updatePayload.gender = input.gender;
  if (input.grade !== undefined) updatePayload.grade = input.grade;
  if (input.pemilik !== undefined) updatePayload.pemilik = input.pemilik.trim();
  if (input.idSeri !== undefined) {
    updatePayload.id_seri = input.idSeri;
    if (input.seri === undefined) updatePayload.seri = getSeri(input.idSeri);
  }
  if (input.idKategori !== undefined) {
    updatePayload.id_kategori = input.idKategori;
    if (input.kategori === undefined) {
      updatePayload.kategori = kategoriFromId(input.idKategori);
    }
  }
  if (input.idUkuran !== undefined) {
    updatePayload.id_ukuran = input.idUkuran;
    if (input.ukuran === undefined) {
      updatePayload.ukuran = ukuranFromId(input.idUkuran);
    }
  }
  if (input.idGrade !== undefined) {
    updatePayload.id_grade = input.idGrade;
    if (input.grade === undefined) {
      updatePayload.grade = gradeFromId(input.idGrade);
    }
  }
  if (input.idPemilik !== undefined) {
    updatePayload.id_pemilik = input.idPemilik;
    if (input.pemilik === undefined) {
      updatePayload.pemilik = getPemilik(input.idPemilik);
    }
  }
  if (input.hargaSewa !== undefined) updatePayload.harga_sewa = input.hargaSewa;
  if (input.kelengkapan !== undefined) {
    updatePayload.kelengkapan = input.kelengkapan;
  }
  if (input.gambarUrl !== undefined) updatePayload.gambar_url = input.gambarUrl;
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

export async function deleteKostum(idKostum: number): Promise<void> {
  const { error } = await supabase
    .from("kostums")
    .delete()
    .eq("id_kostum", idKostum);

  if (error) {
    throw new Error(error.message);
  }
}

export async function seedInitialKostums(
  userId?: string | null
): Promise<Kostum[]> {
  const rows = fallbackKostums.map((k) => ({
    id_kostum: k.idKostum,
    kode_kostum: k.kodeKostum ?? `c${k.idKostum}`,
    nama_kostum: k.namaKostum,
    karakter: k.karakter ?? k.namaKostum.split(" - ")[0],
    seri: k.seri ?? getSeri(k.idSeri),
    kategori: k.kategori ?? kategoriFromId(k.idKategori),
    ukuran: k.ukuran ?? ukuranFromId(k.idUkuran),
    gender: k.gender ?? "unisex",
    grade: k.grade ?? gradeFromId(k.idGrade),
    pemilik: k.pemilik ?? getPemilik(k.idPemilik),
    id_seri: k.idSeri,
    id_kategori: k.idKategori,
    id_ukuran: k.idUkuran,
    id_grade: k.idGrade,
    id_pemilik: k.idPemilik,
    harga_sewa: k.hargaSewa,
    kelengkapan: k.kelengkapan ?? ["wig", "accessories"],
    rating: k.rating ?? 4.9,
    jumlah_sewa: k.jumlahSewa ?? 0,
    gambar_url: k.gambarUrl ?? null,
    status: k.status ?? "tersedia",
    deskripsi:
      k.deskripsi ??
      `Kostum ${k.namaKostum} (${getGrade(k.idGrade)}) siap sewa di Chileorent.`,
    lokasi_pickup: k.lokasiPickup ?? "Bandung - Kurogane Hub",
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
