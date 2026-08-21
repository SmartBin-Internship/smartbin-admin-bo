"use client"; // This is a client component as it uses useState and useEffect hooks

import { useRouter } from "next/navigation";
import type {
  CmsContent,
  ContentLanguage,
  ContentStatus,
  PublishPage,
} from "./types/content.type";
import { useEffect, useState } from "react";
import ContentPreview from "./ContentPreview";
import { getContentItems, upsertContent } from "./data/contentStore";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";

interface ContentFormProps {
  mode: "create" | "edit";
  contentId?: string;
}

const emptyContent: CmsContent = {
  id: "",
  title: "",
  page: "home",
  section: "",
  heading: "",
  body: "",
  language: "en",
  status: "draft",
  updatedAt: "",
  imageUrl: "",
  buttonLabel: "",
  buttonUrl: "",
};

export default function ContentForm({ mode, contentId }: ContentFormProps) {
  const router = useRouter();

  const [form, setForm] = useState<CmsContent>({ ...emptyContent });
  const [isHydrated, setIsHydrated] = useState(mode === "create");
  const [isMissingContent, setIsMissingContent] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<ContentStatus | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "create") return;

    const hydrate = window.setTimeout(() => {
      const storedContent = getContentItems().find(
        (item) => item.id === contentId,
      );

      if (storedContent) {
        setForm(storedContent);
        setIsMissingContent(false);
      } else {
        setForm({ ...emptyContent });
        setIsMissingContent(true);
        setError(
          "This content item could not be found. It may have been deleted in another tab.",
        );
      }

      setIsHydrated(true);
    }, 0);

    return () => window.clearTimeout(hydrate);
  }, [mode, contentId]);

  const isValidContent = (content: CmsContent) => {
    return Boolean(
      content.title.trim() &&
      content.section.trim() &&
      content.heading.trim() &&
      content.body.trim(),
    );
  };

  if (!isHydrated) {
    return (
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="h-[36rem] rounded-[1.75rem] border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
        <div className="h-[36rem] rounded-[1.75rem] border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
      </div>
    );
  }

  const handleSave = (status: ContentStatus = form.status) => {
    if (isMissingContent) {
      setError(
        "This content item could not be found. It may have been deleted in another tab.",
      );
      return;
    }

    if (!isValidContent(form)) {
      setError(
        "Title, section, heading, and content are required before saving.",
      );
      return;
    }

    setError(null);
    const saved = upsertContent({
      ...form,
      id: form.id || `CONTENT-${Date.now()}`,
      status: mode === "create" ? "draft" : status,
      updatedAt: new Date().toISOString().slice(0, 10),
    });

    if (!saved) {
      setError(
        "We could not save that change because browser storage is unavailable.",
      );
      return;
    }

    router.push("/cms/content");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-5 rounded-[1.75rem] border border-slate-200 bg-white/90 p-6 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
        <div>
          <label
            htmlFor="content-title"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Title
          </label>

          <input
            id="content-title"
            value={form.title}
            onChange={(e) =>
              setForm({
                ...form,
                title: e.target.value,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>
        {isMissingContent && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
            This content item could not be found. You can go back to the list or
            cancel this edit.
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        )}
        <div>
          <label
            htmlFor="content-heading"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Heading
          </label>
          <input
            id="content-heading"
            value={form.heading}
            onChange={(event) =>
              setForm({ ...form, heading: event.target.value })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>
        <div>
          <label
            htmlFor="content-page"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Page
          </label>

          <select
            id="content-page"
            value={form.page}
            onChange={(event) =>
              setForm({
                ...form,
                page: event.target.value as PublishPage,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          >
            <option value="home">Home</option>
            <option value="about">About</option>
            <option value="products">Products</option>
            <option value="livemap">Live Map</option>
            <option value="contact">Contact</option>
          </select>
        </div>
        <div>
          <label
            htmlFor="content-image"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Image
          </label>
          <button
            id="content-image"
            type="button"
            className="w-full rounded-lg border border-dashed border-slate-300 px-4 py-3 text-left text-sm font-medium text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50 dark:border-slate-700 dark:text-cyan-300 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/25"
          >
            Select from Media
          </button>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Media Library picker can be connected here later.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="content-button-label"
              className="text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Button Label
            </label>
            <input
              id="content-button-label"
              value={form.buttonLabel}
              onChange={(event) =>
                setForm({ ...form, buttonLabel: event.target.value })
              }
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 font-normal text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
            />
          </div>
          <div>
            <label
              htmlFor="content-button-url"
              className="text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Button URL
            </label>
            <input
              id="content-button-url"
              value={form.buttonUrl}
              onChange={(event) =>
                setForm({ ...form, buttonUrl: event.target.value })
              }
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 font-normal text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="content-section"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Section
          </label>

          <input
            id="content-section"
            value={form.section}
            onChange={(e) =>
              setForm({
                ...form,
                section: e.target.value,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>

        <div>
          <label
            htmlFor="content-body"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Content
          </label>

          <textarea
            id="content-body"
            rows={8}
            value={form.body}
            onChange={(e) =>
              setForm({
                ...form,
                body: e.target.value,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>

        <div>
          <label
            htmlFor="content-language"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Language
          </label>

          <select
            id="content-language"
            value={form.language}
            onChange={(e) =>
              setForm({
                ...form,
                language: e.target.value as ContentLanguage,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          >
            <option value="en">English</option>
            <option value="km">Khmer</option>
          </select>
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => router.push("/cms/content")}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSave("draft")}
            disabled={isMissingContent}
            className="rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-cyan-300 disabled:hover:bg-cyan-300 dark:disabled:bg-cyan-900/50 dark:disabled:hover:bg-cyan-900/50"
          >
            Save Draft
          </button>
          {mode === "edit" && (
            <button
              type="button"
              onClick={() => {
                if (isMissingContent) {
                  setError(
                    "This content item could not be found. It may have been deleted in another tab.",
                  );
                  return;
                }

                if (!isValidContent(form)) {
                  setError(
                    "Title, section, heading, and content are required before changing status.",
                  );
                  return;
                }
                setError(null);
                setPendingStatus(
                  form.status === "published" ? "unpublished" : "published",
                );
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              disabled={isMissingContent}
            >
              {form.status === "published" ? "Unpublish" : "Publish"}
            </button>
          )}
        </div>
      </div>
      <ContentPreview content={form} />
      <DeleteConfirmDialog
        open={pendingStatus !== null}
        title={
          pendingStatus === "published"
            ? "Publish this content?"
            : "Unpublish this content?"
        }
        description={
          pendingStatus === "published"
            ? "This content will become visible on the SmartBin public website."
            : "This content will no longer be visible on the public website."
        }
        confirmLabel={pendingStatus === "published" ? "Publish" : "Unpublish"}
        onCancel={() => setPendingStatus(null)}
        onConfirm={() => {
          if (pendingStatus) handleSave(pendingStatus);
          setPendingStatus(null);
        }}
      />
    </div>
  );
}
