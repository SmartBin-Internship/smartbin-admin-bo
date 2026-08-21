import type { ContentStatus, PublishPage } from "../types/content.type";

interface ContentFiltersProps {
  search: string;
  page: PublishPage | "all";
  status: ContentStatus | "all";
  onSearchChange: (value: string) => void;
  onPageChange: (value: PublishPage | "all") => void;
  onStatusChange: (value: ContentStatus | "all") => void;
}

export default function ContentFilters({
  search,
  page,
  status,
  onSearchChange,
  onPageChange,
  onStatusChange,
}: ContentFiltersProps) {
  return (
    <div className="grid gap-3 border-b border-gray-100 pb-5 md:grid-cols-[minmax(0,1fr)_180px_180px]">
      <label>
        <span className="sr-only">Search content</span>
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by title or section"
          className="w-full rounded-lg border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </label>
      <select
        value={page}
        onChange={(event) =>
          onPageChange(event.target.value as PublishPage | "all")
        }
        aria-label="Filter by page"
        className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      >
        <option value="all">All Pages</option>
        <option value="home">Home</option>
        <option value="about">About</option>
        <option value="products">Products</option>
        <option value="livemap">Live Map</option>
        <option value="contact">Contact</option>
      </select>
      <select
        value={status}
        onChange={(event) =>
          onStatusChange(event.target.value as ContentStatus | "all")
        }
        aria-label="Filter by status"
        className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      >
        <option value="all">All Statuses</option>
        <option value="draft">Draft</option>
        <option value="published">Published</option>
        <option value="unpublished">Unpublished</option>
      </select>
    </div>
  );
}
