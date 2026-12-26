/* =========================================================
 * Banner Notifikasi Foreground Dalam Aplikasi (Modul 6)
 * Muncul otomatis saat NotificationContext menangkap event masuk
 * dan menyediakan aksi 1-tap untuk menuju rute tujuan.
 * ========================================================= */

import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import { triggerHaptic } from "@/services";

export default function InAppNotificationBanner() {
  const { isAdmin } = useAuth();
  const { latestBanner, dismissBanner, routeFromNotificationData } =
    useNotifications();

  if (!latestBanner) return null;

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={styles.banner}>
        <View style={styles.topRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>🔔 NOTIFIKASI BARU</Text>
          </View>
          <Text style={styles.timeText}>{latestBanner.receivedAt}</Text>
        </View>

        <Text style={styles.title} numberOfLines={1}>
          {latestBanner.title}
        </Text>
        <Text style={styles.body} numberOfLines={2}>
          {latestBanner.body}
        </Text>

        <View style={styles.actionsRow}>
          <Text style={styles.routeHint} numberOfLines={1}>
            {isAdmin
              ? `Rute: ${latestBanner.resolvedRoute.targetPath}`
              : latestBanner.resolvedRoute.label}
          </Text>
          <View style={styles.btnGroup}>
            <Pressable
              style={styles.dismissBtn}
              onPress={() => {
                triggerHaptic("light");
                dismissBanner();
              }}
            >
              <Text style={styles.dismissText}>Tutup</Text>
            </Pressable>
            <Pressable
              style={styles.openBtn}
              onPress={() => {
                triggerHaptic("medium");
                routeFromNotificationData(latestBanner.data, {
                  id: latestBanner.id,
                  title: latestBanner.title,
                  body: latestBanner.body,
                  navigate: true,
                });
              }}
            >
              <Text style={styles.openText}>Lihat</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    top: 52,
    left: 12,
    right: 12,
    zIndex: 999,
  },
  banner: {
    backgroundColor: "#0f172a",
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: "#4f46e5",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  badge: {
    backgroundColor: "rgba(99, 102, 241, 0.25)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    color: "#c7d2fe",
    fontSize: 10,
    fontWeight: "800",
  },
  timeText: {
    color: "#94a3b8",
    fontSize: 10,
    fontWeight: "600",
  },
  title: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 2,
  },
  body: {
    color: "#cbd5e1",
    fontSize: 12,
    lineHeight: 16,
  },
  actionsRow: {
    marginTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  routeHint: {
    flex: 1,
    color: "#818cf8",
    fontSize: 11,
    fontWeight: "700",
  },
  btnGroup: {
    flexDirection: "row",
    gap: 6,
  },
  dismissBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#1e293b",
  },
  dismissText: {
    color: "#cbd5e1",
    fontSize: 11,
    fontWeight: "700",
  },
  openBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#4f46e5",
  },
  openText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
});
