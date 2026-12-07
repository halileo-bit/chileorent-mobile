/* =========================================================
 * Global AuthContext & Real-time Session Subscription
 * Mendukung 2 Peran Session sesuai Web Chileorent:
 * - "customer": Pengguna (Cosplayer / Pemilik Rental Lama)
 * - "admin": Administrator & Kurator Verifikasi Chileorent
 * ========================================================= */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export type UserRole = "admin" | "customer";

export function resolveUserRole(user: User | null): UserRole {
  const raw = String(user?.user_metadata?.role ?? "customer").toLowerCase();
  if (raw === "admin" || raw === "owner_admin") {
    return "admin";
  }
  return "customer";
}

// 1. AUTH CONTEXT INTERFACE
export interface AuthContextType {
  user: User | null;
  session: Session | null;
  role: UserRole;
  isAdmin: boolean;
  isLoading: boolean;
  signOut: () => Promise<void>;
}

// 2. CREATE CONTEXT INSTANCE
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// 3. GLOBAL AUTH PROVIDER COMPONENT
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    // 3.1 Rehydrate existing session from Hardware Vault on app startup
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    // 3.2 Listen to real-time Auth events (SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, USER_UPDATED)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // 3.3 Sign Out handler
  const signOut = async () => {
    setIsLoading(true);
    try {
      await supabase.auth.signOut();
    } finally {
      setIsLoading(false);
    }
  };

  const role = resolveUserRole(user);
  const isAdmin = role === "admin";

  return (
    <AuthContext.Provider
      value={{ user, session, role, isAdmin, isLoading, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// 4. CUSTOM HOOK: USEAUTH
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider!");
  }
  return context;
}
