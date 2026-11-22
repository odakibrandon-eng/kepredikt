import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { MarketDTO } from "@/lib/markets.functions";

const MAX_TIMEOUT = 2_147_483_000;

/**
 * Keeps every visitor on the same numbers: any market change (a prediction moving the odds,
 * a result being settled) refreshes markets for everyone, and the list refreshes the moment
 * the soonest live market expires so the next queued one replaces it.
 */
export function LiveMarkets() {
  const qc = useQueryClient();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const changed = new Set<string>();
    let settled = false;

    const flush = () => {
      timer = undefined;
      qc.invalidateQueries({ queryKey: ["markets"] });
      changed.forEach((id) => qc.invalidateQueries({ queryKey: ["market", id] }));
      changed.clear();
      // A result or our own prediction can change balances and history.
      qc.invalidateQueries({ queryKey: ["my-predictions"] });
      if (settled) {
        qc.invalidateQueries({ queryKey: ["profile"] });
        qc.invalidateQueries({ queryKey: ["wallet"] });
        settled = false;
      }
    };

    const channel = supabase
      .channel(`markets-live-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "markets" }, (payload) => {
        const row = (payload.new ?? payload.old) as { id?: string; status?: string } | null;
        if (row?.id) changed.add(row.id);
        if (row?.status === "resolved") settled = true;
        if (!timer) timer = setTimeout(flush, 400);
      })
      .subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [qc]);

  // Expiry: refresh the list right when the soonest-closing live market expires.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      const list = qc.getQueryData<MarketDTO[]>(["markets"]);
      if (!list?.length) return;
      const next = Math.min(...list.map((m) => new Date(m.closes_at).getTime()));
      const wait = Math.min(Math.max(next - Date.now() + 500, 500), MAX_TIMEOUT);
      timer = setTimeout(() => {
        qc.invalidateQueries({ queryKey: ["markets"] });
        qc.invalidateQueries({ queryKey: ["market"] });
      }, wait);
    };
    schedule();
    const unsub = qc.getQueryCache().subscribe((e) => {
      if (e.type === "updated" && e.query.queryKey[0] === "markets") schedule();
    });
    return () => {
      if (timer) clearTimeout(timer);
      unsub();
    };
  }, [qc]);

  return null;
}
