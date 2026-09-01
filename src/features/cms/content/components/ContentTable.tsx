import Link from "next/link";
import { Download, Eye, Pencil, Trash2, Upload } from "lucide-react";

import CmsEmptyState from "../../shared/CmsEmptyState";
import CmsStatusBadge from "../../shared/CmsStatusBadge";
import type { CmsContent, ContentStatus } from "../types/content.type";

function contentTypeLabel(type: CmsContent["type"]) {
  if (type === "news") return "News";
  if (type === "announcement") return "Announcement";
  return "Page Content";
}

interface ContentTableProps {
  contents: CmsContent[];
  onDelete: (id: string) => void;
  onPreview: (content: CmsContent) => void;
  onStatusChange: (content: CmsContent, status: ContentStatus) => void;
}

export default function ContentTable({
  contents,
  onDelete,
  onPreview,
  onStatusChange,
}: ContentTableProps) {
  if (contents.length === 0) {
    return (
      <CmsEmptyState
        title="No content found"
        description="Create website content or adjust your search and filters."
        action={
          <Link
            href="/cms/content/create"
            className="inline-flex rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Add Content
          </Link>
        }
      />
    );
  }

  return (
    <>
      <div className="space-y-3 md:hidden">
        {contents.map((content) => (
          <article
            key={content.id}
            className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-semibold text-gray-900 dark:text-zinc-100">
                  {content.title}
                </h3>
                <p className="mt-1 truncate text-xs capitalize text-gray-500 dark:text-zinc-400">
                  {contentTypeLabel(content.type)} /{" "}
                  {content.page.replaceAll("-", " ")} / {content.section}
                </p>
              </div>
              <CmsStatusBadge status={content.status} />
            </div>
            <p className="mt-4 line-clamp-2 text-sm text-gray-600 dark:text-zinc-400">
              {content.heading || content.body}
            </p>
            <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-gray-500 dark:border-zinc-800 dark:text-zinc-500">
              <span>Updated {content.updatedAt}</span>
              <div className="flex items-center gap-2">
                <Link
                  href={`/cms/content/${content.id}/edit`}
                  className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
                >
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => onPreview(content)}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                >
                  Preview
                </button>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onStatusChange(
                    content,
                    content.status === "published"
                      ? "unpublished"
                      : "published",
                  )
                }
                className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
              >
                {content.status === "published" ? "Unpublish" : "Publish"}
              </button>
              <button
                type="button"
                onClick={() => onDelete(content.id)}
                className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500/40 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/30"
              >
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 dark:border-zinc-800 dark:bg-zinc-900/70">
            <tr>
              {[
                "Content",
                "Type",
                "Page",
                "Section",
                "Status",
                "Last Updated",
                "Actions",
              ].map((heading) => (
                <th
                  key={heading}
                  className={`px-4 py-3 text-gray-600 dark:text-zinc-300 ${heading === "Actions" ? "w-[1%] whitespace-nowrap text-right" : ""}`}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {contents.map((content) => (
              <tr
                key={content.id}
                className="border-b border-gray-200 transition-colors last:border-0 hover:bg-gray-50 dark:border-zinc-800 dark:hover:bg-zinc-900/40"
              >
                <td className="w-[1%] whitespace-nowrap px-4 py-4">
                  <p className="font-medium text-gray-900 dark:text-zinc-100">
                    {content.title}
                  </p>
                  <p className="mt-1 max-w-xs truncate text-xs text-gray-500 dark:text-zinc-400">
                    {content.heading || content.body}
                  </p>
                </td>
                <td className="px-4 py-4">
                  <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300">
                    {contentTypeLabel(content.type)}
                  </span>
                </td>
                <td className="px-4 py-4 capitalize text-gray-700 dark:text-zinc-300">
                  {content.page.replaceAll("-", " ")}
                </td>
                <td className="max-w-xs px-4 py-4 text-gray-600 dark:text-zinc-400">
                  <p className="truncate">{content.section}</p>
                </td>
                <td className="px-4 py-4">
                  <CmsStatusBadge status={content.status} />
                </td>
                <td className="px-4 py-4 text-gray-500 dark:text-zinc-400">
                  {content.updatedAt}
                </td>
                <td className="w-[1%] whitespace-nowrap px-6 py-4">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onPreview(content)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                      aria-label={`Preview content: ${content.title}`}
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <Link
                      href={`/cms/content/${content.id}/edit`}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-blue-400"
                      aria-label={`Edit content: ${content.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        onStatusChange(
                          content,
                          content.status === "published"
                            ? "unpublished"
                            : "published",
                        )
                      }
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-emerald-400"
                      aria-label={
                        content.status === "published"
                          ? `Unpublish content: ${content.title}`
                          : `Publish content: ${content.title}`
                      }
                    >
                      {content.status === "published" ? (
                        <Download className="h-4 w-4" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(content.id)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-rose-400"
                      aria-label={`Delete content: ${content.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
