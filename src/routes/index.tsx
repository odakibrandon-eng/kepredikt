import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowRight, Flame } from "lucide-react";
import skyline from "@/assets/nairobi-skyline.jpg";
import { marketsQuery } from "@/lib/market-queries";
import { MarketCard } from "@/components/market-card";
import { CATEGORIES, CATEGORY_META, isCategory } from "@/lib/categories";
import { kes } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const search = z.object({ cat: z.string().optional() });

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
  const { data: markets } = useSuspenseQuery(marketsQuery());
  const { cat } = Route.useSearch();
  const { session } = useAuth();
  const active = isCategory(cat) ? cat : null;
  const filtered = active ? markets.filter((m) => m.category === active) : markets;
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

      <section id="markets" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-10">
        <h2 className="mb-3 text-lg font-bold">All markets</h2>
        <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          <CatChip to={undefined} active={!active} label="All" />
          {CATEGORIES.map((c) => (
            <CatChip key={c} to={c} active={active === c} label={CATEGORY_META[c].label} />
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m, i) => (
            <MarketCard key={m.id} market={m} index={i} />
          ))}
        </div>
        {filtered.length === 0 && <p className="py-10 text-center text-muted-foreground">No markets here yet.</p>}
      </section>
    </div>
  );
}

function CatChip({ to, active, label }: { to: string | undefined; active: boolean; label: string }) {
  return (
    <Link
      to="/"
      search={to ? { cat: to } : {}}
      resetScroll={false}
      className={cn(
        "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition",
        active ? "border-gold bg-gold text-gold-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}
