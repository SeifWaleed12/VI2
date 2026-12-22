import { listReviews } from "@/lib/medusa/services/reviews";
import ProductPage, { generateMetadata } from "../page";
import { getProductByHandle, listProducts } from "@/lib/medusa";
import { notFound } from "next/navigation";

jest.mock("@/lib/medusa/services/reviews", () => ({ listReviews: jest.fn() }));
jest.mock("@/components/product-reviews/ProductReviewSection", () => ({ ProductReviewSection: () => null, ProductReviewLink: () => null, ProductReviewLoading: () => null }));
jest.mock("@/lib/medusa", () => ({ getProductByHandle: jest.fn(), listProducts: jest.fn() }));
jest.mock("next/navigation", () => ({ notFound: jest.fn() }));
jest.mock("../ProductDetailClient", () => ({ __esModule: true, default: () => null }));

const product = (id: string, categories?: { id: string; name: string; handle: string }[]) =>
  ({ id, slug: id, name: id, categories } as never);
const render = async (slug = "whey", locale = "ar") =>
  (await ProductPage({ params: Promise.resolve({ slug, locale }) })) as unknown as { props: { product: { id: string }; similar: { id: string }[] } };

beforeEach(() => { jest.resetAllMocks(); jest.mocked(listReviews).mockResolvedValue(null as never); });

it("shows up to four similar products from the product's categories, never the product itself", async () => {
  jest.mocked(getProductByHandle).mockResolvedValue(product("p0", [{ id: "pcat_1", name: "Protein", handle: "protein" }, { id: "pcat_2", name: "Whey", handle: "whey" }]));
  jest.mocked(listProducts).mockResolvedValue({ products: ["p1", "p0", "p2", "p3", "p4"].map((id) => product(id)), count: 9, limit: 5, offset: 0 });
  const page = await render();
  expect(page.props.similar.map((item) => item.id)).toEqual(["p1", "p2", "p3", "p4"]);
  expect(listProducts).toHaveBeenCalledWith({ locale: "ar", category_id: ["pcat_1", "pcat_2"], limit: 5 });
});

it("skips similar products for a product without categories", async () => {
  jest.mocked(getProductByHandle).mockResolvedValue(product("p0"));
  expect((await render()).props.similar).toEqual([]);
  expect(listProducts).not.toHaveBeenCalled();
});

it("still shows the product when similar products cannot load", async () => {
  jest.mocked(getProductByHandle).mockResolvedValue(product("p0", [{ id: "pcat_1", name: "Protein", handle: "protein" }]));
  jest.mocked(listProducts).mockRejectedValue(new Error("Catalog temporarily unavailable."));
  const page = await render("whey", "en");
  expect(page.props).toMatchObject({ product: { id: "p0" }, similar: [] });
});

it("answers 404 for an unknown product", async () => {
  jest.mocked(getProductByHandle).mockResolvedValue(null);
  jest.mocked(notFound).mockImplementation(() => { throw new Error("NOT_FOUND"); });
  await expect(render("missing")).rejects.toThrow("NOT_FOUND");
  expect(notFound).toHaveBeenCalled();
});

it("streams one shared review read without blocking the product on a slow review service", async () => {
  jest.mocked(getProductByHandle).mockResolvedValue(product("p0"));
  jest.mocked(listReviews).mockReturnValue(new Promise(() => {}));
  const page = await render("whey", "ar");
  expect(page.props.product.id).toBe("p0");
  expect(listReviews).toHaveBeenCalledTimes(1);
  expect(listReviews).toHaveBeenCalledWith("p0", "ar");
});

it("names the browser tab and the shared link after the product, and leaves failures to the page", async () => {
  const params = Promise.resolve({ slug: "whey", locale: "en" });
  jest.mocked(getProductByHandle).mockResolvedValueOnce({ id: "p0", name: "Whey", description: "24 g of protein.", image: "https://cdn.test/a.jpg" } as never);
  expect(await generateMetadata({ params })).toEqual({
    title: "Whey | Vi2", description: "24 g of protein.",
    openGraph: { title: "Whey | Vi2", description: "24 g of protein.", images: ["https://cdn.test/a.jpg"] },
  });
  jest.mocked(getProductByHandle).mockResolvedValueOnce(null);
  expect(await generateMetadata({ params })).toEqual({});
  jest.mocked(getProductByHandle).mockRejectedValueOnce(new Error("Catalog temporarily unavailable."));
  expect(await generateMetadata({ params })).toEqual({});
});
