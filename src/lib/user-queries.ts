import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type MyPrediction = {
  id: string;
  side: boolean;
  stake: number;
  odds: number;
  potential_payout: number;
  currency: string;
  network: string | null;
  stake_units: string | null;
  payout_units: string | null;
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
        .select("id, side, stake, odds, potential_payout, currency, network, stake_units, payout_units, status, created_at, settled_at, markets(id, question, category, yes_pool, no_pool, closes_at, status, outcome)")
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
        currency: r.currency,
        network: r.network,
        stake_units: r.stake_units === null ? null : String(r.stake_units),
        payout_units: r.payout_units === null ? null : String(r.payout_units),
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
        .eq("currency", "KES")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data ?? []).map((t) => ({ ...t, amount: Number(t.amount) }));
    },
  });
