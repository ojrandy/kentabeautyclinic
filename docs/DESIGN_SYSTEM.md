# Design system

The look, the tokens and the rules for using them. Tokens are implemented in `src/app/globals.css`. Change both together.

## Character

A bright flagship showroom built from the real clinic: white marble, gold trim, fresh green, healthy skin. Premium and warm, never clinical-cold and never a generic template. The home page's art direction, "skincare lab meets spa", is in [HOME.md](HOME.md#art-direction) and uses these same tokens.

## Colour

| Token | Hex | Origin | Use |
|---|---|---|---|
| `lime` | `#ADF802` | Live site, logo | Accent and main button on dark surfaces |
| `leaf` | `#007215` | Live site | Links, main button on light surfaces |
| `forest` | `#1F3A1B` | Live site | Dark sections, footer, admin sidebar |
| `ink` | `#201E1F` | Logo | Text |
| `mint` | `#ECFDEE` | Product flyers | Soft backgrounds |
| `gold` | `#C9A227` | Jar lids, shelf trim; approximate | Fine lines, small details |
| `paper` | `#FAFCFA` | Product flyers | Page background |
| `studio` | `#E1E2DF` | The hero render's backdrop, measured | Behind the home hero image only, so its edges match while it loads |
| `leaf-deep` | `#00560F` | Darker leaf | Hover on leaf, text on mint |
| `muted` | `#556152` | Forest tint | Supporting text on light |
| `fog` | `#B9C7B5` | Forest tint | Supporting text on forest |
| `edge` | `#76856F` | Forest tint | Control borders |
| `line` | `#D6E0D4` | Forest tint | Dividers, skeletons, disabled fills |
| `danger`, `danger-deep`, `danger-soft` | `#B3261E`, `#8C1D17`, `#FDECEB` | Added for feedback | Errors, destructive buttons |
| `warning`, `warning-soft` | `#7A5200`, `#FDF3D7` | Added for feedback | Waiting states |

Measured contrast ratios:

| Pair | Ratio | Verdict |
|---|---|---|
| ink on paper | 16.08 | Any text |
| ink on lime | 12.79 | Any text |
| forest on paper | 12.13 | Any text |
| lime on forest | 9.65 | Any text |
| leaf on paper, or paper on leaf | 5.96 | Any text |
| gold on forest | 5.17 | Any text |
| muted on paper | 6.33 | Any text |
| fog on forest | 7.09 | Any text |
| danger on paper, or paper on danger | 6.34 | Any text |
| danger on danger-soft | 5.72 | Any text |
| warning on warning-soft | 6.25 | Any text |
| edge on paper | 3.80 | Borders and icons, not text |
| gold on paper | 2.35 | Decoration only |
| leaf on forest | 2.04 | Never |
| lime on paper | 1.26 | Never for text or icons |

Put `data-surface="dark"` on every dark section. It switches the focus ring from leaf to lime.

## Logo

Files are in `public/images/logo`. Use the `Logo` component for the full logo.

| File | Use | Colours |
|---|---|---|
| `symbol.svg` | Icons, small spaces, dark or coloured backgrounds | Lime |
| `logo-on-light.svg` | Light backgrounds | Ink, with "Beauty" in leaf, like the product labels |
| `logo-on-dark.svg` | Dark backgrounds | Lime symbol, paper text, "Beauty" in lime |

- The shapes were traced from the roll-up banner in `larry-shoot/_00A6320`, the largest flat print of the logo. Camera perspective was removed by aligning it with the last frame of `Kenta Beauty 2 with domain.mp4`.
- The side-by-side arrangement and its spacing come from the flyers.
- The dark version matches the logo on the live site (`kentabeautyclinic.com/images/logo.png`), which is only 252px wide. The light version follows the product labels.
- The cut-outs are transparent. Do not recolour, stretch or add effects.
- One exception, decided with the user on 29 December 2026: the home page hero is a 3D sculpture of `symbol.svg`, the exact outline extruded in frosted glass tinted with the logo's lime, with a gold edge ([HOME.md](HOME.md#3d-hero)). It is never stretched or redrawn. The client approves it with the hero still.
- After changing `symbol.svg`, run `npx tsx scripts/build-icons.mts` to rebuild the favicon and app icons.

## Type

- **Display:** Montserrat Alternates, 500 to 700, close to the lettering on the flyers.
- **Body and interface:** Montserrat, the live site's font.
- The script lettering belongs to the logo. Do not imitate it in headings.
- Body text is at least 16px. Prices use tabular figures.

## Shape, space and depth

- The logo's rounded leaf outline is the signature shape. Use it for image masks, the loader and the showroom skylight, not on every card. `rounded-leaf` (in `globals.css`) gives a box that outline: round, with its point at the top left. The home page uses it for chapter images and step icons.
- The thin gold curve from the flyers is a divider accent, at most once per view.
- Spacing follows Tailwind's 4px scale.
- Controls have 12px corners (`rounded-control`). Panels have 20px corners (`rounded-panel`).
- Shadows are soft and tinted with forest, not grey: `shadow-soft` for resting cards, `shadow-raised` for toasts and hovering items, `shadow-overlay` for dialogs and sheets.

## Motion

- Motion explains where something came from or went. Remove it if it does neither.
- Interface transitions take 150 to 300ms. Product focus takes about 900ms. Showroom clips take 0.8 to 1.5s.
- Duration tokens: `duration-fast` 150ms, `duration-base` 220ms, `duration-slow` 300ms, `duration-focus` 900ms.
- Easing tokens: `ease-enter` for arriving, `ease-exit` for leaving, `ease-move` for travelling between two places.
- Animate `transform` and `opacity` only. Colour changes are instant. One exception: the home page's photo panels animate `flex-grow`, because the neighbours must make room.
- With `prefers-reduced-motion`, use cuts or short fades, and no smooth scrolling, clips, drift or camera travel.

### Adding to the cart on a shop page

Product and set pages open the cart drawer on every add, and the page's photo travels into the new line. It is the one interface motion longer than 300ms, because it shows where the product went.

| Time | What moves | Token |
|---|---|---|
| 0 to 300ms | The drawer slides in from the right; the backdrop fades in | `duration-slow`, `ease-enter` |
| 0 to 600ms | The photo travels from the page into the line's 64 × 80 photo, rising 32px at 40% so its path is an arc | `ease-move` |
| 500 to 1700ms | A leaf tint over the new line fades out | `ease-exit` |

- The photo leaves from the page photo when at least half of it is on screen, otherwise from the add button at the line photo's size.
- The drawer's title says "Added. 1 is in your cart." beside a check, so screen readers hear it with the title. The note beside the button stays for when the drawer closes.
- With reduced motion, or in a browser without view transitions, the drawer opens as usual and the tint fades. Nothing travels.
- The showroom keeps "Added" and "View cart" beside its buttons, so the scene never moves.

**Removing an item.** The line's photo leaves the cart and goes back to the product on the page, the reverse of adding: over 560ms (`ease-move`, with the same 32px arc) it grows into the product's card or its own page's photo and fades into it, if one is at least half on screen and not under the drawer. Otherwise, as on the cart page or on a phone where the drawer covers the grid, it drifts 120px left and 16px up while fading. The rest of the cart cross-fades over 220ms. Reduced motion, a browser without view transitions, a photo still loading, or an item with no photo removes the line at once.

**Emptying the cart.** When the last item is removed, in the drawer or on the cart page, the empty panel rises 8px into place over 300ms (`ease-enter`), and its bag drops in with a small swing over 560ms, as if it had gone light. A cart that opens already empty stays still. With reduced motion the panel only fades. The drawer's "Added" line is dropped as soon as the visitor changes the cart, so it never contradicts it.

**Quick add on shop cards.** A product with exactly one size that is priced and in stock, and a set that can be bought, has a round 44px add button over the bottom corner of its photo. It adds one and plays the same flight from the card's photo. A product with several sizes has none: the size is chosen on its page. The button follows the card's link in the tab order, lifts with the card on hover, and is named "Add {name} to cart". At the limit of one item or of the cart, it shows a toast instead of opening the drawer. A card without a photo opens the drawer with no flight.

## Components

Primitives are in `src/components/ui`: button, icon button, input, select, textarea, checkbox, radio card, badge, dialog, sheet, tabs, table, skeleton, toast, empty state and copy button (copies a value and says "Copied" for two seconds, with a fallback where the clipboard API is blocked). See them all with `npm run dev` at `/en/design-system`. The page returns 404 in production.

- Style a link as a button with `buttonVariants` from `button-variants.ts`.
- Pass `label`, `hint` and `error` to a field. It connects them for screen readers.
- `loading` keeps keyboard focus and blocks repeat actions, except on a select, which is disabled while its options load.
- Dialog and sheet use the native `<dialog>`. Set `dismissible={false}` while saving.
- Call `showToast` for messages. An open dialog covers toasts, so show errors from a dialog inside it.
- The footer has three columns of exactly four links (Explore, Help, Stay in touch); phone numbers and the town sit under the logo. Keep the columns equal when adding a link (`e2e/layout.spec.ts` checks it).
- Every public page renders `<main id="main" tabIndex={-1}>` for the skip link. The site layout adds the header, footer and toasts.

- Every control has default, hover, focus, active, disabled and loading states.
- Touch targets are at least 44px.
- Forms keep visible labels, and errors say how to fix the problem.
- The dashboard uses the same tokens, with denser spacing and no decorative motion.

## Charts

The dashboard's sales chart (`features/sales/components/sales-chart.tsx`) follows these rules.

- One series in `leaf`, columns at most 24 px wide with 4 px rounded tops, a 2 px gap between neighbours, and nothing drawn for zero. The hovered or focused column turns `leaf-deep` over a `mint` band.
- Gridlines are 1 px `line`, on round values (`niceScale`); axis numbers in full under 10,000, compact above. Labels under the columns thin out to about 5 on a phone and 10 wider up.
- One series, so no legend: the title says what is plotted ("Sales by day").
- A tooltip on hover and on keyboard focus (arrow keys, Home, End) shows the value first, then the period and the order count, and is announced in a live region. A table with the same numbers sits under "Show the numbers as a table".
- Best sellers are a table; a thin `leaf` bar on a `mint` track under each name shows units next to the number.
- The dashboard's one big figure is confirmed sales, in the body font. No colour carries meaning alone: waiting work uses `warning` with an icon and words.

## Over the showroom

Text and controls over renders need their own care, because the image behind them changes.

- **Glass card:** paper at about 80% opacity with a background blur, `rounded-panel`, `shadow-raised` and ink text. Without blur support, use solid paper. Text must pass contrast against the card alone, whatever is behind it.
- **Hall buttons:** a row of glass pills along the bottom. The current hall is solid forest with paper text. It scrolls sideways on phones.
- **Floor plan:** a small line drawing of the halls in a glass card at the top right, with the current hall in leaf. It is a list of links in a `nav` for screen readers. On phones it folds into a 44 px map button.
- **Tour text:** the hall name in the display font with its story and "See all" card, over a soft dark gradient above the hall buttons, with `data-surface="dark"`. Where that would cover a product, it moves to the top of the view.
- **Product pins:** a 44 px button at the middle of each product's outline, drawn as a small leaf dot with a paper ring. Hover or focus lights the outline in lime and shows the name on a paper pill.
- **"Skip to shop":** a forest pill at the top left, always there.
- **"Back soon":** the `warning` badge on the product's card and panel.
- Controls never cover a showcased product's tap area. Check this at every hall and shape.

## Voice

Warm, plain and confident. Say what a product does and how to use it. Claim rules are in [CONTENT.md](CONTENT.md).
