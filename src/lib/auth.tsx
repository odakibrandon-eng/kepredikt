import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = { session: Session | null; ready: boolean };
const AuthContext = createContext<AuthState>({ session: null, ready: false });

// The app's single auth listener: keeps session state and refreshes data on identity changes.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, ready: false });
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setState({ session, ready: true });
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    supabase.auth.getSession().then(({ data }) => setState({ session: data.session, ready: true }));
    return () => sub.subscription.unsubscribe();
  }, [router, queryClient]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export type Profile = {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  balance: number;
  created_at: string;
  is_admin: boolean;
};

// Own profile incl. private balance; other people's balances are not readable.
export const profileQuery = (uid: string) =>
  queryOptions({
    queryKey: ["profile", uid],
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase.rpc("get_my_profile");
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return row ? { ...row, balance: Number(row.balance), is_admin: !!row.is_admin } : null;
    },
  });

export function useProfile() {
  const { session } = useAuth();
  const uid = session?.user.id;
  return useQuery({ ...profileQuery(uid ?? "none"), enabled: !!uid });
}

export function initials(name?: string | null) {
  if (!name) return "K";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}
