import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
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
import { getUsdcWallet, predictWithUsdc } from "@/lib/solana.functions";
import { payoutUnits, toUnits, usdc } from "@/lib/solana/core";
import { selectPredictionCurrency, validateUsdcStake, type CurrencyChoice } from "@/lib/prediction-currency";

const QUICK = [50, 100, 500, 1000];

export function PredictPanel({ market, isLive }: { market: MarketDTO; isLive: boolean }) {
  const [side, setSide] = useState<"yes" | "no">("yes");
  const [stakeText, setStakeText] = useState("100");
  const [usdcText, setUsdcText] = useState("1");
  const [choice, setChoice] = useState<CurrencyChoice>("auto");
  const { session, ready } = useAuth();
  const { data: profile } = useProfile();
  const qc = useQueryClient();
  const readUsdc = useServerFn(getUsdcWallet);
  const submitUsdc = useServerFn(predictWithUsdc);
  const usdcWallet = useQuery({
    queryKey: ["usdc-wallet", "devnet", session?.user.id],
    queryFn: () => readUsdc({ data: { network: "devnet" } }),
    enabled: !!session,
    staleTime: 15_000,
    retry: false,
  });
  const funds = usdcWallet.data ? { available: usdcWallet.data.balances.available, min: usdcWallet.data.limits.min, max: usdcWallet.data.limits.max, enabled: usdcWallet.data.features.predictions } : null;
  const balance = profile?.balance ?? 0;
  const currency = selectPredictionCurrency(choice, stakeText, balance, usdcText, funds);
  const isUsdc = currency === "USDC";
  const currentText = isUsdc ? usdcText : stakeText;
  let units = 0n;
  try { units = toUnits(usdcText); } catch { /* Validation below displays invalid amounts. */ }

  const stake = Number(stakeText);
  const yesOdds = decimalOdds("yes", market.yes_pool, market.no_pool);
  const noOdds = decimalOdds("no", market.yes_pool, market.no_pool);
  const odds = side === "yes" ? yesOdds : noOdds;
  const payout = Number.isFinite(stake) ? potentialPayout(stake, odds) : 0;
  const loadingFunds = !!session && (profile === undefined || (choice !== "KES" && usdcWallet.isPending));
  const error = session ? isUsdc
    ? funds ? validateUsdcStake(usdcText, funds) : usdcWallet.isError ? "Could not load USDC balances. Refresh and try again." : "Loading USDC balance…"
    : validateStake(stake, balance) : null;
  const insufficient = isUsdc ? !!funds?.enabled && units > BigInt(funds.available) : stake > balance && stake >= MIN_STAKE;
  const stakeLabel = isUsdc ? usdc(units) : kes(Number.isFinite(stake) ? stake : 0);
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
      if (loadingFunds || error || closed) throw new Error(error ?? "Please wait for balances to load.");
      if (isUsdc) {
        await submitUsdc({ data: { network: "devnet", market: market.id, side: side === "yes", amount: toUnits(usdcText).toString(), key: crypto.randomUUID() } });
        return { odds, currency, side };
      }
      const { data, error: rpcError } = await supabase.rpc("place_prediction", {
        _market_id: market.id,
        _side: side === "yes",
        _stake: stake,
      });
      if (rpcError) throw new Error(rpcError.message);
      return { odds: Number(data?.odds ?? odds), currency, side };
    },
    onSuccess: (row) => {
      toast.success(`Prediction placed: ${row.side.toUpperCase()}${row.currency === "KES" ? ` at ${row.odds.toFixed(2)}x` : ""} · ${row.currency}`);
      qc.invalidateQueries({ queryKey: ["market", market.id] });
      qc.invalidateQueries({ queryKey: ["markets"] });
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["my-predictions"] });
      qc.invalidateQueries({ queryKey: ["wallet"] });
      qc.invalidateQueries({ queryKey: ["usdc-wallet"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="rounded-2xl border border-border bg-card-gradient p-4 shadow-card">
      <div className="grid grid-cols-2 gap-2">
        {(["yes", "no"] as const).map((s) => (
          <Button
            key={s}
            type="button"
            onClick={() => setSide(s)}
            aria-pressed={side === s}
            disabled={place.isPending}
            variant="ghost"
            className={cn(
              "h-auto flex-col items-start gap-0 rounded-xl border px-4 py-3 text-left transition",
              s === "yes"
                ? side === s ? "border-yes bg-yes text-yes-foreground" : "border-yes/30 bg-yes-soft text-yes"
                : side === s ? "border-no bg-no text-no-foreground" : "border-no/30 bg-no-soft text-no",
            )}
          >
            <span className="text-sm font-bold uppercase tracking-wide">{s}</span>
            <span className="num text-2xl font-semibold">{(s === "yes" ? yesOdds : noOdds).toFixed(2)}x</span>
          </Button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-1" role="group" aria-label="Prediction currency">
        {(["auto", "KES", "USDC"] as const).map((c) => <Button key={c} size="sm" variant={choice === c ? "secondary" : "outline"} aria-pressed={choice === c} disabled={place.isPending} onClick={() => setChoice(c)}>{c === "auto" ? "Auto" : c}</Button>)}
      </div>
      <div className="mt-2 space-y-1 text-xs text-muted-foreground">
        {choice === "auto" && <p>{loadingFunds ? "Checking available balances…" : `Auto selected ${currency}`}</p>}
        {isUsdc && <p className="text-gold">Solana Devnet · Test USDC</p>}
        {session && <p className="flex flex-wrap gap-x-3 gap-y-1"><span>KES available: {kes(balance)}</span><span>USDC available: {funds ? usdc(funds.available) : usdcWallet.isError ? "Unavailable" : "Loading…"}</span></p>}
      </div>
      <label className="mt-4 block text-xs font-medium text-muted-foreground" htmlFor="stake">
        Stake ({currency})
      </label>
      <Input
        id="stake"
        inputMode="decimal"
        value={currentText}
        disabled={place.isPending}
        onChange={(e) => (isUsdc ? setUsdcText : setStakeText)(e.target.value.replace(/[^\d.]/g, ""))}
        className="num mt-1 h-12 rounded-xl bg-background text-lg"
        min={isUsdc ? Number(funds?.min ?? 0) / 1_000_000 : MIN_STAKE}
      />
      <div className="mt-2 flex gap-2">
        {(isUsdc ? [1, 5, 10, 25] : QUICK).map((q) => (
          <Button key={q} type="button" variant="outline" size="sm" disabled={place.isPending} onClick={() => (isUsdc ? setUsdcText : setStakeText)(String(q))} className="num flex-1">
            {q}
          </Button>
        ))}
      </div>

      <div className="mt-4 space-y-1.5 rounded-xl bg-background/60 p-3 text-sm">
        <Row label="Odds" value={`${odds.toFixed(2)}x`} />
        <Row label="If you win" value={isUsdc ? usdc(payoutUnits(units, BigInt(Math.round(odds * 100)))) : kes(payout)} strong />
        {session && <Row label="Available balance" value={isUsdc ? funds ? usdc(funds.available) : "—" : kes(balance)} />}
      </div>

      <div className="mt-4">
        {closed ? (
          <Button disabled className="h-12 w-full rounded-xl">{closedLabel}</Button>
        ) : !ready ? null : !session ? (
          <Button asChild variant="hero" size="xl" className="w-full">
            <Link to="/auth" search={{ redirect: `/markets/${market.id}` }}>Sign in to predict</Link>
          </Button>
        ) : !loadingFunds && insufficient ? (
          <div className="space-y-2">
            <Button asChild variant="hero" size="xl" className="w-full">
              <Link to={isUsdc ? "/wallet" : "/dashboard"}><Wallet /> Deposit {currency}</Link>
            </Button>
            <p className="text-center text-xs text-muted-foreground">Your balance is too low for this stake.</p>
          </div>
        ) : (
          <Button
            variant={side === "yes" ? "yes" : "no"}
            size="xl"
            className="w-full"
            disabled={!!error || place.isPending || loadingFunds}
            onClick={() => place.mutate()}
          >
            {place.isPending && <Loader2 className="animate-spin" />}
            Predict {side.toUpperCase()} · {stakeLabel}
          </Button>
        )}
        {session && error && !loadingFunds && !insufficient && (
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
