import type { ProductVariant } from "@/types/product";

import { daysLasting, packCount, packSize, sizesToBuy } from "../pack";

it("counts servings, tablets and capsules, and nothing else", () => {
  expect(packCount("30 Servings")).toEqual({ count: 30, unit: "serving" });
  expect(packCount("1 Serving")).toEqual({ count: 1, unit: "serving" });
  expect(packCount("60 Capsules")).toEqual({ count: 60, unit: "capsule" });
  for (const value of ["500 g", "2.27 kg", "Banana", "0 Servings", ""]) expect(packCount(value)).toBeNull();
});

it("measures the chosen size against the largest, whatever order the sizes come in", () => {
  const options = [{ id: "f", title: "Flavors", values: ["Banana"] }, { id: "s", title: "Size", values: ["76 Servings", "15 Servings", "30 Servings"] }];
  const at = (size: string) => packSize(options, { Flavors: "Banana", Size: size })!;
  expect(at("15 Servings")).toEqual({ title: "Size", label: "15 Servings", count: 15, largest: 76, unit: "serving" });
  expect(at("76 Servings")).toMatchObject({ count: 76, largest: 76 });
  expect(packSize([{ id: "s", title: "Size", values: ["60 Capsules"] }], { Size: "60 Capsules" })).toMatchObject({ count: 60, largest: 60 });
  // Sizes that count different things can't be compared.
  expect(packSize([{ id: "s", title: "Size", values: ["60 Capsules", "30 Servings"] }], { Size: "60 Capsules" })).toBeNull();
});

it("counts whole days only", () => {
  expect(daysLasting(15, 1)).toBe(15);
  expect(daysLasting(15, 2)).toBe(7);
  expect(daysLasting(60, 3)).toBe(20);
});

it("offers only the sizes that can be bought in the chosen flavor, smallest first", () => {
  const options = [{ id: "f", title: "Flavors", values: ["Banana", "Vanilla"] }, { id: "s", title: "Size", values: ["76 Servings", "15 Servings", "30 Servings"] }];
  const variant = (flavor: string, size: string, stock: number) =>
    ({ id: flavor + size, price: 100, stock, options: { Flavors: flavor, Size: size } }) as unknown as ProductVariant;
  const variants = [variant("Banana", "76 Servings", 2), variant("Banana", "15 Servings", 2), variant("Banana", "30 Servings", 0), variant("Vanilla", "30 Servings", 2)];
  const selected = { Flavors: "Banana", Size: "15 Servings" };
  expect(sizesToBuy(packSize(options, selected)!, options, variants, selected)).toEqual(["15 Servings", "76 Servings"]);
});
