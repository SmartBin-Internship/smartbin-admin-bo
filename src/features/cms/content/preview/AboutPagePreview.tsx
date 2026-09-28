"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ImageIcon,
  MapPin,
  Sparkles,
} from "lucide-react";

import type { CmsContent } from "../types/content.type";
import { getContentItems } from "../data/contentStore";
import { parseCards } from "../schema/pageContentSchema";
import { getCardIcon } from "../schema/iconLibrary";
import { resolveMediaReference } from "../../media/data/mediaStore";
import {
  ABOUT_BENEFITS,
  ABOUT_CTA_DEFAULTS,
  ABOUT_HERO_DEFAULTS,
  ABOUT_STEPS,
  ABOUT_WHAT_IS_DEFAULTS,
  ABOUT_WHY_DEFAULTS,
} from "./aboutPreviewData";

type Fields = Record<string, string>;

interface AboutPagePreviewProps {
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

/** Resolve an `image` field (a `media:<id>` reference or URL) to a src. */
function imageSrc(fields: Fields): string {
  const raw = (fields.image ?? "").trim();
  return raw ? (resolveMediaReference(raw) ?? raw) : "";
}

/** Stand-in for a section whose image falls back to the site's bundled one. */
function DefaultImage({ className }: { className: string }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-1 rounded-[1.25rem] bg-linear-to-br from-slate-100 to-slate-200 text-xs text-slate-500 dark:from-slate-800 dark:to-slate-900 dark:text-slate-400 ${className}`}
    >
      <ImageIcon className="h-5 w-5" aria-hidden="true" />
      Site default image
    </div>
  );
}

/**
 * Renders the full public About page (hero, what-is + steps, why it matters,
 * call to action) using the same layout as `smartbin-fe`. The buttons are
 * rendered fixed for the same reason they are fixed on the site: they are
 * navigation, not copy.
 */
export default function AboutPagePreview({
  content,
  sections,
}: AboutPagePreviewProps) {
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
              (item) => item.page === "about" && item.type === "page",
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

  /** Field values for one About section: saved content, then live edits on top. */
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
  const whatIs = fieldsFor("whatIs");
  const why = fieldsFor("why");
  const cta = fieldsFor("cta");

  const heroImage = imageSrc(hero);
  const productImage = imageSrc(whatIs);
  const steps = whatIs.steps?.trim() ? parseCards(whatIs.steps) : ABOUT_STEPS;
  const benefits = why.cards?.trim() ? parseCards(why.cards) : ABOUT_BENEFITS;

  return (
    <div className="rounded-[1.75rem] border border-slate-200 bg-white/90 p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
          Preview
        </p>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          About · public website
        </span>
      </div>

      {/* Browser-style frame */}
      <div className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="ml-3 truncate rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            smartbin.example / about
          </span>
        </div>

        {/*
         * Single-column layouts throughout: this mockup renders inside a
         * half-width editor column, so viewport-based `lg:` splits would fire
         * on a large screen while the rendered width is far narrower. Same
         * reasoning as HomePagePreview / ContactPagePreview.
         */}
        <div className="max-h-[70vh] overflow-y-auto">
          <div className="mx-auto w-full max-w-5xl space-y-12 px-4 py-8 sm:px-6">
            {/* ---------------------------------------------------------------- Hero */}
            <section className="relative overflow-hidden rounded-4xl border border-slate-200/80 bg-linear-to-br from-sky-50 via-white to-cyan-50 p-6 text-slate-900 shadow-[0_25px_80px_-35px_rgba(2,132,199,0.35)] sm:p-8 dark:border-slate-700 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 dark:text-slate-100">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.25),transparent_38%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.22),transparent_30%)]" />
              <div className="relative space-y-6">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white/70 px-3 py-1 text-xs font-semibold text-slate-800 dark:border-white/15 dark:bg-white/10 dark:text-slate-100">
                    <Sparkles size={14} aria-hidden="true" />
                    {value(hero, "eyebrow", ABOUT_HERO_DEFAULTS.eyebrow)}
                  </span>
                  <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                    {value(hero, "title", ABOUT_HERO_DEFAULTS.title)}
                  </h1>
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {value(hero, "body", ABOUT_HERO_DEFAULTS.body)}
                  </p>
                  {/* Fixed buttons — not CMS-editable, same as the live site. */}
                  <div className="mt-5 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-2 rounded-full bg-cyan-600 px-4 py-2 text-xs font-semibold text-white">
                      Explore our products{" "}
                      <ArrowRight size={14} aria-hidden="true" />
                    </span>
                    <span className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-800 dark:border-white/20 dark:bg-white/10 dark:text-white">
                      See how it works{" "}
                      <ArrowDown size={14} aria-hidden="true" />
                    </span>
                  </div>
                </div>
                {heroImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={heroImage}
                    alt="About page banner"
                    className="h-56 w-full rounded-[1.25rem] object-cover"
                  />
                ) : (
                  <DefaultImage className="h-56 w-full" />
                )}
              </div>
            </section>

            {/* ---------------------------------------------------------------- What is + steps */}
            <section className="space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-700 dark:text-cyan-300">
                  {value(whatIs, "eyebrow", ABOUT_WHAT_IS_DEFAULTS.eyebrow)}
                </p>
                <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-slate-100">
                  {value(whatIs, "title", ABOUT_WHAT_IS_DEFAULTS.title)}
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {value(whatIs, "body", ABOUT_WHAT_IS_DEFAULTS.body)}
                </p>
                <ol className="mt-5 space-y-4">
                  {steps.map(({ icon, title, description }, index) => {
                    const Icon = getCardIcon(icon);
                    return (
                      <li key={`${title}-${index}`} className="flex gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300">
                          <Icon size={16} aria-hidden="true" />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            <span className="text-cyan-700 dark:text-cyan-300">
                              {index + 1}.
                            </span>{" "}
                            {title}
                          </h3>
                          <p className="mt-0.5 text-xs leading-5 text-slate-600 dark:text-slate-300">
                            {description}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
              <div className="rounded-[1.75rem] border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                {productImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={productImage}
                    alt="SmartBin product"
                    className="max-h-72 w-full rounded-[1.25rem] object-contain"
                  />
                ) : (
                  <DefaultImage className="h-48 w-full" />
                )}
              </div>
            </section>

            {/* ---------------------------------------------------------------- Why it matters */}
            <section className="space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-700 dark:text-cyan-300">
                  {value(why, "eyebrow", ABOUT_WHY_DEFAULTS.eyebrow)}
                </p>
                <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-slate-100">
                  {value(why, "title", ABOUT_WHY_DEFAULTS.title)}
                </h2>
              </div>
              <div className="space-y-4 rounded-[1.75rem] border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                    Our vision
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-slate-800 dark:text-slate-200">
                    {value(why, "vision", ABOUT_WHY_DEFAULTS.vision)}
                  </p>
                </div>
                <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                    Our mission
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-slate-800 dark:text-slate-200">
                    {value(why, "mission", ABOUT_WHY_DEFAULTS.mission)}
                  </p>
                </div>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {benefits.map(({ icon, title, description }, index) => {
                  const Icon = getCardIcon(icon);
                  return (
                    <li
                      key={`${title}-${index}`}
                      className="rounded-3xl border border-slate-200 bg-white/70 p-4 dark:border-slate-700 dark:bg-slate-900/60"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <Icon size={16} aria-hidden="true" />
                      </div>
                      <h3 className="mt-3 text-sm font-semibold text-slate-950 dark:text-slate-100">
                        {title}
                      </h3>
                      <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                        {description}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* ---------------------------------------------------------------- CTA */}
            <section className="relative overflow-hidden rounded-4xl bg-linear-to-br from-cyan-600 to-emerald-600 p-6 text-white sm:p-8 dark:from-cyan-700 dark:to-emerald-700">
              <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                {value(cta, "title", ABOUT_CTA_DEFAULTS.title)}
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-cyan-50">
                {value(cta, "body", ABOUT_CTA_DEFAULTS.body)}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-cyan-800">
                  <MapPin size={14} aria-hidden="true" /> View live map
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/50 px-4 py-2 text-xs font-semibold text-white">
                  Contact us <ArrowRight size={14} aria-hidden="true" />
                </span>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
