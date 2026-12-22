import { packCount, packSize } from "../pack";

it("counts servings, tablets and capsules, and nothing else", () => {
  expect(packCount("30 Servings")).toEqual({ count: 30, unit: "serving" });
  expect(packCount("1 Serving")).toEqual({ count: 1, unit: "serving" });
  expect(packCount("60 Capsules")).toEqual({ count: 60, unit: "capsule" });
  for (const value of ["500 g", "2.27 kg", "Banana", "0 Servings", ""]) expect(packCount(value)).toBeNull();
});

it("measures the chosen size against the largest, whatever order the sizes come in", () => {
  const options = [{ id: "f", title: "Flavors", values: ["Banana"] }, { id: "s", title: "Size", values: ["76 Servings", "15 Servings", "30 Servings"] }];
  const at = (size: string) => packSize(options, { Flavors: "Banana", Size: size })!;
  expect(at("15 Servings")).toEqual({ label: "15 Servings", count: 15, largest: 76, unit: "serving" });
  expect(at("76 Servings")).toMatchObject({ count: 76, largest: 76 });
  expect(packSize([{ id: "s", title: "Size", values: ["60 Capsules"] }], { Size: "60 Capsules" })).toMatchObject({ count: 60, largest: 60 });
  // Sizes that count different things can't be compared.
  expect(packSize([{ id: "s", title: "Size", values: ["60 Capsules", "30 Servings"] }], { Size: "60 Capsules" })).toBeNull();
});
