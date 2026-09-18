import ContentForm from "@/features/cms/content/ContentForm";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditContentPage({ params }: Props) {
  const { id } = await params;

  return (
    <div className="min-h-[calc(100vh-2rem)] rounded-[2rem] border border-slate-200 bg-white/80 p-6 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-sm transition-colors dark:border-slate-800 dark:bg-slate-950/80 dark:shadow-[0_25px_80px_-35px_rgba(0,0,0,0.75)]">
      <Link
        href="/cms/content"
        className="mb-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Content
      </Link>
      <h1 className="mb-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
        Edit Website Content
      </h1>
      <p className="mb-6 text-sm text-slate-600 dark:text-slate-400">
        Update the page section shown on the public website.
      </p>

      <ContentForm mode="edit" contentId={id} />
    </div>
  );
}
