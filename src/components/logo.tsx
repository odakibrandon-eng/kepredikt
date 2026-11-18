import { Link } from "@tanstack/react-router";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="Kepredikt home">
      <span className="grid size-8 place-items-center rounded-lg bg-gold-gradient font-display text-lg font-extrabold text-gold-foreground shadow-glow">
        K
      </span>
      <span className="font-display text-xl font-bold tracking-tight">
        Ke<span className="text-gold-gradient">predikt</span>
      </span>
    </Link>
  );
}
