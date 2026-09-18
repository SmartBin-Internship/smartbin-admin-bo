"use client";

import { useMemo, useState } from "react";
import { Archive, Download, Loader2 } from "lucide-react";

import {
  dismissMigration,
  findPendingLegacyContent,
  findPendingLegacyFaqs,
  importLegacyContent,
  importLegacyFaqs,
  serializeLegacyBackup,
  type LegacyImportResult,
  type LegacyStoreKind,
} from "./legacyCmsMigration";
import type { CmsContent } from "../content/types/content.type";
import type { CmsFaq } from "../faqs/types/faq.types";

type LegacyCmsDataBannerProps = {
  /** Whether the backend list has finished loading — nothing is offered before it has. */
  ready: boolean;
  /** Refresh the screen's list once records have been imported. */
  onImported: () => void | Promise<void>;
} & (
  | { kind: "content"; backendItems: CmsContent[] }
  | { kind: "faqs"; backendItems: CmsFaq[] }
);

const LABELS: Record<
  LegacyStoreKind,
  { singular: string; plural: string; blurb: string }
> = {
  content: {
    singular: "content section",
    plural: "content sections",
    blurb:
      "This content was saved before SmartBin started storing website content on the server, so it exists only on this computer.",
  },
  faqs: {
    singular: "FAQ",
    plural: "FAQs",
    blurb:
      "These FAQs were saved before SmartBin started storing FAQs on the server, so they exist only on this computer.",
  },
};

function countLabel(kind: LegacyStoreKind, count: number): string {
  const { singular, plural } = LABELS[kind];
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * Offers the admin the CMS records this browser still holds from before
 * Website Content and FAQs moved to the backend (see `legacyCmsMigration.ts`).
 *
 * Deliberately a prompt rather than an automatic import: the records go into
 * the database every other admin and the public site read, so the decision is
 * the admin's. Dismissing hides the prompt without touching the stored data,
 * and "Download a copy" hands the raw blob over as a file first — the one
 * thing that cannot be recovered later is the browser being cleared with the
 * only copy in it.
 */
export default function LegacyCmsDataBanner({
  kind,
  ready,
  backendItems,
  onImported,
}: LegacyCmsDataBannerProps) {
  const [isImporting, setIsImporting] = useState(false);
  const [result, setResult] = useState<LegacyImportResult | null>(null);
  const [hidden, setHidden] = useState(false);

  /*
   * Derived rather than held in state and filled by an effect: the scan is a
   * synchronous localStorage read, and what it returns only changes when the
   * backend list does — which an import is what causes, via `onImported`
   * refreshing the parent. `ready` gates it so nothing is read during the
   * server render or before the list has loaded.
   */
  const { items, blocked } = useMemo(
    () =>
      !ready
        ? { items: [], blocked: 0 }
        : kind === "content"
          ? findPendingLegacyContent(backendItems as CmsContent[])
          : findPendingLegacyFaqs(backendItems as CmsFaq[]),
    [ready, kind, backendItems],
  );
  const pending = items.length;

  const runImport = async () => {
    if (isImporting) return;

    setIsImporting(true);
    try {
      const outcome =
        kind === "content"
          ? await importLegacyContent(backendItems as CmsContent[])
          : await importLegacyFaqs(backendItems as CmsFaq[]);

      setResult(outcome);
      // Refreshing the parent's list re-runs the scan above, so a partial
      // import is left showing exactly what still has to come across.
      if (outcome.imported > 0) await onImported();
    } finally {
      setIsImporting(false);
    }
  };

  const downloadBackup = () => {
    const blob = new Blob([serializeLegacyBackup(kind)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `smartbin-cms-${kind}-backup.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const dismiss = () => {
    dismissMigration(kind);
    setHidden(true);
  };

  if (!ready || hidden) return null;
  if (pending === 0 && blocked === 0 && !result) return null;

  const failed = result ? result.failed : 0;

  return (
    <div
      role="status"
      className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm dark:border-amber-900/50 dark:bg-amber-950/20"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <span className="mt-0.5 shrink-0 rounded-full bg-amber-100 p-2 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <Archive className="h-4 w-4" />
          </span>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              {result
                ? "Import finished"
                : `${countLabel(kind, pending)} saved in this browser`}
            </p>

            {!result && (
              <p className="mt-1 max-w-xl text-slate-600 dark:text-slate-400">
                {pending > 0
                  ? `${LABELS[kind].blurb} Import to make it available to every admin. Imported records arrive as drafts, so nothing goes live until you publish them.`
                  : "This browser holds older records that can no longer be imported automatically. Download a copy before clearing them."}
              </p>
            )}

            {result && (
              <p className="mt-1 max-w-xl text-slate-600 dark:text-slate-400">
                {result.imported > 0
                  ? `Imported ${countLabel(kind, result.imported)} as drafts.`
                  : "Nothing was imported."}
                {result.sanitized > 0 &&
                  ` ${countLabel(kind, result.sanitized)} lost images or picks that no longer exist — set them again before publishing.`}
                {failed > 0 &&
                  ` ${countLabel(kind, failed)} could not be imported; your saved copy is untouched, so you can try again.`}
              </p>
            )}

            {result && result.errors.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-rose-700 dark:text-rose-300">
                {result.errors.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            )}

            {!result && blocked > 0 && pending > 0 && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {countLabel(kind, blocked)} cannot be imported automatically —
                download a copy to keep {blocked === 1 ? "it" : "them"}.
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadBackup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-white dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            Download a copy
          </button>

          {pending > 0 && (
            <button
              type="button"
              onClick={() => void runImport()}
              disabled={isImporting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              {isImporting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isImporting
                ? "Importing…"
                : `Import ${countLabel(kind, pending)}`}
            </button>
          )}

          <button
            type="button"
            onClick={dismiss}
            className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-white dark:text-slate-300 dark:hover:bg-slate-900"
          >
            {pending > 0 ? "Don’t ask again" : "Dismiss"}
          </button>
        </div>
      </div>
    </div>
  );
}
