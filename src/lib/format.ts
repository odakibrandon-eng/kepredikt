export function kes(n: number, opts: { compact?: boolean } = {}) {
  if (opts.compact && Math.abs(n) >= 1000) {
    return `KES ${new Intl.NumberFormat("en-KE", { notation: "compact", maximumFractionDigits: 1 }).format(n)}`;
  }
  return `KES ${new Intl.NumberFormat("en-KE", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n)}`;
}

export function pct(p: number) {
  return `${Math.round(p * 100)}%`;
}

export function closesIn(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "Closed";
  const days = Math.floor(ms / 86_400_000);
  if (days >= 60) return `${Math.round(days / 30)} months left`;
  if (days >= 1) return `${days} day${days === 1 ? "" : "s"} left`;
  const hrs = Math.max(1, Math.floor(ms / 3_600_000));
  return `${hrs}h left`;
}

export function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
}

/** Date and time in Kenya time, e.g. "18 Nov 2026, 12:50 pm". */
export function dateTime(iso: string) {
  return new Date(iso).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
