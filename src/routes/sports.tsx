import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Trophy } from "lucide-react";
import { marketsQuery } from "@/lib/market-queries";
import { MarketCard } from "@/components/market-card";
import { CATEGORY_META, SPORT_CATEGORIES, isSport } from "@/lib/categories";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/sports")({
  validateSearch: z.object({ sport: z.string().optional() }),
  loader: ({ context }) => context.queryClient.ensureQueryData(marketsQuery()),
  head: () => ({
    meta: [
      { title: "Sports predictions — Kepredikt" },
      { name: "description", content: "Predict UFC fights, NBA, football and tennis with YES or NO and live odds in KES." },
      { property: "og:title", content: "Sports predictions — Kepredikt" },
      { property: "og:description", content: "UFC, NBA, football and tennis — pick YES or NO with live odds." },
    ],
  }),
  component: Sports,
});

function Sports() {
  const { data } = useSuspenseQuery(marketsQuery());
  const { sport } = Route.useSearch();
  const active = isSport(sport) ? sport : null;
  const markets = data.filter((m) => isSport(m.category) && (!active || m.category === active));

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-8 md:pt-12">
      <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-gold/30 px-3 py-1 text-xs font-medium text-gold">
        <span className="size-1.5 animate-pulse rounded-full bg-yes" /> Live sports markets · KES
      </p>
      <h1 className="flex items-center gap-3 text-3xl font-extrabold md:text-5xl">
        <Trophy className="size-8 text-gold md:size-10" /> Sports
      </h1>
      <p className="mt-2 max-w-lg text-muted-foreground">UFC fights, NBA, football and tennis. Pick YES or NO — your odds lock in when you predict.</p>

      <div className="-mx-4 my-6 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        <Chip sport={undefined} active={!active} label="All sports" />
        {SPORT_CATEGORIES.map((c) => (
          <Chip key={c} sport={c} active={active === c} label={CATEGORY_META[c].label} />
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {markets.map((m, i) => (
          <MarketCard key={m.id} market={m} index={i} />
        ))}
      </div>
      {markets.length === 0 && <p className="py-10 text-center text-muted-foreground">No sports markets open right now.</p>}
    </div>
  );
}

function Chip({ sport, active, label }: { sport: string | undefined; active: boolean; label: string }) {
  return (
    <Link
      to="/sports"
      search={sport ? { sport } : {}}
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
