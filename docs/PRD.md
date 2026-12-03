# Product requirements

What we are building, for whom, and what counts as done. Read this before any feature work.

## Goal

Replace the "Coming Soon" page at kentabeautyclinic.com with a shop that feels like walking through the real Kenta Beauty Clinic, and give the clinic a dashboard to run its products and orders. The project runs for five working days and is priced as a premium build, so finish matters as much as function.

## Users

| User | Needs |
|---|---|
| Customer in Buea, usually on a mid-range Android phone and mobile data | See products, understand them, pay by mobile money or on delivery |
| Customer elsewhere in Cameroon or abroad | Get a delivery quote before paying |
| Clinic owner | Manage everything, including payment numbers and staff |
| Clinic staff | Verify payments, move orders along, update products and stock |

## Public site

1. **Showroom home.** A scroll-driven walk through a 3D clinic. Clicking a product brings it forward with its details. Closing it returns the visitor to the same place. Specified in [SHOWROOM_3D.md](SHOWROOM_3D.md).
2. **Shop.** A fast, ordinary grid with categories and search. It never depends on 3D.
3. **Product page.** Photos, sizes, price, benefits, ingredients, usage, precautions, add to cart.
4. **Sets.** Four routines sold as one item: Acne Face, Half-Cast, Caramel, Moisturizing Glow.
5. **Cart and checkout.** No customer account. Phone is required, email is optional.
6. **Order page.** A private link where the customer sees status, pays and uploads proof.
7. **Services, about, contact.** Services are booked through WhatsApp.
8. **English and French** for every public and admin screen.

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

Orders, payment verification, products, sizes, prices, stock, photos, sets, customers, sales overview, delivery zones, payment accounts, staff and settings. Roles are `owner` and `staff`; see [SECURITY.md](SECURITY.md).

## Out of scope for launch

Automatic payment APIs, online service booking, customer accounts, reviews, multiple currencies, loyalty points, native apps. Do not build these without the user's agreement.

## Done means

- A customer can order in either language on a real Android phone, and the clinic can take that order to Delivered.
- Budgets in [SHOWROOM_3D.md](SHOWROOM_3D.md) and checks in [TESTING.md](TESTING.md) pass.
- The client has approved the showroom realism.

If time runs short, simplify the lounge and counter stations first. Never cut the product shelves, checkout, payment verification or dashboard orders.
