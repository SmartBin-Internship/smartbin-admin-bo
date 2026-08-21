import Link from "next/link";
import { useState } from "react";
import {
  Download,
  Eye,
  MoreVertical,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";

import CmsEmptyState from "../../shared/CmsEmptyState";
import CmsStatusBadge from "../../shared/CmsStatusBadge";
import type { CmsContent, ContentStatus } from "../types/content.type";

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
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });

  if (contents.length === 0) {
    return (
      <CmsEmptyState
        title="No content found"
        description="Create website content or adjust your filters."
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/70">
          <tr>
            <th className="px-4 py-3 text-slate-600 dark:text-slate-300">
              Content
            </th>
            <th className="px-4 py-3 text-slate-600 dark:text-slate-300">
              Page
            </th>
            <th className="px-4 py-3 text-slate-600 dark:text-slate-300">
              Section
            </th>
            <th className="px-4 py-3 text-slate-600 dark:text-slate-300">
              Status
            </th>
            <th className="px-4 py-3 text-slate-600 dark:text-slate-300">
              Last Updated
            </th>
            <th className="px-4 py-3 text-slate-600 dark:text-slate-300">
              Actions
            </th>
          </tr>
        </thead>

        <tbody>
          {contents.map((content) => (
            <tr
              key={content.id}
              className="border-b border-slate-200 last:border-0 dark:border-slate-800"
            >
              <td className="max-w-sm px-4 py-4">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  {content.title}
                </p>
                <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                  {content.heading || content.body}
                </p>
              </td>
              <td className="px-4 py-4 capitalize text-slate-700 dark:text-slate-300">
                {content.page.replaceAll("-", " ")}
              </td>
              <td className="px-4 py-4 text-slate-700 dark:text-slate-300">
                {content.section}
              </td>
              <td className="px-4 py-4">
                <CmsStatusBadge status={content.status} />
              </td>
              <td className="px-4 py-4 text-slate-500 dark:text-slate-400">
                {content.updatedAt}
              </td>
              <td className="px-4 py-4">
                <div className="relative z-10 inline-block">
                  <button
                    type="button"
                    aria-label={`Actions for ${content.title}`}
                    onClick={(event) => {
                      const bounds =
                        event.currentTarget.getBoundingClientRect();
                      setMenuPosition({
                        top: bounds.bottom + 4,
                        left: Math.max(8, bounds.right - 176),
                      });
                      setOpenMenu(openMenu === content.id ? null : content.id);
                    }}
                    className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <MoreVertical className="h-5 w-5" />
                  </button>

                  {openMenu === content.id && (
                    <div
                      style={{ top: menuPosition.top, left: menuPosition.left }}
                      className="fixed z-[100] w-44 rounded-lg border border-slate-200 bg-white py-1 text-left shadow-xl dark:border-slate-800 dark:bg-slate-950 dark:shadow-black/40"
                    >
                      <button
                        onClick={() => {
                          onPreview(content);
                          setOpenMenu(null);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900"
                      >
                        <Eye className="h-4 w-4" />
                        Preview
                      </button>

                      <Link
                        href={`/cms/content/${content.id}/edit`}
                        onClick={() => setOpenMenu(null)}
                        className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900"
                      >
                        <Pencil className="h-4 w-4" />
                        Edit
                      </Link>

                      {content.status === "published" ? (
                        <button
                          onClick={() => {
                            onStatusChange(content, "unpublished");
                            setOpenMenu(null);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900"
                        >
                          <Download className="h-4 w-4" />
                          Unpublish
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            onStatusChange(content, "published");
                            setOpenMenu(null);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900"
                        >
                          <Upload className="h-4 w-4" />
                          Publish
                        </button>
                      )}

                      <button
                        onClick={() => {
                          onDelete(content.id);
                          setOpenMenu(null);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
