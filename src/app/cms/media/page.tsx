import Link from "next/link";
import { Images, Upload, FolderOpen, Film } from "lucide-react";

const assets = [
  { name: "banner-hero.jpg", type: "Image", usage: "Homepage" },
  { name: "routing-demo.mp4", type: "Video", usage: "Driver onboarding" },
  { name: "bin-collection-01.png", type: "Image", usage: "Public article" },
];

export default function MediaPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-6 text-slate-800 dark:bg-zinc-900 dark:text-zinc-100">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">
                <Images className="h-3.5 w-3.5" />
                CMS
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Media Library
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-zinc-400">
                Store image and video assets used across the public website and
                admin content.
              </p>
            </div>
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl bg-violet-300 px-4 py-2.5 text-xs font-semibold text-white shadow-sm opacity-80"
              aria-disabled="true"
              title="Upload workflow is not connected yet"
            >
              <Upload className="h-4 w-4" />
              Upload Media
            </button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FolderOpen className="h-4 w-4 text-violet-600" />
              Organized folders
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
              Keep assets separated by campaign, product, and support content.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Film className="h-4 w-4 text-violet-600" />
              Mixed formats
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
              Images, videos, and reusable document previews can live together.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Images className="h-4 w-4 text-violet-600" />
              Reusable assets
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
              Reference the same media in announcements, pages, and FAQ posts.
            </p>
          </div>
        </section>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Uploads
            </h2>
            <Link
              href="/cms"
              className="text-sm font-medium text-violet-600 hover:underline"
            >
              Back to CMS
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {assets.map((asset) => (
              <div
                key={asset.name}
                className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {asset.name}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                    {asset.type} · Used in {asset.usage}
                  </p>
                </div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Ready
                </span>
              </div>
            ))}
          </div>
          <p className="px-6 pb-5 text-xs text-slate-500 dark:text-zinc-500">
            Upload Media is not connected yet.
          </p>
        </section>
      </div>
    </main>
  );
}
