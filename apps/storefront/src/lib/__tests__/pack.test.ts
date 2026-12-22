import type { Product } from "@/types/product";
import { markShape, openingPackColor, PACK_COLORS, packColor, packCount, packSize, PLAIN_PACK_COLOR } from "../pack";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

it("keeps ink text readable on every pack color", () => {
  const ink = luminance("#11110f");
  for (const color of [PLAIN_PACK_COLOR, ...PACK_COLORS.map(([, value]) => value)]) {
    expect((luminance(color) + 0.05) / (ink + 0.05)).toBeGreaterThan(4.5);
  }
});

it("colors a pack by the taste that stands out, then by the product's name", () => {
  expect(packColor("Mint Chocolate Chip", "Whey")).toBe(packColor("Lemon Mint", "Whey"));
  expect(packColor("Chocolate Peanut Butter", "Whey")).not.toBe(packColor("Chocolate Fudge", "Whey"));
  expect(packColor("Strawberry Lemonade", "Whey")).toBe(packColor("Strawberry", "Whey"));
  // A flavor decides alone: an unflavored mango-named product stays plain.
  expect(packColor("Unflavored", "Mango Mix")).toBe(PLAIN_PACK_COLOR);
  expect(packColor(undefined, "Omega 3 Fish Oil")).not.toBe(PLAIN_PACK_COLOR);
  expect(packColor(undefined, "Daily Vits")).toBe(PLAIN_PACK_COLOR);
});

it("gives a tile the color its page opens on: the first flavor that can be bought", () => {
  const product = {
    name: "Whey",
    options: [{ id: "f", title: "Flavors", values: ["Banana", "Chocolate"] }],
    variants: [
      { id: "1", title: "Banana", options: { Flavors: "Banana" }, price: 10, stock: 0, inStock: false },
      { id: "2", title: "Chocolate", options: { Flavors: "Chocolate" }, price: 10, stock: 2, inStock: true },
    ],
  } as unknown as Product;
  expect(openingPackColor(product)).toBe(packColor("Chocolate", ""));
});

it("counts servings, tablets and capsules, and nothing else", () => {
  expect(packCount("30 Servings")).toEqual({ count: 30, unit: "serving" });
  expect(packCount("1 Serving")).toEqual({ count: 1, unit: "serving" });
  expect(packCount("60 Capsules")).toEqual({ count: 60, unit: "capsule" });
  for (const value of ["500 g", "2.27 kg", "Banana", "0 Servings", ""]) expect(packCount(value)).toBeNull();
});

it("draws a serving as a scoop only when the pack is sold by weight", () => {
  expect(markShape("serving", "450 g · 15 servings")).toBe("scoop");
  expect(markShape("serving", "2.28 kg · 76 servings")).toBe("scoop");
  expect(markShape("serving", "180 tablets · 90 servings")).toBe("dot");
  expect(markShape("serving", "750 mg · 90 servings")).toBe("dot");
  expect(markShape("serving")).toBe("dot");
  expect(markShape("capsule", "60 capsules")).toBe("capsule");
});

it("measures the chosen size against the largest, whatever order the sizes come in", () => {
  const options = [{ id: "f", title: "Flavors", values: ["Banana"] }, { id: "s", title: "Size", values: ["76 Servings", "15 Servings", "30 Servings"] }];
  const at = (size: string) => packSize(options, { Flavors: "Banana", Size: size })!;
  expect(at("15 Servings")).toMatchObject({ label: "15 Servings", count: 15, largest: 76, unit: "serving" });
  expect(at("76 Servings").scale).toBe(1);
  expect(at("15 Servings").scale).toBeLessThan(at("30 Servings").scale);
  // One size is drawn full size.
  expect(packSize([{ id: "s", title: "Size", values: ["60 Capsules"] }], { Size: "60 Capsules" })).toMatchObject({ count: 60, largest: 60, scale: 1 });
  // Sizes that count different things can't be compared.
  expect(packSize([{ id: "s", title: "Size", values: ["60 Capsules", "30 Servings"] }], { Size: "60 Capsules" })).toBeNull();
});
