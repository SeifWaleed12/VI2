import type { Product, ProductOption, ProductVariant } from "@/types/product";

const normalized = (value: string) => value.trim().toLowerCase();
const isFlavorOption = (option: ProductOption) => /^flavou?rs?$/i.test(option.title.trim());

export function optionValue(options: Record<string, string>, title: string): string | undefined {
  return Object.entries(options).find(([key]) => normalized(key) === normalized(title))?.[1];
}

// Every displayed choice must belong to this exact native variant.
export function matchesSelection(variant: ProductVariant, selection: Record<string, string>): boolean {
  return Object.entries(selection).every(([title, value]) => {
    const actual = optionValue(variant.options ?? {}, title);
    return actual !== undefined && normalized(actual) === normalized(value);
  });
}

export function isPurchasableVariant(variant: ProductVariant): boolean {
  return Number.isFinite(variant.price) && variant.price > 0 && (variant.inStock ?? variant.stock > 0);
}

export function initialSelection(options: ProductOption[], variants: ProductVariant[]): Record<string, string> {
  const compatible = variants.filter((variant) => options.every((option) => {
    const value = optionValue(variant.options ?? {}, option.title);
    return value !== undefined && option.values.some((candidate) => normalized(candidate) === normalized(value));
  }));
  const first = compatible.find(isPurchasableVariant) ?? compatible[0];
  return Object.fromEntries(options.map((option) => {
    const actual = first && optionValue(first.options ?? {}, option.title);
    return [option.title, option.values.find((value) => actual !== undefined && normalized(value) === normalized(actual)) ?? option.values[0] ?? ""];
  }));
}

// A flavor can be picked while any of its sizes can be bought; other options are judged with the current flavor.
export function isChoiceAvailable(option: ProductOption, value: string, variants: ProductVariant[], selection: Record<string, string>): boolean {
  const wanted = isFlavorOption(option) ? { [option.title]: value } : { ...selection, [option.title]: value };
  return variants.some((variant) => matchesSelection(variant, wanted) && isPurchasableVariant(variant));
}

// Flavors of one tub can hold different serving counts (42, 43, 45), and the size
// option lists them all. Shoppers see only the sizes their flavor comes in.
export function optionsForFlavor(options: ProductOption[], variants: ProductVariant[], selection: Record<string, string>): ProductOption[] {
  const flavor = options.find(isFlavorOption);
  const chosen = flavor && optionValue(selection, flavor.title);
  if (!flavor || !chosen) return options;
  return options.map((option) => option === flavor ? option : {
    ...option,
    values: option.values.filter((value) => variants.some((variant) =>
      matchesSelection(variant, { [flavor.title]: chosen, [option.title]: value }))),
  });
}

// A flavor that does not come in the current size moves to its closest one (43 to 42 servings).
export function chooseOption(option: ProductOption, value: string, variants: ProductVariant[], selection: Record<string, string>): Record<string, string> {
  const next = { ...selection, [option.title]: value };
  if (!isFlavorOption(option) || variants.some((variant) => matchesSelection(variant, next))) return next;
  const gap = (variant: ProductVariant) => Object.entries(selection).reduce((sum, [title, current]) => {
    const difference = Math.abs(Number.parseFloat(optionValue(variant.options ?? {}, title) ?? "") - Number.parseFloat(current));
    return Number.isFinite(difference) ? sum + difference : sum;
  }, 0);
  const [closest] = variants.filter((variant) => matchesSelection(variant, { [option.title]: value })).sort((a, b) => gap(a) - gap(b));
  if (!closest) return next;
  return Object.fromEntries(Object.entries(next).map(([title, current]) => [title, optionValue(closest.options ?? {}, title) ?? current]));
}

// Options shown in the picker: any with a real choice, and a single choice too
// (pre-selected) so shoppers see the flavor and servings without scrolling.
// A lone size not given in servings (e.g. "100 Capsules") is left out, by owner
// decision (2026-12-21); it still appears in the product details.
// Flavor comes first, and values that start with a number (servings, tablets)
// go smallest first, whatever order the shared option links them in.
export function pickerOptions(options: ProductOption[]): ProductOption[] {
  const count = (value: string) => Number.parseFloat(value);
  // Sorted only when all values share one unit, so "500 g" never lands after "1 kg".
  const unit = (value: string) => value.trim().replace(/^[\d.]+/, "").trim().toLowerCase();
  return options
    .filter((option) => option.values.length > 1
      || (option.values.length === 1 && !(normalized(option.title) === "size" && !/serving/i.test(option.values[0]))))
    .map((option) => option.values.every((value) => Number.isFinite(count(value)) && unit(value) === unit(option.values[0]))
      ? { ...option, values: [...option.values].sort((a, b) => count(a) - count(b)) }
      : option)
    .sort((a, b) => Number(isFlavorOption(b)) - Number(isFlavorOption(a)));
}

// The label to show for the chosen variant: its own, else the product's.
// `otherFlavor` is set when the product's label is not known to be for the
// chosen flavor; `flavor` names the flavor it belongs to, when a variant has it too.
export function nutritionLabelFor(product: Product, selected?: ProductVariant): { url: string; otherFlavor?: true; flavor?: string } | undefined {
  if (selected?.nutritionLabel) return { url: selected.nutritionLabel };
  const url = product.nutritionLabel;
  if (!url) return undefined;
  const option = product.options?.find((candidate) => isFlavorOption(candidate) && candidate.values.length > 1);
  if (!option) return { url };
  const flavorOf = (variant?: ProductVariant) => optionValue(variant?.options ?? {}, option.title);
  const flavor = flavorOf(product.variants?.find((variant) => variant.nutritionLabel === url));
  if (flavor && flavor === flavorOf(selected)) return { url };
  return { url, otherFlavor: true, flavor };
}
