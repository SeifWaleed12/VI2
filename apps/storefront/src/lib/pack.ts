import { optionValue } from "@/lib/product-variants";
import type { ProductOption } from "@/types/product";

export type PackUnit = "serving" | "tablet" | "capsule";

// "30 Servings" is 30 servings; "500 g" is not something to count.
export function packCount(value: string): { count: number; unit: PackUnit } | null {
  const match = /^\s*(\d+)\s*(serving|tablet|capsule)s?\s*$/i.exec(value);
  return match && Number(match[1]) > 0 ? { count: Number(match[1]), unit: match[2].toLowerCase() as PackUnit } : null;
}

export type PackSize = { label: string; count: number; largest: number; unit: PackUnit };

// How much the chosen size holds, next to the largest one. Null unless every
// size counts the same thing.
export function packSize(options: ProductOption[], selected: Record<string, string>): PackSize | null {
  for (const option of options) {
    const sizes = option.values.map(packCount);
    const label = optionValue(selected, option.title) ?? "";
    const chosen = packCount(label);
    if (!chosen || sizes.some((size) => size?.unit !== chosen.unit)) continue;
    return { label, ...chosen, largest: Math.max(...sizes.map((size) => size!.count)) };
  }
  return null;
}
