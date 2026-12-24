import { isPurchasableVariant, matchesSelection, optionValue } from "@/lib/product-variants";
import type { ProductOption, ProductVariant } from "@/types/product";

export type PackUnit = "serving" | "tablet" | "capsule";

// "30 Servings" is 30 servings; "500 g" is not something to count.
export function packCount(value: string): { count: number; unit: PackUnit } | null {
  const match = /^\s*(\d+)\s*(serving|tablet|capsule)s?\s*$/i.exec(value);
  return match && Number(match[1]) > 0 ? { count: Number(match[1]), unit: match[2].toLowerCase() as PackUnit } : null;
}

export type PackSize = { title: string; label: string; count: number; largest: number; unit: PackUnit };

// How much the chosen size holds, next to the largest one. Null unless every
// size counts the same thing.
export function packSize(options: ProductOption[], selected: Record<string, string>): PackSize | null {
  for (const option of options) {
    const sizes = option.values.map(packCount);
    const label = optionValue(selected, option.title) ?? "";
    const chosen = packCount(label);
    if (!chosen || sizes.some((size) => size?.unit !== chosen.unit)) continue;
    return { title: option.title, label, ...chosen, largest: Math.max(...sizes.map((size) => size!.count)) };
  }
  return null;
}

// Whole days only: 15 servings at 2 a day last 7 days.
export const daysLasting = (count: number, aDay: number) => Math.floor(count / aDay);

// The sizes that can be bought with the other choices as they are, smallest first.
export function sizesToBuy(size: PackSize, options: ProductOption[], variants: ProductVariant[], selected: Record<string, string>): string[] {
  const values = options.find((option) => option.title === size.title)?.values ?? [];
  return values
    .filter((value) => variants.some((variant) => isPurchasableVariant(variant) && matchesSelection(variant, { ...selected, [size.title]: value })))
    .sort((a, b) => packCount(a)!.count - packCount(b)!.count);
}
