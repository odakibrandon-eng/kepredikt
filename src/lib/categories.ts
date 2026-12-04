import { Landmark, Building2, LineChart, Banknote, Cpu, Swords, Dribbble, Trophy, CircleDot, type LucideIcon } from "lucide-react";

export const CATEGORIES = ["politics", "companies", "finance", "banks", "tech"] as const;
/** Sports have their own page and their own live line-up (mirrors public.active_market_ids). */
export const SPORT_CATEGORIES = ["football", "nba", "ufc", "tennis"] as const;
export const ALL_CATEGORIES = [...CATEGORIES, ...SPORT_CATEGORIES] as const;
export type Category = (typeof ALL_CATEGORIES)[number];
export type SportCategory = (typeof SPORT_CATEGORIES)[number];

export const CATEGORY_META: Record<Category, { label: string; icon: LucideIcon }> = {
  politics: { label: "Politics", icon: Landmark },
  companies: { label: "Companies", icon: Building2 },
  finance: { label: "Finance", icon: LineChart },
  banks: { label: "Banks", icon: Banknote },
  tech: { label: "Tech", icon: Cpu },
  football: { label: "Football", icon: Trophy },
  nba: { label: "NBA", icon: Dribbble },
  ufc: { label: "UFC", icon: Swords },
  tennis: { label: "Tennis", icon: CircleDot },
};

export function isCategory(v: unknown): v is Category {
  return typeof v === "string" && (ALL_CATEGORIES as readonly string[]).includes(v);
}
export function isSport(v: unknown): v is SportCategory {
  return typeof v === "string" && (SPORT_CATEGORIES as readonly string[]).includes(v);
}
