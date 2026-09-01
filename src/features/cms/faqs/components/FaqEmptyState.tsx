interface FaqEmptyStateProps {
  title?: string;
  description?: string;
  action?: React.ReactNode;
}

export default function FaqEmptyState({
  title = "No FAQs found",
  description = "Create your first FAQ or adjust your search and filters.",
  action,
}: FaqEmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-950">
      <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
        {title}
      </h3>
      <p className="mt-2 text-sm text-slate-500 dark:text-zinc-400">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
