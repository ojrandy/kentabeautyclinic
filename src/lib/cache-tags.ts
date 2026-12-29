// Cache tags shared by the public pages that read a setting and the dashboard
// actions that change it. The catalogue's own tag is CATALOGUE_TAG in
// features/catalogue/server/queries.ts.

/** Which mobile money methods checkout offers. */
export const PAYMENT_ACCOUNTS_TAG = "payment-accounts";

/** The clinic's WhatsApp numbers and announcement. */
export const CLINIC_TAG = "clinic";

/** The published services, read by the services page and the showroom. */
export const SERVICES_TAG = "services";
