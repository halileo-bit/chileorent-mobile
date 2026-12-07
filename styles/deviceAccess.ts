/* =========================================================
 * Style Halaman Expo Device Access (Modul 5)
 * Mencakup: Camera, Location, Document Picker,
 * serta Haptics, Clipboard, Device Info, & Network Status
 * ========================================================= */

import { StyleSheet } from "react-native";

export const deviceAccessStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  headerCard: {
    backgroundColor: "#0f172a",
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
  },
  headerBadge: {
    color: "#818cf8",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 4,
  },
  headerTitle: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 4,
  },
  headerSubtitle: {
    color: "#94a3b8",
    fontSize: 12,
    lineHeight: 18,
  },
  tabRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  tabButton: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  tabButtonActive: {
    backgroundColor: "#4f46e5",
    borderColor: "#4f46e5",
  },
  tabText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  tabTextActive: {
    color: "#ffffff",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 12,
    color: "#64748b",
    lineHeight: 18,
    marginBottom: 14,
  },
  cameraBox: {
    height: 300,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#0f172a",
    marginBottom: 12,
  },
  cameraPreview: {
    flex: 1,
  },
  capturedImage: {
    width: "100%",
    height: 220,
    borderRadius: 12,
    marginTop: 12,
    backgroundColor: "#e2e8f0",
  },
  btnRow: {
    flexDirection: "row",
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: "#4f46e5",
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: "#eef2ff",
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#c7d2fe",
  },
  secondaryBtnText: {
    color: "#4338ca",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  resultBox: {
    marginTop: 14,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  resultLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748b",
    marginTop: 6,
  },
  resultValue: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
    marginTop: 2,
  },
  infoGrid: {
    gap: 8,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  infoKey: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
  },
  infoVal: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
    maxWidth: "60%",
    textAlign: "right",
  },
  badgePill: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  badgePillText: {
    fontSize: 11,
    fontWeight: "800",
  },
});
