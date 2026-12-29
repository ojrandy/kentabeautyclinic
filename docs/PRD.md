# Product requirements

What we are building, for whom, and what counts as done. Read this before any feature work.

## Goal

Replace the "Coming Soon" page at kentabeautyclinic.com with a shop and clinic site: a home page that presents the clinic's own skincare and its services with a live 3D hero, a flagship showroom built from the real Kenta Beauty Clinic's materials, and a dashboard to run products, services and orders. It is priced as a premium build, so finish matters as much as function. The first build took five working days; the home page and services were added on 29 December 2026 (see [HOME.md](HOME.md)).

## Users

| User | Needs |
|---|---|
| Customer in Buea, usually on a mid-range Android phone and mobile data | See products, understand them, pay by mobile money or on delivery |
| Client of the clinic | See which services the clinic offers and book one on WhatsApp |
| Customer elsewhere in Cameroon or abroad | Get a delivery quote before paying |
| Clinic owner | Manage everything, including payment numbers and staff |
| Clinic staff | Verify payments, move orders along, update products and stock |

## Public site

1. **Home page.** A scroll-driven story with a live 3D hero: skincare, makeup, spa and massage, hair and nails, best sellers, the service menu, a way into the showroom, how ordering and booking work, the clinic and questions. Specified in [HOME.md](HOME.md).
2. **Showroom** at `/showroom`. A large flagship showroom with nine halls. Visitors see the whole showroom from above, fly into a hall, and tap a product to bring it forward in 3D with its details. Scrolling takes a guided tour, and clicking explores freely. "Back" reverses each step and returns the visitor to the same place. It shows a curated selection of products, about 15 to 25 at launch. Specified in [SHOWROOM_3D.md](SHOWROOM_3D.md).
3. **Shop.** A fast, ordinary grid with categories and search, holding every product, about 50 at launch, plus everything the admin adds. It never depends on 3D. Each showroom hall links to its shop category.
4. **Product page.** Photos, sizes, price, benefits, ingredients, usage, precautions, add to cart.
5. **Sets.** Four routines sold as one item: Acne Face, Half-Cast, Caramel, Moisturizing Glow.
6. **Cart and checkout.** No customer account. Phone is required, email is optional.
7. **Order page.** A private link where the customer sees status, pays and uploads proof.
8. **Services, about, contact.** Services (makeup, spa and massage, hair, nails) appear on the home page, on `/services`, on a page per category and in the showroom's treatment suite. "Book on WhatsApp" opens WhatsApp with the service named, and staff confirm there. There is no booking system or deposit.
9. **English and French** for every public and admin screen.

## Orders and payment

- Methods: MTN MoMo, Orange Money, cash on delivery.
- For mobile money, the order is created first. The order page then shows the clinic's number, account name and exact total, and accepts a screenshot plus the transaction ID.
- Staff check that the money arrived in the clinic's account, then confirm or reject the proof. A screenshot alone is never proof of payment.
- Every new order appears in the dashboard live and is emailed to the clinic. An order is never lost because an email failed.
- Cash on delivery is offered only in zones where it is switched on. Only Buea starts switched on.

## Delivery

- Buea costs 500 to 1,000 FCFA.
- Other cities cost more. They and international orders are quoted by staff before the customer pays.
- Zones and fees are edited in the dashboard.

## Dashboard

Orders, payment verification, products, sizes, prices, stock, photos, sets, services, customers, sales overview, delivery zones, payment accounts, staff and settings. Roles are `owner` and `staff`; see [SECURITY.md](SECURITY.md).

## Out of scope for launch

Automatic payment APIs, online service booking, customer accounts, reviews, multiple currencies, loyalty points, native apps. Do not build these without the user's agreement.

## Done means

- A customer can order in either language on a real Android phone, and the clinic can take that order to Delivered.
- Budgets in [SHOWROOM_3D.md](SHOWROOM_3D.md) and checks in [TESTING.md](TESTING.md) pass.
- The client has approved the showroom realism.
- The user has approved the home page and its 3D hero at the preview address, and both budgets in [HOME.md](HOME.md) pass.

If time runs short on the home page, simplify in this order: the scroll-driven chapter turns of the hero (keep the hero), the growing showroom teaser, then the service pages per category (keep `/services`). Never cut the hero still, best sellers, the service menu or the way into the showroom.

For the showroom, simplify in this order: the treatment suite (shown as "coming soon"), then the lounge and counter halls, then clips between neighbouring halls. Never cut the product halls, product focus, checkout, payment verification or dashboard orders.

Adding a product to the showroom shelves needs a developer to model it and re-render. Admins add products to the shop only.
