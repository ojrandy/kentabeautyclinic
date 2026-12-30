import type { ReactNode } from "react";
import type { Locale } from "@/i18n/routing";
import type { CatalogueImage } from "@/types/catalogue";
import type { Service } from "@/types/services";
import { Chapters } from "./chapters";
import { Closing } from "./closing";
import { Hero } from "./hero";
import { HomeMotion } from "./home-motion";
import { HowItWorks } from "./how-it-works";
import { Questions } from "./questions";
import { ServiceMenu } from "./service-menu";
import { ShopPicks } from "./shop-picks";
import { ShowroomTeaser } from "./showroom-teaser";
import { Statement } from "./statement";
import { Visit } from "./visit";

/**
 * The home page's sections in order (docs/HOME.md, "Sections"). Shop cards
 * and the service menu come from their own features through the route.
 */
export function HomePage({
  locale,
  bookUrl,
  visitUrl,
  phone,
  showroomHref,
  services,
  serviceMenu,
  products,
  sets,
  skincarePhoto,
  halls,
  delivery,
}: {
  locale: Locale;
  bookUrl: string;
  visitUrl: string;
  phone: string;
  showroomHref: string;
  services: Service[];
  serviceMenu: ReactNode;
  products: ReactNode;
  sets: ReactNode;
  skincarePhoto: CatalogueImage | null;
  halls: string[];
  delivery: { zone: string; fee: string } | null;
}) {
  return (
    <div data-home data-motion="off">
      <Hero bookUrl={bookUrl} showroomHref={showroomHref} />
      <Statement />
      <Chapters
        services={services}
        skincarePhoto={skincarePhoto}
        locale={locale}
      />
      <ShopPicks products={products} sets={sets} />
      {services.length > 0 && <ServiceMenu menu={serviceMenu} />}
      <ShowroomTeaser href={showroomHref} halls={halls} />
      <HowItWorks />
      <Visit whatsappUrl={visitUrl} phone={phone} delivery={delivery} />
      <Questions />
      <Closing />
      <HomeMotion />
    </div>
  );
}
