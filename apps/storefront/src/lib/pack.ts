import { initialSelection, isFlavorOption, optionValue } from "@/lib/product-variants";
import type { Product, ProductOption } from "@/types/product";

// What a pack looks like when nothing in its flavor or name suggests a color.
export const PLAIN_PACK_COLOR = "#dcc8a6";

// Muted food and ingredient colors, all light enough for ink text on top. The
// first match wins, so the taste that sets the color comes before the base:
// "Mint Chocolate Chip" is mint, "Chocolate Peanut Butter" is peanut.
export const PACK_COLORS: readonly (readonly [RegExp, string])[] = [
  [/unflavou?red/i, PLAIN_PACK_COLOR],
  [/mint/i, "#a5cfb4"],
  [/peanut/i, "#d9a462"],
  [/strawberry/i, "#eda79c"],
  [/watermelon|fruit punch/i, "#ec8f84"],
  [/raspberry/i, "#93badd"],
  [/fruit|birthday/i, "#e3b0cd"],
  [/banana/i, "#f3d26a"],
  [/peach|mango/i, "#f5b365"],
  [/orange/i, "#f1a052"],
  [/lemon|lime/i, "#dade78"],
  [/apple/i, "#b7d07c"],
  [/caramel|cinnamon/i, "#d99557"],
  [/cappuccino|latte|mocha/i, "#c9a180"],
  [/choco|cocoa|fudge|brownie/i, "#c28e69"],
  [/cookie/i, "#c9c1b5"],
  [/vanilla/i, "#f2dfa9"],
  [/omega|fish oil|dha/i, "#93badd"],
  [/vitamin c\b/i, "#f1a052"],
  [/vitamin d/i, "#f3d26a"],
  [/collagen|biotin|women/i, "#eabcb0"],
  [/magnesium|melatonin|zinc|zma/i, "#b9b5d6"],
  [/folate|maca|coq10/i, "#b7d07c"],
];

// The pack's color: from the chosen flavor, or from the product's name when it has none.
export function packColor(flavor: string | undefined, name: string): string {
  return PACK_COLORS.find(([pattern]) => pattern.test(flavor || name))?.[1] ?? PLAIN_PACK_COLOR;
}

// The color a product's own page opens on, for tiles that lead to it.
export function openingPackColor(product: Product): string {
  const options = product.options ?? [];
  const flavor = options.find((option) => isFlavorOption(option.title));
  return packColor(flavor && optionValue(initialSelection(options, product.variants ?? []), flavor.title), product.name);
}

export type PackUnit = "serving" | "tablet" | "capsule";

// "30 Servings" is 30 servings; "500 g" is not something to count.
export function packCount(value: string): { count: number; unit: PackUnit } | null {
  const match = /^\s*(\d+)\s*(serving|tablet|capsule)s?\s*$/i.exec(value);
  return match && Number(match[1]) > 0 ? { count: Number(match[1]), unit: match[2].toLowerCase() as PackUnit } : null;
}

export type MarkShape = "scoop" | "dot" | "tablet" | "capsule";

const SOLD_BY_WEIGHT = /\d\s*k?g\b/i;

// How one unit is drawn. A serving is a scoop only when the pack is sold by
// weight ("450 g · 15 servings"); a serving of tablets is not one.
export const markShape = (unit: PackUnit, contents = ""): MarkShape =>
  unit !== "serving" ? unit : SOLD_BY_WEIGHT.test(contents) ? "scoop" : "dot";

export type PackSize = { label: string; count: number; largest: number; unit: PackUnit; scale: number };

// The smallest of several sizes is drawn at this share of the largest.
const SMALLEST_SCALE = 0.78;

// How much the chosen size holds, next to the largest one. Null unless every
// size counts the same thing.
export function packSize(options: ProductOption[], selected: Record<string, string>): PackSize | null {
  for (const option of options) {
    const sizes = option.values.map(packCount);
    const label = optionValue(selected, option.title) ?? "";
    const chosen = packCount(label);
    if (!chosen || sizes.some((size) => size?.unit !== chosen.unit)) continue;
    const counts = [...new Set(sizes.map((size) => size!.count))].sort((a, b) => a - b);
    const step = counts.length > 1 ? counts.indexOf(chosen.count) / (counts.length - 1) : 1;
    return { label, ...chosen, largest: counts[counts.length - 1], scale: SMALLEST_SCALE + (1 - SMALLEST_SCALE) * step };
  }
  return null;
}
