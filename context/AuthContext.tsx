/* =========================================================
 * Global AuthContext & Real-time Session Subscription
 * Modul 4: Global AuthContext & Real-time Session Subscription
 * 
 * 1. AuthContext: Menyediakan state autentikasi terpusat (user, session, isLoading, signOut).
 * 2. Rehydration: Membaca session tersimpan dari Hardware Vault saat aplikasi dijalankan.
 * 3. Real-time Subscription: Mendengarkan event autentikasi secara live (SIGN_IN, SIGN_OUT, TOKEN_REFRESHED).
 * 4. Custom Hook: useAuth() untuk mempermudah akses di seluruh komponen dan screen.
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

// 1. AUTH CONTEXT INTERFACE
export interface AuthContextType {
  user: User | null;
  session: Session | null;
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

    // 3.2 Listen to real-time Auth events (SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    // Cleanup subscription on unmount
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

  return (
    <AuthContext.Provider value={{ user, session, isLoading, signOut }}>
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
