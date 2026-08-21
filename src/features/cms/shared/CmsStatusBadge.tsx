type CmsStatus =
  "draft" | "published" | "unpublished" | "scheduled" | "expired";

interface CmsStatusBadgeProps {
  status: CmsStatus;
}

const statusStyles: Record<CmsStatus, string> = {
  draft: "bg-gray-100 text-gray-700 dark:bg-zinc-800 dark:text-zinc-300",
  published:
    "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300",
  unpublished:
    "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  scheduled:
    "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
  expired: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
};

export default function CmsStatusBadge({ status }: CmsStatusBadgeProps) {
  const label = status.charAt(0).toUpperCase() + status.slice(1); // Capitalize the first letter of the status

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[status]}`}
    >
      {label}
    </span>
  );
}
