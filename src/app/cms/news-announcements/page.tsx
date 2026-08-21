import Link from "next/link";
import { Megaphone, CalendarDays, Plus, PencilLine, Eye } from "lucide-react";

const announcements = [
  {
    title: "Community recycling campaign launched in Phnom Penh",
    audience: "Public App",
    status: "Published",
    updatedAt: "Today",
  },
  {
    title: "Planned pickup route notice for downtown districts",
    audience: "Driver App",
    status: "Draft",
    updatedAt: "Yesterday",
  },
  {
    title: "New bin deployment update for Q3 rollout",
    audience: "Admin Portal",
    status: "Published",
    updatedAt: "3 days ago",
  },
];

export default function NewsAnnouncementsPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-6 text-slate-800 dark:bg-zinc-900 dark:text-zinc-100">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                <Megaphone className="h-3.5 w-3.5" />
                CMS
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                News & Announcements
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-zinc-400">
                Publish updates for the public app, driver workflows, and admin
                alerts from one place.
              </p>
            </div>
            <button
              type="button"
              disabled
              aria-disabled="true"
              title="Announcement creation is coming soon"
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white opacity-60 shadow-sm transition-colors"
            >
              <Plus className="h-4 w-4" />
              Create Announcement
            </button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Scheduled
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              5
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Published
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              18
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Reach
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              24.8k
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Latest Announcements
            </h2>
            <Link
              href="/cms"
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              Back to CMS
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {announcements.map((item) => (
              <article
                key={item.title}
                className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {item.updatedAt}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                    Audience: {item.audience}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {item.status}
                  </span>
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    title="Preview workflow is coming soon"
                    className="cursor-not-allowed rounded-lg p-2 text-slate-300 opacity-70 dark:text-zinc-600"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    title="Edit workflow is coming soon"
                    className="cursor-not-allowed rounded-lg p-2 text-slate-300 opacity-70 dark:text-zinc-600"
                  >
                    <PencilLine className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
