import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, Users, BarChart3 } from "lucide-react";
import { marketQuery } from "@/lib/market-queries";
import { ProbChart } from "@/components/prob-chart";
import { PredictPanel } from "@/components/predict-panel";
import { yesProbability } from "@/lib/odds";
import { closesIn, kes, pct, shortDate } from "@/lib/format";
import { CATEGORY_META, isCategory } from "@/lib/categories";

export const Route = createFileRoute("/markets/$id")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(marketQuery(params.id));
    if (!data) throw notFound();
    return { question: data.market.question, p: yesProbability(data.market.yes_pool, data.market.no_pool) };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.question} — Kepredikt` : "Market — Kepredikt";
    const desc = loaderData ? `Currently ${pct(loaderData.p)} chance YES. Predict YES or NO on Kepredikt.` : "Predict YES or NO on Kepredikt.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Market not found</h1>
      <Link to="/" className="mt-4 inline-block text-gold underline">Back to markets</Link>
    </div>
  ),
  component: MarketPage,
});

function MarketPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(marketQuery(id));
  if (!data) return null;
  const { market, history, isLive } = data;
  const p = yesProbability(market.yes_pool, market.no_pool);
  const meta = isCategory(market.category) ? CATEGORY_META[market.category] : null;
  const Icon = meta?.icon;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-5">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Markets
      </Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px] lg:grid-rows-[auto_1fr]">
        <div className="animate-rise min-w-0 lg:col-start-1 lg:row-start-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs font-medium">
            {Icon && <Icon className="size-3.5 text-gold" />} {meta?.label}
          </span>
          <h1 className="mt-3 text-2xl font-extrabold leading-tight md:text-4xl">{market.question}</h1>

          <div className="mt-5 flex items-end gap-3">
            <span className="num text-5xl font-semibold text-yes">{pct(p)}</span>
            <span className="pb-2 text-sm text-muted-foreground">chance YES</span>
          </div>

          <div className="mt-4 rounded-2xl border border-border bg-card p-3">
            <ProbChart data={history} />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
            <Stat icon={<BarChart3 className="size-4 text-gold" />} label="Volume" value={kes(market.volume, { compact: true })} />
            <Stat icon={<Users className="size-4 text-gold" />} label="Traders" value={market.traders.toLocaleString("en-KE")} />
            <Stat icon={<CalendarClock className="size-4 text-gold" />} label="Closes" value={closesIn(market.closes_at)} />
          </div>
        </div>

        <aside className="lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <PredictPanel market={market} isLive={isLive} />
        </aside>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <div className="rounded-2xl border border-border bg-card p-4">
            <h2 className="text-base font-bold">How this resolves</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{market.description}</p>
            <p className="mt-3 text-xs text-muted-foreground">Closes {shortDate(market.closes_at)}. Odds are locked when you predict.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon}{label}</div>
      <div className="num mt-1 truncate font-semibold">{value}</div>
    </div>
  );
}
