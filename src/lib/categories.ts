import { Landmark, Building2, LineChart, Banknote, Cpu, type LucideIcon } from "lucide-react";

export const CATEGORIES = ["politics", "companies", "finance", "banks", "tech"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_META: Record<Category, { label: string; icon: LucideIcon }> = {
  politics: { label: "Politics", icon: Landmark },
  companies: { label: "Companies", icon: Building2 },
  finance: { label: "Finance", icon: LineChart },
  banks: { label: "Banks", icon: Banknote },
  tech: { label: "Tech", icon: Cpu },
};

export function isCategory(v: unknown): v is Category {
  return typeof v === "string" && (CATEGORIES as readonly string[]).includes(v);
}
