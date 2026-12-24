import { createElement, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import ProductDetailClient from "../ProductDetailClient";
import type { Product } from "@/types/product";

let language: "en" | "ar" = "en";
jest.mock("@/components/CatalogImage.module.css", () => ({}));
jest.mock("../ProductDetail.module.css", () => ({ __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) }));
jest.mock("../Pack.module.css", () => ({ __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) }));
jest.mock("lucide-react", () => new Proxy({}, { get: () => () => null }));
jest.mock("@/components/VariantSelector", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/LocaleLink", () => ({ __esModule: true, default: ({ href, children }: { href: string; children: ReactNode }) => createElement("a", { href }, children) }));
let cartItems: { product: { variantId?: string }; quantity: number }[] = [];
jest.mock("@/context/CartContext", () => ({ useCart: () => ({ addItem: jest.fn(), items: cartItems, openCart: jest.fn() }) }));
jest.mock("@/lib/medusa/services/products", () => ({ listProducts: jest.fn() }));
jest.mock("@/context/LanguageContext", () => ({ useLanguage: () => ({ language }) }));
jest.mock("@/hooks/use-locale-router", () => ({ useLocaleRouter: () => ({ push: jest.fn() }) }));

const base: Product = {
  id: "prod_1", slug: "whey", name: "Whey", shortName: "Whey", brand: "", category: "", description: "",
  price: 300, rating: 0, reviewCount: 0, image: "", stock: 5, inStock: true,
};
const render = (product: Partial<Product>) =>
  renderToString(createElement(ProductDetailClient, { product: { ...base, ...product }, similar: [] }));

beforeEach(() => { language = "en"; cartItems = []; });

it("shows only real product facts, with no serving, form or delivery-threshold claims", () => {
  const html = render({ servings: 30, size: "2kg", flavor: "Vanilla" });
  expect(html).toContain("300 EGP");
  for (const invented of ["serving", "Capsules", "Powder", "See package", "Free over", "Authentic", "Lab data", "Daily Wellness"]) {
    expect(html).not.toContain(invented);
  }
});

it("shows only the EDA approved badge, never the registration number", () => {
  const approved = render({ eda: { registrationNumber: "12345/2026", approved: true } });
  expect(approved).toContain("EDA approved");
  expect(approved).not.toContain("12345/2026");
  const pending = render({ eda: { registrationNumber: "999", approved: false } });
  expect(pending).not.toContain("999");
  expect(pending).not.toContain("EDA approved");
  expect(pending).not.toContain("EDA registration");
  expect(render({})).not.toContain("EDA registration");
});

it("does not sell a product without a price", () => {
  const html = render({ price: 0 });
  expect(html).toContain("Price unavailable");
  expect(html).not.toContain("0 EGP");
  expect(html).not.toMatch(/<button[^>]*class="buyNow"(?![^>]*disabled)/);
});

it("speaks Arabic on the Arabic store", () => {
  language = "ar";
  const html = render({ eda: { registrationNumber: "1", approved: true }, brand: "Optimum" });
  expect(html).toContain("معتمد من هيئة الدواء");
  expect(html).toContain("300 ج.م");
});

it.each(["en", "ar"] as const)("never displays a SKU in %s", (locale) => {
  language = locale;
  expect(render({ variants: [{ id: "v1", title: "Default", sku: "PRIVATE-SKU-123", price: 300, stock: 2, inStock: true }] })).not.toContain("PRIVATE-SKU-123");
});

it("does not inherit a different variant's comparison price", () => {
  const html = render({ compareAtPrice: 500, variants: [{ id: "v1", title: "Default", price: 300, stock: 2, inStock: true }] });
  expect(html).not.toContain("<s ");
  expect(html).not.toContain("500 EGP");
});

it("renders catalog HTML as escaped text, never executable elements", () => {
  const html = render({ description: '<img src=x onerror=alert(1)><script>alert(1)</script>' });
  expect(html).toContain("&lt;script&gt;");
  expect(html).not.toContain("<script>");
  expect(html).not.toContain("<img src=x");
});

it("keeps the selected variant unpriced even when the product has a price", () => {
  const html = render({ variants: [{ id: "v1", title: "Default", price: 0, stock: 3, inStock: true }] });
  expect(html).toContain("Price unavailable");
  expect(html).not.toContain("300 EGP");
});

it("uses the same unknown-inventory wording for stock and the disabled action", () => {
  const html = render({ inStock: false, inventoryKnown: false });
  expect(html).toContain("Availability unconfirmed");
  expect(html).not.toContain("Out of stock");
});

it("loads only below-fold related media lazily", () => {
  const html = renderToString(createElement(ProductDetailClient, {
    product: { ...base, image: "/main.jpg" },
    similar: [{ ...base, id: "related", image: "/related.jpg" }],
  }));
  expect(html).toMatch(/<img[^>]*loading="lazy"[^>]*decoding="async"[^>]*src="\/related.jpg"/);
  expect(html).not.toMatch(/<img[^>]*loading="lazy"[^>]*src="\/main.jpg"/);
});

it("renders availability only once, in the visible live region", () => {
  const html = render({ stock: 20 });
  expect(html.match(/In stock/g)).toHaveLength(1);
  expect(html).toMatch(/<p class="stock" role="status" aria-atomic="true">/);
});

it("opens on a purchasable native default variant when no real options are shown", () => {
  const html = render({ variants: [
    { id: "soldout", title: "Default", price: 300, stock: 0, inStock: false },
    { id: "available", title: "Default", price: 450, stock: 4, inStock: true },
  ] });
  expect(html).toContain("450 EGP");
  expect(html).not.toContain("300 EGP");
  expect(html).not.toContain("Out of stock");
});

it("offers every photo as a labelled thumbnail, and none for a single photo", () => {
  const html = render({ image: "https://cdn.test/a.jpg", images: ["https://cdn.test/a.jpg", "https://cdn.test/b.jpg", "https://cdn.test/c.jpg"] });
  expect(html.match(/aria-pressed=/g)).toHaveLength(3);
  expect(html).toContain('aria-pressed="true" aria-label="Show photo 1 / 3"');
  expect(html).toContain("https://cdn.test/c.jpg");
  expect(render({ image: "https://cdn.test/a.jpg" })).not.toContain("aria-pressed=");
});

it("says the last one is already in the cart, offers the cart, and limits nothing it doesn't know", () => {
  cartItems = [{ product: { variantId: "v1" }, quantity: 1 }];
  const html = render({ variantId: "v1", stock: 1, maxQuantity: 1 });
  expect(html).toContain("You already have the last one in your cart.");
  expect(html).toContain("View cart");
  expect(html).toMatch(/class="addButton" disabled=""/);
  language = "ar";
  expect(render({ variantId: "v1", stock: 1, maxQuantity: 1 })).toContain("آخر قطعة موجودة في سلتك بالفعل.");
  language = "en";
  // Untracked stock or backorders: no limit, so nothing is blocked.
  expect(render({ variantId: "v1", stock: 0 })).not.toContain("already have");
});

it("shows the store's usual letter when there is no photo, and says so", () => {
  const options = [{ id: "s", title: "Size", values: ["15 Servings"] }, { id: "f", title: "Flavors", values: ["Vanilla", "Mango"] }];
  const variants = [{ id: "v1", title: "Vanilla", options: { Size: "15 Servings", Flavors: "Vanilla" }, price: 300, stock: 20, inStock: true, description: "450 g · 15 servings" }];
  const html = render({ options, variants });
  expect(html).toContain("No photo yet");
  expect(html).toMatch(/role="img" aria-label="Whey">W<\/div>/);
  // The pack line stands under the description and in the pack facts.
  expect(html.match(/450 g · 15 servings/g)).toHaveLength(2);
  const withPhoto = render({ image: "https://cdn.test/a.jpg", options, variants });
  expect(withPhoto).not.toContain("No photo yet");
  expect(withPhoto).not.toContain('role="img"');
});

it("offers a magnifier only over a real photo", () => {
  expect(render({ image: "https://cdn.test/a.jpg" })).toContain('class="lens"');
  expect(render({})).not.toContain('class="lens"');
  // The label can be read the same way.
  expect(render({ nutritionLabel: "https://cdn.test/label.jpg" })).toContain('class="lens"');
});

it("counts out the chosen size against the largest, and only for a size that can be counted", () => {
  const variants = [{ id: "v1", title: "30", options: { Size: "30 Servings" }, price: 300, stock: 20, inStock: true, description: "900 g · 30 servings" }];
  const html = render({ options: [{ id: "s", title: "Size", values: ["76 Servings", "30 Servings"] }], variants });
  expect(html.match(/class="dot"/g)).toHaveLength(76);
  expect(html.match(/data-filled="true"/g)).toHaveLength(30);
  expect(html).toContain("The lighter dots show what the largest size adds.");
  const one = render({ options: [{ id: "s", title: "Size", values: ["30 Servings"] }], variants });
  expect(one.match(/class="dot"/g)).toHaveLength(30);
  expect(one).not.toContain("lighter");
  const weighed = render({ options: [{ id: "s", title: "Size", values: ["500 g"] }], variants: [{ ...variants[0], options: { Size: "500 g" } }] });
  expect(weighed).not.toContain('class="dot"');
  expect(weighed).toContain("This pack");
});

it("puts a short description under the title and a long one in its own section", () => {
  const short = render({ description: "Whey protein powder." });
  expect(short).toContain('class="lead"');
  expect(short).not.toContain("product-description");
  const long = render({ description: "Protein ".repeat(40) });
  expect(long).not.toContain('class="lead"');
  expect(long).toContain('id="product-description"');
});

it("keeps the buy bar out of reach until the page's own button leaves the screen", () => {
  expect(render({})).toMatch(/class="buyBar" inert=""/);
});

it("says the label can differ by flavor only when there are flavors to choose from", () => {
  const nutritionLabel = "https://cdn.test/label.jpg";
  const flavors = (values: string[]) => render({ nutritionLabel, options: [{ id: "f", title: "Flavors", values }] });
  expect(flavors(["Banana", "Vanilla"])).toContain("It can differ by flavor.");
  expect(flavors(["Banana"])).not.toContain("It can differ by flavor.");
});

it("starts the day count at one a day", () => {
  const html = render({ options: [{ id: "s", title: "Size", values: ["30 Servings"] }], variants: [{ id: "v", title: "30", sku: "S", price: 300, stock: 20, options: { Size: "30 Servings" } }] });
  expect(html).toContain("Servings a day");
  expect(html).toContain("Lasts 30 days");
});
