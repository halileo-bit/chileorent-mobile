/* =========================================================
 * Style Autentikasi Chileorent
 * Modul 4: Supabase Auth Flow (Sign In, Sign Up, Loading States)
 * ========================================================= */

import { StyleSheet } from "react-native";

export const authStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  cardWrapper: {
    maxWidth: 440,
    width: "100%",
    alignSelf: "center",
  },
  headerArea: {
    alignItems: "center",
    marginBottom: 28,
  },
  brandBadge: {
    backgroundColor: "#e0e7ff",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 10,
  },
  brandBadgeText: {
    color: "#4338ca",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  headingTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 6,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 10,
  },
  formCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
    gap: 16,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#0f172a",
  },
  roleSelectorRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  roleChip: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
  },
  roleChipActive: {
    borderColor: "#4f46e5",
    backgroundColor: "#eef2ff",
  },
  roleChipText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748b",
  },
  roleChipTextActive: {
    color: "#4338ca",
  },
  primaryBtn: {
    backgroundColor: "#4f46e5",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    minHeight: 48,
  },
  primaryBtnDisabled: {
    opacity: 0.65,
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  switchModeBtn: {
    paddingVertical: 10,
    alignItems: "center",
  },
  switchModeText: {
    color: "#4f46e5",
    fontSize: 14,
    fontWeight: "600",
  },
  footerSecurityText: {
    marginTop: 18,
    fontSize: 11,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 16,
  },
});
