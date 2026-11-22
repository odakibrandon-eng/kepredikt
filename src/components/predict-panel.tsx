import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { MarketDTO } from "@/lib/markets.functions";
import { decimalOdds, potentialPayout, validateStake, MIN_STAKE } from "@/lib/odds";
import { kes } from "@/lib/format";
import { useAuth, useProfile } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const QUICK = [50, 100, 500, 1000];

export function PredictPanel({ market, isLive }: { market: MarketDTO; isLive: boolean }) {
  const [side, setSide] = useState<"yes" | "no">("yes");
  const [stakeText, setStakeText] = useState("100");
  const { session, ready } = useAuth();
  const { data: profile } = useProfile();
  const qc = useQueryClient();

  const stake = Number(stakeText);
  const yesOdds = decimalOdds("yes", market.yes_pool, market.no_pool);
  const noOdds = decimalOdds("no", market.yes_pool, market.no_pool);
  const odds = side === "yes" ? yesOdds : noOdds;
  const payout = Number.isFinite(stake) ? potentialPayout(stake, odds) : 0;
  const balance = profile?.balance ?? 0;
  const error = session ? validateStake(stake, balance) : null;
  const expired = market.status !== "open" || new Date(market.closes_at).getTime() <= Date.now();
  const closed = expired || !isLive;
  const closedLabel =
    market.status === "resolved" && market.outcome !== null
      ? `Settled: ${market.outcome ? "YES" : "NO"} won`
      : expired
        ? "Closed · awaiting result"
        : "Opens soon";

  const place = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("place_prediction", {
        _market_id: market.id,
        _side: side === "yes",
        _stake: stake,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: (row) => {
      toast.success(`Prediction placed: ${side.toUpperCase()} at ${Number(row?.odds ?? odds).toFixed(2)}x`);
      qc.invalidateQueries({ queryKey: ["market", market.id] });
      qc.invalidateQueries({ queryKey: ["markets"] });
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["my-predictions"] });
      qc.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="rounded-2xl border border-border bg-card-gradient p-4 shadow-card">
      <div className="grid grid-cols-2 gap-2">
        {(["yes", "no"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSide(s)}
            aria-pressed={side === s}
            className={cn(
              "flex flex-col items-start rounded-xl border px-4 py-3 text-left transition",
              s === "yes"
                ? side === s ? "border-yes bg-yes text-yes-foreground" : "border-yes/30 bg-yes-soft text-yes"
                : side === s ? "border-no bg-no text-no-foreground" : "border-no/30 bg-no-soft text-no",
            )}
          >
            <span className="text-sm font-bold uppercase tracking-wide">{s}</span>
            <span className="num text-2xl font-semibold">{(s === "yes" ? yesOdds : noOdds).toFixed(2)}x</span>
          </button>
        ))}
      </div>

      <label className="mt-4 block text-xs font-medium text-muted-foreground" htmlFor="stake">
        Stake (KES)
      </label>
      <Input
        id="stake"
        inputMode="decimal"
        value={stakeText}
        onChange={(e) => setStakeText(e.target.value.replace(/[^\d.]/g, ""))}
        className="num mt-1 h-12 rounded-xl bg-background text-lg"
        min={MIN_STAKE}
      />
      <div className="mt-2 flex gap-2">
        {QUICK.map((q) => (
          <button key={q} type="button" onClick={() => setStakeText(String(q))} className="num flex-1 rounded-lg border border-border bg-surface py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground">
            {q}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-1.5 rounded-xl bg-background/60 p-3 text-sm">
        <Row label="Odds" value={`${odds.toFixed(2)}x`} />
        <Row label="If you win" value={kes(payout)} strong />
        {session && <Row label="Your balance" value={kes(balance)} />}
      </div>

      <div className="mt-4">
        {closed ? (
          <Button disabled className="h-12 w-full rounded-xl">{closedLabel}</Button>
        ) : !ready ? null : !session ? (
          <Button asChild variant="hero" size="xl" className="w-full">
            <Link to="/auth" search={{ redirect: `/markets/${market.id}` }}>Sign in to predict</Link>
          </Button>
        ) : stake > balance && stake >= MIN_STAKE ? (
          <div className="space-y-2">
            <Button asChild variant="hero" size="xl" className="w-full">
              <Link to="/dashboard"><Wallet /> Deposit to predict</Link>
            </Button>
            <p className="text-center text-xs text-muted-foreground">Your balance is too low for this stake.</p>
          </div>
        ) : (
          <Button
            variant={side === "yes" ? "yes" : "no"}
            size="xl"
            className="w-full"
            disabled={!!error || place.isPending}
            onClick={() => place.mutate()}
          >
            {place.isPending && <Loader2 className="animate-spin" />}
            Predict {side.toUpperCase()} · {kes(Number.isFinite(stake) ? stake : 0)}
          </Button>
        )}
        {session && error && !(stake > balance && stake >= MIN_STAKE) && (
          <p className="mt-2 text-center text-xs text-destructive">{error}</p>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("num", strong ? "text-base font-semibold text-gold" : "text-foreground")}>{value}</span>
    </div>
  );
}
