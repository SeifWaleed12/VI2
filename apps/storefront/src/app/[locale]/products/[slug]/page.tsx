import type { Metadata } from "next";
import { cache, Suspense } from "react";
import { listReviews } from "@/lib/medusa/services/reviews";
import { ProductReviewSection, ProductReviewLink, ProductReviewLoading } from "@/components/product-reviews/ProductReviewSection";
import { isLocale, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";

import { getProductByHandle, listProducts } from "@/lib/medusa";
import type { Product } from "@/types/product";
import ProductDetailClient from "./ProductDetailClient";

type ProductPageProps = {
  params: Promise<{ slug: string; locale: string }>;
};

const SIMILAR_COUNT = 4;

// One catalog read serves both the page and its title.
const loadProduct = cache((slug: string, locale: Locale) => getProductByHandle(slug, undefined, locale));

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug, locale } = await params;
  // A missing product or an outage is answered by the page itself.
  const product = await loadProduct(slug, isLocale(locale) ? locale : "en").catch(() => null);
  if (!product) return {};
  const title = `${product.name} | Vi2`;
  const description = product.description || undefined;
  return { title, description, openGraph: { title, description, ...(product.image ? { images: [product.image] } : {}) } };
}

export default async function ProductPage({
  params,
}: ProductPageProps) {
  const { slug, locale: requested } = await params;
  const locale = isLocale(requested) ? requested : "en";
  const product = await loadProduct(slug, locale);

  if (!product) {
    notFound();
  }

  const reviews = listReviews(product.id, locale).catch(() => null);

  // Similar products share a category. Optional: without them the page still sells.
  const categoryIds = product.categories?.map((category) => category.id) ?? [];
  let similar: Product[] = [];
  if (categoryIds.length > 0) {
    try {
      const page = await listProducts({ locale, category_id: categoryIds, limit: SIMILAR_COUNT + 1 });
      similar = page.products.filter((item) => item.id !== product.id).slice(0, SIMILAR_COUNT);
    } catch {
      similar = [];
    }
  }

  return <ProductDetailClient product={product} similar={similar}
    // Keys only quiet React's dev warning for server elements passed as props.
    reviewSummary={<Suspense key="review-summary" fallback={null}><ProductReviewLink locale={locale} data={reviews} /></Suspense>}
    reviewContent={<Suspense key="review-content" fallback={<ProductReviewLoading locale={locale} />}><ProductReviewSection productId={product.id} locale={locale} data={reviews} /></Suspense>}
  />;
}
