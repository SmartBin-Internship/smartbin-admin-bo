import type { CmsProduct } from "../types/product.types";

interface ProductStatsProps {
  products: CmsProduct[];
}

export default function ProductStats({ products }: ProductStatsProps) {
  const published = products.filter(
    (product) => product.status === "published",
  ).length;

  const draft = products.filter((product) => product.status === "draft").length;

  const unpublished = products.filter(
    (product) => product.status === "unpublished",
  ).length;

  const stats = [
    {
      label: "Total Products",
      value: products.length,
    },
    {
      label: "Published",
      value: published,
    },
    {
      label: "Draft",
      value: draft,
    },
    {
      label: "Unpublished",
      value: unpublished,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20"
        >
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {stat.label}
          </p>

          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
            {stat.value}
          </p>
        </div>
      ))}
    </div>
  );
}
