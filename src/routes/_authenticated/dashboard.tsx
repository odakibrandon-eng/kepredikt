import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Target, Trophy, Coins, ChevronRight } from "lucide-react";
import { profileQuery, initials } from "@/lib/auth";
import { myPredictionsQuery, walletQuery } from "@/lib/user-queries";
import { marketsQuery } from "@/lib/market-queries";
import { dateTime, kes, pct, shortDate } from "@/lib/format";
import { yesProbability } from "@/lib/odds";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MarketCard } from "@/components/market-card";
import { cn } from "@/lib/utils";
import { predictionAmount, predictionTotal } from "@/lib/prediction-money";

export const Route = createFileRoute("/_authenticated/dashboard")({
  loader: async ({ context }) => {
    const uid = context.user.id;
    await Promise.all([
      context.queryClient.ensureQueryData(profileQuery(uid)),
      context.queryClient.ensureQueryData(myPredictionsQuery(uid)),
      context.queryClient.ensureQueryData(walletQuery(uid)),
      context.queryClient.ensureQueryData(marketsQuery()),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Dashboard — Kepredikt" },
      { name: "description", content: "Your Kepredikt balance, open predictions and wallet history." },
      { property: "og:title", content: "Dashboard — Kepredikt" },
      { property: "og:description", content: "Your Kepredikt balance, open predictions and wallet history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQuery(user.id));
  const { data: predictions } = useSuspenseQuery(myPredictionsQuery(user.id));
  const { data: wallet } = useSuspenseQuery(walletQuery(user.id));
  const { data: markets } = useSuspenseQuery(marketsQuery());

  const open = predictions.filter((p) => p.status === "open");
  const staked = predictionTotal(open, "stake");
  const potential = predictionTotal(open, "payout");
  const won = predictions.filter((p) => p.status === "won").length;
  const settled = predictions.filter((p) => p.status !== "open").length;
  const firstName = profile?.full_name?.split(" ")[0] ?? "there";
  const myMarketIds = new Set(predictions.map((p) => p.market?.id));
  const suggestions = markets.filter((m) => !myMarketIds.has(m.id)).slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6">
      <div className="animate-rise flex items-center gap-3">
        <Avatar className="size-12 ring-2 ring-gold/50">
          <AvatarImage src={profile?.avatar_url ?? undefined} alt="" />
          <AvatarFallback className="bg-surface">{initials(profile?.full_name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Habari,</p>
          <h1 className="truncate text-2xl font-extrabold">{firstName}</h1>
        </div>
        <Button asChild variant="ghost" size="sm" className="ml-auto">
          <Link to="/profile">Edit profile <ChevronRight /></Link>
        </Button>
      </div>

      <section className="animate-rise mt-5 overflow-hidden rounded-3xl border border-gold/30 bg-card-gradient p-5 shadow-glow" style={{ animationDelay: "60ms" }}>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Wallet balance</p>
        <p className="num mt-1 text-4xl font-semibold text-gold-gradient">{kes(profile?.balance ?? 0)}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <ComingSoon label="Deposit" icon={<ArrowDownToLine />} primary />
          <ComingSoon label="Withdraw" icon={<ArrowUpFromLine />} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">M-Pesa deposits and withdrawals are coming soon.</p>
      </section>

      <section className="mt-4 grid grid-cols-3 gap-2">
        <StatCard icon={<Target className="size-4 text-gold" />} label="Open" value={String(open.length)} />
        <StatCard icon={<Coins className="size-4 text-gold" />} label="At stake" value={staked} />
        <StatCard icon={<Trophy className="size-4 text-gold" />} label="To win" value={potential} />
      </section>
      {settled > 0 && <p className="mt-2 text-xs text-muted-foreground">Win rate: {pct(won / settled)} of {settled} settled.</p>}

      <Tabs defaultValue="predictions" className="mt-6">
        <TabsList className="w-full bg-card">
          <TabsTrigger value="predictions" className="flex-1">Active predictions</TabsTrigger>
          <TabsTrigger value="wallet" className="flex-1">Wallet history</TabsTrigger>
        </TabsList>

        <TabsContent value="predictions" className="mt-3 space-y-2">
          {open.length === 0 ? (
            <Empty text="No active predictions. Pick a market and choose YES or NO." />
          ) : (
            open.slice(0, 5).map((p) => {
              const ended = p.market ? new Date(p.market.closes_at).getTime() <= Date.now() : false;
              const now = p.market && !ended ? yesProbability(p.market.yes_pool, p.market.no_pool) : null;
              return (
                <Link
                  key={p.id}
                  to="/markets/$id"
                  params={{ id: p.market?.id ?? "" }}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition hover:border-gold/40"
                >
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-xs font-bold", p.side ? "bg-yes-soft text-yes" : "bg-no-soft text-no")}>
                    {p.side ? "YES" : "NO"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium leading-snug">{p.market?.question}</p>
                    <p className="num mt-0.5 text-xs text-muted-foreground">
                      {predictionAmount(p, "stake")} @ {p.odds.toFixed(2)}x · {dateTime(p.created_at)}
                      {now !== null && ` · now ${pct(now)} YES`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="num text-sm font-semibold text-gold">{predictionAmount(p, "payout")}</p>
                    <p className={cn("text-[11px]", ended ? "text-gold" : "text-yes")}>{ended ? "Awaiting result" : "Live"}</p>
                  </div>
                </Link>
              );
            })
          )}
          <Button asChild variant="outline" className="w-full rounded-xl">
            <Link to="/history">See full history: active, wins &amp; losses <ChevronRight /></Link>
          </Button>
        </TabsContent>

        <TabsContent value="wallet" className="mt-3 space-y-2">
          {wallet.length === 0 ? (
            <Empty text="No transactions yet." />
          ) : (
            wallet.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-3">
                <div>
                  <p className="text-sm font-medium capitalize">{t.kind}{t.reference ? ` · ${t.reference}` : ""}</p>
                  <p className="text-xs text-muted-foreground">{shortDate(t.created_at)} · {t.status}</p>
                </div>
                <p className={cn("num text-sm font-semibold", t.amount >= 0 ? "text-yes" : "text-foreground")}>
                  {t.amount >= 0 ? "+" : "−"}{kes(Math.abs(t.amount))}
                </p>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>

      {suggestions.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">Markets for you</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {suggestions.map((m, i) => <MarketCard key={m.id} market={m} index={i} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function ComingSoon({ label, icon, primary }: { label: string; icon: React.ReactNode; primary?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0}>
          <Button variant={primary ? "hero" : "outline"} size="lg" className="pointer-events-none w-full rounded-xl" disabled>
            {icon} {label}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>M-Pesa coming soon</TooltipContent>
    </Tooltip>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon}{label}</div>
      <div className="num mt-1 break-words text-sm font-semibold">{value}</div>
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
