import { getTranslations } from "next-intl/server";
import { requireStaff } from "@/features/admin/server/auth";
import {
  adminLocale,
  adminMetadata,
  type AdminPageProps,
} from "@/features/admin/server/page";
import { CatalogueViews } from "@/features/catalogue-editor/components/catalogue-views";
import { ProductFiltersForm } from "@/features/catalogue-editor/components/product-filters";
import { ProductList } from "@/features/catalogue-editor/components/product-list";
import { SetList } from "@/features/catalogue-editor/components/set-list";
import { filterProducts } from "@/features/catalogue-editor/list";
import { parseProductFilters } from "@/features/catalogue-editor/schemas";
import {
  listAdminProducts,
  listAdminSets,
  listCategories,
} from "@/features/catalogue-editor/server/queries";

type Props = AdminPageProps & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = ({ params }: AdminPageProps) =>
  adminMetadata(params, "nav.products");

export default async function ProductsPage({ params, searchParams }: Props) {
  await adminLocale(params);
  await requireStaff();
  const t = await getTranslations("admin.nav");
  const query = await searchParams;
  const view = query.view === "sets" ? "sets" : "products";

  return (
    <div className="grid gap-5">
      <h1 className="font-display text-2xl font-semibold text-forest sm:text-3xl">
        {t("products")}
      </h1>
      <CatalogueViews view={view} />
      {view === "sets" ? (
        <SetList rows={await listAdminSets()} />
      ) : (
        <Products query={query} />
      )}
    </div>
  );
}

async function Products({
  query,
}: {
  query: Record<string, string | string[] | undefined>;
}) {
  const filters = parseProductFilters(query);
  const [rows, categories] = await Promise.all([
    listAdminProducts(),
    listCategories(),
  ]);
  const shown = filterProducts(rows, filters);
  return (
    <>
      <ProductFiltersForm
        filters={filters}
        categories={categories}
        count={shown.length}
      />
      <ProductList rows={shown} />
    </>
  );
}
