import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Clock, Hourglass, ListOrdered, Loader2, Plus, Radio, ShieldCheck, Users, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  adminMarketsQuery,
  adminOverviewQuery,
  adminPredictionsQuery,
  adminUsersQuery,
  type AdminMarket,
} from "@/lib/admin-queries";
import { ALL_CATEGORIES, CATEGORY_META } from "@/lib/categories";
import { closesIn, dateTime, kes, pct } from "@/lib/format";
import { yesProbability } from "@/lib/odds";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { initials } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    const { data } = await supabase.rpc("is_admin");
    if (!data) throw redirect({ to: "/dashboard" });
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminOverviewQuery()),
      context.queryClient.ensureQueryData(adminPredictionsQuery()),
      context.queryClient.ensureQueryData(adminUsersQuery()),
      context.queryClient.ensureQueryData(adminMarketsQuery()),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Admin — Kepredikt" },
      { name: "description", content: "Kepredikt admin: all predictions, users, market results and new markets." },
      { property: "og:title", content: "Admin — Kepredikt" },
      { property: "og:description", content: "Kepredikt admin: all predictions, users, market results and new markets." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

function useRefreshAdmin() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["admin"] });
    qc.invalidateQueries({ queryKey: ["markets"] });
    qc.invalidateQueries({ queryKey: ["market"] });
    qc.invalidateQueries({ queryKey: ["profile"] });
    qc.invalidateQueries({ queryKey: ["my-predictions"] });
    qc.invalidateQueries({ queryKey: ["wallet"] });
  };
}

function AdminPage() {
  const { data: o } = useSuspenseQuery(adminOverviewQuery());
  const house = o.settled_stake - o.won_paid;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6">
      <div className="animate-rise flex items-center gap-2">
        <ShieldCheck className="size-6 text-gold" />
        <h1 className="text-3xl font-extrabold">Admin</h1>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Everything across all players. Times are Kenya time (EAT).</p>

      <section className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="Players" value={o.users.toLocaleString("en-KE")} />
        <Stat label="Player balances" value={kes(o.total_balance, { compact: true })} />
        <Stat label={`Active (${o.open_count})`} value={kes(o.open_stake, { compact: true })} hint={`Could pay ${kes(o.open_liability, { compact: true })}`} />
        <Stat label="House result" value={`${house >= 0 ? "+" : "−"}${kes(Math.abs(house), { compact: true })}`} tone={house >= 0 ? "yes" : "no"} hint="Settled stakes − payouts" />
        <Stat label={`Wins (${o.won_count})`} value={kes(o.won_paid, { compact: true })} tone="yes" hint="Paid to players" />
        <Stat label={`Losses (${o.lost_count})`} value={kes(o.lost_stake, { compact: true })} tone="no" hint="Stakes lost" />
        <Stat label="Need a result" value={String(o.awaiting_markets)} tone={o.awaiting_markets > 0 ? "gold" : undefined} hint="Expired markets" />
      </section>

      <Tabs defaultValue="markets" className="mt-6">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-card p-1">
          <TabsTrigger value="markets">Markets</TabsTrigger>
          <TabsTrigger value="predictions">All predictions</TabsTrigger>
          <TabsTrigger value="users">Players</TabsTrigger>
          <TabsTrigger value="new">Add market</TabsTrigger>
        </TabsList>
        <TabsContent value="markets" className="mt-4"><MarketsTab /></TabsContent>
        <TabsContent value="predictions" className="mt-4"><PredictionsTab /></TabsContent>
        <TabsContent value="users" className="mt-4"><UsersTab /></TabsContent>
        <TabsContent value="new" className="mt-4"><NewMarketTab /></TabsContent>
      </Tabs>
    </div>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "yes" | "no" | "gold" | undefined }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("num mt-1 truncate text-lg font-semibold", tone === "yes" && "text-yes", tone === "no" && "text-no", tone === "gold" && "text-gold")}>{value}</div>
      {hint && <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

/* ---------------- Markets ---------------- */

function MarketsTab() {
  const { data: markets } = useSuspenseQuery(adminMarketsQuery());
  const [settle, setSettle] = useState<{ m: AdminMarket; outcome: boolean } | null>(null);
  const refresh = useRefreshAdmin();

  const resolve = useMutation({
    mutationFn: async ({ id, outcome }: { id: string; outcome: boolean }) => {
      const { data, error } = await supabase.rpc("admin_resolve_market", { _market_id: id, _outcome: outcome });
      if (error) throw new Error(error.message);
      return data as number;
    },
    onSuccess: (n, v) => {
      toast.success(`Settled ${v.outcome ? "YES" : "NO"} · ${n} prediction${n === 1 ? "" : "s"} paid or closed`);
      setSettle(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const groups: { key: AdminMarket["state"]; title: string; icon: React.ReactNode; empty: string }[] = [
    { key: "awaiting", title: "Needs a result", icon: <Hourglass className="size-4 text-gold" />, empty: "No expired markets waiting." },
    { key: "live", title: "Live now", icon: <Radio className="size-4 text-yes" />, empty: "No live markets." },
    { key: "queued", title: "Waiting in line", icon: <ListOrdered className="size-4 text-muted-foreground" />, empty: "Queue is empty — add markets so expired ones get replaced." },
    { key: "resolved", title: "Settled", icon: <CheckCircle2 className="size-4 text-muted-foreground" />, empty: "Nothing settled yet." },
  ];

  return (
    <div className="space-y-8">
      {groups.map((g) => {
        const list = markets.filter((m) => m.state === g.key);
        return (
          <section key={g.key}>
            <h2 className="mb-2 flex items-center gap-2 text-base font-bold">
              {g.icon} {g.title} <span className="num text-xs font-medium text-muted-foreground">{list.length}</span>
            </h2>
            {list.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">{g.empty}</p>
            ) : (
              <div className="grid gap-2 md:grid-cols-2">
                {list.map((m) => (
                  <div key={m.id} className="rounded-2xl border border-border bg-card p-3">
                    <div className="flex items-start justify-between gap-3">
                      <Link to="/markets/$id" params={{ id: m.id }} className="line-clamp-2 text-sm font-medium leading-snug hover:text-gold">
                        {m.question}
                      </Link>
                      <span className="num shrink-0 text-sm font-semibold text-yes">{pct(yesProbability(m.yes_pool, m.no_pool))}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      <span>{CATEGORY_META[m.category as keyof typeof CATEGORY_META]?.label ?? m.category}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="size-3" /> {m.state === "live" || m.state === "queued" ? `Closes ${dateTime(m.closes_at)} · ${closesIn(m.closes_at)}` : `Closed ${dateTime(m.closes_at)}`}</span>
                      <span className="num">{kes(m.volume, { compact: true })} vol</span>
                      {m.state === "resolved" && m.outcome !== null && (
                        <span className={m.outcome ? "text-yes" : "text-no"}>Result: {m.outcome ? "YES" : "NO"}</span>
                      )}
                    </div>
                    {(m.state === "awaiting" || m.state === "live") && (
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" variant="yesSoft" className="flex-1" onClick={() => setSettle({ m, outcome: true })}>Settle YES</Button>
                        <Button size="sm" variant="noSoft" className="flex-1" onClick={() => setSettle({ m, outcome: false })}>Settle NO</Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}

      <AlertDialog open={!!settle} onOpenChange={(o) => !o && setSettle(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Settle as {settle?.outcome ? "YES" : "NO"}?</AlertDialogTitle>
            <AlertDialogDescription>
              “{settle?.m.question}” — everyone who picked {settle?.outcome ? "YES" : "NO"} is paid their locked payout now. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={resolve.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (settle) resolve.mutate({ id: settle.m.id, outcome: settle.outcome });
              }}
            >
              {resolve.isPending && <Loader2 className="animate-spin" />} Settle {settle?.outcome ? "YES" : "NO"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ---------------- Predictions ---------------- */

type PFilter = "open" | "won" | "lost" | "all";

function PredictionsTab() {
  const { data } = useSuspenseQuery(adminPredictionsQuery());
  const [filter, setFilter] = useState<PFilter>("open");
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.filter(
      (p) =>
        (filter === "all" || p.status === filter) &&
        (!needle ||
          (p.user_name ?? "").toLowerCase().includes(needle) ||
          (p.user_email ?? "").toLowerCase().includes(needle) ||
          p.question.toLowerCase().includes(needle)),
    );
  }, [data, filter, q]);
  const counts = { open: 0, won: 0, lost: 0, all: data.length } as Record<PFilter, number>;
  data.forEach((p) => (counts[p.status as PFilter] = (counts[p.status as PFilter] ?? 0) + 1));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {(["open", "won", "lost", "all"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium transition",
              filter === f ? "border-gold bg-gold text-gold-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {f === "open" ? "Active" : f === "won" ? "Wins" : f === "lost" ? "Losses" : "All"} <span className="num opacity-70">{counts[f]}</span>
          </button>
        ))}
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search player or market" className="h-9 w-full rounded-full bg-card md:ml-auto md:w-64" />
      </div>
      <div className="mt-3 space-y-2">
        {shown.length === 0 && <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No predictions here.</p>}
        {shown.map((p) => (
          <div key={p.id} className="rounded-2xl border border-border bg-card p-3">
            <div className="flex gap-3">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-xs font-bold", p.side ? "bg-yes-soft text-yes" : "bg-no-soft text-no")}>{p.side ? "YES" : "NO"}</span>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-medium leading-snug">{p.question}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {p.user_name || "Unnamed"} · {p.user_email}
                </p>
              </div>
              <div className="text-right">
                <p className={cn("num text-sm font-semibold", p.status === "won" ? "text-yes" : p.status === "lost" ? "text-no" : "text-gold")}>
                  {p.status === "won" ? `+${kes(p.potential_payout)}` : p.status === "lost" ? `−${kes(p.stake)}` : kes(p.potential_payout)}
                </p>
                <p className={cn("inline-flex items-center gap-1 text-[11px]", p.status === "won" ? "text-yes" : p.status === "lost" ? "text-no" : "text-muted-foreground")}>
                  {p.status === "won" ? <CheckCircle2 className="size-3" /> : p.status === "lost" ? <XCircle className="size-3" /> : null}
                  {p.status === "open" ? "Active" : p.status === "won" ? "Won" : "Lost"}
                </p>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
              <span className="num">{kes(p.stake)} @ {p.odds.toFixed(2)}x</span>
              <span>Placed {dateTime(p.created_at)}</span>
              {p.settled_at && <span>Settled {dateTime(p.settled_at)}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Players ---------------- */

function UsersTab() {
  const { data } = useSuspenseQuery(adminUsersQuery());
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Users className="size-4" /> {data.length} players</p>
      {data.map((u) => (
        <div key={u.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
          <Avatar className="size-10">
            <AvatarImage src={u.avatar_url ?? undefined} alt="" />
            <AvatarFallback className="bg-surface text-xs">{initials(u.full_name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {u.full_name || "Unnamed"} {u.username && <span className="text-gold">@{u.username}</span>}
              {u.is_admin && <span className="ml-1 rounded-full bg-gold/15 px-1.5 py-0.5 text-[10px] font-semibold text-gold">ADMIN</span>}
            </p>
            <p className="truncate text-xs text-muted-foreground">{u.email} · joined {dateTime(u.created_at)}</p>
            <p className="num mt-0.5 text-[11px] text-muted-foreground">
              {u.open_count} active · <span className="text-yes">{u.won_count} won</span> · <span className="text-no">{u.lost_count} lost</span>
            </p>
          </div>
          <span className="num shrink-0 text-sm font-semibold text-gold">{kes(u.balance)}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------------- New market ---------------- */

const DURATIONS = [
  { key: "1w", label: "1 week", days: 7 },
  { key: "2w", label: "2 weeks", days: 14 },
  { key: "3w", label: "3 weeks", days: 21 },
  { key: "1m", label: "1 month", days: 30 },
  { key: "custom", label: "Pick date", days: 0 },
] as const;

function NewMarketTab() {
  const refresh = useRefreshAdmin();
  const [question, setQuestion] = useState("");
  const [rules, setRules] = useState("");
  const [category, setCategory] = useState<(typeof ALL_CATEGORIES)[number]>("politics");
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]["key"]>("1w");
  const [custom, setCustom] = useState("");
  const [chance, setChance] = useState(50);
  const [publishNow, setPublishNow] = useState(true);

  const closesAt = (() => {
    if (duration === "custom") return custom ? new Date(custom) : null;
    const d = DURATIONS.find((x) => x.key === duration)!;
    const t = new Date(Date.now() + d.days * 86_400_000);
    t.setUTCHours(20, 59, 0, 0); // 23:59 Kenya time
    return t;
  })();

  const create = useMutation({
    mutationFn: async () => {
      if (!closesAt || isNaN(closesAt.getTime())) throw new Error("Pick a closing date");
      const { error } = await supabase.rpc("admin_create_market", {
        _question: question,
        _description: rules,
        _category: category,
        _closes_at: closesAt.toISOString(),
        _yes_chance: chance / 100,
        _publish_now: publishNow,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success(publishNow ? "Market is live" : "Market added to the waiting line");
      setQuestion("");
      setRules("");
      setChance(50);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <form
      className="max-w-xl space-y-4 rounded-3xl border border-border bg-card-gradient p-5"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Question (YES/NO)</Label>
        <Input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} placeholder="Will … before …?" className="h-11 rounded-xl bg-background" />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">How it resolves</Label>
        <Textarea value={rules} onChange={(e) => setRules(e.target.value)} maxLength={1000} placeholder="Resolves YES if …" className="min-h-20 rounded-xl bg-background" />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Category</Label>
        <div className="flex flex-wrap gap-2">
          {ALL_CATEGORIES.map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{CATEGORY_META[c].label}</Chip>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Ends in</Label>
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((d) => (
            <Chip key={d.key} active={duration === d.key} onClick={() => setDuration(d.key)}>{d.label}</Chip>
          ))}
        </div>
        {duration === "custom" && (
          <Input type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} className="mt-2 h-11 rounded-xl bg-background" />
        )}
        {closesAt && !isNaN(closesAt.getTime()) && <p className="text-xs text-muted-foreground">Closes {dateTime(closesAt.toISOString())}</p>}
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">Starting chance of YES</Label>
          <span className="num text-sm font-semibold text-yes">{chance}%</span>
        </div>
        <Slider value={[chance]} min={5} max={95} step={1} onValueChange={(v) => setChance(v[0] ?? 50)} />
        <p className="num text-xs text-muted-foreground">Opening odds: YES {(100 / chance).toFixed(2)}x · NO {(100 / (100 - chance)).toFixed(2)}x</p>
      </div>
      <div className="flex items-center justify-between rounded-xl bg-background/60 p-3">
        <div>
          <p className="text-sm font-medium">Show now</p>
          <p className="text-xs text-muted-foreground">{publishNow ? "Goes live at the front; the last live market waits in line." : "Joins the waiting line and appears when a market expires."}</p>
        </div>
        <Switch checked={publishNow} onCheckedChange={setPublishNow} />
      </div>
      <Button type="submit" variant="hero" size="xl" className="w-full" disabled={create.isPending}>
        {create.isPending ? <Loader2 className="animate-spin" /> : <Plus />} Add market
      </Button>
    </form>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-4 py-1.5 text-sm font-medium transition",
        active ? "border-gold bg-gold text-gold-foreground" : "border-border bg-background text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
