"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useCart } from "@/context/CartContext";
import { useLocaleRouter } from "@/hooks/use-locale-router";
import type { Locale } from "@/lib/i18n";
import { listProducts } from "@/lib/medusa/services/products";
import { initialSelection, isPurchasableVariant, matchesSelection } from "@/lib/product-variants";
import type { Product, ProductOption, ProductVariant } from "@/types/product";

// The most one press of "Add to cart" can add.
const MAX_PER_ADD = 10;
const ADDED_MESSAGE_MS = 1400;

// Medusa gives products without real options one placeholder option.
const isPlaceholderOption = (option: ProductOption) =>
  option.title === "Default option" || option.values.every((value) => value === "Default option value");

// The chosen variant, how many of it the cart can still take, and buying it.
export function useProductPurchase(product: Product, locale: Locale) {
  const router = useLocaleRouter();
  const { addItem, items } = useCart();

  const [picked, setQuantity] = useState(1);
  // A variant's limit read fresh after Medusa refused an add.
  const [fresh, setFresh] = useState<{ variantId?: string; limit?: number }>();
  const [cartState, setCartState] = useState<"idle" | "pending" | "added" | "failed">("idle");
  const addInFlight = useRef(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (resetTimer.current) clearTimeout(resetTimer.current);
  }, []);

  const options = useMemo(
    () => (product.options ?? []).filter((option) => !isPlaceholderOption(option)),
    [product.options],
  );
  const variants: ProductVariant[] = useMemo(() => product.variants ?? [], [product.variants]);

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() =>
    initialSelection(options, variants),
  );

  const selectedVariant = useMemo(
    () => options.length === 0
      ? variants.find(isPurchasableVariant) ?? variants[0]
      : variants.find((variant) => matchesSelection(variant, selectedOptions)),
    [options.length, variants, selectedOptions],
  );
  const invalidSelection = variants.length > 0 && !selectedVariant;
  const price = variants.length ? selectedVariant?.price ?? 0 : product.price;
  const compareAtPrice = variants.length ? selectedVariant?.compareAtPrice : product.compareAtPrice;
  const stock = variants.length ? selectedVariant?.stock ?? 0 : product.stock;
  const inventoryKnown = variants.length ? selectedVariant?.inventoryKnown : product.inventoryKnown;
  const priced = Number.isFinite(price) && price > 0;
  const inStock = !invalidSelection && (selectedVariant ? (selectedVariant.inStock ?? stock > 0) : product.inStock === true);
  const canBuy = priced && inStock;
  // What the cart may still take: Medusa's limit (or the fresh one) less what
  // it already holds of this variant. No limit means up to MAX_PER_ADD at a time.
  const variantId = selectedVariant?.id ?? product.variantId;
  const limit = fresh && fresh.variantId === variantId ? fresh.limit : (variants.length ? selectedVariant?.maxQuantity : product.maxQuantity);
  const inCart = items.reduce((sum, item) => (item.product.variantId === variantId ? sum + item.quantity : sum), 0);
  const addable = limit === undefined ? MAX_PER_ADD : Math.max(0, limit - inCart);
  const soldOut = limit === 0;
  const allInCart = !soldOut && inCart > 0 && addable === 0;
  const canAdd = canBuy && !soldOut && addable > 0;
  const maxQuantity = Math.max(1, Math.min(addable, MAX_PER_ADD));
  const quantity = Math.min(picked, maxQuantity);
  // Medusa refused the quantity the shopper asked for, and fewer are left.
  const fewerLeft = fresh?.variantId === variantId && addable < picked;

  function selectOption(title: string, value: string) {
    setSelectedOptions((current) => ({ ...current, [title]: value }));
    setQuantity(1);
  }

  // Adds the selected variant; Buy now does it quietly and goes to checkout,
  // so the order, its totals and any promo code all use the one cart.
  async function addSelected(buyNow: boolean) {
    if (!canAdd || addInFlight.current) return;
    addInFlight.current = true;
    if (resetTimer.current) clearTimeout(resetTimer.current);
    setCartState("pending");
    try {
      const selected = {
        ...product,
        variantId: selectedVariant?.id ?? product.variantId,
        price,
        compareAtPrice,
        size: selectedOptions.Size ?? product.size,
        flavor: selectedOptions.Flavor ?? product.flavor,
        stock,
      };
      const success = buyNow ? await addItem(selected, quantity, { quiet: true }) : await addItem(selected, quantity);
      if (success && buyNow) return router.push("/checkout");
      if (!success && await stockChanged()) return setCartState("idle");
      setCartState(success ? "added" : "failed");
      if (success) resetTimer.current = setTimeout(() => setCartState("idle"), ADDED_MESSAGE_MS);
    } catch {
      setCartState("failed");
    } finally {
      addInFlight.current = false;
    }
  }

  // After a refusal, reads this variant's stock fresh: when less is left than
  // was asked for, the page says so instead of "try again".
  async function stockChanged() {
    try {
      const { products } = await listProducts({ locale, id: [product.id], limit: 1, fresh: true });
      const latest = products[0]?.variants?.find((variant) => variant.id === variantId)?.maxQuantity;
      setFresh({ variantId, limit: latest });
      return latest !== undefined && latest - inCart < quantity;
    } catch {
      return false;
    }
  }

  return {
    options, variants, selectedOptions, selectedVariant, invalidSelection,
    price, compareAtPrice, stock, inventoryKnown, priced, inStock, canBuy, soldOut,
    inCart, addable, allInCart, fewerLeft, canAdd, maxQuantity, quantity, cartState,
    setQuantity, selectOption,
    addToCart: () => addSelected(false),
    buyNow: () => addSelected(true),
  };
}
