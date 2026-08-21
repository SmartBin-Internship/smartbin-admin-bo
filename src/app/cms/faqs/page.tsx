import Link from "next/link";
import { CircleHelp, Plus, Search, Edit3 } from "lucide-react";

const faqs = [
  "How do I register a new SmartBin unit?",
  "What happens when a gateway goes offline?",
  "How are collection routes assigned?",
];

export default function FaqsPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-6 text-slate-800 dark:bg-zinc-900 dark:text-zinc-100">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CircleHelp className="h-3.5 w-3.5" />
                CMS
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                FAQs
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-zinc-400">
                Keep the most common support questions organized for operators,
                drivers, and public users.
              </p>
            </div>
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl bg-emerald-300 px-4 py-2.5 text-xs font-semibold text-white shadow-sm opacity-80"
              aria-disabled="true"
              title="FAQ creation workflow is not connected yet"
            >
              <Plus className="h-4 w-4" />
              Add FAQ
            </button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Search className="h-4 w-4 text-emerald-600" />
              Searchable support topics
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
              Group answers by audience and tag them for global search.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Edit3 className="h-4 w-4 text-emerald-600" />
              Editorial workflow
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
              Draft, review, and publish answers without leaving the CMS area.
            </p>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Common Questions
            </h2>
            <Link
              href="/cms"
              className="text-sm font-medium text-emerald-600 hover:underline"
            >
              Back to CMS
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {faqs.map((question) => (
              <div key={question} className="px-6 py-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {question}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                  Draft an answer here and publish it to the support knowledge
                  base.
                </p>
              </div>
            ))}
          </div>
          <p className="px-6 pb-5 text-xs text-slate-500 dark:text-zinc-500">
            Add FAQ is not connected yet.
          </p>
        </section>
      </div>
    </main>
  );
}
