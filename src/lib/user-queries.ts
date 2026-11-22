import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type MyPrediction = {
  id: string;
  side: boolean;
  stake: number;
  odds: number;
  potential_payout: number;
  status: string;
  created_at: string;
  settled_at: string | null;
  market: {
    id: string;
    question: string;
    category: string;
    yes_pool: number;
    no_pool: number;
    closes_at: string;
    status: string;
    outcome: boolean | null;
  } | null;
};

export const myPredictionsQuery = (uid: string) =>
  queryOptions({
    queryKey: ["my-predictions", uid],
    queryFn: async (): Promise<MyPrediction[]> => {
      const { data, error } = await supabase
        .from("predictions")
        .select("id, side, stake, odds, potential_payout, status, created_at, settled_at, markets(id, question, category, yes_pool, no_pool, closes_at, status, outcome)")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []).map((r) => ({
        settled_at: r.settled_at,
        id: r.id,
        side: r.side,
        stake: Number(r.stake),
        odds: Number(r.odds),
        potential_payout: Number(r.potential_payout),
        status: r.status,
        created_at: r.created_at,
        market: r.markets
          ? { ...r.markets, yes_pool: Number(r.markets.yes_pool), no_pool: Number(r.markets.no_pool) }
          : null,
      }));
    },
  });

export type WalletTx = { id: string; kind: string; amount: number; status: string; reference: string | null; created_at: string };

export const walletQuery = (uid: string) =>
  queryOptions({
    queryKey: ["wallet", uid],
    queryFn: async (): Promise<WalletTx[]> => {
      const { data, error } = await supabase
        .from("wallet_transactions")
        .select("id, kind, amount, status, reference, created_at")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data ?? []).map((t) => ({ ...t, amount: Number(t.amount) }));
    },
  });
