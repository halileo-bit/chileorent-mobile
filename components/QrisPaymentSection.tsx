/* =========================================================
 * Komponen Pembayaran QRIS Chileorent (CHILEO MERCH)
 * - QrisPaymentBox: Tampilan QRIS + Pilih Gambar Bukti Bayar inline
 * - QrisPaymentModal: Modal perbesaran QRIS + Bukti Bayar & Konfirmasi
 * ========================================================= */

import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { formatRupiah } from "@/functions";

const QRIS_PAYMENT_IMAGE = require("../assets/images/qris-payment.jpg");

export interface PaymentProofAttachment {
  uri: string;
  name: string;
}

function ProofPickerBlock({
  proofImage,
  onPickProof,
  onClearProof,
}: {
  proofImage?: PaymentProofAttachment | null;
  onPickProof: () => void;
  onClearProof?: () => void;
}) {
  return (
    <View style={styles.proofWrap}>
      <Text style={styles.proofLabel}>BUKTI PEMBAYARAN (GAMBAR)</Text>

      {proofImage ? (
        <View style={styles.proofCard}>
          <Image
            source={{ uri: proofImage.uri }}
            style={styles.proofPreviewImg}
            resizeMode="cover"
          />
          <View style={styles.proofMetaRow}>
            <Text style={styles.proofFileName} numberOfLines={1}>
              ✓ {proofImage.name}
            </Text>
          </View>
          <View style={styles.proofBtnRow}>
            <Pressable style={styles.pickSecondaryBtn} onPress={onPickProof}>
              <Text style={styles.pickSecondaryText}>🖼️ Ganti Gambar</Text>
            </Pressable>
            {onClearProof ? (
              <Pressable style={styles.clearBtn} onPress={onClearProof}>
                <Text style={styles.clearBtnText}>Hapus</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : (
        <Pressable style={styles.pickBtn} onPress={onPickProof}>
          <Text style={styles.pickBtnIcon}>🖼️</Text>
          <Text style={styles.pickBtnText}>
            Pilih Gambar Bukti Pembayaran
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export interface QrisPaymentModalProps {
  visible: boolean;
  amount: number;
  title?: string;
  subtitle?: string;
  confirmLabel?: string;
  submitting?: boolean;
  proofImage?: PaymentProofAttachment | null;
  onPickProof?: () => void;
  onClearProof?: () => void;
  onConfirm?: () => void;
  onClose: () => void;
}

export function QrisPaymentModal({
  visible,
  amount,
  title = "Pembayaran QRIS Chileo Merch",
  subtitle = "Scan kode QRIS di bawah melalui aplikasi bank atau e-wallet Anda.",
  confirmLabel,
  submitting = false,
  proofImage,
  onPickProof,
  onClearProof,
  onConfirm,
  onClose,
}: QrisPaymentModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Text style={styles.modalSubtitle}>{subtitle}</Text>

            <View style={styles.amountPill}>
              <Text style={styles.amountPillLabel}>Nominal Pembayaran</Text>
              <Text style={styles.amountPillValue}>{formatRupiah(amount)}</Text>
            </View>

            <View style={styles.modalImageWrap}>
              <Image
                source={QRIS_PAYMENT_IMAGE}
                style={styles.modalImage}
                resizeMode="contain"
              />
            </View>

            <Text style={styles.merchantMeta}>
              CHILEO MERCH · NMID: ID1025456420203
            </Text>

            {onPickProof ? (
              <ProofPickerBlock
                proofImage={proofImage}
                onPickProof={onPickProof}
                onClearProof={onClearProof}
              />
            ) : null}

            <View style={styles.modalActions}>
              {onConfirm && confirmLabel ? (
                <Pressable
                  style={[styles.confirmBtn, submitting && { opacity: 0.65 }]}
                  onPress={onConfirm}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <Text style={styles.confirmBtnText}>{confirmLabel}</Text>
                  )}
                </Pressable>
              ) : null}

              <Pressable style={styles.closeBtn} onPress={onClose}>
                <Text style={styles.closeBtnText}>Tutup</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export interface QrisPaymentBoxProps {
  amount: number;
  label?: string;
  proofImage?: PaymentProofAttachment | null;
  onPickProof?: () => void;
  onClearProof?: () => void;
}

export function QrisPaymentBox({
  amount,
  label = "PEMBAYARAN QRIS (CHILEO MERCH)",
  proofImage,
  onPickProof,
  onClearProof,
}: QrisPaymentBoxProps) {
  const [zoomOpen, setZoomOpen] = useState(false);

  return (
    <View style={styles.inlineWrap}>
      <View style={styles.inlineHeader}>
        <Text style={styles.inlineTitle}>{label}</Text>
        <Text style={styles.inlineAmount}>{formatRupiah(amount)}</Text>
      </View>

      <Pressable
        style={styles.inlineImageCard}
        onPress={() => setZoomOpen(true)}
      >
        <Image
          source={QRIS_PAYMENT_IMAGE}
          style={styles.inlineImage}
          resizeMode="contain"
        />
        <Text style={styles.zoomHint}>
          Ketuk gambar QRIS untuk memperbesar saat scan pembayaran
        </Text>
      </Pressable>

      {onPickProof ? (
        <ProofPickerBlock
          proofImage={proofImage}
          onPickProof={onPickProof}
          onClearProof={onClearProof}
        />
      ) : null}

      <QrisPaymentModal
        visible={zoomOpen}
        amount={amount}
        proofImage={proofImage}
        onPickProof={onPickProof}
        onClearProof={onClearProof}
        onClose={() => setZoomOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  inlineWrap: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  inlineHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  inlineTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#334155",
  },
  inlineAmount: {
    fontSize: 13,
    fontWeight: "800",
    color: "#4338ca",
  },
  inlineImageCard: {
    backgroundColor: "#ffffff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 8,
    alignItems: "center",
  },
  inlineImage: {
    width: "100%",
    height: 220,
  },
  zoomHint: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: "600",
    color: "#4f46e5",
    textAlign: "center",
  },
  proofWrap: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  proofLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#334155",
    marginBottom: 8,
  },
  pickBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#a5b4fc",
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  pickBtnIcon: {
    fontSize: 14,
  },
  pickBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#3730a3",
  },
  proofCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 10,
    padding: 8,
  },
  proofPreviewImg: {
    width: "100%",
    height: 150,
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
  },
  proofMetaRow: {
    marginTop: 6,
    marginBottom: 8,
  },
  proofFileName: {
    fontSize: 11,
    fontWeight: "700",
    color: "#047857",
  },
  proofBtnRow: {
    flexDirection: "row",
    gap: 8,
  },
  pickSecondaryBtn: {
    flex: 1,
    backgroundColor: "#eef2ff",
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  pickSecondaryText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#3730a3",
  },
  clearBtn: {
    backgroundColor: "#fee2e2",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "center",
  },
  clearBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#dc2626",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "90%",
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    marginTop: 4,
    marginBottom: 10,
  },
  amountPill: {
    backgroundColor: "#eef2ff",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  amountPillLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#3730a3",
  },
  amountPillValue: {
    fontSize: 15,
    fontWeight: "800",
    color: "#312e81",
  },
  modalImageWrap: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 6,
    alignItems: "center",
  },
  modalImage: {
    width: "100%",
    height: 300,
  },
  merchantMeta: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
    textAlign: "center",
    marginTop: 8,
  },
  modalActions: {
    marginTop: 14,
    gap: 8,
  },
  confirmBtn: {
    backgroundColor: "#4f46e5",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
  },
  confirmBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  closeBtn: {
    backgroundColor: "#f1f5f9",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  closeBtnText: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "700",
  },
});
