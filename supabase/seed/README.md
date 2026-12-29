# Catalogue seed

Loads the launch catalogue into the linked Supabase project: 4 categories, 28 products with 33 sizes, 14 product photos, 4 sets, 3 delivery zones and 9 services (names only, published, price on request; see docs/CONTENT.md, Services). Payment accounts are not seeded; the owner enters them.

```bash
npm run seed                   # upload photos, then load the catalogue (the CLI asks first)
npm run seed -- images <dir>   # write the photos to <dir> to look at them
npm run seed -- sql            # print the SQL
npm run seed -- table          # every seeded price next to the price list
npm run test:db                # includes seed.db.test.ts
```

| File | Holds |
|---|---|
| `catalogue.ts` | The data, with the price-list line behind every price |
| `sql.ts` | Turns it into one transaction that only adds rows |
| `price-list.ts` | Reads `brand/copy/products-and-prices.txt` for the tests and the table |
| `scripts/seed-catalogue.mts` | Makes the photos, uploads them, runs the SQL |

**Safe to run again.** Every row has a fixed ID made from its key and is inserted with `on conflict do nothing`, and a photo already in storage is kept. A second run changes nothing, and nothing the dashboard edited is overwritten. Sizes, photos and set contents are added only together with a new product or set, so ones removed in the dashboard stay removed. A deleted category, product, set or zone does come back, so archive products and switch zones off instead.

**After launch the dashboard is the source.** Editing `catalogue.ts` does not change a product that already exists. Use it only to fill an empty project.

**Photos.** Optimised 1200 × 1500 WebP copies of photos in `brand/photos`, at `product-images/products/<slug>/<n>.webp`. The originals are only read. A photo that is not 4:5 is centred on a heavily blurred copy of itself.
