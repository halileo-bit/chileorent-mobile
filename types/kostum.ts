export type KostumStatus = "tersedia" | "disewa" | "alih_fungsi" | "nonaktif";

export type Kostum = {
    idKostum: number;
    namaKostum: string;
    idSeri: number;
    idKategori: number;
    idUkuran: number;
    idGrade: number;
    idPemilik: number;
    hargaSewa: number;
    status?: KostumStatus;
    deskripsi?: string;
    fotoVerifikasiUri?: string | null;
    lokasiPickup?: string | null;
    dokumenKurasi?: string | null;
    userId?: string | null;
    createdAt?: string;
    updatedAt?: string;
};

export type KostumInput = {
    namaKostum: string;
    idSeri: number;
    idKategori: number;
    idUkuran: number;
    idGrade: number;
    idPemilik: number;
    hargaSewa: number;
    status?: KostumStatus;
    deskripsi?: string;
    fotoVerifikasiUri?: string | null;
    lokasiPickup?: string | null;
    dokumenKurasi?: string | null;
};
