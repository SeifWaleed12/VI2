"use client";

import {
  BadgeCheck,
  Check,
  ChevronRight,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  Truck,
  ZoomIn,
} from "lucide-react";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";

import CatalogImage from "@/components/CatalogImage";
import Link from "@/components/LocaleLink";
import VariantSelector from "@/components/VariantSelector";
import { useCart } from "@/context/CartContext";
import { useLanguage } from "@/context/LanguageContext";
import { useOutOfView } from "@/hooks/use-out-of-view";
import { isLowStock } from "@/lib/catalogMeta";
import { categoryHref } from "@/lib/category-tree";
import { message, type MessageKey } from "@/lib/i18n";
import { packSize, sizesToBuy } from "@/lib/pack";
import { isFlavorOption, pickerOptions } from "@/lib/product-variants";
import type { Product } from "@/types/product";

import { Magnifier, PackDays } from "./Pack";
import styles from "./ProductDetail.module.css";
import { useLabelTurn } from "./use-label-turn";
import { useProductPurchase } from "./use-product-purchase";

// A longer description gets its own section instead of the line under the title.
const LEAD_MAX_LENGTH = 220;

const formatPrice = (value: number) => new Intl.NumberFormat("en-EG", { maximumFractionDigits: 2 }).format(value);
const shopHref = (category?: { id: string; handle: string }) => category ? categoryHref(category.id, category.handle) : "/shop";

export default function ProductDetailClient({
  product,
  similar,
  reviewContent,
  reviewSummary,
}: {
  product: Product;
  similar: Product[];
  reviewContent?: ReactNode;
  reviewSummary?: ReactNode;
}) {
  const { openCart } = useCart();
  const { language } = useLanguage();
  const locale = language === "ar" ? "ar" : "en";
  const text = (key: MessageKey, count?: number) => message(locale, key).replace("{count}", String(count));
  const money = (value: number) => `${formatPrice(value)} ${text("nav.egp")}`;

  const {
    options, variants, selectedOptions, selectedVariant, invalidSelection,
    price, compareAtPrice, stock, inventoryKnown, priced, inStock, canBuy, soldOut,
    inCart, addable, allInCart, fewerLeft, canAdd, maxQuantity, quantity, cartState,
    setQuantity, selectOption, addToCart, buyNow,
  } = useProductPurchase(product, locale);

  const [shareCopied, setShareCopied] = useState(false);
  const [photo, setPhoto] = useState(0);
  // Counts the shopper's choices: each one sets the photo down again.
  const [moves, setMoves] = useState(0);
  const addButton = useRef<HTMLButtonElement>(null);
  const addButtonOutOfView = useOutOfView(addButton);

  const hero = useRef<HTMLDivElement>(null);
  useLabelTurn(hero, product.nutritionLabel);

  const choices = pickerOptions(options);
  const fixedOptions = options.filter((option) => option.values.length === 1 && !choices.some((choice) => choice.title === option.title));
  // The first photo slot shows the chosen flavor's own photo when it has one.
  const photos = product.images ?? [product.image];
  const shownPhoto = (photo === 0 && selectedVariant?.image) || photos[photo] || product.image;
  const contents = selectedVariant?.description;
  const size = packSize(options, selectedOptions);

  const optionLabel = (title: string) =>
    isFlavorOption(title) ? text("pdp.flavor") : title.trim().toLowerCase() === "size" ? text("pdp.size") : title;

  const stockNote = !canBuy ? ""
    : soldOut ? text("pdp.soldOutNow")
      : allInCart ? (inCart === 1 ? text("pdp.lastInCart") : text("pdp.allInCart", inCart))
        : fewerLeft ? text("pdp.onlyMore", addable) : "";
  const availability = invalidSelection ? text("pdp.invalidSelection")
    : !inStock || soldOut ? text(inventoryKnown === false ? "pdp.unconfirmed" : "pdp.outOfStock")
      : isLowStock(stock) ? text("pdp.lowStock", stock) : text("pdp.inStock");
  const priceText = priced ? money(price) : text("pdp.priceUnavailable");
  const addLabel = !canBuy || soldOut
    ? (invalidSelection ? text("pdp.unavailable") : !priced ? text("pdp.priceUnavailable") : availability)
    : text(cartState === "pending" ? "pdp.adding" : cartState === "added" ? "pdp.added" : "pdp.addToCart");

  const firstCategory = product.categories?.[0];
  const brandHref = product.brandId ? `/shop?brand_id=${encodeURIComponent(product.brandId)}` : null;
  const brandName = brandHref ? <Link href={brandHref} className={styles.textLink}>{product.brand}</Link> : product.brand;
  const longDescription = product.description.length > LEAD_MAX_LENGTH;

  const facts: { label: string; value: ReactNode }[] = [
    ...(contents ? [{ label: text("pdp.contents"), value: <bdi>{contents}</bdi> }] : []),
    ...choices.filter((option) => selectedOptions[option.title] !== size?.label).map((option) => ({ label: optionLabel(option.title), value: <bdi>{selectedOptions[option.title]}</bdi> })),
    ...fixedOptions.filter((option) => option.values[0] !== size?.label).map((option) => ({ label: optionLabel(option.title), value: <bdi>{option.values[0]}</bdi> })),
    ...(product.brand ? [{ label: text("pdp.brand"), value: brandName }] : []),
    ...(product.categories?.length
      ? [{
          label: text("pdp.categories"),
          value: product.categories.map((category) => (
            <Link key={category.id} href={shopHref(category)} className={styles.textLink}>{category.name}</Link>
          )),
        }]
      : []),
    // Seif (2026-10-24): only the approval is shown, never the registration number.
    ...(product.eda?.approved
      ? [{
          label: text("pdp.eda"),
          value: (
            <span className={styles.edaBadge}>
              <BadgeCheck size={18} strokeWidth={1.6} aria-hidden="true" />
              {text("pdp.edaApproved")}
            </span>
          ),
        }]
      : []),
  ];

  function choose(title: string, value: string) {
    selectOption(title, value);
    setPhoto(0);
    setMoves(moves + 1);
  }

  function showPhoto(index: number) {
    setPhoto(index);
    setMoves(moves + 1);
  }

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url: window.location.href });
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1600);
    } catch {
      // The shopper cancelled sharing.
    }
  }

  return (
    <main className={styles.page} data-no-translate>
      <div ref={hero} className={styles.hero}>
        <div className={styles.top}>
          <nav className={styles.breadcrumbs} aria-label={text("pdp.breadcrumb")}>
            <ol>
              <li><Link href="/">{text("pdp.home")}</Link></li>
              <li><ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" /><Link href="/shop">{text("pdp.shop")}</Link></li>
              {firstCategory && (
                <li><ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" /><Link href={shopHref(firstCategory)}>{firstCategory.name}</Link></li>
              )}
              <li><ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" /><span aria-current="page">{product.name}</span></li>
            </ol>
          </nav>
        </div>

        <div className={styles.stage}>
          <div className={styles.set} data-turn="pack">
            <Magnifier key={moves} src={shownPhoto} className={moves ? `${styles.pack} ${styles.setDown}` : styles.pack}>
              <CatalogImage
                src={shownPhoto}
                alt={product.name}
                fetchPriority="high"
                className={styles.photo}
                placeholderClassName={styles.noPhoto}
              />
            </Magnifier>
            {product.badge && <span className={styles.badge}>{product.badge}</span>}
            {!shownPhoto && <p className={styles.photoNote}>{text("pdp.noPhoto")}</p>}
            {photos.length > 1 && (
              <div className={styles.thumbs}>
                {photos.map((src, index) => (
                  <button key={src} type="button" className={styles.thumb} aria-pressed={index === photo}
                    aria-label={`${text("pdp.photo")} ${index + 1} / ${photos.length}`} onClick={() => showPhoto(index)}>
                    <CatalogImage src={src} alt="" className={styles.thumbImage} />
                  </button>
                ))}
              </div>
            )}
          </div>
          {product.nutritionLabel && (
            <div className={styles.label} data-turn="label">
              <div className={styles.labelPhoto} data-turn="zoom">
                <Magnifier src={product.nutritionLabel} className={styles.labelGlass}>
                  <CatalogImage src={product.nutritionLabel} alt={text("pdp.nutritionAlt")} loading="lazy" decoding="async" className={styles.photo} />
                </Magnifier>
              </div>
            </div>
          )}
        </div>

        <div className={styles.side}>
          <div className={styles.card}>
            <div className={styles.heading}>
              <h1 className={styles.title} dir="auto">{product.name}</h1>
              <button type="button" className={styles.shareButton} onClick={share} aria-label={text(shareCopied ? "pdp.linkCopied" : "pdp.share")}>
                {shareCopied ? <Check size={18} strokeWidth={1.6} /> : <Share2 size={18} strokeWidth={1.6} />}
              </button>
              <span className={styles.srOnly} aria-live="polite">{shareCopied ? text("pdp.linkCopied") : ""}</span>
              <div className={styles.byline}>
                {product.brand && <p>{text("pdp.by")} <strong>{brandName}</strong></p>}
                {reviewSummary}
              </div>
              {product.description && !longDescription && <p className={styles.lead} dir="auto">{product.description}</p>}
              {contents && <p className={styles.contents} dir="auto">{contents}</p>}
            </div>

            {choices.length > 0 && (
              <VariantSelector
                options={choices}
                variants={variants}
                selectedOptions={selectedOptions}
                onSelectOption={choose}
                outOfStockLabel={text("pdp.optionUnavailable")}
                optionLabel={optionLabel}
                formatPrice={money}
              />
            )}

            <section className={styles.buy} aria-label={product.name}>
              <div className={styles.offer}>
                <div className={styles.priceRow} role="status" aria-atomic="true">
                  <strong key={priceText} className={priced ? styles.price : styles.priceMissing}>{priceText}</strong>
                  {priced && compareAtPrice !== undefined && compareAtPrice > price && (
                    <s className={styles.comparePrice}>{money(compareAtPrice)}</s>
                  )}
                </div>
                <p className={inStock && !soldOut ? styles.stock : styles.stockOut} role="status" aria-atomic="true">
                  <span className={styles.stockDot} aria-hidden="true" />
                  {availability}
                </p>
              </div>

              <div className={styles.buyRow}>
                <div className={styles.quantity} role="group" aria-label={text("pdp.quantity")}>
                  <button type="button" aria-label={text("pdp.decrease")} onClick={() => setQuantity(Math.max(1, quantity - 1))} disabled={!canAdd || quantity <= 1}>
                    <Minus size={16} />
                  </button>
                  <output aria-live="polite">{quantity}</output>
                  <button type="button" aria-label={text("pdp.increase")} onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))} disabled={!canAdd || quantity >= maxQuantity}>
                    <Plus size={16} />
                  </button>
                </div>
                <button ref={addButton} type="button" className={styles.addButton} disabled={!canAdd || cartState === "pending"} onClick={addToCart}>
                  {canBuy && (cartState === "added" ? <Check size={18} /> : <ShoppingBag size={18} />)}
                  {addLabel}
                </button>
                <button type="button" className={styles.buyNow} disabled={!canAdd || cartState === "pending"} onClick={buyNow}>
                  {text("pdp.buyNow")}
                </button>
              </div>
              {cartState === "failed" && <p className={styles.error} role="alert">{text("pdp.addFailed")}</p>}
              {stockNote && (
                <p className={styles.stockNote} role="status">
                  {stockNote}
                  {inCart > 0 && <button type="button" onClick={openCart}>{text("pdp.viewCart")}</button>}
                </p>
              )}

              <p className={styles.delivery}>
                <Truck size={20} strokeWidth={1.5} aria-hidden="true" />
                <span><strong>{text("pdp.delivery")}</strong> {text("pdp.deliveryFee")}</span>
              </p>
            </section>
          </div>

          {(size || facts.length > 0) && (
            <section className={styles.panel} aria-labelledby="product-details">
              <h2 id="product-details" className={styles.blockTitle}>
                {size ? (
                  <>
                    <span className={styles.srOnly}>{size.label}</span>
                    {/* The number runs up or down to a newly chosen size. */}
                    <bdi aria-hidden="true"><span className={styles.number} style={{ "--count": size.count } as CSSProperties} /> {size.label.replace(/^[\s\d]+/, "")}</bdi>
                  </>
                ) : text("pdp.pack")}
              </h2>
              {size && (
                <div>
                  <PackDays size={size} sizes={sizesToBuy(size, options, variants, selectedOptions)} locale={locale}
                    onChoose={(value) => choose(size.title, value)} />
                </div>
              )}
              {facts.length > 0 && (
                <dl className={styles.facts}>
                  {facts.map((fact) => (
                    <div key={fact.label}>
                      <dt>{fact.label}</dt>
                      <dd>{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          )}

          {product.nutritionLabel && (
            <section className={`${styles.panel} ${styles.nutrition}`} data-turn="panel" aria-labelledby="product-nutrition">
              <h2 id="product-nutrition" className={styles.blockTitle}>{text("pdp.nutrition")}</h2>
              {/* Phones only: there the photo beside the panel is out of sight. */}
              <div className={styles.phoneLabel} data-turn="frame">
                <div className={styles.labelPhoto} data-turn="phone">
                  <CatalogImage src={product.nutritionLabel} alt={text("pdp.nutritionAlt")} loading="lazy" decoding="async" className={styles.photo} />
                </div>
              </div>
              {choices.some((option) => isFlavorOption(option.title) && option.values.length > 1) && <p>{text("pdp.labelNote")}</p>}
              {/* The full-size photo in a new tab, where it can be zoomed to read the small print. */}
              <a href={product.nutritionLabel} target="_blank" rel="noopener" className={styles.enlarge}>
                <ZoomIn size={20} strokeWidth={1.6} aria-hidden="true" />
                {text("pdp.enlarge")}
              </a>
            </section>
          )}
        </div>
      </div>

      {longDescription && (
        <section className={`${styles.shell} ${styles.description}`} aria-labelledby="product-description">
          <h2 id="product-description" className={styles.blockTitle}>{text("pdp.description")}</h2>
          <p className={styles.prose} dir="auto">{product.description}</p>
        </section>
      )}

      <div className={styles.shell}>{reviewContent}</div>

      {similar.length > 0 && (
        <section className={styles.similar} aria-labelledby="similar-products">
          <div className={`${styles.shell} ${styles.similarHead}`}>
            <h2 id="similar-products" className={styles.blockTitle}>{text("pdp.similar")}</h2>
            <Link href={shopHref(firstCategory)} className={styles.viewAll}>
              {text("pdp.viewAll")}
              <ChevronRight size={16} strokeWidth={1.6} aria-hidden="true" />
            </Link>
          </div>
          <ul className={styles.tiles}>
            {similar.map((item) => (
              <li key={item.id}>
                <Link href={`/products/${item.slug}`} className={styles.tile}>
                  <span className={styles.tileStage}>
                    <CatalogImage src={item.image} alt={item.name} loading="lazy" decoding="async" className={styles.tilePhoto} placeholderClassName={styles.noPhoto} />
                  </span>
                  <span className={styles.tileName}>{item.name}</span>
                  <span className={styles.tileMeta}>
                    <span>{item.brand}</span>
                    <strong>{item.price > 0 ? money(item.price) : text("pdp.priceUnavailable")}</strong>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Shown while the page's own Add to cart button is off screen. */}
      <div className={styles.buyBar} inert={!addButtonOutOfView}>
        <span className={styles.buyBarPhoto}><CatalogImage src={shownPhoto} alt="" /></span>
        <strong className={styles.buyBarName}>{product.name}</strong>
        <div className={styles.buyBarSummary}>
          <span dir="auto">{[...Object.values(selectedOptions), ...(quantity > 1 ? [`${text("pdp.quantity")}: ${quantity}`] : [])].join(" · ")}</span>
          <strong>{priced ? money(price * quantity) : text("pdp.priceUnavailable")}</strong>
          {invalidSelection && <span>{text("pdp.unavailable")}</span>}
        </div>
        <button type="button" disabled={!canAdd || cartState === "pending"} onClick={addToCart}>{addLabel}</button>
        {cartState === "failed" && <p className={styles.buyBarNote} role="alert">{text("pdp.addFailed")}</p>}
        {stockNote && <p className={styles.buyBarNote} role="status">{stockNote}</p>}
      </div>
    </main>
  );
}
