import type { CmsContent } from "./types/content.type";

interface ContentPreviewProps {
  content: CmsContent;
}

export default function ContentPreview({ content }: ContentPreviewProps) {
  return (
    <div className="rounded-[1.75rem] border border-slate-200 bg-white/90 p-6 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        Preview
      </p>

      <h2 className="mt-4 text-2xl font-bold text-slate-900 dark:text-slate-50">
        {content.title}
      </h2>

      <p className="mt-3 whitespace-pre-line text-slate-600 dark:text-slate-300">
        {content.body}
      </p>

      <div className="mt-6 space-y-3 text-sm text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap gap-3 text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
          <span>{content.page}</span>
          <span>{content.section}</span>
          <span>{content.language}</span>
          <span>{content.status}</span>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Heading
          </p>
          <p className="mt-1 font-medium text-slate-900 dark:text-slate-50">
            {content.heading}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Button Label
            </p>
            <p className="mt-1 break-words text-slate-900 dark:text-slate-50">
              {content.buttonLabel || "Not set"}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Button URL
            </p>
            <p className="mt-1 break-words text-slate-900 dark:text-slate-50">
              {content.buttonUrl || "Not set"}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Image URL
          </p>
          <p className="mt-1 break-all text-slate-900 dark:text-slate-50">
            {content.imageUrl || "Not set"}
          </p>
        </div>
      </div>
    </div>
  );
}
