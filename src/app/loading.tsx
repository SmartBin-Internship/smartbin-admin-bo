export default function RootLoading() {
  return (
    <div
      role="status"
      aria-label="Loading page content"
      className="space-y-6 animate-pulse p-4 sm:p-6"
    >
      {/* Top Header Skeleton */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-8 w-48 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-72 rounded-lg bg-zinc-150 dark:bg-zinc-850" />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-10 w-28 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-10 w-32 rounded-xl bg-blue-200/60 dark:bg-blue-900/40" />
        </div>
      </div>

      {/* KPI Cards Skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-8 w-8 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
            </div>
            <div className="h-8 w-20 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3 w-32 rounded bg-zinc-100 dark:bg-zinc-800" />
          </div>
        ))}
      </div>

      {/* Main Content Skeleton (Table / Chart Placeholder) */}
      <div className="rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900 space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="h-5 w-40 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-9 w-48 rounded-xl bg-zinc-100 dark:bg-zinc-800" />
        </div>
        <div className="space-y-3 pt-2">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between py-2 border-b border-zinc-50 dark:border-zinc-850/50"
            >
              <div className="h-4 w-1/4 rounded bg-zinc-150 dark:bg-zinc-800" />
              <div className="h-4 w-1/6 rounded bg-zinc-100 dark:bg-zinc-850" />
              <div className="h-4 w-1/6 rounded bg-zinc-100 dark:bg-zinc-850" />
              <div className="h-6 w-16 rounded-full bg-zinc-200 dark:bg-zinc-800" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Loading...</span>
    </div>
  );
}
