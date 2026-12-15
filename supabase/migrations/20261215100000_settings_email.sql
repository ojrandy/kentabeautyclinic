-- The alert the clinic gets when a payment account changes. A new enum value
-- cannot be used in the transaction that adds it, so it has its own migration.
alter type public.email_template add value 'payment-account-clinic';
