import { Link } from "@tanstack/react-router";
import { Clock, Users } from "lucide-react";
import type { MarketDTO } from "@/lib/markets.functions";
import { decimalOdds, yesProbability } from "@/lib/odds";
import { closesIn, kes, pct } from "@/lib/format";
import { CATEGORY_META, isCategory } from "@/lib/categories";

export function MarketCard({ market, index = 0 }: { market: MarketDTO; index?: number }) {
  const p = yesProbability(market.yes_pool, market.no_pool);
  const meta = isCategory(market.category) ? CATEGORY_META[market.category] : null;
  const Icon = meta?.icon;

  return (
    <Link
      to="/markets/$id"
      params={{ id: market.id }}
      className="group animate-rise flex flex-col gap-4 rounded-2xl border border-border bg-card-gradient p-4 shadow-card transition hover:-translate-y-0.5 hover:border-gold/40"
      style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
    >
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 font-medium text-foreground/80">
          {Icon && <Icon className="size-3.5 text-gold" />}
          {meta?.label ?? market.category}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3.5" /> {closesIn(market.closes_at)}
        </span>
      </div>

      <h3 className="font-display text-[17px] font-semibold leading-snug text-foreground group-hover:text-gold">
        {market.question}
      </h3>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <span className="num text-2xl font-semibold text-yes">{pct(p)}</span>
          <span className="text-xs text-muted-foreground">chance YES</span>
        </div>
        <div className="flex h-1.5 overflow-hidden rounded-full bg-no/70">
          <div className="bg-yes transition-all duration-700" style={{ width: `${p * 100}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center justify-between rounded-xl bg-yes-soft px-3 py-2 text-yes">
          <span className="text-sm font-semibold">Yes</span>
          <span className="num text-sm font-semibold">{decimalOdds("yes", market.yes_pool, market.no_pool).toFixed(2)}x</span>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-no-soft px-3 py-2 text-no">
          <span className="text-sm font-semibold">No</span>
          <span className="num text-sm font-semibold">{decimalOdds("no", market.yes_pool, market.no_pool).toFixed(2)}x</span>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="num">{kes(market.volume, { compact: true })} vol</span>
        <span className="inline-flex items-center gap-1">
          <Users className="size-3.5" /> <span className="num">{market.traders.toLocaleString("en-KE")}</span>
        </span>
      </div>
    </Link>
  );
}
