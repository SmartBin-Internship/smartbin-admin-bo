import type { FaqStatus } from "../types/faq.types";

interface FaqStatusBadgeProps {
  status: FaqStatus;
}

const statusStyles: Record<FaqStatus, string> = {
  draft: "bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300",
  published:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  unpublished:
    "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
};

export default function FaqStatusBadge({ status }: FaqStatusBadgeProps) {
  const label = status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[status]}`}
    >
      {label}
    </span>
  );
}
