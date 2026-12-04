import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowRight, Flame, Timer } from "lucide-react";
import skyline from "@/assets/nairobi-skyline.jpg";
import { marketsQuery } from "@/lib/market-queries";
import { MarketCard } from "@/components/market-card";
import { CATEGORIES, CATEGORY_META, isCategory, isSport } from "@/lib/categories";
import { kes } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const search = z.object({ cat: z.string().optional(), ends: z.string().optional() });

const ENDS = [
  { key: "1w", label: "1 week", days: 7 },
  { key: "2w", label: "2 weeks", days: 14 },
  { key: "3w", label: "3 weeks", days: 21 },
  { key: "1m", label: "1 month", days: 31 },
] as const;

export const Route = createFileRoute("/")({
  validateSearch: search,
  loader: ({ context }) => context.queryClient.ensureQueryData(marketsQuery()),
  head: () => ({
    meta: [
      { title: "Kepredikt — Predict what happens next in Kenya" },
      { name: "description", content: "YES or NO predictions on Kenyan politics, Safaricom, the shilling, banks and tech, with live odds." },
      { property: "og:title", content: "Kepredikt — Predict what happens next in Kenya" },
      { property: "og:description", content: "YES or NO predictions on Kenyan politics, companies, finance, banks and tech, with live odds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { data: all } = useSuspenseQuery(marketsQuery());
  const markets = all.filter((m) => !isSport(m.category));
  const { cat, ends } = Route.useSearch();
  const { session } = useAuth();
  const active = isCategory(cat) && !isSport(cat) ? cat : null;
  const endsWindow = ENDS.find((e) => e.key === ends);
  const now = Date.now();
  const filtered = markets.filter(
    (m) =>
      (!active || m.category === active) &&
      (!endsWindow || new Date(m.closes_at).getTime() - now <= endsWindow.days * 86_400_000),
  );
  const endingSoon = [...markets]
    .filter((m) => new Date(m.closes_at).getTime() - now <= 31 * 86_400_000)
    .sort((a, b) => new Date(a.closes_at).getTime() - new Date(b.closes_at).getTime());
  const featured = markets.filter((m) => m.featured).slice(0, 3);
  const totalVolume = markets.reduce((s, m) => s + m.volume, 0);
  const totalTraders = markets.reduce((s, m) => s + m.traders, 0);

  return (
    <div>
      <section className="relative overflow-hidden">
        <img src={skyline} alt="Nairobi skyline at sunset" width={1600} height={912} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-hero-fade" />
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-16 md:pb-16 md:pt-28">
          <p className="animate-rise mb-3 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-background/50 px-3 py-1 text-xs font-medium text-gold backdrop-blur">
            <span className="size-1.5 animate-pulse rounded-full bg-yes" /> Live markets · KES
          </p>
          <h1 className="animate-rise max-w-2xl text-4xl font-extrabold leading-[1.05] md:text-6xl" style={{ animationDelay: "60ms" }}>
            Predict Kenya's <span className="text-gold-gradient">next move.</span>
          </h1>
          <p className="animate-rise mt-4 max-w-lg text-base text-foreground/80 md:text-lg" style={{ animationDelay: "120ms" }}>
            Elections, Safaricom, the shilling, banks, startups. Pick YES or NO — the less likely it is, the bigger the odds.
          </p>
          <div className="animate-rise mt-6 flex flex-wrap items-center gap-3" style={{ animationDelay: "180ms" }}>
            <Button asChild variant="hero" size="xl">
              <a href="#markets">
                Browse markets <ArrowRight />
              </a>
            </Button>
            {!session && (
              <Button asChild variant="outline" size="xl" className="bg-background/40 backdrop-blur">
                <Link to="/auth">Sign in</Link>
              </Button>
            )}
          </div>
          <dl className="mt-10 grid max-w-md grid-cols-3 gap-4">
            {[
              ["Markets", markets.length.toString()],
              ["Volume", kes(totalVolume, { compact: true })],
              ["Traders", totalTraders.toLocaleString("en-KE")],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="num text-lg font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {featured.length > 0 && !active && (
        <section className="mx-auto max-w-6xl px-4 pt-6">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
            <Flame className="size-5 text-gold" /> Trending
          </h2>
          <div className="grid gap-3 md:grid-cols-3">
            {featured.map((m, i) => (
              <MarketCard key={m.id} market={m} index={i} />
            ))}
          </div>
        </section>
      )}

      {endingSoon.length > 0 && !active && !endsWindow && (
        <section className="mx-auto max-w-6xl px-4 pt-8">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Timer className="size-5 text-gold" /> Ending soon
            </h2>
            <span className="text-xs text-muted-foreground">Results within a month</span>
          </div>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
            {endingSoon.map((m, i) => (
              <div key={m.id} className="w-[85%] shrink-0 snap-start sm:w-[340px]">
                <MarketCard market={m} index={i} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section id="markets" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-10">
        <h2 className="mb-3 text-lg font-bold">All markets</h2>
        <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          <CatChip search={{ ends }} active={!active} label="All" />
          {CATEGORIES.map((c) => (
            <CatChip key={c} search={{ cat: c, ends }} active={active === c} label={CATEGORY_META[c].label} />
          ))}
        </div>
        <div className="-mx-4 mb-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          <span className="shrink-0 text-xs text-muted-foreground">Ends within</span>
          <CatChip search={{ cat }} active={!endsWindow} label="Any time" small />
          {ENDS.map((e) => (
            <CatChip key={e.key} search={{ cat, ends: e.key }} active={endsWindow?.key === e.key} label={e.label} small />
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m, i) => (
            <MarketCard key={m.id} market={m} index={i} />
          ))}
        </div>
        {filtered.length === 0 && <p className="py-10 text-center text-muted-foreground">No markets match these filters right now.</p>}
      </section>
    </div>
  );
}

function CatChip({
  search,
  active,
  label,
  small,
}: {
  search: { cat?: string | undefined; ends?: string | undefined };
  active: boolean;
  label: string;
  small?: boolean;
}) {
  const clean = Object.fromEntries(Object.entries(search).filter(([, v]) => v)) as { cat?: string; ends?: string };
  return (
    <Link
      to="/"
      search={clean}
      resetScroll={false}
      className={cn(
        "shrink-0 rounded-full border font-medium transition",
        small ? "px-3 py-1 text-xs" : "px-4 py-1.5 text-sm",
        active ? "border-gold bg-gold text-gold-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}
