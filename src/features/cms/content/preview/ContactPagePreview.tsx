"use client";

import { useEffect, useState } from "react";
import { ArrowDown, MessageCircle } from "lucide-react";

import type { CmsContent } from "../types/content.type";
import { getContentItems } from "../data/contentStore";
import { parseCards } from "../schema/pageContentSchema";
import { getCardIcon } from "../schema/iconLibrary";
import {
  CONTACT_DETAILS_CARDS,
  CONTACT_DETAILS_DEFAULTS,
  CONTACT_HERO_DEFAULTS,
  CONTACT_INFO_CARDS,
  CONTACT_INFO_DEFAULTS,
} from "./contactPreviewData";

type Fields = Record<string, string>;

interface ContactPagePreviewProps {
  /** Single-section editor: the section currently being edited. */
  content?: CmsContent;
  /**
   * Whole-page editor: live field values for every section, keyed by section
   * key. When provided, this fully drives the preview.
   */
  sections?: Record<string, Fields>;
}

/** Return a trimmed field value, or the fallback when it is blank. */
function value(fields: Fields, key: string, fallback: string): string {
  const raw = fields[key];
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  return trimmed.length > 0 ? trimmed : fallback;
}

/**
 * Renders the full public Contact page (hero, contact-info cards and the "Why
 * Contact Us?" block) using the same layout as `smartbin-fe`. The section
 * currently open in the editor is merged live on top of any saved content, so
 * the admin sees exactly what visitors will get.
 *
 * Parts the public page hardcodes — the hero's two buttons, the FAQs card, each
 * info card's caption — are rendered fixed here for the same reason they are
 * fixed there: they are navigation, not copy, so there is nothing to edit.
 */
export default function ContactPagePreview({
  content,
  sections,
}: ContactPagePreviewProps) {
  const [siblings, setSiblings] = useState<CmsContent[]>([]);
  const needsSiblings = !sections;

  useEffect(() => {
    if (!needsSiblings) return;

    let cancelled = false;
    const load = window.setTimeout(() => {
      void getContentItems()
        .then((items) => {
          if (cancelled) return;
          setSiblings(
            items.filter(
              (item) => item.page === "contact" && item.type === "page",
            ),
          );
        })
        .catch(() => {
          // The preview still renders from defaults plus the edited section.
          if (!cancelled) setSiblings([]);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(load);
    };
  }, [needsSiblings]);

  /** Field values for one Contact section: saved content, then live edits on top. */
  const fieldsFor = (sectionKey: string): Fields => {
    if (sections) {
      return sections[sectionKey] ?? {};
    }
    const saved = siblings.find(
      (item) => item.sectionKey === sectionKey,
    )?.fields;
    const base: Fields = { ...(saved ?? {}) };
    if (content?.sectionKey === sectionKey) {
      return { ...base, ...(content.fields ?? {}) };
    }
    return base;
  };

  const hero = fieldsFor("hero");
  const info = fieldsFor("info");
  const details = fieldsFor("details");

  const detailCards = details.cards?.trim()
    ? parseCards(details.cards)
    : CONTACT_DETAILS_CARDS;
  const detailsIntro = details.body?.trim() ?? "";

  return (
    <div className="rounded-[1.75rem] border border-slate-200 bg-white/90 p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
          Preview
        </p>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          Contact · public website
        </span>
      </div>

      {/* Browser-style frame */}
      <div className="mt-4 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-slate-100 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="ml-3 truncate rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            smartbin.example / contact
          </span>
        </div>

        <div className="max-h-[70vh] overflow-y-auto">
          <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 sm:px-6">
            {/* ---------------------------------------------------------------- Hero */}
            <section className="relative overflow-hidden rounded-[2rem] border border-slate-200 bg-gradient-to-br from-sky-50 via-white to-cyan-50 p-6 text-slate-900 shadow-[0_25px_80px_-35px_rgba(2,132,199,0.35)] sm:p-8 dark:border-slate-700 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 dark:text-slate-100 dark:shadow-slate-900/20">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.25),_transparent_38%),radial-gradient(circle_at_bottom_right,_rgba(16,185,129,0.22),_transparent_30%)]" />
              <div className="relative">
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-blue-600 dark:text-cyan-300">
                  {value(hero, "eyebrow", CONTACT_HERO_DEFAULTS.eyebrow)}
                </p>
                <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
                  {value(hero, "title", CONTACT_HERO_DEFAULTS.title)}
                </h1>
                <p className="mt-4 max-w-2xl whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {value(hero, "body", CONTACT_HERO_DEFAULTS.body)}
                </p>
                {/* Fixed links — not CMS-editable, same as the live site. */}
                <div className="mt-6 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white">
                    <MessageCircle size={14} aria-hidden="true" />
                    Read FAQs
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-900/60 dark:text-slate-200">
                    Send a message <ArrowDown size={14} aria-hidden="true" />
                  </span>
                </div>
              </div>
            </section>

            {/* ---------------------------------------------------------------- Contact info cards */}
            <section className="rounded-[2rem] border border-slate-200 bg-gradient-to-br from-white via-slate-50 to-cyan-50 p-6 shadow-lg shadow-slate-200/60 sm:p-8 dark:border-slate-700 dark:from-slate-900 dark:via-slate-800 dark:to-slate-700 dark:text-slate-100">
              {/*
               * Two columns, not the real site's four: this mockup always
               * renders inside a half-width editor column, so a viewport-based
               * `lg:` split still fires on a large screen even though the
               * rendered width is far narrower — squeezing each card until its
               * value wraps mid-number. Same reasoning as HomePagePreview.
               */}
              <div className="grid gap-4 sm:grid-cols-2">
                {CONTACT_INFO_CARDS.map((card) => {
                  const Icon = getCardIcon(card.icon);
                  const cardValue = card.field
                    ? value(info, card.field, CONTACT_INFO_DEFAULTS[card.field])
                    : (card.value ?? "");

                  return (
                    <div
                      key={card.title}
                      className="rounded-[1.5rem] border border-slate-200 bg-white p-5 text-center shadow-sm shadow-slate-200/40 dark:border-slate-700 dark:bg-slate-950 dark:shadow-slate-950/20"
                    >
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-blue-700 dark:bg-slate-800 dark:text-blue-300">
                        <Icon size={20} />
                      </div>
                      <h3 className="mt-3 text-sm font-semibold text-slate-950 dark:text-slate-100">
                        {card.title}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-blue-600 dark:text-blue-300">
                        {cardValue}
                      </p>
                      <p className="mt-1.5 text-xs leading-5 text-slate-600 dark:text-slate-400">
                        {card.description}
                      </p>
                      {card.linkLabel && (
                        <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-cyan-300">
                          {card.linkLabel}{" "}
                          <ArrowDown size={12} aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ---------------------------------------------------------------- Why Contact Us */}
            <section className="rounded-[2rem] border border-slate-200 bg-gradient-to-br from-white via-slate-50 to-cyan-50 p-6 shadow-lg shadow-slate-200/60 sm:p-8 dark:border-slate-700 dark:from-slate-900 dark:via-slate-800 dark:to-slate-700 dark:text-slate-100">
              <div className="text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-blue-600 dark:text-cyan-300">
                  {value(details, "eyebrow", CONTACT_DETAILS_DEFAULTS.eyebrow)}
                </p>
                <h2 className="mt-3 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
                  {value(details, "title", CONTACT_DETAILS_DEFAULTS.title)}
                </h2>
                {/*
                 * The live site renders this paragraph only when the section
                 * has one (`intro && …`), so an empty intro must leave no gap
                 * here either — otherwise the preview shows spacing visitors
                 * never get.
                 */}
                {detailsIntro && (
                  <p className="mx-auto mt-3 max-w-2xl whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {detailsIntro}
                  </p>
                )}
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {detailCards.map(({ icon, title, description }, index) => {
                  const Icon = getCardIcon(icon);
                  return (
                    <div
                      key={`${title}-${index}`}
                      className="rounded-[1.5rem] border border-slate-200 bg-white p-5 text-center shadow-sm shadow-slate-200/40 dark:border-slate-700 dark:bg-slate-950 dark:shadow-slate-950/20"
                    >
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-blue-700 dark:bg-slate-800 dark:text-blue-300">
                        <Icon size={20} />
                      </div>
                      <h3 className="mt-3 text-sm font-semibold text-slate-950 dark:text-white">
                        {title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-5 text-slate-600 dark:text-slate-400">
                        {description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
