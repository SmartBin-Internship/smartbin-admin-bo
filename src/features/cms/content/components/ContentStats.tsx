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
    ["Total Content", contents.length],
    ["Published", published],
    ["Draft", draft],
    ["Unpublished", unpublished],
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map(([label, value]) => (
        <div key={label} className="rounded-xlborder bg-white p-5">
          <p className="text-sm text-gray-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
        </div>
      ))}
    </div>
  );
}
