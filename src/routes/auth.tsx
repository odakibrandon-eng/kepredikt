import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";
import { ShieldCheck, TrendingUp, Wallet } from "lucide-react";
import { SignInButtons } from "@/components/sign-in-buttons";
import { useAuth } from "@/lib/auth";

const KEY = "kepredikt:after-auth";
const safePath = (p: unknown) => (typeof p === "string" && p.startsWith("/") && !p.startsWith("//") ? p : null);

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ redirect: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Sign in — Kepredikt" },
      { name: "description", content: "Sign in to Kepredikt with Google or Apple to start predicting." },
      { property: "og:title", content: "Sign in — Kepredikt" },
      { property: "og:description", content: "Sign in to Kepredikt with Google or Apple to start predicting." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect } = Route.useSearch();
  const { session, ready } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const p = safePath(redirect);
    if (p) sessionStorage.setItem(KEY, p);
  }, [redirect]);

  useEffect(() => {
    if (!ready || !session) return;
    const next = safePath(sessionStorage.getItem(KEY)) ?? "/dashboard";
    sessionStorage.removeItem(KEY);
    navigate({ to: next, replace: true });
  }, [ready, session, navigate]);

  return (
    <div className="mx-auto flex max-w-md flex-col px-5 pt-12">
      <div className="animate-rise rounded-3xl border border-border bg-card-gradient p-6 shadow-card">
        <h1 className="text-3xl font-extrabold">Karibu Kepredikt</h1>
        <p className="mt-2 text-sm text-muted-foreground">Sign in to make predictions, track your wallet and build your profile.</p>
        <div className="mt-6">
          <SignInButtons />
        </div>
        <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
          <li className="flex items-center gap-3"><TrendingUp className="size-4 text-yes" /> Live odds on Kenyan markets</li>
          <li className="flex items-center gap-3"><Wallet className="size-4 text-gold" /> Predict with Kenyan shillings</li>
          <li className="flex items-center gap-3"><ShieldCheck className="size-4 text-foreground" /> Licensed. 18+ only. Predict responsibly.</li>
        </ul>
      </div>
    </div>
  );
}
