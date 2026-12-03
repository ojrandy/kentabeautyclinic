# Design system

The look, the tokens and the rules for using them. Tokens are implemented in `src/app/globals.css`. Change both together.

## Character

A bright, real clinic: white marble, gold trim, fresh green, healthy skin. Premium and warm, never clinical-cold and never a generic template.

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

Measured contrast ratios:

| Pair | Ratio | Verdict |
|---|---|---|
| ink on paper | 16.08 | Any text |
| ink on lime | 12.79 | Any text |
| forest on paper | 12.13 | Any text |
| lime on forest | 9.65 | Any text |
| leaf on paper, or paper on leaf | 5.96 | Any text |
| gold on forest | 5.17 | Any text |
| gold on paper | 2.35 | Decoration only |
| lime on paper | 1.26 | Never for text or icons |

## Type

- **Display:** Montserrat Alternates, 500 to 700, close to the lettering on the flyers.
- **Body and interface:** Montserrat, the live site's font.
- The script lettering belongs to the logo. Do not imitate it in headings.
- Body text is at least 16px. Prices use tabular figures.

## Shape, space and depth

- The logo's rounded leaf outline is the signature shape. Use it for image masks, the loader and the entrance transition, not on every card.
- The thin gold curve from the flyers is a divider accent, at most once per view.
- Spacing follows Tailwind's 4px scale.
- Controls have 12px corners. Panels have 20px corners.
- Shadows are soft and tinted with forest, not grey.

## Motion

- Motion explains where something came from or went. Remove it if it does neither.
- Interface transitions take 150 to 300ms. Product focus takes about 900ms.
- Animate `transform` and `opacity` only.
- With `prefers-reduced-motion`, use cuts or short fades, and no smooth scrolling or camera travel.

## Components

Build primitives in `src/components/ui`: button, icon button, input, select, textarea, checkbox, radio card, badge, dialog, sheet, tabs, table, skeleton, toast and empty state.

- Every control has default, hover, focus, active, disabled and loading states.
- Touch targets are at least 44px.
- Forms keep visible labels, and errors say how to fix the problem.
- The dashboard uses the same tokens, with denser spacing and no decorative motion.

## Voice

Warm, plain and confident. Say what a product does and how to use it. Claim rules are in [CONTENT.md](CONTENT.md).
