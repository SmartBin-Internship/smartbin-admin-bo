import ProductForm from "@/features/cms/products/ProductForm";
import Link from "next/link";

export default function CreateProductPage() {
  return (
    <div className="min-h-[calc(100vh-2rem)] rounded-3xl border border-gray-200 bg-gradient-to-br from-white via-slate-50 to-slate-100 p-6 shadow-sm dark:border-zinc-800 dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-900">
      <div className="mb-6">
        <Link
          href="/cms/products"
          className="text-sm font-medium text-gray-500 transition hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          ← Back to Products
        </Link>

        <h1 className="mt-3 text-2xl font-bold text-gray-900 dark:text-zinc-50">
          Create Product
        </h1>

        <p className="mt-1 text-sm text-gray-500 dark:text-zinc-400">
          Add a new product for the Public Web
        </p>
      </div>
      <ProductForm mode="create" />
    </div>
  );
}
