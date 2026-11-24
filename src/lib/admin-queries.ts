import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AdminOverview = {
  users: number;
  total_balance: number;
  open_count: number;
  open_stake: number;
  open_liability: number;
  won_count: number;
  won_paid: number;
  lost_count: number;
  lost_stake: number;
  settled_stake: number;
  awaiting_markets: number;
};

export const adminOverviewQuery = () =>
  queryOptions({
    queryKey: ["admin", "overview"],
    queryFn: async (): Promise<AdminOverview> => {
      const { data, error } = await supabase.rpc("admin_overview");
      if (error) throw error;
      const o = data as Record<string, number | string>;
      return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v)])) as AdminOverview;
    },
  });

export const adminPredictionsQuery = () =>
  queryOptions({
    queryKey: ["admin", "predictions"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_predictions", { _limit: 1000 });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...r,
        stake: Number(r.stake),
        odds: Number(r.odds),
        potential_payout: Number(r.potential_payout),
      }));
    },
  });

export const adminUsersQuery = () =>
  queryOptions({
    queryKey: ["admin", "users"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_users");
      if (error) throw error;
      return (data ?? []).map((u) => ({
        ...u,
        balance: Number(u.balance),
        open_count: Number(u.open_count),
        won_count: Number(u.won_count),
        lost_count: Number(u.lost_count),
      }));
    },
  });

export type AdminMarket = {
  id: string;
  question: string;
  category: string;
  closes_at: string;
  yes_pool: number;
  no_pool: number;
  volume: number;
  traders: number;
  status: string;
  outcome: boolean | null;
  display_order: number;
  state: "live" | "queued" | "awaiting" | "resolved";
};

export const adminMarketsQuery = () =>
  queryOptions({
    queryKey: ["admin", "markets"],
    queryFn: async (): Promise<AdminMarket[]> => {
      const [{ data, error }, { data: live, error: e2 }] = await Promise.all([
        supabase
          .from("markets")
          .select("id, question, category, closes_at, yes_pool, no_pool, volume, traders, status, outcome, display_order")
          .order("display_order")
          .order("created_at")
          .limit(1000),
        supabase.rpc("active_market_ids"),
      ]);
      if (error) throw error;
      if (e2) throw e2;
      const liveSet = new Set((live as string[] | null) ?? []);
      const now = Date.now();
      return (data ?? []).map((m) => ({
        ...m,
        yes_pool: Number(m.yes_pool),
        no_pool: Number(m.no_pool),
        volume: Number(m.volume),
        state:
          m.status === "resolved"
            ? "resolved"
            : new Date(m.closes_at).getTime() <= now
              ? "awaiting"
              : liveSet.has(m.id)
                ? "live"
                : "queued",
      }));
    },
  });
