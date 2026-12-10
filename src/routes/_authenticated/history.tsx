import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarClock, CheckCircle2, Hourglass, Radio, Trophy, XCircle } from "lucide-react";
import { myPredictionsQuery, type MyPrediction } from "@/lib/user-queries";
import { dateTime, pct } from "@/lib/format";
import { predictionAmount, predictionTotal } from "@/lib/prediction-money";
import { yesProbability } from "@/lib/odds";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/history")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myPredictionsQuery(context.user.id)),
  head: () => ({
    meta: [
      { title: "Prediction history — Kepredikt" },
      { name: "description", content: "Your active predictions and your full record of wins and losses on Kepredikt." },
      { property: "og:title", content: "Prediction history — Kepredikt" },
      { property: "og:description", content: "Your active predictions and your full record of wins and losses on Kepredikt." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistoryPage,
});

type Filter = "all" | "won" | "lost";

function HistoryPage() {
  const { user } = Route.useRouteContext();
  const { data: predictions } = useSuspenseQuery(myPredictionsQuery(user.id));
  const [filter, setFilter] = useState<Filter>("all");

  const active = predictions.filter((p) => p.status === "open");
  const settled = predictions
    .filter((p) => p.status !== "open")
    .sort((a, b) => new Date(b.settled_at ?? b.created_at).getTime() - new Date(a.settled_at ?? a.created_at).getTime());
  const shown = filter === "all" ? settled : settled.filter((p) => p.status === filter);

  const wins = settled.filter((p) => p.status === "won");
  const losses = settled.filter((p) => p.status === "lost");
  const totalWon = predictionTotal(wins, "payout");
  const totalLost = predictionTotal(losses, "stake");
  const net = predictionTotal([...wins, ...losses.map((p) => ({ ...p, potential_payout: 0, payout_units: "0" }))], "profit");
  const atStake = predictionTotal(active, "stake");

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      <h1 className="animate-rise text-3xl font-extrabold">History</h1>
      <p className="mt-1 text-sm text-muted-foreground">All times are Kenya time (EAT).</p>

      {/* ACTIVE */}
      <section className="mt-6" aria-labelledby="active-h">
        <div className="mb-3 flex items-end justify-between">
          <h2 id="active-h" className="flex items-center gap-2 text-lg font-bold">
            <Radio className="size-5 text-gold" /> Active predictions
            <span className="num rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-muted-foreground">{active.length}</span>
          </h2>
          <span className="num max-w-[50%] text-right text-xs text-muted-foreground">{atStake} at stake</span>
        </div>
        {active.length === 0 ? (
          <Empty text="No active predictions right now." />
        ) : (
          <div className="space-y-2">
            {active.map((p) => <ActiveRow key={p.id} p={p} />)}
          </div>
        )}
      </section>

      {/* WINS & LOSSES */}
      <section className="mt-10 rounded-3xl border border-border bg-card-gradient p-4 shadow-card" aria-labelledby="results-h">
        <h2 id="results-h" className="flex items-center gap-2 text-lg font-bold">
          <Trophy className="size-5 text-gold" /> Wins &amp; losses
        </h2>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Summary label={`Won (${wins.length})`} value={totalWon} tone="yes" />
          <Summary label={`Lost (${losses.length})`} value={totalLost} tone="no" />
          <Summary label="Net" value={net} tone="yes" />
        </div>

        <div className="mt-4 flex gap-2" role="tablist" aria-label="Filter results">
          {(["all", "won", "lost"] as const).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm font-medium capitalize transition",
                filter === f ? "border-gold bg-gold text-gold-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {f === "all" ? "All" : f === "won" ? "Wins" : "Losses"}
            </button>
          ))}
        </div>

        <div className="mt-3 space-y-2">
          {shown.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              {settled.length === 0 ? "Results appear here once your markets are settled." : "Nothing here yet."}
            </p>
          ) : (
            shown.map((p) => <ResultRow key={p.id} p={p} />)
          )}
        </div>
      </section>
    </div>
  );
}

function SideBadge({ side }: { side: boolean }) {
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-xs font-bold", side ? "bg-yes-soft text-yes" : "bg-no-soft text-no")}>
      {side ? "YES" : "NO"}
    </span>
  );
}

function ActiveRow({ p }: { p: MyPrediction }) {
  const closed = p.market ? new Date(p.market.closes_at).getTime() <= Date.now() : false;
  const now = p.market ? yesProbability(p.market.yes_pool, p.market.no_pool) : null;
  return (
    <Link
      to="/markets/$id"
      params={{ id: p.market?.id ?? "" }}
      className="block rounded-2xl border border-border bg-card p-3 transition hover:border-gold/40"
    >
      <div className="flex gap-3">
        <SideBadge side={p.side} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-medium leading-snug">{p.market?.question}</p>
          <p className="num mt-1 text-xs text-muted-foreground">
            {predictionAmount(p, "stake")} @ {p.odds.toFixed(2)}x{now !== null && !closed ? ` · now ${pct(now)} YES` : ""}
          </p>
        </div>
        <div className="text-right">
          <p className="num text-sm font-semibold text-gold">{predictionAmount(p, "payout")}</p>
          <span className={cn("mt-0.5 inline-flex items-center gap-1 text-[11px]", closed ? "text-gold" : "text-yes")}>
            {closed ? <Hourglass className="size-3" /> : <span className="size-1.5 animate-pulse rounded-full bg-yes" />}
            {closed ? "Awaiting result" : "Live"}
          </span>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
        <span>Placed {dateTime(p.created_at)}</span>
        {p.market && (
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="size-3" /> {closed ? "Closed" : "Closes"} {dateTime(p.market.closes_at)}
          </span>
        )}
      </div>
    </Link>
  );
}

function ResultRow({ p }: { p: MyPrediction }) {
  const won = p.status === "won";
  return (
    <Link
      to="/markets/$id"
      params={{ id: p.market?.id ?? "" }}
      className={cn("block rounded-2xl border bg-card p-3 transition hover:border-gold/40", won ? "border-yes/30" : "border-no/30")}
    >
      <div className="flex gap-3">
        <SideBadge side={p.side} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-medium leading-snug">{p.market?.question}</p>
          <p className="num mt-1 text-xs text-muted-foreground">
            {predictionAmount(p, "stake")} @ {p.odds.toFixed(2)}x
            {p.market?.outcome !== null && p.market?.outcome !== undefined && ` · Result: ${p.market.outcome ? "YES" : "NO"}`}
          </p>
        </div>
        <div className="text-right">
          <p className={cn("num text-sm font-semibold", won ? "text-yes" : "text-no")}>
            {won ? `+${predictionAmount(p, "payout")}` : `−${predictionAmount(p, "stake")}`}
          </p>
          <span className={cn("mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium", won ? "text-yes" : "text-no")}>
            {won ? <CheckCircle2 className="size-3" /> : <XCircle className="size-3" />}
            {won ? "Won" : "Lost"}
          </span>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
        <span>Placed {dateTime(p.created_at)}</span>
        {p.settled_at && <span>Settled {dateTime(p.settled_at)}</span>}
      </div>
    </Link>
  );
}

function Summary({ label, value, tone }: { label: string; value: string; tone: "yes" | "no" }) {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-background/60 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("num mt-1 break-words text-sm font-semibold", tone === "yes" ? "text-yes" : "text-no")}>{value}</div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
      {text}
      <div className="mt-3">
        <Button asChild variant="outline" size="sm"><Link to="/">Browse markets</Link></Button>
      </div>
    </div>
  );
}
