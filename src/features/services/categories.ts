import { SERVICE_CATEGORIES, type ServiceCategory } from "@/config/services";
import type { Service } from "@/types/services";

/** Each category with its published services, in menu order; empty ones left out. */
export function servicesByCategory(services: Service[]) {
  return SERVICE_CATEGORIES.flatMap((category) => {
    const items = services.filter((service) => service.category === category);
    return items.length ? [{ category, items }] : [];
  });
}

export function isServiceCategory(value: string): value is ServiceCategory {
  return (SERVICE_CATEGORIES as readonly string[]).includes(value);
}

/** A category's page. */
export const categoryPath = (category: ServiceCategory) =>
  `/services/${category}`;
