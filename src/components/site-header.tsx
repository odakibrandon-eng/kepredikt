import { Link } from "@tanstack/react-router";
import { History, Wallet, LayoutDashboard, ShieldCheck, TrendingUp, Trophy, UserRound } from "lucide-react";
import { Logo } from "./logo";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials, useAuth, useProfile } from "@/lib/auth";
import { kes } from "@/lib/format";

export function SiteHeader() {
  const { session, ready } = useAuth();
  const { data: profile } = useProfile();

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="kenya-stripe h-0.5 w-full opacity-80" />
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex">
          <Link to="/" className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground" activeProps={{ className: "text-foreground" }} activeOptions={{ exact: true }}>
            Markets
          </Link>
          <Link to="/sports" className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground" activeProps={{ className: "text-foreground" }}>
            Sports
          </Link>
          <Link to="/dashboard" className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground" activeProps={{ className: "text-foreground" }}>
            Dashboard
          </Link>
          <Link to="/wallet" className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground" activeProps={{ className: "text-foreground" }}>
            USDC Wallet
          </Link>
          <Link to="/history" className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground" activeProps={{ className: "text-foreground" }}>
            History
          </Link>
          {profile?.is_admin && (
            <Link to="/admin" className="inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm text-gold transition hover:text-foreground" activeProps={{ className: "text-foreground" }}>
              <ShieldCheck className="size-4" /> Admin
            </Link>
          )}
        </nav>
        <div className="flex items-center gap-2">
          {ready && session ? (
            <>
              {profile?.is_admin && (
                <Link to="/admin" aria-label="Admin" className="grid size-8 place-items-center rounded-full border border-gold/40 text-gold md:hidden">
                  <ShieldCheck className="size-4" />
                </Link>
              )}
              <Link to="/dashboard" className="num rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-gold">
                {kes(profile?.balance ?? 0)}
              </Link>
              <Link to="/profile" aria-label="Your profile">
                <Avatar className="size-8 ring-2 ring-gold/40">
                  <AvatarImage src={profile?.avatar_url ?? undefined} alt="" />
                  <AvatarFallback className="bg-surface text-xs">{initials(profile?.full_name)}</AvatarFallback>
                </Avatar>
              </Link>
            </>
          ) : ready ? (
            <Button asChild size="sm" variant="hero">
              <Link to="/auth">Sign in</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export function MobileNav() {
  const item = "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground transition";
  const active = { className: "text-gold" };
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="mx-auto flex max-w-md">
        <Link to="/" className={item} activeProps={active} activeOptions={{ exact: true }}>
          <TrendingUp className="size-5" /> Markets
        </Link>
        <Link to="/sports" className={item} activeProps={active}>
          <Trophy className="size-5" /> Sports
        </Link>
        <Link to="/dashboard" className={item} activeProps={active}>
          <LayoutDashboard className="size-5" /> Dashboard
        </Link>
        <Link to="/history" className={item} activeProps={active}>
          <History className="size-5" /> History
        </Link>
        <Link to="/wallet" className={item} activeProps={active}>
          <Wallet className="size-5" /> Wallet
        </Link>
        <Link to="/profile" className={item} activeProps={active}>
          <UserRound className="size-5" /> Profile
        </Link>
      </div>
    </nav>
  );
}
