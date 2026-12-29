import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import VariantSelector from "../VariantSelector";

jest.mock("../VariantSelector.module.css", () => ({ __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) }));
it("uses native grouped radios and marks availability for the complete selection", () => {
  const html = renderToStaticMarkup(createElement(VariantSelector, {
    options: [{ id: "size", title: "Size", values: ["S", "M"] }],
    selectedOptions: { Size: "S", Flavor: "Vanilla" },
    variants: [
      { id: "s", title: "S", options: { Size: "S", Flavor: "Vanilla" }, price: 100, stock: 1, inStock: true },
      { id: "m", title: "M", options: { Size: "M", Flavor: "Chocolate" }, price: 200, stock: 1, inStock: true },
    ],
    onSelectOption: jest.fn(),
  }));
  expect(html).toContain("<fieldset");
  expect(html).toContain("<legend");
  expect(html.match(/type="radio"/g)).toHaveLength(2);
  expect(html.match(/checked=""/g)).toHaveLength(1);
  expect(html).toContain('aria-label="M (Unavailable)"');
  const names = [...html.matchAll(/name="([^"]+)"/g)].map((match) => match[1]);
  expect(new Set(names).size).toBe(1);
  expect(html).not.toContain("tabindex");
});

it("uses neutral unavailable wording for both sold-out variants and impossible combinations", () => {
  const html = renderToStaticMarkup(createElement(VariantSelector, {
    options: [{ id: "size", title: "Size", values: ["S", "M", "L"] }],
    selectedOptions: { Size: "S", Flavor: "Vanilla" },
    variants: [
      { id: "s", title: "S", options: { Size: "S", Flavor: "Vanilla" }, price: 100, stock: 1, inStock: true },
      { id: "m", title: "M", options: { Size: "M", Flavor: "Vanilla" }, price: 200, stock: 0, inStock: false },
    ],
    onSelectOption: jest.fn(),
  }));
  expect(html).toContain('aria-label="M (Unavailable)"');
  expect(html).toContain('aria-label="L (Unavailable)"');
});

it("does not call a flavor unavailable because its tub holds another serving count", () => {
  const tub = (Flavor: string, servings: number, inStock: boolean) =>
    ({ id: Flavor, title: "", options: { Flavor, Size: `${servings} Servings` }, price: 100, stock: inStock ? 1 : 0, inStock });
  const html = renderToStaticMarkup(createElement(VariantSelector, {
    options: [{ id: "f", title: "Flavor", values: ["Peanut", "Cocoa", "Mint"] }],
    selectedOptions: { Size: "43 Servings", Flavor: "Peanut" },
    variants: [tub("Peanut", 43, true), tub("Cocoa", 42, true), tub("Mint", 20, false)],
    onSelectOption: jest.fn(),
  }));
  expect(html).toContain('aria-label="Cocoa"');
  expect(html).toContain('aria-label="Mint (Unavailable)"');
});

it("keeps a flavor available when its closest size is sold out but another size can be bought", () => {
  const tub = (Flavor: string, servings: number, inStock: boolean) =>
    ({ id: `${Flavor}-${servings}`, title: "", options: { Flavor, Size: `${servings} Servings` }, price: 100, stock: inStock ? 1 : 0, inStock });
  const html = renderToStaticMarkup(createElement(VariantSelector, {
    options: [{ id: "f", title: "Flavor", values: ["Vanilla", "Strawberry"] }, { id: "s", title: "Size", values: ["43 Servings", "72 Servings"] }],
    selectedOptions: { Size: "43 Servings", Flavor: "Vanilla" },
    variants: [tub("Vanilla", 43, true), tub("Vanilla", 72, false), tub("Strawberry", 42, false), tub("Strawberry", 72, true)],
    onSelectOption: jest.fn(),
  }));
  expect(html).toContain('aria-label="Strawberry"');
  expect(html).toContain('aria-label="72 Servings (Unavailable)"');
});
