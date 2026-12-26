/* =========================================================
 * Pusat Notifikasi Role-Aware Chileorent
 * - Customer -> Log Notifikasi E-Commerce (Pesanan, Alih Fungsi, Info)
 * - Admin -> Log Notifikasi Otomatis Operasional (Perlu Aksi, Pesanan,
 *   Kurasi & Escrow, Katalog)
 * ========================================================= */

import React from "react";
import { AdminNotificationInbox, CustomerNotificationInbox } from "@/components";
import { useAuth } from "@/context";

export default function NotificationsScreen() {
  const { isAdmin } = useAuth();
  if (isAdmin) {
    return <AdminNotificationInbox />;
  }
  return <CustomerNotificationInbox />;
}
