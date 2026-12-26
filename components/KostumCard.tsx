/* =========================================================
 * Kartu Katalog Kostum (Selaras Web Chileorent)
 * Menampilkan foto, badge Grade/Size, kategori/seri,
 * tag kelengkapan ringkas, rating, harga & tombol Sewa.
 * ========================================================= */

import {
  formatRupiah,
  getKategori,
  getPemilik,
  getSeri,
  getUkuran,
} from "@/functions";
import type { Kostum } from "@/types";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

type Props = {
  kostum: Kostum;
  onPress: () => void;
};

export default function KostumCard({ kostum, onPress }: Props) {
  const gradeLetter =
    kostum.grade ||
    (kostum.idGrade === 2 ? "B" : kostum.idGrade === 3 ? "C" : "A");
  const sizeLabel = kostum.ukuran || getUkuran(kostum.idUkuran);
  const seriLabel = kostum.seri || getSeri(kostum.idSeri);
  const kategoriLabel = kostum.kategori
    ? kostum.kategori.toUpperCase()
    : getKategori(kostum.idKategori);
  const pemilikLabel = kostum.pemilik || getPemilik(kostum.idPemilik);

  const statusMeta =
    kostum.status === "disewa"
      ? { label: "Disewa", bg: "#fef3c7", fg: "#b45309" }
      : kostum.status === "alih_fungsi"
        ? { label: "Alih Fungsi", bg: "#e0e7ff", fg: "#4338ca" }
        : { label: "Tersedia", bg: "#dcfce7", fg: "#166534" };

  return (
    <Pressable onPress={onPress} style={styles.card}>
      {kostum.gambarUrl ? (
        <View style={styles.imageWrapper}>
          <Image
            source={{ uri: kostum.gambarUrl }}
            style={styles.image}
            resizeMode="cover"
          />
          <View
            style={[
              styles.gradeBadge,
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
            <Text style={styles.gradeText}>Grade {gradeLetter}</Text>
          </View>
          <View
            style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}
          >
            <Text style={[styles.statusText, { color: statusMeta.fg }]}>
              {statusMeta.label}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.body}>
        <View style={styles.metaTop}>
          <Text style={styles.seriesText} numberOfLines={1}>
            {kategoriLabel} · {seriLabel}
          </Text>
          {kostum.rating ? (
            <Text style={styles.ratingText}>★ {kostum.rating.toFixed(1)}</Text>
          ) : null}
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {kostum.namaKostum}
        </Text>

        <Text style={styles.ownerLine} numberOfLines={1}>
          Size {sizeLabel} · {pemilikLabel}
        </Text>

        {kostum.kelengkapan && kostum.kelengkapan.length > 0 ? (
          <View style={styles.tagRow}>
            {kostum.kelengkapan.slice(0, 3).map((inc) => (
              <View key={inc} style={styles.tag}>
                <Text style={styles.tagText}>{inc}</Text>
              </View>
            ))}
            {kostum.kelengkapan.length > 3 ? (
              <View style={styles.tag}>
                <Text style={styles.tagText}>
                  +{kostum.kelengkapan.length - 3}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.footer}>
          <View>
            <Text style={styles.price}>
              {formatRupiah(kostum.hargaSewa)}
              <Text style={styles.priceUnit}> / 3 Hari</Text>
            </Text>
          </View>
          <View style={styles.cta}>
            <Text style={styles.ctaText}>Sewa</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 14,
    overflow: "hidden",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  imageWrapper: {
    position: "relative",
    backgroundColor: "#e2e8f0",
  },
  image: {
    width: "100%",
    height: 165,
  },
  gradeBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  gradeText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
  statusBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  body: {
    padding: 14,
  },
  metaTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
    gap: 8,
  },
  seriesText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    color: "#4f46e5",
    letterSpacing: 0.3,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#d97706",
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 3,
  },
  ownerLine: {
    fontSize: 12,
    color: "#64748b",
    marginBottom: 8,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 10,
  },
  tag: {
    backgroundColor: "#f1f5f9",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: {
    fontSize: 11,
    color: "#475569",
    fontWeight: "600",
    textTransform: "capitalize",
  },
  footer: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  price: {
    fontSize: 16,
    fontWeight: "800",
    color: "#4f46e5",
  },
  priceUnit: {
    fontSize: 11,
    fontWeight: "500",
    color: "#64748b",
  },
  cta: {
    backgroundColor: "#4f46e5",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  ctaText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
});
