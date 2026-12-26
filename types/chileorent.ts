export type RentalRecord = {
  idRental: number;
  kodeBooking: string;
  idKostum?: number | null;
  namaKostum: string;
  namaPenyewa: string;
  teleponPenyewa?: string;
  tanggalMulai: string;
  durasiHari: number;
  tanggalSelesai: string;
  skemaBayar: string;
  totalDibayar: number;
  sisaTagihan: number;
  uangJaminan: number;
  statusDeposit: string;
  statusBarang: string;
  kurir: string;
  nomorResi: string;
  buktiPembayaranUri?: string | null;
  buktiPembayaranNama?: string | null;
  userId?: string | null;
  createdAt?: string;
};

export type RentalInput = Omit<RentalRecord, "idRental" | "userId" | "createdAt">;

export type RepurposingScheme = "titip_sewa" | "akuisisi_chileorent";

export type RepurposingRecord = {
  idRepurposing: number;
  kodePengajuan: string;
  namaPemilik: string;
  kategoriPemilik: string;
  karakter: string;
  seri: string;
  ukuran: string;
  skema: RepurposingScheme;
  labelSkema: string;
  hargaAwal: number;
  toleransiNego: number;
  hargaTerendah: number;
  gradePengajuan: string;
  gradeAdmin: string;
  status: string;
  statusEscrow: string;
  catatanMinus?: string;
  fotoVerifikasiUri?: string | null;
  lokasiPickup?: string | null;
  dokumenKyc?: string | null;
  namaBank?: string;
  noRekening?: string;
  userId?: string | null;
  createdAt?: string;
};

export type RepurposingInput = Omit<
  RepurposingRecord,
  "idRepurposing" | "userId" | "createdAt"
>;

export type EscrowTransaction = {
  idEscrow: number;
  kodeEscrow: string;
  jenisAlur: string;
  namaPerental: string;
  namaPemilik: string;
  nominalEscrow: number;
  nominalDeposit: number;
  statusDana: string;
  kondisiBarang: string;
  userId?: string | null;
  createdAt?: string;
};
