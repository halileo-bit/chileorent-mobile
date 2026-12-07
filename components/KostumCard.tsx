/* =================== TABLE OF CONTENT ================= 
1.1: Import Section
1.2: Props Declaration
1.3: Default Function
    2.1: Main Render (Selaras Kartu Katalog Web Chileorent)
========================================================= */

// 1.1: Import Section
import {
  formatRupiah,
  getGrade,
  getKategori,
  getPemilik,
  getSeri,
  getUkuran,
} from "@/functions";
import { kostumStyles } from "@/styles";
import type { Kostum } from "@/types";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

// 1.2: Props Declaration
type Props = {
  kostum: Kostum;
  onPress: () => void;
};

// 1.3: Default Function
export default function KostumCard({ kostum, onPress }: Props) {
  const gradeLetter =
    kostum.grade || (kostum.idGrade === 2 ? "B" : kostum.idGrade === 3 ? "C" : "A");
  const sizeLabel = kostum.ukuran || getUkuran(kostum.idUkuran);
  const seriLabel = kostum.seri || getSeri(kostum.idSeri);
  const kategoriLabel = kostum.kategori
    ? kostum.kategori.toUpperCase()
    : getKategori(kostum.idKategori);
  const pemilikLabel = kostum.pemilik || getPemilik(kostum.idPemilik);

  const statusColor =
    kostum.status === "disewa"
      ? { bg: "#fef3c7", fg: "#b45309" }
      : kostum.status === "alih_fungsi"
        ? { bg: "#e0e7ff", fg: "#4338ca" }
        : kostum.status === "nonaktif"
          ? { bg: "#f1f5f9", fg: "#475569" }
          : { bg: "#dcfce7", fg: "#166534" };

  return (
    <Pressable onPress={onPress}>
      <View style={[kostumStyles.card, cardStyles.cardShell]}>
        {/* Thumbnail Foto Kostum + Badge Grade & Size (sesuai Web Catalog Card) */}
        {kostum.gambarUrl ? (
          <View style={cardStyles.imageWrapper}>
            <Image
              source={{ uri: kostum.gambarUrl }}
              style={cardStyles.image}
              resizeMode="cover"
            />
            <View
              style={[
                cardStyles.gradeBadge,
                {
                  backgroundColor:
                    gradeLetter === "A"
                      ? "#059669"
                      : gradeLetter === "B"
                        ? "#2563eb"
                        : "#d97706",
                },
              ]}
            >
              <Text style={cardStyles.gradeBadgeText}>
                Grade {gradeLetter}
              </Text>
            </View>
            <View style={cardStyles.sizeBadge}>
              <Text style={cardStyles.sizeBadgeText}>Size {sizeLabel}</Text>
            </View>
          </View>
        ) : null}

        <View style={cardStyles.topMetaRow}>
          <Text style={cardStyles.seriesLabel}>
            {seriLabel} · {kategoriLabel}
          </Text>
          {kostum.status ? (
            <View
              style={[
                cardStyles.statusPill,
                { backgroundColor: statusColor.bg },
              ]}
            >
              <Text
                style={[cardStyles.statusPillText, { color: statusColor.fg }]}
              >
                {kostum.status.replace("_", " ")}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={cardStyles.titleText}>
          {kostum.namaKostum} (Size {sizeLabel})
        </Text>

        <Text style={cardStyles.infoLine}>
          Kondisi: {getGrade(kostum.idGrade)}
        </Text>

        <Text style={cardStyles.infoLine}>
          Pemilik: {pemilikLabel}
          {kostum.rating ? ` · ★ ${kostum.rating.toFixed(1)}` : ""}
          {kostum.jumlahSewa ? ` (${kostum.jumlahSewa}x sewa)` : ""}
        </Text>

        {kostum.kelengkapan && kostum.kelengkapan.length > 0 ? (
          <Text style={cardStyles.includesLine}>
            Kelengkapan: {kostum.kelengkapan.join(", ")}
          </Text>
        ) : null}

        {kostum.lokasiPickup ? (
          <Text style={cardStyles.pickupLine}>
            📍 Pickup/COD: {kostum.lokasiPickup}
          </Text>
        ) : null}

        <View style={cardStyles.bottomRow}>
          <View>
            <Text style={cardStyles.priceValue}>
              {formatRupiah(kostum.hargaSewa)}
              <Text style={cardStyles.priceUnit}> / 3 Hari</Text>
            </Text>
          </View>
          <View style={cardStyles.rentBtn}>
            <Text style={cardStyles.rentBtnText}>Sewa / Detail →</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const cardStyles = StyleSheet.create({
  cardShell: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  imageWrapper: {
    position: "relative",
    marginBottom: 10,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#e2e8f0",
  },
  image: {
    width: "100%",
    height: 170,
  },
  gradeBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  gradeBadgeText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
  sizeBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "rgba(255,255,255,0.92)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sizeBadgeText: {
    color: "#1e293b",
    fontSize: 11,
    fontWeight: "700",
  },
  topMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
    gap: 8,
  },
  seriesLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#4f46e5",
    textTransform: "uppercase",
    flex: 1,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  titleText: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 6,
  },
  infoLine: {
    fontSize: 13,
    color: "#475569",
    marginBottom: 3,
  },
  includesLine: {
    fontSize: 12,
    color: "#64748b",
    marginBottom: 3,
  },
  pickupLine: {
    fontSize: 12,
    color: "#475569",
    marginBottom: 4,
  },
  bottomRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  priceValue: {
    fontSize: 17,
    fontWeight: "800",
    color: "#4f46e5",
  },
  priceUnit: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748b",
  },
  rentBtn: {
    backgroundColor: "#4f46e5",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  rentBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
});
