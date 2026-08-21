import type { ProductCategory, ProductStatus } from "../types/product.types";

interface ProductFiltersProps {
  search: string;
  category: ProductCategory | "all";
  status: ProductStatus | "all";
  categories: ProductCategory[];
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: ProductCategory | "all") => void;
  onStatusChange: (value: ProductStatus | "all") => void;
}

export default function ProductFilters({
  search,
  category,
  status,
  categories,
  onSearchChange,
  onCategoryChange,
  onStatusChange,
}: ProductFiltersProps) {
  return (
    <div className="grid gap-3 rounded-[1.5rem] border border-slate-200 bg-white/90 p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_220px_180px] dark:border-slate-800 dark:bg-slate-900/70">
      {/* Search */}
      <div>
        <label htmlFor="product-search" className="sr-only">
          Search products
        </label>

        <input
          id="product-search"
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by product name or description"
          className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
        />
      </div>

      {/* Category */}
      <div>
        <label htmlFor="product-category-filter" className="sr-only">
          Filter by category
        </label>

        <select
          id="product-category-filter"
          value={category}
          onChange={(event) =>
            onCategoryChange(event.target.value as ProductCategory | "all")
          }
          className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
        >
          <option value="all">All Categories</option>

          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      {/* Status */}
      <div>
        <label htmlFor="product-status-filter" className="sr-only">
          Filter by status
        </label>

        <select
          id="product-status-filter"
          value={status}
          onChange={(event) =>
            onStatusChange(event.target.value as ProductStatus | "all")
          }
          className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
        >
          <option value="all">All Statuses</option>

          <option value="published">Published</option>

          <option value="draft">Draft</option>

          <option value="unpublished">Unpublished</option>
        </select>
      </div>
    </div>
  );
}
