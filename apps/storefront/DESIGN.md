---
name: Vi2 Storefront
description: The Wellness Editorial — confident typography, warm neutrals and crisp commerce surfaces.
colors:
  ink: "#11110f"
  commerce-ink: "#181916"
  warm-paper: "#f5f2ed"
  cream: "#eee6db"
  cream-deep: "#ded9d2"
  muted-stone: "#8d8881"
  stone-deep: "#5e5a55"
  stone-soft: "#b8b2aa"
  white: "#ffffff"
  border: "rgba(17, 17, 15, 0.14)"
typography:
  display:
    fontFamily: "Bebas Neue, Cairo, Arial, sans-serif"
    fontWeight: 400
    lineHeight: 0.77
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Bebas Neue, Cairo, Arial, sans-serif"
    fontWeight: 400
    lineHeight: 0.82
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter, Cairo, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.8
  label:
    fontFamily: "Inter, Cairo, Arial, sans-serif"
    fontSize: "10px"
    fontWeight: 800
    letterSpacing: "0.12em"
  product-title:
    fontFamily: "Inter, Cairo, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.35
  arabic-heading:
    fontFamily: "Cairo, Inter, Arial, sans-serif"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "0em"
rounded:
  square: "0px"
  utility-pill: "999px"
  mobile-search: "9px"
  filter-sheet: "24px"
spacing:
  small: "8px"
  control-gap: "12px"
  medium: "16px"
  control-padding: "24px"
  desktop-gutter: "32px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.warm-paper}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "0px 24px"
  button-primary-hover:
    backgroundColor: "{colors.stone-deep}"
  button-light:
    backgroundColor: "{colors.warm-paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.square}"
    padding: "0px 24px"
  button-light-hover:
    backgroundColor: "{colors.white}"
  search-control:
    backgroundColor: "{colors.white}"
    textColor: "{colors.commerce-ink}"
    rounded: "{rounded.utility-pill}"
    padding: "0px 17px"
    height: "48px"
  account-field:
    backgroundColor: "#f2efe9"
    textColor: "{colors.commerce-ink}"
    rounded: "{rounded.square}"
    padding: "0px 15px"
    height: "52px"
  search-chip:
    backgroundColor: "transparent"
    textColor: "#625e57"
    rounded: "{rounded.utility-pill}"
    padding: "6px 9px"
---

# Design System: Vi2 Storefront

## Overview

**Creative North Star: "The Wellness Editorial"**

Vi2 is confident and editorial: large condensed English headings sit against warm paper, cream and muted stone. Product imagery provides the visual richness; the interface organizes it with dark text, restrained rules and clear rectangular commerce surfaces.

The component language is crisp and confident — square commerce surfaces, pill utility controls. Depth is flat at rest, softly layered for panels. These descriptions were confirmed by Seif on 2026-10-10; they name the incumbent implementation rather than propose a replacement.

**Key Characteristics:**
- Warm neutral surfaces with dark ink hierarchy.
- Condensed English display typography and distinct Arabic typography.
- Square product stages and commerce actions, with rounded utility controls.
- Tonal separation and thin borders; shadows reserved for selected panels.

This is a source-based snapshot of gpt/work on 2026-10-10. No running localhost:3000 preview or screenshot fixtures were available during extraction; computed styles, viewport appearance and accessibility conformance have not been verified. CSS modules and later responsive overrides remain authoritative where they differ from global defaults. Recorded small labels are existing implementation facts, not an endorsement of readability.

## Colors

The palette uses warm neutrals rather than a saturated brand accent. Frontmatter contains the exact extracted values; the names below describe their roles.

### Primary

- **Ink:** global text, display hierarchy and shared dark actions.
- **Commerce Ink:** the nearby dark neutral used by navigation, product cards and account controls. Retain this distinction when matching those components.

### Neutral

- **Warm Paper:** the page ground and quiet utility surfaces.
- **Cream:** warmer areas framing imagery and editorial content.
- **Deep Cream:** stronger tonal separation, including the main navigation bar.
- **Muted Stone:** secondary emphasis and subdued visual accents. The source calls this color olive, but its visible role is a warm gray.
- **Deep Stone:** dark hover treatment for shared primary actions.
- **Soft Stone:** lower-emphasis neutral detail.
- **White:** search surfaces and the light-button hover state.
- **Border:** translucent ink for understated separation.

### Pack colors (product page only)

- The top of a product page, its buy bar and each similar-product tile take the color of the pack's flavor (`PACK_COLORS` in `src/lib/pack.ts`). Text on a pack color is always ink, never gray or red. A pack color is content, not an accent: do not use it on other pages or controls.

**The Tonal Hierarchy Rule.** Use the incumbent warm neutral relationships to separate regions before adding new accent colors.

## Typography

English display uses Bebas Neue; body and utility text use Inter. Cairo replaces the English display language in Arabic. Fonts are loaded through next/font in src/app/layout.tsx, with global and RTL fallbacks in the stylesheets.

- **Display:** the global hero recipe uses clamp(96px, 8.4vw, 150px); its mobile recipe uses clamp(56px, 16vw, 82px). The current HomeHeroSlider has its own later module overrides; these global recipes are not its computed dimensions.
- **Headline:** recurring section headings use clamp(64px, 6.4vw, 108px), changing to clamp(50px, 14vw, 64px) in mobile rules.
- **Body:** global paragraph styling follows the frontmatter body role; product descriptions and account text use smaller local variants.
- **Label:** shared buttons use bold tracked text. Navigation and metadata have distinct smaller local sizes; do not flatten them into a single universal token.
- **Product title:** compact, heavier Inter separates product names from the smaller brand and metadata line.
- **Arabic heading:** Cairo, heavier weight, open line-height and zero tracking. Arabic paragraphs use line-height 1.75.

**The Language-Specific Type Rule.** Arabic uses Cairo and untracked connected text; do not transfer condensed English heading metrics to Arabic. Preserve left-to-right isolation for prices, references, email and telephone fields as implemented in RTL support.

## Layout

Major desktop shells are centered and capped at 1440px with 32px side gutters. The shop pairs a 250px filter sidebar with the product region. Its product grid changes from four columns to three at the 900px breakpoint, then two at 700px; the sidebar gives way to mobile filter controls.

Spacing is local and varied. The frontmatter names recurring distances, not a strict mathematical scale. Global home sections use large vertical intervals; current homepage modules define their own spacing. Account forms use a separate 1180px shell and a split form/illustration arrangement.

Navigation changes at 980px and has further changes at 700px. The hero uses its own 760px boundary with refinements at 430px and 390px. These are component-specific breakpoints, not one canonical device taxonomy.

**The Local Responsive Rule.** Preserve the target component's actual breakpoint behavior and later overrides instead of applying a global mobile rule to every surface.

## Elevation & Depth

Flat at rest, softly layered for panels. Product cards get separation from their warm image stage rather than a floating-card shadow. Thin borders divide navigation, catalog and forms. Selected containers and overlays use broad, low-opacity shadows.

- **Account shell:** 0 24px 70px rgba(24, 25, 22, 0.06), a quiet ambient lift around the split form.
- **Navigation drawer:** 24px 0 70px rgba(20, 20, 18, 0.16), a structural shadow for an overlay.
- **Search inset:** inset 0 0 0 1px rgba(24, 25, 22, 0.06), a subtle edge inside the white search pill.

**The Panel Depth Rule.** Keep ordinary product cards flat; reserve panel shadows for the components that already use them.

## Shapes

Product image stages, shared commerce buttons and account fields are square. Search and utility chips use pill silhouettes. The mobile filter sheet has rounded top corners; mobile search uses a small corner radius. Circular badges and icon details are local utility shapes rather than the default card silhouette.

**The Commerce-and-Utility Rule.** Match square commerce surfaces and rounded utility controls to their existing roles; do not round every component uniformly.

## Components

### Buttons

Shared dark and light variants have a minimum height of 54px, horizontal control padding from the frontmatter, bold tracked labels and square corners. Hover lifts the shared button by 2px over 180ms; the dark variant changes to Deep Stone and the light variant changes to White. Product add controls are outlined icon squares with local desktop/mobile dimensions. Account submit buttons use their own smaller label styling and disabled opacity.

Focus behavior varies in source. Preview snippets include a visible focus indicator for keyboard use; they do not imply that every source control already implements that indicator.

### Chips

Popular-search chips are transparent pills with a thin warm dark border, compact tracked text and a small internal padding. Utility-strip pills use a filled warm surface. Do not conflate them with product status badges, which are rectangular dark labels.

### Cards / Containers

Product cards use a square gradient image stage, contained photography and compact metadata below it. The desktop image stage has aspect-ratio 0.86, changing to 0.9 in mobile rules. Product images occupy most of the stage and use multiply blending. Pointer-capable hover scales the image to 1.045 over 420ms. Card metadata, price and outlined add control remain separate from the image stage.

### Inputs / Fields

Account fields are square warm surfaces with a thin translucent border, 52px height and a local 12px input size. Focus changes the background to a near-white tone and strengthens the border. The navigation search control is a white 48px pill with an inset edge; it opens the site's search interaction rather than behaving identically to an account field. Error and success notices have local semantic colors; preserve their actual message and state behavior.

### Navigation

The current sticky header has a utility strip, a deeper-cream main bar with logo/search/account/cart, and category navigation. Desktop category triggers use compact tracked text with a muted-stone underline on hover, keyboard focus and active state. Mobile uses a menu drawer and separate search treatment; it does not simply compress the desktop row.

### Hero and editorial sections

The hero combines a typography-led identity region with supplied imagery and slide controls. Imagery stays the central visual artifact, with restrained pill pagination. Treat hero crops, image versions and later mobile overrides as component-specific source facts. Large section headings pair with compact view-all links across product discovery modules.

Motion is brief and purposeful: shared action response, image scaling and hero crossfades. Global reduced-motion rules suppress animations and transitions; some modules carry additional reduced-motion rules.

## Do's and Don'ts

### Do:

- Do preserve warm neutral tonal hierarchy and clear dark text.
- Do pair English Bebas Neue display with Inter utility text and Cairo Arabic typography.
- Do keep product imagery contained and preserve the existing card metadata hierarchy.
- Do follow each component's own responsive and RTL rules.
- Do preserve reduced-motion behavior and explicit keyboard focus where implemented.

### Don't:

- Don't turn square commerce surfaces into a universal rounded-card system.
- Don't apply tracked, compressed English display metrics to Arabic text.
- Don't introduce a saturated accent palette as a side effect of documenting this system.
- Don't treat recorded tiny labels, focus gaps or source-only extraction as verified accessibility.
- Don't treat component-preview examples as evidence of real reviews, availability or medical claims.
