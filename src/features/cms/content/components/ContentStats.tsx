import type { CmsContent } from "../types/content.type";

interface ContentStatsProps {
  contents: CmsContent[];
}

export default function ContentStats({ contents }: ContentStatsProps) {
  const published = contents.filter(
    (item) => item.status === "published",
  ).length;
  const draft = contents.filter((item) => item.status === "draft").length;
  const unpublished = contents.filter(
    (item) => item.status === "unpublished",
  ).length;

  const stats = [
    { label: "Total Content", value: contents.length },
    { label: "Published", value: published },
    { label: "Draft", value: draft },
    { label: "Unpublished", value: unpublished },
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
