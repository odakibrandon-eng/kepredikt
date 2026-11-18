// Odds rules. Mirrors public.place_prediction in the database — keep both in sync.
export const MIN_STAKE = 10;
export const MAX_STAKE = 100_000;
const P_MIN = 0.02;
const P_MAX = 0.98;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Chance (0..1) that the market resolves YES, from the YES/NO pools. */
export function yesProbability(yesPool: number, noPool: number): number {
  const total = yesPool + noPool;
  if (total <= 0) return 0.5;
  return yesPool / total;
}

/** Chance for one side, clamped so odds never go below 1.02x or above 50x. */
export function sideProbability(side: "yes" | "no", yesPool: number, noPool: number): number {
  const p = yesProbability(yesPool, noPool);
  const raw = side === "yes" ? p : 1 - p;
  return Math.min(Math.max(raw, P_MIN), P_MAX);
}

/** Decimal odds: KES returned per KES 1 staked if the side wins. */
export function decimalOdds(side: "yes" | "no", yesPool: number, noPool: number): number {
  return round2(1 / sideProbability(side, yesPool, noPool));
}

export function potentialPayout(stake: number, odds: number): number {
  return round2(stake * odds);
}

export function validateStake(stake: number, balance: number): string | null {
  if (!Number.isFinite(stake) || stake < MIN_STAKE) return `Minimum stake is KES ${MIN_STAKE}`;
  if (stake > MAX_STAKE) return `Maximum stake is KES ${MAX_STAKE.toLocaleString("en-KE")}`;
  if (stake > balance) return "Not enough balance. Deposit KES to continue";
  return null;
}
