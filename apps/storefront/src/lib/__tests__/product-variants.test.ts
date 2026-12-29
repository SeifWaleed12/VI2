import { chooseOption, initialSelection, matchesSelection, optionsForFlavor, pickerOptions } from "../product-variants";
import type { ProductVariant } from "@/types/product";

const variants: ProductVariant[] = [
  { id: "small", title: "S / Vanilla", options: { Size: "S", Flavor: "Vanilla" }, price: 100, stock: 3, inStock: true },
  { id: "medium", title: "M / Chocolate", options: { Size: "M", Flavor: "Chocolate" }, price: 150, stock: 2, inStock: true },
];
it("initializes from a real combination rather than independent first values", () => {
  expect(initialSelection([
    { id: "s", title: "Size", values: ["M", "S"] },
    { id: "f", title: "Flavor", values: ["Vanilla", "Chocolate"] },
  ], variants)).toEqual({ Size: "S", Flavor: "Vanilla" });
});
it("rejects an impossible combination instead of falling back to the first variant", () => {
  expect(variants.find((variant) => matchesSelection(variant, { Size: "M", Flavor: "Vanilla" }))).toBeUndefined();
  expect(variants.find((variant) => matchesSelection(variant, { Size: "M", Flavor: "Chocolate" }))?.id).toBe("medium");
});
it("requires every choice, handles normalized titles/values, and never treats missing options as a match", () => {
  expect(matchesSelection(variants[0], { " size ": " s ", FLAVOR: "VANILLA" })).toBe(true);
  expect(matchesSelection({ ...variants[0], options: { Size: "S" } }, { Size: "S", Flavor: "Vanilla" })).toBe(false);
  expect(matchesSelection({ ...variants[0], options: {} }, { Size: "S" })).toBe(false);
});
it("permits the native default variant when there are no displayed choices", () => {
  expect(initialSelection([], variants)).toEqual({});
  expect(matchesSelection(variants[0], {})).toBe(true);
});

it.each([
  { inStock: false, stock: 0, price: 100 },
  { inStock: true, stock: 3, price: 0 },
  { inStock: true, stock: 3, price: Number.NaN },
])("opens on a purchasable real combination when the first is unavailable: %j", (unavailable) => {
  expect(initialSelection([
    { id: "size", title: "Size", values: ["S", "M"] },
    { id: "flavor", title: "Flavor", values: ["Vanilla", "Chocolate"] },
  ], [{ ...variants[0], ...unavailable }, variants[1]])).toEqual({ Size: "M", Flavor: "Chocolate" });
});

it("keeps the first real choice when none are purchasable", () => {
  expect(initialSelection([{ id: "size", title: "Size", values: ["M", "S"] }], variants.map((variant) => ({ ...variant, inStock: false })))).toEqual({ Size: "S" });
});

it("honors explicit native purchasability with zero stock and ignores malformed combinations", () => {
  const options = [{ id: "size", title: "Size", values: ["S", "M"] }];
  expect(initialSelection(options, [
    { ...variants[0], options: {}, inStock: true },
    { ...variants[1], stock: 0, inStock: true },
  ])).toEqual({ Size: "M" });
});

it("shows single choices too, but not a lone size that is not in servings", () => {
  const option = (title: string, values: string[]) => ({ id: title, title, values });
  const flavor = option("Flavors", ["Strawberry"]);
  const servings = option("Size", ["25 Servings"]);
  const capsules = option("Size", ["100 Capsules"]);
  const sizes = option("size", ["90 Tablets", "160 Tablets"]);
  expect(pickerOptions([flavor, servings])).toEqual([flavor, servings]);
  expect(pickerOptions([capsules])).toEqual([]);
  expect(pickerOptions([sizes])).toEqual([sizes]);
  expect(pickerOptions([option("Flavors", [])])).toEqual([]);
});

it("puts the flavor first and orders numbered sizes smallest first", () => {
  const option = (title: string, values: string[]) => ({ id: title, title, values });
  const picked = pickerOptions([option("Size", ["30 Servings", "15 Servings", "76 Servings"]), option("Flavors", ["Mango", "Apple"])]);
  expect(picked.map((o) => o.title)).toEqual(["Flavors", "Size"]);
  expect(picked[1].values).toEqual(["15 Servings", "30 Servings", "76 Servings"]);
  expect(picked[0].values).toEqual(["Mango", "Apple"]);
});

it("keeps the given order when sizes use different units", () => {
  const sizes = { id: "Size", title: "Size", values: ["500 g", "1 kg"] };
  expect(pickerOptions([sizes])[0].values).toEqual(["500 g", "1 kg"]);
});

describe("flavors whose tubs hold different serving counts", () => {
  const tub = (Flavor: string, servings: number): ProductVariant =>
    ({ id: `${Flavor}-${servings}`, title: "", options: { Flavor, Size: `${servings} Servings` }, price: 100, stock: 1, inStock: true });
  const tubs = [tub("Peanut", 20), tub("Peanut", 43), tub("Peanut", 71), tub("Cocoa", 20), tub("Cocoa", 42), tub("Cocoa", 71), tub("Mint", 20)];
  const size = { id: "s", title: "Size", values: ["20 Servings", "42 Servings", "43 Servings", "71 Servings"] };
  const flavor = { id: "f", title: "Flavor", values: ["Peanut", "Cocoa", "Mint"] };
  const sizes = (Flavor: string) => optionsForFlavor([size, flavor], tubs, { Flavor, Size: "20 Servings" })[0].values;

  it("lists only the chosen flavor's sizes, and always every flavor", () => {
    expect(sizes("Peanut")).toEqual(["20 Servings", "43 Servings", "71 Servings"]);
    expect(sizes("Cocoa")).toEqual(["20 Servings", "42 Servings", "71 Servings"]);
    expect(sizes("Mint")).toEqual(["20 Servings"]);
    expect(optionsForFlavor([size, flavor], tubs, { Flavor: "Cocoa", Size: "42 Servings" })[1]).toBe(flavor);
    expect(optionsForFlavor([size], tubs, { Size: "20 Servings" })).toEqual([size]);
  });

  it("moves to the closest size when the new flavor lacks the current one", () => {
    const from = { Size: "43 Servings", Flavor: "Peanut" };
    expect(chooseOption(flavor, "Cocoa", tubs, from)).toEqual({ Size: "42 Servings", Flavor: "Cocoa" });
    expect(chooseOption(flavor, "Mint", tubs, from)).toEqual({ Size: "20 Servings", Flavor: "Mint" });
    expect(chooseOption(flavor, "Cocoa", tubs, { ...from, Size: "71 Servings" })).toEqual({ Size: "71 Servings", Flavor: "Cocoa" });
    expect(chooseOption(size, "20 Servings", tubs, from)).toEqual({ Size: "20 Servings", Flavor: "Peanut" });
  });
});
