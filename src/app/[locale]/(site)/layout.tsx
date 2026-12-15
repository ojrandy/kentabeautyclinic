import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { ClinicContactProvider } from "@/components/layout/clinic-contact";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Toaster } from "@/components/ui/toast";
import { CartDrawer } from "@/features/cart/components/cart-drawer";
import { routing } from "@/i18n/routing";
import { getClinicContact } from "@/lib/clinic/contact";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

// Every page inside renders its own <main id="main">, the skip link's target.
export default async function SiteLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const contact = await getClinicContact();

  return (
    <ClinicContactProvider value={contact}>
      <div className="flex min-h-dvh flex-col">
        {contact.announcement && (
          <AnnouncementBar text={contact.announcement[locale]} />
        )}
        <SiteHeader />
        {children}
        <SiteFooter whatsapp={contact.whatsapp} />
        <CartDrawer />
        <Toaster />
      </div>
    </ClinicContactProvider>
  );
}
