import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

const MARKET_COLS =
  "id, question, description, category, closes_at, yes_pool, no_pool, volume, traders, status, outcome, featured";

export type MarketDTO = {
  id: string;
  question: string;
  description: string;
  category: string;
  closes_at: string;
  yes_pool: number;
  no_pool: number;
  volume: number;
  traders: number;
  status: string;
  outcome: boolean | null;
  featured: boolean;
};

/** How many markets are live at once. Mirrors the default of public.active_market_ids(). */
export const LIVE_MARKET_COUNT = 26;

// Live line-up: the first N open, unexpired markets in queue order. When one expires the
// next queued market slides in on the very next read — no expired markets are ever listed.
export const listMarkets = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("markets")
    .select(MARKET_COLS)
    .eq("status", "open")
    .gt("closes_at", new Date().toISOString())
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(LIVE_MARKET_COUNT);
  if (error) {
    console.error("listMarkets", error);
    return [] as MarketDTO[];
  }
  return (data ?? []).map((m) => ({ ...m, yes_pool: Number(m.yes_pool), no_pool: Number(m.no_pool), volume: Number(m.volume) })) as MarketDTO[];
});

export const getMarket = createServerFn({ method: "GET" })
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const [{ data: m, error }, { data: snaps }, { data: live }] = await Promise.all([
      sb.from("markets").select(MARKET_COLS).eq("id", data.id).maybeSingle(),
      sb
        .from("market_snapshots")
        .select("yes_prob, created_at")
        .eq("market_id", data.id)
        .order("created_at", { ascending: false })
        .limit(300),
      sb.rpc("active_market_ids"),
    ]);
    if (error) console.error("getMarket", error);
    if (!m) return null;
    return {
      market: { ...m, yes_pool: Number(m.yes_pool), no_pool: Number(m.no_pool), volume: Number(m.volume) } as MarketDTO,
      isLive: ((live as string[] | null) ?? []).includes(data.id),
      history: (snaps ?? []).reverse().map((s) => ({ t: s.created_at, p: Number(s.yes_prob) })),
    };
  });
