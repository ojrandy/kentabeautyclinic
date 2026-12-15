import { getTranslations } from "next-intl/server";
import { requireOwner } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { PaymentAccounts } from "@/features/settings/components/payment-accounts";
import { getPaymentAccounts } from "@/features/settings/server/queries";

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "settings.sections.payments");

export default async function PaymentSettingsPage({ params }: AdminPageProps) {
  await adminLocale(params);
  await requireOwner();
  const t = await getTranslations("admin.settings");
  return (
    <section className="grid gap-4" aria-labelledby="settings-heading">
      <h2 id="settings-heading" className="sr-only">
        {t("sections.payments")}
      </h2>
      <p className="max-w-3xl">{t("payments.intro")}</p>
      <PaymentAccounts accounts={await getPaymentAccounts()} />
    </section>
  );
}
