interface CmsEmptyStateProps {
  title?: string;
  description?: string;
  action?: React.ReactNode;
}

export default function CmsEmptyState({
  title = "No records found",
  description = "Try changing your search or filters.",
  action,
}: CmsEmptyStateProps) {
  return (
    <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-950">
      <h3 className="font-semibold text-gray-900 dark:text-zinc-100">
        {title}
      </h3>
      <p className="mt-2 text-sm text-gray-500 dark:text-zinc-400">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
